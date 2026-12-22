/* Local file-only model loader. No external HTTP requests. */
(() => {
  let initPromise, worker, sequence=0;
  const queue=new Map();
  function loadScript(path) {
    return new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=path; script.async=true;
      script.onload=()=>{script.remove();resolve()};
      script.onerror=()=>{script.remove();reject(Error('缺少本地组件 '+path+'，请完整解压文件夹。'))};
      document.head.appendChild(script);
    });
  }
  async function bytes(entry, status) {
    const output=new Uint8Array(entry.size); let offset=0;
    for (const name of entry.parts) {
      delete window.CBOX_PAYLOAD;
      await loadScript('assets/'+name);
      const decoded=atob(window.CBOX_PAYLOAD);
      delete window.CBOX_PAYLOAD;
      for(let i=0;i<decoded.length;i++) output[offset+i]=decoded.charCodeAt(i);
      offset+=decoded.length;
      if(status) status('正在读取本地 AI 模型 '+Math.round(offset*100/entry.size)+'%');
    }
    if(offset!==entry.size) throw Error('本地模型文件不完整');
    return output;
  }
  function fail(error) {
    for(const item of queue.values()) item.reject(error);
    queue.clear();
    if(worker)worker.terminate();
    worker=null;
  }
  function call(type,payload,transfer=[]) {
    if(!worker)return Promise.reject(Error('本地 AI 未启动'));
    return new Promise((resolve,reject)=>{
      const id=++sequence;
      const timeout=setTimeout(()=>{queue.delete(id);fail(Error('AI 处理超时'));reject(Error('AI 处理超时，请重新打开页面。'))},type==='init'?180000:600000);
      queue.set(id,{resolve:v=>{clearTimeout(timeout);resolve(v)},reject:e=>{clearTimeout(timeout);reject(e)}});
      try{worker.postMessage({id,type,...payload},transfer)}
      catch(e){clearTimeout(timeout);queue.delete(id);reject(e)}
    });
  }
  async function initialize(status=()=>{}) {
    if(!initPromise) initPromise=(async()=>{
      await loadScript('assets/manifest.js');
      await loadScript('assets/engine.js');
      const engineURL=URL.createObjectURL(new Blob([window.CBOX_WORKER_SOURCE],{type:'application/javascript'}));
      delete window.CBOX_WORKER_SOURCE;
      worker=new Worker(engineURL);
      // Keep the worker script's local blob URL alive until initialization is finished.
      worker.onmessage=({data})=>{
        const q=queue.get(data.id); if(!q)return;
        queue.delete(data.id);
        if(data.error)q.reject(Error(data.error));else q.resolve(data.result);
      };
      worker.onerror=e=>fail(Error(e.message||'浏览器 AI 运行线程异常退出'));
      worker.onmessageerror=()=>fail(Error('AI 运行线程通讯失败'));
      const manifest=window.CBOX_MANIFEST;
      const wasm=await bytes(manifest.wasm);
      const glue=await bytes(manifest.glue);
      const model=await bytes(manifest.model,status);
      status('正在初始化本地 AI 模型…');
      try{return await call('init',{wasm,glue,model},[wasm.buffer,glue.buffer,model.buffer])}
      finally{URL.revokeObjectURL(engineURL)}
    })().catch(e=>{fail(e);initPromise=null;throw e});
    return initPromise;
  }
  async function mask(source,w,h) {
    await initialize();
    const size=1024, input=document.createElement('canvas');
    input.width=input.height=size;
    const c=input.getContext('2d',{willReadFrequently:true});
    c.fillStyle='#fff';c.fillRect(0,0,size,size);c.imageSmoothingQuality='high';
    c.drawImage(source,0,0,size,size);
    const pixels=c.getImageData(0,0,size,size).data;
    const result=await call('infer',{pixels},[pixels.buffer]);
    const raw=document.createElement('canvas');raw.width=result.w;raw.height=result.h;
    const rc=raw.getContext('2d'), im=rc.createImageData(result.w,result.h);
    for(let i=0;i<result.alpha.length;i++) {
      const p=i*4;im.data[p]=im.data[p+1]=im.data[p+2]=255;
      im.data[p+3]=result.alpha[i];
    }
    rc.putImageData(im,0,0);
    const out=document.createElement('canvas');out.width=w;out.height=h;
    const ctx=out.getContext('2d',{willReadFrequently:true});
    ctx.imageSmoothingQuality='high';ctx.drawImage(raw,0,0,w,h);
    const data=ctx.getImageData(0,0,w,h).data, alpha=new Uint8Array(w*h);
    for(let i=0;i<alpha.length;i++)alpha[i]=data[i*4+3];
    return alpha;
  }
  window.CBOXAI={initialize,mask};
})();
