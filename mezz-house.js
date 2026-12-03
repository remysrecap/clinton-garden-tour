// These camera-matched layers carry the finish through the doorway without
// baking the hall furnishings, door positions or bedroom layout into the bath.
function createBathroomFinish() {
  const folders={
    'mezz-house':'bath-designs/mezz-tiled-wall-v2/',
    'plum-brass':'bath-designs/plum-stripes-ledge/'
  };
  const step=.020955;
  const loader=new THREE.TextureLoader(), cache=new Map();
  const manifests=new Map();
  let active=null, surface=null, doorSurface=null;
  const depthMaterial=new THREE.MeshBasicMaterial({colorWrite:false,side:THREE.DoubleSide});
  const depthScene=new THREE.Scene(), photoScene=new THREE.Scene();
  const blocker=new THREE.Mesh(new THREE.BufferGeometry(),depthMaterial);
  depthScene.add(blocker);
  // Only the exposed part of the slider may cover the new bathroom photograph.
  // Mark visible door fragments after the jambs and pocket wall have written depth.
  const doorScene=new THREE.Scene();
  const doorMask=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({
    colorWrite:false,depthWrite:false,side:THREE.DoubleSide,stencilWrite:true,
    stencilRef:1,stencilFunc:THREE.AlwaysStencilFunc,stencilZPass:THREE.ReplaceStencilOp
  }));
  doorScene.add(doorMask);
  const material=new THREE.MeshBasicMaterial({transparent:true,toneMapped:false,depthWrite:false});
  const room=new THREE.Mesh(new THREE.SphereGeometry(62,96,50),material);
  room.geometry.scale(-1,1,1);room.rotation.y=-Math.PI/2;
  const opening=new THREE.Mesh(new THREE.PlaneGeometry(36*step,2.08),material);
  photoScene.add(room,opening);
  async function load(view) {
    const finish=view.bathroomFinish;
    const folder=folders[finish];
    if (!folder) return null;
    if (!manifests.has(finish)) manifests.set(finish,fetch(folder+'views.json').then(r=>{
      if(!r.ok) throw Error('Bathroom finish index unavailable');
      return r.json();
    }).catch(e=>{manifests.delete(finish);throw e;}));
    const eyeKey=view.planPos.join('_');
    const entry=(await manifests.get(finish))[eyeKey];
    if (!entry) return null;
    const key=finish+':'+eyeKey;
    if (!cache.has(key)) cache.set(key,loader.loadAsync(folder+eyeKey+'.webp').then(texture=>{
      texture.colorSpace=THREE.SRGBColorSpace;
      return {key,texture,inside:entry.inside};
    }).catch(e=>{cache.delete(key);throw e;}));
    return cache.get(key);
  }
  function set(layer,parts,eye) {
    active=layer;
    if(surface){surface.depth.dispose();surface.fill.dispose();surface=null;}
    if(doorSurface){doorSurface.depth.dispose();doorSurface.fill.dispose();doorSurface=null;}
    if (!active) return;
    material.map=layer.texture;material.needsUpdate=true;
    for(const [key,photo] of cache) if(key!==layer.key && cache.size>2){
      cache.delete(key);photo.then(p=>p.texture.dispose(),()=>{});
    }
    const occluders=layer.inside ? parts.filter(p=>p.wallBox) : parts.filter(p=>!p.glazing || p.owner);
    material.stencilWrite=layer.inside;
    material.stencilFunc=THREE.NotEqualStencilFunc;material.stencilRef=1;material.stencilWriteMask=0;
    if(layer.inside){
      doorSurface=buildDimensionSurface(parts.filter(p=>p.owner?.id==='bath'));
      doorMask.geometry=doorSurface.depth;doorScene.position.copy(eye).negate();
    }
    surface=buildDimensionSurface(occluders);blocker.geometry=surface.depth;
    depthScene.position.copy(eye).negate();
    room.visible=layer.inside;opening.visible=!layer.inside;
    opening.position.set((583-510)*step,1.04,(395.05-400)*step).sub(eye);
  }
  function render(renderer,camera){
    if(!active)return;
    const auto=renderer.autoClear;renderer.autoClear=false;
    try{
      renderer.clear(false,true,true);
      renderer.render(depthScene,camera);
      if(active.inside){
        renderer.render(doorScene,camera);
        renderer.clearDepth();
      }
      renderer.render(photoScene,camera);
    }finally{renderer.autoClear=auto;}
  }
  return {load,set,render};
}
