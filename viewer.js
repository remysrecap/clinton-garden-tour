'use strict';
const $=id=>document.getElementById(id),canvas=$('scene'),renderer=new THREE.WebGLRenderer({canvas,antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(73,1,.035,150);
scene.background=new THREE.Color(0xe8e5db);
scene.add(new THREE.HemisphereLight(0xfff9e7,0xd5dcd8,1.52));
const sun=new THREE.DirectionalLight(0xffedcc,2.4);sun.position.set(-13,7,-3);sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-13,right:13,top:12,bottom:-12});sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0002;sun.shadow.normalBias=.015;scene.add(sun);
const gardenBeam=new THREE.SpotLight(0xffe3bb,17,5,.34,.24,2);
gardenBeam.position.set(6.31,1.80,1.11);gardenBeam.target.position.set(3.84,.13,1.36);gardenBeam.castShadow=true;gardenBeam.shadow.bias=-.0002;scene.add(gardenBeam,gardenBeam.target);
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.38;
const loader=new THREE.TextureLoader(),cache={};
function texture(file,color=true){
 if(!cache[file]){const t=loader.load(file);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());if(color)t.colorSpace=THREE.SRGBColorSpace;cache[file]=t}return cache[file]
}
const timber=['oak','lightoak','honey','walnut'],cloth=['linen','thread','teal','sage','blush','leather','sofa'];
function finish(key,color,geo){
 if(key.startsWith('frontStreet')){
    const flipped=key.endsWith('Mirrored'),a=flipped?1:0,b=1-a;
    geo.setAttribute('uv',new THREE.Float32BufferAttribute([a,0,b,0,b,1,a,1],2));
    return new THREE.MeshBasicMaterial({map:texture('front-street.jpg'),toneMapped:false});
 }
 const m=key==='Frosted bedroom glass'?new THREE.MeshPhysicalMaterial({color:0xe3e9e5,transmission:.92,roughness:.48,thickness:.008,ior:1.47}):new THREE.MeshStandardMaterial({color:'#'+color,roughness:.76,flatShading:false});
 let sx=1,sy=1;
 if(timber.includes(key)){m.map=texture('hardwood2_diffuse.jpg');m.bumpMap=texture('hardwood2_bump.jpg',false);m.roughnessMap=texture('hardwood2_roughness.jpg',false);m.roughness=.68;m.bumpScale=.009;sx=3.2;sy=1.58;m.color.set(key==='walnut'?0x83674f:key==='honey'?0xe8c598:0xfff3dc)}
 else if(cloth.includes(key)){m.map=texture('weave.png');m.bumpMap=m.map;m.bumpScale=.0022;sx=sy=.32}
 else if(key==='brick'||key==='whitebrick'){m.map=texture(key+'.png');m.color.set(0xffffff);m.bumpMap=m.map;m.bumpScale=.014;sx=1.03;sy=1.04}
 else if(['paver','stone','quartz','plaster'].includes(key)){m.map=texture('limestone.png');m.bumpMap=m.map;m.bumpScale=.003;sx=sy=1.7}
 if(['brass','metal','mirror','screen'].includes(key)){m.metalness=.3;m.roughness=.28}
 if(['quartz','ceramic','tile'].includes(key))m.roughness=.3;
 if(['Bathroom white quartz','Bathroom glazed sink','Toilet vitreous china','Toilet seat enamel'].includes(key))m.roughness=.27;
 if(key==='Bathroom aged brass'){m.metalness=.58;m.roughness=.31;}
 if(key==='Bathroom recessed light diffuser'){m.emissive.set(0xffe4bb);m.emissiveIntensity=1.2;}
 if(['steel','silverMirror','blackGlass','tableGlass','saddle','cabWhite','cabInset','counterStone'].includes(key)){
    const finishes={steel:[.89,.30],silverMirror:[1,.06],blackGlass:[.32,.14],tableGlass:[.02,.09],saddle:[.02,.43],cabWhite:[.02,.32],cabInset:[0,.36],counterStone:[.06,.33]};
    [m.metalness,m.roughness]=finishes[key];m.side=THREE.DoubleSide;
    if(key==='tableGlass'){m.transparent=true;m.depthWrite=false;m.opacity=.24}
 }
 if(key==='nickel'){m.metalness=.82;m.roughness=.36}
 if(key==='wall white'){m.roughness=.66;m.bumpMap=texture('limestone.png');m.bumpScale=.0004}
 if(['oxford','chambray','sage','linen'].includes(key)){m.side=THREE.DoubleSide}
 if(['oxford','chambray','taupe','rugIvory','striped','ochreThrow','cane'].includes(key)){m.map=texture('weave.png');m.bumpMap=m.map;m.bumpScale=.0017;sx=sy=.27}
 const scanned={saddle:'brown_leather',brick:'brown_brick_02',whitebrick:'pale-brick',oak:'wood_floor',lightoak:'wood_floor'}[key];
 if(key==='Sectional chestnut leather'){
    m.color.set(0xc8bab2);
    m.map=texture('aged-chestnut-leather-albedo.jpg');
    m.normalMap=texture('aged-chestnut-leather-normal.jpg',false);
    m.normalScale.set(.28,.28);
    m.roughnessMap=texture('aged-chestnut-leather-roughness.jpg',false);
    m.roughness=.79;
    geo.computeBoundingBox();
    const p=geo.attributes.position,n=geo.attributes.normal,uv=[],{min,max}=geo.boundingBox;
    for(let i=0;i<p.count;i++){
        const up=Math.abs(n.getY(i))>.65;
        const alongX=up||Math.abs(n.getZ(i))>Math.abs(n.getX(i));
        const u=alongX?(p.getX(i)-min.x)/Math.max(.01,max.x-min.x):(p.getZ(i)-min.z)/Math.max(.01,max.z-min.z);
        const v=up?(p.getZ(i)-min.z)/Math.max(.01,max.z-min.z):(p.getY(i)-min.y)/Math.max(.01,max.y-min.y);
        uv.push(.285+.645*u,.285+.645*v);
    }
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 }

 const outdoorTextile=['Patio slate gray outdoor weave','Patio dove gray outdoor weave','Patio canvas ecru','Patio ivory dash weave','Patio flax basketweave'].includes(key);
 if(key.startsWith('King bed ')||key.includes('King lumbar')||key==='King headboard welt'||outdoorTextile){
    const scan=key.includes('cocoa')?'poly_wool_herringbone':'rough_linen';
    m.normalMap=texture(scan+'_nor_gl_1k.jpg',false);m.normalScale.set(.55,.55);
    m.roughnessMap=texture(scan+'_rough_1k.jpg',false);m.roughness=.92;
    m.bumpMap=texture(scan+'_diff_1k.jpg');m.bumpScale=.0008;
    const pos=geo.attributes.position,n=geo.attributes.normal,uv=[];
    for(let i=0;i<pos.count;i++)uv.push((Math.abs(n.getX(i))>.7?pos.getZ(i):pos.getX(i))/.27,(Math.abs(n.getY(i))>.68?pos.getZ(i):pos.getY(i))/.27);
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 }
 if(scanned){const source=scanned==='pale-brick'?'painted_brick':scanned;m.map=texture(scanned+'_Diffuse.jpg');m.normalMap=texture(source+'_nor_gl.jpg',false);m.normalScale.set(.65,.65);m.roughnessMap=texture(source+'_Rough.jpg',false);m.bumpMap=null;m.color.set(0xffffff);sx=sy=key==='brick'?1.16:key==='whitebrick'?1.9:key==='saddle'?.62:1.55}
 if(key.startsWith('Pothos') || key==='Leaf rib'){m.side=THREE.DoubleSide;m.roughness=.42}
 if(key==='Hall deep teal'){m.bumpMap=texture('hardwood2_bump.jpg',false);m.bumpScale=.00019;m.roughness=.72;sx=sy=.07}
 if(['clearPane','Garden door glass','Shower clear glazing','Kitchen ribbed clear glass'].includes(key)){m.color.set(0xdceae9);m.transparent=true;m.opacity=.11;m.depthWrite=false;m.roughness=.08}
 if(key==='Garden door glass'){m.opacity=.20;m.roughness=.045;m.envMapIntensity=1.15}
 if(key==='Sintra hand-hammered dark bronze'){m.metalness=.84;m.roughness=.40}
 if(m.map&&key!=='Sectional chestnut leather'){const verts=geo.attributes.position,norm=geo.attributes.normal,uv=[];for(let i=0;i<verts.count;i++){const x=verts.getX(i),y=verts.getY(i),z=verts.getZ(i),up=Math.abs(norm.getY(i))>.65;if(up&&['oak','lightoak'].includes(key)){uv.push(z/sy,x/sx);continue}uv.push((up||Math.abs(norm.getZ(i))>Math.abs(norm.getX(i))?x:z)/sx,(up?z:y)/sy)}geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))}
 if(key==='reader oak'||key.startsWith('whiteOak')||key==='King storage bed satin oak'||key.startsWith('Armoire ')||key==='Weathered teak'){
    m.color.set(0xffffff);m.map=texture('natural-oak.jpg');m.map.wrapS=m.map.wrapT=THREE.MirroredRepeatWrapping;m.roughness=.51;
    const pos=geo.attributes.position,norm=geo.attributes.normal,uv=[];
    for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);if(key==='reader oak'){uv.push(Math.abs(norm.getY(i))>.6?z:y,x/.46);continue}if(key==='Armoire upright honey oak'){uv.push(y*.55,(x-z)*1.1);continue}uv.push(...(key==='whiteOakVertical'?[y/.76,(x-z)/.36]:[x,(Math.abs(norm.getY(i))>.5?-z:y)/.43]))}
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 }
 if(key==='Weathered teak'){m.color.set(0xb9aa97);m.roughness=.72}
 if(key==='Patio graphite powder coat'){m.metalness=.35;m.roughness=.57}
 if(key==='Patio ivory dash weave'){
    m.map=patioDashTexture();m.color.set(0xf3eee2);
 }
 return m
}
let dashMap;
function patioDashTexture(){
 if(dashMap)return dashMap;
 const c=document.createElement('canvas');c.width=c.height=128;
 const ctx=c.getContext('2d');ctx.fillStyle='#ded7c8';ctx.fillRect(0,0,128,128);ctx.fillStyle='#67665c';
 for(let row=0;row<4;row++)for(let col=0;col<4;col++){
  ctx.beginPath();ctx.ellipse(col*32+(row%2?22:7),row*32+12,6,2.6,-.37,0,Math.PI*2);ctx.fill();
 }
 dashMap=new THREE.CanvasTexture(c);dashMap.wrapS=dashMap.wrapT=THREE.RepeatWrapping;dashMap.colorSpace=THREE.SRGBColorSpace;
 return dashMap;
}

const outside=loader.load('outdoors.jpg');outside.colorSpace=THREE.SRGBColorSpace;outside.mapping=THREE.EquirectangularReflectionMapping;scene.environment=outside;
const lamps=[];
for(const [x,z] of [[-6,-.6],[-1,-1],[1,.6],[4.3,-.7],[4.4,3.2],[1.55,-1.7]]){const l=new THREE.PointLight(0xfff0db,9,5,2);l.position.set(x,2.45,z);scene.add(l);lamps.push(l)}
function kitchenMaterial(feature,original,geo){
 if(!['kitchen-cream','kitchen-dark','kitchen-steel','kitchen-marble','kitchen-stool'].includes(feature))return null;
 const mat=original.clone();
 if(feature==='kitchen-cream'){mat.color.set(0xe8d8b8);mat.roughness=.34;mat.metalness=0;}
 if(feature==='kitchen-dark'){mat.color.set(0x262019);mat.roughness=.31;mat.metalness=.42;}
 if(feature==='kitchen-steel'){mat.color.set(0xbcc3c3);mat.roughness=.24;mat.metalness=.77;}
 if(feature==='kitchen-stool'){mat.color.set(0x242321);mat.metalness=0;mat.roughness=.50;}
 if(feature==='kitchen-marble'){
    mat.color.set(0xffffff);mat.map=texture('kitchen-marble.jpg');mat.roughness=.27;
    const p=geo.attributes.position,n=geo.attributes.normal,uv=[];
    for(let i=0;i<p.count;i++){
      const y=p.getY(i),x=p.getX(i),z=p.getZ(i);
      if(Math.abs(n.getY(i))>.65)uv.push(x/1.3,z/1.1);
      else if(Math.abs(n.getX(i))>.65)uv.push(z/1.3,y/1.1);
      else uv.push(x/1.3,y/1.1);
    }
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 }
 return mat;
}
const mosaicTextures=new Map();
function bathMosaicTexture(niche){
 if(mosaicTextures.has(niche))return mosaicTextures.get(niche);
 const canvas=document.createElement('canvas'),tile=24,count=12;
 canvas.width=canvas.height=tile*count;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle=niche?'#63554a':'#857565';ctx.fillRect(0,0,canvas.width,canvas.height);
 for(let y=0;y<count;y++)for(let x=0;x<count;x++){
    const shade=32+(x*47+y*79+x*y*37)%28,left=x*tile+1,top=y*tile+1;
    ctx.fillStyle=`rgb(${shade+7},${shade+2},${shade-2})`;
    ctx.fillRect(left,top,tile-2,tile-2);
    ctx.fillStyle='#ffffff20';ctx.fillRect(left,top,tile-2,1);
 }
 const mosaicTexture=new THREE.CanvasTexture(canvas);
 mosaicTexture.colorSpace=THREE.SRGBColorSpace;
 mosaicTexture.wrapS=mosaicTexture.wrapT=THREE.RepeatWrapping;
 mosaicTexture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 mosaicTextures.set(niche,mosaicTexture);
 return mosaicTexture;
}
function bathSurface(key,original,geo){
 const isMosaic=key.startsWith('Bath charcoal mosaics');
 const isPlaster=key==='Bath warm taupe plaster'||key==='Bath taupe mineral floor';
 if(!isMosaic&&!isPlaster)return;
 original.map=isMosaic?bathMosaicTexture(key.includes('niche')||key.endsWith('floor')):texture('limestone.png');
 if(isMosaic)original.color.set(0xffffff);
 original.roughness=isMosaic?(key.endsWith('floor')?.62:.28):.81;
 if(isPlaster){original.bumpMap=original.map;original.bumpScale=.0011;}
 const p=geo.attributes.position,n=geo.attributes.normal,uv=[],scale=isMosaic?(key.endsWith('floor')?.545:.316):.90;
 for(let i=0;i<p.count;i++){
    const up=Math.abs(n.getY(i))>.65;
    const horizontal=key.endsWith('side')||(!isMosaic&&Math.abs(n.getX(i))>.65)?p.getZ(i):p.getX(i);
    uv.push(horizontal/scale,(up?p.getZ(i):p.getY(i))/scale);
 }
 geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
}
const bathroomSpot=new THREE.PointLight(0xffe5c4,0,2.5,2);
bathroomSpot.position.set(2.25,2.31,-.65);scene.add(bathroomSpot);
const chromeFinish=new THREE.MeshStandardMaterial({color:0xc4c9cc,metalness:.85,roughness:.21});
// Study meshes use the same material and geometry path as the exported apartment.
const studyParts=gardenStudyFurniture.map(([key,color,positions,indices])=>
 [color,'',false,positions,indices,key,'garden-study']);
const parts=apartment.parts.concat(studyParts).map(([color,variant,wall,positions,indices,key,feature,door,darkDoorPull])=>{
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();
 const original=finish(key,color,geo);
 bathSurface(key,original,geo);
 if(['Bath polished chrome','Bath black towel rail'].includes(key)){original.metalness=.82;original.roughness=.23;}
 if(['Bath glossy white porcelain','Bath warm white counter'].includes(key))original.roughness=.24;
 const alternate=kitchenMaterial(darkDoorPull?'kitchen-dark':key==='Kitchen veined marble'?'kitchen-marble':feature,original,geo);
 const bathChrome=feature==='bathroom-chrome'?chromeFinish:null;
 const mesh=new THREE.Mesh(geo,original);
 mesh.castShadow=!['clearPane','Garden door glass','Shower clear glazing','Kitchen ribbed clear glass'].includes(key)&&!key.startsWith('frontStreet');mesh.receiveShadow=true;scene.add(mesh);
 let linenCabinet=false;
 if(feature==='two-bedroom'&&!wall&&!variant){
   geo.computeBoundingBox();
   const {min,max}=geo.boundingBox;
   linenCabinet=min.x>=(554-510)*.020955&&max.x<=(627-510)*.020955&&min.z>(590-400)*.020955;
 }
 return {mesh,linenCabinet,variant,wall,feature,original,alternate,bathChrome,door,darkDoorPull};
});
const ground=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshStandardMaterial({color:0xe7e4d9}));ground.rotation.x=-Math.PI/2;ground.position.y=-.125;ground.receiveShadow=true;scene.add(ground);
const rooms={'Living & dining':[315,458,103,372],Kitchen:[377,382,465,316],Entry:[382,490,570,433],Bathroom:[578,372,580,312],'King bedroom':[681,453,716,312],'Full bedroom':[681,606,715,520],Garden:[834,565,938,455]};
let walking=false,angle=.05,elevation=.93,radius=19,yaw=0,pitch=0,drag=null;const keys=new Set();let layout='murphy',showLaundry=new URLSearchParams(location.search).get('laundry')==='show';const unit=3.3528/160;
const params=new URLSearchParams(location.search);
const studySelect=$('gardenStudy');
function studyValue(value){return ['option-2','option-2b'].includes(value)?value:'existing'}
let study=studyValue(params.get('study'));
const studyActive=()=>study!=='existing'&&!singleBedroom;
const studyBed=()=>study==='option-2'?[699,575]:[692,549.6];
function frameStudy(){
  walking=true;
  camera.position.set((644-510)*unit,1.58,(569-400)*unit);
  yaw=Math.atan2(92,-8);pitch=-.26;
  $('rooms').value='Full bedroom';
}
studySelect.onchange=async()=>{
  if($('settings').open)await closeSettings();
  study=studyValue(studySelect.value);
  if(studyActive())frameStudy();
  apply();
  if(parent!==window)parent.postMessage({kind:'model-study-change',study},'*');
  else {
    const url=new URL(location.href);
    if(study==='existing')url.searchParams.delete('study');else url.searchParams.set('study',study);
    history.replaceState(null,'',url);
  }
};
let kitchen=params.get('kitchen')==='cream-marble',singleBedroom=params.get('layout')==='one-bedroom';
const projector=bedroomProjector(false);
scene.add(projector.root);
let screenDown=params.get('screen')==='down';
$('projectorScreen').onchange=e=>{
 screenDown=e.target.value==='down';apply();
 if(parent!==window)parent.postMessage({kind:'model-projector-change',projector:screenDown?'down':'up'},'*');
 else {const url=new URL(location.href);if(screenDown)url.searchParams.set('screen','down');else url.searchParams.delete('screen');history.replaceState(null,'',url);}
};
let showHallDecor=params.get('hall-decor')!=='hide';
let bathroom=params.get('bathroom')==='plaster-mosaic';
let doorPosition=params.get('doors')==='closed'?'closed':'open';
function placeDoor(mesh,door){
 const [x,z,rotation,isClosetInSingleBedroom,slide]=door;
 const closed=doorPosition==='closed'||(singleBedroom&&isClosetInSingleBedroom);
 if(slide){
   mesh.position.set(closed?slide:0,0,0);
   return;
 }
 const turns=closed?rotation:0;
 const c=Math.cos(turns),s=Math.sin(turns);
 mesh.rotation.y=turns;
 mesh.position.set(x-(c*x+s*z),0,z-(-s*x+c*z));
}
rooms['Walk-in closet']=[587,549,601,608];
rooms['Bedroom sitting area']=[729,556,713,465];
const modelCornerPlan=()=>window.tourOptions?.corners?.[singleBedroom?'one':'two']||{};
function modelRoomLabels(){
 const select=$('rooms'),current=select.value;
 select.replaceChildren(new Option('Go to room…',''));
 for(const name of Object.keys(rooms)){
   if(singleBedroom&&name==='Full bedroom'||!singleBedroom&&['Walk-in closet','Bedroom sitting area'].includes(name))continue;
   select.add(new Option(singleBedroom&&name==='King bedroom'?'Bedroom':name,name));
 }
 for(const [id,p] of Object.entries(modelCornerPlan()))select.add(new Option(p.label,id));
 if([...select.options].some(option=>option.value===current))select.value=current;
}
modelRoomLabels();
function apply(){
 const studying=studyActive();
 studySelect.value=study;
 studySelect.disabled=singleBedroom;
 $('layout').disabled=studying;
 $('showRender').textContent=studying?'4K study tour':'Living room render';
 if(walking&&!studying&&!singleBedroom&&layout==='murphy'){const p=camera.position,px=p.x/unit+510,py=p.z/unit+400;if(px>674&&px<768&&py>501&&py<571){p.z=(593-400)*unit}}
 scene.background=walking?outside:new THREE.Color(0xe8e5db);for(const {mesh,linenCabinet,variant,wall,feature,original,alternate,bathChrome,door,darkDoorPull} of parts){
   const bedroomVisible=feature==='one-bedroom'?singleBedroom:feature==='two-bedroom'?!singleBedroom:true;
   const kitchenVisible=feature==='kitchen-alternative'?kitchen:feature?.startsWith('kitchen-replace')?!kitchen:true;
   const bathVisible=feature==='bathroom-alternative'?bathroom:feature==='bathroom-original'?!bathroom:true;
   if(variant==='full'){
     const sign=studying&&study==='option-2'?-1:1;
     const [cx,cy]=studying?studyBed():[715,549];
     mesh.rotation.y=sign<0?Math.PI:0;
     mesh.position.set((cx-510-sign*(715-510))*unit,0,(cy-400-sign*(549-400))*unit);
   }
   mesh.visible=(!linenCabinet||!studying)&&(feature!=='garden-study'||studying)&&bedroomVisible&&kitchenVisible&&bathVisible&&(feature!=='laundry'||showLaundry)&&(feature!=='hall-decor'||showHallDecor)&&
     ((variant==='ceiling'||variant==='street')?walking:!variant||(!singleBedroom&&variant===(studying?'full':layout)));
   mesh.material=kitchen&&darkDoorPull?alternate:(bathroom&&bathChrome)||(alternate&&(kitchen||feature==='kitchen-stool')?alternate:original);
   if(door)placeDoor(mesh,door);
   mesh.scale.y=wall&&!walking?.28:1;
 }
 projector.update(singleBedroom,screenDown,doorPosition==='closed',layout);
 $('projectorScreen').value=screenDown?'down':'up';
 $('showLaundry').checked=showLaundry;
 $('showHallDecor').checked=showHallDecor;
 $('doorPosition').value=doorPosition;
 $('bedroomLayout').value=singleBedroom?'one-bedroom':'two-bedroom';
 $('kitchenFinish').value=kitchen?'cream-marble':'original';
 $('bathroomFinish').value=bathroom?'plaster-mosaic':'original';
 bathroomSpot.intensity=bathroom?8:0;
 $('layout').hidden=singleBedroom;$('view').textContent=walking?'Apartment overview':'Walk inside';$('pad').hidden=!walking;$('hint').textContent=walking?'Drag to look · WASD or arrows to walk':'Drag to orbit · Scroll or pinch to zoom';}
function jump(room){
 if(studyActive()&&room==='Full bedroom'){frameStudy();apply();canvas.focus();return}
 const corner=modelCornerPlan()[room];
 let [x,y,tx,ty]=corner?[...corner.pos,...corner.aim]:rooms[room];
 if(studyActive()&&corner?.room==='murphy'&&!clear((x-510)*unit,(y-400)*unit)){
   // Aim into the room from the nearest reachable study viewpoint.
   const safe=Object.values(gardenStudyStops).map(stop=>stop.pos)
     .filter(([px,py])=>clear((px-510)*unit,(py-400)*unit))
     .sort(([ax,ay],[bx,by])=>Math.hypot(ax-x,ay-y)-Math.hypot(bx-x,by-y));
   if(safe.length)[x,y]=safe[0];
 }
 walking=true;camera.position.set((x-510)*unit,1.58,(y-400)*unit);
 yaw=Math.atan2(tx-x,y-ty);
 pitch=room==='Full bedroom'?-.54:room==='King bedroom'?-.34:-.16;
 apply();canvas.focus();
}
function overview(){walking=false;angle=.05;elevation=.93;radius=19;$('rooms').value='';keys.clear();apply()}
$('layout').onchange=e=>{layout=e.target.value;apply();if(parent!==window)parent.postMessage({kind:'model-bed-change',folded:layout==='stowed',regularDouble:layout==='full'},'*')};$('rooms').onchange=async e=>{const room=e.target.value;if(!room)return;if($('settings').open)await closeSettings();jump(room)};
$('view').onclick=async()=>{if($('settings').open)await closeSettings();if(walking)overview();else{$('rooms').value='Entry';jump('Entry')}};$('reset').onclick=async()=>{if($('settings').open)await closeSettings();overview()};
const pointers=new Map();let pinch=0;canvas.onpointerdown=e=>{canvas.focus();canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);drag=[e.clientX,e.clientY];pinch=0};
canvas.onpointermove=e=>{if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,[e.clientX,e.clientY]);if(pointers.size===2&&!walking){const [a,b]=[...pointers.values()];let d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)radius=THREE.MathUtils.clamp(radius*pinch/d,5,40);pinch=d;return}
 if(drag){let dx=e.clientX-drag[0],dy=e.clientY-drag[1];if(walking){yaw-=dx*.004;pitch=THREE.MathUtils.clamp(pitch+dy*.004,-1.25,1.2)}else{angle-=dx*.006;elevation=THREE.MathUtils.clamp(elevation+dy*.006,.2,1.52)}}drag=[e.clientX,e.clientY]};
canvas.onpointerup=canvas.onpointercancel=e=>{pointers.delete(e.pointerId);drag=null;pinch=0};
canvas.onwheel=e=>{if(!walking){e.preventDefault();radius=THREE.MathUtils.clamp(radius*Math.exp(e.deltaY*.001),5,40)}};
onkeydown=e=>{if(walking&&!$('settings').open&&document.activeElement.tagName!=='SELECT'&&['w','s','a','d','arrowleft','arrowright','arrowup','arrowdown'].includes(e.key.toLowerCase())){e.preventDefault();keys.add(e.key.toLowerCase())}};onkeyup=e=>keys.delete(e.key.toLowerCase());onblur=()=>keys.clear();
for(const el of document.querySelectorAll('[data-k]')){el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);keys.add(el.dataset.k)};el.onpointerup=el.onpointercancel=()=>keys.delete(el.dataset.k)}
function collisionVisible(mode){
 if(!mode)return true;
 if(mode==='room-door-open'||mode==='room-door-closed')return mode==='room-door-'+doorPosition;
 if(mode==='hall-decor')return showHallDecor;
 if(mode==='wic-open'||mode==='wic-closed')return mode==='wic-'+(singleBedroom?'closed':doorPosition);
 return (!singleBedroom&&mode===layout)||(mode==='laundry'&&showLaundry)
   ||(mode==='one-bedroom'&&singleBedroom)||(mode==='two-bedroom'&&!singleBedroom);
}
// Only the removable linen cabinet and its doors disappear. The plaster returns
// at (632.5,599.5) and (623,614.5) are structural and stay solid in both plans.
function replacesStudyObstacle(cx,cz,hw,hd,mode){
 if(mode==='full'||mode==='murphy'||mode==='stowed')return true;
 if(mode!=='two-bedroom')return false;
 const x=cx/unit+510,y=cz/unit+400;
 return x>=554&&x<=627&&y>=591&&y<=621&&!(hw/unit>10&&hd/unit>5);
}
function studyCollision(px,py){
 const [bx,by]=studyBed();
 const blocks=[[bx,by,33.5,45.5],[783.25,598.025,12.65,23.025],[759,599,9.7,9.4],[569.12,575.95,12.12,18.45],[583.5,608.2,26.5,13.8],[619.47,600.67,9.47,6.27]];
 return blocks.some(([cx,cy,w,d])=>Math.abs(px-cx)<w+.12/unit&&Math.abs(py-cy)<d+.12/unit);
}
function clear(x,z){let px=x/unit+510,py=z/unit+400;if(!(px>50&&px<801&&py>283&&py<513||px>553&&px<802&&py>=510&&py<626||px>=794&&px<975&&py>418&&py<625))return false;if(studyActive()&&studyCollision(px,py))return false;return !apartment.walls.some(([cx,cz,w,d,v])=>(!studyActive()||!replacesStudyObstacle(cx,cz,w,d,v))&&collisionVisible(v)&&Math.abs(x-cx)<w+.12&&Math.abs(z-cz)<d+.12)}
let modelVisible=true,modelFrameId=0;
const clock=new THREE.Clock();function render(){modelFrameId=0;if(!modelVisible||document.hidden)return;modelFrameId=requestAnimationFrame(render);const dt=Math.min(clock.getDelta(),.05);if(walking){const down=(a,b)=>keys.has(a)||keys.has(b)?1:0;let f=down('w','arrowup')-down('s','arrowdown'),r=down('d','arrowright')-down('a','arrowleft');let speed=1.6*dt/Math.max(1,Math.hypot(f,r));let p=camera.position,x=p.x+speed*(Math.sin(yaw)*f+Math.cos(yaw)*r),z=p.z+speed*(-Math.cos(yaw)*f+Math.sin(yaw)*r);if(clear(x,p.z))p.x=x;if(clear(p.x,z))p.z=z;camera.lookAt(p.x+Math.sin(yaw)*Math.cos(pitch),p.y+Math.sin(pitch),p.z-Math.cos(yaw)*Math.cos(pitch))}else{let dist=radius*Math.max(1,1.72/camera.aspect);camera.position.set(Math.sin(angle)*Math.cos(elevation)*dist,Math.sin(elevation)*dist,1.25+Math.cos(angle)*Math.cos(elevation)*dist);camera.lookAt(0,0,1.25)}renderer.render(scene,camera)}
function resumeModel(){
 if(modelVisible&&!document.hidden&&!modelFrameId){clock.getDelta();modelFrameId=requestAnimationFrame(render)}
}
document.addEventListener('visibilitychange',resumeModel);
function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()}onresize=resize;resize();if(studyActive()){frameStudy();apply()}else overview();render();

$('returnToTour').onclick=async()=>{
 if($('settings').open)await closeSettings();
 if(parent!==window){parent.postMessage({kind:'model-return'},'*');return}
 const url=new URL('index.html',location.href);
 const choices={kitchen:kitchen?'cream-marble':'original',bathroom:bathroom?'plaster-mosaic':'original',layout:singleBedroom?'one-bedroom':'two-bedroom',study,doors:doorPosition,laundry:showLaundry?'show':'hide','hall-decor':showHallDecor?'show':'hide',screen:screenDown?'down':'up'};
 url.search=new URLSearchParams(choices);url.hash=studyActive()?'murphy':'living';
 location.assign(url);
};
$('showRender').onclick=async()=>{
 if($('settings').open)await closeSettings();
 if(studyActive()){
   if(parent!==window)parent.postMessage({kind:'model-study-tour',study},'*');
   else {
     const url=new URL('index.html',location.href);
     url.search=location.search;url.searchParams.delete('v');
     url.searchParams.set('study',study);url.searchParams.set('doors',doorPosition);url.hash='murphy';
     location.assign(url);
   }
   return;
 }
 const useHiddenRender=!showLaundry&&window.laundryViews?.includes('living-render.jpg');
 const stem=useHiddenRender?'living-render-no-laundry':'living-render';
 const alternate=stem+'-cream-marble.jpg';
 const image=kitchen&&window.tourOptions?.kitchen.includes(alternate)?alternate:stem+'.jpg';
 $('modelRender').src=image+'?v=20261126-tour-update';
 $('renderDialog').showModal();
};
$('showHallDecor').onchange=e=>{
 showHallDecor=e.target.checked;
 apply();
 if(parent!==window)parent.postMessage({kind:'model-hall-decor-change',showHallDecor},'*');
};
$('showLaundry').onchange=e=>{
 showLaundry=e.target.checked;
 apply();
 if(parent!==window)parent.postMessage({kind:'model-laundry-change',showLaundry},'*');
};
$('doorPosition').onchange=e=>{
 doorPosition=e.target.value==='closed'?'closed':'open';
 apply();
 if(parent!==window)parent.postMessage({kind:'model-door-change',doorPosition},'*');
};
$('kitchenFinish').onchange=e=>{
 kitchen=e.target.value==='cream-marble';
 apply();
 if(parent!==window)parent.postMessage({kind:'model-kitchen-change',kitchen:e.target.value},'*');
};
$('bathroomFinish').onchange=e=>{
 bathroom=e.target.value==='plaster-mosaic';
 apply();
 if(parent!==window)parent.postMessage({kind:'model-bathroom-change',bathroom:e.target.value},'*');
};
$('bedroomLayout').onchange=e=>{
 singleBedroom=e.target.value==='one-bedroom';
 modelRoomLabels();
 apply();
 if(parent!==window)parent.postMessage({kind:'model-layout-change',unitLayout:e.target.value},'*');
};
window.addEventListener('message',e=>{
 if(e.source!==parent||e.data?.kind!=='tour-settings')return;
 modelVisible=e.data.visible!==false;
 if(!modelVisible)keys.clear();
 resumeModel();
 const previousStudy=study;
 study=studyValue(e.data.study);
 layout=e.data.regularDouble?'full':e.data.folded?'stowed':'murphy';
 screenDown=e.data.projector==='down';
 showLaundry=e.data.showLaundry===true;
 showHallDecor=e.data.showHallDecor!==false;
 kitchen=e.data.kitchen==='cream-marble';
 bathroom=e.data.bathroom==='plaster-mosaic';
 doorPosition=e.data.doorPosition==='closed'?'closed':'open';
 const nextBedroom=e.data.unitLayout==='one-bedroom';
 if(singleBedroom!==nextBedroom){singleBedroom=nextBedroom;modelRoomLabels();}
 $('layout').value=layout;
 if(studyActive()&&(previousStudy!==study||e.data.focusStudy))frameStudy();
 const start=e.data.start;
 if(start&&[start.x,start.y,start.yaw,start.pitch].every(Number.isFinite)){
   walking=true;
   camera.position.set((start.x-510)*unit,1.6,(start.y-400)*unit);
   yaw=start.yaw;
   pitch=start.pitch;
   $('rooms').value='';
   if(start.focusDoors)$('doorPosition').focus();
 }
 apply();
});

if(parent!==window)parent.postMessage({kind:'model-ready'},'*');
