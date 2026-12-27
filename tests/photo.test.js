import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {score, meter, grade} from '../src/scoring.js';
import {generateChunk} from '../src/chunk.js';
import {buildWorld} from '../src/world.js';
import {getPreset} from '../src/quality.js';

const templates=[{id:'oak-m',category:'tree',height:15,trunkRadius:.45}];
const tree=(x,z,giant=false)=>({x,z,templateIdx:0,scale:1,giant,groundY:0});
function setup(trees=[]){
  const camera=new THREE.PerspectiveCamera(72,16/9,.05,250);
  camera.position.set(0,2.3,0);
  camera.updateMatrixWorld();
  return {camera,templates,world:{getNearbyTrees:()=>trees},
    sunDir:new THREE.Vector3(0,.5,1).normalize(),renderDistance:32};
}
const shoot=(view,album=[])=>meter(view,new Set(),album,'verano');
test('A blank frame is free. Subjects behind the camera or in full fog cannot earn tags',()=>{
  const view=setup([tree(0,4),tree(0,-36,true)]);
  assert.equal(shoot(view).ok,false);
});
test('A near trunk blocks an ancient and the stag behind it',()=>{
  const view=setup([tree(0,-4),tree(0,-10,true)]);
  view.woodland={subject:{position:new THREE.Vector3(0,0,-8),height:1.2},targets:[]};
  const shot=shoot(view);
  assert.ok(shot.ok);
  assert.ok(!shot.tags.some(t=>['Ancient tree','Stag'].includes(t.label)));
});
test('Telephoto clipping removes a subject on the edge, on both axes',()=>{
  const view=setup([tree(6,-9)]);
  assert.ok(shoot(view).ok);
  view.camera.fov=29;
  view.camera.updateProjectionMatrix();
  assert.ok(!shoot(view).ok);
  view.camera.rotation.x=-1.25;
  view.camera.updateMatrixWorld();
  assert.ok(!shoot(view).ok);
});
test('Reframing changes the duplicate check, even at the same location',()=>{
  const view=setup([tree(0,-9)]);
  const first=shoot(view);
  const copy=shoot(view,[first]);
  assert.ok(copy.duplicate && copy.pts<first.pts);
  view.camera.fov=45;view.camera.updateProjectionMatrix();
  assert.equal(shoot(view,[first]).duplicate,false);
});
test('Composition is repeatable. Discoveries pay 40% and the frame caps at 1000',()=>{
  const shot=score([{label:'Composition',pts:300},{label:'Stag',pts:175}],new Set(['Stag','Composition']),false);
  assert.equal(shot.pts,370);
  assert.equal(score([{label:'Test',pts:1500}],new Set(),false).pts,1000);
  assert.deepEqual([0,300,520,720,880].map(grade),['D','C','B','A','S']);
});
test('Tree placements repeat for the same seed and the spawn stays clear',()=>{
  for(let i=0;i<64;i++){
    for(const x of [0,-1]){
      const a=generateChunk(x,-1,i,templates);
      assert.deepEqual(a,generateChunk(x,-1,i,templates));
      for(const t of a.trees)assert.ok(Math.hypot(t.x,t.z)>3);
    }
  }
});
test('Stationary views reuse matrix buffers. A changed seed invalidates the cache',()=>{
  const tpl={...templates[0],branchGeom:new THREE.BoxGeometry(),leafGeom:new THREE.BoxGeometry(),
    branchMat:new THREE.MeshStandardMaterial(),leafMat:new THREE.MeshStandardMaterial()};
  const world=buildWorld(new THREE.Scene(),[tpl],{viewChunks:2,renderDistance:30});
  const {camera}=setup();
  const first=world.update(camera);
  const buffer=world.pools[0].branches.instanceMatrix;
  const version=buffer.version;
  assert.ok(first.totalVisible>0);
  assert.equal(world.update(camera),first);
  assert.equal(buffer.version,version);
  world.setSeed(901);
  assert.notEqual(world.update(camera),first);
  assert.ok(buffer.version>version);
});
test('Grass triangle budget stays below the old tiers',()=>{
  for(const [tier,old] of [['low',102400],['medium',735000],['high',1382400]]){
    const p=getPreset(tier);
    assert.ok(p.grassGridSide**2*p.grassPlanes*2<old*.25);
  }
});
