/* Edge-aware matte refinement, independent of the neural runtime.
   The model supplies location; original RGB supplies the contour.
   No blur or sharpening is applied to the garment pixels. */
(function(root){
'use strict';
function distances(seed,w,h){
  const n=w*h,d=new Uint16Array(n),far=65530;
  for(let i=0;i<n;i++)d[i]=seed[i]?0:far;
  for(let y=0;y<h;y++)for(let x=0,i=y*w;x<w;x++,i++){
    let v=d[i];if(x)v=Math.min(v,d[i-1]+3);if(y){v=Math.min(v,d[i-w]+3);if(x)v=Math.min(v,d[i-w-1]+4);if(x<w-1)v=Math.min(v,d[i-w+1]+4)}d[i]=v;
  }
  for(let y=h-1;y>=0;y--)for(let x=w-1,i=y*w+x;x>=0;x--,i--){
    let v=d[i];if(x<w-1)v=Math.min(v,d[i+1]+3);if(y<h-1){v=Math.min(v,d[i+w]+3);if(x)v=Math.min(v,d[i+w-1]+4);if(x<w-1)v=Math.min(v,d[i+w+1]+4)}d[i]=v;
  }
  return d;
}
// Walk a distance transform toward the interior and sample a robust RGB prototype.
// Search only the local boundary neighborhood; never sample remote parts of a garment.
function sample(data,d,w,h,x,y,steps,inside,solid){
  let px=x,py=y,i=y*w+x;
  for(let k=0;k<steps;k++){
    if((!!solid[i]===inside)&&d[i]>=steps*3)break;
    let bi=i,bv=d[i],bx=px,by=py;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      let xx=px+dx,yy=py+dy;if(xx<0||xx>=w||yy<0||yy>=h||(!dx&&!dy))continue;
      let j=yy*w+xx,v=d[j];
      if(v>bv){bv=v;bi=j;bx=xx;by=yy}
    }
    if(bi===i)break;i=bi;px=bx;py=by;
  }
  if(!!solid[i]!==inside)return null;
  let p=i*4;return [data[p],data[p+1],data[p+2]];
}
// Nearest opposite region: walk downhill, then continue uphill inside that region.
function prototype(data,toInside,toOutside,w,h,x,y,r,inside,solid){
  let px=x,py=y,i=y*w+x;
  const target=inside?toInside:toOutside,depth=inside?toOutside:toInside;
  for(let k=0;k<r*2+2&&!!solid[i]!==inside;k++){
    let best=i,v=target[i],bx=px,by=py;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      let xx=px+dx,yy=py+dy;if(xx<0||xx>=w||yy<0||yy>=h)continue;
      let j=yy*w+xx;if(target[j]<v){best=j;v=target[j];bx=xx;by=yy}
    }
    if(best===i)break;i=best;px=bx;py=by;
  }
  return sample(data,depth,w,h,px,py,Math.max(2,Math.ceil(r*.65)),inside,solid);
}
function refine(data,alpha,w,h,opts={}){
  const n=w*h;if(data.length!==n*4||alpha.length!==n)throw Error('invalid matte input');
  const r=Math.min(24,Math.max(2,Math.round(opts.radius||Math.max(w,h)/100)));
  const cut=opts.threshold||128,solid=Uint8Array.from(alpha,a=>+(a>=cut));
  const outside=Uint8Array.from(solid,a=>1-a);
  const inDist=distances(solid,w,h),outDist=distances(outside,w,h),out=new Uint8Array(n);
  const sens=opts.sensitivity||9;
  for(let i=0;i<n;i++){
    const a=alpha[i],fg=solid[i],d=fg?outDist[i]:inDist[i];
    if(d>r*3){out[i]=fg?255:0;continue}
    // Do not punch holes through high-confidence garment markings, buttons,
    // logos or the preserved mannequin head. At export only the narrow
    // inside antialias band is eligible for contraction.
    if(fg&&((!opts.binaryPrior&&a>=245)||(opts.binaryPrior&&d>=6))){out[i]=255;continue}
    // Classify from local RGB contrast when the boundary is observable.
    const x=i%w,y=(i/w)|0;
    const f=prototype(data,inDist,outDist,w,h,x,y,r,true,solid);
    const b=prototype(data,inDist,outDist,w,h,x,y,r,false,solid);
    let value=opts.binaryPrior?Math.max(0,Math.min(255,Math.round((a-95)/65*255))):(fg?255:0);
    if(f&&b){
      const v0=f[0]-b[0],v1=f[1]-b[1],v2=f[2]-b[2],sep=v0*v0+v1*v1+v2*v2;
      if(sep>3*Math.max(15,sens*1.7)**2){
        const p=i*4,q0=data[p]-b[0],q1=data[p+1]-b[1],q2=data[p+2]-b[2];
        const t=(q0*v0+q1*v1+q2*v2)/sep;
        // Local background resemblance vetoes model spill; original foreground
        // color can recover a missed edge only within the limited search band.
        const db=q0*q0+q1*q1+q2*q2,df=(data[p]-f[0])**2+(data[p+1]-f[1])**2+(data[p+2]-f[2])**2;
        if(db<3*Math.max(8,sens)**2&&df>db*2.8)value=0;
        else if(df<3*Math.max(8,sens)**2&&db>df*2.8)value=255;
        else {
          const confidence=Math.min(.93,Math.max(.30,(Math.sqrt(sep/3)-15)/60));
          const prior=opts.binaryPrior?(fg?.78:.22):a/255;
          const m=confidence*Math.max(0,Math.min(1,t))+(1-confidence)*prior;
          // Narrow alpha transition: not a broad feather. Intermediate coverage
          // is reserved for genuine mixed-color source pixels.
          value=Math.max(0,Math.min(255,Math.round((m-.43)/.14*255)));
        }
      }
    }
    if(!fg&&opts.maxExpand!==undefined&&inDist[i]>opts.maxExpand*3)value=0;
    out[i]=value;
  }
  // An embroidered/printed light mark touching the edge may resemble the
  // backdrop. Bridge only tiny notches bounded on opposite sides by retained
  // garment pixels, and only within the model's existing foreground.
  const restored=out.slice(),reach=opts.binaryPrior?Math.min(12,Math.max(4,r)):Math.min(7,Math.max(3,Math.ceil(r*.5)));
  for(let y=1;y<h-1;y++)for(let x=1,i=y*w+x;x<w-1;x++,i++){
    if(out[i]>=128||alpha[i]<(opts.binaryPrior?160:165))continue;
    let up=false,down=false,left=false,right=false;
    for(let k=1;k<=reach;k++){
      if(y>=k&&out[i-k*w]>=230)up=true;
      if(y+k<h&&out[i+k*w]>=230)down=true;
      if(x>=k&&out[i-k]>=230)left=true;
      if(x+k<w&&out[i+k]>=230)right=true;
    }
    if(up&&down||left&&right)restored[i]=255;
  }
  return restored;
}
const api={refine};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.CBOXEDGE=api;
})(globalThis);
