"""Original soundtrack for the film: python music.py out.wav"""
import sys,wave,numpy as np
R=44100;D=83.0;N=int(R*D);L=np.zeros(N+R*4);Rr=np.zeros(N+R*4);rng=np.random.default_rng(7)
def add(t,x,g=1,pan=0):
    i=int(t*R)
    if i<0 or i>=N:return
    x=x[:len(L)-i];L[i:i+len(x)]+=x*g*(1-max(0,pan));Rr[i:i+len(x)]+=x*g*(1+min(0,pan))
T=lambda d:np.arange(int(R*d))/R
f=lambda m:440*2**((m-69)/12)
def pluck(m,d=1.1):
    t=T(d);w=f(m);return (np.sin(2*np.pi*w*t)+.35*np.sin(4*np.pi*w*t)*np.exp(-t*7)+.12*np.sin(6*np.pi*w*t)*np.exp(-t*14))*np.exp(-t*4.2)*np.minimum(1,t/.004)
def pad(ms,d):
    t=T(d+.8);e=np.minimum(1,t/.7)*np.clip((d+.8-t)/.8,0,1);x=0
    for m in ms:
        for c in(-.05,.05):x=x+np.sin(2*np.pi*f(m+c)*t+m)+.18*np.sin(4*np.pi*f(m+c)*t)
    return x*e/len(ms)
def bass(m,d):
    t=T(d);return np.tanh(1.4*(np.sin(2*np.pi*f(m)*t)+.25*np.sin(4*np.pi*f(m)*t)))*np.minimum(1,t/.01)*np.clip((d-t)/.08,0,1)
def lp(x,n):return np.convolve(x,np.ones(n)/n,'same')
def kick():
    t=T(.32);return np.sin(2*np.pi*(48*t+9*(1-np.exp(-t*32))))*np.exp(-t*11)
def clap():
    t=T(.2);n=rng.standard_normal(len(t));return (n-lp(n,12))*np.exp(-t*24)
def hat():
    t=T(.06);n=rng.standard_normal(len(t));return (n-lp(n,4))*np.exp(-t*75)
def whoosh(d=.8):
    t=T(d);n=rng.standard_normal(len(t));p=t/d;a=lp(n,14)-lp(n,90);return a*np.sin(np.pi*p)**2.4
def tick():
    t=T(.03);n=rng.standard_normal(len(t));return (n-lp(n,6))*np.exp(-t*190)
def click():
    t=T(.12);return np.sin(2*np.pi*1500*t)*np.exp(-t*85)+.5*np.sin(2*np.pi*620*t)*np.exp(-t*50)
def chime(m):
    t=T(1.8);return sum(np.sin(2*np.pi*f(m)*h*t)*a*np.exp(-t*q) for h,a,q in((1,1,2.6),(2.01,.4,4),(3.02,.16,7)))
B=60/112;bar=4*B
P=[(41,[65,69,72,76]),(43,[67,71,74,79]),(40,[64,67,71,76]),(45,[69,72,76,79])]
P2=[(38,[65,69,72,77]),(41,[65,69,72,76]),(36,[64,67,72,76]),(43,[67,71,74,79])]
END=77.55;n=0;t=0
while t<END-.05:
    ro,ch=(P if (n//4)%3<2 else P2)[n%4];d=min(bar,END-t);low=t<11.6 or 52.8<t<55.8 or 70.4<t<74.6
    add(t,pad([c-12 for c in ch],d),.085)
    pat=[0,2,1,3,2,1,3,2]
    for i in range(8):
        tt=t+i*B/2
        if tt<END:add(tt,pluck(ch[pat[i]]+(12 if i in(3,6) else 0)),.085 if low else .11,(-.35,.35)[i%2])
    if t>5:
        for b,l in((0,1.4),(1.5,.45),(2.5,1.3)):
            if t+b*B<END:add(t+b*B,bass(ro-(0 if ro>39 else 0),l*B),.15 if low else .2)
    if not low:
        for b in range(4):
            if t+b*B<END:add(t+b*B,kick(),.42)
            if t+(b+.5)*B<END:add(t+(b+.5)*B,hat(),.09,.2)
        for b in(1,3):
            if t+b*B<END:add(t+b*B,clap(),.10,-.1)
    t+=bar;n+=1
add(END,pad([53,57,60,65],4.6),.13)
for i,m in enumerate([65,69,72,77,81]):add(END+i*.07,chime(m),.06,(i-2)*.2)
for w in(.2,3.4,4.95,6.35,7.95,15.25,17.2,20.4,26.1,30.0,32.8,34.7,42.5,43.7,47.4,50.0,54.1,57.3,61.4,63.4,67.8,72.9,80.7):add(w,whoosh(),.45,rng.uniform(-.3,.3))
def keys(a,c,r):
    for i in range(c):add(a+i/r+rng.uniform(0,.012),tick(),.16,rng.uniform(-.2,.2))
keys(12.44,16,22);keys(13.87,13,15);keys(28.2,12,8.5)
for c in(19.27,31.7,59.15):add(c,click(),.3)
for a,m in((10.67,84),(59.2,81),(31.8,79),(44.0,84)):add(a,chime(m),.05)
def room(x):
    y=x.copy()
    for d,g in((.031,.18),(.047,.15),(.073,.12),(.109,.09),(.167,.06),(.263,.04)):
        k=int(d*R);y[k:]+=x[:-k]*g
    return y
L,Rr=room(L),room(Rr);x=np.stack([L[:N],Rr[:N]],1);x=np.tanh(x*1.25);x*=.8/np.abs(x).max();e=np.ones(N);e[-R:]=np.linspace(1,0,R)**1.5;x*=e[:,None]
w=wave.open(sys.argv[1],'wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(R);w.writeframes((x*32767).astype('<i2').tobytes());w.close();print('rms dB',20*np.log10(np.sqrt((x**2).mean())))
