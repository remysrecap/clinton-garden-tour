const hallFinishes = (() => {
  const control = document.getElementById('hallFinish');
  const selection = new URLSearchParams(location.search).get('hall-finish');
  if ([...control.options].some(option => option.value === selection)) control.value = selection;
  let data;
  const tiles = new Map();
  function canvas(w,h) {
    const element = document.createElement('canvas');
    element.width = w; element.height = h;
    return element;
  }
  async function decode(url) {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  }
  function pixels(image) {
    const ctx = canvas(image.width,image.height).getContext('2d',{willReadFrequently:true});
    ctx.drawImage(image,0,0);
    return ctx.getImageData(0,0,image.width,image.height);
  }
  function tile(paper) {
    if (!tiles.has(paper)) tiles.set(paper,decode(paper.image).then(pixels).catch(error => { tiles.delete(paper); throw error; }));
    return tiles.get(paper);
  }
  function wrap(coordinate,size) {
    return Math.min(size-1,Math.floor((coordinate-Math.floor(coordinate))*size));
  }
  function applyRegion(ctx,base,mask,row,eye,texture,paper) {
    const w=mask.width,h=mask.height,output=canvas(w,h);
    const local=output.getContext('2d',{willReadFrequently:true});
    const [x,y]=row;
    local.drawImage(base,x*3,y*3,w*3,h*3,0,0,w,h);
    const dest=local.getImageData(0,0,w,h), rgba=dest.data;
    const coordinates=Array.from({length:w},(_,i)=>{
      const yaw=((x+i+.5)/2048-.5)*2*Math.PI;
      const dx=Math.sin(yaw),dy=Math.cos(yaw);
      const tX=(2.425-eye[0])/dx,tY=(-.042-eye[1])/dy;
      return [
        tX,wrap((eye[1]+tX*dy+.042)/paper.width,texture.width),
        tY,wrap((2.425-eye[0]-tY*dx)/paper.width,texture.width)
      ];
    });
    for(let j=0;j<h;j++) {
      const slope=Math.tan((.5-(y+j+.5)/1024)*Math.PI);
      for(let i=0;i<w;i++) {
        const k=(j*w+i)*4;
        const red=mask.data[k],green=mask.data[k+1],coverage=Math.max(red,green);
        if(!coverage){rgba[k+3]=0;continue;}
        const col=coordinates[i],plane=red>green?0:2;
        const texY=wrap(-(eye[2]+slope*col[plane])/paper.height,texture.height);
        const sample=(texY*texture.width+col[plane+1])*4;
        const light=Math.min(1.25,(rgba[k]*.25+rgba[k+1]*.6+rgba[k+2]*.15)/94);
        for(let ch=0;ch<3;ch++)rgba[k+ch]=texture.data[sample+ch]*light;
        rgba[k+3]=coverage;
      }
    }
    local.putImageData(dest,0,0);
    ctx.drawImage(output,x*3,y*3,w*3,h*3);
  }
  async function apply(id,texture,finish) {
    if(finish==='paint')return;
    data??=fetch('hall-finishes/catalog-v2.json').then(response=>{
      if(!response.ok)throw Error('Hall finishes unavailable');
      return response.json();
    }).catch(error=>{data=undefined;throw error;});
    const catalog=await data;
    const view=catalog.views[id.split('/').pop()],paper=catalog.papers[finish];
    if(!view||!paper)return;
    const base=texture.image,composed=canvas(base.width,base.height),ctx=composed.getContext('2d');
    ctx.drawImage(base,0,0);
    const swatch=await tile(paper);
    await Promise.all(view.regions.map(async row=>{
      const mask=pixels(await decode(catalog.masks[row[2]]));
      applyRegion(ctx,base,mask,row,view.eye,swatch,paper);
    }));
    texture.image=composed;texture.needsUpdate=true;
  }
  return {control,apply};
})();
