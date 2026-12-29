#!/usr/bin/env python3
"""Разметка песен для зала Музыкального клуба (music.html).

Для своей песни:
    python3 razmetka.py "моя песня.mp3" --id moya --name "Название" --by "Исполнитель"
На выходе: песни/<id>.js (ноты для четырёх инструментов, три уровня), песни/<id>/всё вместе.mp3
и строка, которую нужно добавить в «песни.js».
Нужно: pip install librosa soundfile, ffmpeg.
"""
import argparse,json,os,subprocess,bisect
import numpy as np

# ---------- общие помощники ----------
def thin(L,gap,strong=None):
    """оставить самые заметные события, не чаще одного за gap секунд"""
    keep=[]
    for i in sorted(range(len(L)),key=lambda i:-L[i]['s']):
        j=bisect.bisect(keep,(L[i]['t'],)); 
        if (j==0 or L[i]['t']-keep[j-1][0]>=gap-1e-3) and (j==len(keep) or keep[j][0]-L[i]['t']>=gap-1e-3): keep.insert(j,(L[i]['t'],i))
    return [L[i] for _,i in keep]
def weigh(mel,beats,bl):
    """вес ноты: громкость, длительность, место в такте"""
    b=np.array(beats); o=[]
    for t,d,n,v in mel:
        k=int(np.argmin(abs(b-t))); on=abs(b[k]-t)<.045; s=v+min(d,1)*.35+(.55 if on and k%bl==0 else .32 if on else 0); 
        if not on:
            g=np.interp(t,b,np.arange(len(b)))%1; s+=.12 if abs(g-.5)<.08 else 0
        o.append(dict(t=t,d=d,n=n,v=v,s=s,down=on and k%bl==0,on=on))
    return o
def place(L,steps,span=9.0):
    """высота -> ступень 0..steps-1, по окрестности, чтобы рука двигалась вместе с мелодией"""
    o=[]
    for i,x in enumerate(L):
        w=[y['n'] for y in L if abs(y['t']-x['t'])<span/2]; lo,hi=min(w),max(w); o.append(0.5 if hi==lo else (x['n']-lo)/(hi-lo))
    p=[int(round(a*(steps-1))) for a in o]
    for i in range(1,len(p)):   # разные ноты не должны ложиться на одну ступень, если рядом есть место
        a,b=L[i-1]['n'],L[i]['n']
        if a!=b and p[i]==p[i-1] and steps>2: p[i]=min(steps-1,max(0,p[i]+(1 if b>a else -1)))
    return p
r3=lambda x:round(float(x),3)

# ---------- пианино: 12 долей клавиатуры; [t, x, ширина, вид, путь] ----------
# вид: 0 нажать, 1 держать и вести (путь [[t,x],...]), 2 смахнуть вверх, 3 акцент
def piano(W,lv):
    gap,w,long=[(.42,4,.8),(.23,4,.55),(.125,2,.42)][lv]; L=thin(W,gap); st={4:5,2:6}[w]; P=place(L,st); X=[p*2 for p in P]; o=[]; i=0
    while i<len(L):
        a=L[i]; nx=L[i+1]['t'] if i+1<len(L) else a['t']+9; free=nx-a['t']
        if a['d']>=long and free>=long:
            e=min(a['t']+a['d'],nx-.16); o.append([r3(a['t']),X[i],w,1,[[r3(e),X[i]]]]); i+=1; continue
        # плавная линия: 4–6 соседних нот ведём не отрывая пальца
        if lv and i+4<len(L) and a['down'] and (len(o)//7)%2:
            j=i+1
            while j<len(L) and j-i<5 and L[j]['t']-L[j-1]['t']<.62 and abs(X[j]-X[j-1])<=(4 if lv==1 else 6): j+=1
            if j-i>=4 and j<len(L) and L[j]['t']-L[j-1]['t']>=.12 and max(X[i:j])-min(X[i:j])>=2:
                o.append([r3(a['t']),X[i],w,1,[[r3(L[k]['t']),X[k]] for k in range(i+1,j)]]); i=j; continue
        k=0
        if free>(.75 if lv else 1.1) and a['d']>.25 and i: k=2
        elif a['down'] and a['s']>1.75 and i%3==0: k=3
        o.append([r3(a['t']),X[i],w,k]); i+=1
    if lv==2:   # вторая рука на сильных долях
        ex=[]
        for a in o:
            if a[3] in(0,3):
                q=min(W,key=lambda z:abs(z['t']-a[0]))
                if q['down']: ex.append([a[0],a[1]+6 if a[1]<=4 else a[1]-6,w,0])
        o=sorted(o+ex,key=lambda z:(z[0],z[1]))
    return o

# ---------- барабаны: 0 тарелка, 1 малый, 2 бас, 3 том, 4 хэт; [t, удар, акцент] ----------
PADS=dict(crash=0,snare=1,kick=2,tom=3,hat=4)
def drums(dr,lv):
    imp=dict(crash=1.0,kick=.95,snare=.9,tom=.8,hat=.35); g={}
    for t,k,v in dr: g.setdefault(round(t,3),[]).append((imp[k]*(.4+.6*v),PADS[k],v))
    ev=[dict(t=t,s=max(x)[0]+.15*(len(x)-1),h=sorted(x,reverse=True)) for t,x in sorted(g.items())]
    ev=thin(ev,[.42,.24,.115][lv]); o=[]
    for e in ev:
        h=[]; 
        for s,p,v in e['h']:
            if p not in [q for q,_ in h]: h.append((p,v))
        h=h[:1 if lv==0 else 2]
        if lv==1 and len(h)==2 and h[1][0]==4: h=h[:1]
        o+=[[e['t'],p,1 if v>=.8 and p in(0,1) else 0] for p,v in h]
    return o

# ---------- флейта: [t, длительность, маска отверстий, сколько отверстий] ----------
REAL={0:'111111',1:'011111',2:'111110',3:'111101',4:'111100',5:'111000',6:'110110',7:'110000',8:'101100',9:'100000',10:'011000',11:'001000'}
EASY=['1000','1100','0100','0110','0010','0011','0001']
def flute(W,lv):
    L=thin(W,[.62,.42,.25][lv]); P=place(L,[4,7,6][lv]); o=[]
    for i,a in enumerate(L):
        m='0'*P[i]+'1'+'0'*(3-P[i]) if lv==0 else EASY[P[i]] if lv==1 else REAL[(a['n']-2)%12]
        nx=L[i+1]['t'] if i+1<len(L) else a['t']+a['d']+.2; e=min(nx,a['t']+max(a['d'],min(nx-a['t'],1.6)))
        if o and o[-1][2]==m and a['t']-(o[-1][0]+o[-1][1])<.05 and o[-1][1]+e-a['t']<2.6: o[-1][1]=r3(e-o[-1][0]); o[-1][3].append(r3(a['t'])); continue
        o.append([r3(a['t']),r3(e-a['t']),m,[]])
    return o

# ---------- скрипка: движения смычка [начало, конец, [[t, высота 0..1], ...]] ----------
def violin(W,lv):
    L=thin(W,[.6,.36,.19][lv]); n=[x['n'] for x in L]; lo,hi=np.percentile(n,3),np.percentile(n,97); y=[float(np.clip((v-lo)/(hi-lo+1e-6),0,1)) for v in n]; o=[]; c=None; mx=[5,3.6,3][lv]
    for i,a in enumerate(L):
        nx=L[i+1]['t'] if i+1<len(L) else a['t']+a['d']+.3; e=min(nx,a['t']+max(a['d'],min(.9,nx-a['t'])))
        if c is None or a['t']-c[1]>.22 or (a['down'] and a['t']-c[0]>mx): 
            if c: c[1]=min(c[1],a['t']-.12)
            c=[r3(a['t']),0,[]]; o.append(c)
        c[2].append([r3(a['t']),round(y[i],3)]); c[1]=r3(e)
    for c in o: c[1]=r3(max(c[1],c[2][-1][0]+.15))
    return o

def charts(mel,dr,beats,bl):
    W=weigh(mel,beats,bl); return dict(piano=[piano(W,l) for l in range(3)],drums=[drums(dr,l) for l in range(3)],flute=[flute(W,l) for l in range(3)],violin=[violin(W,l) for l in range(3)])
def write(path,sid,end,beats,bl,ch,stems):
    d=dict(конец=r3(end),доли=[r3(x) for x in beats],размер=bl,дорожки=stems,**ch); s=json.dumps(d,ensure_ascii=False,separators=(',',':'))
    open(path,'w',encoding='utf-8').write(f'(window.НОТЫ = window.НОТЫ || {{}})[{json.dumps(sid,ensure_ascii=False)}] = {s};\n')
    dens=lambda c:'/'.join(str(len(x)) for x in c); print(sid,{k:dens(v) for k,v in ch.items()},f'{len(s)//1024} КБ')

# ---------- разбор обычной записи ----------
def analyse(f):
    import librosa
    y,sr=librosa.load(f,sr=22050,mono=True); hop=256; end=len(y)/sr; H,P=librosa.effects.hpss(y,margin=(1.0,2.0))
    env=librosa.onset.onset_strength(y=y,sr=sr,hop_length=hop,aggregate=np.median); bpm,bf=librosa.beat.beat_track(onset_envelope=env,sr=sr,hop_length=hop,tightness=120); beats=list(librosa.frames_to_time(bf,sr=sr,hop_length=hop))
    if len(beats)<4: beats=list(np.arange(.5,end,.5))
    st=float(np.median(np.diff(beats)))
    while beats[0]-st>0: beats.insert(0,beats[0]-st)
    while beats[-1]+st<end: beats.append(beats[-1]+st)
    # сильная доля: где громче всего при размере 3 или 4
    e=np.array([env[min(len(env)-1,max(0,int(b*sr/hop)-2)):int(b*sr/hop)+4].max(initial=0) for b in beats]); low=np.abs(librosa.stft(P+H,hop_length=hop))[:12].sum(0); lo=np.array([low[min(len(low)-1,int(b*sr/hop)):int(b*sr/hop)+5].max(initial=0) for b in beats]); q=e/(e.max()+1e-9)+lo/(lo.max()+1e-9)
    best=max(((q[p::m].mean()-np.delete(q,np.arange(p,len(q),m)).mean()+(.03 if m==4 else 0),m,p) for m in(3,4) for p in range(m))); bl,ph=best[1],best[2]; beats=beats[ph:]
    # ноты: начала звуков, сдвинутые к сетке, если они рядом с ней
    on=librosa.onset.onset_detect(onset_envelope=env,sr=sr,hop_length=hop,backtrack=False,units='frames',delta=.05,wait=4); B=np.array(beats)
    def snap(t):
        if t<B[0] or t>B[-1]: return t
        g=np.interp(t,B,np.arange(len(B))); n=min((round(g*d)/d for d in(4,3)),key=lambda z:abs(z-g)); u=float(np.interp(n,np.arange(len(B)),B)); return u if abs(u-t)<.045 else t
    f0,vf,_=librosa.pyin(H,fmin=110,fmax=1400,sr=sr,hop_length=hop,frame_length=2048); C=np.abs(librosa.cqt(H,sr=sr,hop_length=hop,fmin=librosa.midi_to_hz(48),n_bins=48)); mel=[]; ts=[f*hop/sr for f in on]
    for i,k in enumerate(on):
        k2=on[i+1] if i+1<len(on) else min(k+60,len(env)); a,b=k+2,max(k+4,min(k2,k+26)); z=f0[a:b][~np.isnan(f0[a:b])] if a<len(f0) else []
        n=float(np.median(librosa.hz_to_midi(z))) if len(z)>2 else 48+int(np.argmax((C[:,a:b].mean(1) if a<C.shape[1] else np.zeros(48))*np.linspace(.7,1.25,48)))
        rms=np.sqrt((y[k*hop:k2*hop]**2).reshape(-1)); s=float(rms[:hop*4].mean()+1e-6); d=(k2-k)*hop/sr; fr=[float(np.sqrt((y[j*hop:(j+4)*hop]**2).mean())) for j in range(k,k2,4)]; m=max(fr) if fr else 1
        for q2,v in enumerate(fr):
            if v<.18*m: d=q2*4*hop/sr; break
        mel.append([snap(ts[i]),max(.1,d*.95),round(n),min(1,float(env[k]/(np.percentile(env[on],92)+1e-9)))])
    # ударные: полосы частот перкуссионной части
    S=np.abs(librosa.stft(P,hop_length=hop)); fr=librosa.fft_frequencies(sr=sr); band=lambda a,b:np.maximum(0,np.diff(np.log1p(20*S[(fr>=a)&(fr<b)]).mean(0),prepend=0)); E=dict(kick=band(30,130),tom=band(130,320),snare=band(400,3500),hat=band(6000,11000)); T={k:np.percentile(v,97)+1e-9 for k,v in E.items()}; pe=librosa.onset.onset_strength(y=P,sr=sr,hop_length=hop); po=librosa.onset.onset_detect(onset_envelope=pe,sr=sr,hop_length=hop,units='frames',delta=.04,wait=4); dr=[]
    if len(po)<len(on)*.4: po=on
    top=np.percentile(pe[po],95) if len(po) else 1
    for k in po:
        v={n:float(x[max(0,k-2):k+4].max()/T[n]) for n,x in E.items()}; t=snap(k*hop/sr); g=min(1,float(pe[k]/top)); o=sorted(v,key=v.get,reverse=True); i=np.argmin(abs(B-t)); first=o[0]
        if g>.93 and i%(bl*4)==0: dr+=[[t,'crash',g],[t,'kick',g]]; continue
        dr.append([t,first,.35+.65*g])
        if v[o[1]]>.8*v[o[0]]: dr.append([t,o[1],.3+.5*g])
    LATE=.038   # детектор слышит начало звука на столько позже
    for L in(mel,dr):
        for z in L: z[0]=float(z[0]-LATE)
        L.sort(key=lambda z:z[0])
    u=[]; [u.append(m) for m in mel if not u or m[0]-u[-1][0]>.06]
    return dict(end=end,beats=[float(b-LATE) for b in beats],bl=bl,mel=u,dr=dr,bpm=60/st)
def main():
    p=argparse.ArgumentParser(); p.add_argument('file'); p.add_argument('--id',required=True); p.add_argument('--name',default='Без названия'); p.add_argument('--by',default=''); p.add_argument('--out',default=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','песни')); p.add_argument('--shift',type=float,default=0,help='сдвиг нот в секундах'); a=p.parse_args()
    d=os.path.join(a.out,a.id); os.makedirs(d,exist_ok=True); f=os.path.join(d,'всё вместе.mp3'); subprocess.run(['ffmpeg','-y','-v','error','-i',a.file,'-af','loudnorm=I=-15:TP=-1.5','-ar','44100','-b:a','128k',f],check=True)
    r=analyse(f); mv=lambda L:[[x[0]+a.shift]+list(x[1:]) for x in L if x[0]+a.shift>.8]; ch=charts(mv(r['mel']),mv(r['dr']),[b+a.shift for b in r['beats']],r['bl']); write(os.path.join(a.out,a.id+'.js'),a.id,r['end'],r['beats'],r['bl'],ch,None)
    print(f"темп {r['bpm']:.0f}, размер {r['bl']}/4\nв «песни.js»:\n  {{ файл: {json.dumps(a.id)}, имя: {json.dumps(a.name,ensure_ascii=False)}, автор: {json.dumps(a.by,ensure_ascii=False)}, темп: {r['bpm']:.0f} }},")
if __name__=='__main__': main()
