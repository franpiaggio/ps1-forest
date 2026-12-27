import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { habitats } from '../src/habitats.js';
import { creekDistance, creekWidth, terrainHeight } from '../src/terrain.js';
import { generateChunk, CONFIG } from '../src/chunk.js';
import { buildWorld } from '../src/world.js';
import { buildWoodland } from '../src/woodland.js';
import { meter, seasons } from '../src/scoring.js';

const templates=['oak','ash','aspen','pine'].map(key=>({
  id:key+'-m',category:'tree',height:15,trunkRadius:.4,
  branchGeom:new THREE.BoxGeometry(),leafGeom:new THREE.BoxGeometry(),
  branchMat:new THREE.MeshStandardMaterial(),leafMat:new THREE.MeshStandardMaterial(),
}));
function cameraFor(pitch,aspect=16/9) {
  const camera=new THREE.PerspectiveCamera(72,aspect,.05,250);
  camera.position.set(0,terrainHeight(0,0)+1.7,0);
  camera.rotation.x=pitch;
  camera.updateMatrixWorld();
  return camera;
}
const sunDir=new THREE.Vector3(0,.2,1).normalize();
const empty={getNearbyTrees:()=>[]};
const shoot=(camera,season,woodland,album=[])=>meter({
  camera,templates,world:empty,sunDir,renderDistance:20,woodland,
},new Set(),album,season);
const has=(shot,label)=>shot.tags?.some(t=>t.label===label);

test('The four sites are repeatable but different, with no trunks in the water',()=>{
  const defaults=structuredClone(CONFIG);
  for(let seed=0;seed<32;seed++){
    const sites=new Set();
    for(const site of Object.values(habitats)){
      const generate=()=>generateChunk(0,-1,seed^site.salt,templates,site).trees;
      const trees=generate();
      assert.deepEqual(trees,generate());
      sites.add(trees[0].x);
      if(site.ground===1||site.ground===3)
        for(const t of trees)assert.ok(creekDistance(t.x,t.z)>creekWidth(t.x)+t.colRadius);
    }
    assert.equal(sites.size,4);
  }
  assert.deepEqual(CONFIG,defaults);
});

test('Stationary camera re-streams on season change and restores leaves after winter',()=>{
  const scene=new THREE.Scene(),camera=cameraFor(-.1);
  const world=buildWorld(scene,templates,{viewChunks:1,renderDistance:32,treeCastShadow:true});
  world.setHabitat(habitats.invierno);
  const ice=world.update(camera);
  assert.ok(world.pools[3].leaves.count>0);
  for(const p of world.pools.slice(0,3))assert.equal(p.leaves.visible,false);
  world.setHabitat(habitats.primavera);
  assert.notEqual(world.update(camera),ice);
  assert.ok(world.pools.slice(0,3).some(p=>p.leaves.visible));
  for(const p of world.pools)assert.equal(p.leaves.count,p.branches.count);
});

test('Each visit replaces subject, plants and gestures. Repeating the loop reuses meshes',()=>{
  const scene=new THREE.Scene(),woods=buildWoodland(scene,0,20,false);
  const poses=[-.135,-.172,-.22,-.156];
  let budget=0;
  for(let seed=0;seed<24;seed++){
    woods.reseed(seed);
    for(const [i,name] of seasons.entries()){
      const camera=cameraFor(poses[i],seed%2?9/16:16/9);
      woods.setSeason(name);
      woods.update(camera,0,empty);
      const {animal,behavior}=habitats[name];
      const initial=woods.subject.position.clone();
      let walked=false,gesture=false;
      for(let frame=1;frame<=240;frame++){
        woods.update(camera,frame/15,empty);
        const {position,height,action}=woods.subject;
        if(frame<=60&&position.distanceTo(initial)>.8)walked=true;
        if(action===behavior){
          camera.lookAt(position.x,position.y+height,position.z);
          camera.updateMatrixWorld();
          const portrait=shoot(camera,name,woods);
          assert.ok(has(portrait,animal),name+' #'+seed);
          gesture=has(portrait,behavior);
          if(walked&&gesture)break;
        }
      }
      assert.ok(walked,animal+' moves #'+seed);
      assert.ok(gesture,behavior+' #'+seed);
      assert.equal(woods.butterflies.length>0,name==='primavera');
      for(const child of scene.children)if(child.isInstancedMesh)
        assert.ok(child.count<=child.instanceMatrix.count);
    }
    if(seed===0)budget=scene.children.length;
    assert.equal(scene.children.length,budget);
  }
});

test('A standing approach startles a stag at four metres. Staying low buys time',()=>{
  function startled(crouch){
    const camera=cameraFor(-.14);
    const woods=buildWoodland(new THREE.Scene(),763,32,false);
    woods.setSeason('verano');
    woods.update(camera,0,empty);
    const start=woods.subject.position.clone();
    camera.position.set(start.x,terrainHeight(start.x,start.z+4)+(crouch?.74:1.7),start.z+4);
    for(let frame=1;frame<=50;frame++){
      woods.update(camera,frame/30,empty);
      if(woods.subject.fleeing)return true;
    }
    return false;
  }
  assert.equal(startled(true),false);
  assert.equal(startled(false),true);
});

test('Creek, ice and aurora require a suitable season and direction',()=>{
  const low=cameraFor(-.36),high=cameraFor(.82);
  assert.ok(has(shoot(low,'verano'),'Rippling creek'));
  assert.ok(has(shoot(low,'invierno'),'Blue ice'));
  assert.ok(has(shoot(high,'invierno'),'Northern lights'));
  assert.ok(!has(shoot(high,'otono'),'Northern lights'));
  assert.ok(!has(shoot(low,'primavera'),'Rippling creek'));
  assert.ok(!has(shoot(low,'invierno'),'Northern lights'));
});

test('Identical camera settings in a new landscape are not a repeated frame',()=>{
  const camera=cameraFor(-.36);
  const first={...shoot(camera,'verano'),season:'verano'};
  assert.ok(shoot(camera,'verano',null,[first]).duplicate);
  assert.ok(!shoot(camera,'invierno',null,[first]).duplicate);
});
