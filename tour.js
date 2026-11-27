const points={"living": {"label": "Living room", "pos": [308, 419], "aim": [105, 394], "near": ["lounge", "entry", "kitchen", "windows", "dining", "sofa-end", "coat-closet"]}, "lounge": {"label": "By the sofa", "pos": [218, 465], "aim": [124, 436], "near": ["living", "windows", "sofa-end"]}, "entry": {"label": "Entry hall", "pos": [433, 479], "aim": [288, 384], "near": ["living", "kitchen", "hall", "island", "coat-closet", "passage"]}, "kitchen": {"label": "Kitchen", "pos": [388, 370], "aim": [473, 315], "near": ["entry", "living", "dining", "island", "sink-aisle"]}, "hall": {"label": "Bedroom hall", "pos": [581, 454], "aim": [629, 419], "near": ["entry", "bath", "king", "murphy", "island", "murphy-foot", "vanity", "passage", "king-door", "murphy-entry"]}, "bath": {"label": "Bathroom", "pos": [573, 359], "aim": [551, 306], "near": ["hall", "vanity"]}, "king": {"label": "King bedroom", "pos": [681, 453], "aim": [725, 335], "near": ["king-side", "hall", "terrace", "king-foot", "king-door", "garden-path"]}, "king-side": {"label": "King bedside", "pos": [779, 389], "aim": [695, 330], "near": ["king", "king-foot"]}, "murphy": {"label": "Murphy bedroom", "pos": [649, 605], "aim": [733, 539], "near": ["murphy-side", "hall", "murphy-foot", "murphy-entry"]}, "murphy-side": {"label": "Murphy bed walkway", "pos": [768, 602], "aim": [671, 536], "near": ["murphy", "terrace", "murphy-foot", "garden-seat"]}, "terrace": {"label": "Private garden", "pos": [836, 546], "aim": [934, 465], "near": ["king", "murphy-side", "king-foot", "garden-seat", "garden-path"]}, "windows": {"label": "Front windows", "pos": [76, 371], "aim": [253, 390], "near": ["living", "lounge", "dining"]}, "dining": {"label": "Dining area", "pos": [220, 349], "aim": [157, 333], "near": ["living", "windows", "kitchen", "sofa-end"]}, "island": {"label": "Breakfast bar", "pos": [465, 463], "aim": [454, 377], "near": ["entry", "kitchen", "hall", "coat-closet"]}, "king-foot": {"label": "Foot of king bed", "pos": [730, 430], "aim": [716, 338], "near": ["king", "king-side", "terrace", "king-door"]}, "murphy-foot": {"label": "Beside the Murphy bed", "pos": [710, 596], "aim": [719, 520], "near": ["murphy", "murphy-side", "hall", "murphy-entry"]}, "garden-seat": {"label": "Garden seating", "pos": [900, 516], "aim": [929, 448], "near": ["terrace", "murphy-side", "garden-path"]}, "vanity": {"label": "Bathroom vanity", "pos": [597, 351], "aim": [610, 372], "near": ["bath", "hall"]}, "sofa-end": {"label": "Living room aisle", "pos": [265, 439], "aim": [218, 465], "near": ["lounge", "living", "dining"]}, "sink-aisle": {"label": "By the kitchen sink", "pos": [411, 345], "aim": [388, 370], "near": ["kitchen", "island"]}, "coat-closet": {"label": "By the coat closet", "pos": [401, 477], "aim": [433, 479], "near": ["entry", "living", "island"]}, "passage": {"label": "Hall passage", "pos": [535, 443], "aim": [581, 454], "near": ["hall", "entry"]}, "king-door": {"label": "King bedroom doorway", "pos": [659, 423], "aim": [748, 439], "near": ["king", "king-foot", "hall"]}, "garden-path": {"label": "Garden path", "pos": [867, 481], "aim": [790, 452], "near": ["garden-seat", "terrace", "king"]}, "murphy-entry": {"label": "Small bedroom entrance", "pos": [605, 524], "aim": [620, 576], "near": ["hall", "murphy", "murphy-foot"]}};
const $=id=>document.getElementById(id),canvas=$('pano'),renderer=new THREE.WebGLRenderer({canvas,antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=THREE.SRGBColorSpace;
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(innerWidth<innerHeight?86:76,1,.01,150),loader=new THREE.TextureLoader();
const sphere=new THREE.Mesh(new THREE.SphereGeometry(62,96,50),new THREE.MeshBasicMaterial({side:THREE.BackSide,toneMapped:false}));
// Blender panorama looks to plan north at the center of the panorama.
sphere.material.side=THREE.FrontSide;sphere.geometry.scale(-1,1,1);sphere.rotation.y=-Math.PI/2;
sphere.renderOrder=-1;
scene.add(sphere);
const projector=bedroomProjector(true);
scene.add(projector.root);projector.root.visible=false;
let framePending=false;
function requestDraw(){
 if(framePending)return;
 framePending=true;requestAnimationFrame(draw);
}
const screenControl=$('projectorScreen');
screenControl.value=new URLSearchParams(location.search).get('screen')==='down'?'down':'up';
function positionProjector(id){
 if(studyStop(id)){projector.root.visible=false;requestDraw();return}
 const pos=viewpoint(id).pos;
 projector.setEye(...pos);
 projector.update(oneBedroom(),screenControl.value==='down',doorPosition==='closed',regularDouble?'full':folded?'stowed':'murphy');
 projector.root.visible=true;requestDraw();
}
function setProjector(value){
 screenControl.value=value==='down'?'down':'up';
 saveOption('screen',screenControl.value,'up');
 if(active)positionProjector(active);
 if($('gallery').open)updatePhotoProjector();
 syncModel();
}
screenControl.onchange=()=>setProjector(screenControl.value);
const files=window.tourFiles||{};
function asset(name){
 if(files[name])return files[name];
 if(name.startsWith('study-renders/'))return name+'?v=corner-1';
 const revision=window.tourOptions?.renderVersions?.[name];
 return revision?.startsWith('p4k/')?revision:(window.previewMedia?.[name]||name+'?v='+(revision||'20261126-doorway-oak'));
}
const rings=[],cache=new Map();let active='',requestedView='',request=0,yaw=0,pitch=-.20,awaiting=false;
const alternateViews=new Set(['murphy','murphy-side','murphy-foot','murphy-entry','hall','terrace','garden-seat','garden-path','passage']);
const laundryControl=$('showLaundry'),hallDecorControl=$('showHallDecor');
const kitchenFinish=$('kitchenFinish'),bedroomLayout=$('bedroomLayout'),bathroomFinish=$('bathroomFinish');
const optionData=window.tourOptions||{};
const kitchenViews=new Set(optionData.kitchen||[]),layoutViews=new Set(optionData.layout||[]);
const bathroomViews=new Set(optionData.bathroom||[]);
const hallDecorViews=new Set(optionData.hallDecor||[]);
const closedDoorViews=new Set(optionData.closedDoors||[]);
kitchenFinish.querySelector('option[value="cream-marble"]').disabled=!kitchenViews.size;
bathroomFinish.querySelector('option[value="plaster-mosaic"]').disabled=!bathroomViews.has('pan-bath-plaster-mosaic.jpg')||!bathroomViews.has('pan-vanity-plaster-mosaic.jpg');
bedroomLayout.querySelector('option[value="one-bedroom"]').disabled=!layoutViews.has('pan-murphy-one-bedroom.jpg')||!layoutViews.has('pan-murphy-side-one-bedroom.jpg');
const studySelect=$('gardenStudy');
const readStudy=value=>['option-2','option-2b'].includes(value)?value:'existing';
studySelect.value=readStudy(new URLSearchParams(location.search).get('study'));
function setStudy(value,target=active){
    studySelect.value=readStudy(value);
    saveOption('study',studySelect.value,'existing');
    refreshRoomLabels();updateLayoutPhotos();
    syncModel();
    if(target&&target.startsWith('murphy'))return visit(target);
}
studySelect.onchange=async()=>{
    if(studying()&&$('settings').open)await closeSettings();
    setStudy(studySelect.value,studying()?'murphy':active);
};
const oneBedroom=()=>bedroomLayout.value==='one-bedroom';
const studying=()=>!oneBedroom()&&studySelect.value!=='existing';
const studyStop=id=>studying()?gardenStudyStops[id]:null;
const studyCorners=Object.fromEntries(Object.entries(optionData.corners?.two||{}).filter(([,point])=>point.room!=='murphy'));
const cornerPlan=()=>studying()?studyCorners:optionData.corners?.[oneBedroom()?'one':'two']||{};
const viewpoint=id=>studyStop(id)||cornerPlan()[id]||(oneBedroom()?{...points[id],...optionData.rooms?.[id]}:points[id]);
function cornerImage(id){
    if(!cornerPlan()[id])return null;
    if(!oneBedroom()&&(regularDouble||folded)&&['murphy','garden','hall'].includes(cornerPlan()[id].room))return null;
    const file='corners/pan-'+id+(laundryControl.checked?'':'-no-laundry')+
        (oneBedroom()?'-one-bedroom':'')+(kitchenFinish.value==='cream-marble'?'-cream-marble':'')+
        (bathroomFinish.value==='plaster-mosaic'?'-plaster-mosaic':'')+
        (hallDecorControl.checked?'':'-plain-hall')+(doorPosition==='closed'?'-room-doors-closed':'')+'.jpg';
    return optionData.renderVersions?.[file]?file:null;
}
const outdoors=id=>['terrace','garden-seat','garden-path'].includes(id)||id.startsWith('garden-corner-');
function floorDestinations(id){
    const plan=cornerPlan();
    const near=viewpoint(id).near.filter(k=>points[k]||cornerImage(k));
    if(!plan[id]){
        for(const [key,p] of Object.entries(plan)){
            if(p.near[0]===id&&cornerImage(key))near.push(key);
        }
    }
    if(outdoors(id)&&!near.includes('murphy-side'))near.push('murphy-side');
    if(!oneBedroom()&&!studying()&&id==='murphy'&&!near.includes('terrace'))near.push('terrace');
    return near;
}
kitchenFinish.value=new URLSearchParams(location.search).get('kitchen')==='cream-marble'?'cream-marble':'original';
bedroomLayout.value=new URLSearchParams(location.search).get('layout')==='one-bedroom'?'one-bedroom':'two-bedroom';
bathroomFinish.value=new URLSearchParams(location.search).get('bathroom')==='plaster-mosaic'?'plaster-mosaic':'original';
studySelect.disabled=oneBedroom();
hallDecorControl.checked=new URLSearchParams(location.search).get('hall-decor')!=='hide';
function optionAsset(name){
    let chosen=laundryAsset(name);
    const suffix=(oneBedroom()?'-one-bedroom':'')+(kitchenFinish.value==='cream-marble'?'-cream-marble':'')+
        (bathroomFinish.value==='plaster-mosaic'?'-plaster-mosaic':'')+
        (hallDecorControl.checked?'':'-plain-hall')+(doorPosition==='closed'?'-room-doors-closed':'');
    const exact=chosen.replace('.jpg',suffix+'.jpg');
    if(optionData.renderVersions?.[exact])return exact;
    if(oneBedroom()){
        const alternative=chosen.replace('.jpg','-one-bedroom.jpg');
        if(layoutViews.has(alternative))chosen=alternative;
    }
    if(kitchenFinish.value==='cream-marble'){
        const alternative=chosen.replace('.jpg','-cream-marble.jpg');
        if(kitchenViews.has(alternative))chosen=alternative;
    }
    if(bathroomFinish.value==='plaster-mosaic'){
        const kitchenSuffix=kitchenFinish.value==='cream-marble'&&!chosen.endsWith('-cream-marble.jpg')?'-cream-marble':'';
        const preferred=chosen.replace('.jpg',kitchenSuffix+'-plaster-mosaic.jpg');
        const alternative=chosen.replace('.jpg','-plaster-mosaic.jpg');
        if(bathroomViews.has(preferred))chosen=preferred;
        else if(bathroomViews.has(alternative))chosen=alternative;
    }
    if(!hallDecorControl.checked){
        const alternative=chosen.replace('.jpg','-plain-hall.jpg');
        if(hallDecorViews.has(alternative))chosen=alternative;
    }
    if(doorPosition==='closed'){
        const alternative=chosen.replace('.jpg','-room-doors-closed.jpg');
        if(closedDoorViews.has(alternative))chosen=alternative;
    }
    return chosen;
}
function saveOption(key,value,original){
    const url=new URL(location.href);
    if(value===original)url.searchParams.delete(key);
    else url.searchParams.set(key,value);
    if(!url.search)url.searchParams.set('kitchen','original');
    history.replaceState(null,'',url);
}
function setKitchen(value){
    kitchenFinish.value=value==='cream-marble'?'cream-marble':'original';
    saveOption('kitchen',kitchenFinish.value,'original');
    syncModel();
    if($('gallery').open)showPhoto();
    if(requestedView||active)visit(requestedView||active,true);
}
function setBathroom(value){
    bathroomFinish.value=value==='plaster-mosaic'?'plaster-mosaic':'original';
    saveOption('bathroom',bathroomFinish.value,'original');
    syncModel();
    if($('gallery').open)showPhoto();
    if(requestedView||active)visit(requestedView||active,true);
}
function refreshRoomLabels(){
    const current=requestedView||active;
    const rooms=$('rooms');
    rooms.replaceChildren();
    for(const id of Object.keys(points))rooms.add(new Option(viewpoint(id).label,id));
    for(const [id,p] of Object.entries(cornerPlan()))if(cornerImage(id))rooms.add(new Option(p.label,id));
    if(current)rooms.value=current;
}
function updateLayoutPhotos(){
    for(const shot of ['study-room','study-reader-desk','study-wardrobe','study-wardrobe-interior']){
        const option=$('shots').querySelector('option[value="'+shot+'"]');
        option.hidden=option.disabled=!studying();
        if(option.disabled&&option.selected)$('shots').value='living';
    }
    for(const shot of ['murphy','murphy-closed','double','glass-door']){
        const option=$('shots').querySelector('option[value="'+shot+'"]');
        option.hidden=option.disabled=oneBedroom()||(studying()&&shot!=='glass-door');
        if(option.disabled&&option.selected)$('shots').value='king';
    }
}
function setBedroomLayout(value){
    bedroomLayout.value=value==='one-bedroom'?'one-bedroom':'two-bedroom';
    saveOption('layout',bedroomLayout.value,'two-bedroom');
    studySelect.disabled=oneBedroom();
    refreshRoomLabels();
    updateLayoutPhotos();
    syncModel();
    if($('gallery').open)showPhoto();
    if(requestedView||active)visit(requestedView||active);
}
kitchenFinish.onchange=()=>setKitchen(kitchenFinish.value);
bathroomFinish.onchange=()=>setBathroom(bathroomFinish.value);
bedroomLayout.onchange=()=>setBedroomLayout(bedroomLayout.value);
laundryControl.checked=new URLSearchParams(location.search).get('laundry')==='show';
const laundryViews=new Set(window.laundryViews||[]);
function laundryAsset(name){
    return !laundryControl.checked&&laundryViews.has(name)?name.replace('.jpg','-no-laundry.jpg'):name;
}
function setHallDecor(show){
    hallDecorControl.checked=show;
    saveOption('hall-decor',show?'show':'hide','show');
    syncModel();
    if($('gallery').open)showPhoto();
    if(requestedView||active)visit(requestedView||active,true);
}
hallDecorControl.onchange=()=>setHallDecor(hallDecorControl.checked);
function updateLaundryOption(){
    const option=$('shots').querySelector('option[value="laundry"]');
    option.hidden=option.disabled=!laundryControl.checked;
    if(option.disabled&&option.selected)$('shots').value='kitchen';
}
function setLaundryVisibility(show){
    laundryControl.checked=show;
    const url=new URL(location.href);
    if(show)url.searchParams.set('laundry','show');
    else url.searchParams.delete('laundry');
    history.replaceState(null,'',url);
    updateLaundryOption();
    syncModel();
    if($('gallery').open)showPhoto();
    visit(requestedView||active,true);
}
updateLaundryOption();
laundryControl.onchange=()=>setLaundryVisibility(laundryControl.checked);
let folded=false, regularDouble=false;
let doorPosition=new URLSearchParams(location.search).get('doors')==='closed'?'closed':'open';
function updateDoorButton(){
    $('roomDoors').textContent=doorPosition==='closed'?'Open doors':'Close doors';
    $('roomDoors').setAttribute('aria-pressed',doorPosition==='closed');
}
function setDoorPosition(value){
    doorPosition=value==='closed'?'closed':'open';
    saveOption('doors',doorPosition,'open');
    updateDoorButton();
    syncModel();
    if($('gallery').open)showPhoto();
    if(requestedView||active)visit(requestedView||active,true);
}
updateDoorButton();
let modelReady=false,modelStart=null;
function syncModel(){
    if(!modelReady)return;
    const frame=$('modelFrame');
    frame.contentWindow.postMessage({
        kind:'tour-settings',study:studySelect.value,visible:!$('modelPanel').hidden,folded,regularDouble,showLaundry:laundryControl.checked,showHallDecor:hallDecorControl.checked,
        kitchen:kitchenFinish.value,bathroom:bathroomFinish.value,unitLayout:bedroomLayout.value,projector:screenControl.value,doorPosition,start:modelStart,
    },'*');
    modelStart=null;
}
function updateBedButton(id){const btn=$('fold');const inBedroom=!oneBedroom()&&!studying()&&id.startsWith('murphy')&&!cornerPlan()[id];$('bedType').hidden=!inBedroom;$('bedType').value=regularDouble?'full':'murphy';btn.hidden=!inBedroom||regularDouble;btn.textContent=folded?'Open Murphy bed':'Close Murphy bed';btn.setAttribute('aria-pressed',String(folded))}
$('bedType').onchange=async e=>{regularDouble=e.target.value==='full';folded=false;syncModel();await visit(active,true)};
$('fold').onclick=async()=>{if(awaiting)return;folded=!folded;syncModel();await visit(active,true)};
window.addEventListener('message',e=>{if(e.source!==$('modelFrame').contentWindow)return;if(e.data?.kind==='model-ready'){modelReady=true;syncModel();return}if(e.data?.kind==='model-return'){returnToTour();return}if(e.data?.kind==='model-study-tour'){
    $('modelPanel').hidden=true;canvas.focus();setStudy(e.data.study,'murphy');return
}if(e.data?.kind==='model-study-change'){setStudy(e.data.study);return}if(e.data?.kind==='model-projector-change'){setProjector(e.data.projector);return}if(e.data?.kind==='model-hall-decor-change'){setHallDecor(e.data.showHallDecor===true);return}if(e.data?.kind==='model-laundry-change'){setLaundryVisibility(e.data.showLaundry===true);return}if(e.data?.kind==='model-kitchen-change'){setKitchen(e.data.kitchen);return}if(e.data?.kind==='model-bathroom-change'){setBathroom(e.data.bathroom);return}if(e.data?.kind==='model-layout-change'){setBedroomLayout(e.data.unitLayout);return}if(e.data?.kind==='model-door-change'){setDoorPosition(e.data.doorPosition);return}if(e.data?.kind!=='model-bed-change')return;regularDouble=e.data.regularDouble===true;folded=!regularDouble&&e.data.folded===true;if(active)visit(active,true)});
// The model-ready handshake fires after the async geometry and viewer have loaded.
const step=.020955,eye=1.60;
const turns={"living:lounge": [204.0, 481.0], "living:entry": [327.9, 422.4], "living:kitchen": [346.0, 373.0], "living:windows": [78.8, 357.3], "living:dining": [220.0, 349.0], "living:sofa-end": [265.0, 439.0], "living:coat-closet": [401.0, 477.0], "lounge:living": [308.0, 419.0], "lounge:windows": [142.9, 482.0], "lounge:sofa-end": [265.0, 439.0], "entry:living": [354.0, 448.0], "entry:kitchen": [379.0, 407.0], "entry:hall": [581.0, 454.0], "entry:island": [465.0, 463.0], "entry:coat-closet": [401.0, 477.0], "entry:passage": [535.0, 443.0], "kitchen:entry": [429.3, 480.5], "kitchen:living": [308.0, 419.0], "kitchen:dining": [220.0, 349.0], "kitchen:island": [435.0, 448.7], "kitchen:sink-aisle": [411.0, 345.0], "hall:entry": [433.0, 479.0], "hall:bath": [596.3, 402.0], "hall:king": [632.0, 425.0], "hall:murphy": [595.0, 511.0], "hall:island": [465.0, 463.0], "hall:murphy-foot": [610.6, 507.4], "hall:vanity": [596.3, 390.0], "hall:passage": [535.0, 443.0], "hall:king-door": [649.4, 432.2], "hall:murphy-entry": [605.0, 524.0], "bath:hall": [596.3, 397.0], "bath:vanity": [597.0, 351.0], "king:king-side": [779.0, 389.0], "king:hall": [641.1, 418.4], "king:terrace": [791.0, 456.0], "king:king-foot": [730.0, 430.0], "king:king-door": [657.1, 434.3], "king:garden-path": [817.0, 450.0], "king-side:king": [695.0, 481.0], "king-side:king-foot": [730.0, 430.0], "murphy:murphy-side": [768.0, 602.0], "murphy:hall": [599.0, 519.0], "murphy:murphy-foot": [710.0, 596.0], "murphy:murphy-entry": [605.0, 524.0], "murphy-side:murphy": [649.0, 605.0], "murphy-side:terrace": [791.0, 545.0], "murphy-side:murphy-foot": [710.0, 596.0], "murphy-side:garden-seat": [886.5, 541.5], "terrace:king": [810.5, 478.5], "terrace:murphy-side": [804.0, 545.0], "terrace:king-foot": [778.0, 503.2], "terrace:garden-seat": [900.0, 516.0], "terrace:garden-path": [867.0, 481.0], "windows:living": [308.0, 419.0], "windows:lounge": [218.0, 465.0], "windows:dining": [219.4, 345.0], "dining:living": [308.0, 419.0], "dining:windows": [76.0, 371.0], "dining:kitchen": [388.0, 370.0], "dining:sofa-end": [265.0, 439.0], "island:entry": [433.0, 479.0], "island:kitchen": [377.2, 378.9], "island:hall": [581.0, 454.0], "island:coat-closet": [401.0, 477.0], "king-foot:king": [695.0, 481.0], "king-foot:king-side": [779.0, 389.0], "king-foot:terrace": [784.1, 489.2], "king-foot:king-door": [659.0, 423.0], "murphy-foot:murphy": [649.0, 605.0], "murphy-foot:murphy-side": [768.0, 602.0], "murphy-foot:hall": [638.1, 511.0], "murphy-foot:murphy-entry": [636.3, 534.6], "garden-seat:terrace": [836.0, 546.0], "garden-seat:murphy-side": [805.9, 588.0], "garden-seat:garden-path": [860.5, 487.2], "vanity:bath": [573.0, 359.0], "vanity:hall": [596.3, 397.0], "sofa-end:lounge": [218.0, 465.0], "sofa-end:living": [308.0, 419.0], "sofa-end:dining": [220.0, 349.0], "sink-aisle:kitchen": [388.0, 370.0], "sink-aisle:island": [427.7, 381.6], "coat-closet:entry": [433.0, 479.0], "coat-closet:living": [338.7, 421.6], "coat-closet:island": [465.0, 463.0], "passage:hall": [581.0, 454.0], "passage:entry": [433.0, 479.0], "king-door:king": [701.3, 467.8], "king-door:king-foot": [730.0, 430.0], "king-door:hall": [578.4, 440.2], "garden-path:garden-seat": [900.0, 516.0], "garden-path:terrace": [836.0, 546.0], "garden-path:king": [782.0, 449.0], "murphy-entry:hall": [581.0, 454.0], "murphy-entry:murphy": [649.0, 605.0], "murphy-entry:murphy-foot": [629.6, 557.9]};
let localRefresh, refreshAt=-Infinity;
async function refreshLocalRenders(){
 if(location.hostname!=='127.0.0.1'&&location.hostname!=='localhost')return;
 if(localRefresh||performance.now()-refreshAt<1800)return localRefresh;
 localRefresh=(async()=>{try{
  const response=await fetch('render-versions.json',{cache:'no-cache',signal:AbortSignal.timeout(1200)});
  if(response.ok)Object.assign(optionData.renderVersions??={},await response.json());
 }catch{}finally{refreshAt=performance.now();localRefresh=null}})();
 return localRefresh;
}
function panoramaFile(id){
 if(studyStop(id)){
   const suffix=doorPosition==='closed'?'-doors-closed':'';
   return 'study-renders/'+studySelect.value+'-'+id+suffix+'.webp';
 }
 const bed=!oneBedroom()&&alternateViews.has(id)?(regularDouble?'-double':folded?'-closed':''):'';
 return cornerImage(id)||optionAsset('pan-'+id+bed+'.jpg');
}
let showingUrl='';
if(['localhost','127.0.0.1'].includes(location.hostname)){
 setInterval(async()=>{
  if(!active||awaiting||document.hidden||!$('modelPanel').hidden||$('gallery').open)return;
  const id=active,seq=request;
  const neighbors=floorDestinations(id).length;
  await refreshLocalRenders();
  if(seq!==request||awaiting)return;
  if(showingUrl!==asset(panoramaFile(id))||neighbors!==floorDestinations(id).length)visit(id,true);
  else refreshRoomLabels();
 },15000);
}
function textureFor(id){const url=asset(id);if(!cache.has(url))cache.set(url,loader.loadAsync(url).then(t=>{t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities?.getMaxAnisotropy?.()??1);return t}).catch(e=>{cache.delete(url);throw e}));return cache.get(url)}
async function visit(id,keepHeading=false){if(!points[id]&&!cornerPlan()[id]){
 id=optionData.corners?.two?.[id]?.near[0]||optionData.corners?.one?.[id]?.near[0]||id;
 if(!points[id])return;
 }requestedView=id;stopGlide();const seq=++request;awaiting=true;requestDraw();$('instruction').textContent='Loading '+viewpoint(id).label+'…';
 try{await refreshLocalRenders();if(seq!==request)return;
 if(cornerPlan()[id]&&!cornerImage(id)){id=cornerPlan()[id].near[0];requestedView=id}
 refreshRoomLabels();const image=panoramaFile(id),requestedUrl=asset(image);const t=await textureFor(image);if(seq!==request)return;sphere.material.map=t;sphere.material.needsUpdate=true;showingUrl=requestedUrl;active=id;awaiting=false;positionProjector(id);updateBedButton(id);for(const [k,v] of cache){if(cache.size<=4)break;if(k===asset(image))continue;cache.delete(k);v.then(old=>{if(old!==sphere.material.map)old.dispose()}).catch(()=>{})}const p=viewpoint(id);if(!keepHeading){yaw=Math.atan2(p.aim[0]-p.pos[0],p.pos[1]-p.aim[1]);pitch=id.startsWith('murphy')?-.32:-.20}
 if(!keepHeading&&id==='king-door'&&new URLSearchParams(location.search).get('look')==='screen'){
  const dx=737-p.pos[0],dy=(oneBedroom()?591:461)-p.pos[1];
  yaw=Math.atan2(dx,-dy);pitch=Math.atan2(.37,step*Math.hypot(dx,dy));
 }
 if(!keepHeading&&outdoors(id)&&new URLSearchParams(location.search).get('look')==='second-bedroom'){
  yaw=Math.atan2(787-p.pos[0],p.pos[1]-543);pitch=-.13;
 }
 const clearance=oneBedroom()||studyStop(id)?'':id.startsWith('king')?' · About 28 in beside the mattress':id.startsWith('murphy')?(regularDouble?' · Double bed':folded?' · Murphy bed up':' · About 44 in across the walkway'):'';$('place').textContent=(!oneBedroom()&&regularDouble?p.label.replace('Murphy bedroom','Small bedroom').replace('Murphy bed','double bed'):p.label)+clearance;history.replaceState(null,'','#'+id);$('rooms').value=id;$('instruction').textContent='Tap a floor circle to move · Drag to look around';
 $('spots').replaceChildren();rings.length=0;
 for(const next of floorDestinations(id)){
  const enter=outdoors(id)&&next==='murphy-side';
  const pt=enter?[787,543]:(!studyStop(id)&&!studyStop(next)&&!oneBedroom()&&turns[id+':'+next])||viewpoint(next).pos;
  const el=document.createElement('button');
  el.className=enter?'garden-bedroom-link':'hotspot';
  const label=enter?(oneBedroom()?'Enter bedroom':'Enter second bedroom'):viewpoint(next).label;
  if(enter)el.textContent=label;
  el.setAttribute('aria-label',label);el.onclick=()=>visit(next,!enter&&!cornerPlan()[next]);
  $('spots').append(el);
  rings.push([el,new THREE.Vector3((pt[0]-p.pos[0])*step,(enter?.98:.02)-eye,(pt[1]-p.pos[1])*step)]);
 }

 }catch(e){if(seq===request){awaiting=false;requestDraw();$('instruction').textContent='View unavailable. Choose another room.'}}}
refreshRoomLabels();updateLayoutPhotos();$('rooms').onchange=async e=>{const id=e.target.value;if($('settings').open)await closeSettings();return visit(id)};
function zoom(f){stopGlide();cam.fov=THREE.MathUtils.clamp(f,48,120);cam.updateProjectionMatrix();requestDraw()}
$('plus').onclick=()=>zoom(cam.fov-8);$('minus').onclick=()=>zoom(cam.fov+8);
const contacts=new Map();
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let pinch=0, speedX=0, speedY=0, lastMove=0, glideTime=0;
function stopGlide(){speedX=0;speedY=0;glideTime=0}
function pan(dx,dy){yaw+=dx;pitch=THREE.MathUtils.clamp(pitch+dy,-1.48,1.48);requestDraw()}
function advanceGlide(now){
 if(!glideTime)return;
 const dt=Math.max(0,(now-glideTime)/1000), decay=Math.exp(-dt/.17);
 pan(speedX*.17*(1-decay),speedY*.17*(1-decay));
 speedX*=decay;speedY*=decay;glideTime=now;
 if(Math.hypot(speedX,speedY)<.015)stopGlide();
}
document.addEventListener('pointerdown',stopGlide,true);
document.addEventListener('visibilitychange',stopGlide);
window.addEventListener('blur',stopGlide);
canvas.onpointerdown=e=>{
 canvas.focus();canvas.setPointerCapture(e.pointerId);contacts.set(e.pointerId,[e.clientX,e.clientY]);
 pinch=0;lastMove=e.timeStamp;
};
canvas.onpointermove=e=>{
 const prev=contacts.get(e.pointerId);if(!prev)return;
 contacts.set(e.pointerId,[e.clientX,e.clientY]);
 if(contacts.size>1){
  const [a,b]=contacts.values(),d=Math.hypot(a[0]-b[0],a[1]-b[1]);
  if(pinch&&d)zoom(cam.fov*pinch/d);
  pinch=d;stopGlide();return;
 }
 const gain=cam.fov*Math.PI/180/innerHeight,dx=(prev[0]-e.clientX)*gain,dy=(e.clientY-prev[1])*gain;
 const dt=Math.max(.008,(e.timeStamp-lastMove)/1000),weight=1-Math.exp(-dt/.025);
 pan(dx,dy);lastMove=e.timeStamp;
 speedX+=weight*(THREE.MathUtils.clamp(dx/dt,-3,3)-speedX);
 speedY+=weight*(THREE.MathUtils.clamp(dy/dt,-3,3)-speedY);
};
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
 if(!contacts.delete(e.pointerId))return;
 pinch=0;
 if(e.type==='pointerup'&&!contacts.size&&!reducedMotion.matches&&e.timeStamp-lastMove<90&&Math.hypot(speedX,speedY)>.05){glideTime=performance.now();requestDraw()}
 else stopGlide();
 lastMove=e.timeStamp;
};
canvas.onwheel=e=>{e.preventDefault();zoom(cam.fov+e.deltaY*.045)};
canvas.onkeydown=e=>{const k=e.key;if(k.startsWith('Arrow')){requestDraw();stopGlide();e.preventDefault();if(k==='ArrowLeft')yaw-=.12;if(k==='ArrowRight')yaw+=.12;if(k==='ArrowUp')pitch=Math.min(1.48,pitch+.10);if(k==='ArrowDown')pitch=Math.max(-1.48,pitch-.10)}};
let photoLayer;
function updatePhotoProjector(){
 const overlay=$('photoProjector');
 overlay.hidden=$('shots').value!=='king-daylight';
 if(overlay.hidden)return;
 if(!photoLayer){
  const renderer=new THREE.WebGLRenderer({canvas:overlay,alpha:true,antialias:true});
  renderer.setClearColor(0,0);renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.setSize(1950,1300,false);
  const scene=new THREE.Scene(),rig=bedroomProjector(true);scene.add(rig.root);
  photoLayer={renderer,scene,rig};
 }
 const single=oneBedroom(),pos=single?[692,532]:[679,401],aim=single?[737,609]:[737,484];
 const lens=single?26:22,aspect=1.5;
 const camera=new THREE.PerspectiveCamera(2*Math.atan(36/(2*lens*aspect))*180/Math.PI,aspect,.01,60);
 camera.lookAt((aim[0]-pos[0])*step,1.09-1.48,(aim[1]-pos[1])*step);
 photoLayer.rig.setEye(...pos,1.48);
 photoLayer.rig.update(single,screenControl.value==='down',doorPosition==='closed');
 photoLayer.renderer.render(photoLayer.scene,camera);
}
function showPhoto(){updatePhotoProjector();let v=$('shots').value;$('photo').src=v.startsWith('study-')&&studying()
 ?asset('study-renders/'+(v==='study-room'?studySelect.value:'option-2')+'-'+v.slice(6)+'.webp')
 :asset(optionAsset(v+'-render.jpg'));$('photo').alt=$('shots').selectedOptions[0].text+' eye-level Blender render'}
$('openSettings').addEventListener('click',()=>{
 if(active)$('shots').value=studyStop(active)?({'murphy-entry':'study-wardrobe','murphy-foot':'study-reader-desk'}[active]||'study-room'):active.startsWith('murphy')?(oneBedroom()?'king':regularDouble?'double':folded?'murphy-closed':'murphy'):active.startsWith('king')?'king':['garden-seat','terrace','garden-path'].includes(active)?'garden':['kitchen','island','sink-aisle'].includes(active)?'kitchen':['bath','vanity'].includes(active)?'bath':'living';
});
$('photos').onclick=async()=>{
 if($('settings').open)await closeSettings();
 showPhoto();$('gallery').showModal();
};
function openModel(fromRoom=false){
    const frame=$('modelFrame');
    if(fromRoom&&active){
        const [x,y]=viewpoint(active).pos;
        modelStart={x,y,yaw,pitch,focusDoors:false};
    }
    if(!frame.getAttribute('src')&&!frame.srcdoc){
        modelReady=false;
        if(window.modelDocument)frame.srcdoc=window.modelDocument;
        else {const modelUrl=new URL('model-view.html',location.href);modelUrl.search=location.search;modelUrl.searchParams.set('v','20261127-corner');frame.src=modelUrl.href;}
    }
    $('modelPanel').hidden=false;
    syncModel();
}
$('model').onclick=async()=>{if($('settings').open)await closeSettings();openModel(Boolean(studyStop(active)))};
$('roomDoors').onclick=()=>setDoorPosition(doorPosition==='closed'?'open':'closed');
function returnToTour(){$('modelPanel').hidden=true;syncModel();$('openSettings').focus();requestDraw()}
$('gallery').addEventListener('close',requestDraw);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)requestDraw()});
function resize(){cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);requestDraw()}onresize=resize;resize();
const tmp=new THREE.Vector3();function draw(){framePending=false;if(document.hidden||!$('modelPanel').hidden||$('gallery').open)return;advanceGlide(performance.now());cam.lookAt(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));cam.updateMatrixWorld();
 for(const [el,pos] of rings){tmp.copy(pos).project(cam);el.hidden=awaiting||tmp.z<0||tmp.z>1||Math.abs(tmp.x)>1||Math.abs(tmp.y)>1;el.style.left=(tmp.x+1)*50+'%';el.style.top=(1-tmp.y)*50+'%'}renderer.render(scene,cam)}
function visitFromHash(){
 let id=location.hash.slice(1);
 if(studying()&&optionData.corners?.two?.[id]?.room==='murphy')id='murphy';
 visit(Object.hasOwn(points,id)||cornerPlan()[id]?id:'living');
}
addEventListener('hashchange',visitFromHash);
visitFromHash();requestDraw();
