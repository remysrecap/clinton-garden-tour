const points={"living": {"label": "Living room", "pos": [308, 419], "aim": [105, 394], "near": ["lounge", "entry", "kitchen", "windows", "dining", "sofa-end", "coat-closet"]}, "lounge": {"label": "By the sofa", "pos": [218, 465], "aim": [124, 436], "near": ["living", "windows", "sofa-end"]}, "entry": {"label": "Entry hall", "pos": [433, 479], "aim": [288, 384], "near": ["living", "kitchen", "hall", "island", "coat-closet", "passage"]}, "kitchen": {"label": "Kitchen", "pos": [388, 370], "aim": [473, 315], "near": ["entry", "living", "dining", "island", "sink-aisle"]}, "hall": {"label": "Bedroom hall", "pos": [581, 454], "aim": [629, 419], "near": ["entry", "bath", "king", "murphy", "island", "murphy-foot", "vanity", "passage", "king-door", "murphy-entry"]}, "bath": {"label": "Bathroom", "pos": [573, 359], "aim": [551, 306], "near": ["hall", "vanity"]}, "king": {"label": "King bedroom", "pos": [681, 453], "aim": [725, 335], "near": ["king-side", "hall", "terrace", "king-foot", "king-door", "garden-path"]}, "king-side": {"label": "King bedside", "pos": [779, 389], "aim": [695, 330], "near": ["king", "king-foot"]}, "murphy": {"label": "Murphy bedroom", "pos": [649, 605], "aim": [733, 539], "near": ["murphy-side", "hall", "murphy-foot", "murphy-entry"]}, "murphy-side": {"label": "Murphy bed walkway", "pos": [768, 602], "aim": [671, 536], "near": ["murphy", "terrace", "murphy-foot", "garden-seat"]}, "terrace": {"label": "Private garden", "pos": [836, 546], "aim": [934, 465], "near": ["king", "murphy-side", "king-foot", "garden-seat", "garden-path"]}, "windows": {"label": "Front windows", "pos": [76, 371], "aim": [253, 390], "near": ["living", "lounge", "dining"]}, "dining": {"label": "Dining area", "pos": [220, 349], "aim": [157, 333], "near": ["living", "windows", "kitchen", "sofa-end"]}, "island": {"label": "Breakfast bar", "pos": [465, 463], "aim": [454, 377], "near": ["entry", "kitchen", "hall", "coat-closet"]}, "king-foot": {"label": "Foot of king bed", "pos": [730, 430], "aim": [716, 338], "near": ["king", "king-side", "terrace", "king-door"]}, "murphy-foot": {"label": "Beside the Murphy bed", "pos": [710, 596], "aim": [719, 520], "near": ["murphy", "murphy-side", "hall", "murphy-entry"]}, "garden-seat": {"label": "Garden seating", "pos": [900, 516], "aim": [929, 448], "near": ["terrace", "murphy-side", "garden-path"]}, "vanity": {"label": "Bathroom vanity", "pos": [597, 351], "aim": [610, 372], "near": ["bath", "hall"]}, "sofa-end": {"label": "Living room aisle", "pos": [265, 439], "aim": [218, 465], "near": ["lounge", "living", "dining"]}, "sink-aisle": {"label": "By the kitchen sink", "pos": [411, 345], "aim": [388, 370], "near": ["kitchen", "island"]}, "coat-closet": {"label": "By the coat closet", "pos": [401, 477], "aim": [433, 479], "near": ["entry", "living", "island"]}, "passage": {"label": "Hall passage", "pos": [535, 443], "aim": [581, 454], "near": ["hall", "entry"]}, "king-door": {"label": "King bedroom doorway", "pos": [659, 423], "aim": [748, 439], "near": ["king", "king-foot", "hall"]}, "garden-path": {"label": "Garden path", "pos": [867, 481], "aim": [790, 452], "near": ["garden-seat", "terrace", "king"]}, "murphy-entry": {"label": "Small bedroom entrance", "pos": [605, 524], "aim": [620, 576], "near": ["hall", "murphy", "murphy-foot"]}};
const $=id=>document.getElementById(id),canvas=$('pano'),renderer=new THREE.WebGLRenderer({canvas,antialias:true,stencil:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=THREE.SRGBColorSpace;
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(innerWidth<innerHeight?86:76,1,.01,150),loader=new THREE.TextureLoader();
const sphere=new THREE.Mesh(new THREE.SphereGeometry(62,96,50),new THREE.MeshBasicMaterial({side:THREE.BackSide,toneMapped:false}));
// Blender panorama looks to plan north at the center of the panorama.
sphere.material.side=THREE.FrontSide;sphere.geometry.scale(-1,1,1);sphere.rotation.y=-Math.PI/2;
sphere.renderOrder=-1;
scene.add(sphere);
const roomFinishSphere=new THREE.Mesh(sphere.geometry,new THREE.MeshBasicMaterial({
 side:THREE.FrontSide,toneMapped:false,transparent:true,depthTest:false,depthWrite:false
}));
roomFinishSphere.rotation.copy(sphere.rotation);
roomFinishSphere.visible=false;
scene.add(roomFinishSphere);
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
 projector.update(oneBedroom(),screenControl.value==='down',doorPosition==='closed',regularDouble?'full':folded?'stowed':'murphy',roomLeaves?.poses);
 projector.root.visible=true;requestDraw();
}
function setProjector(value){
 screenControl.value=value==='down'?'down':'up';
 saveOption('screen',screenControl.value,'up');
 if(active)positionProjector(active);
}
screenControl.onchange=()=>setProjector(screenControl.value);
const files=window.tourFiles||{};
function asset(name){
 if(files[name])return files[name];
 const revision=window.tourOptions?.renderVersions?.[name];
 if(name.startsWith('kitchen-designs/olive-4k-'))return name+'?v=panorama-clarity-2';
 if(name.startsWith('study-renders/'))return name+'?v='+(revision||'slim-wardrobe-2');
 if(name.startsWith('kitchen-designs/white-oak/'))return name+'?v=white-oak-fitted-corner-2';
 return revision?.startsWith('p4k/')?revision:(window.previewMedia?.[name]||name+'?v='+(revision||'20261126-doorway-oak'));
}
const rings=[],cache=new Map();
const nearby=$('nearbyViews'),nearbyList=$('nearbyViewList');let active='',requestedView='',request=0,yaw=0,pitch=-.20,awaiting=false;
const alternateViews=new Set(['murphy','murphy-side','murphy-foot','murphy-entry','hall','terrace','garden-seat','garden-path','passage']);
const laundryControl=$('showLaundry'),hallDecorControl=$('showHallDecor');
const laundryDoorsButton=$('oliveLaundryDoors'),laundryDoorsRow=$('oliveLaundryDoorsRow');
const kitchenFinish=$('kitchenFinish'),bedroomLayout=$('bedroomLayout'),bathroomFinish=$('bathroomFinish');
const kitchenStools=$('kitchenStools');
const whiteOakViews=new Set(['island','kitchen','sink-aisle']);
const whiteOak=()=>kitchenFinish.value==='white-oak';
const oliveBrass=()=>kitchenFinish.value==='olive-and-brass';
const oliveStops=new Set(["island","kitchen","sink-aisle","living","entry","dining","coat-closet","passage","hall","lounge","windows","sofa-end","king-door","murphy-entry","living-corner-nw","living-corner-ne","living-corner-se","living-corner-sw","dining-corner-nw","dining-corner-ne","dining-corner-se","dining-corner-sw","kitchen-corner-nw","kitchen-corner-ne","kitchen-corner-se","kitchen-corner-sw","entry-corner-nw","entry-corner-ne","entry-corner-se","entry-corner-sw","hall-corner-nw","hall-corner-ne","hall-corner-se","hall-corner-sw"]);
const oliveNoLaundry=new Set(["island","kitchen","sink-aisle","living","entry","dining","coat-closet","lounge","windows","sofa-end","living-corner-ne","living-corner-se","dining-corner-ne","dining-corner-se","kitchen-corner-nw","kitchen-corner-ne","kitchen-corner-se","kitchen-corner-sw","entry-corner-nw","entry-corner-ne","entry-corner-se","entry-corner-sw"]);
const oliveDoorStops=new Set(["coat-closet", "dining", "entry", "island", "kitchen", "kitchen-corner-sw", "living", "sink-aisle"]);
let oliveLaundryDoorsOpen=new URLSearchParams(location.search).get('laundry-doors')==='open';
function olivePanorama(id){
    if(!oliveBrass()||!oliveStops.has(id)||studyStop(id))return null;
    if(oneBedroom()){
        const base=optionData.corners?.two?.[id]||points[id];
        const current=viewpoint(id);
        if(!base||!current||base.pos.some((value,index)=>value!==current.pos[index]))return null;
    }
    let suffix='';
    if(laundryControl.checked&&oliveLaundryDoorsOpen&&oliveDoorStops.has(id))suffix='-laundry-open';
    if(!laundryControl.checked&&oliveNoLaundry.has(id))suffix='-no-laundry';
    return 'kitchen-designs/olive-4k-'+id+suffix+'.webp';
}
const creamMarble=()=>kitchenFinish.value==='cream-marble';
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
    refreshRoomLabels();
    if(target&&target.startsWith('murphy'))return visit(target);
}
studySelect.onchange=async()=>{
    if(studying()&&$('settings').open&&$('settings').matches(':modal'))await closeSettings();
    setStudy(studySelect.value,studying()?'murphy':active);
};
const oneBedroom=()=>bedroomLayout.value==='one-bedroom';
const studying=()=>!oneBedroom()&&studySelect.value!=='existing';
const studyStop=id=>studying()?gardenStudyStops[id]:null;
const studyCorners=Object.fromEntries(Object.entries(optionData.corners?.two||{}).filter(([,point])=>point.room!=='murphy'));
const cornerPlan=()=>studying()?studyCorners:optionData.corners?.[oneBedroom()?'one':'two']||{};
const viewpoint=id=>{
    if(whiteOak()&&id==='island')return {...points.island,pos:[411,510],aim:[456,342]};
    return studyStop(id)||cornerPlan()[id]||(oneBedroom()?{...points[id],...optionData.rooms?.[id]}:points[id]);
};
function cornerImage(id){
    if(!cornerPlan()[id])return null;
    if(!oneBedroom()&&(regularDouble||folded)&&['murphy','garden','hall'].includes(cornerPlan()[id].room))return null;
    const olive=olivePanorama(id);
    if(olive)return olive;
    const file='corners/pan-'+id+(laundryControl.checked?'':'-no-laundry')+
        (oneBedroom()?'-one-bedroom':'')+(creamMarble()?'-cream-marble':'')+
        (bathroomFinish.value!=='original'?'-plaster-mosaic':'')+
        (hallDecorControl.checked?'':'-plain-hall')+(doorPosition==='closed'?'-room-doors-closed':'')+'.jpg';
    return optionData.renderVersions?.[file]?file:null;
}
const retiredKingStops=new Set(['king','king-foot']);
const currentStop=id=>retiredKingStops.has(id)?'king-door':id;
const outdoors=id=>['terrace','garden-seat','garden-path'].includes(id)||id.startsWith('garden-corner-');
function floorDestinations(id){
    const plan=cornerPlan();
    const links=id==='king-door'?['hall','king-side','terrace']:[...viewpoint(id).near];
    if(id==='island')links.push('sink-aisle');
    // Approaching the bath offers one entrance. The vanity is a stop inside.
    if(id==='hall'&&(links.includes('vanity')))links.splice(links.indexOf('vanity'),1);
    const near=links.map(currentStop).filter(k=>k!==id&&(points[k]||cornerImage(k)));
    if(!plan[id]){
        for(const [key,p] of Object.entries(plan)){
            if(p.near[0]===id&&cornerImage(key))near.push(key);
        }
    }
    if(outdoors(id)&&!near.includes('murphy-side'))near.push('murphy-side');
    if(!oneBedroom()&&!studying()&&id==='murphy'&&!near.includes('terrace'))near.push('terrace');
    return [...new Set(near)];
}
function kitchenOption(value){return ['cream-marble','white-oak','olive-and-brass'].includes(value)?value:'original';}
function stoolOption(value){return value==='bertie'?'bertie':'cornet';}
const initialKitchenParams=new URLSearchParams(location.search);
kitchenFinish.value=kitchenOption(initialKitchenParams.get('kitchen'));
kitchenStools.value=stoolOption(initialKitchenParams.get('stools'));
kitchenStools.hidden=!whiteOak();
    $('hallFinishPicker').hidden=!oliveBrass();
bedroomLayout.value=new URLSearchParams(location.search).get('layout')==='one-bedroom'?'one-bedroom':'two-bedroom';
function bathFinish(value){return ['plaster-mosaic','mezz-house','plum-brass'].includes(value)?value:'original';}
bathroomFinish.value=bathFinish(new URLSearchParams(location.search).get('bathroom'));
studySelect.disabled=oneBedroom();
hallDecorControl.checked=new URLSearchParams(location.search).get('hall-decor')!=='hide';
function optionAsset(name){
    let chosen=laundryAsset(name);
    const suffix=(oneBedroom()?'-one-bedroom':'')+(creamMarble()?'-cream-marble':'')+
        (bathroomFinish.value!=='original'?'-plaster-mosaic':'')+
        (hallDecorControl.checked?'':'-plain-hall')+(doorPosition==='closed'?'-room-doors-closed':'');
    const exact=chosen.replace('.jpg',suffix+'.jpg');
    if(optionData.renderVersions?.[exact])return exact;
    if(oneBedroom()){
        const alternative=chosen.replace('.jpg','-one-bedroom.jpg');
        if(layoutViews.has(alternative))chosen=alternative;
    }
    if(creamMarble()){
        const alternative=chosen.replace('.jpg','-cream-marble.jpg');
        if(kitchenViews.has(alternative))chosen=alternative;
    }
    if(bathroomFinish.value!=='original'){
        const kitchenSuffix=creamMarble()&&!chosen.endsWith('-cream-marble.jpg')?'-cream-marble':'';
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
    kitchenFinish.value=kitchenOption(value);
    saveOption('kitchen',kitchenFinish.value,'original');
    kitchenStools.hidden=!whiteOak();
    $('hallFinishPicker').hidden=!oliveBrass();
    laundryControl.checked=readLaundryPreference();
    syncLaundryDoors();
    const current=requestedView||active;
    if(whiteOak()&&!whiteOakViews.has(current))return visit('island');
    if(current)return visit(current,current!=='island');
}
function setKitchenStools(value){
    kitchenStools.value=stoolOption(value);
    saveOption('stools',kitchenStools.value,'cornet');
    const current=requestedView||active;
    if(whiteOak())return whiteOakViews.has(current)?visit(current,true):visit('island');
}
function setBathroom(value){
    bathroomFinish.value=bathFinish(value);
    saveOption('bathroom',bathroomFinish.value,'original');
    if(requestedView||active)visit(requestedView||active,true);
}
function refreshRoomLabels(){
    const current=requestedView||active;
    const rooms=$('rooms');
    rooms.replaceChildren();
    for(const id of Object.keys(points))if(!retiredKingStops.has(id))rooms.add(new Option(viewpoint(id).label,id));
    for(const [id,p] of Object.entries(cornerPlan()))if(cornerImage(id))rooms.add(new Option(p.label,id));
    if(current)rooms.value=current;
}
function setBedroomLayout(value){
    bedroomLayout.value=value==='one-bedroom'?'one-bedroom':'two-bedroom';
    saveOption('layout',bedroomLayout.value,'two-bedroom');
    studySelect.disabled=oneBedroom();
    refreshRoomLabels();
    if(requestedView||active)visit(requestedView||active);
}
kitchenFinish.onchange=()=>setKitchen(kitchenFinish.value);
kitchenStools.onchange=()=>setKitchenStools(kitchenStools.value);
bathroomFinish.onchange=()=>setBathroom(bathroomFinish.value);
bedroomLayout.onchange=()=>setBedroomLayout(bedroomLayout.value);
function readLaundryPreference(){
    const preference=new URLSearchParams(location.search).get('laundry');
    return preference==='show'||((whiteOak()||oliveBrass())&&preference!=='hide');
}
function syncLaundryDoors(){
    laundryDoorsRow.hidden=!oliveBrass()||!laundryControl.checked;
    laundryDoorsButton.textContent=oliveLaundryDoorsOpen?'Close laundry doors':'Open laundry doors';
}
laundryDoorsButton.onclick=()=>{
    oliveLaundryDoorsOpen=!oliveLaundryDoorsOpen;
    saveOption('laundry-doors',oliveLaundryDoorsOpen?'open':'closed','closed');
    syncLaundryDoors();
    const current=requestedView||active;
    if(oliveLaundryDoorsOpen){
        const target=oliveDoorStops.has(current)&&olivePanorama(current)?current:'living';
        return visit(target,false,true);
    }
    return visit(current||'living',true);
};
laundryControl.checked=readLaundryPreference();
syncLaundryDoors();
const laundryViews=new Set(window.laundryViews||[]);
const laundryStems=Array.from(laundryViews,file=>file.slice(0,-4));
function laundryAsset(name){
    return !laundryControl.checked&&laundryViews.has(name)?name.replace('.jpg','-no-laundry.jpg'):name;
}
function setHallDecor(show){
    hallDecorControl.checked=show;
    saveOption('hall-decor',show?'show':'hide','show');
    if(requestedView||active)visit(requestedView||active,true);
}
hallDecorControl.onchange=()=>setHallDecor(hallDecorControl.checked);
function creamLaundryVisible(file) {
    return laundryControl.checked && kitchenFinish.value==='cream-marble' && !file.includes('-no-laundry') &&
        (file.startsWith('corners/') || laundryStems.some(stem=>file===stem+'.jpg' || file.startsWith(stem+'-')));
}
function setLaundryVisibility(show){
    laundryControl.checked=show;
    syncLaundryDoors();
    const url=new URL(location.href);
    if(show)url.searchParams.set('laundry','show');
    else if(whiteOak()||oliveBrass())url.searchParams.set('laundry','hide');
    else url.searchParams.delete('laundry');
    history.replaceState(null,'',url);
    visit(requestedView||active,true);
}
laundryControl.onchange=()=>setLaundryVisibility(laundryControl.checked);
let folded=false, regularDouble=false;
let doorPosition=new URLSearchParams(location.search).get('doors')==='closed'?'closed':'open';
function updateBedButton(id){const btn=$('fold');const inBedroom=!oneBedroom()&&!studying()&&id.startsWith('murphy')&&!cornerPlan()[id];$('bedType').hidden=!inBedroom;$('bedType').value=regularDouble?'full':'murphy';btn.hidden=!inBedroom||regularDouble;btn.textContent=folded?'Lower Murphy bed':'Fold Murphy bed up';btn.setAttribute('aria-pressed',String(folded))}
$('bedType').onchange=async e=>{regularDouble=e.target.value==='full';folded=false;await visit(active,true)};
async function toggleMurphyBed(){
 if(awaiting || !active || oneBedroom() || studying() || regularDouble)return;
 const previous=folded,id=active,file=showingFile;
 folded=!folded;
 await visit(id,true);
 if(active===id && showingFile===file && !awaiting){folded=previous;updateBedButton(id);roomLeaves?.prepare();}
}
$('fold').onclick=toggleMurphyBed;
const step=.020955,eye=1.60;
// Keep the garden-to-bedroom circle at the door it passes through.
const doorwayTurns={'king-door:terrace':[791,456],'terrace:king-door':[810.5,478.5],
                    'garden-path:king-door':[782,449]};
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
 const olive=olivePanorama(id);
 if(olive)return olive;
 if(whiteOak()&&whiteOakViews.has(id)){
   const laundry=laundryControl.checked?'':'-no-laundry';
   return 'kitchen-designs/white-oak/'+kitchenStools.value+'-'+id+laundry+'.webp';
 }
 if(studyStop(id)){
   const suffix=doorPosition==='closed'?'-doors-closed':'';
   return 'study-renders/'+studySelect.value+'-'+id+suffix+'.webp';
 }
 const bed=!oneBedroom()&&alternateViews.has(id)?(regularDouble?'-double':folded?'-closed':''):'';
 return cornerImage(id)||optionAsset('pan-'+id+bed+'.jpg');
}
let showingUrl='', showingFile='';
let measurements, roomLeaves;
if(['localhost','127.0.0.1'].includes(location.hostname)){
 setInterval(async()=>{
  if(!active||awaiting||document.hidden)return;
  const id=active,seq=request;
  const neighbors=floorDestinations(id).length;
  await refreshLocalRenders();
  if(seq!==request||awaiting)return;
  if(showingUrl!==asset(panoramaFile(id))||neighbors!==floorDestinations(id).length)visit(id,true);
  else refreshRoomLabels();
 },15000);
}
const waterfallFolder='kitchen-designs/olive-furniture/';
const waterfallLoader=new THREE.ImageLoader();
let waterfallManifest;

async function applyWaterfall(id,texture){
 if(!id.startsWith('kitchen-designs/olive-4k-'))return;
 try{
  waterfallManifest??=fetch(waterfallFolder+'views.json?v=hall-finish-2').then(response=>{
   if(!response.ok)throw Error('Kitchen view index unavailable');
   return response.json();
  }).catch(error=>{waterfallManifest=undefined;throw error});
  const placements=(await waterfallManifest)[id.split('/').pop()];
  if(!placements?.length)return;
  const images=await Promise.all(placements.map(patch=>waterfallLoader.loadAsync(waterfallFolder+patch.file)));
  const photo=texture.image;
  const composed=document.createElement('canvas');
  composed.width=photo.width;composed.height=photo.height;
  const context=composed.getContext('2d');
  if(!context)return;
  context.drawImage(photo,0,0);
  placements.forEach(({x,y,width,height},index)=>context.drawImage(images[index],x,y,width,height));
  texture.image=composed;
  texture.needsUpdate=true;
 }catch(error){console.warn('Kitchen update unavailable',error)}
}

function finishFor(id){return id.startsWith('kitchen-designs/olive-4k-')?hallFinishes.control.value:'paint';}
function textureKey(id){return asset(id)+'|'+finishFor(id);}
function textureFor(id){
 const finish=finishFor(id),url=textureKey(id);
 if(!cache.has(url))cache.set(url,loader.loadAsync(asset(id)).then(async texture=>{
  await applyWaterfall(id,texture);
  await hallFinishes.apply(id,texture,finish);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=Math.min(8,renderer.capabilities?.getMaxAnisotropy?.()??1);
  return texture;
 }).catch(error=>{cache.delete(url);throw error}));
 return cache.get(url);
}
async function visit(id,keepHeading=false,lookAtLaundry=false){id=currentStop(id);if(!points[id]&&!cornerPlan()[id]){
 id=optionData.corners?.two?.[id]?.near[0]||optionData.corners?.one?.[id]?.near[0]||id;
 id=currentStop(id);if(!points[id])return;
 }requestedView=id;roomLeaves?.loading?.();measurements?.clear();stopGlide();const seq=++request;awaiting=true;requestDraw();$('instruction').textContent='Loading '+viewpoint(id).label+'…';
 try{await refreshLocalRenders();if(seq!==request)return;
 if(cornerPlan()[id]&&!cornerImage(id)){id=cornerPlan()[id].near[0];requestedView=id}
 refreshRoomLabels();const image=panoramaFile(id),requestedUrl=asset(image);const [t,[bathLayer]=[]]=await Promise.all([textureFor(image),roomLeaves?.preloadFinish?.(viewpoint(id).pos,bathroomFinish.value,creamLaundryVisible(image))]);if(seq!==request)return;
 roomLeaves?.clear();
 // Keep the selected bathroom visible as soon as the camera changes. The alpha
 // at the threshold still reveals the base panorama and the interactive door.
 const interiorBath=bathroomFinish.value==='plum-brass'&&bathLayer?.inside;
 roomFinishSphere.material.map=interiorBath?bathLayer.texture:null;
 roomFinishSphere.material.needsUpdate=true;
 roomFinishSphere.visible=Boolean(interiorBath);
 sphere.material.map=t;sphere.material.needsUpdate=true;showingUrl=requestedUrl;showingFile=image;active=id;awaiting=false;positionProjector(id);updateBedButton(id);for(const [k,v] of cache){if(cache.size<=4)break;if(k===textureKey(image))continue;cache.delete(k);v.then(old=>{if(old!==sphere.material.map)old.dispose()}).catch(()=>{})}const p=viewpoint(id);if(!keepHeading){yaw=Math.atan2(p.aim[0]-p.pos[0],p.pos[1]-p.aim[1]);pitch=id.startsWith('murphy')?-.32:-.20}
 if(!keepHeading&&whiteOak()&&id==='island')pitch=-.25;
 if(!keepHeading && oliveBrass()){
  const look=new URLSearchParams(location.search).get('look');
  if(id==='passage' && look==='hall-wall'){yaw=1.44;pitch=-.13;}
  if(id==='entry-corner-nw' && look==='entry-bench'){yaw=2.31;pitch=-.50;}
  if(id==='living' && look==='rug'){yaw=-1.56;pitch=-.38;}
 }
 if(!keepHeading && id==='kitchen' && oliveBrass() && new URLSearchParams(location.search).get('look')==='cabinet-end'){
  yaw=1.16;pitch=.14;
 }
 if(!keepHeading && ['mezz-house','plum-brass'].includes(bathroomFinish.value) &&
    (id==='vanity' || (id==='bath' && new URLSearchParams(location.search).get('look')==='vanity-wall'))){
  const dx=621-p.pos[0],dy=369-p.pos[1];
  yaw=Math.atan2(dx,-dy);pitch=Math.atan2((bathroomFinish.value==='plum-brass'?1.57:1.37)-eye,step*Math.hypot(dx,dy));
 }
 if(!keepHeading && bathroomFinish.value==='plum-brass' && ['bath','vanity'].includes(id) &&
    new URLSearchParams(location.search).get('look')==='toilet-wall'){
  const dx=544-p.pos[0],dy=394-p.pos[1];
  yaw=Math.atan2(dx,-dy);pitch=Math.atan2(1.21-eye,step*Math.hypot(dx,dy));
 }
 if(!keepHeading && bathroomFinish.value==='plum-brass' && ['bath','vanity'].includes(id) &&
    new URLSearchParams(location.search).get('look')==='shower-bench'){
  const dx=534-p.pos[0],dy=313-p.pos[1];
  yaw=Math.atan2(dx,-dy);pitch=Math.atan2(.56-eye,step*Math.hypot(dx,dy));
 }
 if(!keepHeading && id==='kitchen' && oliveBrass() &&
    new URLSearchParams(location.search).get('look')==='waterfall'){
  const dx=409-p.pos[0],dy=406-p.pos[1];
  yaw=Math.atan2(dx,-dy);pitch=Math.atan2(.64-eye,step*Math.hypot(dx,dy));
 }
 if(!keepHeading && (lookAtLaundry || (id==='living' && new URLSearchParams(location.search).get('look')==='laundry'))){
  yaw=Math.atan2(316-p.pos[0],p.pos[1]-325);pitch=-.13;
 }
 if(!keepHeading&&id==='king-door'&&new URLSearchParams(location.search).get('look')==='screen'){
  const dx=737-p.pos[0],dy=(oneBedroom()?591:461)-p.pos[1];
  yaw=Math.atan2(dx,-dy);pitch=Math.atan2(.37,step*Math.hypot(dx,dy));
 }
 if(!keepHeading&&id==='king-door'&&new URLSearchParams(location.search).get('look')==='built-in'){
  const dx=717-p.pos[0],dy=(oneBedroom()?614:487)-p.pos[1];
  yaw=Math.atan2(dx,-dy);pitch=Math.atan2(-.45,step*Math.hypot(dx,dy));
 }
 if(!keepHeading&&outdoors(id)&&new URLSearchParams(location.search).get('look')==='second-bedroom'){
  yaw=Math.atan2(787-p.pos[0],p.pos[1]-543);pitch=-.13;
 }
 const clearance=oneBedroom()||studyStop(id)?'':id.startsWith('king')?' · About 28 in beside the mattress':id.startsWith('murphy')?(regularDouble?' · Double bed':folded?' · Murphy bed up':' · About 44 in across the walkway'):'';$('place').textContent=(!oneBedroom()&&regularDouble?p.label.replace('Murphy bedroom','Small bedroom').replace('Murphy bed','double bed'):p.label)+clearance;history.replaceState(null,'','#'+id);$('rooms').value=id;$('instruction').textContent='Tap a floor circle to move · Drag to look around';
 $('spots').replaceChildren();rings.length=0;
 nearbyList.replaceChildren();
 nearby.open=false;
 let destinations=0;
 for(const next of floorDestinations(id)){
  const enter=outdoors(id)&&next==='murphy-side';
  const pt=enter?[787,543]:(whiteOak()&&next==='island'?viewpoint(next).pos:null)||(!studyStop(id)&&!studyStop(next)&&!oneBedroom()&&(doorwayTurns[id+':'+next]||turns[id+':'+next]))||viewpoint(next).pos;
  const el=document.createElement('button');
  el.className=enter?'garden-bedroom-link':'hotspot';
  const label=enter?(oneBedroom()?'Enter bedroom':'Enter second bedroom'):viewpoint(next).label;
  if(enter)el.textContent=label;
  const corner=Boolean(cornerPlan()[next]);
  const doorway=enter||next==='bath'||next==='king-door'||Boolean(doorwayTurns[id+':'+next]);
  const visitNext=()=>visit(next,!enter&&!corner&&next!=='bath'&&!(whiteOak()&&next==='island'));
  el.setAttribute('aria-label',label);el.onclick=visitNext;
  el.hidden=true;
  $('spots').append(el);
  const position=new THREE.Vector3((pt[0]-p.pos[0])*step,(enter?.98:.02)-eye,(pt[1]-p.pos[1])*step);
  rings.push({el,position,priority:doorway?0:corner?2:1,distance:position.lengthSq(),wide:enter});
  if(!corner){
      const link=document.createElement('button');
      link.type='button';
      link.textContent=label;
      link.onclick=()=>{nearby.open=false;visitNext()};
      nearbyList.append(link);
      destinations++;
  }
 }

 rings.sort((a,b)=>a.priority-b.priority||a.distance-b.distance);
 nearby.hidden=!destinations;
 roomLeaves?.prepare();
 }catch(e){if(seq===request){awaiting=false;requestDraw();$('instruction').textContent='View unavailable. Choose another room.'}}}
refreshRoomLabels();$('rooms').onchange=async e=>{const id=e.target.value;if($('settings').open&&$('settings').matches(':modal'))await closeSettings();return visit(id)};
function zoom(f){stopGlide();cam.fov=THREE.MathUtils.clamp(f,48,120);cam.updateProjectionMatrix();$('minus').disabled=cam.fov>=120;$('plus').disabled=cam.fov<=48;requestDraw()}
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
 const gain=cam.fov*Math.PI/180/(preview.clientHeight*cam.zoom),dx=(prev[0]-e.clientX)*gain,dy=(e.clientY-prev[1])*gain;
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
document.addEventListener('visibilitychange',()=>{if(!document.hidden)requestDraw()});
const preview=$('preview');
if (typeof createDoorControls==='function') {
 roomLeaves=createDoorControls({toggleBed:toggleMurphyBed,canvas,preview,camera:cam,requestDraw,projector,onPosesChanged:()=>positionProjector(active),legacyClosed:doorPosition==='closed',
  save:value=>saveOption('leaves',value,''),
  getView(){
   if (awaiting || !active || !showingFile) return null;
   const [x,y]=viewpoint(active).pos;
   const canFold=alternateViews.has(active)&&!oneBedroom()&&!studying()&&!regularDouble;
   const otherBed=canFold && optionAsset('pan-'+active+(folded?'':'-closed')+'.jpg');
   const bedPose=canFold && optionData.renderVersions?.[otherBed]?.startsWith('p4k/') ? (folded?'up':'down') : null;
   return {file:showingFile,stop:active,planPos:[x,y],bathroomFinish:bathroomFinish.value,bedPose,eye:new THREE.Vector3((x-510)*step,eye,(y-400)*step),
    directBathFinish:roomFinishSphere.visible,creamLaundry:creamLaundryVisible(showingFile),kitchen:kitchenFinish.value,photo:sphere.material.map,cream:creamMarble(),one:oneBedroom()};
  },
  getAlternate(file) {
   const study=file.startsWith('study-renders/');
   const suffix=study?'-doors-closed.webp':'-room-doors-closed.jpg', ext=study?'.webp':'.jpg';
   const other=file.endsWith(suffix)?file.slice(0,-suffix.length)+ext:file.slice(0,-ext.length)+suffix;
   if (!study && !optionData.renderVersions?.[other]?.startsWith('p4k/')) return null;
   return {file:other,texture:()=>textureFor(other)};
  }
 });
}
if (typeof installDimensions==='function') {
 measurements=installDimensions({canvas, camera:cam, preview, projector, requestDraw,
  current(){
   if(awaiting || !active || !showingFile)return null;
   const [x,y]=viewpoint(active).pos;
   return {file:showingFile, doorStates:roomLeaves?.poses, eye:new THREE.Vector3((x-510)*step,eye,(y-400)*step)};
  },
  saveEnabled:on=>saveOption('dimensions',on?'on':'off','off'),
  screenDistance:ray=>projector.pickDistance(ray)
 });
}
function resize(){
 const width=preview.clientWidth,height=preview.clientHeight;
 if(!width||!height)return;
 cam.aspect=width/height;
 // Preserve the horizontal view of the room as the sidebar takes up space.
 cam.zoom=width/innerWidth;
 cam.updateProjectionMatrix();
 renderer.setSize(width,height,false);
 requestDraw();
}
new ResizeObserver(resize).observe(preview);
window.addEventListener('resize',resize);
resize();
const tmp=new THREE.Vector3();
function layoutFloorCircles(){
 const shown=[];
 const width=preview.clientWidth,height=preview.clientHeight;
 for(const ring of rings){
  const {el,position,wide}=ring;
  tmp.copy(position).project(cam);
  const x=(tmp.x+1)*width/2,y=(1-tmp.y)*height/2;
  const padding=wide?96:27;
  const allowed=!awaiting&&tmp.z>=-1&&tmp.z<=1&&x>=padding&&x<=width-padding&&y>=55&&y<=height-62&&shown.length<(width<640?4:5);
  const overlaps=allowed&&shown.some(other=>{
      const dx=x-other.x,dy=y-other.y;
      const spacing=wide||other.wide?115:65;
      return (dx/spacing)**2+(dy/54)**2<1;
  });
  el.hidden=!allowed||overlaps;
  if(el.hidden)continue;
  shown.push({x,y,wide});
  el.style.left=x+'px';
  el.style.top=y+'px';
 }
}
function draw(){framePending=false;if(document.hidden)return;advanceGlide(performance.now());cam.lookAt(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));cam.updateMatrixWorld();
 layoutFloorCircles();
 const basePhoto=sphere.material.map;
 if(roomLeaves?.photo)sphere.material.map=roomLeaves.photo;
 renderer.render(scene,cam);sphere.material.map=basePhoto;
 roomLeaves?.render(renderer);measurements?.render(renderer);measurements?.refresh()}
function visitFromHash(){
 let id=location.hash.slice(1);
 if(studying()&&optionData.corners?.two?.[id]?.room==='murphy')id='murphy';
 visit(Object.hasOwn(points,id)||cornerPlan()[id]?id:(whiteOak()||oliveBrass())?'island':'living');
}
addEventListener('hashchange',visitFromHash);
visitFromHash();requestDraw();


hallFinishes.control.addEventListener('change',()=>{
 const url=new URL(location.href);url.searchParams.set('hall-finish',hallFinishes.control.value);history.replaceState(null,'',url);
 if(oliveBrass()&&(requestedView||active))visit(requestedView||active,true);
});
