const assert=require('node:assert/strict'), {refine}=require('../edge.js');
// Deliberately inaccurate fuzzy masks: 8px extra background strip, hairline gaps,
// a dark sleeve with neutral grey shadow, and a white garment on grey.
function test(name,fg,bg,shadow,offset,contrast=true){
 const w=600,h=800,n=w*h,rgba=new Uint8ClampedArray(n*4),a=new Uint8Array(n),truth=new Uint8Array(n);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   let i=y*w+x,p=i*4, l=170+Math.floor(8*Math.sin(y/35)),r=440+Math.floor(8*Math.sin(y/35)),t=100,b=700;
   let inside=x>=l&&x<r&&y>=t&&y<b;
   // open gap between garment/body and sleeve, with shadow beyond the right edge.
   if(x>290&&x<325&&y>460)inside=false;
   truth[i]=inside?255:0;
   let col=inside?fg:(x>=r&&x<r+9&&y>=t&&y<b?shadow:bg);
   rgba.set([...col,255],p);
   let dist=Math.min(x-l,r-x,y-t,b-y);
   if(x>290&&x<325&&y>460)dist=-Math.min(x-290,325-x);
   a[i]=Math.round(Math.max(0,Math.min(255,128+(dist+offset)*15)));
 }
 const start=Date.now(),o=refine(rgba,a,w,h,{radius:15});
 let wrong=0,old=0,soft=0,leak=0,loss=0;
 // ignore intentional single-pixel anti-alias along synthetic contour.
 for(let i=0;i<n;i++){old+=((a[i]>=128)!==!!truth[i]);wrong+=((o[i]>=128)!==!!truth[i]);soft+=o[i]>0&&o[i]<255;leak+=!truth[i]&&o[i]>=128;loss+=!!truth[i]&&o[i]<128}
 console.log(name,{old,wrong,soft,leak,loss,ms:Date.now()-start});
 assert(wrong<old*.25,name+' should remove at least 75% of inaccurate matte');assert(soft<1500,name+' must avoid wide feather');
}
test('dark jacket with background spill',[23,32,35],[245,245,244],[207,210,205],8);
test('white garment on gray backdrop',[239,239,236],[169,170,172],[150,150,151],5);
// A white marking touching a dark sleeve's silhouette must not be eaten.
{
 const w=100,h=100,n=w*h,rgb=new Uint8ClampedArray(n*4),a=new Uint8Array(n);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let i=y*w+x;const inside=x>=20&&x<80&&y>=10&&y<90,logo=inside&&x>=74&&y>=46&&y<=50;rgb.set(inside?(logo?[229,231,230,255]:[30,40,42,255]):[222,228,229,255],i*4);a[i]=inside?250:0;if(logo)a[i]=215}
 const m=refine(rgb,a,w,h,{radius:9});assert(m[48*w+78]>=230,'bright edge marking retained');assert(m[48*w+83]===0,'no background outside sleeve');
}
