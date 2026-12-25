# The three men from the other shops. Run after textures.py: python3 tools/textures_shops.py <rocketbox-dir>
exec(open('tools/textures_people.py').read().split('def woman(')[0]); SKN=np.array([.55,.64,.71],F)
# ---- Dr Niravbhai: white coat, dark trousers
s='Professions/Medical_Male_01/Textures/'; t=s+tag(s); head(t+'_head_color.tga','nirav',skin=np.array([.62,.72,.80],F),hair=(.5,.5,.52),cut=.40)
b=load(A+t+'_body_color.tga'); L=lum(b)[...,None]; sat=(b.max(2)-b.min(2)); hand=(Y>405)&((X<150)|(X>350))&(sat>.10); leg=((X<158)|(X>342))&(Y<212)&(L[...,0]>.2)
b=np.where(hand[...,None],b*np.array([.62,.72,.80],F),np.where(leg[...,None],np.array([.33,.25,.20],F)*flat(L,.78,1.1),b*np.array([1.0,1.0,.99],F))).astype(F); save('nirav_body',b,1024); norms(t,'nirav',512)
# ---- Ashwinbhai of Maruti Agro: checked shirt, moustache
s='Adults/Male_Adult_11/Textures/'; t=s+tag(s); head(t+'_head_color.tga','ashwin',skin=SKN,hair=(.22,.22,.24),cut=.62,tache=(181,30,6,(.05,.06,.08),950,8))
b=load(A+t+'_body_color.tga'); L=lum(b)[...,None]; sat=(b.max(2)-b.min(2)); sk=((Y>296)&((X<118)|(X>382))&(L[...,0]>.3)); jean=((X<152)|(X>348))&(Y<212); shoe=(Y>330)&(((X>112)&(X<172))|((X>335)&(X<388)))&~((X>158)&(X<342)&(Y<420)); shirt=~sk&~jean&~shoe
g=((X%30)<5).astype(F)*.6+((Y%30)<5).astype(F)*.6; g=np.clip(g,0,1)[...,None]; cl=np.array([.74,.90,.93],F)*(1-g)+np.array([.25,.47,.22],F)*g
b=np.where(sk[...,None],b*SKN,np.where(jean[...,None],np.array([.20,.23,.27],F)*flat(L,.42,.9),np.where(shirt[...,None],cl*flat(cv2.GaussianBlur(L[...,0],(0,0),1.2)[...,None],.145,.55),b*.7))).astype(F); save('ashwin_body',b,1024); norms(t,'ashwin',512)
# ---- Mukeshbhai the wholesaler: white shirt, brown waistcoat, big moustache
s='Professions/Business_Male_04/Textures/'; t=s+tag(s); h=load(A+t+'_head_color.tga'); e0=h.copy(); h=h*SKN; r=(np.hypot((X-250)/215,(Y-120)/150)>.62)&(Y<205)&((X<135)|(X>365)); m=sm(r&(Y>40),9); rs=np.random.default_rng(4); n=cv2.resize(rs.random((512,512)).astype(F),(2048,2048))[...,None]; h=h*(1-m*.72)+np.array([.30,.31,.33],F)*(.55+.7*n)*m*.72; h=strands(h,250*K,186*K,36*K,12,13,(.10,.11,.13),2600,droop=12); save('mukesh_head',iris(np.where(keep,e0,h).astype(F)),1024)
b=load(A+t+'_body_color.tga'); L=lum(b)[...,None]; sat=(b.max(2)-b.min(2)); hand=(Y>412)&((X<135)|(X>370))&(sat>.08); sl=((X<148)|(X>352))&(Y>205)&~hand|((np.abs(X-250)>78)&(np.abs(X-250)<112)&(Y>18)&(Y<300)&(L[...,0]>.2)); collar=(Y>255)&(Y<330)&(np.abs(X-250)<20)&(L[...,0]>.22); leg=((X<150)|(X>350))&(Y<205)
b=np.where(hand[...,None],b*SKN,np.where((sl|collar)[...,None],np.array([.86,.92,.94],F)*flat(L,.31,.5),np.where(leg[...,None],b*np.array([1.25,1.2,1.15],F),np.array([.16,.25,.38],F)*flat(L,.17,.8)))).astype(F); save('mukesh_body',b,1024); norms(t,'mukesh',512)
