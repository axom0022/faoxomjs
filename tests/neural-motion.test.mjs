import assert from "node:assert/strict";
import { NeuralMotionModel, NeuralMotionController } from "../src/animation/NeuralMotion.js";

const model = new NeuralMotionModel({
    inputSize: 2,
    outputSize: 4,
    layers: [ { outputSize: 4, weights: [ 1, 0, 0, 0, 0, 1, .5, -.5 ], bias: [ 0, 0, 0, 0 ], activation: "linear" } ]
});
assert.deepEqual(Array.from(model.infer([ 2, 4 ])), [ 2, 0, 4, -1 ]);
assert.deepEqual(Array.from(model.inferBatch(new Float32Array([ 1, 2, 3, 4 ]))), [ 1, 0, 2, -.5, 3, 0, 4, -.5 ]);
const restoredModel = NeuralMotionModel.fromJSON(model.toJSON());
assert.deepEqual(Array.from(restoredModel.infer([ 2, 4 ])), [ 2, 0, 4, -1 ]);
const controller = new NeuralMotionController(model, { fixedDelta: .1, halfLife: 0, maxSubsteps: 4 });
let frame = controller.update([ 2, 4 ], .1);
assert.equal(frame.steps, 1);
assert.deepEqual(Array.from(frame.position).map(value => +value.toFixed(6)), [ .2, 0, .4 ]);
assert.equal(+frame.yaw.toFixed(6), -.1);
frame = controller.update([ 2, 4 ], .25);
assert.equal(frame.steps, 2);
assert.equal(+frame.position[0].toFixed(6), .6);
const snapshot = controller.snapshot();
controller.reset();
assert.equal(controller.position[0], 0);
controller.restore(snapshot);
assert.equal(+controller.position[0].toFixed(6), .6);
assert.equal(controller.report().stats.steps, 3);
assert.ok(model.report().stats.multiplyAdds > 0);
assert.throws(() => new NeuralMotionModel({ inputSize: 2, outputSize: 2, layers: [ { outputSize: 2, weights: [ 1 ] } ] }), /weights/);
assert.throws(() => controller.setFeatures([ 1 ]), /too small/);
console.log("Neural motion passed");
