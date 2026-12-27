import * as THREE from 'three';

// A ring is fixed to one joint. Joining adjacent rings keeps a continuous
// surface across the bends without scaling the skull, torso or long bones.
// A single indexed mesh covers the entire animal, including the eyes.
export function pelt(material) {
  const rig = new THREE.Group();
  const slots = [], xyz = [], colors = [], faces = [];
  const color = new THREE.Color();
  function pivot(parent = rig, x = 0, y = 0, z = 0) {
    const node = new THREE.Object3D();
    node.position.set(x,y,z);
    node.rotation.order = 'YXZ';
    parent.add(node);
    return node;
  }
  function vertex(node,x,y,z,tint) {
    xyz.push(x,y,z);
    color.set(tint);
    colors.push(color.r,color.g,color.b);
    slots.push(node);
    return slots.length-1;
  }

  // Local +X points towards the muzzle. The angle rotates the section
  // normal in the sagittal plane, e.g. -PI/2 for a downward leg.
  function loft(rows, paint, sides = 12) {
    let prev;
    for (let i=0; i<rows.length; i++) {
      const [node,x,y,z,h,w,a=0] = rows[i];
      const first = slots.length;
      const ca = Math.cos(a), sa = Math.sin(a);
      for (let j=0; j<sides; j++) {
        const t = j*2*Math.PI/sides, u = Math.cos(t), v = Math.sin(t);
        const tint = typeof paint === 'function' ? paint(i,u,v) : paint;
        vertex(node, x-h*u*sa, y+h*u*ca, z+w*v, tint);
      }
      for (let j=0; j<sides; j++) {
        const k = (j+1)%sides;
        if (i) faces.push(prev+j,prev+k,first+j, first+j,prev+k,first+k);
        if (j>0 && k) {
          if (!i) faces.push(first,first+k,first+j);
          if (i===rows.length-1) faces.push(first,first+j,first+k);
        }
      }
      prev=first;
    }
  }
  function oval(node,tint,x,y,z,rx,ry,rz,n=8) {
    loft([-.985,-.65,0,.65,.985].map(k=>{
      const s=Math.sqrt(1-k*k);
      return [node,x+rx*k,y,z,ry*s,rz*s];
    }),tint,n);
  }
  // Antler beams curve in all three dimensions. The depth axis of each
  // section is perpendicular to both the tangent and its in-plane normal.
  function beam(node,path,paint) {
    let prev;
    for (let i=0;i<path.length;i++) {
      const [x,y,z,r]=path[i], p=path[Math.max(0,i-1)], q=path[Math.min(path.length-1,i+1)];
      const dir=new THREE.Vector3(q[0]-p[0],q[1]-p[1],q[2]-p[2]).normalize();
      const up=new THREE.Vector3(-dir.y,dir.x,0).normalize();
      const side=new THREE.Vector3().crossVectors(dir,up);
      const first=slots.length;
      for(let j=0;j<6;j++){
        const a=j*Math.PI/3, s=Math.cos(a)*r, d=Math.sin(a)*r;
        vertex(node,x+s*up.x+d*side.x,y+s*up.y+d*side.y,z+d*side.z,
          paint[Math.min(i,paint.length-1)]);
        if(i){
          const k=(j+1)%6;
          faces.push(prev+j,prev+k,first+j,first+j,prev+k,first+k);
        }
      }
      prev=first;
    }
  }

  function finish() {
    const geometry = new THREE.BufferGeometry();
    const pos = new THREE.Float32BufferAttribute(xyz,3).setUsage(THREE.DynamicDrawUsage);
    geometry.setIndex(faces);
    geometry.setAttribute('position',pos);
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    const mesh = new THREE.Mesh(geometry,material);
    // A conservative bound includes outstretched feet and antler tips.
    geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,1,0),2.45);
    function pose(){
      rig.updateMatrixWorld(true);
      const out=pos.array;
      for(let i=0,k=0;i<slots.length;i++,k+=3){
        const e=slots[i].matrixWorld.elements, x=xyz[k],y=xyz[k+1],z=xyz[k+2];
        out[k]=x*e[0]+y*e[4]+z*e[8]+e[12];
        out[k+1]=x*e[1]+y*e[5]+z*e[9]+e[13];
        out[k+2]=x*e[2]+y*e[6]+z*e[10]+e[14];
      }
      pos.needsUpdate=true;
    }
    pose();
    // Flat-shaded Lambert uses face derivatives for the animated surface.
    geometry.computeVertexNormals();
    return {mesh,pose};
  }
  return {pivot,loft,oval,beam,finish};
}
