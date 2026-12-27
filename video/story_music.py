"""Original soundtrack for the story film: python story_music.py out.wav
Uses the instruments defined at the top of music.py."""
import os
here=os.path.dirname(os.path.abspath(__file__));DUR=96.0
exec(open(os.path.join(here,'music.py'),encoding='utf8').read().split('B=60/112')[0].replace('D=83.0',f'D={DUR}'))
def marimba(m,d=.9):
    t=T(d);w=f(m);return (np.sin(2*np.pi*w*t)*np.exp(-t*6)+.45*np.sin(2*np.pi*3.93*w*t)*np.exp(-t*22))*np.minimum(1,t/.002)
def snap():
    t=T(.09);n=rng.standard_normal(len(t));return (n-lp(n,8))*np.exp(-t*55)
def popup(up=1):
    t=T(.13);return np.sin(2*np.pi*(420*t+up*1900*t*t))*np.exp(-t*26)*np.minimum(1,t/.003)
B=60/100;bar=4*B
sad=[(38,[62,65,69,72]),(34,[62,65,70,74]),(41,[60,65,69,72]),(36,[60,64,67,72])]
joy=[(36,[60,64,67,71]),(43,[59,62,67,71]),(45,[60,64,69,72]),(41,[60,65,69,72])]
END=91.2;t=0;n=0
while t<END-.05:
    low=t<14.4;soft=low or 81.6<t<86.4;ro,ch=(sad if low else joy)[n%4];d=min(bar,END-t)
    add(t,pad(ch,d),.10 if low else .075)
    for i,(p,o) in enumerate([(0,0),(2,0),(3,12),(1,0),(2,12),(3,0),(1,12),(2,0)]):
        if low and i%2:continue
        x=t+i*B/2+(B*.06 if i%2 else 0)
        if x<END:add(x,marimba(ch[p]+o),.10 if low else .15,(-.4,.4)[i%2])
    for b,l in((0,1.3),(1.5,.4),(2,1.2),(3.5,.4)):
        if low and b!=0:continue
        if t+b*B<END:add(t+b*B,bass(ro,(3.6 if low else l)*B),.13 if low else .19)
    if not soft:
        for b in(0,2,2.5):
            if t+b*B<END:add(t+b*B,kick(),.34)
        for b in(1,3):
            if t+b*B<END:add(t+b*B,snap(),.16,.1)
        for b in range(8):
            if t+b*B/2<END:add(t+b*B/2,hat(),.05,-.25)
    if t>38 and not soft and n%2==0:
        for j,m in enumerate([79,76,74,72]):
            if t+(2+j*.5)*B<END:add(t+(2+j*.5)*B,pluck(m,.8),.06,.3)
    t+=bar;n+=1
add(END,pad([48,55,60,64,67],4.2),.13)
for i,m in enumerate([60,64,67,72,76,79]):add(END+i*.08,chime(m),.055,(i-2.5)*.16)
for w in(13.2,15.6,20.2,28.2,35.8,43.6,52.2,58.2,67.3,74.6,81.7,87.7):add(w,whoosh(.9),.42,rng.uniform(-.3,.3))
for a in(.55,3,3.25,3.5,4.9,5.12,5.34,5.56,5.78,6,6.22,6.44,15.4,20.9,25.6,29.7,36.5,36.6,36.7,36.85,44.1,44.6,44.8,53.3,59.75,60.7,62.3,63.4,83.5,84.4,92.1):add(a,popup(),.13,rng.uniform(-.25,.25))
for i in range(14):add(68.9+i*.13,popup(),.10,(-.4,.4)[i%2])
for a in(17.9,22.15,38.3):add(a,click(),.28)
for a in(32,38.35,61.8,17.95):add(a,chime(79),.05);add(a+.09,chime(84),.05)
for i in range(6):add(9.8+i*.55,tick(),.35,(-.2,.2)[i%2])
for a in range(3):add(76.65+a*1.75,whoosh(.45),.3)
def room(x):
    y=x.copy()
    for d,g in((.031,.18),(.047,.15),(.073,.12),(.109,.09),(.167,.06),(.263,.04)):
        k=int(d*R);y[k:]+=x[:-k]*g
    return y
x=np.stack([room(L)[:N],room(Rr)[:N]],1);x=np.tanh(x*1.25);x*=.8/np.abs(x).max();e=np.ones(N);e[-R:]=np.linspace(1,0,R)**1.5;x*=e[:,None]
w=wave.open(sys.argv[1],'wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(R);w.writeframes((x*32767).astype('<i2').tobytes());w.close();print('ok',20*np.log10(np.sqrt((x**2).mean())))
