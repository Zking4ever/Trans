"""Background music for Redeemed-demo.mp4: python classical_music.py out.wav <length> <start of the end card>
Bach's Prelude in C major, BWV 846 (public domain), bars 1-19, played by a piano and strings made in code."""
import sys,wave,numpy as np
R=44100;out,D,END=sys.argv[1],float(sys.argv[2]),float(sys.argv[3]);N=int(R*(D+5));mix=np.zeros((N,2));rng=np.random.default_rng(3)
bars=['60 64 67 72 76','60 62 69 74 77','59 62 67 74 77','60 64 67 72 76','60 64 69 76 81','60 62 66 69 74','59 62 67 74 79','59 60 64 67 72','57 60 64 67 72','50 57 62 66 72','55 59 62 67 71','55 58 64 67 73','53 57 62 69 74','53 56 62 65 71','52 55 60 67 72','52 53 57 60 65','50 53 57 60 65','43 50 55 59 65','48 52 55 60 64']
f=lambda m:440*2**((m-69)/12)
def add(t,x,g,pan):
    i=int(t*R);x=x[:max(0,N-i)];mix[i:i+len(x),0]+=x*g*np.cos((pan+1)*np.pi/4);mix[i:i+len(x),1]+=x*g*np.sin((pan+1)*np.pi/4)
def piano(m,v,d):
    t=np.arange(int(R*(d+.35)))/R;w=f(m);x=0;dec=.55*2**((m-60)/16)
    for h in range(1,11):
        fh=h*w*np.sqrt(1+.00035*h*h)
        if fh>9000:break
        a=h**-1.35*(.55+.45*v)**(h-1)*abs(np.sin(np.pi*h/7.3))
        x=x+a*(np.sin(2*np.pi*fh*t+h)+.5*np.sin(2*np.pi*fh*1.0006*t))*(.75*np.exp(-t*dec*(1+.55*h))+.25*np.exp(-t*dec*.35*(1+.3*h)))
    n=np.convolve(rng.standard_normal(len(t)),np.ones(24)/24,'same')*np.exp(-t*90)*.25
    return (x+n*v)*np.minimum(1,t/.003)*np.clip((d+.35-t)/.35,0,1)*v
def strings(m,d):
    t=np.arange(int(R*(d+1.1)))/R;x=0
    for c in(-.07,-.02,.03,.08):
        ph=2*np.pi*f(m+c)*t+.05*f(m)/60*np.sin(2*np.pi*(5.1+c*3)*t+c*40)*np.minimum(1,t/1.2);x=x+sum(np.sin(h*ph+c*90*h)/h**1.9 for h in range(1,8))
    return x*np.clip(t/.9,0,1)**1.4*np.clip((d+1.1-t)/1.1,0,1)**1.3/4
bar=END/18
for i,b in enumerate(bars):
    n=[int(x) for x in b.split()];t0=i*bar;last=i==18;s=bar/16;swell=.62+.25*np.sin(np.pi*min(i,18)/18)
    if last:
        for j,m in enumerate([36,48,52,55,60,64,67,72]):add(t0+j*.09,piano(m,.62,D-END+2),.17,(m-60)/40)
        for m in(48,55,60,64,72):add(t0,strings(m,D-END),.045,(m-60)/30)
        break
    for half in(0,8):
        for k,j in enumerate([0,1,2,3,4,2,3,4]):
            hold=(8-k)*s if k<2 else s*2.2
            add(t0+(half+k)*s+rng.uniform(0,.006),piano(n[j],swell*(1 if k in(0,4) else .8)*rng.uniform(.94,1.04),hold),.19,(n[j]-64)/26)
    low=n[0]-12 if n[0]>47 else n[0]
    add(t0,strings(low,bar),.075,-.25)
    for m,p in((n[2],-.45),(n[3],.2),(n[4],.5)):add(t0,strings(m,bar),.034+.022*i/18,p)
# hall reverb
L=int(R*2.4);t=np.arange(L)/R;wet=np.zeros_like(mix)
for c in(0,1):
    ir=np.convolve(rng.standard_normal(L),np.ones(5)/5,'same')*np.exp(-t*2.7)*np.minimum(1,t/.018);ir/=np.sqrt((ir**2).sum());Z=2**int(np.ceil(np.log2(N+L)))
    wet[:,c]=np.fft.irfft(np.fft.rfft(mix[:,c],Z)*np.fft.rfft(ir,Z),Z)[:N]
x=(mix+.34*wet)[:int(R*D)];e=np.ones(len(x));k=int(R*1.6);e[-k:]=np.linspace(1,0,k)**1.5;x*=e[:,None];x*=.8/np.abs(x).max()
w=wave.open(out,'wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(R);w.writeframes((x*32767).astype('<i2').tobytes());w.close();print('music rms dB',round(20*np.log10(np.sqrt((x**2).mean())),1))
