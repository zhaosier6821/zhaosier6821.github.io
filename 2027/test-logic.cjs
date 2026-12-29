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
run("for(let k of Object.keys(names)){openEdit(k);if(!document.querySelector('#view').innerHTML.includes('editForm'))throw Error(k);editing=null}");// Derived calendar: every plan is generated from existing targets and logs, never from fake completed records.
check("publishSlots('2027-01-01').length===6");check("publishSlots('2027-02-01').length===8");
check("Array.from({length:12},(_,i)=>publishSlots('2027-'+String(i+1).padStart(2,'0')+'-01').length).reduce((a,b)=>a+b,0)===94");
check("agendaForDay('2027-01-04').some(x=>x.title==='力量 A'&&x.kind==='body')");check("agendaForDay('2027-01-06').some(x=>x.title==='恢复')");
check("agendaForDay('2027-01-09').some(x=>x.title==='攀岩')");check("agendaForDay('2027-01-10').some(x=>x.title==='周复盘 · 安排下周')");
check("agendaForDay('2027-01-01').some(x=>x.title.includes('启动本月计划'))");check("agendaForDay('2027-03-31').some(x=>x.title==='季度研究档案')");
check("agendaForDay('2027-01-07').some(x=>x.title==='阅读 20 页')");check("agendaForDay('2027-01-07').every(x=>!x.done)");
run("let preserveCalendarSnapshot=clone(data);data.trainingOverrides['2027-01-04']={type:'恢复',detail:'自定义调休'};data.tasks.push({id:'manual-calendar',date:'2027-01-04',title:'个人任务',status:'待完成'});data.projects.push({id:'deadline',title:'项目截止',due:'2027-01-04',status:'待完成'});data.posts.push({id:'scheduled-calendar',title:'已经排期',status:'待发布',plannedDate:'2027-01-07'});");
check("agendaForDay('2027-01-04').some(x=>x.title==='恢复'&&x.detail.includes('自定义调休'))");
check("agendaForDay('2027-01-04').some(x=>x.id==='manual-calendar')&&agendaForDay('2027-01-04').some(x=>x.id==='deadline')");
check("contentSchedule('2027-01-01').filter(x=>!x.phase).length===6");check("contentSchedule('2027-01-01').some(x=>x.id==='scheduled-calendar'&&x.date==='2027-01-07')");
check("contentSchedule('2027-01-01').some(x=>x.id==='scheduled-calendar'&&x.date==='2027-01-05'&&x.phase==='production')");
check("(()=>{let before=JSON.stringify(data);selected='2027-01-04';let markup=calendar();return markup.includes('个人任务')&&markup.includes('项目截止')&&markup.includes('本月计划发布 6 条')&&markup.includes('阅读 20 页')&&weekCalendar().includes('自定义调休')&&before===JSON.stringify(data)})()");
check("(()=>{calendarFilter='body';let grid=calendar().split('plan-cal-scroll')[1];let ok=grid.includes('自定义调休')&&!grid.includes('个人任务');calendarFilter='全部';return ok})()");
run("data=preserveCalendarSnapshot;selected=today();calendarFilter='全部';");
console.log('PASS: generated 2027 calendar, monthly quotas, weekly training, recovery, daily SOP, review, projects, edits and no duplicate data writes');
// Unified navigation, real SOP card in calendar, and simultaneous progress and period details preserve data.
check("groups[0][1].join(',')==='calendar'&&groups[1][1].join(',')==='goals'");
check("(()=>{let html=calendar();return html.includes('每日 SOP')&&html.includes('记录读书笔记')&&!html.includes('本月方向 ·')&&html.includes('今日状态与重点行动')})()");
check("(()=>{selected='2027-01-04';let before=JSON.stringify(data),html=goals();return ['week','month','quarter','plan'].every(k=>html.includes('id=\"goal-progress-'+k+'\"')&&html.includes('id=\"goal-detail-'+k+'\"'))&&html.includes('年度总进度')&&html.includes('训练核销')&&html.includes('本月方向')&&html.includes('季度方向')&&html.includes('年度项目')&&!html.includes('data-action=\"goalPeriod\"')&&before===JSON.stringify(data)})()");
check("goalAchievement([{value:5,target:10},{value:4,target:2},{value:0,target:0}])===75");
check("goalAchievement([{value:0,target:0}])===null");
check("goalAchievement([{value:0,target:10},{value:10,target:10}])===50");
check("goalAchievement([{value:20,target:10},{value:4,target:2}])===100");
await click({page:'goals'});check("page==='goals'");
await click({action:'goDate',pageTo:'month',date:'2027-02-01'});check("page==='goals'&&selected==='2027-02-01'&&goals().includes('2027-02-01 至 2027-02-28')");
await click({action:'goDate',pageTo:'home',date:'2027-01-05'});check("page==='calendar'&&selected==='2027-01-05'&&calendar().includes('每日 SOP')");
await click({action:'calendarDay',date:'2027-01-06'});check("selected==='2027-01-06'&&calendar().includes('身体 · 恢复')");
run("selected=today();calendarAnchor=today()<'2027-01-01'?'2027-01-01':null;");await click({page:'goals'});await click({page:'calendar'});check("selected===today()&&page==='calendar'");
console.log('PASS: unified navigation, all four simultaneous progress sections and annual achievement, calendar SOP and selected-day routing');
// Simulated Supabase validates compare-and-swap, initial upload, independent changes and conflicts without credentials.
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

