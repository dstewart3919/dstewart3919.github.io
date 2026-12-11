/* =====================================================================
   TER — terrain pipeline: erosion and the maps a terrain is painted with
   ---------------------------------------------------------------------
   The order of work follows xikhar's Terrabanana (github.com/xikhar/terrabanana), which rebuilds a height field and then
   "erodes and measures" it: rain erosion, talus slides, then wear, deposit, flow and occlusion maps that decide where
   rock, scree and soil show. That project has no licence, so nothing of it is copied: these are our own versions of the
   published methods it names (particle erosion after Hans Beyer, talus relaxation, D8 flow accumulation).
   All fields are square Float32Arrays, row-major, n x n. Heights are in metres.
   ===================================================================== */
const TER={
  rng(seed){ let a=seed>>>0; return ()=>{ a=(a+0x6d2b79f5)|0; let t=Math.imul(a^(a>>>15),1|a); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; }; },
  /* blur of about the given sigma: three running-sum box passes each way, edges held */
  blur(src,n,sigma){ const a=Float32Array.from(src); if(sigma<.35) return a; const b=new Float32Array(n*n), r=Math.max(1,Math.round(sigma*.87)), inv=1/(2*r+1), col=new Float32Array(n);
    for(let pass=0;pass<3;pass++){
      for(let y=0;y<n;y++){ const o=y*n; let s=a[o]*(r+1); for(let i=1;i<=r;i++) s+=a[o+Math.min(i,n-1)]; for(let x=0;x<n;x++){ b[o+x]=s*inv; s+=a[o+Math.min(x+r+1,n-1)]-a[o+Math.max(x-r,0)]; } }
      for(let x=0;x<n;x++) col[x]=b[x]*(r+1); for(let i=1;i<=r;i++){ const o=Math.min(i,n-1)*n; for(let x=0;x<n;x++) col[x]+=b[o+x]; }
      for(let y=0;y<n;y++){ const o=y*n, ad=Math.min(y+r+1,n-1)*n, sb=Math.max(y-r,0)*n; for(let x=0;x<n;x++){ a[o+x]=col[x]*inv; col[x]+=b[ad+x]-b[sb+x]; } } }
    return a; },
  /* resize by bilinear lookup at cell centres (used to go up; going down by a whole factor, use shrink) */
  resize(src,n,m){ if(n===m) return Float32Array.from(src); const out=new Float32Array(m*m), s=n/m;
    for(let y=0;y<m;y++){ const fy=Math.min(Math.max((y+.5)*s-.5,0),n-1), y0=Math.floor(fy), y1=Math.min(y0+1,n-1), ty=fy-y0;
      for(let x=0;x<m;x++){ const fx=Math.min(Math.max((x+.5)*s-.5,0),n-1), x0=Math.floor(fx), x1=Math.min(x0+1,n-1), tx=fx-x0; out[y*m+x]=(src[y0*n+x0]*(1-tx)+src[y0*n+x1]*tx)*(1-ty)+(src[y1*n+x0]*(1-tx)+src[y1*n+x1]*tx)*ty; } }
    return out; },
  shrink(src,n,m){ const f=n/m, out=new Float32Array(m*m), k=1/(f*f); for(let y=0;y<m;y++) for(let x=0;x<m;x++){ let s=0; for(let j=0;j<f;j++){ const o=(y*f+j)*n+x*f; for(let i=0;i<f;i++) s+=src[o+i]; } out[y*m+x]=s*k; } return out; },
  /* value at a fraction of the sorted field, from a strided sample */
  pct(a,p,stride=7){ const s=new Float32Array(Math.ceil(a.length/stride)); for(let i=0,k=0;i<a.length;i+=stride) s[k++]=a[i]; s.sort(); return s[Math.min(s.length-1,Math.max(0,Math.round(p*(s.length-1))))]; },

  /* Rain: each drop runs downhill carrying sediment. It picks soil up while it can carry more (from a small round patch, so it cuts a
     channel instead of a one-cell slot) and lays it down when it slows or climbs. Drops stop where the ground falls below `floor`
     (the beach and the sea bed are not rained into gullies).
     o = {drops, seed, relief (metres between lowest and highest ground), floor (metres), onStep}. Returns {wear, deposit} in metres. */
  rain(h,n,o){ const rnd=TER.rng(o.seed||1), wear=new Float32Array(n*n), dep=new Float32Array(n*n);
    /* the constants below were tuned for a 256 grid holding heights 0..1, so work in those units and convert back at the end */
    let lo=1e30; for(let i=0;i<h.length;i++) if(h[i]<lo) lo=h[i]; const k=(n/256)/Math.max(o.relief,1e-6), fl=((o.floor??-1e30)-lo)*k; for(let i=0;i<h.length;i++) h[i]=(h[i]-lo)*k;
    const R=3, bo=[], bw=[]; let sum=0; for(let y=-R;y<=R;y++) for(let x=-R;x<=R;x++){ const d=Math.hypot(x,y); if(d<R){ bo.push(y*n+x); bw.push(1-d/R); sum+=1-d/R; } } const nb=bo.length, BO=Int32Array.from(bo), BW=Float32Array.from(bw.map(w=>w/sum));
    const inertia=.05, carry=4, minCarry=.01, cut=.3, drop=.3, dry=.012, grav=4, life=Math.round(30*Math.sqrt(n/256)+10), lim=n-R-2;
    for(let d=0;d<o.drops;d++){ let x=R+1+rnd()*(n-2*R-3), y=R+1+rnd()*(n-2*R-3), dx=0, dy=0, sp=1, wt=1, sed=0;
      for(let l=0;l<life;l++){ const xi=x|0, yi=y|0, c=yi*n+xi, u=x-xi, v=y-yi, a=h[c], b=h[c+1], e=h[c+n], f=h[c+n+1], h0=a*(1-u)*(1-v)+b*u*(1-v)+e*(1-u)*v+f*u*v; if(h0<fl) break;
        dx=dx*inertia-((b-a)*(1-v)+(f-e)*v)*(1-inertia); dy=dy*inertia-((e-a)*(1-u)+(f-b)*u)*(1-inertia); const ln=Math.hypot(dx,dy); if(ln<1e-9) break; dx/=ln; dy/=ln; x+=dx; y+=dy; if(x<R+1||y<R+1||x>=lim||y>=lim) break;
        const xj=x|0, yj=y|0, c2=yj*n+xj, u2=x-xj, v2=y-yj, dh=h[c2]*(1-u2)*(1-v2)+h[c2+1]*u2*(1-v2)+h[c2+n]*(1-u2)*v2+h[c2+n+1]*u2*v2-h0, cap=Math.max(-dh*sp*wt*carry,minCarry);
        if(sed>cap||dh>0){ const m=dh>0?Math.min(dh,sed):(sed-cap)*drop; sed-=m; h[c]+=m*(1-u)*(1-v); h[c+1]+=m*u*(1-v); h[c+n]+=m*(1-u)*v; h[c+n+1]+=m*u*v; dep[c]+=m; }
        else { const m=Math.min((cap-sed)*cut,-dh); for(let q=0;q<nb;q++){ const kk=c+BO[q], t=Math.min(h[kk],m*BW[q]); h[kk]-=t; sed+=t; wear[kk]+=t; } }
        sp=Math.sqrt(Math.max(sp*sp-dh*grav,0)); wt*=1-dry; }
      if(o.onStep&&(d&16383)===0) o.onStep(d/o.drops); }
    for(let i=0;i<h.length;i++){ h[i]=h[i]/k+lo; wear[i]/=k; dep[i]/=k; }
    return {wear,deposit:dep}; },
  /* Talus: ground steeper than loose rock can stand slides to its lowest neighbour. step = the tallest stable rise between two cells (metres).
     What moves is added to deposit, so scree fans show in that map. */
  talus(h,n,step,iters,deposit,floor=-1e30){ const d=new Float32Array(n*n);
    for(let it=0;it<iters;it++){ d.fill(0);
      for(let y=1;y<n-1;y++) for(let x=1;x<n-1;x++){ const i=y*n+x, c=h[i]; if(c<floor) continue; let best=0, bi=-1, q=c-h[i-1]; if(q>best){ best=q; bi=i-1; } q=c-h[i+1]; if(q>best){ best=q; bi=i+1; } q=c-h[i-n]; if(q>best){ best=q; bi=i-n; } q=c-h[i+n]; if(q>best){ best=q; bi=i+n; }
        if(best>step){ const m=(best-step)*.25; d[i]-=m; d[bi]+=m; } }
      for(let i=0;i<h.length;i++){ h[i]+=d[i]; if(d[i]>0&&deposit) deposit[i]+=d[i]; } } },
  /* how much ground drains through each cell: every cell passes its total to its steepest lower neighbour, highest cells first */
  flow(h,n){ const cnt=n*n, B=65535; let lo=1e30, hi=-1e30; for(let i=0;i<cnt;i++){ if(h[i]<lo) lo=h[i]; if(h[i]>hi) hi=h[i]; } const kq=B/Math.max(hi-lo,1e-9), key=new Uint16Array(cnt), hist=new Uint32Array(B+2);
    for(let i=0;i<cnt;i++){ key[i]=(h[i]-lo)*kq; hist[key[i]+1]++; } for(let i=1;i<hist.length;i++) hist[i]+=hist[i-1]; const order=new Uint32Array(cnt); for(let i=0;i<cnt;i++) order[hist[key[i]]++]=i;
    const acc=new Float32Array(cnt).fill(1), nb=[-n-1,-n,-n+1,-1,1,n-1,n,n+1], ds=[.7071,1,.7071,1,1,.7071,1,.7071];
    for(let o=cnt-1;o>=0;o--){ const i=order[o], x=i%n, y=(i/n)|0; if(x===0||y===0||x===n-1||y===n-1) continue; let best=0, bi=-1; for(let q=0;q<8;q++){ const s=(h[i]-h[i+nb[q]])*ds[q]; if(s>best){ best=s; bi=i+nb[q]; } } if(bi>=0) acc[bi]+=acc[i]; }
    return acc; },
  /* shade in hollows: how far a point sits below its surroundings, at three widths. cell = metres per cell. 1 = open ground, 0 = deep in a cleft */
  occl(h,n,cell){ const out=new Float32Array(n*n); for(const [sg,w] of [[3,.45],[12,.5],[48,.6]]){ const b=TER.blur(h,n,sg*n/1024), k=1/(sg*n/1024*cell); for(let i=0;i<out.length;i++){ const v=(b[i]-h[i])*k; out[i]+=w*(v<0?0:v>1?1:v); } }
    for(let i=0;i<out.length;i++) out[i]=1-Math.min(out[i]*2.2,1); return out; }
};
