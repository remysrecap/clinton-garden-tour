// Positions from the editable Blender scene, in the walkthrough's X/right, Y/up, Z/south frame.
function dimensionFlags(file) {
  const study = file.startsWith('study-renders/');
  const one = file.includes('-one-bedroom');
  const closed = file.includes('-room-doors-closed') || file.includes('-doors-closed');
  const flags = new Set([
    one ? 'one' : 'two', study ? 'study' : 'existing',
    file.includes('-cream-marble') ? 'cream' : 'originalKitchen',
    file.includes('-plaster-mosaic') ? 'mosaic' : 'originalBath',
    closed ? 'doorClosed' : 'doorOpen', closed || one ? 'glazedClosed' : 'glazedOpen'
  ]);
  if (!file.includes('-plain-hall')) flags.add('decor');
  if (!file.includes('-no-laundry')) flags.add('laundry');
  if (study) flags.add(file.includes('option-2b-') ? 'studyB' : 'studyA');
  else if (!one) flags.add(file.includes('-double') ? 'full' : /-closed(?:-|\.jpg)/.test(file.replace('-room-doors-closed','')) ? 'stowed' : 'murphy');
  return flags;
}

function bakedDoorPose(id, spec, file) {
  if (id==='bedroom' && file.includes('-one-bedroom')) return 'closed';
  if (spec.default==='open' && (file.includes('-room-doors-closed') || file.includes('-doors-closed'))) return 'closed';
  return spec.default;
}

let measurementData;
function loadMeasurementData() {
  return measurementData ??= fetch(document.getElementById('showDimensions').dataset.src)
    .then(response => {
      if (!response.ok) throw Error('Measurement map unavailable');
      return response.json();
    }).then(createDimensionPicker).catch(error=>{measurementData=null;throw error;});
}

function createDimensionPicker(data) {
  const vector = (array, offset) => new THREE.Vector3().fromArray(array, offset).multiplyScalar(.001);
  const material = new THREE.MeshBasicMaterial({side: THREE.DoubleSide});
  const owners = new Map();
  for (const [id,door] of Object.entries(data.doors || {})) {
    for (const [index, surface] of Object.entries(door.pieces)) owners.set(+index, {id,surface});
  }
  const parts = data.parts.map(([group, condition, bounds, vertices, indices], index) => {
    const box = new THREE.Box3(vector(bounds, 0), vector(bounds, 3));
    let mesh;
    if (vertices) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices.map(v => v * .001), 3));
      geometry.setIndex(indices);
      mesh = new THREE.Mesh(geometry, material);
    }
    const wallBox=!mesh && /^Wall (?:finish )?section$/.test(data.groups[group]?.[0]);
    const owner=owners.get(index);
    const glazing=owner?.surface==='glass' || data.groups[group]?.[0]==='Shower glass panel';
    return {group, condition, box, mesh, wallBox, owner, glazing, laundry:data.conditions[condition].includes('laundry')};
  });
  let previousFile, previousStates, previousMask, visible;
  const point = new THREE.Vector3(), hits = [];
  function configure(file, states) {
    if (file !== previousFile || states !== previousStates) {
      const flags = dimensionFlags(file);
      for (const [id,door] of Object.entries(data.doors || {}))
        flags.add('leaf:'+id+':'+(states?.[id] || bakedDoorPose(id,door,file)));
      const enabled = data.conditions.map(tags => tags.every(t => flags.has(t)));
      const mask = enabled.map(Number).join('');
      if (mask !== previousMask) {
        visible = parts.filter(part => enabled[part.condition]);
        previousMask = mask;
      }
      previousFile = file;
      previousStates = states;
    }
    return visible;
  }
  function pick(raycaster, file, limit = Infinity, states) {
    configure(file, states);
    let nearest = limit, selected = -1;
    for (const {group, box, mesh} of visible) {
      if (!raycaster.ray.intersectBox(box, point)) continue;
      let distance = point.distanceTo(raycaster.ray.origin);
      if (distance > nearest && !box.containsPoint(raycaster.ray.origin)) continue;
      if (mesh) {
        hits.length = 0;
        mesh.raycast(raycaster, hits);
        if (!hits.length) continue;
        distance = Math.min(...hits.map(hit => hit.distance));
      }
      if (distance > .006 && (distance < nearest || (distance === nearest && group >= 0))) {
        nearest = distance;
        selected = group; // An unlabelled nearer surface also occludes measurements.
      }
    }
    return data.groups[selected];
  }
  // Both picking and highlighting use this same filtered set, including occluders.
  pick.configure=configure;
  pick.doors=data.doors;
  pick.visibleParts = () => visible;
  pick.groupIndex = hit => data.groups.indexOf(hit);
  return pick;
}

// Batch the active configuration into one depth pass and one tinted draw range.
// Every selected furniture component shares its group, including legs and rails.
function buildDimensionSurface(parts) {
  const positions = [], indices = [], ranges = new Map();
  const boxFaces = [0,2,3,0,3,1,4,5,7,4,7,6,0,1,5,0,5,4,
                    2,6,7,2,7,3,0,4,6,0,6,2,1,3,7,1,7,5];
  for (const {group, mesh, box} of [...parts].sort((a,b) => a.group-b.group)) {
    const offset = positions.length / 3;
    const first = indices.length;
    if (mesh) {
      for (const v of mesh.geometry.attributes.position.array) positions.push(v);
      for (const i of mesh.geometry.index.array) indices.push(offset+i);
    } else {
      for (let i=0; i<8; i++) positions.push(
        (i&1 ? box.max : box.min).x, (i&2 ? box.max : box.min).y, (i&4 ? box.max : box.min).z);
      for (const i of boxFaces) indices.push(offset+i);
    }
    if (!ranges.has(group)) ranges.set(group,{start:first,count:0});
    ranges.get(group).count += indices.length-first;
  }
  const depth = new THREE.BufferGeometry();
  depth.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  depth.setIndex(indices);
  const fill = new THREE.BufferGeometry();
  fill.setAttribute('position',depth.attributes.position);
  fill.setIndex(depth.index);
  return {depth,fill,ranges};
}

function createDimensionHighlight(projector) {
  const scene = new THREE.Scene(), room = new THREE.Group();
  scene.add(room);
  const depthMaterial = new THREE.MeshBasicMaterial({side:THREE.DoubleSide,colorWrite:false});
  const tint = new THREE.MeshBasicMaterial({
    color:0x429f95, transparent:true, opacity:.37, depthWrite:false,
    side:THREE.DoubleSide, toneMapped:false
  });
  tint.forceSinglePass = true;
  // The projector is drawn live over the panorama. Copy its current pose into the
  // depth pass so a lowered screen also masks the highlighted joinery behind it.
  const screenMasks = new Map();
  projector.screen.traverse(part => {
    if (!part.isMesh) return;
    const mask = new THREE.Mesh(part.geometry,depthMaterial);
    mask.matrixAutoUpdate=false;
    screenMasks.set(part,mask);
    scene.add(mask);
  });
  let previousParts, surface;
  function select(parts, group, eye) {
    if (parts !== previousParts) {
      if (surface) {
        room.clear(); surface.depth.dispose(); surface.fill.dispose();
      }
      surface=buildDimensionSurface(parts);
      room.add(new THREE.Mesh(surface.depth,depthMaterial),new THREE.Mesh(surface.fill,tint));
      previousParts=parts;
    }
    const {start,count}=surface.ranges.get(group);
    surface.fill.setDrawRange(start,count);
    room.position.copy(eye).negate();
  }
  function render(renderer,camera) {
    for (const mask of screenMasks.values()) mask.visible=false;
    if (projector.root.visible) projector.screen.traverseVisible(part => {
      const mask=screenMasks.get(part);
      if (mask) {
        mask.visible=true;
        mask.matrix.copy(part.matrixWorld);
        mask.matrixWorldNeedsUpdate=true;
      }
    });
    const autoClear=renderer.autoClear;
    renderer.autoClear=false;
    try {
      renderer.clearDepth();
      renderer.render(scene,camera);
    } finally { renderer.autoClear=autoClear; }
  }
  return {select,render};
}

function dimensionLength(mm) {
  const halfInches = Math.round(mm / 12.7);
  if (!halfInches) return '<½″';
  const feet = Math.floor(halfInches / 24), inches = Math.floor(halfInches % 24 / 2);
  const fraction = halfInches % 2 ? '½' : '';
  return (feet ? feet + '′' : '') + (inches || fraction || !feet ? (feet ? ' ' : '') + (inches || (fraction ? '' : '0')) + fraction + '″' : '');
}

function dimensionText([name, bounds]) {
  const [x, h, z] = bounds.slice(3).map((v, i) => v - bounds[i]);
  const long = Math.max(x,z), short = Math.min(x,z);
  const measure = (label, value) => label + ' ' + dimensionLength(value);
  if (/wall|mirror|glass panel|wardrobe door|television|display/i.test(name))
    return [measure('Width',long), measure('Height',h)].join(' · ');
  const slab = /top|shelf/i.test(name);
  return [measure('Length',long), measure('Width',short), measure(slab ? 'Thickness' : 'Height',h)].join(' · ');
}

function installDimensions({canvas, camera, preview, current, screenDistance, saveEnabled, projector, requestDraw}) {
  const toggle = document.getElementById('showDimensions');
  const tip = document.getElementById('dimensionTip');
  const help = document.getElementById('dimensionHelp');
  const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let pick, highlight, loading, scheduled = false, cursor, touch, selected;
  const hint = 'Hover or tap an item. With the tour focused, press Enter to measure the center.';
  function hide() {
    tip.hidden = true;
    if (selected) { selected = null; requestDraw(); }
  }
  function clear() { cursor = touch = null; hide(); }
  function drawTip() {
    scheduled = false;
    if (!toggle.checked || !cursor || !pick) return hide();
    const view = current(), rect = canvas.getBoundingClientRect();
    const x = cursor.x - rect.left, y = cursor.y - rect.top;
    if (!view || x < 0 || x >= rect.width || y < 0 || y >= rect.height) return hide();
    ndc.set(x / rect.width * 2 - 1, 1 - y / rect.height * 2);
    raycaster.setFromCamera(ndc, camera);
    const limit = screenDistance(raycaster);
    raycaster.ray.origin.add(view.eye);
    const hit = pick(raycaster, view.file, limit, view.doorStates);
    if (!hit) return hide();
    if (hit !== selected) {
      tip.children[0].textContent = hit[0];
      tip.children[1].textContent = dimensionText(hit);
      highlight ??= createDimensionHighlight(projector);
      highlight.select(pick.visibleParts(),pick.groupIndex(hit),view.eye);
      selected = hit;
      requestDraw();
    }
    tip.hidden = false;
    const left = Math.max(8, Math.min(x + 14, rect.width - tip.offsetWidth - 8));
    const top = y > tip.offsetHeight + 18 ? y - tip.offsetHeight - 12 : Math.min(y + 18, rect.height - tip.offsetHeight - 8);
    tip.style.transform = 'translate(' + Math.round(left) + 'px,' + Math.max(8, Math.round(top)) + 'px)';
  }
  function refresh() {
    if (toggle.checked && cursor && !scheduled) { scheduled = true; requestAnimationFrame(drawTip); }
  }
  async function enable() {
    clear();
    help.hidden = !toggle.checked;
    if (!toggle.checked) return;
    help.textContent = pick ? hint : 'Loading measurements…';
    if (!pick) {
      try {
        loading ??= loadMeasurementData();
        pick = await loading;
      } catch {
        loading = null;
        help.textContent = 'Measurements could not load. Switch off and on to retry.';
        return;
      }
    }
    help.textContent = hint;
    refresh();
  }
  toggle.addEventListener('change', () => { saveEnabled(toggle.checked); enable(); });
  canvas.addEventListener('pointerdown', e => {
    if (!toggle.checked) return;
    clear();
    if (e.pointerType !== 'mouse' && e.isPrimary) touch = {id:e.pointerId, x:e.clientX, y:e.clientY};
  });
  canvas.addEventListener('pointermove', e => {
    if (!toggle.checked) return;
    if (touch && Math.hypot(e.clientX-touch.x,e.clientY-touch.y)>6) touch = null;
    if (e.pointerType !== 'mouse' || e.buttons) return;
    cursor = {x:e.clientX,y:e.clientY}; refresh();
  });
  canvas.addEventListener('pointerup', e => {
    if (touch && e.pointerId===touch.id && Math.hypot(e.clientX-touch.x,e.clientY-touch.y)<=6) {
      cursor={x:e.clientX,y:e.clientY}; refresh();
    }
    touch=null;
  });
  canvas.addEventListener('pointerleave', e => { if (e.pointerType==='mouse') clear(); });
  canvas.addEventListener('pointercancel', clear);
  canvas.addEventListener('keydown', e => {
    if (!toggle.checked) return;
    if (e.key==='Escape') clear();
    if (e.key==='Enter') {
      const rect=preview.getBoundingClientRect();
      cursor={x:rect.left+rect.width/2,y:rect.top+rect.height/2}; refresh(); e.preventDefault();
    }
  });
  document.getElementById('openSettings').addEventListener('click', clear);
  toggle.checked = new URLSearchParams(location.search).get('dimensions') === 'on';
  if (toggle.checked) enable();
  return {refresh, clear, render(renderer) { if (selected) highlight.render(renderer,camera); }};
}
