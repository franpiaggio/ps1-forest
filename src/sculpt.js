import * as THREE from 'three';

// Assemble coloured facets once. A complete rock garden or flower patch is a
// single mesh, and all copies of the same patch share one instanced draw.
export function sculpt() {
  const pos=[],rgb=[], color=new THREE.Color();
  const axis=new THREE.Vector3(0,1,0), q=new THREE.Quaternion(), v=new THREE.Vector3();
  function add(geom, tint, x,y,z, sx,sy,sz, rotation) {
    const a=geom.attributes.position, idx=geom.index;
    color.set(tint);
    for(let j=0;j<(idx?idx.count:a.count);j++){
      v.fromBufferAttribute(a,idx?idx.getX(j):j);
      v.set(v.x*sx,v.y*sy,v.z*sz);
      if(rotation)v.applyQuaternion(rotation);
      pos.push(v.x+x,v.y+y,v.z+z);rgb.push(color.r,color.g,color.b);
    }
    geom.dispose();
  }
  function oval(tint,x,y,z,w,h,d,angle=0,detail=0) {
    q.setFromAxisAngle(new THREE.Vector3(0,0,1),angle);
    add(new THREE.IcosahedronGeometry(1,detail),tint,x,y,z,w,h,d,q);
  }
  function stem(tint,a,b,r,end=r*.65,n=5){
    const [x,y,z]=a,[u,j,k]=b;
    v.set(u-x,j-y,k-z);
    const len=v.length();
    q.setFromUnitVectors(axis,v.normalize());
    add(new THREE.CylinderGeometry(end,r,len,n),tint,(x+u)/2,(y+j)/2,(z+k)/2,1,1,1,q);
  }
  function finish(){
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    geo.computeVertexNormals();
    return geo;
  }
  return {oval,stem,finish};
}
