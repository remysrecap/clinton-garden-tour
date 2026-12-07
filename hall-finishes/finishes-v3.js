const hallFinishes = (() => {
  const control = document.getElementById('hallFinish');
  const selected = new URLSearchParams(location.search).get('hall-finish');
  if ([...control.options].some(option => option.value === selected)) control.value = selected;
  let catalogRequest, lastArt, lastKey;
  function surface(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas.getContext('2d', {willReadFrequently: true});
  }
  async function image(src) {
    const img = new Image();
    img.src = src;
    await img.decode();
    return img;
  }
  async function artwork(key) {
    if (key === lastKey) return lastArt;
    let source = await image('hall-finishes/art/' + key + '.webp');
    const levels = [];
    while (true) {
      const w = levels.length ? Math.ceil(source.width / 2) : source.width;
      const h = levels.length ? Math.ceil(source.height / 2) : source.height;
      const ctx = surface(w, h);
      ctx.drawImage(source, 0, 0, w, h);
      levels.push(ctx.getImageData(0, 0, w, h));
      if (w < 3 || h < 3) break;
      source = ctx.canvas;
    }
    lastKey = key;
    lastArt = levels;
    return levels;
  }
  const clamp = x => Math.max(0, Math.min(1, x));
  // The vendor supplies panel images. Reflect adjoining panels so cut motifs meet.
  const panel = v => 1-Math.abs(((v%2)+2)%2-1);
  const around = [[1,0],[-1,0],[0,1],[0,-1],[.707,.707],[-.707,.707],[.707,-.707],[-.707,-.707]];
  function paintBlock(ctx, matte, rect, eye, paper, levels, width, height) {
    const [left, top, right, bottom] = rect;
    const pad = 12;
    const x0 = Math.max(0,left-pad), y0 = Math.max(0,top-pad);
    const w = Math.min(width,right+pad)-x0, h = Math.min(height,bottom+pad)-y0;
    const source = ctx.getImageData(x0,y0,w,h);
    const out = ctx.createImageData(right-left,bottom-top);
    const rgb = source.data, dst = out.data;
    const mw = matte.width, mh = matte.height, mask = matte.data;
    const index = (x,y) => 4*(Math.max(0,Math.min(mh-1,y))*mw+((x%mw)+mw)%mw);
    const amount = k => Math.min(255,mask[k]+mask[k+1]);
    const columns = [];
    for(let x=left;x<right;x++) {
      const yaw=((x+.5)/width-.5)*2*Math.PI, dx=Math.sin(yaw),dy=Math.cos(yaw);
      const tx=(2.425-eye[0])/dx, ty=(-.042-eye[1])/dy;
      columns.push([[tx,(eye[1]+tx*dy+.042)/paper.width], [ty,(2.425-eye[0]-ty*dx)/paper.width]]);
    }
    for(let y=top;y<bottom;y++) {
      const pitch=(.5-(y+.5)/height)*Math.PI, slope=Math.tan(pitch);
      const my=(y+.5)*mh/height-.5, iy=Math.floor(my), fy=my-iy;
      for(let x=left;x<right;x++) {
        const i=4*((y-y0)*w+x-x0), j=4*((y-top)*(right-left)+x-left);
        dst[j]=rgb[i];dst[j+1]=rgb[i+1];dst[j+2]=rgb[i+2];dst[j+3]=255;
        const mx=(x+.5)*mw/width-.5, ix=Math.floor(mx), fx=mx-ix;
        const k=index(ix,iy), l=index(ix+1,iy), m=index(ix,iy+1), n=index(ix+1,iy+1);
        const mix=c=>(1-fy)*((1-fx)*mask[k+c]+fx*mask[l+c])+fy*((1-fx)*mask[m+c]+fx*mask[n+c]);
        const red=mix(0), green=mix(1);
        let alpha=clamp((red+green)/255), inside=i, plane=red>=green?0:1;
        // Consult pixels either side of the rendered material boundary. Solve
        // the original mixed pixel for wall coverage before replacing its color.
        const near=[index(ix-1,iy),index(ix+2,iy),index(ix,iy-1),index(ix,iy+2)];
        if (alpha===0 && near.every(k=>amount(k)===0)) continue;
        if (alpha<.999 || near.some(k=>amount(k)<248)) {
          let fg=-1,bg=-1,fgWeight=-Infinity,bgWeight=-Infinity,fgMask=k;
          const gradX=amount(index(ix+1,iy))-amount(index(ix-1,iy));
          const gradY=amount(index(ix,iy+1))-amount(index(ix,iy-1));
          for (const d of around) {
            const ox=Math.round(d[0]*8), oy=Math.round(d[1]*8);
            const sx=x+ox,sy=y+oy;
            if(sx<x0||sx>=x0+w||sy<y0||sy>=y0+h) continue;
            const mk=index(Math.floor((sx+.5)*mw/width),Math.floor((sy+.5)*mh/height));
            const a=amount(mk), si=4*((sy-y0)*w+sx-x0);
            const alignment=d[0]*gradX+d[1]*gradY;
            if(a>249 && alignment>fgWeight){fgWeight=alignment;fg=si;fgMask=mk;}
            if(a<6 && -alignment>bgWeight){bgWeight=-alignment;bg=si;}
          }
          if(fg>=0 && bg>=0) {
            if(red+green===0)plane=mask[fgMask]>=mask[fgMask+1]?0:1;
            const r=rgb[fg]-rgb[bg],g=rgb[fg+1]-rgb[bg+1],b=rgb[fg+2]-rgb[bg+2];
            const norm=r*r+g*g+b*b;
            if(norm>160) {
              alpha=clamp(((rgb[i]-rgb[bg])*r+(rgb[i+1]-rgb[bg+1])*g+(rgb[i+2]-rgb[bg+2])*b)/norm);
              if(alpha<.995) inside=fg;
            }
          }
          if(alpha<=.002) continue;
        }
        const [t,u]=columns[x-left][plane], v=1-(eye[2]+slope*t)/paper.height;
        if(!Number.isFinite(u+v)) continue;
        const next=columns[Math.min(columns.length-1,x-left+1)][plane];
        const footprint=Math.max(1,Math.abs(next[1]-u)*levels[0].width,
          Math.abs((next[0]-t)*slope/paper.height)*levels[0].height,
          Math.abs(t)*(1+slope*slope)*Math.PI/height*levels[0].height/paper.height);
        const tex=levels[Math.min(levels.length-1,Math.max(0,Math.round(Math.log2(footprint))))];
        const tx=panel(u)*(tex.width-1), ty=panel(v)*(tex.height-1);
        const a=Math.floor(tx), b=Math.floor(ty), c=(a+1)%tex.width, d=(b+1)%tex.height;
        const txf=tx-a,tyf=ty-b, A=4*(b*tex.width+a),B=4*(b*tex.width+c),C=4*(d*tex.width+a),D=4*(d*tex.width+c);
        const light=Math.min(1.28,(rgb[inside]*.25+rgb[inside+1]*.60+rgb[inside+2]*.15)/94);
        for(let ch=0;ch<3;ch++){
          const val=(1-tyf)*((1-txf)*tex.data[A+ch]+txf*tex.data[B+ch])+tyf*((1-txf)*tex.data[C+ch]+txf*tex.data[D+ch]);
          // A light paper has little remaining highlight headroom.
          const lit=light<=1 ? val*light : val+(255-val)*(1-Math.exp(-(light-1)*val/Math.max(1,255-val)));
          dst[j+ch]=rgb[i+ch]+alpha*(lit-rgb[inside+ch]);
        }
      }
    }
    return [out,left,top];
  }
  async function apply(id, texture, finish) {
    if(finish==='paint')return;
    catalogRequest??=fetch('hall-finishes/catalog-v3.json').then(r=>{
      if(!r.ok)throw Error('Hall finishes unavailable');
      return r.json();
    }).catch(e=>{catalogRequest=undefined;throw e;});
    const catalog=await catalogRequest, view=catalog.views[id.split('/').pop()],paper=catalog.papers[finish];
    if(!view||!paper)return;
    const base=texture.image, width=base.width,height=base.height;
    const ctx=surface(width,height), masks=surface(2048,1024);
    ctx.drawImage(base,0,0);
    const blocks=new Set();
    const [levels]=await Promise.all([artwork(finish),Promise.all(view.regions.map(async ([x,y,hash])=>{
      const sprite=await image(catalog.masks[hash]);
      masks.drawImage(sprite,x,y);
      for(let j=Math.max(0,Math.floor((y-2)*height/1024/256));j<Math.ceil(Math.min(1024,y+sprite.height+2)*height/1024/256);j++)
        for(let i=Math.max(0,Math.floor((x-2)*width/2048/256));i<Math.ceil(Math.min(2048,x+sprite.width+2)*width/2048/256);i++)
          blocks.add(j*Math.ceil(width/256)+i);
    }))]);
    const matte=masks.getImageData(0,0,2048,1024);
    // Read every boundary from the original panorama, including across blocks.
    const rows=Math.ceil(width/256), pending=[];
    let start=performance.now();
    for(const key of blocks) {
      const x=(key%rows)*256,y=Math.floor(key/rows)*256;
      pending.push(paintBlock(ctx,matte,[x,y,Math.min(x+256,width),Math.min(y+256,height)],view.eye,paper,levels,width,height));
      if(performance.now()-start>30){await new Promise(resolve=>setTimeout(resolve,0));start=performance.now();}
    }
    for(const [pixels,x,y] of pending)ctx.putImageData(pixels,x,y);
    texture.image=ctx.canvas;
    texture.needsUpdate=true;
  }
  return {control,apply};
})();
