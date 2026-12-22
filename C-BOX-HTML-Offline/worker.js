/* Executed inside an isolated browser Web Worker, with ORT bundled before this code. */
let session=null;
let activeId=null;
self.addEventListener('unhandledrejection',e=>{
  if(activeId!==null){self.postMessage({id:activeId,error:String(e.reason?.stack||e.reason)});e.preventDefault()}
});
self.onmessage=async ({data})=>{
  const {id,type}=data; activeId=id;
  try {
    if(type==='init') {
      const glueURL=URL.createObjectURL(new Blob([data.glue],{type:'text/javascript'}));
      const wasmURL=URL.createObjectURL(new Blob([data.wasm],{type:'application/wasm'}));
      ort.env.wasm.numThreads=1;
      ort.env.wasm.proxy=false;
      // Both URLs refer to in-memory local bytes. Supplying the wasm URL sets Emscripten locateFile,
      // avoiding relative URL resolution against an opaque blob: module origin.
      ort.env.wasm.wasmPaths={mjs:glueURL,wasm:wasmURL};
      try {
        session=await ort.InferenceSession.create(data.model,{executionProviders:['wasm'],graphOptimizationLevel:'all'});
      } finally {
        URL.revokeObjectURL(glueURL);
        URL.revokeObjectURL(wasmURL);
      }
      self.postMessage({id,result:{model:'birefnet-general-lite',input:session.inputNames[0]}});
    } else if(type==='infer') {
      if(!session)throw Error('AI 模型尚未初始化');
      const size=1024,n=size*size, arr=new Float32Array(n*3);
      const p=data.pixels;
      let maximum=1;
      for(let i=0;i<n;i++)maximum=Math.max(maximum,p[4*i],p[4*i+1],p[4*i+2]);
      const mean=[.485,.456,.406],std=[.229,.224,.225];
      for(let k=0;k<3;k++)for(let i=0;i<n;i++)arr[k*n+i]=(p[i*4+k]/maximum-mean[k])/std[k];
      const t=new ort.Tensor('float32',arr,[1,3,size,size]);
      const outputs=await session.run({[session.inputNames[0]]:t});
      const pred=outputs[session.outputNames[0]];
      const w=pred.dims.at(-1),h=pred.dims.at(-2),len=w*h;
      if(!len||pred.data.length<len)throw Error('AI 模型输出尺寸异常');
      const prob=new Float32Array(len),alpha=new Uint8Array(len);
      let low=Infinity,high=-Infinity;
      for(let i=0;i<len;i++) {
        const v=1/(1+Math.exp(-Math.max(-80,Math.min(80,pred.data[i]))));
        if(!Number.isFinite(v))throw Error('AI 模型输出无效');
        prob[i]=v;low=Math.min(low,v);high=Math.max(high,v);
      }
      const span=high-low;
      for(let i=0;i<len;i++)alpha[i]=Math.max(0,Math.min(255,Math.round((span>1e-7?(prob[i]-low)/span:prob[i])*255)));
      for(const value of Object.values(outputs))value.dispose?.();
      t.dispose?.();
      self.postMessage({id,result:{w,h,alpha}},[alpha.buffer]);
    } else throw Error('未知 AI 请求');
  }catch(e){self.postMessage({id,error:String(e?.stack||e)})}finally{activeId=null}
};
