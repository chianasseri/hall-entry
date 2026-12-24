/* hplan.js — چیدمان خودکار میزها + رسم نقشه‌ی مراسم (ادمین، مشتری)
   عروسی: ۲ میز VIP مربعی ؛ تولد و ختم: ۱ میز VIP مربعی. میزهای دیگر روی حلقه‌های دور میدان (چپ و راست). */
const HP=(()=>{
const FR=170,TR=36,SQ=96,CH=7,SP=116,R0=260,PITCH=116,PHM=70*Math.PI/180,TOP=210;
const FONT='Vazirmatn,"Noto Sans Arabic","Noto Naskh Arabic",Tahoma,"DejaVu Sans",Arial,sans-serif';
const toFa=s=>String(s).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
const KI={wedding:{stage:'♥  جایگاه عروس و داماد  ♥',floor:'میدان رقص',note:'♪ ♫ ♪',sq:2},birthday:{stage:'جایگاه جشن',floor:'میدان رقص',note:'♪ ♫ ♪',sq:1},funeral:{stage:'جایگاه مراسم',floor:'فضای مراسم',note:'',sq:1}};
const kinfo=ev=>KI[ev&&ev.kind]||KI.wedding;
function perRing(k){const R=R0+k*PITCH;return Math.floor(R*2*PHM/SP)+1}
function computeSlots(n,vipRings,nSq){nSq=nSq||2;n=Math.max(nSq,n|0);vipRings=vipRings==null?1:vipRings;
 const m=n-nSq,rings=[];let left=m,k=0;
 while(left>0){const cap=perRing(k)*2,c=Math.min(cap,left);rings.push(c);left-=c;k++}
 const kmax=Math.max(0,rings.length-1),Rmax=R0+kmax*PITCH;
 const ext=Math.max(Rmax*Math.sin(PHM)+TR+CH*2+30,FR+60);
 const cx=Math.max(Rmax+TR+CH*2+50,400),W=Math.round(cx*2),cy=Math.round(TOP+ext),H=Math.round(cy+ext+90);
 const plan={W,H,cx,cy,R:FR,stage:{x:cx-170,y:36,w:340,h:92},door:{x:cx,y:H-34},vipRings:vipRings};
 const slots=[{x:W-SQ/2-46,y:158,kind:'sq',ring:-1,side:'R'}];if(nSq>1)slots.push({x:SQ/2+46,y:158,kind:'sq',ring:-1,side:'L'});
 rings.forEach((c,ki)=>{const R=R0+ki*PITCH,qR=Math.ceil(c/2),qL=c-qR,arr=[];
  [['R',qR,1],['L',qL,-1]].forEach(([side,q,sg])=>{if(!q)return;
   const step=q>1?Math.min(1.35*SP/R,2*PHM/(q-1)):0;
   for(let i=0;i<q;i++){const a=(i-(q-1)/2)*step;arr.push({x:cx+sg*R*Math.cos(a),y:cy+R*Math.sin(a),kind:'rd',ring:ki,side})}});
  arr.sort((a,b)=>a.y-b.y||(a.side==='R'?-1:1));arr.forEach(s=>slots.push(s))});
 slots.forEach(s=>{s.x=Math.round(s.x);s.y=Math.round(s.y)});
 return{plan,slots}}
const dist=(t,p)=>Math.hypot(t.x-p.cx,t.y-p.cy);
function isVip(t,p){if(t.kind==='sq')return true;return(p.vipRings||0)>0&&dist(t,p)<=R0+((p.vipRings||0)-1)*PITCH+30}
const live=ev=>(ev.tables||[]).filter(t=>!t.del);
function applyLayout(ev,n,uid){const nSq=kinfo(ev).sq;n=Math.max(nSq,n|0);const L=live(ev).sort((a,b)=>a.n-b.n);
 if(n<L.length){const extra=L.length-n,cand=L.filter(t=>!t.fam&&t.kind!=='sq').reverse();
  if(cand.length<extra)throw new Error('برای کم‌کردن میزها، باید '+toFa(extra)+' میز خالی (بدون خانواده) وجود داشته باشد.');
  cand.slice(0,extra).forEach(t=>{t.del=1;t.tu=Date.now()})}
 const keep=live(ev).sort((a,b)=>a.n-b.n);
 while(keep.length<n){const t={id:uid(),n:0,x:0,y:0,kind:'rd',seats:ev.seats||8,guests:0,fam:null,rel:'',tu:Date.now()};ev.tables=(ev.tables||[]);ev.tables.push(t);keep.push(t)}
 const {plan,slots}=computeSlots(n,ev.vipRings!=null?ev.vipRings:1,nSq);
 keep.sort((a,b)=>(a.kind==='sq'?0:1)-(b.kind==='sq'?0:1)||a.n-b.n);
 keep.forEach((t,i)=>{const s=slots[i];t.n=i+1;t.x=s.x;t.y=s.y;t.kind=s.kind;t.side=s.side;t.ring=s.ring;t.tu=Date.now();if(t.kind==='sq'&&!t.seats)t.seats=10});
 ev.plan=plan;ev.tcount=n;return ev}
function renumber(ev){const p=ev.plan,L=live(ev);
 L.sort((a,b)=>(a.kind==='sq'?0:1)-(b.kind==='sq'?0:1)||(a.kind==='sq'?(b.x-a.x):0)||Math.round(dist(a,p)/(PITCH/2))-Math.round(dist(b,p)/(PITCH/2))||a.y-b.y||b.x-a.x);
 L.forEach((t,i)=>{t.n=i+1;t.tu=Date.now()})}
/* ---- رسم ---- */
const PAL={
 color:{bg0:'#fffaf4',bg1:'#f6ece4',frame:'#e7d3b4',stage0:'#fde7ef',stage1:'#f8c9da',stageS:'#c9496f',stageT:'#9d2449',floor0:'#fff6e0',floor1:'#f3dca8',floorS:'#c9a24a',floorD:'#d9bd7a',floorT:'#8a6a1f',floorT2:'#b89541',door:'#7a6a58',sq:'#b8860b',vip:'#c58a00',rd:'#2f7d79',regSq:'#fff1c9',regRd:'#d9f1ee',empty:'#ffffff',num:'#222',vipT:'#8a6200',name:'#333',lw:4},
 mono:{bg0:'#ffffff',bg1:'#ffffff',frame:'#000000',stage0:'#e4e4e4',stage1:'#e4e4e4',stageS:'#000000',stageT:'#000000',floor0:'#f3f3f3',floor1:'#f3f3f3',floorS:'#000000',floorD:'#777777',floorT:'#000000',floorT2:'#444444',door:'#222222',sq:'#000000',vip:'#000000',rd:'#000000',regSq:'#cfcfcf',regRd:'#e6e6e6',empty:'#ffffff',num:'#000000',vipT:'#000000',name:'#000000',lw:3}};
const pal=o=>o&&o.mono?PAL.mono:PAL.color;
function rr(x,a,b,w,h,r){x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()}
function chairs(x,t,col,filled,P){const n=t.seats|0,g=t.guests|0;
 for(let i=0;i<n;i++){let px,py;
  if(t.kind==='sq'){const h=SQ/2+11,per=8*h,u=(i+.5)/n*per;let s=u/(2*h);
   if(s<1){px=t.x-h+u;py=t.y-h}else if(s<2){px=t.x+h;py=t.y-h+(u-2*h)}else if(s<3){px=t.x+h-(u-4*h);py=t.y+h}else{px=t.x-h;py=t.y+h-(u-6*h)}}
  else{const a=-Math.PI/2+i/n*2*Math.PI;px=t.x+Math.cos(a)*(TR+10);py=t.y+Math.sin(a)*(TR+10)}
  x.beginPath();x.arc(px,py,CH,0,7);x.fillStyle=filled&&i<g?col:'#fff';x.fill();x.lineWidth=2;x.strokeStyle=col;x.stroke()}}
function txt(x,s,px,py,sz,w,col){x.font=w+' '+sz+'px '+FONT;x.fillStyle=col;x.fillText(s,px,py)}
function drawStatic(x,ev,P){const p=ev.plan,K=kinfo(ev);x.save();x.direction='rtl';x.textAlign='center';x.textBaseline='middle';
 const bg=x.createLinearGradient(0,0,0,p.H);bg.addColorStop(0,P.bg0);bg.addColorStop(1,P.bg1);x.fillStyle=bg;x.fillRect(0,0,p.W,p.H);
 x.strokeStyle=P.frame;x.lineWidth=3;rr(x,10,10,p.W-20,p.H-20,28);x.stroke();
 const s=p.stage,sg=x.createLinearGradient(s.x,s.y,s.x,s.y+s.h);sg.addColorStop(0,P.stage0);sg.addColorStop(1,P.stage1);
 rr(x,s.x,s.y,s.w,s.h,26);x.fillStyle=sg;x.fill();x.lineWidth=3;x.strokeStyle=P.stageS;x.stroke();txt(x,K.stage,p.cx,s.y+s.h/2,30,'bold',P.stageT);
 const fg=x.createRadialGradient(p.cx,p.cy,10,p.cx,p.cy,p.R);fg.addColorStop(0,P.floor0);fg.addColorStop(1,P.floor1);
 x.beginPath();x.arc(p.cx,p.cy,p.R,0,7);x.fillStyle=fg;x.fill();x.lineWidth=4;x.strokeStyle=P.floorS;x.stroke();
 x.beginPath();x.arc(p.cx,p.cy,p.R-16,0,7);x.setLineDash([6,8]);x.lineWidth=2;x.strokeStyle=P.floorD;x.stroke();x.setLineDash([]);
 txt(x,K.floor,p.cx,p.cy-(K.note?12:0),40,'bold',P.floorT);if(K.note)txt(x,K.note,p.cx,p.cy+34,28,'normal',P.floorT2);
 txt(x,'▲  ورودی تالار',p.door.x,p.door.y,26,'bold',P.door);x.restore()}
/* o: {mono, pub, sel, hi, stats:{tid:{ent}}} */
function drawTables(x,ev,P,o){o=o||{};const p=ev.plan;x.save();x.direction='rtl';x.textAlign='center';x.textBaseline='middle';
 const wed=(ev.kind||'wedding')==='wedding',L=live(ev).slice().sort((a,b)=>a.n-b.n);
 for(const t of L){const vip=isVip(t,p),reg=!!t.fam,col=t.kind==='sq'?P.sq:(vip?P.vip:P.rd);
  if(o.hi===t.id){x.beginPath();x.arc(t.x,t.y,TR+34,0,7);x.fillStyle='rgba(225,29,72,.18)';x.fill();x.lineWidth=5;x.strokeStyle='#e11d48';x.stroke()}
  if(o.sel===t.id){x.beginPath();x.arc(t.x,t.y,TR+28,0,7);x.fillStyle='rgba(37,99,235,.15)';x.fill();x.lineWidth=4;x.strokeStyle='#2563eb';x.stroke()}
  chairs(x,t,col,reg,P);
  const fill=reg?(t.kind==='sq'||vip?P.regSq:P.regRd):P.empty,lw=P.lw+(vip&&P===PAL.mono?3:0);
  if(t.kind==='sq'){rr(x,t.x-SQ/2,t.y-SQ/2,SQ,SQ,12);x.fillStyle=fill;x.fill();x.lineWidth=lw+1;x.strokeStyle=col;x.stroke()}
  else{x.beginPath();x.arc(t.x,t.y,TR,0,7);x.fillStyle=fill;x.fill();x.lineWidth=lw;x.strokeStyle=col;x.stroke()}
  txt(x,toFa(t.n),t.x,t.y-(vip&&t.kind==='rd'?4:0),t.kind==='sq'?40:30,'bold',P.num);
  if(vip){const lab=t.kind==='sq'?(wed?(t.side==='R'?'VIP عروس':'VIP داماد'):'VIP'):'VIP';if(t.kind==='sq')txt(x,lab,t.x,t.y+27,wed?16:19,'bold',P.vipT);else txt(x,lab,t.x,t.y+16,15,'bold',P.vipT)}
  if(!o.pub&&reg){txt(x,t.fam.ln||t.fam.fn,t.x,t.y+TR+CH*2+22+(t.kind==='sq'?12:0),17,'bold',P.name)}
  if(o.stats&&o.stats[t.id]){const st=o.stats[t.id],g=t.guests|0,okc=o.mono?'#000':(st.ent>=g&&g>0?'#15803d':(st.ent>0?'#d97706':'#9ca3af'));
   txt(x,toFa(st.ent)+'/'+toFa(g),t.x,t.y-TR-CH*2-20-(t.kind==='sq'?12:0),19,'bold',okc)}}
 x.restore()}
function draw(x,ev,o){if(!ev.plan)return;const P=pal(o);drawStatic(x,ev,P);drawTables(x,ev,P,o)}
/* رسم سریع روی canvas: لایه‌ی ثابت کش می‌شود، فقط میزها هر بار رسم می‌شوند. o: {scale,dpr,cache,...} */
function render(c,ev,o){const p=ev.plan;if(!p)return;const sc=o.scale||.4;let dpr=Math.min(o.dpr||1,2),bw=Math.round(p.W*sc*dpr),bh=Math.round(p.H*sc*dpr);
 const cap=Math.min(1,Math.sqrt(4e6/(bw*bh)),2800/Math.max(bw,bh));bw=Math.max(1,Math.round(bw*cap));bh=Math.max(1,Math.round(bh*cap));const k=bw/p.W;
 const cw=Math.round(p.W*sc)+'px',ch=Math.round(p.H*sc)+'px';if(c.style.width!==cw)c.style.width=cw;if(c.style.height!==ch)c.style.height=ch;if(c.width!==bw||c.height!==bh){c.width=bw;c.height=bh}
 const P=pal(o),cc=o.cache||(o.cache={}),key=[bw,bh,ev.kind,p.W,p.H,!!o.mono].join('|');
 if(cc.key!==key){const s=document.createElement('canvas');s.width=bw;s.height=bh;const sx=s.getContext('2d');sx.setTransform(k,0,0,k,0,0);drawStatic(sx,ev,P);cc.key=key;cc.cv=s}
 const x=c.getContext('2d');x.setTransform(1,0,0,1,0,0);x.drawImage(cc.cv,0,0);x.setTransform(k,0,0,k,0,0);drawTables(x,ev,P,o)}
function hit(ev,px,py){let best=null,bd=1e9;
 for(const t of live(ev)){const r=t.kind==='sq'?SQ/2+22:TR+22,d=t.kind==='sq'?Math.max(Math.abs(px-t.x),Math.abs(py-t.y)):Math.hypot(px-t.x,py-t.y);if(d<=r&&d<bd){bd=d;best=t}}return best}
return{computeSlots,applyLayout,renumber,draw,render,hit,isVip,live,kinfo,FONT,toFa,consts:{FR,TR,SQ,CH,SP,R0,PITCH}}})();
if(typeof module!=='undefined')module.exports=HP;
