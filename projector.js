// Dimensions in metres. Both viewers place the cassette just ahead of the
// wardrobe face. The drop ends below seated eye height and clears the floor.
function bedroomProjector(isPanorama) {
    const unit=3.3528/160, ceiling=2.65, root=new THREE.Group(), screen=new THREE.Group();
    root.add(screen);
    const shell=new THREE.MeshStandardMaterial({color:0xe3dfd2,roughness:.49,metalness:.16});
    const caps=new THREE.MeshStandardMaterial({color:0xb7b4aa,roughness:.57});
    const charcoal=new THREE.MeshStandardMaterial({color:0x292a27,roughness:.88});
    const canvas=document.createElement('canvas');
    canvas.width=64;canvas.height=256;
    const ctx=canvas.getContext('2d'), shade=ctx.createLinearGradient(0,0,0,256);
    shade.addColorStop(0,'#d4d1c9');shade.addColorStop(.14,'#edeae1');shade.addColorStop(1,'#e3dfd6');
    ctx.fillStyle=shade;ctx.fillRect(0,0,64,256);
    const weave=new THREE.CanvasTexture(canvas);weave.colorSpace=THREE.SRGBColorSpace;
    const cloth=new THREE.MeshStandardMaterial({map:weave,roughness:.96,metalness:0});
    function box(parent,width,height,depth,x,y,z,mat) {
        const part=new THREE.Mesh(new THREE.BoxGeometry(width,height,depth),mat);
        part.position.set(x,y,z);part.castShadow=part.receiveShadow=true;part.renderOrder=2;
        parent.add(part);return part;
    }
    for(const x of [-.74,.74])box(screen,.069,.028,.076,x,-.014,0,caps);
    box(screen,1.83,.083,.087,0,-.067,0,shell);
    for(const x of [-.922,.922])box(screen,.016,.085,.09,x,-.067,0,caps);
    box(screen,1.777,.013,.017,0,-.11,0,charcoal);
    const sheet=new THREE.Group();screen.add(sheet);sheet.position.y=-.111;
    box(sheet,1.76,1.22,.002,0,-.61,0,charcoal);
    box(sheet,1.714,1.714*9/16,.001,0,-.709,-.0017,cloth);
    const bar=box(screen,1.779,.023,.022,0,-.123,0,caps);
    const blockers=[];
    const joinery=[];
    function mask(l,r,frontOffset,height,mid,depth){
        const mesh=new THREE.Mesh(new THREE.BoxGeometry((r-l)*unit,height,frontOffset*unit),depth);
        mesh.renderOrder=1;root.add(mesh);
        joinery.push({mesh,x:(l+r)/2,mid,frontOffset});
    }
    if(isPanorama){
        const depth=new THREE.MeshBasicMaterial({colorWrite:false,side:THREE.DoubleSide});
        mask(635.98,713,.58/unit,2.65,1.325,depth);
        mask(713,766,.397/unit,.082,.699,depth);
        for(const [xyz,tris,feature,door,variant] of window.projectorOcclusion){
            const geo=new THREE.BufferGeometry();
            geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));geo.setIndex(tris);
            const mesh=new THREE.Mesh(geo,depth);mesh.renderOrder=1;root.add(mesh);
            blockers.push({mesh,feature,door,variant});
        }
        const ambient=new THREE.HemisphereLight(0xfff3dd,0x968a78,1.72);
        const key=new THREE.DirectionalLight(0xfff0d5,1.24);key.position.set(4,4,-2);
        root.add(ambient,key,key.target);
    }
    function update(single,down,closed,bed='murphy'){
        screen.position.set((737-510)*unit,ceiling,((single?591:461)-400)*unit);
        for(const {mesh,x,mid,frontOffset} of joinery){
            const extra=single&&mid===1.325?10.98:0;
            mesh.scale.x=extra?1+extra/(713-635.98):1;
            mesh.position.set((x-extra/2-510)*unit,mid,((single?623:496)-frontOffset/2-400)*unit);
        }
        sheet.visible=down;bar.position.y=down?-1.338:-.123;
        for(const {mesh,door,feature,variant} of blockers){
            mesh.visible=(!variant||variant===bed&&!single)&&
                (feature!=='one-bedroom'||single)&&(feature!=='two-bedroom'||!single);
            if(!door)continue;
            const [x,z,rotation,closet,slide]=door,shut=closed||single&&closet;
            const a=shut&&!slide?rotation:0,c=Math.cos(a),s=Math.sin(a);
            mesh.rotation.y=a;
            mesh.position.set(slide?(shut?slide:0):x-(c*x+s*z),0,slide?0:z-(-s*x+c*z));
        }
    }
    return {root,update,setEye(x,y,z=1.6){root.position.set(-(x-510)*unit,-z,-(y-400)*unit)}};
}
