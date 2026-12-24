/* hk.js — هسته‌ی مشترک سامانه‌ی تالار (ادمین، ورود، پذیرایی)
   مخزن خصوصی GitHub «hall-data»، فقط با توکن:
     events/<eid>.json  ← فقط ادمین می‌نویسد (رویداد، چیدمان، میزها/خانواده‌ها، کلید امضا)
     scans/<dev>.json   ← هر دستگاه فقط فایل خودش را می‌نویسد (ورودها و پذیرایی‌های ثبت‌شده)  */
const HK=(()=>{
const enc=new TextEncoder(),dec=new TextDecoder(),REPO='hall-data',ONLINE_MS=150000,VERSION=1;
const SERVICES=[{k:'dinner',n:'شام',i:'🍽'},{k:'tea',n:'چای',i:'🍵'},{k:'nescafe',n:'نسکافه',i:'☕'},{k:'fruit',n:'میوه',i:'🍎'},{k:'dessert',n:'دسر',i:'🍮'},{k:'sweets',n:'شیرینی',i:'🍪'},{k:'icecream',n:'بستنی',i:'🍦'},{k:'drinks',n:'نوشیدنی',i:'🥤'}];
const svName=k=>(SERVICES.find(x=>x.k===k)||{n:k}).n,svIcon=k=>(SERVICES.find(x=>x.k===k)||{i:'•'}).i;
const LS=(k,v)=>{try{if(v===undefined){const s=localStorage.getItem(k);return s==null?null:JSON.parse(s)}if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,JSON.stringify(v))}catch(e){}return null};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const AL='abcdefghjkmnpqrstuvwxyz23456789';
const rnd=n=>{const a=new Uint8Array(n);crypto.getRandomValues(a);return[...a].map(x=>AL[x%31]).join('')};
const fa2en=s=>String(s).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const nz=s=>fa2en(s).replace(/ي/g,'ی').replace(/ك/g,'ک').toLowerCase().trim();
const toFa=s=>String(s).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
const normMob=s=>{let m=fa2en(s).replace(/[^\d]/g,'');if(m.startsWith('0098'))m=m.slice(4);else if(m.startsWith('98')&&m.length>=12)m=m.slice(2);if(m.length===10&&m[0]==='9')m='0'+m;return m};
const okMob=m=>/^09\d{9}$/.test(m);
async function hmacHex(secret,msg,bytes){const k=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const s=await crypto.subtle.sign('HMAC',k,enc.encode(msg));return[...new Uint8Array(s)].slice(0,bytes||6).map(b=>b.toString(16).padStart(2,'0')).join('')}
const sigCard=(ev,id)=>hmacHex(ev.secret,id),sigTag=(ev,id)=>hmacHex(ev.secret,'T:'+id);
async function sha256hex(s){const h=await crypto.subtle.digest('SHA-256',enc.encode(s));return[...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('')}
const mobHash=async(eid,mob)=>(await sha256hex(eid+'|'+normMob(mob))).slice(0,12);
function b64(buf){let s='';const b=new Uint8Array(buf);for(let i=0;i<b.length;i+=0x8000)s+=String.fromCharCode.apply(null,b.subarray(i,i+0x8000));return btoa(s)}
function unb64(s){const r=atob(s),b=new Uint8Array(r.length);for(let i=0;i<r.length;i++)b[i]=r.charCodeAt(i);return b}
const now=()=>Date.now();
const canon=o=>JSON.stringify(o,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.keys(v).sort().reduce((r,x)=>(r[x]=v[x],r),{}):v);
const tabs=ev=>(ev.tables||[]).filter(t=>!t.del);
const fullName=f=>f?((f.fn||'')+' '+(f.ln||'')).trim():'';

/* ---- وضعیت ---- */
let ROLE='admin';
const S={creds:LS('hk-creds'),ev:LS('hk-ev')||{},shas:LS('hk-shas')||{},scans:LS('hk-scans')||{},sshas:LS('hk-sshas')||{},dirty:new Set(LS('hk-dirty')||[]),
 mine:null,mineDirty:!!LS('hk-minedirty'),msha:LS('hk-msha')||'',status:'idle',msg:'',last:LS('hk-last')||0,onChange(){},onStatus(){},onAuthLost(){}};
function persist(){LS('hk-ev',S.ev);LS('hk-shas',S.shas);LS('hk-scans',S.scans);LS('hk-sshas',S.sshas);LS('hk-dirty',[...S.dirty]);LS('hk-minedirty',S.mineDirty?1:0);LS('hk-msha',S.msha);LS('hk-last',S.last);if(S.mine)LS('hk-mine',S.mine)}
function setStatus(s,m){S.status=s;S.msg=m||'';S.onStatus(s,m||'')}
function init(role,kind){ROLE=role;let m=LS('hk-mine');if(!m||!m.dev)m={dev:LS('hk-dev')||rnd(10),name:'',kind:kind||role,ent:{},srv:{},seen:0};
 LS('hk-dev',m.dev);m.kind=kind||role;m.ent=m.ent||{};m.srv=m.srv||{};S.mine=m}

/* ---- GitHub ---- */
const apiBase=()=>LS('hk-api')||'https://api.github.com';
const ET={},LIST={};
async function gh(method,path,body,o){o=o||{};const c=o.creds||S.creds;
 const h={Authorization:'Bearer '+c.t,Accept:o.raw?'application/vnd.github.raw+json':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'};
 if(body)h['Content-Type']='application/json';if(o.etag&&ET[path])h['If-None-Match']=ET[path];
 const r=await fetch(apiBase()+path,{method,cache:'no-store',headers:h,body:body?JSON.stringify(body):undefined});
 if(r.status===304)return{s:304,j:null};
 let j=null;if(o.raw&&r.ok)j=await r.text();else{try{j=await r.json()}catch(e){}}
 if(o.etag&&r.ok){const e=r.headers.get('ETag');if(e)ET[path]=e}
 return{s:r.status,j}}
const repo=c=>'/repos/'+encodeURIComponent((c||S.creds).o)+'/'+encodeURIComponent((c||S.creds).r);
function httpErr(r){const m=(r.j&&r.j.message)||'',e=new Error('HTTP '+r.s+(m?': '+m:''));e.http=r.s;e.rate=r.s===429||/rate limit|abuse|secondary/i.test(m);
 if(r.s===401||r.s===404||(r.s===403&&!e.rate))e.auth=true;if(r.s===401)e.dead='توکن حذف یا باطل شده است.';else if(r.s===403||r.s===404)e.dead='دسترسی توکن به مخزن گرفته شده یا کافی نیست.';return e}
async function list(dir){const p=repo()+'/contents/'+dir,r=await gh('GET',p,null,{etag:true});
 if(r.s===304)return LIST[p]||[];if(r.s===404)return null;if(r.s!==200||!Array.isArray(r.j))throw httpErr(r);LIST[p]=r.j;return r.j}
async function getJson(path){const g=await gh('GET',path);if(g.s!==200)return null;
 try{if(g.j.content&&g.j.encoding==='base64')return JSON.parse(dec.decode(unb64(String(g.j.content).replace(/\n/g,''))));
  const r=await gh('GET',path,null,{raw:true});return r.s===200?JSON.parse(r.j):null}catch(e){return null}}
async function putJson(path,obj,sha){const body={message:'update',content:b64(enc.encode(JSON.stringify(obj)))};if(sha)body.sha=sha;return gh('PUT',path,body)}

async function discover(t){const cr={t};let u;
 try{u=await gh('GET','/user',null,{creds:cr})}catch(e){throw new Error('شبکه در دسترس نیست. اینترنت را بررسی کنید.')}
 if(u.s===401)throw new Error('توکن نامعتبر است یا حذف شده.');if(u.s!==200)throw new Error('خطای GitHub: '+u.s);
 const L=await gh('GET','/user/repos?per_page=100&sort=updated',null,{creds:cr});
 if(L.s===200&&Array.isArray(L.j)){const f=L.j.find(x=>x.name===REPO);if(f)return{o:f.owner.login,r:f.name,t}}
 const g=await gh('GET','/repos/'+encodeURIComponent(u.j.login)+'/'+REPO,null,{creds:cr});
 if(g.s===200)return{o:u.j.login,r:REPO,t};
 throw new Error('مخزن «'+REPO+'» با این توکن پیدا نشد. توکن باید به همین مخزن دسترسی داشته باشد (یا در «پیشرفته» نام کامل مخزن را بنویسید).')}
async function verify(c){let r;try{r=await gh('GET',repo(c),null,{creds:c})}catch(e){return{ok:false,why:'شبکه در دسترس نیست. اینترنت را بررسی کنید.'}}
 if(r.s===401)return{ok:false,why:'توکن نامعتبر است یا حذف شده.'};
 if(r.s===404||r.s===403)return{ok:false,why:'مخزن پیدا نشد یا توکن به آن دسترسی ندارد.'};
 if(r.s!==200)return{ok:false,why:'خطای GitHub: '+r.s};
 if(r.j.private!==true)return{ok:false,why:'این مخزن عمومی (Public) است! برای حفظ اطلاعات مهمان‌ها باید مخزن Private باشد.'};
 const base=repo(c)+'/contents/',path=ROLE==='admin'?'meta.json':'scans/'+S.mine.dev+'.json';let sha;
 try{const g=await gh('GET',base+path,null,{creds:c});if(g.s===200)sha=g.j.sha}catch(e){}
 const obj=ROLE==='admin'?{app:'hall',t:now()}:{dev:S.mine.dev,name:S.mine.name||'',kind:S.mine.kind,seen:now(),ent:{},srv:{}};
 const body={message:'check',content:b64(enc.encode(JSON.stringify(obj)))};if(sha)body.sha=sha;
 const w=await gh('PUT',base+path,body,{creds:c});
 if(w.s!==200&&w.s!==201)return{ok:false,why:'توکن اجازه‌ی نوشتن ندارد. دسترسی Contents باید «Read and write» باشد. (HTTP '+w.s+')'};
 if(ROLE!=='admin')S.msha=w.j.content.sha;return{ok:true}}
async function login(token,manualRepo){token=String(token||'').trim().replace(/\s+/g,'');if(!token)throw new Error('توکن را وارد کنید.');
 let c;const m=String(manualRepo||'').trim().match(/^(?:https?:\/\/github\.com\/)?([^\/\s]+)\/([^\/\s?#]+?)(?:\.git)?\/?$/);
 if(m)c={o:m[1],r:m[2],t:token};else c=await discover(token);
 const v=await verify(c);if(!v.ok)throw new Error(v.why);
 const prev=LS('hk-repo');if(prev&&prev!==c.o+'/'+c.r){S.ev={};S.shas={};S.scans={};S.sshas={};S.dirty=new Set()}
 LS('hk-repo',c.o+'/'+c.r);S.creds=c;LS('hk-creds',c);persist();return c}
let timer=null,ftm=null,busy=false;
function stop(){clearInterval(timer);timer=null;clearTimeout(ftm)}
function wipe(){stop();S.creds=null;for(const k of['hk-creds','hk-ev','hk-shas','hk-scans','hk-sshas','hk-dirty','hk-mine','hk-minedirty','hk-msha','hk-last','hk-repo','hk-active'])LS(k,null);
 S.ev={};S.shas={};S.scans={};S.sshas={};S.dirty=new Set();S.mineDirty=false;S.msha='';if(S.mine){S.mine.ent={};S.mine.srv={}}Object.keys(ET).forEach(k=>delete ET[k])}
function authLost(msg){wipe();S.onAuthLost(msg||'دسترسی توکن قطع شد.')}

/* ---- رویداد ---- */
function mergeEv(a,b){if(!a)return b;if(!b)return a;const p=(a.mu||0)>=(b.mu||0)?a:b;
 const m=Object.assign({},p,{eid:a.eid,secret:a.secret||b.secret,deleted:!!(a.deleted||b.deleted),mu:p.mu||0,created:Math.min(a.created||Infinity,b.created||Infinity),updated:Math.max(a.updated||0,b.updated||0)});
 const tb={};for(const t of(a.tables||[]).concat(b.tables||[])){const o=tb[t.id];if(!o||(t.tu||0)>(o.tu||0))tb[t.id]=t}
 m.tables=Object.values(tb);return m}
async function pullEvents(){const l=await list('events');if(l===null)return;const seen=new Set();
 for(const f of l){if(!/^[a-z0-9]{4,20}\.json$/.test(f.name))continue;const eid=f.name.slice(0,-5);seen.add(eid);if(S.shas[eid]===f.sha)continue;
  const ev=await getJson(repo()+'/contents/events/'+f.name);if(!ev||ev.eid!==eid||typeof ev.secret!=='string'||!Array.isArray(ev.tables))continue;
  if(ROLE==='admin'){S.ev[eid]=mergeEv(S.ev[eid],ev);if(canon(S.ev[eid])!==canon(ev))S.dirty.add(eid)}else S.ev[eid]=ev;
  S.shas[eid]=f.sha}
 for(const eid of Object.keys(S.ev))if(!seen.has(eid)&&!S.dirty.has(eid)){delete S.ev[eid];delete S.shas[eid]}}
async function pushEvent(eid){const e=S.ev[eid];if(!e)return;
 for(let i=0;i<4;i++){const r=await putJson(repo()+'/contents/events/'+eid+'.json',e,S.shas[eid]);
  if(r.s===200||r.s===201){S.shas[eid]=r.j.content.sha;S.dirty.delete(eid);return}
  if(r.s===409||r.s===422){const g=await gh('GET',repo()+'/contents/events/'+eid+'.json');
   if(g.s===200){const rem=await getJson(repo()+'/contents/events/'+eid+'.json');S.shas[eid]=g.j.sha;if(rem)S.ev[eid]=mergeEv(S.ev[eid],rem)}else if(g.s===404)delete S.shas[eid];continue}
  throw httpErr(r)}
 throw new Error('تداخل در ذخیره؛ دوباره تلاش می‌شود.')}
function touchTable(ev,t){t.tu=now();ev.updated=now();S.dirty.add(ev.eid);persist();sched()}
function touchEvent(ev){ev.mu=now();ev.updated=now();S.dirty.add(ev.eid);persist();sched()}
function newEvent(meta){let eid;do{eid=rnd(8)}while(S.ev[eid]);
 const ev=Object.assign({eid,secret:rnd(32),title:'',date:'',start:'19:00',end:'23:00',meal:'dinner',bride:{fn:'',ln:''},groom:{fn:'',ln:''},kind:'wedding',person:{title:'',fn:'',ln:'',age:''},deadline:'',fin:{entry:false,mode:'food',food:'',selfPkg:'',light:'',proto:'',flower:''},share:null,vipRings:1,svc:['dinner','tea','fruit','dessert'],seats:8,tcount:0,plan:null,tables:[],created:now(),mu:now(),updated:now(),deleted:false},meta||{});
 S.ev[eid]=ev;S.dirty.add(eid);persist();sched();return eid}

/* ---- اسکن‌ها (ورود و پذیرایی) ---- */
async function pullScans(){const l=await list('scans');if(l===null)return;const seen=new Set();
 for(const f of l){if(!/^[a-z0-9]{4,20}\.json$/.test(f.name))continue;const dev=f.name.slice(0,-5);if(S.mine&&dev===S.mine.dev){seen.add(dev);continue}
  seen.add(dev);if(S.sshas[dev]===f.sha)continue;const o=await getJson(repo()+'/contents/scans/'+f.name);if(!o||o.dev!==dev)continue;S.scans[dev]=o;S.sshas[dev]=f.sha}
 for(const d of Object.keys(S.scans))if(!seen.has(d)){delete S.scans[d];delete S.sshas[d]}}
async function pushMine(){const m=S.mine;if(!m)return;m.seen=now();const path=repo()+'/contents/scans/'+m.dev+'.json';
 const obj={dev:m.dev,name:m.name||'',kind:m.kind,seen:m.seen,ent:m.ent,srv:m.srv};
 for(let i=0;i<3;i++){const r=await putJson(path,obj,S.msha||undefined);
  if(r.s===200||r.s===201){S.msha=r.j.content.sha;S.mineDirty=false;return}
  if(r.s===409||r.s===422){const g=await gh('GET',path);S.msha=g.s===200?g.j.sha:'';continue}throw httpErr(r)}}
function allScans(){const a=Object.values(S.scans);if(S.mine)a.push(S.mine);return a}
function entList(tid){const o=[];for(const d of allScans())for(const x of((d.ent||{})[tid]||[]))o.push({ts:x[0],n:x[1],dev:d.dev,name:d.name});return o.sort((a,b)=>a.ts-b.ts)}
const entered=tid=>entList(tid).reduce((s,x)=>s+x.n,0);
function servedAt(tid,sv){let b=0;for(const d of allScans()){const t=(((d.srv||{})[tid])||{})[sv];if(t&&(!b||t<b))b=t}return b}
function servedBy(tid,sv){let b=0,nm='';for(const d of allScans()){const t=(((d.srv||{})[tid])||{})[sv];if(t&&(!b||t<b)){b=t;nm=d.name||''}}return nm}
function recordEntry(tid,n){const m=S.mine;(m.ent[tid]=m.ent[tid]||[]).push([now(),n]);m.st=m.st||{};S.mineDirty=true;persist();sched(2500)}
function recordServe(tid,svs){const m=S.mine;m.srv[tid]=m.srv[tid]||{};const t=now();for(const k of svs)if(!m.srv[tid][k])m.srv[tid][k]=t;S.mineDirty=true;persist();sched(2500)}
function setName(n){if(!S.mine)return;S.mine.name=String(n||'').trim();S.mineDirty=true;persist();sched()}
function deviceList(){const a=[];for(const d of Object.values(S.scans))a.push({dev:d.dev,name:d.name||'',kind:d.kind,seen:d.seen||0,on:now()-(d.seen||0)<ONLINE_MS});return a.sort((x,y)=>y.seen-x.seen)}

/* ---- تأیید بارکد ---- */
async function parseCode(ev,code){code=String(code||'').trim();
 let m=/^([a-z0-9]{10})\.([0-9a-f]{12})$/.exec(code),type='card';
 if(!m){m=/^T:([a-z0-9]{10})\.([0-9a-f]{12})$/.exec(code);type='tag'}
 if(!m)return{ok:false,why:'بارکد مربوط به این سامانه نیست'};
 const good=await(type==='card'?sigCard(ev,m[1]):sigTag(ev,m[1]));
 if(good!==m[2])return{ok:false,why:'امضای بارکد معتبر نیست (جعلی یا مربوط به رویداد دیگر)'};
 const t=tabs(ev).find(x=>x.id===m[1]);if(!t)return{ok:false,why:'این میز/کارت در رویداد فعلی نیست'};
 if(type==='card'&&!t.fam)return{ok:false,why:'کارت لغو شده است'};
 return{ok:true,type,t}}


/* ---- قیمت‌ها (فایل prices.json؛ فقط ادمین) ---- */
const PK=['vip1','vip2','vip3','eco'],PKN={vip1:'VIP 1',vip2:'VIP 2',vip3:'VIP 3',eco:'اقتصادی'};
const KINDS={wedding:{n:'عروسی',i:'💍'},birthday:{n:'تولد',i:'🎂'},funeral:{n:'ختم',i:'🕊'}};
function defaultPrices(){const F=[['چلوکباب کوبیده',650],['چلوکباب برگ',950],['چلوکباب سلطانی',1100],['چلو جوجه‌کباب (با استخوان)',700],['زرشک‌پلو با مرغ',600],['باقالی‌پلو با ماهیچه',1200],['چلو خورشت قیمه',650],['چلو خورشت قورمه‌سبزی',650],['چلو خورشت فسنجان',750],['ته‌چین مرغ مجلسی',650],['چلو شیشلیک',1350],['چلو ماهی',900]];
 const pk=a=>({vip1:a[0]*1000,vip2:a[1]*1000,vip3:a[2]*1000,eco:a[3]*1000});
 return{v:1,mu:0,entry:{n:'ورودی تالار',p:15000000},foods:F.map((f,i)=>({id:'f'+(i+1),n:f[0],p:f[1]*1000})),self:pk([900,1100,1400,700]),
  svc:{tea:30000,nescafe:45000,fruit:80000,dessert:120000,sweets:60000,icecream:70000,drinks:50000},light:pk([15000,25000,40000,8000]),proto:pk([10000,18000,30000,5000]),flower:pk([20000,35000,60000,10000])}}
S.prices=LS('hk-prices')||defaultPrices();S.pricesDirty=!!LS('hk-pdirty');S.psha=LS('hk-psha')||'';
function savePrices(){S.prices.mu=now();S.pricesDirty=true;LS('hk-prices',S.prices);LS('hk-pdirty',1);sched()}
async function pullPrices(){const g=await gh('GET',repo()+'/contents/prices.json');
 if(g.s===404){S.pricesDirty=true;return}if(g.s!==200)throw httpErr(g);if(g.j.sha===S.psha)return;
 const o=await getJson(repo()+'/contents/prices.json');S.psha=g.j.sha;if(o&&o.v&&(o.mu||0)>=(S.prices.mu||0)&&!S.pricesDirty){S.prices=o;LS('hk-prices',o)}LS('hk-psha',S.psha)}
async function pushPrices(){for(let i=0;i<3;i++){const r=await putJson(repo()+'/contents/prices.json',S.prices,S.psha||undefined);
 if(r.s===200||r.s===201){S.psha=r.j.content.sha;S.pricesDirty=false;LS('hk-pdirty',null);LS('hk-psha',S.psha);return}
 if(r.s===409||r.s===422){const g=await gh('GET',repo()+'/contents/prices.json');S.psha=g.s===200?g.j.sha:'';continue}throw httpErr(r)}}
const money=n=>toFa(Math.round(n||0).toString().replace(/\B(?=(\d{3})+(?!\d))/g,'٬'))+' تومان';
/* محاسبه‌ی هزینه: پذیرایی/غذا بر اساس تعداد نفرات؛ ورودی، نورپردازی، تشریفات و گل‌آرایی ثابت */
function quote(ev,P){P=P||S.prices;const f=ev.fin||{},L=[];let persons=0;for(const t of tabs(ev))if(t.fam)persons+=t.guests|0;
 const per=(n,p)=>L.push({n,unit:p,qty:persons,total:p*persons,per:true}),flat=(n,p)=>L.push({n,unit:p,qty:1,total:p,per:false});
 if(f.entry&&P.entry)flat(P.entry.n||'ورودی تالار',P.entry.p||0);
 if(ev.meal!=='after'){if(f.mode==='food'&&f.food){const fo=(P.foods||[]).find(x=>x.id===f.food);if(fo)per('غذا: '+fo.n,fo.p)}else if(f.mode==='self'&&f.selfPkg&&P.self&&P.self[f.selfPkg]!=null)per('سلف سرویس '+PKN[f.selfPkg],P.self[f.selfPkg])}
 for(const k of ev.svc||[])if(k!=='dinner'&&P.svc&&P.svc[k]!=null)per('پذیرایی: '+svName(k),P.svc[k]);
 for(const [k,lb] of[['light','نورپردازی'],['proto','تشریفات'],['flower','گل‌آرایی']])if(f[k]&&P[k]&&P[k][f[k]]!=null)flat(lb+' '+PKN[f[k]],P[k][f[k]]);
 return{persons,lines:L,total:L.reduce((a,x)=>a+x.total,0)}}
/* ---- تاریخ شمسی ---- */
function j2g(jy,jm,jd){jy+=1595;let days=-355668+365*jy+Math.floor(jy/33)*8+Math.floor(((jy%33)+3)/4)+jd+(jm<7?(jm-1)*31:(jm-7)*30+186);let gy=400*Math.floor(days/146097);days%=146097;
 if(days>36524){gy+=100*Math.floor(--days/36524);days%=36524;if(days>=365)days++}gy+=4*Math.floor(days/1461);days%=1461;if(days>365){gy+=Math.floor((days-1)/365);days=(days-1)%365}
 let gd=days+1;const sal=[0,31,((gy%4===0&&gy%100!==0)||gy%400===0)?29:28,31,30,31,30,31,31,30,31,30,31];let gm=0;for(gm=0;gm<13&&gd>sal[gm];gm++)gd-=sal[gm];return[gy,gm,gd]}
function daysLeft(dl){const m=/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(fa2en(dl||''));if(!m)return null;const g=j2g(+m[1],+m[2],+m[3]),d=new Date(g[0],g[1]-1,g[2]),t=new Date();t.setHours(0,0,0,0);return Math.round((d-t)/864e5)}
/* ---- دسترسی صاحب مراسم (مخزن خصوصی جدا: share/<eid>.json) ---- */
const shareRepo=()=>S.creds?S.creds.o+'/'+S.creds.r:'';   /* فایل اشتراک در همان مخزن داده (hall-data) است */
function shareSnap(ev){const q=quote(ev);return{v:1,eid:ev.eid,key:ev.share.key,locked:false,deadline:ev.deadline||'',kind:ev.kind,title:ev.title,bride:ev.bride,groom:ev.groom,person:ev.person,date:ev.date,start:ev.start,end:ev.end,meal:ev.meal,plan:ev.plan,
 tables:tabs(ev).map(t=>({id:t.id,n:t.n,x:t.x,y:t.y,kind:t.kind,side:t.side,seats:t.seats,guests:t.guests|0,fam:t.fam||null,rel:t.rel||'',tu:t.tu||0})),
 pricing:{per:q.lines.filter(l=>l.per).map(l=>({n:l.n,p:l.unit})),flat:q.lines.filter(l=>!l.per).map(l=>({n:l.n,p:l.total}))},updated:now()}}
async function syncShare(ev){const rp=shareRepo();if(!rp||!ev.share||!ev.share.key)return;const path='/repos/'+rp+'/contents/share/'+ev.eid+'.json',g=await gh('GET',path);let remote=null,sha='';
 if(g.s===200){sha=g.j.sha;try{remote=JSON.parse(dec.decode(unb64(String(g.j.content).replace(/\n/g,''))))}catch(e){}}else if(g.s!==404)throw httpErr(g);
 let ch=false;if(remote&&remote.key===ev.share.key&&!remote.locked)for(const rt of remote.tables||[]){const t=tabs(ev).find(x=>x.id===rt.id);if(!t||(rt.tu||0)<=(t.tu||0))continue;
  t.fam=rt.fam?{fn:rt.fam.fn||'',ln:rt.fam.ln||'',mob:rt.fam.mob||''}:null;t.rel=rt.rel||'';t.guests=t.fam?Math.min(Math.max(1,rt.guests|0),t.seats|0):0;t.tu=rt.tu;ev.share.last=Math.max(ev.share.last||0,rt.tu);ch=true}
 if(ch){ev.updated=now();S.dirty.add(ev.eid);persist()}
 const sn=shareSnap(ev),strip=o=>{const c=Object.assign({},o);delete c.updated;return canon(c)};
 if(remote&&strip(remote)===strip(sn))return;
 const r=await putJson(path,sn,sha||undefined);if(r.s!==200&&r.s!==201)throw httpErr(r)}
async function revokeShare(ev){const rp=shareRepo(),path='/repos/'+rp+'/contents/share/'+ev.eid+'.json',g=await gh('GET',path);
 if(rp&&g.s===200){const r=await putJson(path,{v:1,eid:ev.eid,locked:true,updated:now()},g.j.sha);if(r.s!==200&&r.s!==201)throw httpErr(r)}ev.share=null;touchEvent(ev)}
function newShare(ev){ev.share={key:rnd(24),created:now(),last:0};touchEvent(ev);sync(false)}
function shareLink(ev){const pub=LS('hk-pub')||'',m=/^([^\/\s]+)\/([^\/\s]+)$/.exec(pub),tok=(S.creds&&S.creds.t)||'';if(!ev.share||!m||!tok||!shareRepo())return'';
 return'https://'+m[1]+'.github.io/'+m[2]+'/#'+new URLSearchParams({e:ev.eid,k:ev.share.key,t:tok,r:shareRepo()}).toString()}
/* ---- چرخه‌ی همگام‌سازی ---- */
const CFG={deb:8000,poll:45000};
function sched(ms){clearTimeout(ftm);ftm=setTimeout(()=>sync(true),ms||CFG.deb)}
let qPull=false,qPush=false;
async function sync(push){if(busy||!S.creds){if(busy){if(push)qPush=true;else qPull=true}return}busy=true;setStatus('sync');
 try{if(push){for(const eid of[...S.dirty])await pushEvent(eid);if(S.mineDirty)await pushMine();if(ROLE==='admin'&&S.pricesDirty)await pushPrices()}
  else{if(ROLE==='admin'){for(const eid of[...S.dirty])await pushEvent(eid);if(S.pricesDirty)await pushPrices()}if(S.mineDirty||(S.mine&&now()-(S.mine.seen||0)>60000))await pushMine()}
  if(!push){await pullEvents();await pullScans();if(ROLE==='admin'){await pullPrices();for(const ev of Object.values(S.ev))if(!ev.deleted&&ev.share){try{await syncShare(ev)}catch(e){S.shareErr=(e&&e.message)||'خطا'}}}}
  S.last=now();persist();setStatus('ok');S.onChange()}
 catch(e){if(e.auth&&e.dead){authLost(e.dead)}else if(e.rate)setStatus('err','سقف درخواست GitHub پر شد؛ کمی بعد دوباره تلاش می‌شود.');else setStatus('err',(e&&e.message)||'خطای شبکه')}
 finally{busy=false;if(qPull){qPull=false;qPush=false;setTimeout(()=>sync(false),300)}else if(qPush){qPush=false;setTimeout(()=>sync(true),300)}}}
function start(poll){stop();CFG.poll=poll||CFG.poll;sync(false);timer=setInterval(()=>sync(false),CFG.poll);
 if(!start.v){start.v=1;document.addEventListener('visibilitychange',()=>{if(document.hidden&&S.creds)sync(true)})}}
const stats=ev=>{let fam=0,seats=0,guests=0,ent=0,vip=0;for(const t of tabs(ev)){seats+=t.seats|0;if(t.fam){fam++;guests+=t.guests|0;ent+=entered(t.id)}}return{tables:tabs(ev).length,fam,seats,guests,ent}};
return{CFG,PK,PKN,KINDS,defaultPrices,savePrices,quote,money,j2g,daysLeft,newShare,revokeShare,shareLink,syncShare,shareRepo,S,SERVICES,svName,svIcon,LS,esc,rnd,fa2en,nz,toFa,normMob,okMob,sigCard,sigTag,mobHash,sha256hex,now,canon,tabs,fullName,init,login,wipe,start,stop,sync,sched,newEvent,touchTable,touchEvent,persist,parseCode,
 recordEntry,recordServe,setName,entered,entList,servedAt,servedBy,deviceList,allScans,stats,gh,repo,getJson,putJson,b64,enc,VERSION,REPO}})();
if(typeof module!=='undefined')module.exports=HK;
