/* =====================================================================
   Game Engine · compressed textures. Ground materials (colour + height, 26 layers) and the baked ground texture are block-compressed once
   they are made: ETC2 + EAC on phones (WEBGL_compressed_texture_etc), DXT5 on desktops (WEBGL_compressed_texture_s3tc). A quarter of the memory
   and of the bandwidth each sample reads. Encoding runs in a worker, so nothing stalls; until it is done the uncompressed texture is used.
   Safe by construction: at start a small test image is encoded, uploaded and read back through the device's own decoder; if it does not come
   back close to the original, compression stays off on that device.
   ===================================================================== */
const GE_TC_WORKER = `
const ETC_T=[[2,8],[5,17],[9,29],[13,42],[18,60],[24,80],[33,106],[47,183]];
const EAC_T=[[-3,-6,-9,-15,2,5,8,14],[-3,-7,-10,-13,2,6,9,12],[-2,-5,-8,-13,1,4,7,12],[-2,-4,-6,-13,1,3,5,12],[-3,-6,-8,-12,2,5,7,11],[-3,-7,-9,-11,2,6,8,10],[-4,-7,-8,-11,3,6,7,10],[-3,-5,-8,-11,2,4,7,10],
  [-2,-6,-8,-10,1,5,7,9],[-2,-5,-8,-10,1,4,7,9],[-2,-4,-8,-10,1,3,7,9],[-2,-5,-7,-10,1,4,6,9],[-3,-4,-7,-10,2,3,6,9],[-1,-2,-3,-10,0,1,2,9],[-4,-6,-8,-9,3,5,7,8],[-3,-5,-7,-9,2,4,6,8]];
const cl=v=>v<0?0:v>255?255:v;
/* ETC1-style colour half of an ETC2 block (individual or differential mode, never the ETC2-only modes) -> 8 bytes at out[o..] */
function etcRGB(px,out,o){ let best=null;
  for(let flip=0;flip<2;flip++){ const sub=[[],[]]; for(let x=0;x<4;x++) for(let y=0;y<4;y++) sub[flip?(y<2?0:1):(x<2?0:1)].push(x*4+y);
    const avg=sub.map(S=>{ const a=[0,0,0]; for(const p of S) for(let c=0;c<3;c++) a[c]+=px[p*4+c]; return a.map(v=>v/S.length); });
    const q5=avg.map(a=>a.map(v=>Math.round(v*31/255))), d=[0,1,2].map(c=>q5[1][c]-q5[0][c]), diff=d.every(v=>v>=-4&&v<=3);
    const bases=diff?q5.map(q=>q.map(v=>(v<<3)|(v>>2))):avg.map(a=>a.map(v=>{ const q=Math.round(v*15/255); return q*17; }));
    let err=0; const tbl=[0,0], idx=new Array(16).fill(0);
    for(let s=0;s<2;s++){ let be=1e18, bt=0, bi=null;
      for(let t=0;t<8;t++){ const m=[ETC_T[t][0],ETC_T[t][1],-ETC_T[t][0],-ETC_T[t][1]]; let e=0; const ii=[];
        for(const p of sub[s]){ let pe=1e9, pk=0; for(let k=0;k<4;k++){ let q=0; for(let c=0;c<3;c++){ const v=cl(bases[s][c]+m[k])-px[p*4+c]; q+=v*v; } if(q<pe){ pe=q; pk=k; } } e+=pe; ii.push(pk); if(e>=be) break; }
        if(e<be){ be=e; bt=t; bi=ii; } }
      err+=be; tbl[s]=bt; sub[s].forEach((p,n)=>idx[p]=bi[n]); }
    if(!best||err<best.err) best={err,flip,diff,q5,d,avg,tbl,idx}; }
  const B=best; let b0,b1,b2;
  if(B.diff){ const q=B.q5[0]; b0=(q[0]<<3)|(B.d[0]&7); b1=(q[1]<<3)|(B.d[1]&7); b2=(q[2]<<3)|(B.d[2]&7); }
  else { const a=B.avg.map(x=>x.map(v=>Math.round(v*15/255))); b0=(a[0][0]<<4)|a[1][0]; b1=(a[0][1]<<4)|a[1][1]; b2=(a[0][2]<<4)|a[1][2]; }
  out[o]=b0; out[o+1]=b1; out[o+2]=b2; out[o+3]=(B.tbl[0]<<5)|(B.tbl[1]<<2)|(B.diff?2:0)|B.flip;
  let msb=0, lsb=0; for(let p=0;p<16;p++){ const k=B.idx[p]; if(k&2) msb|=1<<p; if(k&1) lsb|=1<<p; }   /* index k: 0 +a, 1 +b, 2 -a, 3 -b; pixel p = x*4+y */
  out[o+4]=msb>>8&255; out[o+5]=msb&255; out[o+6]=lsb>>8&255; out[o+7]=lsb&255; }
/* EAC alpha (8 bytes) */
function eacA(px,out,o){ let mn=255, mx=0; for(let p=0;p<16;p++){ const a=px[p*4+3]; if(a<mn) mn=a; if(a>mx) mx=a; }
  let best=null; const base=Math.round((mn+mx)/2);
  for(let t=0;t<16;t++){ const T=EAC_T[t], span=T[7]-T[3]; for(let mul=Math.max(1,Math.floor((mx-mn)/Math.max(span,1))),mE=Math.min(15,mul+2);mul<=mE;mul++){ let e=0; const id=[];
      for(let p=0;p<16;p++){ const a=px[p*4+3]; let pe=1e9, pk=0; for(let k=0;k<8;k++){ const v=cl(base+T[k]*mul)-a; if(v*v<pe){ pe=v*v; pk=k; } } e+=pe; id.push(pk); }
      if(!best||e<best.e) best={e,t,mul,id}; } }
  out[o]=base; out[o+1]=(best.mul<<4)|best.t; let hi=0, lo=0;   /* 48 bits of 3-bit indices, pixel x*4+y, first pixel in the top bits */
  for(let i=0;i<16;i++){ const v=best.id[i]; if(i<8) hi=hi*8+v; else lo=lo*8+v; }
  out[o+2]=hi>>>16&255; out[o+3]=hi>>>8&255; out[o+4]=hi&255; out[o+5]=lo>>>16&255; out[o+6]=lo>>>8&255; out[o+7]=lo&255; }
/* the 16 pixels of block (bx,by), x-major order (ETC) */
function blockETC(src,w,h,bx,by,px){ for(let x=0;x<4;x++) for(let y=0;y<4;y++){ const sx=Math.min(w-1,bx*4+x), sy=Math.min(h-1,by*4+y), s=(sy*w+sx)*4, d=(x*4+y)*4; px[d]=src[s]; px[d+1]=src[s+1]; px[d+2]=src[s+2]; px[d+3]=src[s+3]; } }
/* DXT5: alpha block then colour block, pixels row-major */
function bc3(src,w,h,bx,by,out,o){ const P=[]; for(let y=0;y<4;y++) for(let x=0;x<4;x++){ const sx=Math.min(w-1,bx*4+x), sy=Math.min(h-1,by*4+y), s=(sy*w+sx)*4; P.push([src[s],src[s+1],src[s+2],src[s+3]]); }
  let a0=0,a1=255; for(const p of P){ if(p[3]>a0) a0=p[3]; if(p[3]<a1) a1=p[3]; } if(a0===a1){ a1=Math.max(0,a0-1); if(a0===0){ a0=1; a1=0; } }
  const av=[a0,a1]; for(let i=1;i<7;i++) av.push(Math.round(((7-i)*a0+i*a1)/7)); let ab=[0,0];
  P.forEach((p,i)=>{ let be=1e9, bk=0; for(let k=0;k<8;k++){ const e=Math.abs(av[k]-p[3]); if(e<be){ be=e; bk=k; } } const bit=i*3; if(bit<24) ab[0]|=bk<<bit; else ab[1]|=bk<<(bit-24); if(bit<24&&bit+3>24) ab[1]|=bk>>(24-bit); });
  out[o]=a0; out[o+1]=a1; out[o+2]=ab[0]&255; out[o+3]=ab[0]>>8&255; out[o+4]=ab[0]>>16&255; out[o+5]=ab[1]&255; out[o+6]=ab[1]>>8&255; out[o+7]=ab[1]>>16&255;
  const mn=[255,255,255], mx=[0,0,0]; for(const p of P) for(let c=0;c<3;c++){ if(p[c]<mn[c]) mn[c]=p[c]; if(p[c]>mx[c]) mx[c]=p[c]; }
  const m=[0,1,2].map(c=>(mn[c]+mx[c])/2); let cv=[0,0]; for(const p of P){ cv[0]+=(p[0]-m[0])*(p[1]-m[1]); cv[1]+=(p[0]-m[0])*(p[2]-m[2]); }   /* pick the box diagonal the colours lie along */
  const e0=[mx[0],cv[0]<0?mn[1]:mx[1],cv[1]<0?mn[2]:mx[2]], e1=[mn[0],cv[0]<0?mx[1]:mn[1],cv[1]<0?mx[2]:mn[2]];
  const to565=c=>((Math.round(c[0]*31/255)<<11)|(Math.round(c[1]*63/255)<<5)|Math.round(c[2]*31/255)), fr=v=>[((v>>11)&31)*255/31,((v>>5)&63)*255/63,(v&31)*255/31];
  let c0=to565(e0), c1=to565(e1); if(c0<c1){ const t=c0; c0=c1; c1=t; }
  const A=fr(c0), Bc=fr(c1), pal=[A,Bc,A.map((v,i)=>(2*v+Bc[i])/3),A.map((v,i)=>(v+2*Bc[i])/3)]; let bits=0;
  P.forEach((p,i)=>{ let be=1e9, bk=0; for(let k=0;k<4;k++){ const e=(pal[k][0]-p[0])**2+(pal[k][1]-p[1])**2+(pal[k][2]-p[2])**2; if(e<be){ be=e; bk=k; } } bits|=bk<<(i*2); });
  if(c0===c1) bits=0;
  out[o+8]=c0&255; out[o+9]=c0>>8; out[o+10]=c1&255; out[o+11]=c1>>8; out[o+12]=bits&255; out[o+13]=bits>>>8&255; out[o+14]=bits>>>16&255; out[o+15]=bits>>>24&255; }
function encode(src,w,h,fmt){ const bw=Math.max(1,Math.ceil(w/4)), bh=Math.max(1,Math.ceil(h/4)), out=new Uint8Array(bw*bh*16), px=new Uint8Array(64);
  for(let by=0;by<bh;by++) for(let bx=0;bx<bw;bx++){ const o=(by*bw+bx)*16; if(fmt==='etc'){ blockETC(src,w,h,bx,by,px); eacA(px,out,o); etcRGB(px,out,o+8); } else bc3(src,w,h,bx,by,out,o); }
  return out; }
function down(src,w,h){ const W=Math.max(1,w>>1), H=Math.max(1,h>>1), d=new Uint8Array(W*H*4);
  for(let y=0;y<H;y++) for(let x=0;x<W;x++) for(let c=0;c<4;c++){ let s=0; for(let j=0;j<2;j++) for(let i=0;i<2;i++) s+=src[((Math.min(h-1,y*2+j))*w+Math.min(w-1,x*2+i))*4+c]; d[(y*W+x)*4+c]=(s+2)>>2; }
  return [d,W,H]; }
onmessage=e=>{ const {id,layers,w,h,fmt,mips}=e.data, res=[];
  for(const L of layers){ let s=L, W=w, H=h; const lv=[]; for(;;){ lv.push(encode(s,W,H,fmt)); if(!mips||(W===1&&H===1)) break; [s,W,H]=down(s,W,H); } res.push(lv); }
  postMessage({id,res},res.flat().map(a=>a.buffer)); };`;
class TexCompSystem extends PESystem {
  static key = 'texcomp';
  static needs = [];
  static uses = ['workers', 'texSave']; /* asked for when they are there */
  constructor() {
    super('materials', { label: 'Materials and textures', file: 'materials/ge_texcomp.js', groups: ['Baked ground'] });
    this.matT = null;
    this.tc = null;
  }
  /* the engine's old names go on working: they read and call through to this system */
  init(R) {
    this.R = R;
    this.G = R.engine;
    Predator.expose(this.G, this, { "matT": "matT", "tc": "tc" }, { "tcInit": "tcInit", "tcEncode": "tcEncode", "tcArray": "tcArray", "texCompress": "texCompress", "texUncompress": "texUncompress", "tc2D": "tc2D" });
  }
  /* which format this device decodes, proven by a round trip through its own decoder */
  tcInit() {
    if (this.tc)
      return this.tc;
    const T = this.tc = { fmt: null, cb: {}, n: 0 };
    const etc = gl.getExtension('WEBGL_compressed_texture_etc'), s3 = gl.getExtension('WEBGL_compressed_texture_s3tc');
    const cands = [];
    if (etc)
      cands.push(['etc', etc.COMPRESSED_RGBA8_ETC2_EAC]);
    if (s3)
      cands.push(['bc3', s3.COMPRESSED_RGBA_S3TC_DXT5_EXT]);
    gl.getError();
    try {
      const fn = new Function(GE_TC_WORKER.replace('onmessage=', 'const _om=') + '; return encode;')();
      for (const [name, glf] of cands) {
        const w = 16, h = 16, src = new Uint8Array(w * h * 4);
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            src[i] = x * 16;
            src[i + 1] = y * 16;
            src[i + 2] = (x + y) * 8;
            src[i + 3] = 255 - (x * y); /* smooth, like real ground colours: a wrong bit layout gives errors of 50 and more */
          }
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.compressedTexImage2D(gl.TEXTURE_2D, 0, glf, w, h, 0, fn(src, w, h, name));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        const f = fbo(w, h, { fmt: { internal: gl.RGBA8, type: gl.UNSIGNED_BYTE }, filter: gl.NEAREST });
        pass(PP.blit, { uSrc: { tex: t } }, f);
        gl.bindFramebuffer(gl.FRAMEBUFFER, f.fb);
        const got = new Uint8Array(w * h * 4);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, got);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        let e = 0, ea = 0;
        for (let i = 0; i < w * h; i++) {
          for (let c = 0; c < 3; c++)
            e += Math.abs(got[i * 4 + c] - src[i * 4 + c]);
          ea += Math.abs(got[i * 4 + 3] - src[i * 4 + 3]);
        }
        e /= w * h * 3;
        ea /= w * h;
        gl.deleteTexture(t);
        f.dispose();
        T.test = (T.test || '') + name + ' colour error ' + e.toFixed(1) + ', alpha error ' + ea.toFixed(1) + '; ';
        if (gl.getError() === 0 && e < 10 && ea < 8) {
          T.fmt = name;
          T.glf = glf;
          break;
        }
      }
    }
    catch (err) {
      T.test = (T.test || '') + 'self-test failed: ' + err;
    }
    if (T.fmt && this.R.workers && this.R.workers.ok()) { /* v158: the job runs on the shared worker pool (core/pe_workers.js), its layers split across the threads */
      const src = GE_TC_WORKER.replace("onmessage=e=>{ const {id,layers,w,h,fmt,mips}=e.data, res=[];", "return d=>{ const {layers,w,h,fmt,mips}=d, res=[];").replace("  postMessage({id,res},res.flat().map(a=>a.buffer)); };", "  return res; };");
      if (src.includes('return res; };')) {
        this.R.workers.define('texcomp', '(()=>{ ' + src + ' })()');
        T.pool = true;
      }
    }
    if (T.fmt && !T.pool) {
      T.w = new Worker(URL.createObjectURL(new Blob([GE_TC_WORKER], { type: 'text/javascript' })));
      T.w.onmessage = e => {
        const cb = T.cb[e.data.id];
        delete T.cb[e.data.id];
        if (cb)
          cb(e.data.res);
      };
    }
    return T;
  }
  tcEncode(layers, w, h, mips, cb) {
    const T = this.tcInit();
    if (!T.fmt)
      return false;
    if (T.pool) {
      const k = Math.max(1, Math.min(layers.length, this.R.workers.size())), per = Math.ceil(layers.length / k), parts = [];
      for (let i = 0; i < layers.length; i += per)
        parts.push(layers.slice(i, i + per)); /* one job per thread, layers in order */
      Promise.all(parts.map(L => layers.length > 1 && this.R.texSave && this.R.texSave.layers({ layers: L, w, h, fmt: T.fmt, mips }) || this.R.workers.run('texcomp', { layers: L, w, h, fmt: T.fmt, mips }))).then(rs => cb([].concat(...rs)), e => {
        T.pool = false;
        T.test = (T.test || '') + 'pool failed: ' + e.message + '; ';
        T.w = new Worker(URL.createObjectURL(new Blob([GE_TC_WORKER], { type: 'text/javascript' })));
        T.w.onmessage = ev => {
          const c = T.cb[ev.data.id];
          delete T.cb[ev.data.id];
          if (c)
            c(ev.data.res);
        };
        this.tcEncode(layers, w, h, mips, cb);
      });
      return true;
    }
    const id = ++T.n;
    T.cb[id] = cb;
    T.w.postMessage({ id, layers, w, h, fmt: T.fmt, mips });
    return true;
  }
  /* a compressed 2D-array texture from the worker's levels (one list of mip levels per layer) */
  tcArray(res, w, h, aniso) {
    const T = this.tc, nl = res.length, lv = res[0].length, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, lv, T.glf, w, h, nl);
    for (let l = 0; l < lv; l++) {
      const W = Math.max(1, w >> l), H = Math.max(1, h >> l);
      for (let L = 0; L < nl; L++)
        gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, l, 0, 0, L, W, H, 1, T.glf, res[L][l]);
    }
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    if (aniso) {
      const ax = gl.getExtension('EXT_texture_filter_anisotropic');
      if (ax)
        gl.texParameterf(gl.TEXTURE_2D_ARRAY, ax.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(16, gl.getParameter(ax.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    }
    return t;
  }
  /* ground materials: once every layer is made, compress them all in the worker and swap the array in; a later change of material swaps the
     uncompressed array back (kept on the CPU) until the next compression */
  texCompress(P) {
    const X = this.G.tx;
    if (X && X.comp && P.texCompress === false) {
      this.texUncompress();
      return;
    }
    if (!X || !X.cpu || X.comp || X.busy || P.texCompress === false)
      return;
    for (let L = 0; L < GE_NL; L++)
      if (!X.cpu[L])
        return;
    const res = X.res, ver = X.ver = (X.ver || 0) + 1;
    X.busy = true;
    if (!this.tcEncode(X.cpu.map(a => a.slice()), res, res, true, R => {
      X.busy = false;
      if (X.res !== res || X.ver !== ver || X.queue.length)
        return;
      const t = this.tcArray(R, res, res, true);
      if (this.matT)
        gl.deleteTexture(this.matT);
      this.matT = t;
      X.comp = true;
    }))
      X.busy = false;
  }
  texUncompress() {
    const X = this.G.tx, res = X.res;
    if (!X.comp)
      return;
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(res) + 1, gl.RGBA8, res, res, GE_NL);
    for (let L = 0; L < GE_NL; L++)
      if (X.cpu[L])
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, L, res, res, 1, gl.RGBA, gl.UNSIGNED_BYTE, X.cpu[L]);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    {
      const ax = gl.getExtension('EXT_texture_filter_anisotropic');
      if (ax)
        gl.texParameterf(gl.TEXTURE_2D_ARRAY, ax.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(16, gl.getParameter(ax.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    }
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.deleteTexture(this.matT);
    this.matT = t;
    X.comp = false;
  }
  tc2D(lv, w, h) {
    const T = this.tc, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, lv.length, T.glf, w, h);
    lv.forEach((d, l) => gl.compressedTexSubImage2D(gl.TEXTURE_2D, l, 0, 0, Math.max(1, w >> l), Math.max(1, h >> l), T.glf, d));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
}
Predator.forward('materials', { "tcInit": "tcInit", "tcEncode": "tcEncode", "tcArray": "tcArray", "texCompress": "texCompress", "texUncompress": "texUncompress", "tc2D": "tc2D" }); /* the engine's old method names, usable from load (see Predator.forward) */
