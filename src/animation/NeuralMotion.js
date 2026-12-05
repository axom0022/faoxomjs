function typed(values, length, fallback) {
    const output = new Float32Array(length);
    if (fallback !== undefined) output.fill(fallback);
    if (values) output.set(Array.from(values).slice(0, length));
    return output;
}

function activate(value, name) {
    if (name === "relu") return Math.max(0, value);
    if (name === "tanh") return Math.tanh(value);
    if (name === "sigmoid") return 1 / (1 + Math.exp(-value));
    return value;
}

class NeuralMotionModel {
    constructor(options = {}) {
        this.inputSize = Math.max(1, options.inputSize | 0);
        this.outputSize = Math.max(1, options.outputSize | 0);
        if (!options.inputSize || !options.outputSize) throw new Error("NeuralMotionModel requires positive inputSize and outputSize");
        this.inputMean = typed(options.inputMean, this.inputSize, 0);
        this.inputScale = typed(options.inputScale, this.inputSize, 1);
        this.outputMean = typed(options.outputMean, this.outputSize, 0);
        this.outputScale = typed(options.outputScale, this.outputSize, 1);
        this.layers = [];
        let expected = this.inputSize;
        for (const specification of options.layers || []) {
            const inputSize = specification.inputSize === undefined ? expected : specification.inputSize | 0;
            const outputSize = specification.outputSize | 0;
            if (inputSize !== expected || outputSize < 1) throw new Error("NeuralMotionModel layer dimensions do not form a valid chain");
            const weights = typed(specification.weights, inputSize * outputSize), bias = typed(specification.bias, outputSize, 0);
            if (!specification.weights || specification.weights.length !== weights.length) throw new Error("NeuralMotionModel layer weights have an invalid length");
            if (specification.bias && specification.bias.length !== bias.length) throw new Error("NeuralMotionModel layer bias has an invalid length");
            this.layers.push({ inputSize, outputSize, weights, bias, activation: specification.activation || "linear" });
            expected = outputSize;
        }
        if (!this.layers.length || expected !== this.outputSize) throw new Error("NeuralMotionModel final layer must match outputSize");
        this.workspace = this.layers.map(layer => new Float32Array(layer.outputSize));
        this.stats = { inferences: 0, samples: 0, multiplyAdds: 0 };
    }
    infer(input, target) {
        if (!input || input.length < this.inputSize) throw new Error("NeuralMotionModel input is too small");
        let source = new Float32Array(this.inputSize);
        for (let i = 0; i < this.inputSize; i++) source[i] = (Number(input[i]) - this.inputMean[i]) * this.inputScale[i];
        for (let layerIndex = 0; layerIndex < this.layers.length; layerIndex++) {
            const layer = this.layers[layerIndex], output = this.workspace[layerIndex];
            for (let row = 0; row < layer.outputSize; row++) {
                let sum = layer.bias[row], offset = row * layer.inputSize;
                for (let column = 0; column < layer.inputSize; column++) sum += layer.weights[offset + column] * source[column];
                output[row] = activate(sum, layer.activation);
            }
            source = output;
            this.stats.multiplyAdds += layer.inputSize * layer.outputSize;
        }
        const result = target || new Float32Array(this.outputSize);
        if (result.length < this.outputSize) throw new Error("NeuralMotionModel output target is too small");
        for (let i = 0; i < this.outputSize; i++) result[i] = source[i] * this.outputScale[i] + this.outputMean[i];
        this.stats.inferences++; this.stats.samples++;
        return result;
    }
    inferBatch(inputs, count, target) {
        count = count === undefined ? Math.floor(inputs.length / this.inputSize) : Math.max(0, count | 0);
        if (inputs.length < count * this.inputSize) throw new Error("NeuralMotionModel batch input is too small");
        const result = target || new Float32Array(count * this.outputSize), sample = new Float32Array(this.inputSize);
        if (result.length < count * this.outputSize) throw new Error("NeuralMotionModel batch output target is too small");
        for (let row = 0; row < count; row++) { sample.set(inputs.subarray ? inputs.subarray(row * this.inputSize, (row + 1) * this.inputSize) : Array.from(inputs).slice(row * this.inputSize, (row + 1) * this.inputSize)); this.infer(sample, result.subarray(row * this.outputSize, (row + 1) * this.outputSize)); }
        return result;
    }
    toJSON() {
        return { inputSize: this.inputSize, outputSize: this.outputSize, inputMean: Array.from(this.inputMean), inputScale: Array.from(this.inputScale), outputMean: Array.from(this.outputMean), outputScale: Array.from(this.outputScale), layers: this.layers.map(layer => ({ inputSize: layer.inputSize, outputSize: layer.outputSize, activation: layer.activation, weights: Array.from(layer.weights), bias: Array.from(layer.bias) })) };
    }
    report() { return { inputSize: this.inputSize, outputSize: this.outputSize, layers: this.layers.map(layer => ({ inputSize: layer.inputSize, outputSize: layer.outputSize, activation: layer.activation, parameters: layer.weights.length + layer.bias.length })), stats: Object.assign({}, this.stats), limitations: "Feed-forward dense inference baseline. Model training, recurrent state, GPU inference, and model conversion are external." }; }
    static fromJSON(data) { return new NeuralMotionModel(data); }
}

class NeuralMotionController {
    constructor(model, options = {}) {
        if (!(model instanceof NeuralMotionModel)) throw new Error("NeuralMotionController requires a NeuralMotionModel");
        this.model = model;
        this.fixedDelta = Math.max(1e-5, Number(options.fixedDelta) || 1 / 60);
        this.maxSubsteps = Math.max(1, options.maxSubsteps | 0 || 4);
        this.halfLife = Math.max(0, options.halfLife === undefined ? .08 : Number(options.halfLife));
        this.residual = options.residual === true;
        this.velocityIndices = options.velocityIndices || [ 0, 1, 2 ];
        this.yawIndex = options.yawIndex === undefined ? 3 : options.yawIndex;
        this.features = new Float32Array(model.inputSize);
        this.rawOutput = new Float32Array(model.outputSize);
        this.output = new Float32Array(model.outputSize);
        this.position = new Float64Array(3);
        this.yaw = 0;
        this.accumulator = 0;
        this.time = 0;
        this.stats = { updates: 0, steps: 0, droppedTime: 0, resets: 0 };
    }
    setFeatures(features) { if (!features || features.length < this.features.length) throw new Error("NeuralMotionController feature input is too small"); for (let i = 0; i < this.features.length; i++) this.features[i] = Number(features[i]) || 0; return this; }
    step() {
        this.model.infer(this.features, this.rawOutput);
        const alpha = this.halfLife === 0 ? 1 : 1 - Math.exp(-Math.LN2 * this.fixedDelta / this.halfLife);
        for (let i = 0; i < this.output.length; i++) { const predicted = this.residual ? this.output[i] + this.rawOutput[i] : this.rawOutput[i]; this.output[i] += (predicted - this.output[i]) * alpha; }
        for (let axis = 0; axis < 3; axis++) { const index = this.velocityIndices[axis]; if (index !== undefined && index >= 0 && index < this.output.length) this.position[axis] += this.output[index] * this.fixedDelta; }
        if (this.yawIndex >= 0 && this.yawIndex < this.output.length) this.yaw += this.output[this.yawIndex] * this.fixedDelta;
        this.time += this.fixedDelta; this.stats.steps++;
    }
    update(features, deltaSeconds) {
        if (features) this.setFeatures(features);
        let delta = Math.max(0, Number(deltaSeconds) || 0); this.accumulator += delta;
        let steps = 0;
        while (this.accumulator + 1e-12 >= this.fixedDelta && steps < this.maxSubsteps) { this.step(); this.accumulator -= this.fixedDelta; steps++; }
        if (this.accumulator >= this.fixedDelta) { const dropped = this.accumulator - this.accumulator % this.fixedDelta; this.accumulator %= this.fixedDelta; this.stats.droppedTime += dropped; }
        this.stats.updates++;
        return { output: this.output, position: this.position, yaw: this.yaw, steps, alpha: this.fixedDelta > 0 ? this.accumulator / this.fixedDelta : 0 };
    }
    predict(features, target) { return this.model.infer(features, target); }
    reset(state = {}) { this.features.fill(0); this.rawOutput.fill(0); this.output.fill(0); if (state.output) this.output.set(Array.from(state.output).slice(0, this.output.length)); this.position.set(state.position || [ 0, 0, 0 ]); this.yaw = Number(state.yaw) || 0; this.time = Number(state.time) || 0; this.accumulator = 0; this.stats.resets++; return this; }
    snapshot() { return { features: Array.from(this.features), output: Array.from(this.output), position: Array.from(this.position), yaw: this.yaw, time: this.time, accumulator: this.accumulator }; }
    restore(snapshot = {}) { this.features.set(snapshot.features || new Float32Array(this.features.length)); this.output.set(snapshot.output || new Float32Array(this.output.length)); this.position.set(snapshot.position || [ 0, 0, 0 ]); this.yaw = Number(snapshot.yaw) || 0; this.time = Number(snapshot.time) || 0; this.accumulator = Number(snapshot.accumulator) || 0; return this; }
    report() { return { fixedDelta: this.fixedDelta, halfLife: this.halfLife, time: this.time, position: Array.from(this.position), yaw: this.yaw, stats: Object.assign({}, this.stats), model: this.model.report() }; }
}

export { NeuralMotionModel, NeuralMotionController };
