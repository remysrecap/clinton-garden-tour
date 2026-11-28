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

function createDimensionPicker(data) {
  const vector = (array, offset) => new THREE.Vector3().fromArray(array, offset).multiplyScalar(.001);
  const material = new THREE.MeshBasicMaterial({side: THREE.DoubleSide});
  const parts = data.parts.map(([group, condition, bounds, vertices, indices]) => {
    const box = new THREE.Box3(vector(bounds, 0), vector(bounds, 3));
    let mesh;
    if (vertices) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices.map(v => v * .001), 3));
      geometry.setIndex(indices);
      mesh = new THREE.Mesh(geometry, material);
    }
    return {group, condition, box, mesh};
  });
  let previousFile, visible;
  const point = new THREE.Vector3(), hits = [];
  return (raycaster, file, limit = Infinity) => {
    if (file !== previousFile) {
      const flags = dimensionFlags(file);
      const enabled = data.conditions.map(tags => tags.every(t => flags.has(t)));
      visible = parts.filter(part => enabled[part.condition]);
      previousFile = file;
    }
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
  };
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

function installDimensions({canvas, camera, preview, current, screenDistance, saveEnabled}) {
  const toggle = document.getElementById('showDimensions');
  const tip = document.getElementById('dimensionTip');
  const help = document.getElementById('dimensionHelp');
  const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let pick, loading, scheduled = false, cursor, touch, selected;
  const hint = 'Hover or tap an item. With the tour focused, press Enter to measure the center.';
  function hide() { tip.hidden = true; selected = null; }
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
    const hit = pick(raycaster, view.file, limit);
    if (!hit) return hide();
    if (hit !== selected) {
      tip.children[0].textContent = hit[0];
      tip.children[1].textContent = dimensionText(hit);
      selected = hit;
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
        loading ??= fetch(toggle.dataset.src).then(response => {
          if (!response.ok) throw Error('Dimension map unavailable');
          return response.json();
        }).then(createDimensionPicker);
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
  return {refresh, clear};
}
