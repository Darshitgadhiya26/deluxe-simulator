# Adapts the MIT-licensed Rocketbox textures to Kathiawadi characters. Run: python3 tools/textures.py <rocketbox-dir>
import sys, numpy as np, cv2
from PIL import Image
D=sys.argv[1]+'/Assets/'; OUT='build/tex/'
import os; os.makedirs(OUT,exist_ok=True)
rng=np.random.default_rng(7)
def load(p): return np.asarray(Image.open(D+p).convert('RGB'))[...,::-1].astype(np.float32)/255  # BGR
def lum(i): return i@np.array([.114,.587,.299],np.float32)
def save(n,i,size,q=86): cv2.imwrite(OUT+n+'.jpg',cv2.resize(np.clip(i*255,0,255).astype(np.uint8),(size,size),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_JPEG_QUALITY,q])
def ell(cx,cy,rx,ry,blur=25):
    m=np.zeros((2048,2048),np.float32); cv2.ellipse(m,(int(cx),int(cy)),(int(rx),int(ry)),0,0,360,1,-1,cv2.LINE_AA); return cv2.GaussianBlur(m,(0,0),blur) if blur else m
K=4.096
def strands(img,cx,cy,half,rise,thick,col,n,droop=0.0):
    """moustache: many short hair strokes on both sides of the nose"""
    ov=img.copy()
    for i in range(n):
        s=rng.choice([-1,1]); t=rng.random()**.8
        x=cx+s*(t*half); y=cy-rise*np.sin(min(t*1.1,1)*np.pi*.5)*.25+droop*t*t+rng.normal(0,thick*(1-t*.75))
        L=rng.uniform(14,34); a=(.15+.55*t)+rng.normal(0,.18)
        c=np.array(col)*rng.uniform(.6,1.5)
        cv2.line(ov,(int(x),int(y)),(int(x+s*L*np.cos(a)),int(y+L*np.sin(a)*.8)),tuple(float(v) for v in c),2,cv2.LINE_AA)
    return ov
# ---- Bhikhukaka: grey hair and beard
h=load('Avatars/Adults/Male_Adult_15/Textures/m204_head_color.tga'); L=lum(h)
sat=h.max(2)-h.min(2)
m=np.clip((.36-L)/.16,0,1)*np.clip((.30-sat)/.1,0,1); m[int(330*K):]=0; m[L<.004]=0
for ex in (208,292): m*=1-ell(ex*K,133*K,24*K,11*K,14)
m*=1-ell(250*K,184*K,16*K,6*K,8); m=cv2.GaussianBlur(m,(0,0),2.2)[...,None]
hi=cv2.GaussianBlur(L,(0,0),6); det=(L-hi)[...,None]
grey=np.clip(.52+det*1.5+(L[...,None]-.12)*.5,0.26,.80)*np.array([.96,.98,1.0],np.float32)
h=h*(1-m)+grey*m
h=strands(h,250*K,193*K,40*K,10,13,(.62,.65,.67),1700,droop=26)
Y,X=np.mgrid[0:2048,0:2048]/K
cap=(((Y>315)&(Y<392)&(X>57)&(X<435))|((X-430)**2+(Y-430)**2<78**2))[...,None]
h=np.where(cap,np.array([.80,.84,.86],np.float32)*(.72+.5*L[...,None]),h)
save('bhikhu_head',h,1024); save('bhikhu_body',load('Avatars/Adults/Male_Adult_15/Textures/m204_body_color.tga')*np.array([.93,.97,1.0]),1024)
# ---- Rameshbhai: browner skin, black hair, moustache, dark eyes
h=load('Avatars/Adults/Male_Adult_14/Textures/m012_head_color.tga'); L=lum(h); sat=h.max(2)-h.min(2)
hair=np.clip((.50-L)/.16,0,1)*np.clip((.34-sat)/.1,0,1); hair[int(300*K):]=0; hair=cv2.GaussianBlur(hair,(0,0),4)[...,None]
top=np.zeros((2048,2048,1),np.float32); top[:int(405*K)]=1
skin=h*np.array([.55,.62,.66],np.float32); skin=skin*.88+.02*np.array([.5,.8,1])
dark=h*np.array([.38,.36,.36],np.float32)
e0=h.copy(); h=top*(skin*(1-hair)+dark*hair)+(1-top)*h
h=strands(h,250*K,194*K,37*K,8,12,(.05,.06,.08),1500,droop=10)
def iris(img,cx,cy):
    r=ell(cx*K,cy*K,9*K,9*K,4)[...,None]; return img*(1-r)+img*np.array([.35,.55,.8],np.float32)*.75*r
keep=(((Y>300)&(X<76))|((Y>402)&(X<178)))[...,None]; h=np.where(keep,e0,h).astype(np.float32); h=iris(h,130,466)
save('ramesh_head',h,1024)
b=load('Avatars/Adults/Male_Adult_14/Textures/m012_body_color.tga'); hsv=cv2.cvtColor(b,cv2.COLOR_BGR2HSV)
sk=np.zeros((2048,2048),np.float32); sk[int(418*K):,:int(120*K)]=1; sk[int(418*K):,int(382*K):]=1; sk=cv2.GaussianBlur(sk,(0,0),6)[...,None]
shirt=np.clip((.16-(b.max(2)-b.min(2)))/.05,0,1)[...,None]
b2=b*(1-shirt)+(lum(b)[...,None]*np.array([1.85,1.62,1.36],np.float32)*.95)*shirt
b=b2*(1-sk)+b*np.array([.55,.62,.66],np.float32)*.92*sk
save('ramesh_body',b,1024)
# ---- Bholo: darker skin, khaki driver's shirt, heavy moustache
h=load('Avatars/Professions/Wood_Male_01/Textures/m110_head_color.tga'); L=lum(h); sat=h.max(2)-h.min(2)
face=np.zeros((2048,2048,1),np.float32); face[int(80*K):int(355*K)]=1
sm=cv2.resize((h*255).astype(np.uint8),(512,512),interpolation=cv2.INTER_AREA); q=512/500
gm=np.zeros((512,512),np.uint8); cv2.ellipse(gm,(int(250*q),int(233*q)),(int(47*q),int(46*q)),0,0,360,255,-1)
cv2.rectangle(gm,(int(222*q),int(180*q)),(int(278*q),int(214*q)),0,-1)
fill=cv2.GaussianBlur(cv2.inpaint(sm,gm,7,cv2.INPAINT_TELEA),(0,0),3); fill=cv2.resize(fill,(2048,2048),interpolation=cv2.INTER_CUBIC).astype(np.float32)/255
g=cv2.GaussianBlur(cv2.resize(gm,(2048,2048)).astype(np.float32)/255,(0,0),12)[...,None]*.80
h=h*(1-g)+fill*(.90+.16*rng.random((2048,2048,1),dtype=np.float32))*g
h=h*(1-face)+h*np.array([.70,.74,.80],np.float32)*face
h=strands(h,250*K,194*K,40*K,8,15,(.03,.035,.05),2000,droop=22)
save('bholo_head',h,1024)
b=load('Avatars/Professions/Wood_Male_01/Textures/m110_body_color.tga'); Lb=lum(b)[...,None]
cen=np.zeros((2048,2048,1),np.float32); cen[:int(395*K),int(155*K):int(345*K)]=1
sl=np.zeros((2048,2048,1),np.float32); sl[int(215*K):int(418*K),:int(160*K)]=1; sl[int(215*K):int(418*K),int(340*K):]=1
blue=np.clip((b[...,0]-b[...,2]+.02)/.05,0,1)[...,None]; mk=np.clip(cen+sl,0,1)*blue
b=b*(1-mk)+Lb*np.array([.62,.93,1.12],np.float32)*mk
sk=np.zeros((2048,2048,1),np.float32); sk[int(418*K):,:int(118*K)]=1; sk[int(418*K):,int(382*K):]=1
b=b*(1-sk)+b*np.array([.70,.74,.80],np.float32)*sk; save('bholo_body',b,1024)
# ---- Jigo: remove the small chest mark, fresher colour
h=load('Avatars/Adults/Male_Adult_17/Textures/m022_head_color.tga'); save('jigo_head',h*np.array([.92,.95,1.0]),1024)
b8=(load('Avatars/Adults/Male_Adult_17/Textures/m022_body_color.tga')*255).astype(np.uint8)
mm=np.zeros((2048,2048),np.uint8); mm[int(238*K):int(262*K),int(250*K+12):int(295*K)]=255
b=cv2.inpaint(b8,mm,9,cv2.INPAINT_TELEA).astype(np.float32)/255
hsv=cv2.cvtColor(b,cv2.COLOR_BGR2HSV); bl=np.clip((hsv[...,1]-.55)/.15,0,1)*((hsv[...,0]>195)&(hsv[...,0]<240)); hsv2=hsv.copy(); hsv2[...,0]=8; hsv2[...,1]*=.86; hsv2[...,2]=np.clip(hsv[...,2]*1.25,0,1)
b=b*(1-bl[...,None])+cv2.cvtColor(hsv2,cv2.COLOR_HSV2BGR)*bl[...,None]; save('jigo_body',b,1024)
for k,p in dict(bhikhu='Adults/Male_Adult_15/Textures/m204',ramesh='Adults/Male_Adult_14/Textures/m012',bholo='Professions/Wood_Male_01/Textures/m110',jigo='Adults/Male_Adult_17/Textures/m022').items():
    for part in('head','body'): save(f'{k}_{part}_n',load(f'Avatars/{p}_{part}_normal.tga'),512,88)
c=load('Animals/Cow_Brown_01/Textures/cow_brown_color.tga'); save('cow',c,512)
# ==== Phase 3: background people
# ---- the tea seller: Male_Adult_08, browner skin, moustache, maroon shirt
h=load('Avatars/Adults/Male_Adult_08/Textures/m014_head_color.tga'); L=lum(h); sat=h.max(2)-h.min(2); e0=h.copy()
hair=np.clip((.42-L)/.14,0,1)*np.clip((.34-sat)/.1,0,1); hair[int(300*K):]=0; hair=cv2.GaussianBlur(hair,(0,0),4)[...,None]
h=h*np.array([.55,.62,.68],np.float32)*(1-hair)+h*np.array([.30,.27,.25],np.float32)*hair
h=strands(h,250*K,190*K,34*K,8,11,(.05,.06,.08),1300,droop=8)
Y,X=np.mgrid[0:2048,0:2048]/K; keep=(((Y>298)&(X<72))|((Y>402)&(X<178)))[...,None]; h=np.where(keep,e0,h).astype(np.float32); h=iris(h,130,466); save('chai_head',h,512)
b=load('Avatars/Adults/Male_Adult_08/Textures/m014_body_color.tga'); Lb=lum(b)[...,None]; blue=np.clip((b[...,0]-b[...,2]-.05)/.06,0,1)[...,None]*np.clip((Lb-.25)/.1,0,1)
skin=np.clip((b[...,2]-b[...,0]-.08)/.06,0,1)[...,None]
b=(b*(1-blue)+Lb*np.array([.34,.30,.98],np.float32)*blue)*(1-skin)+b*np.array([.55,.62,.68],np.float32)*skin; save('chai_body',b,512)
# ---- village woman: Female_Adult_06 with a bandhani-style odhni
h=load('Avatars/Adults/Female_Adult_06/Textures/f202_head_color.tga'); L=lum(h)[...,None]; sat=(h.max(2)-h.min(2))[...,None]
clo=np.clip((.11-sat)/.05,0,1)*np.clip((L-.2)/.1,0,1); eyebox=((Y>425)&(X<182))[...,None]; clo=np.where(eyebox,0,clo)
dots=np.zeros((2048,2048),np.float32)
for j in range(0,2048,44):
    for i in range(0,2048,44): cv2.circle(dots,(i+(22 if (j//44)%2 else 0),j),7,1,2,cv2.LINE_AA)
dots=dots[...,None]; col=np.array([.22,.10,.86],np.float32); od=L*1.12*(col*(1-dots)+np.array([.35,.85,1.0],np.float32)*dots)
face=h*np.array([.66,.74,.80],np.float32); h=np.where(eyebox,h,face*(1-clo)+od*clo).astype(np.float32); cv2.circle(h,(int(250*K),int(118*K)),17,(.05,.05,.75),-1,cv2.LINE_AA); save('ben_head',h,512)
b=load('Avatars/Adults/Female_Adult_06/Textures/f202_body_color.tga'); L=lum(b)[...,None]
hs=((Y<150)&((X<168)|(X>332)))[...,None]; hem=np.clip((np.abs((X-250))<90)&((Y<16)|(Y>478)),0,1).astype(np.float32)[...,None]
b=np.where(hs,b*np.array([.72,.80,.86],np.float32),L*(np.array([1.45,1.25,.30],np.float32)*(1-hem)+np.array([.4,1.6,2.1],np.float32)*hem)).astype(np.float32); save('ben_body',b,512)
# ---- two more villagers from the first set, in other clothes
h=load('Avatars/Adults/Male_Adult_15/Textures/m204_head_color.tga'); L=lum(h); cap=(((Y>315)&(Y<392)&(X>57)&(X<435))|((X-430)**2+(Y-430)**2<78**2))[...,None]; h=np.where(cap,np.array([.90,.93,.94],np.float32)*(.72+.5*L[...,None]),h*np.array([.80,.85,.9],np.float32)).astype(np.float32); save('babu_head',h,512)
b=load('Avatars/Adults/Male_Adult_15/Textures/m204_body_color.tga'); sat=(b.max(2)-b.min(2))[...,None]; c=np.clip((.12-sat)/.05,0,1); c[:int(222*K),:int(160*K)]=0; c[:int(222*K),int(340*K):]=0; b=b*(1-c)+b*np.array([.42,.66,.80],np.float32)*c; save('babu_body',b,512)
b=cv2.imread(OUT+'ramesh_body.jpg').astype(np.float32)/255; bl=np.clip((b[...,0]-b[...,2]-.02)/.05,0,1)[...,None]; Lb=lum(b)[...,None]; b=b*(1-bl)+Lb*np.array([.62,1.02,.72],np.float32)*bl; cv2.imwrite(OUT+'kanu_body.jpg',cv2.resize((np.clip(b,0,1)*255).astype(np.uint8),(512,512),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_JPEG_QUALITY,86])
cv2.imwrite(OUT+'kanu_head.jpg',cv2.resize(cv2.imread(OUT+'ramesh_head.jpg'),(512,512),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_JPEG_QUALITY,86])
for k,p in dict(chai='Adults/Male_Adult_08/Textures/m014',ben='Adults/Female_Adult_06/Textures/f202',babu='Adults/Male_Adult_15/Textures/m204',kanu='Adults/Male_Adult_14/Textures/m012').items():
    for part in('head','body'): save(f'{k}_{part}_n',load(f'Avatars/{p}_{part}_normal.tga'),256,86)
