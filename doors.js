// Leaf meshes, pivots and poses are exported from the same Blender scene as the panoramas.
const doorProbeCenters = {
  entry:[367,514], coat:[338.5,477.9], linen:[590.5,594], bath:[585,398],
  king:[636,426], bedroom:[596,512], 'king-garden':[801,456], 'small-garden':[801,543],
  'study-long':[582,573], 'study-return':[607,591]
};
function doorProbe(id,file) {
  let key=id;
  if (id.startsWith('coat-')) key='coat';
  if (id.startsWith('linen-')) key='linen';
  if (/^(king|small)-(left|right)$/.test(id)) key=id.split('-')[0]+'-garden';
  if (id.startsWith('study-')) key=['study-a','study-b'].includes(id)?'study-long':'study-return';
  const suffix=key==='bath' && file.includes('-plaster-mosaic') ? '-mosaic' :
    file.includes('-one-bedroom') && ['bedroom','small-garden','king'].includes(key) ? '-one' :
    key==='bedroom' && file.includes('-plain-hall') ? '-plain' : '';
  return {name:key+suffix, center:doorProbeCenters[key], height:key.startsWith('study-')?1.22:1.25};
}

const pairedDoors = [
  ['coat','Coat closet doors',['coat-n','coat-s']],
  ['linen','Linen closet doors',['linen-w','linen-e']],
  ['king-garden','King bedroom garden doors',['king-left','king-right']],
  ['small-garden','Small bedroom garden doors',['small-left','small-right']],
  ['study-hanging','Hanging wardrobe doors',['study-a','study-b']],
  ['study-return','Linen wardrobe doors',['study-pocket','study-end']]
];
function availableDoorways(active,doors) {
  const result=new Map(), paired=new Set();
  for (const [id,label,members] of pairedDoors) {
    const leaves=members.filter(leaf=>active.includes(leaf));
    if (!leaves.length) continue;
    leaves.forEach(leaf=>paired.add(leaf));
    result.set(id,{label,leaves});
  }
  for (const id of active) if (!paired.has(id)) result.set(id,{label:doors[id].label,leaves:[id]});
  return result;
}
function doorIcon() {
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  const outline=document.createElementNS(ns,'path');
  outline.setAttribute('d','M6 9V2h15v20H6v-8 M2 11.5h13 M11 7.5l4.4 4-4.4 4');
  svg.append(outline);return svg;
}

function doorAnchor(id,spec,pose) {
  let x,y;
  if (spec.slide) {
    [x,y]=spec.anchor;
    // The pull on a pocketed leaf is inside the case. Use the exposed jamb.
    if (pose==='open' && ['study-a','study-b'].includes(id)) { x+=spec.slide[0]; y+=spec.slide[1]; }
  } else if (id==='bath') {
    x=pose==='closed'?594:pose==='ajar'?574:566.5; y=398.1;
  } else {
    const angle=spec.angles[pose==='open'?1:0]*Math.PI/180;
    x=spec.pivot[0]+Math.cos(angle)*spec.width*.58;
    y=spec.pivot[1]+Math.sin(angle)*spec.width*.58;
  }
  return new THREE.Vector3((x-510)*.020955,1.18,(y-400)*.020955);
}

const independentHallFile='pan-hall-no-laundry-cream-marble-plaster-mosaic-plain-hall.jpg';
function doorwayProjection() {
  return new THREE.ShaderMaterial({
    uniforms:{photo:{value:null},origin:{value:new THREE.Vector3()}},
    side:THREE.DoubleSide,toneMapped:false,
    vertexShader:`varying vec3 worldPoint;
      void main(){vec4 p=modelMatrix*vec4(position,1.);worldPoint=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`uniform sampler2D photo;uniform vec3 origin;varying vec3 worldPoint;
      void main(){vec3 d=normalize(worldPoint-origin);vec2 uv=vec2(.5+atan(d.x,-d.z)/6.28318530718,.5+asin(clamp(d.y,-1.,1.))/3.14159265359);
      gl_FragColor=texture2D(photo,uv);
      #include <colorspace_fragment>
      }`
  });
}

function createDoorControls({toggleBed,canvas,preview,camera,requestDraw,getView,getAlternate,save,legacyClosed,projector,onPosesChanged}) {
  const holder=document.getElementById('doorButtons');
  const bathroom=typeof createBathroomFinish==='function' ? createBathroomFinish() : null;
  const laundry=typeof createLaundryFinish==='function' ? createLaundryFinish() : null;
  const stateParam=new URLSearchParams(location.search).get('leaves') || '';
  let overrides=Object.fromEntries(stateParam.split(',').filter(k=>/^[\w-]+:[oc]$/.test(k)).map(k=>{
    const [id,s]=k.split(':');return [id,s==='c'?'closed':'open'];
  }));
  delete overrides.entry; // Older links could swing the front door.
  let doorways=new Map();
  let picker, view, token=0, ready=false, parts=[], staticParts=[], active=[], changed=[], depthGeometry;
  let visibleStates={}, baseStates={}, panelTextures=new Map(), fullPhoto=null, displayed=false;
  const buttons=new Map(), cachedProbes=new Map(), solids=new Map();
  const depthMat=new THREE.MeshBasicMaterial({colorWrite:false,side:THREE.DoubleSide});
  const blocker=new THREE.Mesh(new THREE.BufferGeometry(),depthMat);
  const staticScene=new THREE.Scene(), maskScene=new THREE.Scene(), leavesScene=new THREE.Scene();
  staticScene.add(blocker);
  // Floors in the picking map omit individual oak planks. A continuous floor
  // also gives the door-free photographs their correct floor parallax.
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(50,50),depthMat);
  floor.rotation.x=-Math.PI/2; floor.position.y=-.002;
  staticScene.add(floor);
  const sky=new THREE.Mesh(new THREE.SphereGeometry(29,48,24),depthMat);
  const scratch=new THREE.Scene();
  const roomShell=new THREE.Mesh(blocker.geometry,depthMat);
  scratch.add(roomShell,floor.clone(),sky);
  const screenMasks=new Map();
  projector?.screen.traverse(part=>{
    if (!part.isMesh) return;
    const mask=new THREE.Mesh(part.geometry,depthMat);
    mask.matrixAutoUpdate=false;screenMasks.set(part,mask);staticScene.add(mask);
  });
  const tmp=new THREE.Vector3(), ray=new THREE.Raycaster(), point=new THREE.Vector3();
  const unitBox=new THREE.BoxGeometry(1,1,1);
  function nativeMaterial(kind,cream) {
    const key=kind+cream;
    if (solids.has(key)) return solids.get(key);
    const colors={paint:0xeae5db,inset:0xe1dcd2,handle:cream?0x342e29:0xa98855,glass:0xc2d6d2};
    const mat=new THREE.MeshStandardMaterial({color:colors[kind],side:THREE.DoubleSide,
      emissive:kind==='paint'?0xa59e91:kind==='inset'?0x9c9588:0x000000,
      metalness:kind==='handle'?.58:0,roughness:kind==='glass'?.07:.46,
      transparent:kind==='glass',opacity:kind==='glass'?.14:1,depthWrite:kind!=='glass'});
    solids.set(key,mat);return mat;
  }
  const fillLight=new THREE.HemisphereLight(0xfff5df,0xa1988d,1.75);
  const daylight=new THREE.DirectionalLight(0xfff5e8,1.55); daylight.position.set(3,6,-2);
  function makeMesh(part,mat) {
    const m=new THREE.Mesh(part.mesh?.geometry || unitBox,mat);
    if (mat.isMeshStandardMaterial && !m.geometry.attributes.normal) m.geometry.computeVertexNormals();
    if (!part.mesh) {part.box.getCenter(m.position);part.box.getSize(m.scale);}
    return m;
  }
  function defaults(id,spec) {
    if (id==='bedroom' && view.one) return 'closed';
    return legacyClosed && spec.default==='open'?'closed':spec.default;
  }
  function probeTexture(name) {
    if (!cachedProbes.has(name)) {
      const promise=new THREE.TextureLoader().loadAsync('door-views/'+name+'.webp').then(t=>{
        t.colorSpace=THREE.SRGBColorSpace;return t;
      }).catch(e=>{cachedProbes.delete(name);throw e;});
      cachedProbes.set(name,promise);
    }
    return cachedProbes.get(name);
  }
  function setVisible(value) {
    for (const b of buttons.values()) {
      b.hidden=true;
      delete b.dataset.pointed;
    }
    ready=value;
  }
  function resetMeshes() {
    for (const slot of panelTextures.values()) {slot.mask.dispose();slot.photo.dispose();}
    panelTextures.clear();maskScene.clear();leavesScene.clear();leavesScene.add(fillLight,daylight);
    if (depthGeometry) {depthGeometry.depth.dispose();depthGeometry.fill.dispose();depthGeometry=null;}
  }
  function buttonFor(id) {
    if (!buttons.has(id)) {
      let b;
      if (id==='entry') {
        b=document.createElement('a');b.className='front-street-view';
        b.href='https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=40.683816%2C-73.997228';
        b.addEventListener('pointerleave',clearHover);
        b.target='_blank';b.rel='noopener noreferrer';b.textContent='Street View ↗';
        b.setAttribute('aria-label','Open Google Street View at 375 Clinton Street, Brooklyn (new tab)');
      } else if (id==='murphy-bed') {
        b=document.createElement('button');b.type='button';b.className='bed-action';
        b.addEventListener('click',toggleBed);
      } else {
        b=document.createElement('button');b.type='button';b.className='door-action';
        b.append(doorIcon(),document.createElement('span'));
        b.addEventListener('click',()=>toggle(id));
      }
      b.hidden=true;
      if(id==='murphy-bed')b.dataset.bed=id;else b.dataset.door=id;
      holder.append(b);
      buttons.set(id,b);
    }
    return buttons.get(id);
  }
  async function toggle(id) {
    if (!ready || !doorways.has(id)) return;
    const {leaves}=doorways.get(id), before=overrides, next={...before};
    const opening=leaves.every(leaf=>visibleStates[leaf]==='closed');
    for (const leaf of leaves) {
      // Bypass fronts stack on parallel tracks. Moving one uncovers the bay.
      const pose=opening && !(id==='study-hanging' && leaf==='study-b')?'open':'closed';
      if (pose===defaults(leaf,picker.doors[leaf])) delete next[leaf];
      else next[leaf]=pose;
    }
    overrides=next;
    const ok=await prepare();
    if (ok===false && overrides===next) {overrides=before;await prepare();return;}
    if (ok && overrides===next) save(Object.entries(next).map(([k,v])=>k+':'+v[0]).join(','));
  }
  function behindWall(id,baked,wallBoxes) {
    // Only cull if one solid, convex wall hides the entire swept bounding box
    // from this eye. Openings are independent wall sections in the model.
    const bounds=new THREE.Box3();
    for (const part of [...baked,...parts]) if (part.owner?.id===id) bounds.union(part.box);
    if (bounds.isEmpty() || bounds.containsPoint(view.eye))return false;
    const corners=[];
    for(const x of [bounds.min.x,bounds.max.x]) for(const y of [bounds.min.y,bounds.max.y])
      for(const z of [bounds.min.z,bounds.max.z]) corners.push(new THREE.Vector3(x,y,z));
    return wallBoxes.some(wall=>!wall.box.containsPoint(view.eye) && corners.every(corner=>{
      const direction=corner.clone().sub(view.eye),distance=direction.length();
      ray.set(view.eye,direction.normalize());
      return ray.ray.intersectBox(wall.box,point) && point.distanceTo(view.eye)<distance-.02;
    }));
  }
  function shapeAvailable(id) {return parts.some(p=>p.owner?.id===id);}
  async function prepare() {
    const serial=++token;setVisible(false);
    const candidate=getView();
    if (!candidate) return;
    try {
      picker=await loadMeasurementData();
      if (serial!==token)return;
      view=candidate;
      baseStates={}; visibleStates={};
      for (const [id,spec] of Object.entries(picker.doors)) {
        baseStates[id]=bakedDoorPose(id,spec,view.file);
        visibleStates[id]=overrides[id] || defaults(id,spec);
      }
      const hallMatches=view.file===independentHallFile;
      const hallCamera=view.stop==='hall';
      const useClosedHall=hallMatches && visibleStates.bedroom==='closed';
      const photographs=new Set();
      function loadProbe(name) {photographs.add(name);return probeTexture(name);}
      const [hallPhoto,finishLayer]=await Promise.all([useClosedHall ? loadProbe('hall-glazed-closed') : null,bathroom?.load(view),laundry?.load(view.creamLaundry)]);
      if(serial!==token)return;
      if(useClosedHall)baseStates.bedroom='closed';
      const baked=picker.configure(view.file,baseStates);
      const shut=picker.configure(view.file,Object.fromEntries(Object.keys(picker.doors).map(id=>[id,'closed'])));
      parts=picker.configure(view.file,visibleStates);
      active=Object.keys(picker.doors).filter(shapeAvailable);
      doorways=availableDoorways(active,picker.doors);
      const walls=parts.filter(part=>part.wallBox);
      changed=active.filter(id=>baseStates[id]!==visibleStates[id] && !behindWall(id,baked,walls));
      // Use same-camera native pixels when the exact companion panorama exists.
      // Other combinations reconstruct only the vacated leaf from a local 4K capture.
      const alternate=getAlternate(view.file);
      const entries=await Promise.all(changed.map(async id=>{
        const matched=alternate && picker.doors[id].default==='open' &&
          !(id==='bedroom' && view.one) && bakedDoorPose(id,picker.doors[id],alternate.file)===visibleStates[id];
        const probe=doorProbe(id,view.file);
        const hallBath=hallCamera && id==='bath';
        const sameEye=Boolean(matched || hallMatches || hallBath);
        const background=hallBath && !view.file.includes('-plaster-mosaic') ? 'hall-clear-original' :
          hallMatches || hallBath ? 'hall-clear' : probe.name;
        const photo=matched ? await alternate.texture() : await loadProbe(background);
        return {id,probe,photo,matched,sameEye};
      }));
      if (serial!==token)return;
      resetMeshes();
      bathroom?.set(view.directBathFinish?null:finishLayer,parts,view.eye);
      laundry?.set(view.creamLaundry,parts,view.eye,hallPhoto||view.photo);
      fullPhoto=hallPhoto;
      for(const [name,promise] of cachedProbes) {
        if(photographs.has(name))continue;
        cachedProbes.delete(name);promise.then(texture=>texture.dispose(),()=>{});
      }
      const changedSet=new Set(changed);
      // A transparent shower pane must not pin the photograph of the tile behind
      // it to the much closer plane of the glass, or conceal a moving door.
      staticParts=parts.filter(p=>!p.glazing && !changedSet.has(p.owner?.id));
      if (changed.length) {
        depthGeometry=buildDimensionSurface(staticParts);
        blocker.geometry=roomShell.geometry=depthGeometry.depth;
      }
      for (const {id,probe,photo,matched,sameEye} of entries) {
        const ref=active.indexOf(id)+1;
        const mask=new THREE.MeshBasicMaterial({colorWrite:false,side:THREE.DoubleSide,depthWrite:true,
          stencilWrite:true,stencilRef:ref,stencilFunc:THREE.AlwaysStencilFunc,stencilZPass:THREE.ReplaceStencilOp});
        const projection=doorwayProjection();projection.uniforms.photo.value=photo;
        if (!sameEye) projection.uniforms.origin.value.set((probe.center[0]-510)*.020955,probe.height,(probe.center[1]-400)*.020955).sub(view.eye);
        Object.assign(projection,{stencilWrite:true,stencilRef:ref,stencilFunc:THREE.EqualStencilFunc,stencilWriteMask:0});
        panelTextures.set(id,{mask,photo:projection});
        for (const p of baked) if (p.owner?.id===id) maskScene.add(makeMesh(p,mask));
        // Restore the opening jamb to jamb. This also covers the baked shadow
        // and bevel on either side of the original painted leaf.
        if (baseStates[id]!=='closed') for (const p of shut) if (p.owner?.id===id) maskScene.add(makeMesh(p,mask));
        for (const p of parts) if (p.owner?.id===id) {
          // Only actual glazing transmits the view beyond the door. A panorama
          // sampled on moving stiles or a slab can imprint the room onto them.
          leavesScene.add(makeMesh(p,nativeMaterial(p.owner.surface,view.cream)));
        }
      }
      for (const [id,{leaves,label}] of doorways) {
        const b=buttonFor(id);
        if (id==='entry') continue;
        const open=leaves.some(leaf=>visibleStates[leaf]!=='closed');
        const action=open?'Close':'Open';
        b.title=action+' '+label.toLowerCase();b.setAttribute('aria-label',b.title);
        b.lastElementChild.textContent=action;b.dataset.action=action.toLowerCase();
      }
      updateSightlines();
      displayed=ready=true;onPosesChanged?.();requestDraw();return true;
    } catch(err) {
      if (serial!==token)return;
      console.warn('Door controls',err);
      document.getElementById('instruction').textContent='Door view could not load. Try the door again.';
      return false;
    }
  }
  const doorButtonReach=2; // metres from the camera to the visible door handle
  const anchors=new Map();
  function obstructed(anchor,id) {
    const direction=anchor.clone().sub(view.eye),limit=direction.length()-.07;
    ray.set(view.eye,direction.normalize());
    for (const part of parts) {
      if (part.owner?.id===id || !ray.ray.intersectBox(part.box,point)) continue;
      if (point.distanceTo(view.eye)>limit && !part.box.containsPoint(view.eye)) continue;
      if (!part.mesh || ray.intersectObject(part.mesh,false).some(hit=>hit.distance<limit))return true;
    }
    return false;
  }
  function updateSightlines() {
    anchors.clear();
    const visible=new Map();
    for (const id of active) {
      const spec=picker.doors[id], pose=visibleStates[id];
      const positions=[doorAnchor(id,spec,pose)];
      // An open leaf can disappear behind its own wall. Keep its control at
      // the opening when there is a clear line of sight through that opening.
      if (pose!=='closed') positions.push(doorAnchor(id,spec,'closed'));
      const free=positions.find(a=>(id==='entry' || a.distanceTo(view.eye)<=doorButtonReach) && !obstructed(a,id));
      if (free) visible.set(id,free);
    }
    if (view.bedPose) {
      const up=view.bedPose==='up', id='murphy-bed',button=buttonFor(id);
      button.textContent=up?'↓ Lower bed':'↑ Fold bed up';
      button.setAttribute('aria-label',up?'Lower Murphy bed':'Fold Murphy bed up');
      // The front of the stowed panel and the top of the duvet are different surfaces.
      for (const x of [4.42,4.95,3.86]) {
        const anchor=new THREE.Vector3(x,up?1.05:.73,up?2.45:3.16);
        if (!obstructed(anchor,id)){anchors.set(id,anchor.sub(view.eye));break;}
      }
    }
    for (const [id,{leaves}] of doorways) {
      const points=leaves.map(leaf=>visible.get(leaf)).filter(Boolean);
      if (!points.length) continue;
      // The meeting stile gives a pair one stable target between the leaves.
      const center=points[0].clone();
      if (points.length===2) {
        center.lerp(points[1],.5);
        if (obstructed(center,leaves[0]) && obstructed(center,leaves[1])) center.copy(points[0]);
      }
      anchors.set(id,center.sub(view.eye));
    }
  }
  function placeButtons() {
    if (!ready) return;
    const width=preview.clientWidth,height=preview.clientHeight;
    const occupied=[];
    for (const [id,offset] of [...anchors].sort((a,b)=>a[1].lengthSq()-b[1].lengthSq())) {
      tmp.copy(offset).project(camera);
      let x=(1+tmp.x)*width/2,y=(1-tmp.y)*height/2;
      const b=buttons.get(id);
      b.hidden=tmp.z<0 || tmp.z>1 || x<12 || x>width-12 || y<20 || y>height-20;
      if (b.hidden)continue;
      for (const pos of occupied) if (Math.abs(x-pos.x)<46 && Math.abs(y-pos.y)<36)y=pos.y+38;
      if (y>height-18) {b.hidden=true;continue;}
      occupied.push({x,y});
      if (id==='entry' || id==='murphy-bed') x=Math.max(b.offsetWidth/2,Math.min(width-b.offsetWidth/2,x));
      b.style.left=x+'px';b.style.top=y+'px';
    }
  }
  let hoverFrame=0, hoverPoint;
  function checkFrontHover() {
    hoverFrame=0;
    const front=buttons.get('entry');
    if (!ready || !front || front.hidden || !hoverPoint) return;
    const rect=canvas.getBoundingClientRect();
    const ndc=new THREE.Vector2((hoverPoint.x-rect.left)*2/rect.width-1,1-(hoverPoint.y-rect.top)*2/rect.height);
    ray.setFromCamera(ndc,camera);ray.ray.origin.copy(view.eye);
    let closest=Infinity;
    for (const p of parts) {
      if (p.owner?.id!=='entry' || !ray.ray.intersectBox(p.box,point)) continue;
      const d=p.mesh?ray.intersectObject(p.mesh,false)[0]?.distance:point.distanceTo(view.eye);
      if (d!=null) closest=Math.min(closest,d);
    }
    const hit=Number.isFinite(closest) && !obstructed(ray.ray.at(closest,new THREE.Vector3()),'entry');
    if (hit) front.dataset.pointed='true';
    else delete front.dataset.pointed;
  }
  canvas.addEventListener('pointermove',e=>{
    if (e.pointerType!=='mouse' || e.buttons || !ready) return;
    hoverPoint={x:e.clientX,y:e.clientY};
    if (!hoverFrame) hoverFrame=requestAnimationFrame(checkFrontHover);
  });
  function clearHover(){
    hoverPoint=null;
    const group=buttons.get('entry');
    if (group)delete group.dataset.pointed;
  }
  canvas.addEventListener('pointerleave',e=>{if (e.relatedTarget!==buttons.get('entry')) clearHover();});
  canvas.addEventListener('pointerdown',clearHover);
  function render(renderer) {
    if (!displayed)return;
    if (ready) placeButtons();
    if (!panelTextures.size){laundry?.render(renderer,camera);bathroom?.render(renderer,camera);return;}
    for (const scene of [staticScene,maskScene,leavesScene,scratch])scene.position.copy(view.eye).negate();
    for (const mask of screenMasks.values()) mask.visible=false;
    if (projector?.root.visible) projector.screen.traverseVisible(part=>{
      const mask=screenMasks.get(part);if (!mask) return;
      mask.visible=true;mask.matrix.copy(part.matrixWorld);
      mask.matrix.elements[12]+=view.eye.x;mask.matrix.elements[13]+=view.eye.y;mask.matrix.elements[14]+=view.eye.z;
      mask.matrixWorldNeedsUpdate=true;
    });
    const autoClear=renderer.autoClear;renderer.autoClear=false;
    try {
      renderer.clear(false,true,true);
      renderer.render(staticScene,camera);
      renderer.render(maskScene,camera);
      renderer.clearDepth();
      // Only the old door silhouettes are repainted. The stencil keeps all other
      // photographic pixels intact, and the room mesh supplies the missing parallax.
      for (const slot of panelTextures.values()) {
        scratch.overrideMaterial=slot.photo;
        renderer.render(scratch,camera);
      }
      renderer.clearDepth();
      renderer.render(staticScene,camera);
      renderer.render(leavesScene,camera);
      laundry?.render(renderer,camera);
      bathroom?.render(renderer,camera);
    } finally {renderer.autoClear=autoClear;}
  }
  return {prepare,preloadFinish:(planPos,bathroomFinish,creamLaundry)=>Promise.all([bathroom?.load({planPos,bathroomFinish}),laundry?.load(creamLaundry)]),
    loading(){token++;setVisible(false);},clear(){token++;displayed=false;setVisible(false);},render,
    get photo(){return displayed?fullPhoto:null;},
    get poses(){return ready?visibleStates:undefined;}};
}
