// The 4K captures contain the Original laundry tower. Refinish only its actual
// cabinet surfaces, retaining the photographed shadows, bevels and reflections.
function createLaundryFinish() {
  const scene=new THREE.Scene();
  const depth=new THREE.MeshBasicMaterial({colorWrite:false,side:THREE.DoubleSide});
  const blocker=new THREE.Mesh(new THREE.BufferGeometry(),depth);
  blocker.renderOrder=-2;
  scene.add(blocker);
  const materials=[false,true].map(hardware=>new THREE.ShaderMaterial({
    side:THREE.DoubleSide,toneMapped:false, uniforms:{photo:{value:null}},
    vertexShader:`varying vec3 direction;
      void main(){vec4 p=modelMatrix*vec4(position,1.);direction=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`uniform sampler2D photo;varying vec3 direction;
      void main(){vec3 d=normalize(direction);
        vec2 uv=vec2(.5+atan(d.x,-d.z)/6.28318530718,.5+asin(clamp(d.y,-1.,1.))/3.14159265359);
        vec3 c=texture2D(photo,uv).rgb;
        ${hardware ? 'float l=dot(c,vec3(.2126,.7152,.0722)); c=vec3(1.,.95,.88)*(.013+.10*l+.21*l*l);' :
        'c*=vec3(1.025,.91,.785);'}
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }));
  let pending, surface, active=false;
  const bounds=new THREE.Box3();
  async function build(){
    const response=await fetch('laundry-mesh-v1.bin');
    if(!response.ok)throw Error('Laundry cabinet geometry unavailable');
    const bytes=await response.arrayBuffer(), header=new DataView(bytes);
    let offset=0;
    for(const material of [depth,...materials]){
      const count=header.getUint32(offset,true), indices=header.getUint32(offset+4,true);
      offset+=8;
      const coords=new Int16Array(bytes,offset,3*count);
      offset+=coords.byteLength;
      const triangles=new Uint16Array(bytes,offset,indices);
      offset+=triangles.byteLength;
      const geometry=new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(Float32Array.from(coords,v=>v*.001),3));
      geometry.setIndex(new THREE.BufferAttribute(triangles,1));
      geometry.computeBoundingBox();bounds.union(geometry.boundingBox);
      const mesh=new THREE.Mesh(geometry,material);
      mesh.renderOrder=material===depth?-1:0;
      scene.add(mesh);
    }
  }
  function load(selected){
    if(!selected)return null;
    return pending??=build().catch(error=>{pending=null;throw error;});
  }
  function set(selected,parts,eye,photo){
    active=selected;
    if(surface){surface.depth.dispose();surface.fill.dispose();surface=null;}
    if(!active)return;
    const corridor=bounds.clone().expandByPoint(eye);
    surface=buildDimensionSurface(parts.filter(p=>!p.laundry && !p.glazing && p.box.intersectsBox(corridor)));
    blocker.geometry=surface.depth;
    scene.position.copy(eye).negate();
    for(const material of materials)material.uniforms.photo.value=photo;
  }
  function render(renderer,camera){
    if(!active)return;
    const auto=renderer.autoClear;renderer.autoClear=false;
    try{renderer.clearDepth();renderer.render(scene,camera);}
    finally{renderer.autoClear=auto;}
  }
  return {load,set,render};
}
