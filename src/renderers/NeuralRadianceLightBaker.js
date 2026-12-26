import { ProbeGridBaker } from "./ProbeGridBaker.js";
import { ProbeVolume } from "./ProbeVolume.js";

class NeuralRadianceLightBaker {
    constructor(options) {
        options = options || {};
        this.hiddenSize = Math.max(4, Math.floor(options.hiddenSize || 24));
        this.learningRate = Math.max(1e-6, Number(options.learningRate || .01));
        this.epochs = Math.max(1, Math.floor(options.epochs || 32));
        this.seed = Math.floor(options.seed || 1) >>> 0;
        this.probeBaker = options.probeBaker || new ProbeGridBaker(options);
        this.volume = null;
        this.network = null;
        this.bounds = null;
        this._featureScratch = new Float32Array(6); this._hiddenScratch = new Float32Array(this.hiddenSize); this._outputScratch = new Float32Array(3); this._outputGradient = new Float32Array(3); this._hiddenGradient = new Float32Array(this.hiddenSize); this._forwardResult = { output: this._outputScratch, hidden: this._hiddenScratch };
        this.stats = { bakes: 0, tracedRays: 0, trainingSamples: 0, trainingLoss: 0, lightmapTexels: 0 };
    }
    random() { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed / 4294967296; }
    initializeNetwork() {
        var hidden = this.hiddenSize, inputWeights = new Float32Array(hidden * 6), inputBias = new Float32Array(hidden), outputWeights = new Float32Array(hidden * 3), outputBias = new Float32Array(3), scale = Math.sqrt(2 / 6);
        for (var index = 0; index < inputWeights.length; index++) inputWeights[index] = (this.random() * 2 - 1) * scale;
        for (var outputIndex = 0; outputIndex < outputWeights.length; outputIndex++) outputWeights[outputIndex] = (this.random() * 2 - 1) * Math.sqrt(2 / hidden);
        this.network = { inputWeights: inputWeights, inputBias: inputBias, outputWeights: outputWeights, outputBias: outputBias };
        return this.network;
    }
    features(position, normal, target) {
        var bounds = this.bounds || { minimum: [ 0, 0, 0 ], maximum: [ 1, 1, 1 ] }, values = target || new Float32Array(6);
        for (var axis = 0; axis < 3; axis++) values[axis] = ((position[axis] - bounds.minimum[axis]) / Math.max(1e-6, bounds.maximum[axis] - bounds.minimum[axis])) * 2 - 1;
        values[3] = normal[0]; values[4] = normal[1]; values[5] = normal[2];
        return values;
    }
    forward(features, target, hiddenTarget, resultTarget) {
        if (!this.network) this.initializeNetwork();
        var hidden = hiddenTarget || new Float32Array(this.hiddenSize), output = target || new Float32Array(3), network = this.network;
        for (var unit = 0; unit < this.hiddenSize; unit++) { var value = network.inputBias[unit]; for (var input = 0; input < 6; input++) value += network.inputWeights[unit * 6 + input] * features[input]; hidden[unit] = Math.tanh(value); }
        for (var channel = 0; channel < 3; channel++) { var radiance = network.outputBias[channel]; for (var hiddenIndex = 0; hiddenIndex < this.hiddenSize; hiddenIndex++) radiance += network.outputWeights[channel * this.hiddenSize + hiddenIndex] * hidden[hiddenIndex]; output[channel] = Math.max(0, radiance); }
        if (resultTarget) { resultTarget.output = output; resultTarget.hidden = hidden; return resultTarget; } return { output: output, hidden: hidden };
    }
    train(samples, options) {
        options = options || {};
        if (!this.network) this.initializeNetwork();
        var epochs = Math.max(1, Math.floor(options.epochs || this.epochs)), rate = Math.max(1e-6, Number(options.learningRate || this.learningRate)), network = this.network, loss = 0;
        for (var epoch = 0; epoch < epochs; epoch++) {
            loss = 0;
            for (var sampleIndex = 0; sampleIndex < samples.length; sampleIndex++) {
                var sample = samples[sampleIndex], features = this.features(sample.position, sample.normal, this._featureScratch), result = this.forward(features, this._outputScratch, this._hiddenScratch, this._forwardResult), output = result.output, hidden = result.hidden, outputGradient = this._outputGradient, hiddenGradient = this._hiddenGradient; outputGradient.fill(0); hiddenGradient.fill(0);
                for (var channel = 0; channel < 3; channel++) { var error = output[channel] - sample.radiance[channel]; loss += error * error; outputGradient[channel] = output[channel] > 0 ? error * 2 / 3 : 0; }
                for (var unit = 0; unit < this.hiddenSize; unit++) { var gradient = 0; for (var outputChannel = 0; outputChannel < 3; outputChannel++) gradient += outputGradient[outputChannel] * network.outputWeights[outputChannel * this.hiddenSize + unit]; hiddenGradient[unit] = gradient * (1 - hidden[unit] * hidden[unit]); }
                for (var outputChannelIndex = 0; outputChannelIndex < 3; outputChannelIndex++) { for (var outputUnit = 0; outputUnit < this.hiddenSize; outputUnit++) network.outputWeights[outputChannelIndex * this.hiddenSize + outputUnit] -= rate * outputGradient[outputChannelIndex] * hidden[outputUnit]; network.outputBias[outputChannelIndex] -= rate * outputGradient[outputChannelIndex]; }
                for (var hiddenUnit = 0; hiddenUnit < this.hiddenSize; hiddenUnit++) { for (var featureIndex = 0; featureIndex < 6; featureIndex++) network.inputWeights[hiddenUnit * 6 + featureIndex] -= rate * hiddenGradient[hiddenUnit] * features[featureIndex]; network.inputBias[hiddenUnit] -= rate * hiddenGradient[hiddenUnit]; }
            }
        }
        this.stats.trainingSamples = samples.length; this.stats.trainingLoss = samples.length ? loss / samples.length : 0;
        return { samples: samples.length, epochs: epochs, loss: this.stats.trainingLoss };
    }
    trainingSamples(volume) {
        var normals = [ [ 1, 0, 0 ], [ -1, 0, 0 ], [ 0, 1, 0 ], [ 0, -1, 0 ], [ 0, 0, 1 ], [ 0, 0, -1 ] ], samples = [];
        for (var index = 0; index < volume.probes.length; index++) { var probe = volume.probes[index]; if (!probe || probe.active === false) continue; var position = probe.position || volume.gridPosition(index); for (var normalIndex = 0; normalIndex < normals.length; normalIndex++) samples.push({ position: position, normal: normals[normalIndex], radiance: volume.sample(position, normals[normalIndex], [ 0, 0, 0 ]).slice() }); }
        return samples;
    }
    denoise(volume, iterations) {
        iterations = Math.max(0, Math.floor(iterations || 0));
        for (var iteration = 0; iteration < iterations; iteration++) { var next = volume.probes.map(function(probe) { return Object.assign({}, probe, { sphericalHarmonics: Float32Array.from(probe.sphericalHarmonics || []) }); }); for (var z = 0; z < volume.dimensions[2]; z++) for (var y = 0; y < volume.dimensions[1]; y++) for (var x = 0; x < volume.dimensions[0]; x++) { var probeIndex = volume.index(x, y, z), probe = volume.probes[probeIndex]; if (!probe || probe.active === false) continue; var sum = new Float64Array(27), weight = 0; for (var dz = -1; dz <= 1; dz++) for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) { var nx = x + dx, ny = y + dy, nz = z + dz; if (nx < 0 || ny < 0 || nz < 0 || nx >= volume.dimensions[0] || ny >= volume.dimensions[1] || nz >= volume.dimensions[2]) continue; var neighbor = volume.probes[volume.index(nx, ny, nz)]; if (!neighbor || neighbor.active === false) continue; var neighborWeight = dx === 0 && dy === 0 && dz === 0 ? 2 : 1; for (var coefficient = 0; coefficient < 27; coefficient++) sum[coefficient] += (neighbor.sphericalHarmonics[coefficient] || 0) * neighborWeight; weight += neighborWeight; } for (var output = 0; output < 27; output++) next[probeIndex].sphericalHarmonics[output] = sum[output] / Math.max(1, weight); } volume.probes = next; }
        volume.version++;
        return volume;
    }
    async bake(options) {
        options = options || {};
        if (!Array.isArray(options.positions) || typeof options.trace !== "function") throw new Error("NeuralRadianceLightBaker requires positions and a trace function");
        var dimensions = options.dimensions || [ options.positions.length, 1, 1 ], baked = await this.probeBaker.bakeIncremental(options.positions, options.trace, options), volume = new ProbeVolume({ origin: options.origin || [ 0, 0, 0 ], spacing: options.spacing || [ 1, 1, 1 ], dimensions: dimensions, probes: baked.probes });
        if (options.classify) volume.classify(options.classify); if (options.relocate) volume.relocate(options.relocate, options.relocationOptions); if (options.denoiseIterations) this.denoise(volume, options.denoiseIterations);
        this.bounds = { minimum: volume.origin.slice(), maximum: [ volume.origin[0] + Math.max(1, volume.dimensions[0] - 1) * volume.spacing[0], volume.origin[1] + Math.max(1, volume.dimensions[1] - 1) * volume.spacing[1], volume.origin[2] + Math.max(1, volume.dimensions[2] - 1) * volume.spacing[2] ] };
        this.volume = volume; this.initializeNetwork(); var training = this.train(this.trainingSamples(volume), options); this.stats.bakes++; this.stats.tracedRays += baked.probes.length * baked.raysPerProbe;
        return { format: "faoxom-neural-radiance-bake-1", volume: volume, network: this.network, training: training, stats: Object.assign({}, this.stats) };
    }
    predict(position, normal, target) { return this.forward(this.features(position, normal), target || new Float32Array(3)).output; }
    bakeLightmap(surfels, options) { options = options || {}; var data = new Float32Array(surfels.length * 4), neuralWeight = Math.max(0, Math.min(1, Number(options.neuralWeight === undefined ? 1 : options.neuralWeight))); for (var index = 0; index < surfels.length; index++) { var surfel = surfels[index], predicted = this.forward(this.features(surfel.position, surfel.normal, this._featureScratch), this._outputScratch, this._hiddenScratch, this._forwardResult).output, sampled = this.volume ? this.volume.sample(surfel.position, surfel.normal, [ 0, 0, 0 ]) : predicted; for (var channel = 0; channel < 3; channel++) data[index * 4 + channel] = sampled[channel] * (1 - neuralWeight) + predicted[channel] * neuralWeight; data[index * 4 + 3] = surfel.coverage === undefined ? 1 : surfel.coverage; } this.stats.lightmapTexels += surfels.length; return { data: data, width: options.width || surfels.length, height: options.height || 1, channels: 4 }; }
    serialize() { if (!this.volume || !this.network) throw new Error("Bake radiance before serialization"); return { format: "faoxom-neural-radiance-bake-1", bounds: this.bounds, volume: this.volume.serialize(), network: { hiddenSize: this.hiddenSize, inputWeights: Array.from(this.network.inputWeights), inputBias: Array.from(this.network.inputBias), outputWeights: Array.from(this.network.outputWeights), outputBias: Array.from(this.network.outputBias) }, stats: Object.assign({}, this.stats) }; }
    restore(asset) { if (!asset || asset.format !== "faoxom-neural-radiance-bake-1") throw new Error("Unsupported neural radiance bake asset"); this.bounds = asset.bounds; this.volume = ProbeVolume.fromJSON(asset.volume); this.hiddenSize = asset.network.hiddenSize; this._hiddenScratch = new Float32Array(this.hiddenSize); this._hiddenGradient = new Float32Array(this.hiddenSize); this._forwardResult.hidden = this._hiddenScratch; this.network = { inputWeights: Float32Array.from(asset.network.inputWeights), inputBias: Float32Array.from(asset.network.inputBias), outputWeights: Float32Array.from(asset.network.outputWeights), outputBias: Float32Array.from(asset.network.outputBias) }; this.stats = Object.assign(this.stats, asset.stats); return this; }
}

export { NeuralRadianceLightBaker };
