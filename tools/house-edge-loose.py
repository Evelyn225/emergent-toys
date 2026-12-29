#!/usr/bin/env python3
"""House Edge: cuts the things in the basement out of the pictures of the room, and makes the radio.

Reads images/house-edge/den-w.webp and den-p.webp. Writes loose-w.webp and loose-p.webp beside them, and the LOOSE table in
house-edge-props.js. Run it again when either picture of the room changes, after moving the outlines below to match.

    python3 -m pip install numpy pillow opencv-python-headless
    python3 tools/house-edge-loose.py
"""
import json, os, re
import cv2, numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
D = os.path.join(ROOT, 'images', 'house-edge', '')

# ---------- outlines
# Silhouettes in the two pictures of the basement, ink included. x, y are pixels of den-w.webp / den-p.webp.
S={'w':{
'mug':[(202,392),(203,388.5),(208,387),(213,385.5),(222,384.6),(229,385),(232,387),(234,390),(238,390),(242,391.5),(245,395),(246.3,400),(245,406),(242,410),(238,413.5),(234.5,417.5),(232.8,417),(232,418.5),(228,421.5),(222,423),(212,423.5),(206,422),(203.5,419),(202.5,412),(201,404),(200.5,395)],
'corn':[(313,370),(312.5,371.5),(306.5,371.5),(304.5,374),(300,375),(299,378),(296,380),(294,383),(292,386),(291.5,390),(292.5,394),(294,399),(295,404),(297,410),(298.5,415),(300.5,419.5),(303,420.5),(306,421.3),(312,422),(320,422),(326,421),(331,420),(332.8,417),(333.5,414),(335,408),(337,400),(338.7,394),(340.3,388),(340.3,385),(338.5,382),(336,379.5),(334,377),(331.5,375),(327,373),(325,371.5),(320,371.5),(318.5,369.5)],
'stack':[(473,404),(475,402.7),(487,402.5),(496,402.5),(499,400.5),(504,399),(519,399),(525,401),(529.5,403.5),(531,407),(530.3,413),(530,419),(533,421),(536.5,424),(538,429),(538.5,434),(538.3,440),(535.5,443),(533,445),(528,446),(526.5,448),(526,452),(521,455),(516,455.5),(510,455),(503,452),(499,451),(496,449),(493,445),(491.5,442.5),(485,441),(480,439),(475,435.5),(473,431),(472,425),(472.5,421),(474,418),(474,415),(472.5,411),(472.5,406)],
'wash':[(147.5,340),(149,337),(152.5,334),(152,330),(153,326.5),(157,323.5),(163,321.5),(169,319),(173,316.5),(178,315.3),(190,315),(196,317.5),(203,320.8),(209,321),(213.5,323.5),(216,327),(219,326),(222.5,328),(224,333),(224.8,350),(225.5,384),(226,392),(200,391.6),(190,393.2),(180,395.4),(170,397.6),(160,400.2),(150,404.2),(148.4,380),(147.2,350)],
'guitar':[(443.5,286),(445,283.5),(454,283.5),(455.5,287),(455,291),(455,295),(452.5,299),(451,306),(450.5,318),(449.5,329),(455,331),(458.5,335),(459.2,341),(457.5,347),(457,352),(460,357),(461,364),(459.5,371),(455,376),(447,378.3),(437,377.8),(428,375),(423,370.5),(421.5,364),(423,357),(427,351.5),(430,347),(429.8,338),(431.5,333),(436,330),(441.5,329),(442.5,318),(443.5,306),(444.5,299),(443,296),(443,291)],
'lava':[(425,241),(428,239.8),(432,241),(433.5,245),(435.5,252),(436.8,262),(437,270),(435.5,273),(434.5,275),(435.5,279),(436,283.4),(420,283.4),(421.5,279),(422.5,275),(420,270),(419.7,262),(421.5,252),(423.5,245)],
'juke':[(610.5,290),(611.5,278),(614,268),(619,258),(627,250),(636,245.5),(645,243.5),(670,243.5),(673,240.5),(679,237),(684.5,233),(690,236.5),(697,240.5),(698,247),(705,252),(711,258),(716,266),(719.5,276),(721,288),(720.5,299),(726,300.5),(726,305),(720,306.5),(719,330),(718,348),(721.5,349.5),(721.5,353),(717.5,354.5),(716,380),(714.8,393.5),(718,395),(717.5,398),(714.5,400),(714.5,402.5),(717.5,405.5),(717.5,417),(690,419),(660,421),(634,424),(625,418),(609,409.5),(608.8,330),(609.5,300)],
'room':[(14.5,211),(131,211),(131.5,222),(134,300),(136,402),(125,402),(92,402),(91.5,416),(28,408),(27,300),(19,222),(14.5,222)],
'dares':[(136,214.5),(175,214.5),(174.5,209),(193,207),(198,205),(203,207),(214.5,209),(215,215),(268.5,214.5),(270,303.5),(140,303.5)],
'today':[(273,254.5),(313.5,254.5),(314,302.5),(275,302.5)],
'tree':[(471,213.5),(528,213.5),(528,208),(542,206.5),(546,204.5),(550,206.5),(569,208),(569,214),(613,213.5),(609,305),(470,305)],
'binder':[(353,283.5),(353,246),(355,242.5),(358,241.8),(372,241.8),(375,243),(376.5,247),(376.5,283.5)],
},'p':{
'wash':[(133,417),(136,414.5),(140,412.3),(144,411.5),(148.5,409),(151,407.8),(167,407.8),(171,410),(177,412),(182,413),(185,415.5),(186.5,419.5),(188,423),(190.5,426),(191,440),(190.8,463.4),(133.5,463.4),(133,440),(132.5,424),(132,420)],
'mug':[(64.5,463.5),(66,461.7),(70,460.2),(75,459.7),(82,459.8),(86,461),(88,463),(88.8,465),(91.5,465.5),(94,467),(96,470.5),(96.8,474),(96,478),(93.5,481),(91,483),(88,485.5),(84.5,487.3),(80,488.6),(74,488.8),(68,488.2),(65.5,487),(64,483),(63.2,474),(63.2,466.5)],
'corn':[(304.5,460.5),(307,458),(309,455.5),(311.5,453),(314,451),(318,449.8),(322,448.8),(327,449.2),(332,450.5),(335,451.8),(337,454),(339,457),(342,460),(343.5,463),(343.3,467),(342,473),(341,479),(339,485),(337.5,489),(334,490.5),(328,491),(322,491),(316,490.5),(311,483),(308,471),(305,464)],
'stack':[(266,473),(268,470.5),(274,469.7),(282,469.7),(285,467),(289,466),(300,466),(306,466.5),(310,468.5),(311.7,471),(311.5,478),(311,485.5),(314,486.5),(317,488.5),(319.3,491),(320,496),(320,499.5),(318,502),(315.5,505),(312,507),(309.5,509),(305,511.5),(300,512),(294,512),(289,511),(285,508),(282,504.5),(278,503.5),(273,502),(269,499),(266.5,495),(265,490),(265.5,487),(267,482),(267,479.5),(265.5,476)],
'juke':[(270.5,463.5),(270.5,380),(271,370),(273,362),(277,355),(283,348),(290,343),(298,339.5),(305,338.2),(311,338.2),(314,335.5),(319,331.5),(321.5,330.3),(325,333),(330,337),(331.8,340),(332,343),(338,345.5),(344,350),(350,356),(355,364),(358,373),(359.3,383),(359.2,389.5),(361.5,389.7),(361.8,394.5),(359.2,396),(359.2,432.5),(361.5,433),(361.5,437.5),(359,439),(358.5,466.3),(344,465),(300,463.8)],
'lava':[(220,312.5),(222.5,311.3),(225.5,312),(227,316),(228.7,322),(230,331),(230,337),(228.5,341),(227.8,343),(228.5,347),(230,350),(215.5,350),(217,346),(217.8,343),(216.5,340),(215,337),(215.2,331),(216.5,323),(218.5,316)],
'binder':[(158,349.8),(157.8,321),(158.5,316),(160.5,313.5),(163,312.8),(173,312.8),(176,314.5),(177.5,318),(177.5,349.8)],
'room':[(38,318),(129.5,318),(129.5,331),(126.5,332),(126,463.5),(42,463.5),(42,331),(38,331)],
'dares':[(50.5,211.5),(86,211.5),(86,204.5),(101,203.5),(106,202),(110,204),(121.5,204.5),(121.5,211.5),(163,211.5),(163,292.5),(50.5,292.5)],
'today':[(182,228),(217.5,228),(217.5,272.5),(182,272.5)],
'tree':[(236.5,211.5),(279,211.5),(279,204.5),(291,203.5),(296,202),(301,204.5),(314,204.5),(314,211.5),(350,211.5),(350,292.5),(236.5,292.5)],
'pane':[[(148.5,124.5),(195.5,124.5),(195.5,150),(190,153),(190,160),(187,165),(184,167.5),(149,167.5)],[(204,124.5),(252,124.5),(251,167.5),(216,167.5),(208.5,160),(208.5,153),(204,151)]],
}}
# What moves, back to front, and what stands in front of the things against the wall.
MOVES={'w':['juke','wash','lava','guitar','mug','corn','stack'],'p':['juke','wash','lava','mug','corn','stack']}
WALL={'juke','wash','lava','guitar'}
FRONT={'w':[[(0,430),(0,428),(140,412),(150,404.4),(160,400.4),(170,397.8),(180,395.6),(190,393.4),(200,391.8),(215,390.6),(300,390.4),(400,390.6),(480,390.6),(560,392),(580,395),(600,402),(614,410),(625,418.5),(634,424.6),(700,470),(760,520),(760,600),(0,600)],
  [(560,330),(612,329.3),(620,333.5),(620,342),(614,343.5),(614,412),(560,412)],
  [(405,283.6),(440,283.6),(443,287),(443,291),(405,291)]],
 'p':[[(0,470),(30,465),(133,463.8),(300,463.8),(344,465),(359,466.8),(380,469),(400,475),(400,700),(0,700)],[(125,350),(235,350),(235,358),(125,358)]]}

# ---------- cutting out
def poly(size,ps,k=8):
    im=Image.new('L',(size[0]*k,size[1]*k),0); d=ImageDraw.Draw(im)
    if isinstance(ps[0][0],(int,float)): ps=[ps]
    for p in ps: d.polygon([(x*k,y*k) for x,y in p],fill=255)
    return np.asarray(im.resize(size,Image.BOX),float)/255
def load(f): return np.asarray(Image.open(D+f'den-{f}.webp').convert('RGB'),float)
def layers(f):
    im=load(f); size=(im.shape[1],im.shape[0]); M={k:poly(size,v) for k,v in S[f].items()}
    front=np.max([poly(size,p) for p in FRONT[f]],0); out={}
    table=[k for k in ('mug','corn','stack') if k in M]
    for k in M:
        if k in ('corn','stack','mug'): fr=M['stack'].copy() if k=='corn' else np.zeros(im.shape[:2])
        elif k in ('dares','today','tree','binder','pane'): fr=np.zeros(im.shape[:2])
        elif k=='room': fr=np.max([front]+[M[t] for t in table],0) if f=='p' else np.max([M[t] for t in table],0)
        else: fr=np.max([front]+[M[t] for t in table],0)
        a=M[k]*(1-fr); out[k]=dict(a=a,front=fr)
        if k in MOVES[f]:
            hole=(cv2.dilate((a>0.02).astype('uint8'),np.ones((3,3),'uint8')))
            src=im.astype('uint8'); 
            # fronts must not bleed into the hole, so they are holes too while filling
            fill=np.maximum(hole,(fr>0.02).astype('uint8')) 
            ys,xs=np.where(hole); y0,y1,x0,x1=max(0,ys.min()-14),ys.max()+15,max(0,xs.min()-14),xs.max()+15
            pl=im.copy(); pl[y0:y1,x0:x1]=cv2.inpaint(src[y0:y1,x0:x1],fill[y0:y1,x0:x1],3,cv2.INPAINT_TELEA)
            back=hole*(1-fr)
            aa=np.clip(a,1e-3,1)[...,None]; F=np.clip((im-(1-aa)*pl)/aa,0,255)
            # Its own colours carry on a little way under whatever stands in front of it, so no gap opens there when it moves.
            under=M[k]*cv2.dilate((a>0.5).astype('uint8'),np.ones((3,3),'uint8'),iterations=8); hid=(under>0.02)&(fr>0.02)
            if hid.any(): F[y0:y1,x0:x1]=np.where(hid[y0:y1,x0:x1,None],cv2.inpaint(F[y0:y1,x0:x1].astype('uint8'),((a<0.98)[y0:y1,x0:x1]).astype('uint8'),3,cv2.INPAINT_TELEA),F[y0:y1,x0:x1])
            out[k].update(plate=pl,back=back,F=F,cut=np.maximum(a,under))
    return im,out

# ---------- the radio, traced as a solid thing from where each picture was taken, standing on its cardboard box
def smooth(a): return a*a*(3-2*a)
def rbox(p,b,r):
    q=np.abs(p)-np.array(b)+r; return np.linalg.norm(np.maximum(q,0),axis=-1)+np.minimum(q.max(-1),0)-r
# size in units: 1.0 wide body = 32, tall 21, deep 12
BW,BH,BD=16.,10.5,6.
def parts(p):
    d={}
    x,y,z=p[...,0],p[...,1],p[...,2]        # y up from the box, z towards us; body sits on feet of 1.6
    c=p-np.array([0,1.6+BH,0]); d['body']=rbox(c,(BW,BH,BD),3.2)
    d['face']=rbox(c-np.array([0,0,BD-0.2]),(BW-2.1,BH-2.1,0.7),0.5)
    g=c-np.array([-6.6,-0.2,BD+0.35]); d['grille']=rbox(g,(6.0,6.2,0.5),0.4)
    d['dial']=rbox(c-np.array([6.9,5.0,BD+0.35]),(6.0,1.9,0.45),0.3)
    k=c-np.array([7.0,-2.9,BD+1.2]); d['knob']=np.maximum(np.hypot(k[...,0],k[...,1])-4.7,np.abs(k[...,2])-1.3)-0.25
    f=np.stack([np.abs(x)-10.5,y-0.9,z],-1); d['feet']=rbox(f,(2.0,0.9,BD-1.6),0.5)
    # handle: a flattened arch over the top
    h=c-np.array([0,BH-1.2,0]); e=np.hypot(h[...,0]/11.8,np.maximum(h[...,1],-3)/6.2); arch=np.abs(e-1)*6.4
    d['handle']=np.maximum(np.hypot(arch*0.9,h[...,2]*0.62)-1.25,-h[...,1])
    return d
KEYS=['body','face','grille','dial','knob','feet','handle']
COL={'body':(0.20,0.42,0.39),'face':(0.92,0.80,0.60),'grille':(0.50,0.27,0.15),'dial':(0.05,0.03,0.045),'knob':(0.86,0.64,0.24),'feet':(0.07,0.05,0.05),'handle':(0.27,0.12,0.10)}
def field(p):
    d=parts(p); return np.stack([d[k] for k in KEYS],-1)
def render(cfg,ss=6):
    """cfg: x (screen px of base centre), y (screen px of base front line), w,h of the sprite window, px per unit, camera pitch slope, yaw"""
    W,H=cfg['size']; n=ss
    xs=(np.arange(W*n)+0.5)/n; ys=(np.arange(H*n)+0.5)/n; X,Y=np.meshgrid(xs,ys)
    u=(X-cfg['cx'])/cfg['k']; v=(cfg['cy']-Y)/cfg['k']
    # a long lens: rays nearly parallel, coming down by 'down' and across by 'side', opening a little with distance
    persp=cfg['persp']; dirs=np.stack([cfg['side']+u*persp,-cfg['down']+v*persp,-np.ones_like(u)],-1); dirs/=np.linalg.norm(dirs,axis=-1,keepdims=True)
    o=np.stack([u,v,np.full_like(u,0)],-1)-dirs*60
    c,s=np.cos(cfg['yaw']),np.sin(cfg['yaw']); R=np.array([[c,0,-s],[0,1,0],[s,0,c]])   # turn the world instead of the radio
    o=o@R.T; dirs=dirs@R.T; L=np.array(cfg['light'],float); L/=np.linalg.norm(L); L=R@L
    t=np.full(u.shape,30.); hit=np.zeros(u.shape,bool); near=np.full(u.shape,9e9)
    for _ in range(90):
        p=o+dirs*t[...,None]; d=field(p).min(-1); near=np.minimum(near,np.where(hit,near,d)); hit|=d<0.02; t=np.where(hit,t,t+np.clip(d*0.8,0.01,4)); 
        if (t>110).all(): break
    hit&=t<110; p=o+dirs*t[...,None]; F=field(p); which=F.argmin(-1)
    e=0.05; nrm=np.stack([field(p+np.eye(3)[i]*e).min(-1)-field(p-np.eye(3)[i]*e).min(-1) for i in range(3)],-1); nrm/=np.linalg.norm(nrm,axis=-1,keepdims=True)+1e-9
    kk=(which==KEYS.index('knob'))&hit; rad=np.stack([p[...,0]-7.0,p[...,1]-(1.6+BH-2.9),np.zeros_like(u)],-1)/4.7; nrm=np.where(kk[...,None],nrm+rad*0.75,nrm); nrm/=np.linalg.norm(nrm,axis=-1,keepdims=True)+1e-9
    dif=np.clip(nrm@L,0,1); up=nrm@(R@np.array([0,1.,0]))*0.5+0.5
    # shadow it throws on itself, and corners that light does not get into
    sh=np.ones(u.shape); q=0.6
    for _ in range(18): d=field(p+nrm*0.15+L*q).min(-1); sh=np.minimum(sh,np.clip(7*d/q,0,1)); q+=0.7
    ao=np.ones(u.shape)
    for q in (0.5,1.2,2.4): ao-= (q-field(p+nrm*q).min(-1))*0.16/q
    ao=np.clip(ao,0.35,1)
    col=np.array([COL[k] for k in KEYS])[which]
    pl=p; g=which==KEYS.index('grille'); slat=np.abs(((pl[...,1]-3.0)/1.9)%1-0.5)*2; col=np.where(g[...,None],col*(0.45+0.85*smooth(np.clip(slat*1.5,0,1)))[...,None],col)
    kn=which==KEYS.index('knob')
    vdir=-dirs; hv=L+vdir; hv/=np.linalg.norm(hv,axis=-1,keepdims=True); spec=np.clip((nrm*hv).sum(-1),0,1)
    gloss=np.array([0.35,0.10,0.05,0.15,0.75,0.1,0.35])[which]; po=np.array([30,12,8,60,22,8,24])[which]
    key=np.array(cfg['key']); amb=np.array(cfg['amb'])
    c3=col*(key*(dif*sh)[...,None]+amb*(up*ao)[...,None])+key*(gloss*spec**po*sh)[...,None]
    # light catching the top edge
    fres=np.clip(1-(nrm*vdir).sum(-1),0,1)**3; c3+=key*(fres*np.clip(up*2-1,0,1)*0.25)[...,None]
    # ink: round the outside, and where one part stands in front of another
    ink=cfg['ink']/cfg['k']; out=(~hit)&(near<ink)
    a=hit|out; rgb=np.where(hit[...,None],c3,0.045*np.array([1,0.55,0.6]))
    px=n; lab=np.where(hit,which,-1); dep=np.where(hit,t,1e3); edge=np.zeros_like(hit)
    r=max(1,int(round(cfg['line']*n/2)))
    for dy,dx in ((0,r),(r,0),(0,-r),(-r,0)):
        l2=np.roll(lab,(dy,dx),(0,1)); d2=np.roll(dep,(dy,dx),(0,1)); edge|=hit&(l2!=lab)&(l2>=0)&(dep>d2-0.0)&~((lab==0)&(l2==5))
    rgb=np.where(edge[...,None],rgb*0.38,rgb)
    rgb=np.clip(rgb,0,1.4); rgb=rgb/(1+np.maximum(rgb-0.85,0)*0.6)
    A=a.reshape(H,n,W,n).mean((1,3)); C=(rgb*a[...,None]).reshape(H,n,W,n,3).mean((1,3))/np.maximum(A,1e-6)[...,None]
    img=np.dstack([np.clip(C,0,1)**(1/1.0)*255,A*255]).round().astype('uint8')
    tp=-o[...,1]/np.where(np.abs(dirs[...,1])<1e-6,-1e-6,dirs[...,1]); g=o+dirs*tp[...,None]; g[...,1]=0.02; occ=np.ones(u.shape); q=0.3
    for _ in range(24): occ=np.minimum(occ,np.clip(3.2*field(g+L*q).min(-1)/q,0,1)); q+=0.6
    near2=np.clip(1-field(g+np.array([0,1.2,0])).min(-1)/3.2,0,1); dark=1-(1-0.55*(1-occ))*(1-0.55*near2); shadow=dark.reshape(H,n,W,n).mean((1,3))
    # where on the sprite the knob and the dial are, for what the page draws over them
    def at(q):
        q=np.array(q,float)+np.array([0,1.6+BH,0]); w=R.T@q; tt=w[2]; # solve X for the ray through w
        den=1; uu=(w[0]+cfg['side']*w[2])/(1-persp*w[2]*1.0) if persp else w[0]+cfg['side']*w[2]; vv=(w[1]-cfg['down']*w[2])/(1-persp*w[2]*1.0) if persp else w[1]-cfg['down']*w[2]
        return cfg['cx']+uu*cfg['k'],cfg['cy']-vv*cfg['k']
    pts={'knob':at([7.0,-2.9,BD+2.7]),'knobx':at([7+4.7,-2.9,BD+2.7]),'knoby':at([7,-2.9+4.7,BD+2.7]),'d0':at([0.9,6.9,BD+0.8]),'d1':at([12.9,6.9,BD+0.8]),'d2':at([0.9,3.1,BD+0.8])}
    return Image.fromarray(img,'RGBA'),pts,shadow

# Where it stands, and the light there. x and y are the middle of its front edge on the box, TOP is the top of the box.
CFG={
 'w':dict(size=(50,44),cx=25,cy=40.0,k=1.07,down=0.10,side=0.05,persp=0.0012,yaw=-0.16,light=(0.55,0.95,0.55),key=(1.16,0.94,0.78),amb=(0.56,0.47,0.46),ink=1.25,line=0.9),
 'p':dict(size=(50,44),cx=25,cy=40.0,k=1.12,down=0.34,side=0.0,persp=0.0012,yaw=0.12,light=(-0.45,1.0,0.75),key=(1.15,0.96,0.74),amb=(0.66,0.56,0.48),ink=1.25,line=0.9)}
AT={'w':(325.2,349.2),'p':(222.6,459.6)}
TOP={'w':[(304.5,352),(309.8,346.6),(344.6,346.6),(344,352)],'p':[(200.5,463.6),(203.6,452.6),(243,452.6),(242.4,463.6)]}

# ---------- putting them on a sheet: the thing, what is behind it, what stands in front of it
def bbox(a): ys,xs=np.where(a>0.004); return xs.min(),ys.min(),xs.max()+1,ys.max()+1
def cell(rgb,a):
    x0,y0,x1,y1=bbox(a); im=np.dstack([np.broadcast_to(rgb,a.shape+(3,)) if np.ndim(rgb)<3 else rgb,a*255]).round().clip(0,255).astype('uint8')[y0:y1,x0:x1].copy(); im[im[...,3]==0]=0
    return im,int(x0),int(y0)
table={}
for f in 'wp':
    im,L=layers(f); cells=[]; order=[k for k in MOVES[f]]+[k for k in S[f] if k not in MOVES[f]]
    for k in order:
        v=L[k]
        if k in MOVES[f]:
            cells.append((k,0,*cell(v['F'],v['cut'])))
            deep=cv2.erode((v['a']>0.5).astype('uint8'),np.ones((3,3),'uint8'),iterations=14)
            cells.append((k,1,*cell(v['plate'],v['back']*(1-deep))))
            zone=cv2.dilate((v['a']>0.02).astype('uint8'),np.ones((3,3),'uint8'),iterations=11); fr=v['front']*zone
            if fr.max()>0.004: cells.append((k,2,*cell(im,fr)))
        else:
            cells.append((k,0,*cell(np.array([255.,255,255]),v['a'])))
            zone=cv2.dilate((v['a']>0.02).astype('uint8'),np.ones((3,3),'uint8'),iterations=11); fr=v['front']*zone
            if fr.max()>0.004: cells.append((k,2,*cell(np.array([255.,255,255]),fr)))
    r,pts,sh=render(CFG[f]); x,y=AT[f]; ox,oy=round(x-CFG[f]['cx']),round(y-CFG[f]['cy']); a=np.zeros(im.shape[:2]); a[oy:oy+44,ox:ox+50]=sh; a*=poly((im.shape[1],im.shape[0]),TOP[f])
    R=np.zeros(im.shape); ra=np.zeros(im.shape[:2]); arr=np.asarray(r).astype(float); R[oy:oy+44,ox:ox+50]=arr[...,:3]; ra[oy:oy+44,ox:ox+50]=arr[...,3]/255
    cells.append(('radio',0,*cell(R,ra))); cells.append(('radio',1,*cell(np.array([12.,4,3]),a)))
    cells.sort(key=lambda c:-c[2].shape[0]); WID=512; px=py=row=0; place=[]
    for c in cells:
        h,w=c[2].shape[:2]
        if px+w>WID: px=0; py+=row+1; row=0
        place.append((c,px,py)); px+=w+1; row=max(row,h)
    sheet=np.zeros((py+row,WID,4),'uint8'); T={}
    for (k,i,g,x,y),sx,sy in place: h,w=g.shape[:2]; sheet[sy:sy+h,sx:sx+w]=g; T.setdefault(k,{})[i]=[sx,sy,w,h,x,y]
    Image.fromarray(sheet,'RGBA').save(D+f'loose-{f}.webp',lossless=True,quality=100,method=6,exact=False)
    table[f]={k:[T[k].get(i,0) for i in range(max(T[k])+1)] for k in ['radio']+order}

text='const LOOSE = {\n'+',\n'.join('    '+f+': { '+', '.join(k+': '+json.dumps(v).replace(' ','').replace(',',', ') for k,v in table[f].items())+' }' for f in 'wp')+'\n};\n'
page=os.path.join(ROOT,'house-edge-props.js'); s=open(page,encoding='utf8').read(); s,n=re.subn(r'const LOOSE = \{\n.*?\n\};\n',lambda m:text,s,count=1,flags=re.S); assert n==1
open(page,'w',encoding='utf8',newline='\n').write(s)
for f in 'wp': print('loose-'+f+'.webp',os.path.getsize(D+f'loose-{f}.webp'))
