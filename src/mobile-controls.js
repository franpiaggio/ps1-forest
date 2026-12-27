// Touch controls for manual exploring on phones:
//   • a virtual joystick on the bottom-left → movement,
//   • drag anywhere on the right → look (yaw / pitch),
//   • a toggleable gyroscope that ADDS a look offset on top of the drag,
//   • an on-screen Exit button — the only way back to the menu.
//
// Camera collisions reuse the same cylinder solver as the desktop player.

import * as THREE from 'three';

import { resolveCollisions } from './collision.js';
import { enableGyro, disableGyro, tickGyro, getGyro } from './gyro.js';
import { terrainHeight } from './terrain.js';

const EYE_HEIGHT   = 1.7;
const PLAYER_RADIUS = 0.4;
const WALK_SPEED   = 3.2;          // m/s — brisk walk through the (now realistic) forest
const ACCEL        = 12;
const FRICTION     = 9;
const LOOK_SENS    = 0.0042;       // rad per px dragged
const MAX_PITCH    = Math.PI / 2 - 0.08;

export function buildMobilePlayer(camera) {
  camera.position.set(0, terrainHeight(0,0)+EYE_HEIGHT,0);
  let yaw=0, pitch=0, gyroOn=false;
  const velocity=new THREE.Vector3();
  const move={x:0,y:0};
  const root=document.createElement('div');
  root.className='touch screen';
  root.innerHTML='<div class="look"></div><div class="stick"><i></i></div>';
  document.body.append(root);
  const joystick=root.querySelector('.stick'), knob=joystick.firstChild;
  let stickId=null;
  function steer(e) {
    if(e.pointerId!==stickId)return;
    const b=joystick.getBoundingClientRect();
    const x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2;
    const d=Math.hypot(x,y),r=Math.max(1,d);
    const input=THREE.MathUtils.smoothstep(d,b.width*.055,b.width*.38);
    move.x=input*x/r;move.y=-input*y/r;
    knob.style.transform='translate('+move.x*33+'%,'+(-move.y*33)+'%) scale(.94)';
    knob.style.left=(50+move.x*20)+'%';knob.style.top=(50-move.y*20)+'%';
  }
  joystick.onpointerdown=e=>{
    if(stickId!==null)return;
    stickId=e.pointerId;joystick.setPointerCapture(stickId);steer(e);
  };
  joystick.onpointermove=steer;
  function stop(){stickId=null;move.x=move.y=0;knob.style.cssText='';}
  joystick.onlostpointercapture=e=>{if(e.pointerId===stickId)stop();};
  const lookZone=root.querySelector('.look');
  let lookId=null,lastX,lastY;
  lookZone.onpointerdown=e=>{
    if(lookId!==null)return;
    lookId=e.pointerId;lookZone.setPointerCapture(lookId);
    lastX=e.clientX;lastY=e.clientY;
  };
  lookZone.onpointermove=e=>{
    if(e.pointerId!==lookId)return;
    const k=LOOK_SENS*camera.fov/72;
    yaw-=(e.clientX-lastX)*k;
    pitch=THREE.MathUtils.clamp(pitch-(e.clientY-lastY)*k,-MAX_PITCH,MAX_PITCH);
    lastX=e.clientX;lastY=e.clientY;
  };
  lookZone.onlostpointercapture=e=>{if(e.pointerId===lookId)lookId=null;};
  function reset(){stop();lookId=null;velocity.set(0,0,0);}
  async function setGyro(value){
    if(!value)disableGyro();
    gyroOn=value&&await enableGyro();
    return gyroOn;
  }
  const fwd = new THREE.Vector3();
  const right = new THREE.Vector3();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');

  function update(dt, world, low=false) {
    // Look = drag heading + (optional) gyro offset.
    tickGyro(dt);
    const g = getGyro();
    const gy = (gyroOn && g.active) ? g.yaw : 0;
    const gp = (gyroOn && g.active) ? g.pitch : 0;
    euler.set(Math.max(-MAX_PITCH, Math.min(MAX_PITCH, pitch + gp)), yaw + gy, 0);
    camera.quaternion.setFromEuler(euler);

    // Movement on the XZ plane, relative to where we're looking.
    camera.getWorldDirection(fwd);
    fwd.y = 0;
    if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1);
    fwd.normalize();
    right.crossVectors(fwd, camera.up).normalize();

    const speed=low?1.04:WALK_SPEED;
    const targetVx = (fwd.x * move.y + right.x * move.x) * speed;
    const targetVz = (fwd.z * move.y + right.z * move.x) * speed;
    const moving = (move.x * move.x + move.y * move.y) > 1e-4;
    const k = 1 - Math.exp(-(moving ? ACCEL : FRICTION) * dt);
    velocity.x += (targetVx - velocity.x) * k;
    velocity.z += (targetVz - velocity.z) * k;

    const nextX = camera.position.x + velocity.x * dt;
    const nextZ = camera.position.z + velocity.z * dt;
    const trees = world.getNearbyTrees(nextX, nextZ, PLAYER_RADIUS + 1);
    const { pos } = resolveCollisions(nextX, nextZ, PLAYER_RADIUS, trees);
    camera.position.x = pos[0];
    camera.position.z = pos[1];
    camera.position.y = terrainHeight(camera.position.x, camera.position.z) + EYE_HEIGHT;
  }


  function dispose() { root.remove();disableGyro(); }
  function arrive(angle){
    reset();yaw=0;pitch=angle;
    camera.position.set(0,terrainHeight(0,0)+EYE_HEIGHT,0);
    camera.rotation.set(pitch,0,0,'YXZ');
  }
  function nudge(dy,dx){
    yaw+=dy;
    pitch=THREE.MathUtils.clamp(pitch+dx,-MAX_PITCH,MAX_PITCH);
    camera.rotation.set(camera.rotation.x+dx,camera.rotation.y+dy,0,'YXZ');
  }
  return { update, dispose, setGyro, reset, arrive, nudge, isAuto:false };
}
