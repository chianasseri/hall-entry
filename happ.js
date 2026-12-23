/* happ.js — ابزارهای مشترک رابط (ورود، پذیرایی و ادمین): پیام، بوق، برگه‌ی پایین، انتخاب رویداد، ورود با توکن */
const AP=(()=>{
const $=s=>document.querySelector(s);let tt,ac;
function toast(m){const e=$('#toast');e.textContent=m;e.style.opacity=1;clearTimeout(tt);tt=setTimeout(()=>e.style.opacity=0,3500)}
function beep(ok){try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();const o=ac.createOscillator(),g=ac.createGain();o.connect(g);g.connect(ac.destination);o.frequency.value=ok?880:220;o.type=ok?'sine':'square';g.gain.value=.15;o.start();o.stop(ac.currentTime+(ok?.12:.45))}catch(e){}
 try{navigator.vibrate&&navigator.vibrate(ok?60:[120,80,120])}catch(e){}}
const AP_={onClose:null};
function sheet(html){$('#sheet').innerHTML=html;document.body.classList.add('sh')}
function closeSheet(){document.body.classList.remove('sh');if(AP_.onClose)AP_.onClose()}
const events=()=>Object.values(HK.S.ev).filter(e=>!e.deleted).sort((a,b)=>(b.created||0)-(a.created||0));
function cur(){const a=HK.LS('hk-active'),L=events();return L.find(e=>e.eid===a)||L[0]||null}
function evSel(){const L=events(),s=$('#evsel');if(!s)return;s.innerHTML=L.map(e=>'<option value="'+e.eid+'">'+HK.esc(e.title||e.eid)+'</option>').join('');const c=cur();if(c)s.value=c.eid;s.style.display=L.length>1?'':'none'}
function statusUI(s,m){const el=$('#st');if(!el)return;el.textContent=s==='ok'?'🟢 همگام':s==='sync'?'⏳ …':s==='err'?'🔴 '+(m||'خطا'):''}
const fmtT=ts=>{const d=new Date(ts);return HK.toFa(String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'))};
/* kind: 'entry' | 'catering' ؛ after(): بعد از ورود موفق */
async function doLogin(after){const tok=$('#tok').value,nm=$('#dname').value.trim(),adv=$('#advrepo')?$('#advrepo').value:'';const msg=$('#msg'),b=$('#bgo');
 if(!nm){msg.className='hint er';msg.textContent='نام این دستگاه را بنویسید (مثلاً درب ورودی ۱).';return}
 b.disabled=true;msg.className='hint';msg.textContent='در حال اتصال…';
 try{await HK.login(tok,adv);HK.setName(nm);$('#tok').value='';after()}catch(e){msg.className='hint er';msg.textContent=e.message||'خطا'}b.disabled=false}
return{$,toast,beep,sheet,closeSheet,events,cur,evSel,statusUI,fmtT,doLogin,hooks:AP_}})();
