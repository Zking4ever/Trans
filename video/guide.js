// The step-by-step guide that continues from the filmed phone in Redeemed-guide.mp4. Vertical, 1080 x 1920.
// It opens on guide-joined.jpg, the last filmed frame, with the drawn phone lying exactly over the real one.
const DUR=36.5,W=710,H=1516,Z=1.75;
const LIGHT='radial-gradient(900px 700px at 10% 92%,rgba(90,96,222,.40),transparent),radial-gradient(1000px 800px at 95% 100%,rgba(126,131,235,.32),transparent),linear-gradient(#FCFCFF,#E9EAFB)';
const EN='Yes. It is for every people and every language.',AM='አዎ። ለሁሉም ሕዝብ እና ለሁሉም ቋንቋ ነው።',OM='Eeyyee. Saba hundaaf, afaan hundaafis.',OQ='Gaaffii tokko gaafachuu nan danda’aa?',EQ='May I ask a question?',AQ='አንድ ጥያቄ መጠየቅ እችላለሁ?';
const HOST='Zuriaselam Manza',CODE='ggq-fspi-fpx',FILM=[[205,225],[848,165],[1000,1590],[372,1675]];
const sz=n=>`font-size:${n}px`,PU=';color:#393DB4';
const stat=`<div class="row" style="height:36px;padding:0 22px;justify-content:space-between;font-size:13px;font-weight:600"><span>2:35 PM</span><span class="row" style="gap:4px">${ic('signal_cellular_alt',sz(15))}${ic('wifi',sz(15))}${ic('battery_full',sz(15))}</span></div>`;
const hdr=(sp,right='')=>stat+`<div class="q row" style="top:42px;height:44px;gap:10px">${MARK.replace('<svg','<svg style="height:28px"')}<span class="row st" style="gap:7px;padding:6px 12px;border-radius:99px;font-size:13px;white-space:nowrap"><i style="width:8px;height:8px;border-radius:9px"></i><b style="font-weight:500"></b></span><span style="flex:1"></span>${ic('language',sz(23))}<span>EN</span>${right}</div>
<div class="q row" style="top:92px;height:44px;justify-content:space-between"><div><div class="sp">${sp}</div><small>${CODE} &nbsp; <span class="tm"></span></small></div><div class="row ab" style="height:42px;border:1px solid #CFCFCF;border-radius:99px;background:#fff;font-size:17px"><span style="width:44px;text-align:center">A−</span><span style="width:44px;text-align:center">A+</span></div></div>`;
const box=(cls,top,h,icon,title,body)=>`<div class="bx ${cls}" style="top:${top}px;height:${h}px">${title?`<div class="t">${ic(icon,sz(20)+PU)}${title}<small class="bl" style="margin-left:auto"></small></div>`:''}${body}</div>`;
const words=s=>capt(s);
const setSt=(ph,live,txt)=>{const e=ph.querySelector('.st');e.style.background=live?'#FFDAD6':'#fff';e.style.color=live?'#93000A':'#4D4D4D';e.firstChild.style.background=live?'#BA1A1A':'#757575';e.lastChild.textContent=txt};
const setTm=(ph,s)=>{s=Math.max(0,Math.floor(s));ph.querySelector('.tm').textContent=`00:00:${String(s).padStart(2,'0')}`};
const phone=(p,html)=>{const e=mk(p,'ph',`<div class="scr">${html}</div>`);e.s=e.firstChild;e.q=s=>e.querySelector(s);return e};
const btn=(e,icon,label,css='',fill)=>{const key=icon+label+css;if(e.K!==key){e.K=key;e.innerHTML=ic(icon,sz(24)+(fill?";font-variation-settings:'FILL' 1":''))+`<span>${label}</span>`;e.style.cssText=css}};
const INK='background:#0A0A0A;color:#fff;border-color:#0A0A0A;',RED='background:#BA1A1A;color:#fff;border-color:#BA1A1A;',YEL='background:#FEF7E0;color:#7A4100;border-color:#7A4100;',TINT='background:#E3E5FB;color:#23267F;border-color:#E3E5FB;';
const sheet=(cls,title,body)=>`<div class="sh ${cls}"><div><div class="row" style="height:46px;justify-content:space-between;font-size:20px;font-weight:600">${title}${ic('close',sz(24))}</div>${body}</div></div>`;
const slide=(e,p)=>{e.style.visibility=p>.003?'visible':'hidden';e.style.background=`rgba(0,0,0,${.4*p})`;e.firstChild.style.transform=`translateY(${(1-p)*100}%)`};
// the finger: moves between points, and each tap draws a ring
const finger=p=>{const c=mk(p,'','<i style="position:absolute;left:-26px;top:-26px;width:52px;height:52px;border-radius:50%;background:rgba(57,61,180,.28);border:3px solid #393DB4;box-sizing:border-box"></i><div style="position:absolute;left:-11px;top:-3px">'+HAND.replace('width="150"','width="40"')+'</div>','position:absolute;z-index:9;transform-origin:0 0');c.R=c.firstChild;return c};
const point=(c,u,pts,taps,a,b)=>{const f=i=>k(u,...pts.map((p,j)=>[p[0],p[i]]));c.style.left=f(1)+'px';c.style.top=f(2)+'px';let r=0;for(const t of taps)if(u>t&&u<t+.6)r=(u-t)/.6;c.R.style.opacity=r?1-r:0;c.R.style.transform=`scale(${.3+r*1.3})`;const d=taps.reduce((m,t)=>Math.max(m,1-Math.abs(u-t)/.16),0);c.lastChild.style.transform=`scale(${1-.17*clamp(d)})`;c.style.opacity=seg(u,a,a+.3)*(1-seg(u,b-.3,b))};
const at=(e,x,y,s,ry=0,rx=0,rz=0,o=1,b=0)=>{e.style.transform=`translate(${x}px,${y}px) perspective(2600px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${s}) translate(${-W/2}px,${-H/2}px)`;e.style.opacity=o;e.style.visibility=o<.004?'hidden':'visible';e.style.filter=b>.2?`blur(${b}px)`:'none'};
// maps the drawn screen onto any four corners
const quad=(e,q)=>{const x0=14,y0=14,w=W-28,h=H-28,[[ax,ay],[bx,by],[cx,cy],[dx,dy]]=q,d1=bx-cx,d2=dx-cx,s1=ax-bx+cx-dx,e1=by-cy,e2=dy-cy,s2=ay-by+cy-dy,D=d1*e2-d2*e1,g=(s1*e2-d2*s2)/D,i=(d1*s2-s1*e1)/D,a=(bx-ax+g*bx)/w,b=(dx-ax+i*dx)/h,c=(by-ay+g*by)/w,d=(dy-ay+i*dy)/h,G=g/w,I=i/h;e.style.transform=`matrix3d(${a},${c},0,${G},${b},${d},0,${I},0,0,1,0,${ax},${ay},0,1) translate(${-x0}px,${-y0}px)`};
const mid=(fx,fy,cx,cy,s)=>[cx-(14+fx*Z-W/2)*s,cy-(14+fy*Z-H/2)*s,s];

scene(0,DUR,el=>{
 el.style.background=LIGHT;const film=mk(el,'','','position:absolute;inset:-60px;background:url(guide-joined.jpg) 60px 60px/1080px 1920px no-repeat');
 const rip=[0,1,2].map(()=>mk(el,'a','','width:300px;height:300px;border-radius:50%;border:6px solid rgba(57,61,180,.55)'));
 // ---- the listener's phone
 const L=phone(el,hdr(`Speaker: ${HOST}`)+`<div class="lang"><small class="q" style="top:146px">Language</small><div class="q row fld" style="top:168px;height:50px;border:1px solid #CFCFCF;border-radius:12px;background:#F6F6F6;padding:0 14px;gap:10px;font-size:15.5px">${ic('translate',sz(21)+PU)}<span class="lv"></span>${ic('expand_more','margin-left:auto;color:#4D4D4D')}</div></div>
 <div class="q row nt" style="top:230px;min-height:54px;background:#FEF7E0;color:#7A4100;border-radius:12px;padding:8px 14px;font-size:14px;line-height:1.35">The host gave you the microphone. Turn it on to speak.</div>`
 +box('b1x',232,186,'record_voice_over','Original speech',`<div class="c none" style="color:#4D4D4D;font-size:17px">Captions will appear here.</div><div class="c o1">${words(EN)}</div>`)
 +`<div class="grip" style="position:absolute;left:171px;top:428px;width:48px;height:5px;border-radius:3px;background:#757575"></div>`
 +box('b2x',442,310,'translate','Translation',`<div class="c wait" style="color:#4D4D4D">Translating…</div><div class="c t1">${words(OM)}</div>`)
 +box('b3x',296,456,'record_voice_over','Original speech',`<div class="c"><small style="color:#393DB4">${HOST}</small><div>${EN}</div><small class="me" style="color:#393DB4;display:block;margin-top:12px">Chaltu</small><div class="o2" style="font-size:24px">${words(OQ)}</div></div>`)
 +`<div class="q row" style="top:766px;gap:6px"><div class="dk d1"></div><div class="dk d2"></div><div class="dk d4"></div><div class="dk d3"></div></div>`
 +sheet('s1','Language',['English','Amharic (አማርኛ)','Afaan Oromo (Afaan Oromoo)','Sidama (Sidaamu Afoo)','Tigrinya (ትግርኛ)','Somali (Soomaali)','Swahili (Kiswahili)'].map((x,i)=>`<div class="op n${i}"><span style="flex:1">${x}</span><span class="ck">${ic('check',sz(22))}</span></div>`).join(''))
 +sheet('s2','Sign in to raise your hand',`<div style="color:#4D4D4D;font-weight:400;line-height:1.45;margin:4px 0 14px">You can keep listening without an account. To speak, sign in with Google and you will come straight back here.</div><div class="b1" style="background:#0A0A0A;color:#fff">${ic('login',sz(22))}Sign in</div><div class="b1" style="border:1px solid #CFCFCF;margin-top:12px">Cancel</div>`)
 +`<div class="load" style="position:absolute;inset:0;background:#fff;z-index:7;display:grid;place-items:center;align-content:center;gap:20px">${MARK.replace('<svg','<svg style="height:96px"')}<span style="color:#4D4D4D">Signing in with Google…</span></div>`);
 const c1=finger(L.s);
 // ---- the host's phone
 const G=phone(el,hdr(`${HOST} · English`,`<span style="width:42px;height:42px;border-radius:50%;background:#E3E5FB;color:#23267F;display:grid;place-items:center">${ic('share',sz(21))}</span>`)
 +`<div class="q ask" style="top:146px;background:#FEF7E0;border-radius:12px;padding:10px"><div class="row" style="gap:10px"><span style="width:38px;height:38px;border-radius:50%;background:#E3E5FB;color:#23267F;display:grid;place-items:center">C</span><div style="flex:1">Chaltu<br><small>Wants to speak · Afaan Oromo</small></div>${ic('close',sz(22))}</div><div class="b1 let" style="height:44px;margin-top:8px;border:1px solid #7A4100;color:#7A4100">${ic('front_hand',sz(21))}Let speak</div></div>`
 +`<div class="bx hb" style="top:266px;height:486px"><div class="c h1">${EN}</div><div class="c h2"><small style="color:#393DB4">${HOST}</small><div>${EN}</div><small style="color:#393DB4;display:block;margin-top:14px">Chaltu</small><div style="color:#4D4D4D">${OQ}</div><div class="hq" style="font-size:27px">${words(EQ)}</div></div><div class="row" style="position:absolute;left:0;right:0;bottom:0;height:46px;border-top:1px solid #CFCFCF;padding:0 16px;gap:12px;background:#fff">${bars([8,14,22,16,24,12,18,9].map(x=>x),3,3,x=>x>15?'#393DB4':'#0A0A0A')}<small class="hf"></small></div></div>
 <div class="q row" style="top:766px;gap:6px"><div class="dk g1"></div><div class="dk g2" style="flex:1.5"></div><div class="dk g3"></div><div class="dk g4"></div></div>`);
 const c2=finger(G.s);
 // ---- another listener, in Amharic
 const A=phone(el,hdr('Speaker: Chaltu')+`<small class="q" style="top:146px">Language</small><div class="q row" style="top:168px;height:50px;border:1px solid #CFCFCF;border-radius:12px;background:#F6F6F6;padding:0 14px;gap:10px;font-size:15.5px">${ic('translate',sz(21)+PU)}Amharic (አማርኛ)${ic('expand_more','margin-left:auto;color:#4D4D4D')}</div>`
 +box('x1',232,186,'record_voice_over','Original speech',`<div class="c"><small style="color:#393DB4">Chaltu</small><div>${OQ}</div></div>`)+box('x2',442,310,'translate','Translation',`<div class="c"><small style="color:#393DB4">Chaltu</small><div class="aq" style="font-size:27px">${words(AQ)}</div></div>`)
 +`<div class="q row" style="top:766px;gap:6px"><div class="dk a1"></div><div class="dk a2"></div><div class="dk a3"></div></div>`);
 A.q('.x1 .bl').textContent='Afaan Oromo';A.q('.x2 .bl').textContent='Amharic';btn(A.q('.a1'),'headset','Listening',INK);btn(A.q('.a2'),'front_hand','Raise hand','',1);btn(A.q('.a3'),'logout','Leave',RED);
 // ---- captions for each step
 const veil=mk(el,'','','position:absolute;left:0;right:0;top:0;height:400px;background:linear-gradient(#FCFCFF 74%,rgba(252,252,255,0));z-index:4');
 const ST=[['check','You’re in',-1,1.75],[5,'Choose your language',1.95,5.45],[6,'Read it live',5.65,10.75],[7,'Tap Listen',10.95,14.3],[8,'Raise your hand',14.5,19.95],[9,'The host lets you speak',20.15,23.95],[10,'Turn on your mic',24.15,28.75],['check','Everyone understands',28.95,33]].map(([n,x,a,b])=>[mk(el,'a row pill',`<span>${n==='check'?ic('check','font-size:60px'):n}</span>${x}`,'z-index:5'+(x.length>20?';font-size:56px':'')),a,b]);
 const SB=[['Tap Language and pick yours',2.2,5.35],['The speaker talks. You read it in your language.',5.9,8.75],['Tap A+ to make the text bigger',8.95,10.65],['Now you also hear the translation',11.2,14.2],['Want to ask something? Tap Raise hand',14.75,16.0],['Only speaking needs an account',16.15,18.3],['Now the host sees your hand',18.5,19.85],['This is the host’s phone',20.4,21.85],['One tap gives you the microphone',22.0,23.85],['Speak in your own language',24.4,28.65],['Each person gets it in their own language',29.2,33]].map(([x,a,b])=>[mk(el,'a sub',x,'z-index:5'),a,b]);
 const E=mk(el,'','',`position:absolute;inset:0;z-index:8;background:${LIGHT}`),m=logoCard(E,300),n=mk(E,'a','Redeemed','font:700 150px Outfit;letter-spacing:-2px'),t=mk(E,'a','One Gospel. Every Voice.','font:500 58px Outfit;color:#393DB4;white-space:nowrap'),bb=mk(E,'a btn',`${ic('language','font-size:44px')}redeemed.pro.et`,'font:600 46px Outfit;padding:26px 52px');
 const press=(e,u,...ts)=>{e.style.transform=`scale(${1-.07*clamp(ts.reduce((m,t)=>Math.max(m,1-Math.abs(u-t-.05)/.15),0))})`};
 return u=>{
  // the filmed room fades away behind the phone
  const go=seg(u,.45,1.5);film.style.opacity=1-seg(u,.6,1.7);film.style.visibility=u>1.7?'hidden':'visible';film.style.transform=`scale(${1+go*.14})`;film.style.filter=go>.01?`blur(${go*26}px)`:'none';veil.style.opacity=seg(u,.9,1.7);
  ST.forEach(([e,a,b],i)=>{const p=i?seg(u,a,a+.4,out):1,q=seg(u,b,b+.22);P(e,{y:i?-815+(1-p)*36-q*30:k(u,[.45,-700],[1.4,-815]),o:p*(1-q),s:i?.94+.06*p:1})});
  SB.forEach(([e,a,b])=>{const p=seg(u,a,a+.4,out),q=seg(u,b,b+.2);P(e,{y:-683+(1-p)*24,o:p*(1-q)})});
  // ---- listener state
  const om=u>4.32,live=u>5.75,on=u>12.2,up=u>18.95,mine=u>24.1,mic=u>25.55;
  setSt(L,live,live?'Live':'Waiting for the host to start');setTm(L,u-5.75);L.q('.sp').textContent=mine?'Speaker: Chaltu (you)':`Speaker: ${HOST}`;
  L.q('.lv').textContent=om?'Afaan Oromo (Afaan Oromoo)':'Amharic (አማርኛ)';L.q('.b2x .bl').textContent=om?'Afaan Oromo':'Amharic';L.q('.b1x .bl').textContent='English';L.q('.b3x .bl').textContent='Afaan Oromo';
  for(const c of['.b1x','.b2x','.grip'])L.q(c).style.display=mine?'none':'block';L.q('.b3x').style.display=mine?'block':'none';
  const nt=mine&&!mic;L.q('.nt').style.display=nt?'flex':'none';const nb=k(u,[25.55,296],[25.8,232]);L.q('.b3x').style.top=nb+'px';L.q('.b3x').style.height=752-nb+'px';
  L.q('.none').style.display=u>6.1?'none':'block';L.q('.o1').style.display=u>6.1?'block':'none';speak(L.q('.o1'),u,6.1,1.5,0);
  L.q('.wait').style.display=u>7.2&&u<7.75?'block':'none';L.q('.t1').style.display=u>=7.75?'block':'none';speak(L.q('.t1'),u,7.75,.55,0);
  const fs=k(u,[9.75,19],[9.95,24],[10.3,24]);L.q('.o1').style.fontSize=L.q('.t1').style.fontSize=(u>10.15?k(u,[10.15,24],[10.35,28]):fs)+'px';
  L.q('.me').style.opacity=u>25.9?1:0;speak(L.q('.o2'),u,25.95,1.3,0);
  btn(L.q('.d1'),on?'headset':'headset_off',on?'Listening':'Listen',on?INK:'');btn(L.q('.d3'),'logout','Leave',RED);
  mine?btn(L.q('.d2'),mic?'mic':'mic_off',mic?'Mic on':'Mic off',mic?INK:TINT):btn(L.q('.d2'),'front_hand',up?'Hand raised':'Raise hand',up?YEL:'',1);btn(L.q('.d4'),'check','Done speaking',mine?'':'display:none');
  press(L.q('.fld'),u,2.9);press(L.q('.d1'),u,12.15);press(L.q('.d2'),u,15.55,18.9,25.5);press(L.q('.s2 .b1'),u,17.0);press(L.q('.ab'),u,9.7,10.1);
  slide(L.q('.s1'),seg(u,2.98,3.35,out)*(1-seg(u,4.4,4.7)));slide(L.q('.s2'),seg(u,15.63,16,out)*(1-seg(u,17.08,17.3)));
  [0,1,2,3,4,5,6].forEach(i=>{const s=i===(om?2:1),e=L.q(".n"+i);e.style.background=s?'#E3E5FB':'none';e.style.color=s?'#23267F':'inherit';e.querySelector('.ck').style.opacity=s?1:0});
  const ld=seg(u,17.08,17.25)*(1-seg(u,18.0,18.25));L.q('.load').style.opacity=ld;L.q('.load').style.visibility=ld>.003?'visible':'hidden';
  point(c1,u,[[1.9,300,520],[2.7,215,194],[3.3,215,194],[4.1,200,594],[4.8,240,620],[8.9,330,420],[9.55,352,116],[10.5,352,116],[11.2,300,560],[12,62,800],[13.6,80,690],[14.7,150,690],[15.35,194,800],[16,194,800],[16.8,195,742],[17.9,195,742],[18.6,194,800],[19.2,194,800],[24.4,240,640],[25.25,149,800],[26.3,190,690]],[2.9,4.25,9.7,10.1,12.15,15.55,17.0,18.9,25.5],1.95,0);
  c1.style.opacity=Math.max(...[[2.0,5.2],[8.95,10.8],[11.1,13.4],[14.6,19.7],[24.35,26.3]].map(([a,b])=>seg(u,a,a+.3)*(1-seg(u,b-.3,b))));
  // ---- host state
  const gave=u>22.65,said=u>28.9;setSt(G,true,gave?'Chaltu has the mic':'Broadcasting live');setTm(G,u-5.75);G.q('.sp').textContent=gave?'Chaltu · Afaan Oromo':`${HOST} · English`;
  const cd=seg(u,20.75,21.15,out)*(1-seg(u,22.65,22.9)),ask=G.q('.ask');ask.style.opacity=cd;ask.style.transform=`translateY(${(1-cd)*-24}px)`;const hy=146+cd*120;G.q('.hb').style.top=hy+'px';G.q('.hb').style.height=752-hy+'px';
  G.q('.h1').style.display=said?'none':'block';G.q('.h2').style.display=said?'block':'none';speak(G.q('.hq'),u,29.7,.6,0);G.q('.hf').textContent=said||!gave?'Listening…':'Waiting for Chaltu to turn on the microphone…';wave(G,u,gave&&!said?.1:1);
  btn(G.q('.g1'),'group','3');btn(G.q('.g2'),gave?'undo':'pause',gave?'Take the mic back':'Pause','flex:1.6;'+INK);btn(G.q('.g3'),'tune','Settings');btn(G.q('.g4'),'stop','Stop session','flex:1.3;'+RED);
  press(G.q('.let'),u,22.5);point(c2,u,[[21.2,280,520],[22.2,215,222],[22.9,215,222]],[22.5],21.2,23.4);
  setSt(A,true,'Live');setTm(A,u-5.75);speak(A.q('.aq'),u,30.0,.6,0);
  // ---- camera: which part of the phone (fx, fy) sits where on the picture, and how close
  const C=[[1.5,195,425,540,1130,1],[2.2,195,425,540,1130,1],[2.9,195,300,540,1010,1.18],[3.7,195,640,540,1290,1.22],[4.5,195,640,540,1290,1.22],[5.3,195,300,540,1000,1.2],[5.9,195,425,540,1130,1],[7.2,195,425,540,1130,1.02],[8.9,195,500,540,1180,1.16],[9.5,195,330,540,1010,1.18],[10.8,195,400,540,1080,1.14],[11.7,195,660,540,1260,1.42],[13.7,195,650,540,1260,1.46],[14.9,195,660,540,1260,1.3],[17.2,195,620,540,1240,1.24],[18.5,195,660,540,1260,1.34],[19.8,195,640,540,1250,1.3],[20.3,195,425,540,1130,1],[24.3,195,425,540,1130,1],[25.1,195,640,540,1260,1.28],[25.8,195,560,540,1230,1.2],[26.6,195,330,540,1040,1.2],[28.4,195,340,540,1040,1.24],[29.1,195,425,540,1130,1]].map(c=>[c[0],...mid(c[1],c[2],c[3],c[4],c[5])]);
  const g=i=>k(u,...C.map(c=>[c[0],c[i]])),sway=Math.sin(u*.9)*1.6;
  const away=seg(u,20.0,20.7)*(1-seg(u,23.75,24.4)),fin=seg(u,28.75,29.5);
  if(u<1.5){const p=seg(u,.45,1.5),s=(x,y)=>[540-W/2+x,1130-H/2+y],T=[s(14,14),s(W-14,14),s(W-14,H-14),s(14,H-14)];quad(L,FILM.map((f,i)=>f.map((v,j)=>v+(T[i][j]-v)*p)));L.style.opacity=seg(u,.0,.4);L.style.visibility='visible';L.style.filter='none'}
  else at(L,g(1)-away*1000-fin*1100,g(2),g(3),sway*seg(u,1.5,2.5)*(1-away)+away*-28,0,0,1-seg(u,29.2,29.5));
  const gin=seg(u,20.05,20.8),gout=seg(u,23.7,24.3);
  const gz=k(u,[21.2,1],[22.0,1.24],[22.95,1.24],[23.5,1]),gm=mid(195,k(u,[21.2,425],[22,250],[22.95,250],[23.5,425]),540,k(u,[21.2,1130],[22,930],[22.95,930],[23.5,1130]),gz);
  if(u<26)at(G,gm[0]+(1-gin)*1000+gout*1000,gm[1],gz,(1-gin)*28+gout*28+sway*.7,0,0,u>19.9&&u<24.4?1:0);
  else{const p=seg(u,28.85,29.65,out);at(G,290-(1-p)*700,1130+Math.sin(u*1.1)*8,.7,9,0,-1.5,p)}
  {const p=seg(u,29.0,29.8,out);at(A,795+(1-p)*700,1150+Math.cos(u*1.1)*8,.7,-9,0,1.5,p)}
  rip.forEach((r,i)=>{const p=((u-12.3+i*.5)%1.5)/1.5;const s=g(3);P(r,{x:g(1)+(14+68*Z-W/2)*s-540,y:g(2)+(14+801*Z-H/2)*s-960,s:.7+p*3.2,o:u>12.3&&u<14?(1-p)*.8*(1-seg(u,13.7,14)):0});r.style.zIndex=3});
  const ez=seg(u,33.0,33.45);E.style.opacity=ez;E.style.visibility=ez>.003?'visible':'hidden';const v=u-33.1,f=(e,a,y,o={})=>{const p=seg(v,a,a+.6,out);P(e,{y:y+(1-p)*60,o:p,b:(1-p)*14,...o})};f(m,.15,-290,{s:.7+.3*seg(v,.15,.8,back)});f(n,.35,0);f(t,.6,130);f(bb,.95,330);
 }});
