const descriptions = {
  mezz: 'Ivory square tile, honey oak and opal lights with oxblood backplates.',
  celadon: 'Muted celadon shower tile, warm oak drawers and an ivory basin.',
  mist: 'Cool gray tile, fine terrazzo and a single mist-blue glazed basin.'
};
const canvas = document.querySelector('#pan');
const still = document.querySelector('#still');
const message = document.querySelector('#message');
const buttons = [...document.querySelectorAll('[data-key]')];
const cache = new Map();
let yaw = .49, pitch = -.14, active, renderer, camera, scene, sphere, frame;
const source = new URL(location.href);
const back=document.querySelector('#back');
function tourLink(key) {
  const url=new URL('../',source);
  url.search=source.search;
  if(key==='mezz'){url.searchParams.set('bathroom','mezz-house');url.searchParams.set('look','vanity-wall');}
  url.hash='bath';
  back.href=url.href;
}
function draw() {
  frame = 0;
  if (!renderer || !sphere.material.map) return;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (renderer.domElement.width !== Math.floor(w * renderer.getPixelRatio()) ||
      renderer.domElement.height !== Math.floor(h * renderer.getPixelRatio())) renderer.setSize(w,h,false);
  camera.aspect = w/h; camera.updateProjectionMatrix();
  camera.lookAt(Math.sin(yaw)*Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw)*Math.cos(pitch));
  renderer.render(scene,camera);
}
function invalidate(){ if (!frame) frame = requestAnimationFrame(draw); }
try {
  renderer = new THREE.WebGLRenderer({canvas,alpha:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,2));
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(innerWidth < innerHeight ? 83 : 73,1,.01,150);
  sphere = new THREE.Mesh(new THREE.SphereGeometry(62,96,50),new THREE.MeshBasicMaterial({toneMapped:false}));
  sphere.geometry.scale(-1,1,1); sphere.rotation.y=-Math.PI/2; scene.add(sphere);
} catch { renderer = null; canvas.hidden = true; }
async function select(key) {
  if (!Object.hasOwn(descriptions,key)) key='mezz';
  active=key;tourLink(key);
  const u=new URL(location.href);u.hash=key;history.replaceState(null,'',u);
  buttons.forEach(b=>b.setAttribute('aria-pressed', String(b.dataset.key===key)));
  document.querySelector('#description').textContent=descriptions[key];
  still.src='view-'+key+'.webp?v=continuous-tile';still.alt=descriptions[key];
  if (!renderer) return;
  message.textContent='Loading 360° view…';
  if (!cache.has(key)) cache.set(key,new THREE.TextureLoader().loadAsync('mezz-tiled-wall-v2/comparison-'+key+'.webp').then(t=>{
    t.colorSpace=THREE.SRGBColorSpace;return t;
  }).catch(e=>{cache.delete(key);throw e;}));
  try {
    const t=await cache.get(key);if (key!==active) return;
    canvas.hidden=false;sphere.material.map=t;sphere.material.needsUpdate=true;message.textContent='';invalidate();
  } catch { if(key===active){canvas.hidden=true;message.textContent='Showing the still view.';} }
}
buttons.forEach(b=>b.addEventListener('click',()=>select(b.dataset.key)));
let drag=null;
canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',e=>{if(!drag)return;yaw-=(e.clientX-drag.x)*.004;pitch=Math.max(-1.4,Math.min(1.4,pitch+(e.clientY-drag.y)*.004));drag={x:e.clientX,y:e.clientY};invalidate();});
canvas.addEventListener('lostpointercapture',()=>{drag=null;});
canvas.addEventListener('keydown',e=>{const delta={ArrowLeft:[-.1,0],ArrowRight:[.1,0],ArrowUp:[0,.1],ArrowDown:[0,-.1]}[e.key];if(!delta)return;e.preventDefault();yaw+=delta[0];pitch=Math.max(-1.4,Math.min(1.4,pitch+delta[1]));invalidate();});
window.addEventListener('resize',invalidate);select(location.hash.slice(1));
