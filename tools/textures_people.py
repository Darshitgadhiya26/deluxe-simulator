# The newest villagers. Run after textures.py: python3 tools/textures_people.py <rocketbox-dir>
src=open('tools/textures_more.py').read(); exec(src.split('black=(.05')[0].split('\n',2)[2] if 0 else src.split('# ---- owner 1')[0].split("black=(")[0]); import glob
black=(.05,.06,.08)
def tag(d): return os.path.basename(glob.glob(D+A+d+'*_head_color.tga')[0]).split('_head')[0]
def sm(m,s=3): return cv2.GaussianBlur(m.astype(F),(0,0),s)[...,None]
def flat(L,mid,k=1.0): return np.clip(1+(L/mid-1)*k,.35,1.35)  # keeps the folds of the cloth, drops its old shade
def dots(step,r,ring=2):
    d=np.zeros((2048,2048),F)
    for j in range(0,2048,step):
        for i in range(0,2048,step): cv2.circle(d,(i+(step//2 if (j//step)%2 else 0),j),r,1,ring,cv2.LINE_AA)
    return d[...,None]
def woman(s,out,size,skin,blouse,dot,pearl=(.30,.70,.90)):
    t=s+tag(s); h=load(A+t+'_head_color.tga'); e0=h.copy(); L=lum(h); sat=h.max(2)-h.min(2)
    m=np.clip((.40-L)/.12,0,1)*((Y<235)|((Y>300)&(X>100))); m*=1-ell(250*K,150*K,95*K,75*K,30); m=sm(m,3); br=(ell(205*K,118*K,34*K,12*K,8)+ell(295*K,118*K,34*K,12*K,8))[...,None]*np.clip((.52-L)/.1,0,1)[...,None]
    h=h*skin*(1-m)+h*np.array([.42,.36,.33],F)*m; h=h*(1-br*.55); cv2.circle(h,(int(250*K),int(104*K)),17,(.06,.05,.72),-1,cv2.LINE_AA)
    lip=ell(250*K,202*K,23*K,8*K,7)[...,None]; h=h*(1-lip*.55)+h*np.array([.62,.55,1.12],F)*lip*.55; save(out+'_head',np.where(keep,e0,h).astype(F),size)
    b=load(A+t+'_body_color.tga'); L=lum(b)[...,None]; return t,b,L
SKW=np.array([.62,.70,.77],F)
s='Adults/Female_Adult_02/Textures/'
for out,size,bl,dt in (('gauri',1024,(.16,.42,.10),(.40,.92,1.0)),('ben',512,(.18,.08,.62),(.45,.88,1.0))):
    t,b,L=woman(s,out,size,SKW,bl,dt); skin=((Y<150)&((X<165)|(X>335)))|((Y>372)&((X<150)|(X>355))); dn=(Y>255)&(Y<376)&((X<160)|(X>338)); knit=~skin&~dn&(Y<435); edge=(((X<28)|(X>472))&(Y>140)&(Y<256))|((np.hypot((X-250)/33,(Y-230)/46)<1))|((Y>372)&(Y<435)&(X>150)&(X<355))
    d=dots(46,7); c=np.array(bl,F)*(1-d)+np.array(dt,F)*d; g=np.array([.16,.60,.86],F); b=np.where(skin[...,None],b*SKW,np.where(edge[...,None],g*flat(L,.8,.9),np.where(knit[...,None],c*flat(L,.72,1.3),b*.5))).astype(F); save(out+'_body',b,size); norms(t,out,512 if size>512 else 256)
s='Adults/Female_Adult_07/Textures/'; t,b,L=woman(s,'hansa',1024,np.array([.66,.74,.80],F),0,0); skin=((Y<140)&((X<95)|(X>405)))|((Y>222)&(Y<262)&(np.abs(X-250)<27)&(L[...,0]>.3)); jean=(Y>268)&(Y<440)&((X<152)|(X>342)); sat=(b.max(2)-b.min(2)); inn=(Y>255)&(Y<312)&(np.abs(X-250)<16)&(b[...,2]>.45); cuff=((X<22)|(X>478))&(Y>140)&(Y<252)
Ls=cv2.GaussianBlur(L[...,0],(0,0),1.2)[...,None]; b=np.where(skin[...,None],b*np.array([.66,.74,.80],F),np.where(inn[...,None]|cuff[...,None],np.array([.18,.62,.88],F)*flat(L,.3,.4),np.where(jean[...,None],b*.6,np.array([.46,.12,.52],F)*flat(Ls,.135,.75)))).astype(F); save('hansa_body',b,1024); norms(t,'hansa',512)
# ---- Keshubhai the farmer, and the old men on the benches: white kediyu and turban
s='Professions/Gardener_Male_01/Textures/'; t=s+tag(s); h=load(A+t+'_head_color.tga'); e0=h.copy(); L=lum(h); m=sm(np.clip((.45-L)/.15,0,1)*(Y<210)*(1-ell(250*K,150*K,85*K,60*K,20))*((h.max(2)-h.min(2))<.12),3); h=h*np.array([.50,.58,.64],F)*(1-m)+np.clip(L[...,None]*1.7+.22,0,.8)*np.array([.95,.97,1],F)*m; h=strands(h,250*K,190*K,46*K,10,14,(.60,.63,.65),1900,droop=20); save('keshu_head',np.where(keep,e0,h).astype(F),1024)
b=load(A+t+'_body_color.tga'); L=lum(b)[...,None]; Ls=cv2.GaussianBlur(L[...,0],(0,0),1.5)[...,None]; boot=((b[...,2]-b[...,0])>.28)&(L[...,0]>.3)&((Y<232)|(Y>430)); glove=(Y>402)&((X<122)|(X>378)); shirt=(L[...,0]>.42)&~boot&~glove
b=np.where(glove[...,None],np.array([.27,.38,.54],F)*flat(L,.62,.9),np.where(boot[...,None],np.array([.10,.17,.30],F)*flat(L,.6,.8),np.where(shirt[...,None],np.array([.80,.86,.88],F)*flat(L,.62,.4),np.array([.79,.86,.89],F)*flat(Ls,.19,.62)))).astype(F); save('keshu_body',b,1024); norms(t,'keshu',512)
# ---- Jadavbhai, conductor on the state bus: khaki uniform and cap
s='Professions/Security_Male_01/Textures/'; t=s+tag(s); h=load(A+t+'_head_color.tga'); e0=h.copy(); L=lum(h)[...,None]; cap=((Y>300)&(X>178)&(L[...,0]<.42)&~((Y<350)&(np.abs(X-250)<75)&(L[...,0]>.28)))[...,None]; h=np.where(cap,np.array([.24,.40,.50],F)*flat(L,.2,.5),h*np.array([.50,.61,.66],F)).astype(F); h=strands(h,250*K,192*K,42*K,10,12,(.30,.32,.34),1700,droop=14); save('jadav_head',np.where(keep,e0,h).astype(F),1024)
b=load(A+t+'_body_color.tga'); L=lum(b); sk=((Y>400)&((X<140)|(X>360))&((b[...,2]-b[...,0])>.08)); shoe=(Y>412)&(((X>140)&(X<205))|((X>300)&(X<372))); pants=((X<166)|(X>322))&(Y<232); belt=(Y>180)&(Y<196)&(X>165)&(X<325); L2=L.copy()
for cx,cy,r in((75,260,15),(428,260,15)): q=ell(cx*K,cy*K,r*K,r*K,10); L2=L2*(1-q)+.31*q
q=np.zeros_like(L); q[int(222*K):int(234*K),int(262*K):int(292*K)]=1; q[int(236*K):int(252*K),int(196*K):int(306*K)]=1; q=cv2.GaussianBlur(q,(0,0),6); L2=L2*(1-q)+(.27+.1*(L2-.1))*q; L2=L2[...,None]; kh=np.array([.30,.50,.62],F)
b=np.where(sk[...,None],b*np.array([.60,.66,.64],F),np.where(shoe[...,None],b,np.where(belt[...,None],np.array([.08,.14,.24],F)*flat(L2,.2,.4),np.where(pants[...,None],kh*.86*flat(L2,.12,.45),kh*flat(L2,.29,.75))))).astype(F); save('jadav_body',b,1024); norms(t,'jadav',512)
# ---- Paresh from the diamond workshop: maroon sweater
s='Adults/Male_Adult_02/Textures/'; t=s+tag(s); head(t+'_head_color.tga','paresh',skin=np.array([.58,.66,.72],F),hair=(.42,.40,.40),cut=.42,tache=(191,30,6,black,900,7)); b=body(t+'_body_color.tga'); L=lum(b)[...,None]; w=sm(((L[...,0]>.42)&~((Y>405)&((X<130)|(X>370)))&(Y>205)&((X<160)|(X>340)))|((X>158)&(X<342)&(Y<420)&(L[...,0]>.42)),2); st=(((Y%50)<7))[...,None]; b=b*(1-w)+np.where(st,np.array([.62,.76,.82],F),np.array([.16,.13,.50],F))*flat(L,.70,1.3)*w; save('paresh_body',b,1024); norms(t,'paresh',512)
# ---- Bholo's head cloth: a red checked gamchho
h=cv2.imread(OUT+'bholo_head.jpg').astype(F)/255; n=h.shape[0]; yy,xx=np.mgrid[0:n,0:n]*500/n; L=lum(h)[...,None]; ck=((xx%22)<9).astype(F)*.5+((yy%22)<9)*.5; m=cv2.GaussianBlur((((yy>352)&(xx>96)|((yy<118)&((xx<176)|(xx>352))&(np.hypot(xx-250,yy-130)>118)))&(L[...,0]>.42)).astype(F),(0,0),1)[...,None]
if h[int(n*.85),int(n*.6)].min()>.5: h=h*(1-m)+(np.array([.13,.10,.62],F)*(1-ck[...,None])+np.array([.82,.88,.92],F)*ck[...,None])*np.clip(L/.72,.3,1.25)*m; cv2.imwrite(OUT+'bholo_head.jpg',np.clip(h*255,0,255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,88])
