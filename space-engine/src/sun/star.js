/* The sun as a target, and its death. It has no ground, crust or core, so nothing here is like the end of a planet:
     hits      the surface rings like a bell, tears open and shows the blue-white heat below, and loops of fire snap
     the end   it sickens, then swells over half a minute until it has swallowed Mercury and Venus, trembles, falls in
               on itself in stages (infall.js) and goes off.
               What is left is a hollow shell of glowing threads that sweeps out past the planets (nebula.js). There is
               nothing in the middle.
     after     no sun: every world is dark but for its own lights, and freezes over (light.js, terra.js)
   Rebuild puts the sun, Mercury and Venus back. Everything is in the sun's own units (its radius is always R). */
import * as THREE from 'three';
import {
  R,
  V3,
  eye,
  state as game,
  sunDir,
  sunPos,
  SUN_AT,
  SUN_KM,
  clamp,
  sstep,
  rand,
  LATE,
  GLOW,
  LOG_PARS_V,
  LOG_V,
  LOG_PARS_F,
  LOG_F,
} from '../engine/world.js';
import { SUN, WORLDS, EARTH, up, hereabouts, sunView } from '../worlds/worlds.js';
import { Light } from '../engine/light.js';
import * as Sun from './sun.js';
import { Remnant } from '../deep/nebula.js';
import { setCold } from '../worlds/terra.js';
import * as Duo from './pair.js';
import * as Splash from './splash.js';
import { makeFeed, kit as feedKit } from './feed.js';
import * as Infall from './infall.js';
import * as Crush from './crush.js';
import * as Lobes from './lobes.js';
import * as Front from './front.js';

export { Front };
const S = SUN.state,
  group = SUN.end.group;
group.scale.setScalar(SUN.s);

const orbit = { yaw: 0, pitch: 0.15, dist: R * 3.4 },
  items = [],
  _a = new V3(),
  _cq = new THREE.Quaternion(),
  _b = new V3(),
  _c = new V3(),
  _m = new THREE.Matrix4(),
  camQ = new THREE.Quaternion(),
  Y = new V3(0, 1, 0);

const BIG = 161,
  AIL = 4.5,
  SWELL = 34,
  SHAKE = 3,
  FALL = 8.5; // how many times its size it reaches (112 million km), and how long each part of the end takes

Splash.init(group);
const top = d => R * (1 + Sun.heightAt(d)); // the surface as it is now, in a direction
let stir = 3;
let t = 0,
  gone = 0,
  eaten = [];
export const events = { burst() {}, fall() {}, eat() {} };

/* ----- glows: one shader for falling things, the last flash and the black hole */
const face = new THREE.PlaneGeometry(2, 2),
  dot = (kind, r, g, b) => {
    const m = new THREE.Mesh(
      face,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        ...(kind === 2
          ? {
              blending: THREE.CustomBlending,
              blendEquation: THREE.AddEquation,
              blendSrc: THREE.OneFactor,
              blendDst: THREE.OneMinusSrcAlphaFactor,
              blendSrcAlpha: THREE.ZeroFactor,
              blendDstAlpha: THREE.OneFactor,
            }
          : GLOW),
        uniforms: { ...LATE.U, uCol: { value: new V3(r, g, b) }, uK: { value: 1 }, uT: { value: 0 } },
        vertexShader:
          LOG_PARS_V +
          `varying vec2 q; void main(){ q=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); ` +
          LOG_V +
          `}`,
        fragmentShader:
          LOG_PARS_F +
          `uniform highp sampler2D tSceneD; uniform vec3 uSceneP, uCol; uniform float uK, uT; varying vec2 q; void main(){ ` +
          LOG_F +
          ` if(uSceneP.z<0.5 || gl_FragDepth*0.997>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard; float r=length(q); if(r>1.0) discard; float e=1.0-smoothstep(0.7,1.0,r);\n` +
          (kind === 0
            ? `gl_FragColor=vec4(uCol*(exp(-r*r*60.0)*3.0+0.35*exp(-r*6.0))*e*uK,1.0);`
            : kind === 1
              ? `
vec2 a=abs(q);
float s=exp(-a.y*60.0)*exp(-a.x*2.6)+0.5*exp(-a.x*60.0)*exp(-a.y*3.4);
gl_FragColor=vec4(uCol*(exp(-r*r*240.0)*5.0+0.30*exp(-r*5.0)+s*0.8)*e*uK,1.0);`
              : `
float an=atan(q.y,q.x), y=q.y*3.4+q.x*0.25, rd=length(vec2(q.x,y)), hole=smoothstep(0.235,0.215,r), ring=exp(-pow((r-0.245)/0.016,2.0))*2.4, disk=smoothstep(0.30,0.40,rd)*smoothstep(1.0,0.55,rd)*(0.55+0.45*sin(rd*38.0-uT*7.0+an*2.0))*(1.0+0.7*q.x)*(q.y>0.0 && r<0.23 ? 0.0 : 1.0), arc=exp(-pow((r-0.31)/0.045,2.0))*0.8;
vec3 c=vec3(1.0,0.62,0.28)*(ring+disk*1.5+arc);
gl_FragColor=vec4(c*uK*e,hole*uK);`) +
          ` }`,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 8 + kind;
    m.layers.set(LATE.LAYER);
    group.add(m);
    return m;
  };

const beam = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 1),
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
    ...GLOW,
    uniforms: { uCol: { value: new V3() }, uT: { value: 0 } },
    vertexShader: `varying vec2 q; void main(){ q=vec2(position.x,uv.y); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
uniform vec3 uCol;
uniform float uT;
varying vec2 q;
void main(){
  float x=abs(q.x), k=0.9+0.1*sin(uT*40.0+q.y*30.0);
  gl_FragColor=vec4((uCol*pow(1.0-x,2.0)*0.9+vec3(1.0)*smoothstep(0.24,0.05,x)*1.6)*k,1.0);
}`,
  }),
);

beam.visible = false;
beam.frustumCulled = false;
beam.layers.set(LATE.LAYER);
group.add(beam);

const rel = (o, p) => {
  o.position.subVectors(p, SUN.eye);
  o.quaternion.copy(camQ);
};

const hurt = d => {
  if (S.phase !== 'alive') return;
  S.integ = Math.max(0, S.integ - d);
  if (S.integ <= 0.0005) {
    S.integ = 0;
    S.phase = 'cracking';
    t = 0;
    eaten = [];
  }
};

function strike(dir, size, power, dmg) {
  const wild = 1 - S.integ;
  Sun.wound(dir, size, power);
  Splash.burst(dir, Math.round((5 + 16 * power) * (1 + 1.4 * wild)), Math.min(1.5, power + 0.7 * wild), size / 700);
  Sun.erupt(dir, 0.6 + power);
  if (wild > 0.3) stir = Math.min(stir, rand(0.6, 1.6)); // a blow sets off more of its own
  game.shake = Math.max(game.shake, 0.25 + power * 0.5);
  SUN.Waves.pulse(dir.clone().multiplyScalar(R), 0.35 + 0.5 * power);
  hurt(dmg);
  events.fall(power);
}

/** something thrown in: it falls, burning brighter, and is gone; the surface answers */
function drop(dir, o) {
  const m = dot(0, ...(o.col || [2.4, 1.6, 0.9])),
    side = _a.randomDirection().cross(dir).normalize().clone(),
    from = dir
      .clone()
      .multiplyScalar(R * 2.3)
      .addScaledVector(side, R * 0.9),
    p = new V3();
  let q = -(o.delay || 0);
  m.visible = false;
  items.push({
    update(dt) {
      q += dt / (o.secs || 2.2);
      if (q < 0) return;
      m.visible = true;
      const k = Math.min(1, q);
      p.copy(from).lerp(_b.copy(dir).multiplyScalar(top(dir) * 1.004), k * k);
      rel(m, p);
      m.scale.setScalar(R * (0.05 + 0.05 * k) * (o.size || 1));
      if (q >= 1) {
        group.remove(m);
        m.material.dispose();
        if (S.phase === 'alive') strike(dir, o.r, o.power, o.dmg);
        return false;
      }
    },
  });
}

const near = (dir, a) => _a.randomDirection().multiplyScalar(a).add(dir).normalize().clone(),
  BEAMS = {
    laser: [[3, 0.5, 0.2], 1, 0.02],
    powerful: [[3, 0.9, 0.2], 1.4, 0.034],
    mega: [[0.6, 1.4, 3.4], 2.1, 0.058],
    cryo: [[0.5, 1.8, 3.2], 1.2, 0.03],
    arc: [[1.7, 0.8, 3.2], 1.1, 0.038],
  };

let burnT = 0;

const feed = makeFeed({
  SUN,
  group,
  orbit,
  camQ: () => camQ,
  items,
  size: () => R * SUN.G,
  fall: p => events.fall(p),
  grow: k => {
    eats = Math.min(0.45, eats + k);
    if (events.fed) events.fed(eats);
  },
});

let pecks = 0;

const Weapons = {
  asteroid(d) {
    drop(d, { r: 34, power: 0.35, dmg: 0.03 });
  },
  comet(d) {
    drop(d, { r: 40, power: 0.45, dmg: 0.04, col: [1.0, 2.0, 2.6] });
  },
  moon(d) {
    drop(d, { r: 70, power: 0.8, dmg: 0.08, size: 1.7, secs: 2.8 });
  },
  storm(d) {
    for (let i = 0; i < 12; i++) drop(near(d, 0.35), { r: 24, power: 0.25, dmg: 0.009, delay: i * 0.12, size: 0.8 });
  },
  warhead(d) {
    drop(d, { r: 46, power: 0.5, dmg: 0.045, col: [3, 2.4, 1.6], secs: 1.6 });
  },
  antimatter(d) {
    drop(d, { r: 100, power: 1, dmg: 0.14, col: [2.6, 1.8, 3.4], secs: 1.8, size: 1.3 });
  },
  star(d) {
    drop(d, { r: 125, power: 1, dmg: 0.17, col: [3.4, 2.6, 1.4], secs: 3, size: 3 });
  },
  /** the planet cracker has no crust to crack here: its beam goes straight down to the fire in the middle */
  cracker(d) {
    let q = 0,
      fired = false;
    items.push({
      update(dt) {
        q += dt;
        const from = SUN.eye.clone().addScaledVector(_a.set(0, -1, 0).applyQuaternion(camQ), orbit.dist * 0.22);
        lay(from, d.clone().multiplyScalar(top(d)), 260 * Math.min(1, q * 3) * Math.min(1, (3.4 - q) * 2), [0.6, 3.2, 0.9]);
        if (q > 0.5 && !fired) {
          fired = true;
          strike(d, 130, 1, 0.12);
        }
        if (q > 0.5) hurt(0.055 * dt);
        if (q > 3.4 || S.phase !== 'alive') {
          beam.visible = false;
          return false;
        }
      },
    });
  },
  /** it sits on the surface and drinks. Nothing is left where it sat */
  blackhole(d) {
    const m = dot(2, 1, 1, 1);
    let q = 0,
      next = 0;
    items.push({
      update(dt) {
        q += dt;
        const k = Math.min(1, q / 1.4) * Math.min(1, (9 - q) / 0.8);
        rel(m, _b.copy(d).multiplyScalar(R * 1.1));
        m.scale.setScalar(R * 0.42 * Math.max(0.01, k));
        m.material.uniforms.uT.value = q;
        m.material.uniforms.uK.value = k;
        game.shake = Math.max(game.shake, 0.1);
        hurt(0.028 * dt);
        next -= dt;
        if (next < 0) {
          next = 0.9;
          Sun.wound(d, 30 + q * 5, 0.6, true);
          Sun.ripple(d, 0.5);
        }
        if (q > 9 || S.phase !== 'alive') {
          group.remove(m);
          m.material.dispose();
          if (S.phase === 'alive') strike(d, 110, 0.9, 0.02);
          return false;
        }
      },
    });
  },
  throwmoon(d) {
    feed(d, 'throwmoon');
  },
  throwmars(d) {
    feed(d, 'throwmars');
  },
  throwvenus(d) {
    feed(d, 'throwvenus');
  },
  throwearth(d) {
    feed(d, 'throwearth');
  },
  throwjupiter(d) {
    feed(d, 'throwjupiter');
  },
  /** another star, thrown at it: they circle, melt together and tear apart (pair.js) */
  throwstar() {
    if (S.phase !== 'alive' || Duo.Pair.on) return;
    Duo.start(group, SUN.eye, Sun.isHot());
    S.phase = 'cracking';
    t = 0;
    eaten = [];
    beam.visible = false;
  },
  laser(d, dt = 0, camera, kind = 'laser') {
    if (!d || S.phase !== 'alive') {
      if (!items.length || !dt) beam.visible = false;
      return;
    }
    const b = BEAMS[kind] || BEAMS.laser;
    lay(
      SUN.eye.clone().addScaledVector(_a.set(0, -1, 0).applyQuaternion(camQ), orbit.dist * 0.25),
      d.clone().multiplyScalar(top(d)),
      55 * b[1] * (orbit.dist / R / 3.4),
      b[0],
    );
    hurt(b[2] * dt);
    burnT -= dt;
    if (burnT < 0) {
      burnT = 0.22;
      Sun.wound(d, 17 * b[1], 0.35, true);
    }
    game.shake = Math.max(game.shake, 0.05);
  },
};

function lay(a, b, w, col) {
  const d = _b.copy(b).sub(a),
    len = d.length(),
    mid = _c.copy(a).addScaledVector(d, 0.5);
  d.divideScalar(len);
  const out = mid.clone().sub(SUN.eye).normalize(),
    x = d.clone().cross(out).normalize(),
    z = x.clone().cross(d).normalize();
  beam.position.copy(mid).sub(SUN.eye);
  beam.quaternion.setFromRotationMatrix(_m.makeBasis(x, d, z));
  beam.scale.set(w, len, 1);
  beam.material.uniforms.uCol.value.set(...col);
  beam.material.uniforms.uT.value = game.t % 100;
  beam.visible = true;
}

/** which weapons do something to a star */
export const works = k => !!Weapons[k] || k in BEAMS;

const pick = (o, dir) => {
  if (S.phase !== 'alive') return null;
  const r = R * SUN.G,
    b = o.dot(dir),
    h = b * b - o.lengthSq() + r * r;
  if (h < 0 || b > 0) return null;
  return o
    .clone()
    .addScaledVector(dir, -b - Math.sqrt(h))
    .normalize();
};

/** what is on its way in is taken back */
const drop_ = () => {
  for (let i = items.length - 1; i >= 0; i--)
    if (items[i].stop) {
      items[i].stop();
      items.splice(i, 1);
    }
};

let nova = null,
  fed = 0,
  eats = 0,
  fedHome = 0;

const g0 = () => (SUN.G0 || 1) * (1 + fed), // fed: how much it has grown on what it was given (feed.js)
  most = () =>
    // how big it is to begin with (other stars differ: exo.js), and how big it swells
    Math.max(Math.min(BIG * Math.max(g0(), 0.3), BIG * 1.2), g0() * 1.4);

function cameraUpdate(camera) {
  orbit.pitch = clamp(orbit.pitch, -1.45, 1.45);
  orbit.dist = clamp(
    orbit.dist,
    R * 1.3 * Math.max(1, SUN.G),
    R * (S.phase === 'alive' ? 118 : 12) * Math.max(1, SUN.G, S.phase !== 'alive' ? 60 * Math.max(1, g0()) : 1),
  );
  const c = Math.cos(orbit.pitch);
  _a.set(Math.cos(orbit.yaw) * c, Math.sin(orbit.yaw) * c, Math.sin(orbit.pitch)).multiplyScalar(orbit.dist);
  SUN.setEye(_a);
  camera.quaternion.setFromRotationMatrix(_m.lookAt(_a, _b.set(0, 0, 0), _b.clone().set(0, 0, 1)));
}

/** worlds it has grown over are gone */
function swallow(r) {
  for (const w of WORLDS) {
    if (w.star || !hereabouts(w) || w.state.phase !== 'alive' || w === EARTH) continue;
    if (w.C.distanceTo(SUN_AT) < r) {
      w.state.phase = 'gone';
      w.state.integ = 0;
      w.state.atmoK = 0;
      eaten.push(w);
      events.eat(w);
    }
  }
}

let goldHome = 0;

/** you jump away: what two stars left behind stays behind. home: it is our own sun you leave */
SUN.leave = home => {
  fell = null;
  Infall.clear();
  Sun.keep(0);
  drop_();
  if (home) fedHome = eats;
  fed = eats = 0;
  Front.update(0, -1);
  Splash.clear();
  Sun.heal();
  if (Duo.Pair.on) {
    S.phase = 'gone';
    S.integ = 0;
    gone = 60;
    SUN.G = 0.03;
    Remnant.gold = 1;
    Remnant.axis.copy(Duo.Pair.axis);
    Remnant.from = SUN_KM;
  }
  if (home) goldHome = S.phase === 'gone' ? Remnant.gold : 0;
  Duo.clear();
  Remnant.k = 0;
  Remnant.gold = 0;
  if (nova) nova.visible = false;
};

/** back at the sun */
SUN.back = () => {
  fed = eats = fedHome;
  Duo.clear();
  Remnant.k = 0;
  Remnant.gold = goldHome;
  Remnant.from = SUN_KM;
  if (nova) nova.visible = false;
};

const nearer = () => {
  const d = eye.distanceTo(SUN_AT),
    a = eye.distanceTo(sunPos) / d;
  return S.phase === 'gone' ? [Math.min(1, 1.6e8 / d), Math.min(1, 1.6e8 / d)] : [a, sunView.scale / SUN.G];
};

let torn = false,
  bang = 0; // torn: this death has its sectors (lobes.js). bang: until the next heave

/** where the star is on the screen, for the pull on the picture (crush.js) */
const aimPull = camera => {
  _a.copy(sunPos).sub(eye);
  _a.applyQuaternion(_cq.copy(camera.quaternion).invert());
  if (_a.z >= 0) return false;
  const th = Math.tan((camera.fov * Math.PI) / 360),
    x = 0.5 - (0.5 * _a.x) / (_a.z * th * camera.aspect),
    y = 0.5 - (0.5 * _a.y) / (_a.z * th),
    rim = Math.min(x * camera.aspect, (1 - x) * camera.aspect, y, 1 - y);
  if (rim <= 0.04) return false;
  Crush.aim(x, y, Math.min(rim * 0.98, 0.46));
  return true;
};

let scorched = false,
  fell = null; // fell: what the collapse needs to remember

/** ship: kept ahead of the fire */
export function update(dt, camera, ship, here = SUN) {
  camQ.copy(camera.quaternion);
  Crush.ease(dt);
  SUN.Waves.update(dt);
  for (let i = items.length - 1; i >= 0; i--) if (items[i].update(dt) === false) items.splice(i, 1);
  /* the more it is hurt, the wilder it gets: it swells up in places and bursts by itself, more and more often */
  const wild =
    S.phase === 'alive'
      ? 1 - S.integ
      : S.phase === 'cracking' && !Duo.Pair.on
        ? Infall.OLD
          ? 1
          : 1 - 0.95 * sstep(SWELL - 1.5, SWELL + SHAKE, t) /* v82: as it falls in it no longer throws fat drops of itself outwards */
        : 0;
  if (wild > 0.1) {
    stir -= dt;
    if (stir < 0) {
      stir = rand(0.7, 1.3) * (0.75 + 9 * (1 - wild) ** 2);
      const from =
          Math.random() < 0.7
            ? _a.copy(SUN.eye).normalize().multiplyScalar(0.8).add(_b.randomDirection()).normalize()
            : _a.randomDirection(),
        big = rand(26, 46) + 44 * wild;
      Sun.blister(from, big, d => {
        if (S.phase === 'gone') return; // nothing left to burst
        Splash.burst(d, Math.round(6 + 14 * wild), 0.35 + 0.8 * wild, big / 800);
        Sun.erupt(d, 0.5 + wild);
        game.shake = Math.max(game.shake, 0.08 + 0.2 * wild);
        if (wild > 0.5) SUN.Waves.pulse(d.clone().multiplyScalar(R), 0.18 * wild);
        events.fall(0.15 + 0.35 * wild);
      });
    }
  }
  if (S.phase === 'alive') {
    fed += (eats - fed) * (1 - Math.exp(-dt * 0.55));
    SUN.G = g0();
  }
  Front.update(dt, S.phase === 'gone' ? gone : -1, here);
  Splash.update(dt, SUN.eye, R * SUN.G, S.phase !== 'gone' && !Duo.Pair.on);
  Sun.tune(1 - S.integ);
  const L = Light.col;
  if (S.phase === 'cracking' && Duo.Pair.on) {
    t += dt;
    const done = Duo.step(dt),
      hot = sstep(0.7, 1, t / Duo.LENGTH),
      base = g0();
    L.set(1 + 0.25 * hot, 1 + 0.22 * hot, 1 + 0.35 * hot);
    SUN.G = base;
    {
      const far = R * base * clamp(2.95 / (0.554 * Math.min(1.6, innerWidth / innerHeight)), 6, 12.5);
      if (orbit.dist < far) orbit.dist += (far - orbit.dist) * (1 - Math.exp(-dt * 0.9));
    }
    {
      const lim = SUN_KM * base * (1.3 + 3.6 * sstep(0, 5, t));
      _a.subVectors(ship.pos, SUN_AT);
      const l = _a.length();
      if (l < lim && ship.at !== EARTH) {
        _b.copy(_a).multiplyScalar(lim / l - 1);
        ship.pos.add(_b);
        ship.camPos.add(_b);
        ship.landed = false;
      }
    }
    if (done) {
      S.integ = 0;
      Duo.burst();
      S.phase = 'gone';
      gone = 0;
      Remnant.gold = 1;
      Remnant.axis.copy(Duo.Pair.axis);
      Remnant.from = SUN_KM * base;
      SUN.G = 0.03;
      nova = nova || dot(1, 1, 1, 1);
      game.shake = 1.8;
      events.burst();
    }
  } else if (S.phase === 'cracking') {
    t += dt;
    beam.visible = false;
    const was = SUN.G;
    const big = most(),
      at0 = g0();
    if (!torn) {
      torn = true;
      bang = AIL * 0.6;
      Crush.scatter();
      if (!Lobes.ROUND) Lobes.scatter();
    }
    if (!Lobes.ROUND && t < SWELL + SHAKE) {
      // it does not grow evenly: each heave throws some of it out and drags some of it in, and the rest follows
      const x = clamp((t - AIL) / (SWELL - AIL), 0, 1),
        end = t > SWELL;
      bang -= dt;
      if (bang < 0) {
        bang = end ? rand(0.45, 0.7) : rand(1.5, 2.5);
        const k = end ? 0.9 : 0.75 + 0.7 * x;
        Lobes.heave(k, _b.copy(SUN.eye).normalize());
        if (aimPull(camera)) Crush.tug(0.1 + 0.16 * x);
        game.shake = Math.max(game.shake, 0.15 + 0.3 * k);
        events.fall(0.2 + 0.3 * x);
      }
      Lobes.swell(dt);
    }
    if (t < SWELL) {
      /* first it only sickens: it reddens, shivers and breathes. Then it swells, slowly at first, in long heaves, each
         a little further than the last */
      const x = clamp((t - AIL) / (SWELL - AIL), 0, 1),
        k = 1 - Math.pow(1 - Math.pow(x, 1.75), 1.35),
        breath = Math.sin(t * 1.35) * 0.55 + Math.sin(t * 0.83 + 1) * 0.45;
      SUN.G =
        at0 *
        Math.exp(Math.log(big / at0) * k) *
        (1 + (0.01 * sstep(0, AIL, t) + 0.03 * Math.sin(Math.PI * Math.min(1, x * 1.1))) * breath * (Lobes.ROUND ? 1 : 0.3));
      const red = sstep(0, SWELL * 0.6, t);
      L.set(1 + 0.55 * red, 1 - 0.3 * red, 1 - 0.66 * red);
      Sun.look(red, 0);
      game.shake = Math.max(game.shake, 0.03 + 0.18 * x);
    } else if (t < SWELL + SHAKE) {
      const q = (t - SWELL) / SHAKE;
      SUN.G = big * (1 + 0.016 * Math.sin(q * 9) + 0.022 * q * Math.sin(q * q * 34));
      game.shake = Math.max(game.shake, 0.18 + 0.4 * q);
      if (!scorched) {
        scorched = true;
        for (const w of up())
          if (w.state.phase === 'alive' && !w.gas && !w.small && w.C.distanceTo(SUN_AT) < 3e8)
            w.Fire.bleed(w.sun.clone(), 0.95, 0.42, game.t, { fuel: 5, sea: false, tau: 13 });
      }
    } // the near side of whatever is left catches fire
    else {
      /* the fire in the middle goes out and nothing holds it up any more. It hangs for a moment, sinks, falls; the
         middle stops dead and it bounces; then the last of it goes, down to a point */
      const q = Math.min(1, (t - SWELL - SHAKE) / FALL);
      if (!fell || fell.back) fell = { dist: orbit.dist, rain: 0, wave: 0, boom: false, near: Sun.near };
      const F = q =>
          q < 0.1
            ? 1 - 0.015 * (q / 0.1) ** 2
            : q < 0.6
              ? 0.985 - 0.665 * Math.pow((q - 0.1) / 0.5, 2.1)
              : q < 0.76
                ? 0.32 + 0.075 * Math.sin(Math.PI * Math.pow((q - 0.6) / 0.16, 0.8))
                : q < 0.955
                  ? Crush.OFF
                    ? 0.32 * Math.pow(1 - Math.pow((q - 0.76) / 0.195, 1.7), 0.9)
                    : 0.32 *
                      (1 - (Lobes.ROUND ? 0.45 : 0.2) * Math.pow((q - 0.76) / 0.195, 1.7)) *
                      (1 -
                        (Lobes.ROUND ? 0.8 : 0.99) *
                          sstep(
                            Lobes.ROUND ? 0.92 : 0.895,
                            Lobes.ROUND ? 0.955 : 0.94,
                            q,
                          )) /* v83: it no longer shrinks to nothing itself: the picture is drawn in round it (below) */
                  : 0,
        f = F(q);
      if (!Lobes.ROUND) Lobes.fall(F, q);
      SUN.G = Math.max(0.03, big * f + 0.03) * (1 + 0.012 * Math.sin(t * 31) * sstep(0.1, 0.5, q));
      const hot = sstep(0.42, 0.9, q),
        dim = 1 - sstep(0.8, 0.96, q);
      L.set((1.55 - 0.75 * hot) * dim + 0.03, (0.7 + 0.22 * hot) * dim + 0.03, (0.34 + 1.0 * hot) * dim + 0.05);
      Sun.look(1 - sstep(0.25, 0.66, q), hot);
      Sun.keep(fell.near);
      orbit.dist = fell.dist * (1 - 0.5 * sstep(0.08, 0.66, q));
      game.shake = Math.max(game.shake, 0.15 + 0.55 * sstep(0.1, 0.6, q));
      fell.rain += dt * (0.1 + 0.75 * sstep(0.05, 0.75, q));
      if (q < 0.9 && (fell.wave -= dt) < 0) {
        fell.wave = 0.55;
        Sun.ripple(_a.randomDirection(), 0.7);
      }
      if (!fell.boom && q > 0.6) {
        fell.boom = true;
        game.shake = 1.3;
        SUN.Waves.pulse(_a.set(0, 0, 0), 0.9);
        events.fall(1);
      }
      const o = clamp((q - 0.6) / 0.36, 0, 1);
      Infall.draw(
        group,
        {
          r: SUN.G / big,
          fall: fell.rain,
          k: 1.5 * sstep(0.03, 0.22, q) * (1 - (Crush.OFF ? sstep(0.88, 0.97, q) : sstep(0.84, 0.965, q))),
          hot: sstep(0.35, 0.8, q),
          shells: [
            [1 - 0.2 * q, 0.95 * sstep(0.1, 0.24, q) * (1 - sstep(0.55, 0.95, q)), 0.1 + 0.75 * q, [1.05, 0.36, 0.08]],
            [0.36 + 1.5 * Math.pow(o, 0.75), 1.5 * sstep(0, 0.08, o) * (1 - sstep(0.35, 1, o)), 0.05 + 0.55 * o, [0.5, 0.72, 1.25]],
          ],
          wide: (1 + 0.5 * Crush.hard()) * (Crush.OFF ? 1 : 1 - 0.72 * sstep(0.945, 1, q)),
          // as it falls to nothing its light gathers into a point
          core: sstep(0.8, 0.955, q) * (1 - (Crush.OFF ? 0.75 : 0.35) * sstep(0.975, 1, q)),
          ring: !Crush.OFF
            ? 0
            : /* not with the pull on: it smears into a flat disc */ sstep(0.76, 0.8, q) *
              (1 - sstep(0.8, 0.985, q)) /* and a ring closes on it */,
        },
        SUN.eye,
        R * big,
        ...nearer(),
        game.t,
      );
      if (!Crush.OFF && aimPull(camera)) {
        if (q > 0.68)
          Crush.pull(clamp((q - 0.68) / 0.275, 0, 1)); /* the last fall: the picture round the star is sucked in, band by band */
        else if (q > 0.12 && (bang -= dt) < 0) {
          bang = rand(0.35, 0.6);
          Crush.tug(0.22 + 0.25 * q);
        } /* and before it, a few bands at a time, as the sectors cave in */
      }
      if (q >= 1) {
        S.phase = 'gone';
        gone = 0;
        torn = false;
        Lobes.clear();
        Remnant.gold = 0;
        SUN.G = 0.03;
        Infall.clear();
        Sun.keep(0);
        fell = { back: fell.dist };
        nova = nova || dot(1, 1, 1, 1);
        game.shake = 1.8;
        events.burst();
      }
    }
    if (SUN.G > was) swallow(SUN_KM * SUN.G);
    // you are carried back as it grows, but not quite as fast, so it fills more and more of the view
    if (!fell && SUN.G > at0 * 1.02) orbit.dist *= Math.pow(SUN.G / was, 0.93);
    const lim = SUN_KM * SUN.G * 1.35;
    _a.subVectors(ship.pos, SUN_AT);
    const l = _a.length();
    if (l < lim && ship.at !== EARTH) {
      _b.copy(_a).multiplyScalar(lim / l - 1);
      ship.pos.add(_b);
      ship.camPos.add(_b);
      ship.landed = false;
    }
  } // it carries you out in front of it
  if (S.phase === 'gone') {
    gone += dt;
    SUN.dead = gone;
    const g = gone;
    if (fell && fell.back && g < 7) orbit.dist += (Math.max(fell.back, orbit.dist) - orbit.dist) * (1 - Math.exp(-dt * 0.9));
    Remnant.r = 2.5e6 + 2.3e8 * (1 - Math.exp(-g / 17)) * Math.min(1, 0.4 + g / 5) + 2.5e5 * g;
    Remnant.heat = Math.exp(-g / 3.2);
    Remnant.k = Math.min(1, g / 0.7) * (0.17 + 1.05 * Math.exp(-g / 5.5)) * (0.6 + 0.4 * Math.exp(-Math.max(0, g - 40) / 80));
    const f = Math.min(1, g / 0.9) * Math.exp(-Math.max(0, g - 0.9) / 5),
      w = Math.exp(-g / 40);
    L.set((0.12 + 0.72 * f) * w, (0.13 + 0.8 * f) * w, (0.17 + 1.05 * f) * w);
    // a hard blue light for a few seconds (no brighter than day: the picture must never go white), then for good
    // nothing
    if (g > 110) L.set(0.008, 0.009, 0.012);
    if (Remnant.gold) {
      Remnant.r = Remnant.from * (0.9 + 1.5 * Math.min(g, 40)) + 1.5e8 * (1 - Math.exp(-(g ** 1.35) / 34)) + 2e5 * g;
      Remnant.heat = Math.exp(-g / 2.4);
      Remnant.k = Math.min(1, g / 0.5) * (0.42 + 0.75 * Math.exp(-g / 9)) * (0.6 + 0.4 * Math.exp(-Math.max(0, g - 40) / 80));
      if (g < 110) L.set((0.12 + 0.95 * f) * w, (0.13 + 0.74 * f) * w, (0.17 + 0.42 * f) * w);
      if (g < 15) {
        const far = ((R * Remnant.r) / SUN_KM) * 2.7;
        if (orbit.dist < far) orbit.dist += (Math.min(far, R * Math.max(480, 62 * g0())) - orbit.dist) * (1 - Math.exp(-dt * 0.8));
      }
    }
    setCold(sstep(10, 60, g));
    if (nova) {
      const k = Math.min(1, g / 0.5) * Math.exp(-g / 2.6);
      nova.visible = k > 0.01;
      if (nova.visible) {
        rel(nova, _c.set(0, 0, 0));
        nova.scale.setScalar(nova.position.length() * 0.34 * (0.6 + 0.4 * k));
        nova.material.uniforms.uCol.value.set(...(Remnant.gold ? [1.6, 1.3, 0.85] : [1.2, 1.35, 1.7]));
        nova.material.uniforms.uK.value = k * 0.75;
      }
    }
  } else if (S.phase === 'alive' && Remnant.k > 0) {
    Remnant.k = Math.max(0, Remnant.k - dt * 0.7);
    if (!Remnant.k) Remnant.gold = 0;
  }
  Duo.draw(SUN.eye, camQ, R * g0(), S.phase === 'gone' ? gone : -1, S.phase === 'gone' ? Remnant.r / SUN_KM / g0() : 0, ...nearer());
  void eye;
  void sunDir;
  void rand;
  void Y;
}

function rebuild() {
  fed = eats = 0;
  drop_();
  Duo.clear();
  Splash.clear();
  stir = 3;
  S.phase = 'alive';
  torn = false;
  Lobes.clear();
  S.integ = 1;
  SUN.G = SUN.G0 || 1;
  Light.col.set(1, 1, 1);
  setCold(0);
  Sun.look(0, 0);
  Sun.heal();
  scorched = false;
  fell = null;
  Infall.clear();
  Sun.keep(0);
  if (nova) nova.visible = false;
  orbit.dist = R * 3.4;
  for (const w of eaten) {
    w.state.phase = 'alive';
    w.state.integ = 1;
    w.state.atmoK = 1;
    if (w.awake) w.end.rebuild();
  }
  eaten = [];
}

Object.assign(SUN.end, {
  orbit,
  Weapons,
  cameraUpdate,
  pick,
  rebuild,
  startOrbitFrom(p) {
    const d = p.clone().normalize();
    orbit.yaw = Math.atan2(d.y, d.x) + 0.35;
    orbit.pitch = clamp(Math.asin(d.z) * 0.6 + 0.1, -1, 1);
    orbit.dist = R * (S.phase === 'gone' ? 470 : 3.4 * Math.max(1, SUN.G));
  },
  cometHit: dir => {
    if (S.phase === 'alive') strike(dir, 60, 0.8, 0.06);
  },
  /** a bolt from the ship's blasters: a small wound now and then, or there would be nothing else left of the skin */
  blast: {
    // far: how far the shot came, true km. The pit is about a tenth of that across, or close by it would swallow the ship
    ground(dir, km, far) {
      if (S.phase !== 'alive') return null;
      if (++pecks % 5 === 0) Sun.wound(dir, clamp(far * 5e-5, 0.35, 12), 0.04);
      if (far > 6e4 && pecks % 3 === 0) Splash.burst(dir, 1, 0.25, 0.012);
      hurt(0.0003);
      return 'sun';
    },
    piece() {},
  },
  beamPiece() {},
  shootPiece() {},
  update() {},
});

/** everything a star needs once it is hit or blows up, to be built ahead of time (main.js: warmUp) */
export const kit = () => {
  const D = [dot(0, 1, 1, 1), dot(1, 1, 1, 1), dot(2, 1, 1, 1)];
  for (const m of D) group.remove(m);
  return [...D, ...Infall.kit(group), beam, Splash.debug.mesh, ...feedKit(), Front.group.children[0]];
};

export const pair = Duo.Pair,
  warmPair = () => Duo.warm(group);

export const debug = {
  splash: Splash.debug,
  end() {
    S.integ = 0.0001;
    hurt(1);
  },
  get t() {
    return S.phase === 'gone' ? gone : t;
  },
};
