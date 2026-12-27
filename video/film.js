const DUR=83;
/* A: the camera glides past tilted objects */
scene(0,10.05,p=>{
 const it=(wx,y,el,g)=>({wx,y,el,g});const G=()=>mk(p,'a glow','','width:900px;height:760px');
 const g1=G(),g2=G();
 const qr=mk(p,'a card',`<div style="font-size:26px;font-weight:600;text-align:center;margin-bottom:22px">Scan to join</div><div class="qr" style="width:270px;height:270px"></div><div style="font:500 26px Fira Code;text-align:center;margin-top:22px">abc-defg-hij</div>`,'padding:34px 42px');
 const spk=mk(p,'a card dark',`<div class="row lab" style="justify-content:space-between;margin-bottom:16px;color:#fff">Speaking English ${bars(SB.map(h=>h*2),4,5,()=>'#8C90EE')}</div><div class="cap" style="font-size:44px;line-height:62px">${capt('Today we learn about the *covenant.* God keeps his promise.','#A9ADFF')}</div>`,'width:760px;padding:36px 44px;box-shadow:0 30px 90px rgba(57,61,180,.35)');
 const wv=mk(p,'a',bars(PH.map(h=>h*2.6),19,17,pc));
 const w1=big(p,'One voice');
 const list=mk(p,'a','','width:760px;display:flex;flex-direction:column;gap:24px');
 const cs=[['አማርኛ','ዛሬ ስለ *ቃል* *ኪዳን* እንማራለን።'],['Afaan Oromoo','Har’a waa’ee *kakuu* baranna.'],['English','Today we learn about the *covenant.*']].map(r=>mk(list,'card',`<div class="lab">${r[0]}</div><div class="cap">${capt(r[1])}</div>`,'padding:24px 36px'));
 const w2=big(p,'every language');
 const pe=mk(p,'a card',`<div class="row" style="gap:16px;font-size:34px;margin-bottom:12px">${ic('group','font-size:44px;color:var(--p)')}Participants<b id="cnt" style="margin-left:auto;font-size:60px;color:var(--p)">3</b></div>${[['A','Abel','Amharic','#E3E5FB'],['C','Chaltu','Afaan Oromo','#FEF7E0'],['D','Dawit','Sidama','#E6F4EA']].map(r=>`<div class="row" style="gap:20px;font-size:28px;margin-top:20px"><span style="width:62px;height:62px;border-radius:50%;background:${r[3]};display:grid;place-items:center">${r[0]}</span>${r[1]}<span style="color:#4D4D4D;margin-left:auto">${r[2]}</span></div>`).join('')}`,'width:620px;padding:36px 44px');
 const cnt=pe.querySelector('#cnt');
 const lg=logoCard(p,300);const h=homeUI(p);
 const items=[it(-120,-20,qr),it(900,0,spk),it(1900,0,wv),it(2620,0,w1),it(3560,0,list),it(4560,0,w2),it(5450,10,pe),it(6300,0,lg),it(7560,20,h)];
 return u=>{const c=k(u,[0,-1500],[1.25,820,out],[3.3,930,sm],[4.15,2260],[5.0,2360,sm],[5.7,3500],[6.5,3620,sm],[7.15,4860],[7.95,4980,sm],[8.75,6290],[9.5,6370,sm],[10.05,6420,sm]);
  items.forEach(i=>{const x=i.wx-c,n=clamp(x/1000,-1.3,1.3),far=clamp((Math.abs(x)-420)/900);P(i.el,{x:x*(1+far*.05),y:i.y+(i.el===lg?k(u,[9.2,0],[9.42,30,sm],[9.8,-900,p=>p*p]):0),z:-far*120,ry:-n*46,rz:i.el===qr?3*n:0,b:far*7,o:Math.abs(x)>2100?0:1,s:i.el===lg?k(u,[8.3,.4],[8.9,1,back]):1})});
  speak(spk,u,.9,2);wave(spk,u);wave(wv,u);letters(w1,u,3.75);speak(list,u,5.0,1.2);letters(w2,u,6.6);cnt.textContent=Math.round(k(u,[7.6,3],[9,48,sm]));
  P(g1,{x:(900-c),y:60,s:1.3,o:Math.abs(900-c)<1500?1:0});P(g2,{x:(3560-c),y:0,s:1.3,o:Math.abs(3560-c)<1500?1:0})}});

/* B: the logo drops into the app's header */
scene(10.05,12.3,p=>{const h=homeUI(p),lg=logoCard(p,88),hm=h.querySelector('.brand svg');
 return u=>{F(h,1288,930,60,40,{x:-560+u*-14,y:-250,s:2.2,o:seg(u,0,.25)});hm.style.opacity=u>.62?1:0;
  P(lg,{x:-560-14*u+(36-60)*2.2,y:k(u,[.05,-700],[.6,-250,p=>p*p]),o:u<=.62?1:0});}});

/* C: typed title */
scene(12.3,15.7,p=>{const a=big(p,'Everyone follows'),b=big(p,'Meet *Redeemed*');
 return u=>{typed(a,u,.1,22);P(a,{o:u<1.45?1:0,s:1+.02*u});typed(b,u,1.5,15);b.L.forEach((s,i)=>{if(i>4)s.style.color=`color-mix(in srgb,#0A0A0A ${100*seg(u,2.5+i*.02,2.9+i*.02)}%,#393DB4)`});P(b,{o:u>=1.45?1:0,x:k(u,[2.95,0],[3.4,-1900,p=>p*p*p])})}});

/* D: whole app, then close on "New" */
scene(15.6,20.5,p=>{const h=homeUI(p),hd=mk(p,'a',HAND);const nw=h.querySelector('.new');
 return u=>{const z=seg(u,1.7,2.7,io);F(h,1288,930,k(u,[1.7,644],[2.7,840]),k(u,[1.7,465],[2.7,40]),{x:k(u,[0,1900],[.8,0,out]),y:20*(1-z)-60*z,s:1.02+u*.012+z*2.6,rx:z*12,ry:-z*20,rz:z*7,o:1-seg(u,4.55,4.85)});
  wave(h,u);const cl=k(u,[3.55,1],[3.67,.92,sm],[3.8,1,sm]);nw.style.transform=`scale(${cl})`;nw.style.background=u>3.67?'#393DB4':'#E3E5FB';nw.style.color=u>3.67?'#fff':'#23267F';
  P(hd,{x:k(u,[2.6,900],[3.4,75,out]),y:k(u,[2.6,700],[3.4,70,out]),rz:k(u,[2.6,-50],[3.4,-8,out]),s:cl*1.1,o:u>2.6&&u<4.6?1:0})}});

/* E: a tilted plane of places to use it */
scene(20.4,23.8,p=>{const pl=mk(p,'a','','width:3100px;height:1700px');const T=[['Churches','Sunday service','church'],['Ministries','Bible study in two languages','menu_book'],['Trainers','Training day','school'],['NGOs','Field workshop','handshake'],['Schools','Parents’ evening','groups'],['Universities','Guest lecture','history_edu'],['Conferences','Main stage talk','podium'],['Communities','Public meeting','campaign'],['Health','Community health session','health_and_safety'],['Churches','Youth gathering','diversity_3'],['Trainers','Questions and answers','forum'],['NGOs','Team briefing','hub']];
 const C=[];for(let r=0;r<7;r++)for(let c=0;c<6;c++){const d=T[(r*5+c)%12];const e=mk(pl,'idea',`<small>${d[0]}</small>${d[1]}<br>${ic(d[2])}`,`left:${c*515}px;top:${r*245}px`);C.push(e)}
 const hi={14:.6,21:.9,15:1.2,26:1.5,20:1.7,27:1.4};
 return u=>{P(pl,{x:k(u,[0,900],[.9,60,out],[3.4,-160,sm]),y:-20*u,z:-150,rx:28,ry:-16,rz:-9,s:1.05,o:seg(u,0,.3)*(1-seg(u,3.05,3.35)),b:k(u,[0,10],[.6,0,sm])});
  C.forEach((e,i)=>{const q=hi[i]?seg(u,hi[i],hi[i]+.45,out):0;e.style.background=`rgba(255,255,255,${q})`;e.style.backgroundColor=q?'#fff':'#FAFAFF';e.style.boxShadow=`0 0 0 ${3*q}px #8C90EE,0 ${26*q}px ${70*q}px rgba(57,61,180,${.25*q})`;e.style.transform=`translateY(${-10*q}px)`})}});

/* F: circles frame a card, then fall together into the logo's dot */
scene(23.7,27.7,p=>{const A=mk(p,'a','','width:1500px;height:1500px;border-radius:50%;background:#ECEDFC'),B=mk(p,'a','','width:1500px;height:1500px;border-radius:50%;background:#ECEDFC');
 const c=mk(p,'a card','','width:800px;height:210px;border-radius:10px;box-shadow:0 10px 90px rgba(57,61,180,.14)');const t=big(p,'Start a session','font-size:92px'),t2=big(p,'from your browser','font-size:92px');const R=[1,2,3].map(()=>mk(p,'a','','width:300px;height:300px;border-radius:50%;border:30px solid var(--p)'));
 return u=>{const j=seg(u,2.5,3.1,io),end=seg(u,3.1,3.6,io);const a=k(u,[0,-1.95],[2.5,-1.05,sm]);
  P(A,{x:Math.cos(a)*1050*(1-j),y:Math.sin(a)*1050*(1-j),s:k(u,[2.5,1],[3.1,.16]),o:1-end});P(B,{x:-Math.cos(a)*1050*(1-j),y:-Math.sin(a)*1050*(1-j),s:k(u,[2.5,1],[3.1,.16]),o:1-end});
  const g=seg(u,1.0,1.45,io),tl=k(u,[2,0],[2.5,8]),fo=1-seg(u,2.4,2.62);c.style.height=210+130*g+'px';c.style.width=800+110*g+'px';
  P(c,{s:k(u,[.05,.3],[.6,1,back]),rz:tl,o:seg(u,.05,.25)*fo});wordsIn(t,u,.25);P(t,{y:-58*g,rz:tl,o:fo});wordsIn(t2,u,1.15);P(t2,{y:58,x:-58*Math.sin(tl/57),rz:tl,o:fo});
  R.forEach((r,i)=>P(r,{s:k(u,[2.85+i*.12,0],[3.95+i*.12,1.4+i*2.6,out]),o:seg(u,2.85+i*.12,2.95+i*.12)*(1-seg(u,3.3+i*.1,3.95))}))}});

/* G: join with a code */
scene(27.6,33.8,p=>{const g=mk(p,'a glow','','width:1500px;height:900px');const c=mk(p,'a card',`<div style="font-size:30px;color:var(--p);font-weight:500">Join a room</div><div class="code" style="font:500 58px/90px 'Fira Code';height:90px;white-space:nowrap"></div><div class="btn j" style="position:absolute;right:36px;bottom:32px;padding:20px 40px;font-size:30px;background:var(--p)">${ic('login','font-size:36px')}Join</div><div class="jo" style="position:absolute;right:44px;bottom:48px;font-size:32px;color:var(--p);display:flex;gap:16px;align-items:center">Joining… <svg width="44" height="44" viewBox="0 0 44 44"><circle cx="22" cy="22" r="17" fill="none" stroke="#393DB4" stroke-width="5" stroke-dasharray="70 40" stroke-linecap="round"/></svg></div>`,'width:980px;height:310px;padding:38px 44px');
 const code=c.querySelector('.code');code.L=split(code,'abc-defg-hij');const j=c.querySelector('.j'),jo=c.querySelector('.jo'),sp=jo.querySelector('svg'),hd=mk(p,'a',HAND);
 const ch=[['link','A link'],['pin','A short code'],['qr_code_2','A QR code']].map(r=>mk(p,'a',`<span class="btn" style="background:#F3F4FD;color:#0A0A0A;padding:20px 34px;font-size:32px">${ic(r[0],'font-size:40px;color:var(--p)')}${r[1]}</span>`));
 return u=>{const z=seg(u,2.5,3.25,io),e=seg(u,5.3,5.9,p=>p*p*p);typed(code,u,.5,8.5);code.C.style.background='var(--p)';
  F(c,980,310,k(u,[2.5,490],[3.25,830]),k(u,[2.5,155],[3.25,220]),{y:-40*(1-z),x:-1700*e,s:k(u,[0,.7],[.5,1,back])+z*1.7+.02*u,rz:-13*z,rx:10*z,ry:-14*z+40*e,o:seg(u,0,.3)});
  P(g,{y:-30,s:1+z*.6,o:seg(u,.1,.8)*(1-e)});const hit=u>4.1;j.style.transform=`scale(${k(u,[4.0,1],[4.1,.92,sm])})`;j.style.visibility=hit?'hidden':'inherit';jo.style.visibility=hit?'inherit':'hidden';code.style.color=hit?'#8a8a8a':'#0A0A0A';sp.style.transform=`rotate(${u*420}deg)`;
  P(hd,{x:k(u,[3.1,500],[3.85,60,out],[4.5,60],[5,1300]),y:k(u,[3.1,800],[3.85,95,out]),rz:k(u,[3.1,30],[3.85,-10,out]),s:1.35*k(u,[3.98,1],[4.1,.9,sm],[4.25,1,sm]),o:u>3.1&&u<5?1:0});
  ch.forEach((x,i)=>P(x,{x:(i-1)*360,y:260+60*(1-seg(u,.7+i*.35,1.2+i*.35,out)),o:seg(u,.7+i*.35,1.1+i*.35)*(1-seg(u,2.4,2.65))}))}});

/* H: the steps */
scene(33.7,40.2,p=>{const g=mk(p,'a glow','','width:1500px;height:1300px');const t=big(p,'How it works');const S=[['mic','The host speaks'],['qr_code_scanner','Listeners scan and join'],['language','Each one picks a language'],['closed_caption','They read live captions'],['headphones','Or listen to them aloud'],['front_hand','Raise a hand to answer']].map((r,i)=>mk(p,'a step',`${ic(r[0])}<span><b>Step ${i+1}:</b> ${r[1]}</span>${ic('more_vert','margin-left:auto;font-size:32px;color:#8a8a8a')}`));
 return u=>{letters(t,u,.15);const o=seg(u,1.2,1.85,io);P(t,{x:-430-1500*o-20*u});
  const sc=k(u,[1.2,1.25],[1.9,1.15],[2.8,1.0],[3.6,.98],[5.9,1.02,sm]),n=k(u,[1.2,1],[2,1],[2.7,3],[3.9,6]);
  S.forEach((s,i)=>{const ap=i?seg(u,1.95+i*.28,2.4+i*.28,out):seg(u,.5,.95,out),m=(i-(n-1)/2)*128*sc,tilt=k(u,[1.9,1],[3.4,0]);P(s,{x:i?(1-ap)*160:k(u,[.45,1500],[1,640,out],[1.2,620],[1.85,0]),y:m+(1-ap)*120,s:sc,o:ap*(1-seg(u,6,6.35)),ry:u>1.2?tilt*24*seg(u,1.2,1.9):0,rx:0,rz:tilt*(1-i)*4*seg(u,1.4,1.9),b:(1-ap)*6})});
  P(g,{s:k(u,[.3,.5],[3.5,1.1,sm]),o:seg(u,.5,1.4)*(1-seg(u,5.9,6.3))})}});

/* I: a wall of language names becomes "Translate" */
scene(40.1,45.5,p=>{const N=['አማርኛ','Afaan Oromoo','English','Sidaamu Afoo','ትግርኛ','Soomaali','Kiswahili','العربية','Français','Español','Deutsch','Italiano','Português','Türkçe','Русский','हिन्दी','中文','日本語','한국어'];
 const W=mk(p,'a','','width:3600px;height:2200px');const rows=[];for(let r=0;r<13;r++)rows.push(mk(W,'',Array.from({length:14},(_,i)=>N[(r*5+i)%19]).join('&nbsp;&nbsp; '),`position:absolute;top:${r*168}px;left:0;white-space:nowrap;font:500 112px/160px Outfit,'Noto Sans Ethiopic','Noto Sans';color:#DCDCE4`));
 const hole=mk(p,'a','','width:900px;height:300px;background:radial-gradient(closest-side,#fff 62%,transparent)');const chip=mk(p,'a',`<span class="btn" style="background:#ECEDFC;color:#0A0A0A;padding:22px 38px;font-size:44px">${ic('mic','font-size:52px;color:var(--p)')}One speaker</span>`);
 const tr=big(p,'Translate');const br=mk(p,'a',`<svg width="720" height="250" fill="none" stroke="#393DB4" stroke-width="16"><path d="M8 70V8h62M650 8h62v62M8 180v62h62M650 242h62v-62"/></svg>`);const cd=mk(p,'a',`<div class="row" style="gap:70px;white-space:nowrap;font:600 130px Outfit">${ic('translate','font-size:170px;color:var(--p)')}19 languages</div>`,'background:#F7F7FE;border-radius:60px;padding:170px 130px');
 return u=>{const s=k(u,[0,1.9],[1.9,1.35,sm],[2.6,.52]);const out_=seg(u,3.7,3.95);P(W,{s,y:-30*u,o:seg(u,0,.4)*(1-out_)});rows.forEach((r,i)=>r.style.transform=`translateX(${(i%2?-1:1)*(120*u)-(i%2?200:900)}px)`);
  P(chip,{s:k(u,[.1,.4],[.6,1.1,back],[1.9,1,sm],[2.3,0]),o:seg(u,.1,.3)});P(hole,{s:k(u,[.1,0],[.6,1,out],[1.9,.9],[2.5,1.15]),o:1-out_});
  letters(tr,u,2.35,.03);P(tr,{s:1.05,o:1-seg(u,3.6,3.8)});P(br,{s:k(u,[2.4,1.9],[2.95,1,back]),o:seg(u,2.4,2.7)*(1-seg(u,3.6,3.8))});
  P(cd,{s:k(u,[3.65,1.8],[4.1,1.05,out],[4.75,1,sm],[5.4,.3]),rx:k(u,[4.75,0],[5.4,60]),o:seg(u,3.65,3.85)*(1-seg(u,5.0,5.35))})}});

/* J: host and listener screens, live */
scene(45.4,53.0,p=>{const h=hostUI(p),l=listenUI(p),ht=h.querySelector('.txt'),a=l.querySelector('.c0'),b=l.querySelector('.c1');
 return u=>{const m=seg(u,2.1,2.9,io);
  F(h,1568,772,k(u,[0,784],[.7,784],[2.1,560,sm]),k(u,[.7,386],[2.1,330,sm]),{x:-2100*m,y:k(u,[0,900],[.75,0,out]),s:1.08+.09*u,rx:k(u,[0,45],[.75,8,out]),ry:12+30*m,rz:-3,o:1-seg(u,2.8,2.95)});wave(h,u);speak(ht,u,.5,1.6,.1);
  const z=seg(u,4.7,5.6,io);F(l,1568,726,784+z*460,363+z*70,{x:2200*(1-m),y:0,s:1.12+z*.75+.01*u,ry:-34*(1-m)-10+z*20,rx:6,rz:2-z*5,o:1-seg(u,7.2,7.5)});wave(l,u);speak(a,u,2.7,1.8,.08);speak(b,u,3.7,2.6,.08)}});

/* K: read it, or listen */
scene(52.9,56.1,p=>{const t=big(p,'Read it. *Hear it.*'),g=mk(p,'a glow','','width:1300px;height:600px');const b=mk(p,'a',`<div class="row" style="height:170px;border-radius:99px;background:#0A0A0A;color:#fff;font-size:60px;font-weight:600;padding:0 76px;gap:38px">${ic('headphones','font-size:88px')}<span>Listening</span>${bars([30,60,86,44,72,96,52,80,38,60],10,9,()=>'#8C90EE')}</div>`);
 return u=>{wordsIn(t,u,.1,.17);P(t,{o:1-seg(u,1.3,1.5),s:1+.02*u});P(b,{x:k(u,[1.3,1500],[1.85,0,out]),rz:k(u,[1.3,-16],[1.85,0,out]),ry:k(u,[2.75,0],[3.15,90,p=>p*p]),s:1+.03*(u-1.5),o:u>1.3?1:0});wave(b,u);P(g,{o:seg(u,1.5,2)*(1-seg(u,2.7,3.05))})}});

/* L: raise a hand */
scene(56.0,61.6,p=>{const t=big(p,'No booths. No headsets.');
 const R=[1,2,3].map((_,i)=>mk(p,'a','',`width:${520+i*470}px;height:${520+i*470}px;border-radius:50%;box-shadow:inset 0 0 90px 20px rgba(76,82,220,.42),0 0 40px rgba(76,82,220,.12)`));
 const c=mk(p,'a',`<div class="row" style="background:#fff;border-radius:99px;box-shadow:0 0 0 2px #ECEDFC,var(--e) var(--e) 0 #393DB4,0 30px 80px rgba(57,61,180,.25);height:200px;padding:0 20px 0 66px;gap:56px;font-size:58px;font-weight:600"><span class="row" style="gap:26px;color:#8a8a8a">${ic('headphones','font-size:74px')}Listen</span><span class="btn r" style="height:160px;padding:0 62px;background:var(--p);gap:26px">${ic('front_hand','font-size:74px')}<span class="l">Raise hand</span></span></div>`);
 const r=c.querySelector('.r'),hi=r.querySelector('.ms'),l=r.querySelector('.l'),hd=mk(p,'a',HAND);
 return u=>{wordsIn(t,u,.1,.2);P(t,{x:-2100*seg(u,1.35,1.8,p=>p*p*p)});const hit=seg(u,3.15,3.5,out),on=u>3.15;
  P(c,{x:k(u,[1.5,1800],[2.1,0,out]),s:k(u,[2.9,1],[3.12,.94,sm],[3.5,1.08,back],[5.6,1.16,sm]),ry:-16*hit,rx:10*hit,rz:-5*hit,o:(u>1.4?1:0)*(1-seg(u,5.25,5.5))});c.style.setProperty('--e',12*hit+'px');hi.textContent=on?'mic':'front_hand';l.textContent=on?'Mic is on':'Raise hand';
  P(hd,{x:k(u,[1.9,-700],[2.4,-350,out],[2.95,330]),y:k(u,[1.9,420],[2.4,270,out],[2.95,100],[3.3,100],[3.8,330]),rz:k(u,[1.9,70],[2.4,50,out],[2.95,-8]),s:1.2,o:u>1.9&&u<5?1-seg(u,4.6,5):0});
  R.forEach((e,i)=>P(e,{x:230,s:k(u,[3.15+i*.13,.1],[4.1+i*.13,1,back],[5.6,1.3,sm]),o:seg(u,3.15+i*.13,3.4+i*.13)*(1-seg(u,5.1,5.5))}))}});

/* M: triangles */
scene(61.5,65.0,p=>{const tri=c=>`<svg width="1020" height="1160" viewBox="0 0 1020 1160"><defs><filter id="f${c}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="26"/></filter><clipPath id="c${c}"><path d="M10 10L1000 580L10 1150Z"/></clipPath></defs><g clip-path="url(#c${c})"><path d="M10 10L1000 580L10 1150Z" fill="#fff" stroke="${c?'#7C80EA':'#393DB4'}" stroke-width="56" filter="url(#f${c})"/></g></svg>`;
 const T=[0,1,2].map(i=>mk(p,'a',tri(i%2)+''));const A=big(p,'Speak'),B=big(p,'Listen'),C=big(p,'in *your* language');
 T.forEach((t,i)=>t.innerHTML=tri(i));
 return u=>{const c=k(u,[0,-1500],[.65,0,out],[1.5,130,sm],[2.05,2600]);T.forEach((t,i)=>P(t,{x:-420+i*1080-c,y:0,o:u<2.1?1:0}));P(A,{x:-590-c,o:seg(u,.45,.7)*(u<2.1?1:0)});P(B,{x:480-c,o:seg(u,.85,1.1)*(u<2.1?1:0)});wordsIn(C,u,2.0,.13);P(C,{s:1+.015*u,o:1-seg(u,3.2,3.45)})}});

/* N: columns of languages settle on the first four */
scene(64.9,70.6,p=>{const L=['Tigrinya','Somali','Swahili','Arabic','French','Spanish','German','Italian','Portuguese','Turkish','Russian','Hindi','Chinese','Japanese','Korean'],top=['አማርኛ','Afaan Oromoo','Sidaamu Afoo','English'],g=mk(p,'a glow','','width:1900px;height:620px');
 const E=[];for(let c=0;c<4;c++)for(let r=0;r<13;r++){const m=r===6;E.push({c,r,m,e:mk(p,'a tile',ic(m?'translate':'language')+(m?top[c]:L[(r*4+c*7)%15]),'')})}
 return u=>{const f=seg(u,2.6,3.1),g2=seg(u,3.0,3.6,io);E.forEach(({c,r,m,e})=>{const dir=c%2?-1:1,off=k(u,[0,dir*900],[2.7,0,p=>1-(1-p)**3]);const y=(r-6)*150+off*(m?1:1)+(c%2?0:0),x=(c-1.5)*(470-g2*24);
   e.style.background=m?`color-mix(in srgb,#C9CCF8 ${100*f*(1-g2)}%,#F3F4FD)`:'#F3F4FD';if(m&&g2)e.style.background=`color-mix(in srgb,#fff ${g2*100}%,#D9DBFA)`;
   P(e,{x,y,s:1-g2*.03+(m?.015*(u-3)*(u>3):0),o:(m?1:1-f)*seg(u,.05+c*.08,.5+c*.08)*(1-seg(u,5.2,5.5))})});P(g,{s:.4+.7*g2,o:g2*(1-seg(u,5.1,5.5))})}});

/* O: the ring */
scene(70.5,75.5,p=>{const s=mk(p,'a',`<svg width="1920" height="1080" viewBox="-960 -540 1920 1080" fill="none"><defs><linearGradient id="lg" x1="0" x2="0" y1="-1" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#7C80EA"/><stop offset="1" stop-color="#393DB4"/></linearGradient></defs><path stroke="#5558CC" stroke-linecap="round"/></svg>`),pa=s.querySelector('path');const a=big(p,'*Ethiopian languages*','font-size:104px'),b=big(p,'come first','font-size:104px'),t=big(p,'for every gathering');
 return u=>{const r=k(u,[0,1000],[.8,620,out],[2.1,600,sm],[2.7,120]),st=u*150-60,len=k(u,[0,90],[.8,200,out],[2.1,230,sm],[2.7,40]);const q=seg(u,2.6,3.0,io);let d;
  if(u<2.75){const x=g=>[Math.cos(g*Math.PI/180)*r,Math.sin(g*Math.PI/180)*r];const A=x(st),B=x(st+len);d=`M${A}A${r} ${r} 0 ${len>180?1:0} 1 ${B}`}else{const e=k(u,[2.75,-60],[3.15,700]),f=k(u,[2.75,60],[3.05,960]);const back_=k(u,[2.95,-120],[3.5,1100]);d=`M${k(u,[2.75,-60],[2.95,-960],[3.05,-960],[3.5,1100])} 0H${k(u,[2.75,60],[3.1,1100])}`}
  pa.setAttribute('d',d);pa.setAttribute('stroke-width',k(u,[0,70],[2.1,58],[2.75,16]));P(s,{o:u<3.5?1:0});
  letters(a,u,.35,.03);P(a,{y:-62,s:k(u,[2.05,1],[2.4,.7]),o:1-seg(u,2.1,2.4)});wordsIn(b,u,.95);P(b,{y:62,s:k(u,[2.05,1],[2.4,.7]),o:1-seg(u,2.1,2.4)});
  wordsIn(t,u,3.4,.12);P(t,{x:k(u,[3.4,200],[4.1,0,out]),o:1-seg(u,4.7,4.95)})}});

/* P: end card */
scene(75.4,83,p=>{const a=big(p,'One Gospel.','font-size:150px'),b=big(p,'Every Voice.','font-size:150px');const lg=mk(p,'a',`<div class="row" style="gap:36px;font:600 128px Outfit;letter-spacing:-2px">${MARK.replace('<svg','<svg style="height:190px"')}Redeemed</div>`);const tg=mk(p,'a','One Gospel. Every Voice.','font:500 42px Outfit;color:#4D4D4D;white-space:nowrap');const ur=mk(p,'a',`<span class="btn" style="padding:20px 42px;font-size:32px;background:var(--p)">redeemed-pi.vercel.app</span>`);
 const N=['አማርኛ','English','Afaan Oromoo','Français','Sidaamu Afoo','العربية','ትግርኛ','Español','Soomaali','Kiswahili'].map((n,i)=>mk(p,'a',n,`font:600 34px Outfit,'Noto Sans Ethiopic','Noto Sans';white-space:nowrap;color:${i%2?'#393DB4':'#0A0A0A'}`)),m=logoCard(p,220);
 return u=>{wordsIn(a,u,.1,.18);wordsIn(b,u,.75,.18);const q=1-seg(u,1.95,2.2),s=k(u,[1.85,1],[2.25,.6]);P(a,{y:-86*s,s,o:q});P(b,{y:86*s,s,o:q});
  const e=1-seg(u,5.25,5.5);P(lg,{y:-70,s:k(u,[2.15,.75],[2.75,1,back],[5.6,1.03,sm]),o:seg(u,2.15,2.4)*e});P(tg,{y:90+30*(1-seg(u,2.7,3.2,out)),o:seg(u,2.7,3.1)*e});P(ur,{y:205+30*(1-seg(u,3.1,3.6,out)),o:seg(u,3.1,3.5)*e});
  const z=k(u,[5.5,.2],[6.1,1,back],[6.7,.97,sm],[7.35,0]);P(m,{s:z,o:seg(u,5.5,5.7)});N.forEach((n,i)=>{const g=i/10*2*Math.PI+u*.16-2;P(n,{x:Math.cos(g)*470*z,y:Math.sin(g)*330*z,s:z,o:seg(u,5.5+i*.02,5.75+i*.02)})})}});

