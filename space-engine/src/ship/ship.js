// The Obsidian Dagger (model from rig-motion-lab) and how it flies.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { R, V3, eye, sunDir, state, clamp, lerp, sstep, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';
import { closeHull } from './backs.js';
import { SHIP_FULL, SHIP_FIRST, ENGINES_OLD, ENGINES_LIT, BRAKE_OFF } from '../engine/settings.js';
import { EARTH, worldAt } from '../worlds/worlds.js';
import { Light, sunShare } from '../engine/light.js';
import { Shafts } from './shafts.js';
import { Pilot } from './pilot.js';
import { makeThrust } from './thrust.js';
import * as Mach from './mach.js';
import * as Shed from './shed.js';
import * as Feel from './feel.js';
import { Wade } from './wade.js';
import { makeEntry, heatHull } from './entry.js';
import { Jump } from '../jump/jump.js';
import { makeCockpit } from './cockpit.js';
import * as Ice from '../worlds/ringrocks.js';
import * as Belt from '../worlds/belt.js';
import * as Trails from '../air/trails.js';
import { Lamp } from '../air/skyfall.js';
import * as Glare from '../destroy/glare.js';
import * as Depths from './depths.js';
import * as SunDive from '../sun/sundive.js';
import * as Plunge from '../deep/plunge.js';
import * as Skip from './skip.js';
import { hull as shadeHull } from '../ground/landshade.js';
import * as Edge from '../deep/edge.js';
import * as Deep from '../deep/deepsky.js';

export const scene = new THREE.Scene(); // drawn after the atmosphere, so the ship is never hazed over
const sunLight = new THREE.DirectionalLight(0xfff2e0, 3.2),
  fill = new THREE.HemisphereLight(0x6f8fc0, 0x20242c, 0.9),
  blaze = new THREE.DirectionalLight(0xffffff, 0); // blaze: the light of whatever burns near it
const _bc = new V3(),
  _bd = new V3();
scene.add(sunLight, sunLight.target, fill, blaze, blaze.target, Feel.bounce, Feel.bounce.target, Feel.hull, Feel.loose);
const _bx = new THREE.Vector4(),
  _bm = new THREE.Matrix4(),
  size = new THREE.Box3(); // of the model, as the model measures
let body = null;
const holder = new THREE.Group(),
  tilt = new THREE.Group();
holder.add(tilt);
scene.add(holder);
const M = 0.001; // model metres -> km

const ring = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    uniforms: { uK: { value: 1 } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader:
      LOG_PARS_V +
      `varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); ` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      `varying vec2 vP; uniform float uK; void main(){ ` +
      LOG_F +
      `
 float r=length(vP), a=atan(vP.y,vP.x), w=0.06+0.12*uK, n=0.75+0.25*sin(a*9.0+uK*4.0)*sin(a*23.0-uK*7.0), k=exp(-pow((r-0.82)/w,2.0))*(r<0.82 ? 1.0 : exp(-(r-0.82)*18.0))*n*(1.0-uK)*(1.0-uK)*smoothstep(0.0,0.08,uK)*0.6;
 if(k<0.003) discard;
 gl_FragColor=vec4(vec3(0.88,0.93,1.0)*k,k);
 }`,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  }),
);

ring.frustumCulled = false;
ring.visible = false;
ring.renderOrder = 9;
let ringT = 9;
let ext, pit;
const _q3 = new THREE.Quaternion(),
  _eu = new THREE.Euler();
let jets, entry, skin; // engines (thrust.js), re-entry fire and the glow of the hull (entry.js)

/** a model kept gzipped (tools/dagger.mjs): a fifth of the download. Nothing where the browser cannot open it: then
    the plain one */
async function squeezed(url) {
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    const raw = new Uint8Array(await r.arrayBuffer()),
      // some servers open it on the way
      zip = raw[0] === 0x1f && raw[1] === 0x8b,
      b = zip ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : raw.buffer;
    return await new GLTFLoader().parseAsync(b, '');
  } catch (e) {
    return null;
  }
}

export const Ship = {
  ...Shafts,
  ...Pilot,
  pos: new V3(),
  q: new THREE.Quaternion(),
  f: new V3(),
  u: new V3(),
  r: new V3(),
  speed: 0,
  throttle: 0,
  boost: false,
  alt: 0,
  heat: 0,
  landed: true,
  stick: { x: 0, y: 0 },
  auto: null, // 'launch' | 'return' | null
  at: EARTH,
  camPos: new V3(),
  camQ: new THREE.Quaternion(),
  push: 0,
  trail: null,
  fell: 0,
  boom: 0,
  inside: false,
  lookX: 0,
  lookY: 0,
  lookT: 9, // inside: the pilot's seat. lookX, lookY: looking around, radians; lookT: seconds since the last drag
  burn: 0.35,
  swell: 1,
  vac: 0, // how little air there is round the engines
  soot: 0,
  toss: null, // thrown about by a blast (blast)
  drift: 0, // the throttle it is left with after a jump, so it never hangs quite still
  came: {},
  hard: false,
  scuff: 0, // how scratched the glass is, 0 to 1: each knock adds to it, and it clears in half a minute (main.js)
  glow: 0,
  belly: 0,
  bank: 0,
  pitchVis: 0,
  /* v78, the feel of flying by hand. wy, wp: the turn the ship is making now, which builds up to what the stick asks
     and dies away after it is let go. bankV: how fast the bank is changing (it leans into a turn with a little
     overshoot). vd: the way the ship is truly travelling, which trails the nose: it carves in air and slides wide in
     space. slip: the angle between the two. kick: the shove of boost coming on. gx, ga: sideways and forward push,
     felt by the camera */
  wy: 0,
  wp: 0,
  bankV: 0,
  vd: null,
  slip: 0,
  kick: 0,
  cave: false,
  had: new V3(),
  gx: 0,
  ga: 0,
  v0: 0,
  fovK: 0,
  wasHard: false,
  ready: false,

  async init(onProgress) {
    const file = SHIP_FULL ? 'assets/dagger.glb' : SHIP_FIRST ? 'assets/dagger2k.glb' : 'assets/dagger3.glb',
      g = (file.includes('dagger3') && (await squeezed('assets/dagger3.bin'))) || (await new GLTFLoader().loadAsync(file));
    onProgress();
    const model = g.scene;
    model.scale.setScalar(M);
    model.rotation.y = NOSE_TURN;
    model.traverse(o => {
      if (o.isMesh) {
        o.frustumCulled = false;
        if (o.material) {
          o.material.envMapIntensity = 0.6;
          if (SHIP_FIRST && !SHIP_FULL) {
            o.material.side = THREE.FrontSide;
            o.geometry = closeHull(o.geometry);
          }
        }
      }
    });
    tilt.add(model);
    this.model = model;
    shadeHull(model, () => holder.visible, sunLight);
    body = model;
    model.updateWorldMatrix(true, true);
    const back = model.matrixWorld.clone().invert(),
      one = new THREE.Box3();
    model.traverse(o => {
      if (!o.isMesh) return;
      o.geometry.computeBoundingBox();
      size.union(one.copy(o.geometry.boundingBox).applyMatrix4(back.clone().multiply(o.matrixWorld)));
    });
    jets = makeThrust(ENGINES_LIT ? 0.35 : 0);
    {
      const g = new THREE.Group();
      g.scale.copy(model.scale);
      g.rotation.copy(model.rotation);
      entry = makeEntry('ship');
      skin = heatHull(model);
      g.add(jets, entry.mesh);
      ext = new THREE.Group();
      Mach.mask(model);
      ext.add(model, g, ring, Mach.group);
      tilt.add(ext);
      pit = makeCockpit();
      holder.add(pit.root, Shed.group);
    } // beside the model, not in it: the fleet's copies get their own
    this.reset();
    this.ready = true;
  },
  reset() {
    this.at = EARTH;
    const up = EARTH.home;
    this.pos.copy(up).multiplyScalar(R + EARTH.groundAt(up) + gear(this.at));
    // face roughly toward the sun so it is in view at the start
    const fwd = new V3().copy(sunDir).addScaledVector(up, -sunDir.dot(up)).normalize().applyAxisAngle(up, -0.5);
    this.q.setFromRotationMatrix(new THREE.Matrix4().lookAt(new V3(), fwd, up));
    this.speed = 0;
    this.throttle = 0;
    this.landed = true;
    this.auto = null;
    this.burn = 0;
    this.heat = 0;
    this.glow = 0;
    this.axes();
    this.snapCamera();
  },
  /** its world has moved by d and turned by th, a quaternion (clock.js): go with it. from: where the world's middle
      was */
  carried(w, from, d, th) {
    for (const p of this.lane ? [this.pos, this.camPos, this.lane.P] : [this.pos, this.camPos])
      p.sub(from).applyQuaternion(th).add(from).add(d);
    this.q.premultiply(th).normalize();
    this.camQ.premultiply(th);
    this.axes();
  },
  axes() {
    this.f.set(0, 0, -1).applyQuaternion(this.q);
    this.u.set(0, 1, 0).applyQuaternion(this.q);
    this.r.set(1, 0, 0).applyQuaternion(this.q);
  },
  under: false,
  sub: false /* under the sea (wade.js) */,
  press: 0 /* under: below the cloud tops of a giant (depths.js). press: how long the nose has been held down on them */,
  /** can the ship go down into this world? */
  soft(w) {
    return (
      w.gas && !w.far && (!w.star || w.state.phase === 'alive') && w.state.phase !== 'gone' && !(w.cut && w.cut.on) && (w.peeled || 0) < 3
    );
  },
  /** top speed grows with altitude, so the same throttle works on the deck and between worlds (km/s) */
  vmax(alt) {
    return clamp(0.16 + 0.085 * alt + 0.00004 * alt * alt, 0.16, 30000 + 60000 * sstep(4e5, 6e6, alt));
  },

  update(dt) {
    const w = (this.at = Jump.on && Jump.moved ? Jump.to : worldAt(this.pos)),
      altitude = p => w.altitude(p),
      gone = w.state.phase === 'gone',
      up = upAt(w, this.pos, _up);
    if (this.sub && (Jump.on || !w.Surf || gone)) Wade.leave(this, w, false);
    this.alt = altitude(this.pos);
    const sh = (this.sh = this.findShaft(w));
    if ((gone || (sh && sh.inside)) && this.landed) this.landed = false; // the ground went from under it
    if (Jump.on) {
      // the jump drive has the ship
      this.landed = false;
      this.auto = null;
      this.throttle = Jump.phase === 'out' ? this.drift : 0;
      this.heat *= Math.exp(-dt * 3);
      this.push = 1 + 3 * Jump.push;
      const out = Jump.phase === 'out';
      if (Jump.phase === 'charge') {
        this.turnTo(Jump.aim || Jump.to.C, dt);
        this.speed += (Math.min(Math.max(this.alt, 40) * 0.6, 4000) * Jump.push - this.speed) * Math.min(1, dt * 3);
        this.pos.addScaledVector(this.f, this.speed * dt);
      } else if (Jump.near !== null && !out) this.comingIn(Jump.near);
      else if (out) {
        this.speed = Math.max(this.vmax(Math.max(0, this.alt)) * this.drift, this.speed * Math.exp(-dt / 1.1));
        this.pos.addScaledVector(this.f, this.speed * dt);
      }
      this.bank += (0.1 * Math.sin(state.t * 1.3) * Jump.push - this.bank) * Math.min(1, dt * 2);
      this.pitchVis += (0.03 * Math.sin(state.t * 1.9) * Jump.push - this.pitchVis) * Math.min(1, dt * 2);
      this.alt = altitude(this.pos);
      this.followCamera(dt, up);
      return;
    }
    if (Plunge.step(this, dt, false)) {
      this.alt = altitude(this.pos);
      this.followCamera(dt, up);
      return;
    } // the black hole has the ship (plunge.js)
    this.belt = w.belt && Belt.on() && !gone;
    if (this.rock) {
      if (this.auto) {
        this.throttle = 0.4;
        this.auto = this.auto === 'rock' ? null : this.auto;
      }
      if (Belt.stand(this, dt, this.throttle)) {
        this.push = 0;
        this.heat = 0;
        this.alt = altitude(this.pos);
        this.followCamera(dt, _up.copy(this.u));
        return;
      }
    }
    if (this.auto === 'rock') {
      this.throttle = 0;
      if (!this.belt || !this.aimRock) this.auto = null;
      else {
        Belt.settle(this, dt, this.aimRock);
        this.alt = altitude(this.pos);
        this.followCamera(dt, up);
        return;
      }
    }
    this.push = 0;
    let yaw = -this.stick.x,
      pitch = this.stick.y,
      thr = this.throttle,
      boost = this.boost;
    if (this.auto === 'land') {
      // straight down onto the pad, levelling out
      const lv = _a.copy(this.f).addScaledVector(up, -this.f.dot(up)).normalize();
      this.q
        .premultiply(
          _q.setFromUnitVectors(
            this.f,
            _b
              .copy(this.f)
              .lerp(lv, Math.min(1, dt * 2))
              .normalize(),
          ),
        )
        .normalize();
      this.axes();
      {
        const l = _a.copy(up).addScaledVector(this.f, -up.dot(this.f)).normalize(),
          roll = Math.atan2(_b.crossVectors(this.u, l).dot(this.f), this.u.dot(l));
        this.q.premultiply(_q.setFromAxisAngle(this.f, roll * Math.min(1, 2.5 * dt))).normalize();
        this.axes();
      }
      this.speed *= Math.exp(-dt * 3);
      this.pos
        .addScaledVector(this.f, this.speed * dt)
        .addScaledVector(
          up,
          -Math.min(
            this.alt - gear(this.at),
            Math.max(0.004, this.at.star ? Math.min((this.alt - gear(this.at)) * 0.45 + 2, 1.2e5) : this.alt * 0.9) * dt,
          ),
        );
      this.alt = altitude(this.pos);
      this.throttle = 0;
      this.heat *= 0.9;
      this.push = this.alt > gear(this.at) + 0.002 ? 0.75 : 0; // braking on its engines
      if (this.alt <= gear(this.at) + 0.0005) {
        this.landed = true;
        this.auto = null;
        this.speed = 0;
      }
      this.followCamera(dt, up);
      return;
    }
    {
      // v87: into a star there is no button and no wait: point down into it under power and you are in, already on
      // the way down, so that it never slows to a hover first
      const s = this.soft(w),
        lip = w.star ? 900 : 0;
      if (!s || this.alt > gear(w) + 3 + lip) this.under = false;
      else if (!this.under) {
        this.press =
          this.auto !== 'dive' && !(this.auto === null && this.alt < gear(w) + 0.4 + lip && this.f.dot(up) < -0.16 && thr > 0.2)
            ? 0
            : this.press + dt;
        if (this.press > (this.auto === 'dive' || w.star ? 0 : 0.5) && this.alt < gear(w) + 2 + lip) {
          this.under = true;
          this.landed = false;
          this.press = 0;
        }
      }
    }
    {
      const s = Skip.steer(this, dt, up, pitch, !!(sh && sh.inside));
      if (s) {
        yaw = 0;
        pitch = 0;
        thr = s.thr;
        boost = s.boost;
      }
    } // off the top of the air (skip.js)
    if (this.auto && this.auto !== 'skip') ({ yaw, pitch, thr, boost } = this.autopilot(up, dt));
    if (this.landed) {
      if (thr > 0.05) this.landed = false;
      else {
        this.speed = 0;
        if (!gone && Math.abs(this.alt - gear(this.at)) > 0.0005) {
          this.pos.addScaledVector(up, gear(this.at) - this.alt);
          this.alt = gear(this.at);
        } // the ground can move under a parked ship
        this.axes();
        this.followCamera(dt, up);
        return;
      }
    }
    this.push = thr * (boost ? 3 : 1);
    this.hard = !!boost && thr > 0.05;
    // steer
    const rate = lerp(0.9, 0.5, sstep(50, 2000, this.alt)),
      hand = (!this.auto || this.auto === 'skip') && !state.flightOld;
    if (hand) {
      this.wy += (yaw - this.wy) * (1 - Math.exp(-dt * (Math.abs(yaw) > Math.abs(this.wy) ? 6.5 : 4.0)));
      this.wp += (pitch - this.wp) * (1 - Math.exp(-dt * (Math.abs(pitch) > Math.abs(this.wp) ? 7.5 : 4.6)));
    } else {
      this.wy = yaw;
      this.wp = pitch;
    }
    {
      const lean = hand ? 1 + 0.3 * Math.min(1, Math.abs(this.bank)) : 1; // leant over, it turns tighter
      this.q.multiply(_q.setFromAxisAngle(_Y, this.wy * rate * lean * dt)).multiply(_q.setFromAxisAngle(_X, this.wp * rate * 0.85 * dt));
    }
    this.axes();
    if (sh && !this.auto && Math.abs(yaw) < 0.06 && Math.abs(pitch) < 0.06) {
      const to = this.shaftWay(sh, _a);
      if (to) {
        const a = Math.acos(clamp(this.f.dot(to), -1, 1));
        if (a > 1e-4 && a < (sh.inside ? 1.5 : 0.6)) {
          _q.setFromUnitVectors(this.f, to);
          _q2.identity().slerp(_q, Math.min(1, (dt * (sh.inside ? 1.6 : 0.8)) / a));
          this.q.premultiply(_q2).normalize();
          this.axes();
        }
      }
    }
    if ((this.alt < (w.belt ? 260 : Math.max(3000, w.R * 0.4)) || this.auto === 'return' || this.auto === 'place') && !(sh && sh.inside)) {
      // keep the planet "down"
      const level = _a.copy(up).addScaledVector(this.f, -up.dot(this.f));
      if (level.lengthSq() > 0.01) {
        level.normalize();
        const roll = Math.atan2(_b.crossVectors(this.u, level).dot(this.f), this.u.dot(level));
        this.q.premultiply(_q.setFromAxisAngle(this.f, roll * Math.min(1, 2.5 * dt)));
      }
    }
    if (!this.auto && !Skip.Skip.phase && !this.ice && !(this.belt && Belt.thick(this.pos) > 0.05) && !(sh && sh.inside) && !this.under)
      Feel.pull(dt, this, 1 - Math.min(1, Math.hypot(yaw, pitch) * 1.6), thr);
    else Feel.Feel.sling += (1 - Feel.Feel.sling) * Math.min(1, dt * 0.5);
    this.q.normalize();
    this.axes();
    const airK = w.air ? clamp(Math.exp(-Math.max(0, this.alt) / (w.air.km * 0.6)), 0, 1) : 0,
      sf = clamp(this.speed / Math.max(this.vmax(Math.max(0, this.alt)), 0.01), 0, 1),
      slides = hand && !this.ice && !this.under && !(sh && sh.inside) && !(this.belt && Belt.thick(this.pos) > 0.05);
    if (state.flightOld) {
      this.bank += (yaw * 0.6 - this.bank) * Math.min(1, dt * 3);
      this.pitchVis += (pitch * 0.12 - this.pitchVis) * Math.min(1, dt * 3);
    } else {
      const tb = this.wy * (0.55 + 0.85 * sf),
        h = Math.min(dt, 0.04);
      if (dt > 0.08) this.bank = tb;
      else
        for (let t = dt; t > 1e-6; t -= h) {
          const s = Math.min(h, t);
          this.bankV += ((tb - this.bank) * 40 - this.bankV * 8.2) * s;
          this.bank += this.bankV * s;
        } /* a spring: it rolls in, goes a touch too far and settles */
      this.pitchVis += (this.wp * 0.2 + Math.abs(this.bank) * 0.07 - this.pitchVis) * (1 - Math.exp(-dt * 5));
    }
    /* where it is truly going trails where it points: quickly in air, slowly in empty space */
    if (!this.vd) this.vd = this.f.clone();
    if (slides) {
      this.vd.lerp(this.f, 1 - Math.exp(-dt * lerp(1.9, 7.0, airK))).normalize();
      this.slip = Math.asin(clamp(this.vd.dot(this.r), -1, 1));
    } else {
      this.vd.copy(this.f);
      this.slip = 0;
    }
    // speed
    let top = this.vmax(Math.max(0, this.alt)),
      most = 1e9;
    const ice = !this.auto && w.rings ? Ice.by(this.pos) : null;
    this.ice = ice !== null && Math.abs(ice) < 6 && w.state.phase !== 'gone';
    if (ice !== null) {
      top = Math.min(top, 0.5 + Math.abs(ice) * 0.35 + ice * ice * 0.002);
      if (this.speed > top * 3) this.speed += (top * 3 - this.speed) * Math.min(1, dt * 4);
    } // near the rings, height over the ice sets the pace
    if (this.belt && !this.auto && this.alt > 60) {
      const k = Belt.thick(this.pos),
        near = Belt.room(this.pos),
        pace = (1.2 + Math.min(14, near * 0.22)) * (boost ? 2.2 : 1);
      top = top + (Math.min(top, pace) - top) * Math.min(1, k * 3);
      if (this.speed > top * 3) this.speed += (top * 3 - this.speed) * Math.min(1, dt * 4);
    } // among the rocks: the closer they are the slower
    if (this.sub) {
      top = Wade.top(this);
      if (this.speed > top * 3) this.speed += (top * 3 - this.speed) * Math.min(1, dt * 3.5);
    }
    if (this.under) {
      const deep = Depths.depthOf(w, this.pos);
      top =
        0.35 +
        (w.star ? 0.17 : 0.3) * Depths.room(w, deep) +
        (w.star ? 420 * (1 - sstep(1500, 9000, deep)) : 0); /* through the skin of a star without slowing */
      SunDive.hold(this, dt, up); /* a star is so deep that at the pace of a giant its layers would be gone in a few seconds */
    }
    if (w.deep === 'hole')
      top = Math.max(
        top,
        this.pos.distanceTo(w.C) * 0.045,
      ); /* the black hole is true to size, 24 million km across: to get round it in a minute the ship goes far faster than light here, slower the closer in */
    {
      const g = w.deep && !Jump.on ? Deep.gasAt(w, this.pos) : 0;
      this.gas = (this.gas || 0) + (g - (this.gas || 0)) * Math.min(1, dt * 2);
      if (this.gas > 0.01) {
        top *= 1 - 0.78 * Math.min(1, this.gas);
        if (this.speed > top * 1.5) this.speed += (top * 1.5 - this.speed) * Math.min(1, dt * 2.5);
      }
    } // gas you can feel (deepsky.js): thick gas drags the ship back
    if (sh && Math.abs(this.f.dot(sh.ax)) > 0.5) {
      top = Math.max(top, clamp(sh.len / (sh.core ? 12 : 20), 60, 550) * w.s);
      if (sh.core && this.f.dot(sh.ax) > 0) most = (Math.max(0, sh.c.s1 - 170 - sh.k) * 0.8 + 1) * w.s;
    } // through a shaft in about 20 s, 7 with boost; easing off above the core
    const target = Math.min(most, thr * top * (boost ? 3 : 1) * Feel.Feel.sling);
    if (this.speed > most) this.speed = most;
    if (state.flightOld) this.speed += (target - this.speed) * (1 - Math.exp(-dt * (target > this.speed ? 0.9 : 1.6)));
    else {
      this.speed +=
        (target - this.speed) *
        (1 -
          Math.exp(
            -dt * (target > this.speed ? (boost ? 1.5 : 1.0) : lerp(1.0, 1.7, airK)),
          )); /* boost bites harder; with no air to slow it, it coasts longer */
      if (slides)
        this.speed *= 1 - Math.min(0.6, Math.abs(this.slip) * airK * 1.1) * Math.min(dt, 0.1); /* skidding through air costs speed */
      if (this.hard && !this.wasHard) this.kick = 1;
      this.wasHard = this.hard;
      this.kick *= Math.exp(-dt * 1.4);
      {
        const a = dt > 0 ? (this.speed - this.v0) / dt / Math.max(top, 0.05) : 0;
        this.v0 = this.speed;
        this.ga += (clamp(a * 1.6, -1, 1.2) - this.ga) * (1 - Math.exp(-dt * 3));
        this.gx += (this.wy * (0.35 + 0.65 * sf) - this.gx) * (1 - Math.exp(-dt * 2.6));
        this.fovK = 7 * this.kick + 3.5 * Math.max(0, this.ga);
      }
    }
    /* v123: coming down by hand, the ship never falls faster than its height allows: about 19 s from 100 km to the
       ground on full boost, whatever speed it brings. Level flight is as fast as ever. (Before, its speed trailed
       behind its height, and from space on boost it was in the sea before it had slowed) */
    this.brake = 0;
    if (!BRAKE_OFF && !this.auto && !w.star && !w.deep && !this.under && !this.sub && !this.ice && !(sh && sh.inside)) {
      const h = Math.max(0, this.alt),
        sink = -(slides ? this.vd : this.f).dot(up) * this.speed,
        may = 0.5 + 0.2 * h + 0.00012 * h * h;
      if (sink > may) {
        const was = this.speed,
          fit = (this.speed * may) / sink;
        this.speed = Math.min(fit * 2.5, fit + (this.speed - fit) * Math.exp(-dt * 6));
        this.brake = clamp((was - this.speed) / Math.max(dt, 1e-4) / Math.max(was, 0.1), 0, 1);
        state.shake = Math.max(state.shake, 0.22 * this.brake * airK); // the air pushing back
      }
    }
    this.pos.addScaledVector(slides ? this.vd : this.f, this.speed * dt);
    if (this.ice) {
      const hit = Ice.bump(this.pos, 0.022);
      if (hit) {
        if (state.t - (this.hitT || -9) > 0.7) {
          this.struck = hit;
          this.speed *= 0.55;
        }
        this.hitT = state.t;
      } /* one knock, then it slides along */
    }
    if (this.belt) {
      const hit = Belt.bump(this.pos, 0.022);
      if (hit) {
        if (state.t - (this.hitT || -9) > 0.7) {
          this.struck = Math.min(0.3, hit);
          this.speed *= 0.45;
        }
        this.hitT = state.t;
      }
    }
    // ground: skim, and settle when slow
    if (sh && sh.inside) this.holdInShaft(sh, w);
    this.alt = altitude(this.pos);
    if (w.Surf) Wade.step(this, w, up, thr, gear(w), dt);
    if (this.under) {
      const lim = Depths.seaOf(w) - 2.5,
        deep = Depths.depthOf(w, this.pos);
      if (deep > lim) {
        this.pos.addScaledVector(up, deep - lim);
        this.alt = altitude(this.pos);
        if (this.f.dot(up) < 0) {
          const lv = _a
            .copy(this.f)
            .addScaledVector(up, -this.f.dot(up) + 0.02)
            .normalize();
          this.q.premultiply(_q2.identity().slerp(_q.setFromUnitVectors(this.f, lv), Math.min(1, dt * 3))).normalize();
          this.axes();
        }
      }
    } // it floats on the metal
    else if (w.ground && (w.ground.room * w.s < 2 * gear(w) || (this.cave && this.alt < -0.05)) && !(sh && sh.inside)) {
      // up against a roof of rock: down from it, or back where it gets too low (deform.js: undercut)
      const low = 2 * gear(w) - w.ground.room * w.s;
      if (w.ground.room < 1e8 && this.alt - low > gear(w)) this.pos.addScaledVector(up, -low);
      else {
        this.pos.copy(this.had);
        this.speed *= Math.exp(-dt * 6);
      }
      this.alt = altitude(this.pos);
    } else if (this.alt < gear(this.at) && !(sh && sh.inside)) {
      this.pos.addScaledVector(up, gear(this.at) - this.alt);
      this.alt = gear(this.at);
      if (this.f.dot(up) < 0) {
        const lv = _a.copy(this.f).addScaledVector(up, -this.f.dot(up)).normalize();
        this.q.premultiply(_q.setFromUnitVectors(this.f, lv));
        this.axes();
      }
      if (thr < 0.05 && this.speed < 0.05) {
        this.landed = true;
        this.speed = 0;
      }
    }
    this.cave = !!(w.ground && w.ground.room < 1e8); // under a roof of rock
    this.had.copy(this.pos);
    // re-entry heating: fast and deep in the air
    const air = w.air ? Math.exp((-Math.max(0, this.alt) * 5) / w.air.km) : 0,
      want =
        clamp((this.speed - 1.6) / 5, 0, 1) *
        clamp(air * 6, 0, 1) *
        (w.air && this.alt < w.air.km && !(sh && sh.inside) && !this.under && !this.sub ? 1 : 0);
    this.heat +=
      // in thick gas the hull glows and a bow wave stands off the nose, as on re-entry
      (Math.max(want, Math.min(0.9, (this.gas || 0) * 1.4) * clamp(0.25 + this.throttle, 0, 1)) - this.heat) * Math.min(1, dt * 1.5);
    if (this.heat > 0.12) {
      if (!this.trail) this.trail = Trails.open({ w: 0.035, grow: 0.018, life: 40, step: 0.12 });
      this.trail.add(this.pos, this.heat);
      state.shake = Math.max(state.shake, 0.3 * this.heat * this.heat);
      this.fell = Math.max(this.fell, this.heat);
    } // buffeting, and a line across the sky
    else {
      if (this.trail) {
        this.trail.end();
        this.trail = null;
      }
      if (this.fell > 0.4 && this.speed < 0.36 && w.air && this.alt < 40) this.boom = 1;
      this.fell = this.boom ? 0 : this.fell;
      if (this.alt > w.R * 0.1) this.fell = 0;
    } // slow again: the shock it was pushing runs on ahead (boom, taken by main.js)
    this.followCamera(dt, up);
  },
  followCamera(dt, up) {
    holder.position.subVectors(this.pos, eye);
    holder.quaternion.copy(this.q);
    // coming down through the fire it holds its nose up and takes the heat on its belly
    this.belly += ((this.f.dot(up) < 0.12 ? 0.27 * Math.min(1, this.heat * 1.6) : 0) - this.belly) * (1 - Math.exp(-dt * 1.2));
    tilt.rotation.set(
      this.pitchVis + this.belly,
      state.flightOld ? 0 : this.wy * 0.07,
      this.bank * 0.7,
      'YXZ',
    ); /* the nose leads into a turn. v79: the bank was the wrong way round (the outer wing dipped); it had been since the start, only too slight to see */
    if (this.toss) {
      const T = this.toss;
      T.t += dt;
      const u = T.t / T.T;
      if (u >= 1) this.toss = null;
      else {
        const e = 1 - (1 - u) ** 2.6,
          l = (1 - u) ** 2;
        tilt.rotation.z += T.turns * 6.2831853 * e;
        tilt.rotation.x += Math.sin(T.t * 4.3 + 0.4) * 0.75 * T.k * l;
        tilt.rotation.y += Math.sin(T.t * 3.1) * 0.55 * T.k * l;
        this.pos.addScaledVector(T.away, T.push * Math.exp(-T.t / 0.9) * dt);
      }
    } // the hull tumbles, the eye only sways with it
    const sp = clamp(this.speed / Math.max(this.vmax(Math.max(this.alt, 0)), 0.01), 0, 3);

    // engines, eased so they spool up and down
    this.burn +=
      // the flame is the throttle: out at zero, full length at full, longest on boost. Lights quickly, dies a little slower
      (fire(this.landed, this.push) - this.burn) * (1 - Math.exp(-dt * 6));
    if (!ENGINES_LIT && this.burn < 0.012 && this.push < OFF) this.burn = 0;
    if (this.alt < 1.2 && holder.visible)
      Lamp.ship(_c.copy(this.pos).addScaledVector(this.f, -0.05).addScaledVector(this.u, 0.004), 0.0011 * this.burn * this.burn);
    else Lamp.ship(this.pos, 0);
    ringT += dt;
    ring.visible = ringT < 1.5;
    if (ring.visible) {
      const q = ringT / 1.5;
      ring.scale.setScalar(0.03 + 0.55 * Math.pow(q, 0.7));
      ring.position.set(0, 0, -0.03 + 0.12 * q);
      ring.material.uniforms.uK.value = q;
    }
    // on boost the flame's particles are twice the size
    this.swell += ((this.hard && !this.landed ? 2 : 1) - this.swell) * (1 - Math.exp(-dt * 5));
    if (jets) {
      Shed.update(dt, this);
      const h = this.at.air ? this.alt : 1e9; // the flame's shape follows the air: narrow low down, a wide bell above it
      this.vac += ((h > 0 ? sstep(6, 62, h) : 0) - this.vac) * (1 - Math.exp(-dt * 3));
      const hand = Jump.on ? 0 : 1;
      jets.power(
        this.burn,
        this.swell,
        ENGINES_OLD ? Shed.Shed.thin : this.vac,
        // the exhaust is turned to swing the tail round, and the outer engine pushes harder
        { x: 0.15 * this.wy * hand, y: 0.13 * this.wp * hand, tilt: -this.wy * hand, dt, sun: sunDir },
      );
      entry.set(this.heat);
      entry.bend(Math.tan(this.belly));
      this.glow += (this.heat - this.glow) * (1 - Math.exp(-dt * (this.heat > this.glow ? 0.9 : 0.16)));
      this.soot *= Math.exp(-dt / 45);
      skin(Math.max(this.glow, 0.62 * Shed.Shed.sun), this.soot, jets.powers, jets.heat ? jets.heat() : 0, Math.min(1.3, this.burn * 0.8));
    } // the skin heats behind the air and stays hot after it
    // looking around: after a while it drifts back to straight ahead
    this.lookT += dt;
    if (this.lookT > 3.5 || Jump.phase === 'charge') {
      const k = Math.exp(-dt * 2.2);
      this.lookX *= k;
      this.lookY *= k;
      if (Math.abs(this.lookX) + Math.abs(this.lookY) < 0.002) this.lookX = this.lookY = 0;
    }
    const w = this.at,
      seat = this.inside;
    pit.root.visible = seat && holder.visible;
    ext.visible = !seat;
    if (seat) {
      // the pilot's head, just behind the glass
      this.camPos.copy(this.pos).addScaledVector(this.f, 0.024).addScaledVector(this.u, 0.006);
      _q.copy(this.q).multiply(tilt.quaternion);
      this.camQ.copy(_q).multiply(_q2.setFromEuler(_eu.set(-0.05 + this.lookY, this.lookX, 0, 'YXZ')));
      pit.root.position.copy(this.camPos).sub(this.pos).applyQuaternion(_q3.copy(this.q).invert());
      pit.root.quaternion.copy(tilt.quaternion);
      const lvl = _a.copy(this.at.C).sub(this.pos).normalize().negate(),
        roll = Math.atan2(-this.r.dot(lvl), this.u.dot(lvl)) - -this.bank * 0.7,
        pit_ = Math.asin(clamp(this.f.dot(lvl), -1, 1)) + this.pitchVis;
      this.face = { roll, pitch: -pit_ * 2.9 };
    } else {
      // chase camera
      const leap =
        Jump.phase === 'charge'
          ? 0.1 * Math.pow(Jump.push, 5) + 1.7 * Math.pow(sstep(2.35, 2.95, Jump.t), 2)
          : Jump.phase === 'tunnel'
            ? 1.8 * Math.exp(-Jump.t * 2.6)
            : Jump.phase === 'out'
              ? -0.05 * Math.sin(Math.min(1, Jump.t / 1.9) * Math.PI)
              : 0; // the ship leaps ahead as it goes in, and falls back towards you as it comes out
      const back = 0.19 + (Jump.on ? 0.02 : sp * 0.03) + leap + this.glow * 0.05,
        want = _a
          .copy(this.pos)
          .addScaledVector(this.f, -back)
          .addScaledVector(this.u, 0.05 + this.glow * 0.035); // a little further out in the fire, to see it
      if (!state.flightOld && !Jump.on && !this.landed) {
        /* the eye feels the push: it hangs back as the ship surges and closes up as it brakes, swings to the outside
           of a turn, sits behind where the ship is going more than where it points (so a slide shows), and leans a
           little with the bank */
        want
          .addScaledVector(this.f, -(0.03 * this.ga + 0.035 * this.kick))
          .addScaledVector(this.r, (innerWidth < innerHeight ? 0.55 : 1) * (0.022 * this.gx - 0.055 * Math.sin(this.slip)))
          .addScaledVector(this.u, -0.006 * Math.abs(this.gx)); /* less on an upright phone: the picture is narrow */
      }
      const k = 1 - Math.exp(-dt * 9);
      this.camPos.lerp(want, this.landed || dt === 0 ? 1 : 1); // rigid follow keeps the ship steady at any speed
      if (this.lookX || this.lookY) {
        _e.copy(want)
          .sub(this.pos)
          .applyAxisAngle(this.u, this.lookX)
          .applyAxisAngle(_d.copy(this.r).applyAxisAngle(this.u, this.lookX), this.lookY);
        want.copy(this.pos).add(_e);
        this.camPos.copy(want);
        this.camQ.setFromRotationMatrix(_m.lookAt(want, _b.copy(this.pos), this.u));
      } else
        this.camQ.slerp(
          _q.setFromRotationMatrix(
            _m.lookAt(
              want,
              _b.copy(this.pos).addScaledVector(this.f, 0.6),
              state.flightOld || Jump.on ? this.u : _e.copy(this.u).applyAxisAngle(this.f, -this.bank * 0.22),
            ),
          ),
          k,
        );
      if (this.cave && w.state.phase !== 'gone')
        // the camera stays in the hollow with it
        for (let k = 0; k < 6 && (w.altitude(this.camPos) < 0.006 || w.ground.room * w.s < 0.006); k++) this.camPos.lerp(this.pos, 0.3);
      const ca = w.state.phase === 'gone' || this.under ? 1 : w.altitude(this.camPos);
      if (w.Surf && !this.under) Wade.eye(this, w, dt);
      if (ca < 0.004 && !(w.Surf && Wade.on) && !(this.sh && this.sh.inside)) this.camPos.addScaledVector(up, 0.004 - ca);
    }
    // sunlight on the hull: off in the planet's shadow
    const rel = _c.copy(this.pos).sub(w.C),
      b = rel.dot(sunDir),
      c = rel.lengthSq() - w.R * w.R,
      inShadow = b < 0 && b * b - c > 0 && w.state.phase !== 'gone' && !w.star && !w.far;
    {
      const c = w.far ? w.lamp || FAR_LIGHT : Light.col,
        k = Math.max(c.x, c.y, c.z, 1e-4);
      sunLight.color.setRGB(c.x / k, (c.y / k) * 0.9, (c.z / k) * 0.78);
      sunLight.intensity +=
        ((inShadow ? 0.05 : 3.2 * Math.min(k, 2.4) * (0.02 + 0.98 * sunShare(w, w.toLocal(this.pos, _e), w.sun))) - sunLight.intensity) *
        0.1;
    }
    sunLight.position.copy(holder.position).addScaledVector(sunDir, 10);
    sunLight.target.position.copy(holder.position);
    {
      Glare.on(this.pos, _bc, _bd);
      const L = Lamp.U.uLpC.value[1],
        P = Lamp.U.uLpP.value[1];
      if (L.z > 0) {
        _d.set(P.x, P.y, P.z).add(eye).sub(this.pos);
        const E = 1 / (_d.lengthSq() + P.w);
        if (L.x * E > _bc.x) {
          _bc.copy(L).multiplyScalar(E);
          _bd.copy(_d).normalize();
        }
      }
      const m = Math.max(_bc.x, _bc.y, _bc.z);
      blaze.intensity = Math.min(1.5, m) * 3.2;
      if (m > 0) blaze.color.setRGB(_bc.x / m, _bc.y / m, _bc.z / m);
      blaze.position.copy(holder.position).addScaledVector(_bd, 10);
      blaze.target.position.copy(holder.position);
    }
    fill.intensity = this.alt < 60 ? 0.9 : 0.35;
    fill.color.setHex(0x6f8fc0);
    fill.groundColor.setHex(0x20242c);
    if (w.name === 'pulsar') {
      fill.intensity = 0.3 + 0.35 * w.beat;
      fill.color.setRGB(0.4, 0.45, 1);
      fill.groundColor.setRGB(0.18, 0.12, 0.35);
    } else if (w.far) {
      fill.intensity = 1.5;
      fill.color.setRGB(0.95, 0.42, 0.4);
      fill.groundColor.setRGB(0.2, 0.42, 0.5);
    }
    if (w.star && w.state.phase === 'alive') {
      const k = 1 - sstep(2e5, 4e6, this.alt);
      fill.intensity = 0.35 + 2.4 * k;
      fill.color.setRGB(0.44 + 0.5 * k, 0.56 - 0.2 * k, 0.75 - 0.65 * k);
      fill.groundColor.setRGB(0.13 + 0.85 * k, 0.14 + 0.2 * k, 0.17 - 0.1 * k);
    }
    if (Jump.on) {
      const g = Jump.glow;
      fill.intensity = 0.35 + 2.6 * g.k;
      fill.color.setRGB(0.3 + g.r, 0.3 + g.g, 0.3 + g.b);
      fill.groundColor.setRGB(g.r * 0.8, g.g * 0.8, g.b * 0.8);
      sunLight.intensity *= 1 - 0.9 * Math.min(1, g.k);
    } // in the tunnel its light is all there is
    if (w.edge) Edge.light(sunLight, fill);
    Depths.light(sunLight, fill);
    if (this.sub) Wade.light(this, sunLight, fill, up);
    if (Depths.now.k > 0) fill.position.copy(up);
    else if (w.edge) fill.position.copy(w.home);
    if (Jump.on) {
      Feel.bounce.intensity = 0;
      fill.position.set(0, 1, 0);
    } else if (Depths.now.k > 0 || w.edge || this.sub) Feel.bounce.intensity = 0;
    else Feel.planetlight(this, holder.position, fill);
  },
  /** put the model where the ship is, relative to the camera (call after the camera has moved) */
  anchor() {
    holder.position.subVectors(this.pos, eye);
    holder.quaternion.copy(this.q);
    sunLight.position.copy(holder.position).addScaledVector(sunDir, 10);
    sunLight.target.position.copy(holder.position);
  },
  /** the ground may have changed under the ship (damage from destroy mode): sit on it, or stay clear of it */
  reground() {
    const up = upAt(this.at, this.pos, _up),
      a = this.at.altitude(this.pos);
    if (this.landed || a < gear(this.at)) this.pos.addScaledVector(up, gear(this.at) - a);
    this.snapCamera();
  },
  snapCamera() {
    this.axes();
    if (this.vd) this.vd.copy(this.f);
    this.wy = this.wp = this.bankV = this.gx = this.ga = this.kick = 0;
    this.v0 = this.speed;
    if (this.inside && pit) {
      this.followCamera(0, upAt(this.at, this.pos, _up));
      return;
    }
    this.camPos.copy(this.pos).addScaledVector(this.f, -0.19).addScaledVector(this.u, 0.05);
    this.camQ.setFromRotationMatrix(_m.lookAt(this.camPos, _b.copy(this.pos).addScaledVector(this.f, 0.6), this.u));
  },
  /** draw the fire of re-entry once, out of sight, so its shaders are ready before they are needed (main.js, warmUp) */
  async warm(renderer, cam, rt) {
    const seen = holder.visible,
      was = renderer.getRenderTarget();
    holder.visible = true;
    entry.set(1);
    renderer.setRenderTarget(rt);
    const built = Promise.all([
      renderer.compileAsync(scene, cam),
      renderer.compileAsync(Mach.bends, cam),
      renderer.compileAsync(Mach.shade, cam),
    ]);
    entry.set(this.heat);
    holder.visible = seen;
    renderer.setRenderTarget(was);
    try {
      await built;
    } catch (e) {
      /* built when first needed */
    }
    /* Drawn once with every part showing: the engine flames, the heat of re-entry, the sound-barrier cones and the
       ship's shadow on the sun's glow were built here but first drawn when they first appeared (throttle up, Mach 1,
       the sun coming into view), and a first draw is where many phones do the real work: a tick each time, on the way
       up */
    const on = holder.visible;
    holder.visible = true;
    entry.set(1);
    const t = renderer.getRenderTarget(),
      put = [];
    for (const s of [scene, Mach.bends, Mach.shade])
      s.traverse(o => {
        put.push([o, o.visible, o.frustumCulled]);
        o.visible = true;
        o.frustumCulled = false;
      });
    renderer.setRenderTarget(rt);
    try {
      renderer.render(scene, cam);
      renderer.render(Mach.bends, cam);
      renderer.render(Mach.shade, cam);
    } finally {
      for (const [o, v, f] of put) {
        o.visible = v;
        o.frustumCulled = f;
      }
      renderer.setRenderTarget(t);
      entry.set(this.heat);
      holder.visible = on;
    }
  },
  /** what part of the picture it takes up, 0 to 1 from the lower left: {x0, y0, x1, y1}, or null (post.js) */
  box(camera) {
    if (!holder.visible) return null;
    _bm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(body.matrixWorld);
    const b = { x0: 1, y0: 1, x1: 0, y1: 0 };
    for (let i = 0; i < 8; i++) {
      const p = _bx
        .set(i & 1 ? size.max.x : size.min.x, i & 2 ? size.max.y : size.min.y, i & 4 ? size.max.z : size.min.z, 1)
        .applyMatrix4(_bm);
      if (p.w < 1e-6) return { x0: 0, y0: 0, x1: 1, y1: 1 }; // part of it stands behind the eye
      const x = 0.5 + (0.5 * p.x) / p.w,
        y = 0.5 + (0.5 * p.y) / p.w;
      b.x0 = Math.min(b.x0, x);
      b.x1 = Math.max(b.x1, x);
      b.y0 = Math.min(b.y0, y);
      b.y1 = Math.max(b.y1, y);
    }
    b.x0 = Math.max(0, b.x0);
    b.y0 = Math.max(0, b.y0);
    b.x1 = Math.min(1, b.x1);
    b.y1 = Math.min(1, b.y1);
    return b.x1 - b.x0 < 1e-4 || b.y1 - b.y0 < 1e-4 ? null : b;
  },
  bendAt(camera) {
    ext.updateWorldMatrix(true, false);
    Mach.place(ext, camera);
  },
  /** a ring of vapour leaves the ship as it falls back under the speed of sound */
  vapour() {
    ringT = 0;
  },
  /** the cockpit's screens (main.js knows what they should say) */
  dash(dt, d) {
    if (pit.root.visible) pit.update(dt, d, this.face ? this.face.roll : 0, this.face ? this.face.pitch : 0);
  },
  setVisible(v) {
    holder.visible = v;
  },
  /** where am I? a short label for the HUD */
  regime() {
    const a = this.alt,
      sh = this.sh;
    if (sh && sh.inside) return sh.core && sh.c.s1 - sh.k < 200 ? 'At the core' : 'In a shaft';
    const own = Plunge.place() || Skip.place(this);
    if (own) return own;
    if (this.sub) return Wade.place(this);
    if (this.under && this.at.star && !Depths.now.as) return 'Going under';
    if (this.under) return this.auto === 'dive' ? 'Diving: ' + Depths.place().toLowerCase() : Depths.place();
    if (this.at.edge) return Edge.now.side > 0 ? 'Between the stars' : 'In the last of the solar wind';
    if (this.auto === 'dive') return 'Autopilot: diving into ' + this.at.the;
    if (this.ice) return "In Saturn's rings";
    if (this.auto === 'rock') return 'Autopilot: landing on a rock';
    if (this.rock) return 'Riding an asteroid';
    if (this.belt && Belt.thick(this.pos) > 0.3) return 'In the asteroid belt';
    if (this.at.deep && this.at.name !== 'pulsar') return this.gas > 0.25 ? 'In thick gas' : Deep.NOTE[this.at.deep];
    if (this.at.name === 'pulsar')
      return a < 40 ? 'Skimming a dead star' : a < 6000 ? 'Among the field lines' : 'In the wind of the pulsar';
    if (this.at.far) return this.pos.distanceTo(this.at.C) < this.at.R * 0.42 ? 'In the heart of the nebula' : 'Inside the nebula';
    if (this.at.star && this.at.state.phase !== 'alive')
      return this.at.state.phase === 'gone' ? 'Where ' + this.at.the + ' was' : 'Running from ' + this.at.the;
    if (this.at.star) {
      const n = this.at.the,
        k = Math.max(0.05, this.at.G);
      return this.landed
        ? 'Floating over ' + n
        : a < 13000
          ? 'Among the jets of ' + n
          : a < 2e5 * k
            ? 'Low over ' + n
            : a < 3e6 * k
              ? 'In the corona of ' + n
              : 'Deep space';
    }
    if (this.at !== EARTH)
      return this.landed
        ? this.at.gas
          ? 'Floating over ' + this.at.title
          : 'Landed on ' + this.at.the
        : a < 100
          ? this.at.title + (this.at.air && a > 12 ? ', in the haze' : ', low pass')
          : a < this.at.R * 3.6
            ? this.at.title + ' orbit'
            : 'Deep space';
    return this.landed
      ? 'Landed'
      : a < 12
        ? 'Troposphere'
        : a < 50
          ? 'Stratosphere'
          : a < 100
            ? 'Mesosphere'
            : a < 160
              ? 'Kármán line'
              : a < 2000
                ? 'Low orbit'
                : a < 36000
                  ? 'High orbit'
                  : 'Deep space';
  },
};

/** which way is up. On half a world, it goes by that half (slice.js) */
function upAt(w, p, out) {
  return w.cut && w.cut.on ? w.cut.up(p, out) : out.copy(p).sub(w.C).normalize();
}

/** how hard the engines burn for a throttle (0..1, on boost up to 3): nothing at all below OFF */
const OFF = 0.015,
  fire = (landed, push) =>
    landed || push < OFF
      ? ENGINES_LIT
        ? landed
          ? 0.3
          : 0.42
        : 0
      : ENGINES_OLD
        ? 0.42 + 1.25 * Math.min(1, push) + 0.6 * Math.max(0, push - 1)
        : 0.24 + 1.43 * Math.min(1, push) + 0.6 * Math.max(0, push - 1);

const NOSE_TURN = Math.PI; // set after checking which way the model's nose points
const GEAR = 0.006,
  gear = w => w.floor || GEAR; // over a giant there is nothing to stand on: the ship floats this high above its clouds
const FAR_LIGHT = new V3(0.62, 0.74, 1);

const _up = new V3(),
  _a = new V3(),
  _b = new V3(),
  _c = new V3(),
  _d = new V3(),
  _e = new V3(),
  _q = new THREE.Quaternion(),
  _q2 = new THREE.Quaternion(),
  _m = new THREE.Matrix4(),
  _X = new V3(1, 0, 0),
  _Y = new V3(0, 1, 0);
