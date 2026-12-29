const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
let memory=new Map(),el=new Map(),events={},document={documentElement:{dataset:{}},querySelector(s){if(!el.has(s))el.set(s,{innerHTML:'',textContent:'',value:'',classList:{add(){},remove(){},toggle(){}},reportValidity:()=>true});return el.get(s)},querySelectorAll(){return []},addEventListener(k,f){(events[k]??=[]).push(f)},body:{append(){}}};
let ctx=vm.createContext({console,Date,URL,Blob,crypto:require('crypto').webcrypto,document,window:{scrollTo(){},addEventListener(){}},navigator:{onLine:false},location:{protocol:'http:'},localStorage:{getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)},setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,FormData:class {constructor(){return Object.entries(ctx.formValues||{})}},structuredClone,alert(){},confirm(){return true}});
let js=fs.readFileSync(require('path').join(__dirname,'index.html'),'utf8').split('<script>')[1].split('</script>')[0];vm.runInContext(js,ctx);const run=s=>vm.runInContext(s,ctx), check=(s,m)=>assert.ok(run(s),m||s), click=async(dataset)=>{for(let fn of events.click||[])await fn({target:{closest:()=>({dataset})}})};
(async()=>{
check('data.schemaVersion===3&&data.workouts.length===0&&data.posts.length===0');check("weekStart('2027-01-03')==='2026-12-28'");check("weekStart('2027-01-04')==='2027-01-04'");check("rows('plan','2027-01-01').rows[0].target===94");check("rows('plan','2028-01-01').rows[2].target===48");check("planMonth('2026-12-28')===null");check("planMonth('2027-12-28').creator.includes('2028')");check("Object.keys(renderers).every(p=>typeof renderers[p]()==='string'&&renderers[p]().length>100)");
run("selected=today();data.readingLogs.push({id:'r',date:selected,pages:20,minutes:30});data.thoughts.push({id:'t',date:selected,kind:'观点',title:'测试观点',body:'正文'},{id:'v',date:selected,kind:'重要事项',title:'测试重点'});data.daily[selected]={rest:true};");
check("sopState(selected).every(x=>x.done)");check("metrics(weekStart(selected),shift(weekStart(selected),7)).sop===1");
run("data.posts.push({id:'p',title:'测试视频',status:'待拍摄',body:'文案',plannedDate:selected});filter='待拍摄';viewMode='看板'");
check("media().includes('测试视频')");await click({action:'nextStage',id:'p'});check("byId('posts','p').status==='待剪辑'");
run("data.posts[0].status='已发布';data.posts[0].publishedDate=selected;data.posts[0].platformData=[{platform:'小红书',views:100,favorites:15,followers:2},{platform:'B站',views:50,date:selected}];");
check("rows('week').m.posts===1");check("mediaStats().includes('播放 100')");
run("data.workouts.push({id:'w',date:selected,type:'力量 A',duration:60,exercises:'深蹲,40,4,10,7'});");
check("fitnessProgress().includes('最佳 40 kg')");check("metrics(weekStart(selected),shift(weekStart(selected),7)).strength===1");check("parseRoutes('V2,3,是,脚法')[0].done===true");
run("openEdit('thoughts',null,{subkind:'观点'});");ctx.formValues={title:'测试草稿',body:'测试正文',date:run('selected'),kind:'观点'};run('editing.touched=true;storeDraft(); editing=null;openEdit("thoughts",null,{subkind:"观点"})');check("editing.record.body==='测试正文'");run('saveEditor()');check("data.thoughts.some(x=>x.title==='测试草稿')");check("!readStore(DRAFT,{})['thoughts:new:'+selected]");
run("let countBefore=data.thoughts.length;removeRecord('thoughts','t')");check("data.trash.length===1&&data.thoughts.length===countBefore-1");await click({action:'restore',id:run('data.trash[0].id')});check("data.trash.length===0&&byId('thoughts','t').title==='测试观点'");
run("let legacy=migration({...legacyDefaults,sopActiveDate:'2026-12-28',sop:legacyDefaults.sop.map(x=>({...x,done:true}))})");check("legacy.workouts.every(x=>x.example)&&legacy.posts.every(x=>x.example)");check("legacy.daily['2026-12-28'].legacyDone[3]===true");check("legacy.monthlyPlan.length===12");
check("mergePayload({posts:[{id:'a',title:'old'}]},{posts:[{id:'a',title:'edited'},{id:'b'}]},{posts:[{id:'a',title:'old'},{id:'c'}]}).payload.posts.length===3");check("mergePayload({posts:[{id:'a',title:'old'}]},{posts:[{id:'a',title:'local'}]},{posts:[{id:'a',title:'remote'}]}).conflicts.length===1");check("mergePayload({posts:[{id:'a',title:'old'}]},{posts:[]},{posts:[{id:'a',title:'old'}]}).payload.posts.length===0");check("mergePayload({posts:[{id:'a',title:'old'}]},{posts:[{id:'a',title:'local'}]},{posts:[{id:'a',title:'remote'}]},'remote').payload.posts[0].title==='remote'");
check("summaryText('周复盘',selected).includes('自媒体发布 1/2')");check("metrics(shift(today(),1),shift(today(),2)).posts===0");check("searchResults().length>0");check("snapshot('测试备份')");check("readStore(BACKUP,[]).length>0");
run("for(let k of Object.keys(names)){openEdit(k);if(!document.querySelector('#view').innerHTML.includes('editForm'))throw Error(k);editing=null}");// Simulated Supabase validates compare-and-swap, initial upload, independent changes and conflicts without credentials.
run(`navigator.onLine=true;data.settings.supabaseUrl='https://test.example';data.settings.supabaseKey='public-test';let cloud=null,casReject=false;
getClient=async()=>({auth:{getSession:async()=>({data:{session:{user:{id:'u1'}}}})},from:()=>{
const q={};
q.select=()=>({eq:()=>({maybeSingle:async()=>({data:cloud,error:null})})});
q.insert=async(v)=>{cloud={payload:clone(v.payload),updated_at:v.updated_at};return {error:null}};
q.update=v=>({eq:()=>({eq:(key,stamp)=>({select:async()=>{if(casReject||cloud.updated_at!==stamp)return {data:[],error:null};cloud={payload:clone(v.payload),updated_at:v.updated_at};return {data:[{updated_at:cloud.updated_at}],error:null}}})})});
return q;
}})`);
await run('syncCloud(false)');check("cloud.payload.posts.length===1&&readStore(SYNC,{}).activeScope.endsWith('|u1')");
run("data.tasks.push({id:'local-task',title:'local',date:selected});cloud.payload.tasks.push({id:'remote-task',title:'remote',date:selected});cloud.updated_at='remote1'");
await run('syncCloud(false)');check("data.tasks.some(x=>x.id==='remote-task')&&cloud.payload.tasks.some(x=>x.id==='local-task')");
run("data.tasks.find(x=>x.id==='local-task').title='local edit';cloud.payload.tasks.find(x=>x.id==='local-task').title='remote edit';cloud.updated_at='remote2'");
await run('syncCloud(false)');check("conflict.paths.includes('tasks/local-task')&&cloud.payload.tasks.find(x=>x.id==='local-task').title==='remote edit'");
await run("syncCloud(false,'remote')");check("!conflict&&data.tasks.find(x=>x.id==='local-task').title==='remote edit'");
run("data.tasks.push({id:'cas-task',title:'new task',date:selected});casReject=true");await run('syncCloud(false)');check("!cloud.payload.tasks.some(x=>x.id==='cas-task')&&data.tasks.some(x=>x.id==='cas-task')");
console.log('PASS: simulated Supabase initial upload, independent merge, explicit conflict choice and CAS race');
console.log('PASS: all 17 pages, 16 editors, actual dates, metrics, SOP, migration, drafts, restore, backup, stage filter, merge, reports');})().catch(e=>{console.error(e);process.exit(1)})
