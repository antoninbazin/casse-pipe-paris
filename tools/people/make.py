# People for the game, from MakeHuman's CC0 system assets: body + morphs, clothes refitted, hidden skin removed, one atlas each.
import numpy as np, json, os, sys
from PIL import Image, ImageDraw, ImageFilter
B='/tmp/mh/n1/package/public/data/'; Z=np.load('/tmp/mh/w/makehuman/data/targets.npz'); OUT='/tmp/people/raw/'; os.makedirs(OUT,exist_ok=True)
body=json.load(open(B+'models/human_full_size.json')); V0=np.array(body['vertices'],float).reshape(-1,3); BN=[b['name'] for b in body['bones']]; mats=[m['DbgName'] for m in body['materials']]
JP={k:v for k,v in body['metadata']['joint_pos_idxs'].items()} if isinstance(body['metadata']['joint_pos_idxs'],dict) else json.loads(body['metadata']['joint_pos_idxs'].replace("'",'"'))
def faces(d):
    f=d['faces']; i=0; q=[]; uv=[]; mt=[]
    while i<len(f):
        t=f[i]; i+=1; n=4 if t&1 else 3; v=f[i:i+n]; i+=n; m=0
        if t&2: m=f[i]; i+=1
        if t&8: u=f[i:i+n]; i+=n
        else: u=[0]*n
        q.append(v if n==4 else v+[v[-1]]); uv.append(u if n==4 else u+[u[-1]]); mt.append(m)
    return np.array(q),np.array(uv),np.array(mt)
bq,bu,bm=faces(body); buv=np.array(body['uvs'][0]).reshape(-1,2); SI=np.array(body['skinIndices']).reshape(-1,4); SW=np.array(body['skinWeights'],float).reshape(-1,4)
def target(n,w=1.0):
    k='targets/'+n; idx=Z[k+'.index']; vec=Z[k+'.vector']; d=np.zeros_like(V0); d[idx]=vec*1e-3*w; return d
# nineteen bones
BONES=['pelvis','spine','chest','neck','head']+[b+s for s in('L','R') for b in('clav','uarm','larm','hand')]+[b+s for s in('L','R') for b in('thigh','shin','foot')]
def group(n):
    s='L' if n.endswith('.L') else 'R' if n.endswith('.R') else ''
    n=n.replace('____head','')
    if n.startswith(('root','pelvis','spine05')): return 'pelvis'
    if n.startswith(('spine04','spine03')): return 'spine'
    if n.startswith(('spine02','spine01','breast')): return 'chest'
    if n.startswith('neck'): return 'neck'
    s='L' if '.L' in n else 'R'
    if n.startswith(('clavicle','shoulder')): return 'clav'+s
    if n.startswith('upperarm'): return 'uarm'+s
    if n.startswith('lowerarm'): return 'larm'+s
    if n.startswith(('wrist','metacarpal','finger')): return 'hand'+s
    if n.startswith('upperleg'): return 'thigh'+s
    if n.startswith('lowerleg'): return 'shin'+s
    if n.startswith(('foot','toe')): return 'foot'+s
    return 'head'
BG=np.array([BONES.index(group(n)) for n in BN])
def joint(V,n): return V[JP[n]].mean(0)
JOINT={'pelvis':'spine05.____head','spine':'spine04____head','chest':'spine02____head','neck':'neck01____head','head':'head____head'}
def joints(V):
    g=lambda n: joint(V,n)
    o={'pelvis':g('spine05____head'),'spine':g('spine04____head'),'chest':g('spine02____head'),'neck':g('neck01____head'),'head':g('head____head')}
    for s in 'LR':
        o['clav'+s]=g(f'clavicle.{s}____head'); o['uarm'+s]=g(f'upperarm01.{s}____head'); o['larm'+s]=g(f'lowerarm01.{s}____head'); o['hand'+s]=g(f'wrist.{s}____head'); o['thigh'+s]=g(f'upperleg01.{s}____head'); o['shin'+s]=g(f'lowerleg01.{s}____head'); o['foot'+s]=g(f'foot.{s}____head')
    return np.array([o[b] for b in BONES])
def rot(axis,a):
    x,y,z=axis/np.linalg.norm(axis); c,s=np.cos(a),np.sin(a); C=1-c
    return np.array([[c+x*x*C,x*y*C-z*s,x*z*C+y*s],[y*x*C+z*s,c+y*y*C,y*z*C-x*s],[z*x*C-y*s,z*y*C+x*s,c+z*z*C]])
# hands at rest: the fingers half closed (rotated at every knuckle)
GRIP=1.0
def curl(V):
    M={}
    for s,sg in(('L',1),('R',-1)):
        k2=joint(V,f'finger2-1.{s}____head'); k5=joint(V,f'finger5-1.{s}____head'); w=joint(V,f'wrist.{s}____head'); ax=(k5-k2); fdir=(k2+k5)/2-w; pn=np.cross(ax,fdir)
        for f in(1,2,3,4,5):
            axis=ax if f>1 else np.cross(pn,joint(V,f'finger1-2.{s}____head')-joint(V,f'finger1-1.{s}____head'))
            R=np.eye(3); T=np.zeros(3)
            for j in(1,2,3):
                n=f'finger{f}-{j}.{s}'; p=joint(V,n+'____head'); a={1:[.15,.2,.25],2:[.3,.42,.3],3:[.38,.5,.35],4:[.44,.56,.4],5:[.5,.6,.42]}[f][j-1]
                q=R@p+T; R2=rot(R@axis,CURLSIGN*a*(GRIP if f>1 else 1))@R; T=q-R2@p; R=R2; M[n]=(R,T)
    out=V.copy(); acc=np.zeros_like(V); wsum=np.zeros(len(V))
    for k in range(4):
        for bi in np.unique(SI[:,k]):
            n=BN[bi].replace('____head',''); sel=SI[:,k]==bi; w=SW[sel,k][:,None]
            if n in M: R,T=M[n]; acc[sel]+=w*(V[sel]@R.T+T)
            else: acc[sel]+=w*V[sel]
            wsum[sel]+=SW[sel,k]
    ok=wsum>.5; out[ok]=acc[ok]/wsum[ok][:,None]; return out
CURLSIGN=1
def tex(path): return Image.open(path)
def find(dirn,*keys):
    d=B+'proxies/'+dirn+'/textures/'; 
    for f in sorted(os.listdir(d)):
        if all(k in f for k in keys): return d+f
def proxy(kind,name,V):
    d=json.load(open(f'{B}proxies/{kind}/{name}/{name}.json')); r=np.array(d['ref_vIdxs']); w=np.array(d['weights'],float); o=np.array(d['offsets'],float); P=np.einsum('ij,ijk->ik',w,V[r])+o
    q,u,_=faces(d); uv=np.array(d['uvs'][0]).reshape(-1,2); k4=d.get('influencesPerVertex',4); si=np.array(d['skinIndices']).reshape(-1,k4); sw=np.array(d['skinWeights'],float).reshape(-1,k4); si=np.pad(si,((0,0),(0,4-k4))); sw=np.pad(sw,((0,0),(0,4-k4))); dv=np.array(d['metadata'].get('deleteVerts') or [],bool); lic=d['metadata']['license']
    return dict(P=P,q=q,u=u,uv=uv,si=si,sw=sw,dv=dv,lic=lic)
def weights(si,sw):
    n=len(si); W=np.zeros((n,len(BONES)))
    for k in range(4): np.add.at(W,(np.arange(n),BG[si[:,k]]),sw[:,k])
    ix=np.argsort(-W,1)[:,:3]; w=np.take_along_axis(W,ix,1); w/=w.sum(1,keepdims=True).clip(1e-6); return ix,w
def build(name,spec):
    global GRIP; GRIP=spec.get('grip',1.0); V=V0.copy()
    for t,w in spec['morph']: V=V+target(t,w)
    V=curl(V); parts=[]; dele=np.zeros(len(V),bool)
    A=Image.new('RGBA',(1024,1024),(128,128,128,255)); 
    def add(P,q,u,uv,si,sw,region,box):
        x,y,w,h=box; ix,wt=weights(si,sw); uv2=np.empty_like(uv); uv2[:,0]=(x+np.clip(uv[:,0],0,1)*w)/1024; uv2[:,1]=(y+(1-np.clip(uv[:,1],0,1))*h)/1024; parts.append((P,q,u,uv2,ix,wt,region))
    for n in spec['clothes']:
        p=proxy('clothes',n[0],V); 
        if len(p['dv']): dele|=p['dv'][:len(V)]
        d=tex(find('clothes/'+n[0],'diffuse') or find('clothes/'+n[0],'')).convert('RGB'); ao=find('clothes/'+n[0],'_ao'); 
        if ao: a=np.asarray(tex(ao).convert('L').resize(d.size),float)/255; d=Image.fromarray((np.asarray(d,float)*(.35+.65*a)[:,:,None]).clip(0,255).astype('uint8'))
        nm=find('clothes/'+n[0],'normal')
        if nm:       # the folds: lit from above and in front, softly
            m=np.asarray(tex(nm).convert('RGB').resize(d.size),float)/127.5-1; s=1+.5*m[:,:,1]+.25*m[:,:,0]; d=Image.fromarray((np.asarray(d,float)*s.clip(.5,1.45)[:,:,None]).clip(0,255).astype('uint8'))
        for bx,sh in LOGO.get(n[0],[]):
            pa=d.crop((bx[0]+sh[0],bx[1]+sh[1],bx[2]+sh[0],bx[3]+sh[1])); mk=Image.new('L',pa.size,0); ImageDraw.Draw(mk).rounded_rectangle((3,3,pa.width-4,pa.height-4),12,fill=255); d.paste(pa,(bx[0],bx[1]),mk.filter(ImageFilter.GaussianBlur(3)))
        own=n[0] in OWN and not spec.get('tint')
        if n[1]==1 and not own:      # cloth that takes a colour: grey, a middle value of one half; tops and trousers each on their own
            a=np.asarray(d,float); L=a@[.3,.59,.11]; top=p['P'][p['q']][:,:,1].mean(1)>joints(V)[13][1]+.35; g=np.full(L.shape,127.)
            for sel in (True,False):
                m=Image.new('L',d.size,0); dr=ImageDraw.Draw(m)
                for f in p['u'][top==sel]: dr.polygon([(p['uv'][k,0]*d.width,(1-p['uv'][k,1])*d.height) for k in f],fill=255)
                m=np.asarray(m.filter(ImageFilter.MaxFilter(5)))>0
                if m.any(): g[m]=127*(L[m]/max(1,np.median(L[m])))**.85
            d=Image.fromarray(np.repeat(g.clip(4,250)[:,:,None],3,2).astype('uint8'))
        x,y,w,h=n[2]; A.paste(d.resize((w,h),Image.LANCZOS),(x,y)); add(p['P'],p['q'],p['u'],p['uv'],p['si'],p['sw'],3 if own else n[1],n[2]); LIC.append((n[0],p['lic'].get('author'),p['lic'].get('license')))
    # skin: what the clothes leave
    keep=(bm==mats.index('body'))&~dele[bq].any(1); q=bq[keep]; u=bu[keep]; skin=tex(spec['skin']).convert('RGB'); m=Image.new('L',skin.size,0); dr=ImageDraw.Draw(m)
    for f in u: dr.polygon([(buv[k,0]*skin.width,(1-buv[k,1])*skin.height) for k in f],fill=255)
    m=m.filter(ImageFilter.MaxFilter(9)); a=np.asarray(skin,float); mk=np.asarray(m)>0; mean=a[mk].mean(0); a[~mk]=mean; A.paste(Image.fromarray(a.astype('uint8')).resize((512,512),Image.LANCZOS),(0,0)); add(V,q,u,buv,SI,SW,0,(0,0,512,512))
    p=proxy('eyes','Low-Poly',V); e=tex(find('eyes/Low-Poly',spec.get('eye','brown'))).convert('RGB'); A.paste(e.resize((128,128),Image.LANCZOS),(768,896)); add(p['P'],p['q'],p['u'],p['uv'],p['si'],p['sw'],5,(768,896,128,128))
    br=spec.get('brow','eyebrow001'); p=proxy('eyebrows',br,V); t=tex(find('eyebrows/'+br,'')).convert('RGBA'); A.paste(t.resize((128,128),Image.LANCZOS),(896,896)); add(p['P'],p['q'],p['u'],p['uv'],p['si'],p['sw'],4,(896,896,128,128)); LIC.append((br,p['lic'].get('author'),p['lic'].get('license')))
    if spec.get('hair'):
        h=spec['hair']; p=proxy('hair',h,V); t=tex(find('hair/'+h,'diffuse') or find('hair/'+h,'')).convert('RGBA'); ha=np.asarray(t,float).copy(); L=ha[:,:,:3]@[.3,.59,.11]; ok=ha[:,:,3]>90; g=127*(L/max(1,np.median(L[ok])))**.8; g[~ok]=np.median(g[ok]); ha[:,:,:3]=g.clip(8,250)[:,:,None]; t=Image.fromarray(ha.astype('uint8'),'RGBA'); A.paste(t.resize((512,512),Image.LANCZOS),(0,512)); add(p['P'],p['q'],p['u'],p['uv'],p['si'],p['sw'],4,(0,512,512,512)); LIC.append((h,p['lic'].get('author'),p['lic'].get('license')))
    # what is under the hair takes its colour (region 6), the bare hands of the riders are told apart (region 7: gloves)
    scalp=np.zeros(len(V),bool)
    if spec.get('hair'):
        J0=joints(V); H=p['P']; eye=proxy('eyes','Low-Poly',V)['P']; ey=eye[:,1].mean(); ez=eye[:,2].max()
        for i in np.where((V[:,1]>J0[4][1]))[0]:
            v=V[i]; d=np.sqrt(((H-v)**2).sum(1).min()); scalp[i]=d<.16 and (v[1]>ey+.42 or v[2]<ez-.75)
    J=joints(V); floor=min(P[q].reshape(-1,3)[:,1].min() for P,q,*_ in parts); out=dict(P=[],U=[],I=[],W=[],R=[],T=[]); idx={}
    for pi,(P,q,u,uv,ix,wt,reg) in enumerate(parts):
        if u.max()>=len(uv) or q.max()>=len(P): print('  part',pi,'uv',len(uv),u.max(),'P',len(P),q.max(),'reg',reg)
        for f,g in zip(q,u):
            t=[]
            for v,k in zip(f,g):
                key=(pi,v,k)
                if key not in idx:
                    idx[key]=len(out['P']); out['P'].append(((P[v]-[0,floor,0])*.1).tolist()); out['U'].append(uv[k].tolist()); out['I'].append(ix[v].tolist()); out['W'].append(wt[v].tolist()); out['R'].append((1 if P[v][1]>J[13][1]+.35 else 2) if reg==1 else 6 if reg==0 and scalp[v] else 7 if reg==0 and spec.get('tint') and ix[v][0] in (8,12) else reg)
                t.append(idx[key])
            out['T'].append([t[0],t[1],t[2]]); 
            if t[2]!=t[3]: out['T'].append([t[0],t[2],t[3]])
    SH=np.asarray(A.convert('RGB').filter(ImageFilter.GaussianBlur(4)),float)@[.3,.59,.11]; out['S']=[int(min(127,SH[min(1023,int(v*1024)),min(1023,int(u*1024))]/2)) for u,v in out['U']]          # how light the cloth is at each point: the riders of the traffic are drawn without the picture
    out['J']=((J-[0,floor,0])*.1).tolist(); json.dump(out,open(OUT+name+'.json','w')); A.save(OUT+name+'.png'); P=np.array(out['P']); print(name,'verts',len(out['P']),'tris',len(out['T']),'height %.2f'%(P[:,1].max()),'x %.2f'%P[:,0].max())
LIC=[]; OWN={'male_elegantsuit01','male_worksuit01','female_elegantsuit01','male_casualsuit05'}
LOGO={'male_casualsuit04':[((250,50,322,122),(0,68))],'male_casualsuit02':[((248,64,326,142),(0,-0+62))],'male_casualsuit06':[((98,54,152,90),(-62,14)),((226,58,322,108),(0,48))],'female_casualsuit01':[((362,78,446,162),(-86,0))],'female_casualsuit02':[((362,78,446,162),(-86,0))]}
SUIT=(512,0,512,512); SHOE=(512,512,256,256); X2=(768,512,256,256); SK=B+'skins/'
def skinf(n): d=SK+n+'/textures/'; return d+[f for f in sorted(os.listdir(d)) if 'diffuse' in f and 'special' not in f][0]
M=lambda eth,sex,age='young',mus='average',wei='average': [(f'macrodetails/{eth}-{sex}-{age}',1.0)]+([(f'macrodetails/universal-{sex}-{age}-{mus}muscle-{wei}weight',.6)] if (mus,wei)!=('average','average') else [])
SPEC={
 'r1':dict(morph=M('caucasian','male','young','max'),skin=skinf('young_caucasian_male'),clothes=[('male_casualsuit05',1,SUIT),('shoes04',3,SHOE)],hair='short02',eye='brown',tint=True,grip=1.7),
 'r2':dict(morph=M('african','male','young','max'),skin=skinf('young_african_male'),clothes=[('male_casualsuit05',1,SUIT),('shoes04',3,SHOE)],hair='short03',tint=True,grip=1.7),
 'm1':dict(morph=M('caucasian','male'),skin=skinf('young_caucasian_male'),clothes=[('male_casualsuit04',1,SUIT),('shoes02',3,SHOE)],hair='short04',eye='blue'),
 'm2':dict(morph=M('african','male','young','max'),skin=skinf('young_african_male'),clothes=[('male_casualsuit02',1,SUIT),('shoes05',3,SHOE)],hair='short03'),
 'm3':dict(morph=M('asian','male','young'),skin=skinf('young_asian_male'),clothes=[('male_casualsuit05',1,SUIT),('shoes06',3,SHOE)],hair='short02'),
 'm4':dict(morph=M('caucasian','male','old','average','max'),skin=skinf('old_caucasian_male'),clothes=[('male_casualsuit06',1,SUIT),('shoes02',3,SHOE)],hair='short02'),
 'm5':dict(morph=M('caucasian','male','young','max'),skin=skinf('middleage_caucasian_male'),clothes=[('male_elegantsuit01',1,SUIT),('shoes01',3,SHOE)],hair='short04'),
 'm6':dict(morph=M('african','male','young'),skin=skinf('middleage_african_male'),clothes=[('male_worksuit01',1,SUIT),('shoes02',3,SHOE)],hair='afro01'),
 'f1':dict(morph=M('caucasian','female'),skin=skinf('young_caucasian_female'),clothes=[('female_casualsuit01',1,SUIT),('shoes04',3,SHOE)],hair='long01',eye='green'),
 'f2':dict(morph=M('african','female'),skin=skinf('young_african_female'),clothes=[('female_casualsuit02',1,SUIT),('shoes04',3,SHOE)],hair='bob01'),
 'f3':dict(morph=M('asian','female'),skin=skinf('young_asian_female'),clothes=[('female_elegantsuit01',1,SUIT),('shoes03',3,SHOE)],hair='ponytail01'),
 'f4':dict(morph=M('caucasian','female','young','max','min'),skin=skinf('young_caucasian_female'),clothes=[('female_sportsuit01',1,SUIT),('shoes05',3,SHOE)],hair='ponytail01'),
 'f5':dict(morph=M('caucasian','female','old','average','max'),skin=skinf('old_caucasian_female'),clothes=[('female_casualsuit01',1,SUIT),('shoes03',3,SHOE)],hair='bob02'),
}
if __name__=='__main__':
    for n in (sys.argv[1:] or SPEC): build(n,SPEC[n])
    for l in sorted(set(LIC)): print(l)
