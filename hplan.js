/* hplan.js — چیدمان خودکار میزها + رسم نقشه‌ی تالار (مشترک بین برنامه‌ی ادمین و مشتری)
   دنیای نقشه: واحد دلخواه (حدود ۱۴۰۰×۱۶۰۰). میدان رقص گرد در مرکز، جایگاه عروس و داماد بالا،
   دو میز مربعی VIP در گوشه‌های بالا، بقیه‌ی میزها روی حلقه‌هایی دور میدان در سمت چپ و راست. */
const HP=(()=>{
const FR=170,TR=36,SQ=96,CH=7,SP=116,R0=260,PITCH=116,PHM=70*Math.PI/180,TOP=210;
const FONT='Vazirmatn,"Noto Sans Arabic","Noto Naskh Arabic",Tahoma,"DejaVu Sans",Arial,sans-serif';
const toFa=s=>String(s).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
function perRing(k){const R=R0+k*PITCH;return Math.floor(R*2*PHM/SP)+1}
/* n = تعداد کل میزها (شامل دو میز VIP مربعی). خروجی: plan + slots به ترتیب شماره‌گذاری */
function computeSlots(n,vipRings){n=Math.max(2,n|0);vipRings=vipRings==null?1:vipRings;
 const m=n-2,rings=[];let left=m,k=0;
 while(left>0){const cap=perRing(k)*2,c=Math.min(cap,left);rings.push(c);left-=c;k++}
 const kmax=Math.max(0,rings.length-1),Rmax=R0+kmax*PITCH;
 const ext=Math.max(Rmax*Math.sin(PHM)+TR+CH*2+30,FR+60);
 const cx=Math.max(Rmax+TR+CH*2+50,400),W=Math.round(cx*2),cy=Math.round(TOP+ext),H=Math.round(cy+ext+90);
 const plan={W,H,cx,cy,R:FR,stage:{x:cx-170,y:36,w:340,h:92},door:{x:cx,y:H-34},vipRings:vipRings};
 const slots=[{x:W-SQ/2-46,y:158,kind:'sq',ring:-1,side:'R'},{x:SQ/2+46,y:158,kind:'sq',ring:-1,side:'L'}];
 rings.forEach((c,ki)=>{const R=R0+ki*PITCH,qR=Math.ceil(c/2),qL=c-qR,arr=[];
  [['R',qR,1],['L',qL,-1]].forEach(([side,q,sg])=>{if(!q)return;
   const step=q>1?Math.min(1.35*SP/R,2*PHM/(q-1)):0;
   for(let i=0;i<q;i++){const a=(i-(q-1)/2)*step;arr.push({x:cx+sg*R*Math.cos(a),y:cy+R*Math.sin(a),kind:'rd',ring:ki,side})}});
  arr.sort((a,b)=>a.y-b.y||(a.side==='R'?-1:1));arr.forEach(s=>slots.push(s))});
 slots.forEach(s=>{s.x=Math.round(s.x);s.y=Math.round(s.y)});
 return{plan,slots}}
const dist=(t,p)=>Math.hypot(t.x-p.cx,t.y-p.cy);
function isVip(t,p){if(t.kind==='sq')return true;return dist(t,p)<=R0+((p.vipRings||0)-1)*PITCH+30&&(p.vipRings||0)>0}
const live=ev=>(ev.tables||[]).filter(t=>!t.del);
/* اعمال چیدمان: میزهای موجود (با اطلاعات خانواده) به ترتیب شماره روی جایگاه‌های جدید می‌نشینند.
   n بیشتر شد → میز خالی اضافه می‌شود؛ کمتر شد → فقط میزهای خالیِ آخر حذف می‌شوند (وگرنه خطا). */
function applyLayout(ev,n,uid){const L=live(ev).sort((a,b)=>a.n-b.n);
 if(n<L.length){const extra=L.length-n,cand=L.filter(t=>!t.fam&&t.kind!=='sq').reverse();
  if(cand.length<extra)throw new Error('برای کم‌کردن میزها، باید '+toFa(extra)+' میز خالی (بدون خانواده) وجود داشته باشد.');
  cand.slice(0,extra).forEach(t=>{t.del=1;t.tu=Date.now()});}
 const keep=live(ev).sort((a,b)=>a.n-b.n);
 while(keep.length<n){const t={id:uid(),n:0,x:0,y:0,kind:'rd',seats:ev.seats||8,guests:0,fam:null,rel:'',tu:Date.now()};ev.tables=(ev.tables||[]);ev.tables.push(t);keep.push(t)}
 const {plan,slots}=computeSlots(n,ev.vipRings!=null?ev.vipRings:1);
 /* میزهای مربعی باید همان دو اسلات اول باشند */
 keep.sort((a,b)=>(a.kind==='sq'?0:1)-(b.kind==='sq'?0:1)||a.n-b.n);
 keep.forEach((t,i)=>{const s=slots[i];t.n=i+1;t.x=s.x;t.y=s.y;t.kind=s.kind;t.side=s.side;t.ring=s.ring;t.tu=Date.now();
  if(t.kind==='sq'&&!t.seats)t.seats=10});
 ev.plan=plan;ev.tcount=n;return ev}
/* شماره‌گذاری مجدد بر اساس فاصله تا میدان رقص (بعد از جابجایی دستی) */
function renumber(ev){const p=ev.plan,L=live(ev);
 L.sort((a,b)=>(a.kind==='sq'?0:1)-(b.kind==='sq'?0:1)||(a.kind==='sq'?(b.x-a.x):0)||Math.round(dist(a,p)/(PITCH/2))-Math.round(dist(b,p)/(PITCH/2))||a.y-b.y||b.x-a.x);
 L.forEach((t,i)=>{t.n=i+1;t.tu=Date.now()})}
/* ---- رسم ---- */
function rr(x,a,b,w,h,r){x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()}
function chairs(x,t,col,filled){const n=t.seats|0,g=t.guests|0;
 for(let i=0;i<n;i++){let px,py;
  if(t.kind==='sq'){const h=SQ/2+11,per=8*h,u=(i+.5)/n*per;let s=u/(2*h);
   if(s<1){px=t.x-h+u;py=t.y-h}else if(s<2){px=t.x+h;py=t.y-h+(u-2*h)}else if(s<3){px=t.x+h-(u-4*h);py=t.y+h}else{px=t.x-h;py=t.y+h-(u-6*h)}}
  else{const a=-Math.PI/2+i/n*2*Math.PI;px=t.x+Math.cos(a)*(TR+10);py=t.y+Math.sin(a)*(TR+10)}
  x.beginPath();x.arc(px,py,CH,0,7);x.fillStyle=filled&&i<g?col:'#fff';x.fill();x.lineWidth=2;x.strokeStyle=col;x.stroke()}}
function txt(x,s,px,py,sz,w,col){x.font=w+' '+sz+'px '+FONT;x.fillStyle=col;x.fillText(s,px,py)}
/* o: {pub:true (بدون نام خانواده), sel:id, hi:id, drag:bool, stats:{tid:{ent,guests}}} */
function draw(x,ev,o){o=o||{};const p=ev.plan;if(!p)return;
 x.save();x.direction='rtl';x.textAlign='center';x.textBaseline='middle';
 const bg=x.createLinearGradient(0,0,0,p.H);bg.addColorStop(0,'#fffaf4');bg.addColorStop(1,'#f6ece4');x.fillStyle=bg;x.fillRect(0,0,p.W,p.H);
 x.strokeStyle='#e7d3b4';x.lineWidth=3;rr(x,10,10,p.W-20,p.H-20,28);x.stroke();
 /* جایگاه عروس و داماد */
 const s=p.stage,sg=x.createLinearGradient(s.x,s.y,s.x,s.y+s.h);sg.addColorStop(0,'#fde7ef');sg.addColorStop(1,'#f8c9da');
 rr(x,s.x,s.y,s.w,s.h,26);x.fillStyle=sg;x.fill();x.lineWidth=3;x.strokeStyle='#c9496f';x.stroke();
 txt(x,'♥  جایگاه عروس و داماد  ♥',p.cx,s.y+s.h/2,30,'bold','#9d2449');
 /* میدان رقص */
 const fg=x.createRadialGradient(p.cx,p.cy,10,p.cx,p.cy,p.R);fg.addColorStop(0,'#fff6e0');fg.addColorStop(1,'#f3dca8');
 x.beginPath();x.arc(p.cx,p.cy,p.R,0,7);x.fillStyle=fg;x.fill();x.lineWidth=4;x.strokeStyle='#c9a24a';x.stroke();
 x.beginPath();x.arc(p.cx,p.cy,p.R-16,0,7);x.setLineDash([6,8]);x.lineWidth=2;x.strokeStyle='#d9bd7a';x.stroke();x.setLineDash([]);
 txt(x,'میدان رقص',p.cx,p.cy-12,40,'bold','#8a6a1f');txt(x,'♪ ♫ ♪',p.cx,p.cy+34,28,'normal','#b89541');
 /* ورودی */
 txt(x,'▲  ورودی تالار',p.door.x,p.door.y,26,'bold','#7a6a58');
 /* میزها */
 const L=live(ev).slice().sort((a,b)=>a.n-b.n);
 for(const t of L){const vip=isVip(t,p),reg=!!t.fam,col=t.kind==='sq'?'#b8860b':(vip?'#c58a00':'#2f7d79');
  const sel=o.sel===t.id,hi=o.hi===t.id;
  if(hi){x.beginPath();x.arc(t.x,t.y,TR+34,0,7);x.fillStyle='rgba(225,29,72,.18)';x.fill();x.lineWidth=5;x.strokeStyle='#e11d48';x.stroke()}
  if(sel){x.beginPath();x.arc(t.x,t.y,TR+28,0,7);x.fillStyle='rgba(37,99,235,.15)';x.fill();x.lineWidth=4;x.strokeStyle='#2563eb';x.stroke()}
  chairs(x,t,col,reg);
  const fill=reg?(t.kind==='sq'||vip?'#fff1c9':'#d9f1ee'):'#ffffff';
  if(t.kind==='sq'){rr(x,t.x-SQ/2,t.y-SQ/2,SQ,SQ,12);x.fillStyle=fill;x.fill();x.lineWidth=5;x.strokeStyle=col;x.stroke()}
  else{x.beginPath();x.arc(t.x,t.y,TR,0,7);x.fillStyle=fill;x.fill();x.lineWidth=4;x.strokeStyle=col;x.stroke()}
  txt(x,toFa(t.n),t.x,t.y-(vip&&t.kind==='rd'?4:0),t.kind==='sq'?40:30,'bold','#222');
  if(vip){const lab=t.kind==='sq'?(t.side==='R'?'VIP عروس':'VIP داماد'):'VIP';const w=x.measureText(lab).width;
   if(t.kind==='sq'){txt(x,lab,t.x,t.y+27,19,'bold','#8a6200')}else{txt(x,lab,t.x,t.y+16,15,'bold','#8a6200')}}
  if(!o.pub&&reg){x.font='bold 17px '+FONT;let nm=t.fam.ln||t.fam.fn;txt(x,nm,t.x,t.y+TR+CH*2+22+(t.kind==='sq'?12:0),17,'bold','#333')}
  if(o.stats&&o.stats[t.id]){const st=o.stats[t.id],g=t.guests|0;const okc=st.ent>=g&&g>0?'#15803d':(st.ent>0?'#d97706':'#9ca3af');
   txt(x,toFa(st.ent)+'/'+toFa(g),t.x,t.y-TR-CH*2-20-(t.kind==='sq'?12:0),19,'bold',okc)}}
 x.restore()}
function hit(ev,px,py){const p=ev.plan;let best=null,bd=1e9;
 for(const t of live(ev)){const r=t.kind==='sq'?SQ/2+22:TR+22,d=t.kind==='sq'?Math.max(Math.abs(px-t.x),Math.abs(py-t.y)):Math.hypot(px-t.x,py-t.y);
  if(d<=r&&d<bd){bd=d;best=t}}return best}
return{computeSlots,applyLayout,renumber,draw,hit,isVip,live,FONT,toFa,consts:{FR,TR,SQ,CH,SP,R0,PITCH}}})();
if(typeof module!=='undefined')module.exports=HP;
