import assert from "node:assert/strict";
import { DestructionGraph, DeterministicRandom, DeterministicWorldSimulation, HierarchicalCrowdSystem, LivingEcosystemSimulator, PlanetToPebbleCoordinates, ProceduralWorldDirector, TimeTravelDebugger, UnifiedFieldSimulation, UniversalVehicleFramework } from "../src/extras/WorldSimulation.js";

const randomA=new DeterministicRandom(42),randomB=new DeterministicRandom(42);assert.deepEqual(Array.from({length:10},()=>randomA.nextUint()),Array.from({length:10},()=>randomB.nextUint()));
const coordinates=new PlanetToPebbleCoordinates({cellSize:1000,origin:{x:1e9,y:0,z:-1e9}}),encoded=coordinates.encode({x:1e9+2500.25,y:-.5,z:-1e9-1});assert.deepEqual(encoded.cell,[2,-1,-1]);const decoded=coordinates.decode(encoded);assert.equal(decoded.x,1e9+2500.25);assert.equal(decoded.y,-.5);assert.equal(decoded.z,-1e9-1);const split=coordinates.split({x:1e12+.25,y:0,z:0});assert.equal(split.high.x+split.low.x,1e12+.25);

const state={value:0,snapshot(){return{value:this.value};},restore(value){this.value=value.value;},step({inputs}){for(const input of inputs)this.value+=input;this.value++;}};
const simulation=new DeterministicWorldSimulation({seed:7,tickRate:10});simulation.addSystem("state",state);simulation.queueInput(0,5);simulation.step();const checkpoint=simulation.snapshot(),checksum=simulation.checksum();simulation.step();simulation.restore(checkpoint);assert.equal(simulation.checksum(),checksum);assert.equal(state.value,6);
const debuggerInstance=new TimeTravelDebugger(simulation,{capacity:10});debuggerInstance.capture();debuggerInstance.recordInput(1,2);simulation.queueInput(1,2);simulation.step();debuggerInstance.capture();const finalValue=state.value;debuggerInstance.rewind(1);debuggerInstance.replayTo(2);assert.equal(state.value,finalValue);

const events=[];const directorA=new ProceduralWorldDirector({seed:12,budget:1}),directorB=new ProceduralWorldDirector({seed:12,budget:1});for(const director of [directorA,directorB]){director.addRule({id:"rain",weight:1,cooldown:2,execute(){events.push("rain");return"rain";}});director.addRule({id:"traffic",weight:2,cooldown:1,execute(){events.push("traffic");return"traffic";}});}directorA.update(1);const a=directorA.history[0].id;directorB.update(1);assert.equal(directorB.history[0].id,a);

const crowd=new HierarchicalCrowdSystem({fullDistance:10,reducedDistance:100,capacity:1000000});crowd.addAgent("near",{position:{x:1,y:0,z:0},velocity:{x:1,y:0,z:0}}).addAgent("mid",{position:{x:50,y:0,z:0}}).addAgent("far",{position:{x:500,y:0,z:0}});crowd.setPopulation("city",999997);crowd.update(1,{x:0,y:0,z:0});assert.equal(crowd.totalPopulation(),1000000);assert.deepEqual(crowd.report().tiers,{full:1,reduced:1,statistical:1});assert.equal(crowd.agents.get("near").position.x,2);

const graph=new DestructionGraph();graph.addNode("ground",{support:true}).addNode("wall").addNode("roof").addBond("foundation","ground","wall",{strength:2}).addBond("roof-joint","wall","roof",{strength:1});graph.applyDamage("foundation",2);assert.deepEqual(new Set(graph.report().collapsed),new Set(["wall","roof"]));

const fields=new UnifiedFieldSimulation({cellSize:1,chunkSize:4});fields.addChannel("wind",3,{dissipation:.1}).addChannel("smoke",1,{dissipation:.5});fields.set("wind",-1,0,0,[1,2,3]);assert.deepEqual(fields.sample("wind",-1,0,0),[1,2,3]);fields.set("smoke",0,0,0,1).step(1);assert.equal(fields.sample("smoke",0,0,0)[0],.5);

const ecosystem=new LivingEcosystemSimulator({seed:2});ecosystem.addSpecies("grass",{growth:.2,carryingCapacity:100}).setPopulation("a","grass",10);ecosystem.step({delta:1});assert.ok(ecosystem.population("grass")>10);const ecosystemState=ecosystem.snapshot();ecosystem.step({delta:1});ecosystem.restore(ecosystemState);assert.equal(ecosystem.tick,1);

const vehicle=new UniversalVehicleFramework({mass:1000});vehicle.addModule("engine",UniversalVehicleFramework.propulsion({force:1000})).addModule("drag",UniversalVehicleFramework.aerodynamics({drag:.01}));vehicle.setControls({throttle:1,steering:.5}).step({delta:1});assert.ok(vehicle.position.z>0);assert.ok(vehicle.rotation>0);const vehicleState=vehicle.snapshot();vehicle.step({delta:1}).restore(vehicleState);assert.deepEqual(vehicle.snapshot(),vehicleState);

console.log("v9 world simulation: ok");
