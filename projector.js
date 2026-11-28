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
    if(isPanorama){
        const depth=new THREE.MeshBasicMaterial({colorWrite:false,side:THREE.DoubleSide});
        for(const single of [false,true]){
            const left=single?625:635.98, wall=single?623:496;
            function mask(l,r,near,far,bottom,top){
                const mesh=new THREE.Mesh(new THREE.BoxGeometry((r-l)*unit,top-bottom,far-near),depth);
                mesh.position.set(((l+r)/2-510)*unit,(bottom+top)/2,(wall-400)*unit-(far+near)/2);
                mesh.renderOrder=1;root.add(mesh);joinery.push({mesh,single});
            }
            mask(left,713,0,.58,0,2.65);
            for(const top of [1.165,1.601,2.037]){
                mask(766,single?795:797,0,.182,top-.022,top);
                if(single)mask(795,797,0,(wall-617.08)*unit,top-.022,top);
            }
            mask(766,797,0,.182,.125,.740);
            mask(766.3,794.8,3.1*unit,.182-1.2*unit,0,.125);
            mask(713,766,0,.397,.658,.740);
        }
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
    function update(single,down,closed,bed='murphy',poses){
        screen.position.set((737-510)*unit,ceiling,((single?591:461)-400)*unit);
        for(const item of joinery)item.mesh.visible=item.single===single;
        sheet.visible=down;bar.position.y=down?-1.338:-.123;
        for(const {mesh,door,feature,variant} of blockers){
            mesh.visible=(!variant||variant===bed&&!single)&&
                (feature!=='one-bedroom'||single)&&(feature!=='two-bedroom'||!single);
            if(!door)continue;
            const [x,z,rotation,closet,slide]=door;
            let shut=closed||single&&closet;
            if (poses && !slide) {
                const px=x/unit+510,py=z/unit+400;
                const id=px>795 ? (py<500?'king':'small')+'-'+(py<450 || (py>500 && py<540)?'left':'right') :
                    px>630?'king':'bedroom';
                if (poses[id]) shut=poses[id]==='closed';
            }
            const a=shut&&!slide?rotation:0,c=Math.cos(a),s=Math.sin(a);
            mesh.rotation.y=a;
            mesh.position.set(slide?(shut?slide:0):x-(c*x+s*z),0,slide?0:z-(-s*x+c*z));
        }
    }
    function pickDistance(raycaster){
        if(!root.visible)return Infinity;
        let distance=Infinity;
        screen.traverseVisible(part=>{
            if(!part.isMesh)return;
            const hits=raycaster.intersectObject(part,false);
            if(hits.length)distance=Math.min(distance,hits[0].distance);
        });
        return distance;
    }
    return {root,screen,update,pickDistance,setEye(x,y,z=1.6){root.position.set(-(x-510)*unit,-z,-(y-400)*unit)}};
}
