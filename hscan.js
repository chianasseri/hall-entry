/* hscan.js — اسکنر QR دوربین (مشترک بین برنامه‌ی ورود و پذیرایی).
   ضد اسکن تکراری: بعد از پردازش یک بارکد، همان بارکد تا وقتی ~۲٫۵ ثانیه از مقابل دوربین کنار نرفته دوباره پردازش نمی‌شود؛
   در زمان باز بودن برگه‌ی نتیجه (pause) هم بارکدِ جلوی دوربین «دیده‌شده» حساب می‌شود. */
const SC=(()=>{
let v,c,stream,det,on=false,wl,last='',lt=0,paused=false,cb=null,tOn=false,tbtn=null,dbg=null;
function camErr(e){const n=(e&&e.name)||'';
 if(n==='NotAllowedError'||n==='PermissionDeniedError')return'اجازه‌ی دوربین داده نشده. در Chrome: منو ← Settings ← Site settings ← Camera را Allow کنید. ('+n+')';
 if(n==='NotReadableError'||n==='AbortError')return'دوربین در حال استفاده‌ی برنامه یا تب دیگری است. آن‌ها را ببندید و دوباره امتحان کنید. ('+n+')';
 if(n==='NotFoundError'||n==='OverconstrainedError')return'دوربین پیدا نشد. ('+n+')';
 if(n==='SecurityError')return'مرورگر دسترسی دوربین را مسدود کرده است. ('+n+')';
 return'خطای دوربین: '+n+' '+((e&&e.message)||'')}
async function start(video,canvas,onCode,toast,torchBtn,dbgEl){v=video;c=canvas;cb=onCode;tbtn=torchBtn;dbg=dbgEl;
 try{stop();det=null;try{if('BarcodeDetector'in window)det=new BarcodeDetector({formats:['qr_code']})}catch(e){}
  if(!det&&typeof jsQR!=='function')return toast('اسکنر در این گوشی موجود نیست: فایل jsQR.js را کنار index.html بگذارید');
  stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:1280},height:{ideal:720}}});v.srcObject=stream;await v.play();
  try{await stream.getVideoTracks()[0].applyConstraints({advanced:[{focusMode:'continuous'}]})}catch(e){}
  on=true;last='';lt=0;try{if(navigator.wakeLock)wl=await navigator.wakeLock.request('screen')}catch(e){}
  if(dbg)dbg.textContent='اسکنر داخلی: '+(det?'بله':'خیر')+' | jsQR: '+(typeof jsQR==='function'?'بله':'خیر')+' | تصویر: '+v.videoWidth+'x'+v.videoHeight;loop()}catch(e){toast(camErr(e))}}
function stop(){on=false;tOn=false;if(tbtn)tbtn.textContent='💡 چراغ';if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;try{if(wl)wl.release()}catch(e){}wl=null}
const isOn=()=>on,pause=p=>{paused=!!p;if(!p)lt=Date.now()};
async function findTorchCam(){const open=d=>navigator.mediaDevices.getUserMedia({video:d?{deviceId:{exact:d.deviceId},width:{ideal:1280},height:{ideal:720}}:{facingMode:'environment'}});
 const use=async s=>{stream=s;v.srcObject=s;await v.play();return s.getVideoTracks()[0]};
 let ds=[];try{ds=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput')}catch(e){}
 if(stream)stream.getTracks().forEach(t=>t.stop());
 for(const d of ds){try{const s=await open(d),t=s.getVideoTracks()[0];if(t.getCapabilities&&t.getCapabilities().torch)return await use(s);s.getTracks().forEach(x=>x.stop())}catch(e){}}
 try{await use(await open())}catch(e){}return null}
async function torch(toast){try{let t=stream&&stream.getVideoTracks()[0];if(!t)return toast('اول اسکن را شروع کنید');
 if(!(t.getCapabilities&&t.getCapabilities().torch)){t=await findTorchCam();if(!t)return toast('این گوشی کنترل چراغ را پشتیبانی نمی‌کند؛ چراغ‌قوه را از نوار بالای گوشی روشن کنید.')}
 tOn=!tOn;await t.applyConstraints({advanced:[{torch:tOn}]});if(tbtn)tbtn.textContent=tOn?'💡 خاموش':'💡 چراغ'}catch(e){tOn=false;toast('روشن‌کردن چراغ ممکن نشد')}}
async function loop(){if(!on)return;try{let t=null;
 if(det){try{const r=await det.detect(v);if(r[0])t=r[0].rawValue}catch(e){det=null}}
 if(!t&&typeof jsQR==='function'&&v.videoWidth){const x=c.getContext('2d',{willReadFrequently:true}),k=Math.min(1,640/v.videoWidth);c.width=v.videoWidth*k;c.height=v.videoHeight*k;x.drawImage(v,0,0,c.width,c.height);
  const q=jsQR(x.getImageData(0,0,c.width,c.height).data,c.width,c.height);if(q)t=q.data}
 const n=Date.now();
 if(t){if(t===last)lt=n;else if(!paused){last=t;lt=n;await cb(t);lt=Date.now()}else{/* برگه باز است: بارکد جدید نادیده */}}
 else if(last&&n-lt>2500)last=''}catch(e){}
 requestAnimationFrame(loop)}
return{start,stop,torch,pause,isOn}})();
