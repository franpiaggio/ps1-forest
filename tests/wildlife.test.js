import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildAnimal} from '../src/wildlife.js';
import {buildWoodland} from '../src/woodland.js';
import {terrainHeight} from '../src/terrain.js';
import {seasons,fieldPair,meter} from '../src/scoring.js';

const open={getNearbyTrees:()=>[]};
const skin=new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true});
const still={speed:0,turn:0,phase:0,watch:0,air:0,graze:0,dt:1/60};

test('Four independent limb chains and one reusable coat per species',()=>{
  for(const kind of seasons){
    const model=buildAnimal(kind,skin,false);
    const geo=model.root.children[0].geometry;
    const buffer=geo.attributes.position;
    assert.equal(model.legs.length,4);
    assert.equal(new Set(model.legs.map(l=>l.paw)).size,4);
    assert.ok(geo.index.count/3<5000);
    model.root.position.set(0,.12,-5);
    for(let i=0;i<120;i++){
      const phase=i/120;
      model.animate(phase,{...still,fresh:!i,graze:Math.sin(phase*Math.PI),phase});
      assert.equal(geo.attributes.position,buffer);
      if(i%8===0)assert.ok(buffer.array.every(Number.isFinite));
      if(i===60&&kind!=='invierno'){
        assert.ok(model.muzzle.y>.018,kind+' nose above ground');
        assert.ok(model.muzzle.y<.15,kind+' reaches grass');
      }
    }
  }
});

test('A stance foot holds its position while the shoulders advance',()=>{
  for(const kind of ['verano','otono','primavera']){
    const model=buildAnimal(kind,skin,false);
    let planted=0,swings=0;
    for(let i=0;i<75;i++){
      model.root.position.set((i-38)/60,.12,-5.6);
      model.animate(i/60,{...still,fresh:!i,speed:1});
      for(const limb of model.legs){
        const world=limb.paw.position.clone().applyMatrix4(model.root.matrix);
        if(limb.progress<1)swings++;
        if(limb.progress===1&&limb.planted){
          assert.ok(world.distanceTo(limb.previous)<.001);
          planted++;
        }
        limb.planted=limb.progress===1;
        limb.previous=world;
      }
    }
    assert.ok(planted>50&&swings>50);
  }
});

test('Even with a clear torso, a trunk across the face rules out a portrait',()=>{
  const camera=new THREE.PerspectiveCamera(34,16/9,.05,250);
  camera.position.set(0,1.38,0);
  camera.updateMatrixWorld();
  const v=(x,y)=>new THREE.Vector3(x,y,-7);
  const subject={position:v(0,0),height:1.22,head:v(1,1.7),rump:v(-.6,1.12),action:'Grazing'};
  const shot=world=>meter({camera,world,woodland:{subject,targets:[]},
    templates:[{id:'oak-m',height:9,trunkRadius:.22,category:'tree'}],
    sunDir:new THREE.Vector3(0,0,1),renderDistance:32},new Set(),[],'verano');
  assert.equal(shot(open).role,'portrait');
  const blocked=shot({getNearbyTrees:()=>[{x:.5,z:-3.5,templateIdx:0,scale:1}]});
  assert.ok(!blocked.pose?.wildlife);
});

test('Distinct complementary shots can complete a pair in either order',()=>{
  const pair=(name,role,duplicate=false)=>fieldPair([{label:name}], 'otono',
    {season:'otono',role},duplicate).paired;
  assert.ok(pair('Mushroom patch','portrait'));
  assert.ok(pair('Wildlife portrait','detail'));
  assert.ok(!pair('Mushroom patch','detail'));
  assert.ok(!pair('Blue ice','portrait'));
  assert.ok(!pair('Fallen timber','portrait',true));
});

test('Crouching during the alert lets a player recover without a chase',()=>{
  const woods=buildWoodland(new THREE.Scene(),763,32,false);
  const eye={position:new THREE.Vector3(0,2.3,0)};
  woods.setSeason('verano');
  woods.update(eye,0,open);
  const {x,z}=woods.subject.position;
  const ground=terrainHeight(x,z+4.9);
  eye.position.set(x,ground+1.7,z+4.9);
  woods.update(eye,1/60,open);
  assert.ok(woods.subject.warning);
  eye.position.y=ground+.74;
  for(let i=2;i<85;i++){
    woods.update(eye,i/60,open);
    assert.ok(!woods.subject.fleeing);
  }
  assert.ok(!woods.subject.warning);
});
