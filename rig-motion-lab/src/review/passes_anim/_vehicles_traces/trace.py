import sys, json, re, runpy
import numpy as np
R='/home/claude/rig-motion-lab/src/review/'
sys.path[:0]=[R+'passes',R]
import sculpt
LOG=[]
f=lambda x: json.loads(json.dumps(x,default=lambda o: np.asarray(o).tolist()))
def rnd(o): return round(o,3) if isinstance(o,float) else [rnd(v) for v in o] if isinstance(o,(list,tuple)) else {k:rnd(v) for k,v in o.items()} if isinstance(o,dict) else o
def log(n,*a,**k): LOG.append(rnd(f([n,list(a),{q:v for q,v in k.items() if q in('mirror','twin','door','bogie','lean','facing','both','dz','r0','ry','kind','at')}])))
sculpt.Model.save=lambda *a,**k: None; sculpt.Model.set_image=lambda *a,**k: None
sculpt.subprocess  # git show
def wrap(C,n):
    o=getattr(C,n,None)
    if o is None: return
    def g(k,*a,**kw): log(n,*[x for x in a if not callable(x)],**kw); return o(k,*a,**kw)
    setattr(C,n,g)
import kit_va
for n in ('gear','wheel','nozzle','fan','store','pylon','road','intake'): wrap(kit_va.Kit,n)
o1=kit_va.Kit.foil
def foil(k,secs,**kw): log('foil',[[list(map(float,a)),list(map(float,b)),float(t)] for a,b,t in secs],**kw); return o1(k,secs,**kw)
kit_va.Kit.foil=foil; kit_va.Kit.save=lambda *a,**k:None; kit_va.Kit.texture=lambda *a,**k:None
import _vehB_kit as B
for n in ('gear','wheel','nozzle','fan','flap'): wrap(B.Kit,n)
ow=B.Kit.wing; of=B.Kit.fin
def wing(k,st,*a,**kw):
    s=np.array(st,float); zv=kw.get('zv','top'); X=kw.get('X'); log('wingB',[[[float(k.x(r[0],zv)) if X is None else X[i],r[3],float(k.z(r[1],zv))],[0,0,float(k.z(r[2],zv))],r[4]] for i,r in enumerate(s)],**kw); return ow(k,st,*a,**kw)
def fin(k,st,x0,cant=0,**kw):
    s=np.array(st,float); q=of(k,st,x0,cant,**kw); n=len(s); log('finB',x0,cant,[[q(i/(n-1),0),q(i/(n-1),1),s[i][3]] for i in range(n)],**kw); return q
B.Kit.wing=wing; B.Kit.fin=fin; B.Kit.save=lambda *a,**k:None
B.Kit.skins=lambda *a,**k:None
mid=sys.argv[1]
src=open(R+'passes/'+mid+'.py').read()
try: exec(compile(src,mid,'exec'),{'__name__':'x','__file__':R+'passes/'+mid+'.py'})
except Exception as e: import traceback; traceback.print_exc()
json.dump(LOG,open('/tmp/an/veh/'+mid+'.trace.json','w'))
print(mid); 
for l in LOG: print('  ',json.dumps(l)[:420])
