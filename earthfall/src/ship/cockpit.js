/* The view from the pilot's seat: a canopy of dark struts, a glowing sight on the glass, and a dashboard with three
   working screens (height and speed, where the worlds are, engine and target). Built from simple shapes, ten times
   life size, because nothing nearer than 80 cm is drawn. It hangs from the ship and is drawn with it (ship.js). The
   fire of re-entry licks up past the glass. */
import * as THREE from 'three';
import { state, V3, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';
import { WORLDS, hereabouts } from '../worlds/worlds.js';
import { noiseTex } from '../destroy/billow.js';

const K = 0.01; // one unit of the shapes below, in km: about a metre, ten times over
const VIO = '#b98cff',
  HOT = '#ffb347',
  INK = '#e8e4ff';

export function makeCockpit() {
  const root = new THREE.Group();
  root.scale.setScalar(K);
  root.visible = false;
  const dark = new THREE.MeshStandardMaterial({ color: 0x15131a, metalness: 0.55, roughness: 0.42 }),
    pad = new THREE.MeshStandardMaterial({ color: 0x0c0b10, metalness: 0.1, roughness: 0.85 }),
    lit = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.62, 0.3, 1.2) });
  const add = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz);
    o.frustumCulled = false;
    root.add(o);
    return o;
  };
  const strut = (pts, w, m = dark) => {
    const c = new THREE.CatmullRomCurve3(pts.map(p => new V3(...p)));
    const s = new THREE.Shape();
    s.moveTo(-w, -w * 0.55);
    s.lineTo(w, -w * 0.55);
    s.lineTo(w * 0.6, w * 0.55);
    s.lineTo(-w * 0.6, w * 0.55);
    s.closePath();
    return add(new THREE.ExtrudeGeometry(s, { steps: 26, bevelEnabled: false, extrudePath: c }), m);
  };
  // canopy: a frame in front, ribs running back over the head, a ring behind
  for (const x of [-1, 1]) {
    strut(
      [
        [x * 0.1, 1.32, -0.3],
        [x * 0.34, 1.02, -1.55],
        [x * 0.78, 0.1, -2.55],
        [x * 1.02, -0.78, -2.75],
      ],
      0.05,
    );
    strut(
      [
        [x * 0.98, 0.85, 0.2],
        [x * 1.22, 0.42, -1.1],
        [x * 1.34, -0.35, -2.0],
        [x * 1.3, -0.85, -2.3],
      ],
      0.06,
    );
    strut(
      [
        [x * 1.36, -0.62, 0.8],
        [x * 1.42, -0.6, -1.0],
        [x * 1.12, -0.8, -2.6],
      ],
      0.075,
    );
    strut(
      [
        [x * 1.31, -0.545, 0.7],
        [x * 1.36, -0.53, -1.0],
        [x * 1.07, -0.725, -2.55],
      ],
      0.01,
      lit,
    );
  }
  strut(
    [
      [-1.02, 0.86, -0.75],
      [-0.55, 1.18, -0.95],
      [0, 1.27, -1.0],
      [0.55, 1.18, -0.95],
      [1.02, 0.86, -0.75],
    ],
    0.055,
  );
  // dashboard: a hood, a sloping face, and a middle console
  const face = new THREE.Shape();
  face.moveTo(-1.18, 0);
  face.lineTo(-0.92, 0.46);
  face.lineTo(-0.36, 0.6);
  face.lineTo(0.36, 0.6);
  face.lineTo(0.92, 0.46);
  face.lineTo(1.18, 0);
  face.lineTo(1.0, -0.5);
  face.lineTo(-1.0, -0.5);
  face.closePath();
  add(
    new THREE.ExtrudeGeometry(face, { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }),
    dark,
    0,
    -1.02,
    -2.36,
    -0.42,
  );
  add(new THREE.BoxGeometry(1.5, 0.05, 0.42), pad, 0, -0.475, -2.36, 0.1);
  for (const x of [-1, 1]) {
    add(new THREE.BoxGeometry(0.62, 0.05, 0.4), pad, x * 0.98, -0.6, -2.26, 0.1, x * 0.1, -x * 0.3);
    add(new THREE.BoxGeometry(0.42, 0.5, 1.7), dark, x * 1.15, -1.25, -1.1);
  }
  add(new THREE.BoxGeometry(1.44, 0.01, 0.012), lit, 0, -0.497, -2.14, 0.1);
  add(new THREE.BoxGeometry(3.2, 0.1, 4.2), pad, 0, -1.78, -1.0);
  add(new THREE.BoxGeometry(2.6, 0.75, 0.1), dark, 0, -1.52, -2.25);
  add(new THREE.BoxGeometry(0.52, 0.42, 1.3), dark, 0, -1.55, -1.35, -0.25);
  // screens
  const screens = [
    [-0.475, 0.42, 0.34, 0.12],
    [0, 0.44, 0.38, 0],
    [0.475, 0.42, 0.34, -0.12],
  ].map(([x, w, h, ry]) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = Math.round((256 * h) / w);
    const t = new THREE.CanvasTexture(c);
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    add(new THREE.BoxGeometry(w + 0.05, h + 0.05, 0.03), pad, x, -0.775, -2.15, -0.42, ry);
    add(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1.25, 1.25, 1.25), toneMapped: false }),
      x,
      -0.767,
      -2.13,
      -0.42,
      ry,
    );
    return { c, t, g: c.getContext('2d'), W: c.width, H: c.height };
  });
  for (let i = 0; i < 14; i++)
    add(
      new THREE.BoxGeometry(0.035, 0.018, 0.02),
      i % 5 === 2 ? new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.0, 0.25) }) : i % 3 ? pad : lit,
      -0.62 + i * 0.095,
      -0.995,
      -2.05,
      -0.42,
    );
  // the sight: thin light on the glass. It stays with the horizon
  const sight = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uRoll: { value: 0 }, uPitch: { value: 0 }, uK: { value: 1 } },
      vertexShader:
        LOG_PARS_V +
        `varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); ` +
        LOG_V +
        `}`,
      fragmentShader:
        LOG_PARS_F +
        `varying vec2 vP; uniform float uRoll, uPitch, uK; float ln(float d, float w){ return smoothstep(w,w*0.3,abs(d)); } void main(){ ` +
        LOG_F +
        `
 vec2 p=vP;
 float r=length(p), w=0.0045, k=0.0;
 k+=ln(r-0.065,w)*0.9;
 k+=ln(p.y,w)*step(0.085,abs(p.x))*step(abs(p.x),0.13);
 k+=ln(p.x,w)*step(0.085,p.y)*step(p.y,0.12);
      float c=cos(uRoll), s=sin(uRoll);
      vec2 q=vec2(c*p.x+s*p.y,-s*p.x+c*p.y);
      q.y-=uPitch;
      float n=floor(q.y/0.20+0.5);
      float y=q.y-n*0.20, ww=abs(n)<0.5 ? 0.46 : 0.20;
      float bar=ln(y,w)*step(0.10,abs(q.x))*step(abs(q.x),ww);
      if(n<-0.5) bar*=step(0.5,fract(q.x*28.0));
      bar+=ln(abs(q.x)-ww,w)*step(abs(y+0.012*sign(n)),0.012);
      k+=bar*0.55*smoothstep(0.50,0.34,abs(p.y));
      if(k<0.004) discard;
      gl_FragColor=vec4(vec3(0.62,0.42,1.15)*k*uK,1.0);
      }`,
    }),
  );
  sight.position.set(0, 0.02, -2.9);
  sight.renderOrder = 12;
  sight.frustumCulled = false;
  root.add(sight);
  // re-entry past the glass
  const fire = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 3.4, 9, 40, 1, true),
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      uniforms: { tN: { value: null }, uT: { value: 0 }, uK: { value: 0 } },
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
      vertexShader:
        LOG_PARS_V +
        `varying vec2 vU; varying vec3 vP; void main(){ vU=uv; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); ` +
        LOG_V +
        `}`,
      fragmentShader:
        LOG_PARS_F +
        `uniform sampler2D tN; uniform float uT, uK; varying vec2 vU; varying vec3 vP; void main(){ ` +
        LOG_F +
        `
 float low=0.5+0.5*vP.z/3.0*-1.0, n=texture2D(tN,vec2(vU.x*4.0,vU.y*0.35-uT*1.3)).r*0.6+texture2D(tN,vec2(vU.x*9.0,vU.y*0.8-uT*2.3)).g*0.4;
 float a=smoothstep(0.62-0.45*uK*low,1.0,n+0.32*low)*uK*smoothstep(0.0,0.25,vU.y)*smoothstep(1.0,0.75,vU.y);
 vec3 c=mix(vec3(1.5,0.28,0.16),vec3(2.6,1.5,0.8),smoothstep(0.3,0.9,a));
 gl_FragColor=vec4(c*a*0.9+vec3(0.55,0.17,0.13)*uK*uK*low*low*0.5,a*0.5);
 }`,
    }),
  );
  fire.rotation.x = -Math.PI / 2;
  fire.position.set(0, 0, -3);
  fire.renderOrder = 11;
  fire.frustumCulled = false;
  fire.visible = false;
  root.add(fire);
  root.traverse(o => {
    o.frustumCulled = false;
  });
  const text = (g, s, x, y, size, col = INK, al = 'left') => {
    g.font = `600 ${size}px "Chakra Petch",sans-serif`;
    g.fillStyle = col;
    g.textAlign = al;
    g.fillText(s, x, y);
  };
  let acc = 9;
  const p = new V3();
  return {
    root,
    /** d: what the screens say: { alt, spd, regime, target, dist, burn, throttle, heat, ship } */
    update(dt, d, roll, pitch) {
      sight.material.uniforms.uRoll.value = roll;
      sight.material.uniforms.uPitch.value = pitch;
      sight.material.uniforms.uK.value = d.jump ? 0.25 : 1;
      fire.visible = d.heat > 0.02;
      if (fire.visible) {
        const U = fire.material.uniforms;
        U.tN.value = noiseTex();
        U.uT.value = state.t % 500;
        U.uK.value = d.heat;
      }
      acc += dt;
      if (acc < 0.12) return;
      acc = 0;
      {
        const { g, t, W, H } = screens[0];
        g.fillStyle = '#07060d';
        g.fillRect(0, 0, W, H);
        text(g, 'ALTITUDE', 14, 28, 17, VIO);
        text(g, d.alt, 14, 66, 38);
        text(g, 'SPEED', 14, 108, 17, VIO);
        text(g, d.spd, 14, 146, 38);
        text(g, d.regime.slice(0, 26), 14, 186, 17, HOT);
        t.needsUpdate = true;
      }
      {
        const { g, t, W, H } = screens[1],
          cx = W / 2,
          cy = H / 2 + 4;
        g.fillStyle = '#07060d';
        g.fillRect(0, 0, W, H);
        g.strokeStyle = 'rgba(185,140,255,.35)';
        g.lineWidth = 2;
        for (const r of [28, 58, 88]) {
          g.beginPath();
          g.ellipse(cx, cy, r, r * 0.92, 0, 0, 7);
          g.stroke();
        }
        g.beginPath();
        g.moveTo(cx, cy - 88);
        g.lineTo(cx, cy + 88);
        g.moveTo(cx - 96, cy);
        g.lineTo(cx + 96, cy);
        g.stroke(); // straight ahead is the middle, straight behind is the rim
        for (const w of WORLDS) {
          if (!hereabouts(w)) continue;
          p.subVectors(w.C, d.ship.pos).normalize();
          const z = p.dot(d.ship.f),
            a = (Math.acos(Math.max(-1, Math.min(1, z))) / Math.PI) * 88,
            x = p.dot(d.ship.r),
            y = p.dot(d.ship.u),
            l = Math.hypot(x, y) || 1,
            X = cx + (x / l) * a,
            Y = cy - (y / l) * a,
            me = w === d.ship.at;
          g.fillStyle = w.title === d.target ? HOT : me ? INK : VIO;
          g.beginPath();
          g.arc(X, Y, me ? 8 : 4.5, 0, 7);
          g.fill();
          text(g, w.title, X + 8, Y + 5, 14, w.title === d.target ? HOT : INK);
        }
        t.needsUpdate = true;
      }
      {
        const { g, t, W } = screens[2];
        g.fillStyle = '#07060d';
        g.fillRect(0, 0, W, screens[2].H);
        text(g, 'ENGINES', 14, 28, 17, VIO);
        const v = Math.min(1, d.burn / 2.8);
        for (let i = 0; i < 20; i++) {
          g.fillStyle = i / 20 < v ? (i > 14 ? HOT : VIO) : 'rgba(185,140,255,.16)';
          g.fillRect(14 + i * 11.6, 40, 8, 26);
        }
        text(g, 'HULL HEAT', 14, 96, 17, VIO);
        for (let i = 0; i < 20; i++) {
          g.fillStyle = i / 20 < d.heat ? '#ff6a3c' : 'rgba(185,140,255,.16)';
          g.fillRect(14 + i * 11.6, 106, 8, 14);
        }
        text(g, d.target ? d.target.toUpperCase() : 'NO TARGET', 14, 152, 20, d.target ? HOT : VIO);
        text(g, d.dist || '', 14, 180, 21);
        t.needsUpdate = true;
      }
    },
  };
}
