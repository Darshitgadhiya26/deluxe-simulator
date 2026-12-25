# More villagers and the five shop-owner looks. Run after textures.py: python3 tools/textures_more.py <rocketbox-dir>
exec(open('tools/textures.py').read().split('# ---- Bhikhukaka')[0])
F=np.float32; Y,X=np.mgrid[0:2048,0:2048]/K; SK=np.array([.56,.63,.69],F); A='Avatars/'
keep=(((Y>300)&(X<76))|((Y>402)&(X<178)))[...,None]                     # mouth inside and eye
hands=cv2.GaussianBlur((((Y>419))&((X<116)|(X>384))).astype(F),(0,0),5)[...,None]
torso=((X>148)&(X<352)&(Y<405)&~((Y>205)&((X<158)|(X>342)))); sleeve=((Y>219)&(Y<419)&((X<156)|(X>344)))
def iris(img,cx=130,cy=466): r=ell(cx*K,cy*K,9*K,9*K,4)[...,None]; return img*(1-r)+img*np.array([.35,.55,.8],F)*.75*r
def head(src,out,skin=SK,hair=(.32,.29,.27),cut=.42,tache=None,size=1024,grey=False,fix=None):
    h=load(A+src); 
    if fix is not None: h=fix(h)
    e0=h.copy(); L=lum(h); sat=h.max(2)-h.min(2)
    m=np.clip((cut-L)/.14,0,1)*np.clip((.34-sat)/.1,0,1); m[int(300*K):]=0; m=cv2.GaussianBlur(m,(0,0),4)[...,None]
    if grey: m*=0
    h=h*skin*(1-m)+h*np.array(hair,F)*m
    if tache: h=strands(h,250*K,tache[0]*K,tache[1]*K,8,tache[2],tache[3],tache[4],droop=tache[5])
    save(out+'_head',iris(np.where(keep,e0,h).astype(F)),size)
def norms(src,out,size): 
    for p in('head','body'): save(f'{out}_{p}_n',load(f'{A}{src}_{p}_normal.tga'),size,82)
def body(src): b=load(A+src); return b*(1-hands)+b*SK*hands
def owner(b,mask,out):
    """cloth goes to neutral grey so the game can dye it; the mask says where the cloth is"""
    m=cv2.GaussianBlur(mask.astype(F),(0,0),2)[...,None]; L=lum(b)[...,None]; ok=m*(L>.12); mean=(L*ok).sum()/ok.sum(); g=np.clip(L/mean*.74,0,1.0); save(out+'_body',b*(1-m)+g*m,1024); cv2.imwrite(OUT+out+'_mask.jpg',cv2.resize((m[...,0]*255).astype(np.uint8),(512,512),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_JPEG_QUALITY,80])
black=(.05,.06,.08)
# ---- owner 1, the young seth: white shirt
s='Professions/Business_Male_06/Textures/'; import glob
def tag(d): return os.path.basename(glob.glob(D+A+d+'*_head_color.tga')[0]).split('_head')[0]
t=s+tag(s); head(t+'_head_color.tga','owner1',tache=(195,34,9,black,1100,8)); b=body(t+'_body_color.tga'); sat=b.max(2)-b.min(2); owner(b,(torso|sleeve)&(sat<.12)&(lum(b)>.2),'owner1'); norms(t,'owner1',512)
# ---- owner 2, moustache, half-open shirt
s='Adults/Male_Adult_08/Textures/'; t=s+tag(s); head(t+'_head_color.tga','owner2',skin=np.array([.50,.57,.64],F),hair=(.30,.27,.25),tache=(190,36,12,black,1700,10)); b=body(t+'_body_color.tga'); blue=np.clip((b[...,0]-b[...,2]-.05)/.06,0,1)*np.clip((lum(b)-.25)/.1,0,1); owner(b,blue*((torso|sleeve)|((Y>200)&(Y<430))),'owner2'); norms(t,'owner2',512)
# ---- owner 3, bald with a moustache: the head already made for Rameshbhai, no change needed there
s='Adults/Male_Adult_14/Textures/'; t=s+tag(s); cv2.imwrite(OUT+'owner3_head.jpg',cv2.imread(OUT+'ramesh_head.jpg')); b=body(t+'_body_color.tga'); shirt=np.clip((.16-(b.max(2)-b.min(2)))/.05,0,1)*(torso|sleeve|((Y>200)&(Y<430)&(X>120)&(X<380))); owner(b,shirt,'owner3'); norms(t,'owner3',512)
# ---- owner 4, kaka with a grey beard and a waistcoat
s='Adults/Male_Adult_05/Textures/'; t=s+tag(s); head(t+'_head_color.tga','owner4',hair=(.62,.62,.62),cut=.36); b=body(t+'_body_color.tga'); hsv=cv2.cvtColor(b,cv2.COLOR_BGR2HSV); gr=(hsv[...,0]>70)&(hsv[...,0]<170)&(hsv[...,1]>.12)|((Y>219)&(Y<419)&((X<150)|(X>350))); gr&=(Y>185); owner(b,gr,'owner4'); norms(t,'owner4',512)
# ---- owner 5, the young one in a track jacket
s='Adults/Male_Adult_10/Textures/'; t=s+tag(s); head(t+'_head_color.tga','owner5',skin=np.array([.72,.70,.70],F),hair=(.6,.55,.5),cut=.30); b=body(t+'_body_color.tga'); hsv=cv2.cvtColor(b,cv2.COLOR_BGR2HSV); red=np.clip((hsv[...,1]-.42)/.12,0,1)*((hsv[...,0]<16)|(hsv[...,0]>345))*(Y<475)*(hands[...,0]<.1)*(hsv[...,2]>.12); owner(b,red,'owner5'); norms(t,'owner5',512)
# ---- Kana Master: grey hair, tweed jacket, teacher's look
s='Adults/Male_Adult_03/Textures/'; t=s+tag(s); head(t+'_head_color.tga','kana',skin=np.array([.54,.62,.68],F),grey=True,tache=(194,34,10,(.6,.63,.66),1300,16)); b=body(t+'_body_color.tga'); save('kana_body',b*np.array([.86,.95,1.02],F),1024); norms(t,'kana',512)
# ---- Chhotu: dark hair, mustard T-shirt, no necklace
s='Adults/Male_Adult_06/Textures/'; t=s+tag(s)
def noneck(h):
    m=np.zeros((2048,2048),np.uint8); m[int(294*K):int(348*K),int(50*K):int(450*K)]=255; f=cv2.GaussianBlur(h,(0,0),40); src=f[int(286*K)][None,:,:]; g=cv2.GaussianBlur((m/255).astype(F),(0,0),8)[...,None]; return h*(1-g)+np.repeat(src,2048,0)*g
head(t+'_head_color.tga','chhotu',hair=(.24,.24,.26),cut=.55,fix=noneck); b=body(t+'_body_color.tga'); hsv=cv2.cvtColor(b,cv2.COLOR_BGR2HSV); m=(np.clip((hsv[...,1]-.45)/.15,0,1)*((hsv[...,0]<14)|(hsv[...,0]>346))*(torso|sleeve))[...,None]; arm=(((Y>355)&(Y<419)&((X<130)|(X>370)))&(hsv[...,1]<.5))[...,None]*(1-m); L=lum(b)[...,None]; b=b*(1-m)+L*np.array([.42,1.75,2.35],F)*1.05*m; b=b*(1-arm)+b*SK*arm; save('chhotu_body',b,1024); norms(t,'chhotu',512)
# ---- Tino, the schoolboy: plain orange T-shirt
s='Children/Male_Child_01/Textures/'; t=s+tag(s); head(t+'_head_color.tga','tino',skin=np.array([.54,.61,.68],F),hair=(.5,.45,.42),cut=.34); b=body(t+'_body_color.tga'); b8=(np.clip(b,0,1)*255).astype(np.uint8); mm=np.zeros((2048,2048),np.uint8); mm[int(268*K):int(346*K),int(218*K):int(282*K)]=255; q=cv2.inpaint(cv2.resize(b8,(512,512)),cv2.resize(mm,(512,512)),5,cv2.INPAINT_TELEA); q=cv2.resize(cv2.GaussianBlur(q,(0,0),2),(2048,2048)).astype(F)/255; g=cv2.GaussianBlur((mm/255).astype(F),(0,0),8)[...,None]; b=b*(1-g)+q*g
hsv=cv2.cvtColor(b.astype(F),cv2.COLOR_BGR2HSV); m=(np.clip((hsv[...,1]-.45)/.15,0,1)*((hsv[...,0]>190)&(hsv[...,0]<240))*(torso|sleeve|((Y>200)&(Y<420)&(X>130)&(X<370))))[...,None]; L=lum(b)[...,None]; st=((Y%26)<6)[...,None]*1.0; b=b*(1-m)+L*(np.array([.35,1.35,2.9],F)*(1-st)+np.array([2.6,2.7,2.75],F)*st)*m; save('tino_body',b,1024); norms(t,'tino',512)
# ---- Viki, the trickster: pencil moustache, cream blazer over a pink dotted shirt
s='Adults/Male_Adult_07/Textures/'; t=s+tag(s); head(t+'_head_color.tga','viki',skin=np.array([.58,.65,.71],F),hair=(.34,.34,.36),cut=.40,tache=(193,25,2.6,black,520,5)); b=body(t+'_body_color.tga'); hsv=cv2.cvtColor(b,cv2.COLOR_BGR2HSV); up=(Y<415)|((Y>380)&(X>150)&(X<350)); up&=~((Y<215)&((X<132)|(X>362))); up&=~((Y>345)&((X<152)|(X>348))&(hsv[...,1]>.3)); up&=~((Y>446)|((Y>422)&((X<172)|(X>328))))
sh=(np.clip((hsv[...,1]-.36)/.1,0,1)*((hsv[...,0]<30)|(hsv[...,0]>340))*up)[...,None]; ja=(np.clip((.24-hsv[...,1])/.08,0,1)*up)[...,None]*(1-sh); L=lum(b)[...,None]; d=np.zeros((2048,2048),F)
for j in range(0,2048,30):
    for i in range(0,2048,30): cv2.circle(d,(i+(15 if (j//30)%2 else 0),j),5,1,-1,cv2.LINE_AA)
d=d[...,None]; b=b*(1-sh-ja)+np.clip(L/.24,0,1.25)*(np.array([.42,.16,.80],F)*(1-d)+np.array([.55,.9,.98],F)*d)*sh+np.clip(L/.30,0,1.2)*np.array([.60,.74,.80],F)*ja; save('viki_body',np.clip(b,0,1),1024); norms(t,'viki',512)
# ---- Mansukh, always on credit: thinning hair, big moustache, green and maroon argyle sweater
s='Adults/Male_Adult_13/Textures/'; t=s+tag(s); head(t+'_head_color.tga','mansukh',skin=np.array([.56,.62,.67],F),hair=(.40,.36,.34),cut=.40,tache=(193,34,9,(.09,.10,.13),1500,14)); b=body(t+'_body_color.tga'); hsv=cv2.cvtColor(b,cv2.COLOR_BGR2HSV); L=lum(b); up=((X>160)&(X<340)&(Y<492))|((Y>212)&(Y<418)&((X<160)|(X>340))); dz=(Y>226)&(Y<405)&(X>176)&(X<324); wool=cv2.GaussianBlur((up&((hsv[...,1]<.30)|(dz|(Y>215)&(Y<262)&((X<160)|(X>340)))&(L<.2))).astype(F),(0,0),1.6)
dk=np.clip((.20-cv2.GaussianBlur(L,(0,0),3))/.07,0,1)*((Y>228)&(Y<405)&(X>176)&(X<324)|((Y>215)&(Y<250))); wh=np.clip((cv2.GaussianBlur(L,(0,0),3)-.62)/.1,0,1); G=(1-dk)*(1-wh); c=lambda k,x,g: (k*wool)[...,None]*np.clip(L[...,None]*g,0,1.2)*np.array(x,F)
b=b*(1-wool[...,None])+c(G,[.24,.44,.16],2.5)+(dk*wool)[...,None]*np.array([.12,.09,.40],F)*(1+(L[...,None]-.09)*3)+c(wh,[.62,.80,.86],1.05); save('mansukh_body',np.clip(b,0,1),1024); norms(t,'mansukh',512)
# ---- Gauriben: the village woman again, larger pictures, green bandhani and a mustard dress
h=load(A+'Adults/Female_Adult_06/Textures/f202_head_color.tga'); L=lum(h)[...,None]; sat=(h.max(2)-h.min(2))[...,None]; clo=np.clip((.11-sat)/.05,0,1)*np.clip((L-.2)/.1,0,1); eye=((Y>425)&(X<182))[...,None]; clo=np.where(eye,0,clo); d=np.zeros((2048,2048),F)
for j in range(0,2048,40):
    for i in range(0,2048,40): cv2.circle(d,(i+(20 if (j//40)%2 else 0),j),6,1,2,cv2.LINE_AA)
d=d[...,None]; od=L*1.1*(np.array([.30,.50,.12],F)*(1-d)+np.array([.45,.95,1.0],F)*d); h=np.where(eye,h,h*np.array([.60,.68,.75],F)*(1-clo)+od*clo).astype(F); cv2.circle(h,(int(250*K),int(118*K)),17,(.05,.05,.70),-1,cv2.LINE_AA); save('gauri_head',h,1024)
b=load(A+'Adults/Female_Adult_06/Textures/f202_body_color.tga'); L=lum(b)[...,None]; hs=((Y<150)&((X<168)|(X>332)))[...,None]; hem=((np.abs(X-250)<90)&((Y<16)|(Y>478)))[...,None]; b=np.where(hs,b*np.array([.66,.75,.82],F),L*np.where(hem,np.array([.3,.3,1.9],F),np.array([.42,1.25,1.75],F))).astype(F); save('gauri_body',b,1024); norms('Adults/Female_Adult_06/Textures/f202','gauri',512)
# ---- The bank manager: owner 1's face made older, a pale blue striped shirt with a maroon tie
h=cv2.imread(OUT+'owner1_head.jpg').astype(F)/255; q=h.shape[0]/700; yy,xx=np.mgrid[0:h.shape[0],0:h.shape[0]]/q; L=lum(h)[...,None]; m=(np.clip((.17-L)/.09,0,1)*(yy<300)[...,None]).astype(F); m=cv2.GaussianBlur(m,(0,0),3)[...,None]; eyes=((yy>160)&(yy<212)&(xx>262)&(xx<440))[...,None]; m=m*(1-eyes*.75); noise=cv2.GaussianBlur(np.random.default_rng(4).random(h.shape[:2]).astype(F),(0,0),1.1)[...,None]
h=h*np.array([.90,.93,.96],F)*(1-m)+(np.clip(L*2.0,0,1)+.13+.30*np.clip((noise-.5)*5,-.4,1))*np.array([.80,.80,.80],F)*m; cv2.imwrite(OUT+'manager_head.jpg',np.clip(h*255,0,255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,86])
b=cv2.imread(OUT+'owner1_body.jpg').astype(F)/255; k=cv2.imread(OUT+'owner1_mask.jpg',0).astype(F)/255; k=cv2.resize(k,b.shape[:2])[...,None]; q=b.shape[0]/700; yy,xx=np.mgrid[0:b.shape[0],0:b.shape[0]]/q; st=((xx%9)<1.5)[...,None]; b=b*(1-k)+b*np.where(st,np.array([.86,.62,.46],F),np.array([1.0,.90,.80],F))*1.12*k
t=np.zeros(b.shape[:2],np.uint8); P=lambda a:np.array([[int(x*q),int(y*q)] for x,y in a],np.int32); cv2.fillPoly(t,[P([(340,293),(361,293),(358,306),(343,306)]),P([(343,306),(358,306),(366,440),(351,462),(336,440)])],255); t=cv2.GaussianBlur(t,(0,0),1.2).astype(F)[...,None]/255; dg=(((xx+yy)%16)<4)[...,None]; b=b*(1-t)+np.where(dg,np.array([.35,.62,.80],F),np.array([.14,.07,.42],F))*(.55+.6*lum(b)[...,None])*t; cv2.imwrite(OUT+'manager_body.jpg',np.clip(b*255,0,255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,86])
import shutil
for p in('head','body'): shutil.copy(f'{OUT}owner1_{p}_n.jpg',f'{OUT}manager_{p}_n.jpg')
