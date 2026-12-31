/* What every button and panel does. */
import * as THREE from 'three';
import { keep } from '../engine/settings.js';
import { eye, state, clamp } from '../engine/world.js';
import { COMET, CERES, WORLDS } from '../worlds/worlds.js';
import { Ship } from '../ship/ship.js';
import { Tiles } from '../ground/tiles.js';
import { Jump } from '../jump/jump.js';
import * as Plunge from '../deep/plunge.js';
import * as Skip from '../ship/skip.js';
import * as Nav from '../ui/nav.js';
import { Sound } from '../ui/sound.js';
import * as Belt from '../worlds/belt.js';
import * as Terra from '../worlds/terra.js';
import * as Star from '../sun/star.js';
import { Zoom, MIN as NEAREST } from '../map/zoom.js';
import { Clock } from '../worlds/clock.js';
import { Scope } from '../ui/scope.js';
import * as Galaxy from '../map/galaxy.js';
import { $, renderer, camera, here, fov, world } from './stage.js';
import { setMode, tip, timeText, timeTo, terraShow, look } from './panels.js';
import { fireFromShip } from './input.js';
import { play } from './play.js';
import { syncAuto, hurl, steer, auto, go, zoomBy, dragBy, homewards, pullBack } from './travel.js';

/** what every button and panel does */
export function wireButtons() {
  $('bMode').onclick = () => setMode(state.mode === 'flight' ? 'strike' : 'flight');
  $('bView').onclick = () => {
    Ship.inside = !Ship.inside;
    Ship.lookX = Ship.lookY = 0;
    $('bView').textContent = Ship.inside ? 'Outside' : 'Cockpit';
    if (!Jump.on) Ship.snapCamera();
  };
  $('bFire').onclick = () => {
    fireFromShip();
    Sound.whoosh(0.22, 1.0);
  };
  {
    const b = $('bSound'),
      show = () => {
        b.classList.toggle('mute', Sound.muted);
        b.setAttribute('aria-label', Sound.muted ? 'Sound is off' : 'Sound is on');
        b.setAttribute('aria-pressed', String(!Sound.muted));
      };
    b.onclick = () => {
      Sound.toggle();
      show();
    };
    show();
  }
  $('weap').addEventListener('click', e => {
    const w = e.target.dataset.w;
    if (!w) return;
    play.weapon = w;
    if (w === 'throwstar') {
      const k = new THREE.Scene();
      for (const m of Star.warmPair()) {
        const q = new THREE.Mesh(m.geometry, m.material);
        k.add(q);
      }
      renderer.compileAsync(k, camera).catch(() => {});
      tip('Tap ' + play.aim.the + ' to throw another star at it.');
    }
    if (w === 'slice') tip('Draw a line across ' + play.aim.the + ' to cut it in two. Use two fingers to turn or zoom.');
    for (const b of $('weap').querySelectorAll('[data-w]')) b.classList.toggle('on', b === e.target);
  });
  $('bRebuild').onclick = () => {
    const w = here();
    w.end.rebuild();
    Terra.reset(w);
    if (Ship.at === w) Ship.reground();
  };
  $('bTime').onclick = () => {
    const t = $('time');
    t.hidden = !t.hidden;
    $('dest').hidden = true;
    $('bTime').setAttribute('aria-expanded', String(!t.hidden));
    timeText();
  };
  $('tClose').onclick = () => {
    $('time').hidden = true;
  };
  $('tRate').onclick = e => {
    if (e.target.dataset.r !== undefined) {
      Clock.rate = +e.target.dataset.r;
      timeText();
    }
  };
  $('time').addEventListener('click', e => {
    if (e.target.dataset.t) {
      timeTo(e.target.dataset.t);
      $('time').hidden = true;
    }
  });
  $('bTerra').onclick = () => {
    const t = $('terra');
    t.hidden = !t.hidden;
    $('time').hidden = $('dest').hidden = true;
    if (!t.hidden) terraShow();
  };
  $('terraClose').onclick = () => {
    $('terra').hidden = true;
  };
  $('terra').addEventListener('input', e => {
    if (e.target.dataset.k) play.aim.want[e.target.dataset.k] = e.target.value / 100;
  });
  $('terra').addEventListener('click', e => {
    const m = e.target.dataset.m;
    if (m) {
      Terra.make(play.aim, m);
      terraShow();
    }
  });
  Belt.events.boom = (l, s) => Sound.boom(l, s, 0.45);
  $('bRock').onclick = () => {
    if (Ship.rock) {
      Ship.throttle = 0.3;
      return;
    }
    if (Ship.auto === 'rock') {
      Ship.auto = null;
      return;
    }
    const r = Belt.pick(Ship.pos, Ship.f);
    if (!r) {
      tip('No rock near enough. Fly in among the bigger ones.');
      return;
    }
    Ship.aimRock = r;
    Ship.auto = 'rock';
    syncAuto();
  };
  $('bDive').onclick = () => {
    if (Ship.at.deep === 'hole') {
      if (Plunge.Fall.on) Plunge.leave(Ship);
      else Plunge.begin(Ship);
      syncAuto();
      return;
    }
    if (Ship.auto === 'skip' || (!Ship.auto && Skip.can(Ship))) {
      Skip.reset();
      Ship.auto = Ship.auto === 'skip' ? null : 'skip';
      if (Ship.auto) tip('Coming in fast and shallow. The air will throw you back.');
      syncAuto();
      return;
    }
    if (Ship.under || Ship.auto === 'dive') {
      Ship.auto = Ship.under ? 'launch' : null;
    } else {
      Ship.landed = false;
      Ship.auto = 'dive';
      tip(
        Ship.at.star
          ? 'Down into ' + Ship.at.the + ', all the way to the core. Climb out whenever you like.'
          : 'Down through the clouds. Climb out whenever you like.',
      );
    }
    syncAuto();
  };
  $('bThrow').onclick = () => Nav.panel($('dest').hidden, (k, w) => hurl(w), CERES, true, true);
  $('bSteer').onclick = () => Nav.panel($('dest').hidden, (k, w) => steer(w), COMET, true, true);
  $('bWorld').onclick = () => {
    if (state.mode === 'flight' && (Ship.goal() || Jump.wait)) {
      Jump.wait = null;
      auto(Ship.auto);
    } else
      Nav.panel(
        $('dest').hidden,
        state.mode === 'flight' ? go : (k, w) => look(w),
        state.mode === 'flight' ? Ship.at : play.aim,
        state.mode === 'flight',
      );
  };
  $('bScope').onclick = () => Scope.close();
  $('tags').addEventListener('click', e => {
    const t = e.target.closest('.tag'),
      w = t && WORLDS.find(q => q.title === t.dataset.w);
    if (w && !Jump.on) {
      const near = eye.distanceTo(w.C) / w.R;
      Scope.at(w, clamp(near * 0.16 * Math.tan((fov * Math.PI) / 360), 3, 400));
      tip('Pinch to zoom, drag to look round. Tap Zoom to go back.');
    }
  });
  {
    const b = $('bLens'),
      show = () => {
        b.textContent = state.dirty ? 'Lens: dirty' : 'Lens: clean';
        b.setAttribute('aria-pressed', String(state.dirty));
      };
    b.onclick = () => {
      state.dirty = !state.dirty;
      keep('lens', state.dirty ? 'dirty' : 'clean');
      show();
    };
    show();
  }
  {
    const b = $('bSharp'),
      show = () => {
        b.textContent = state.sharp ? 'Sharper Earth: on' : 'Sharper Earth: off';
        b.setAttribute('aria-pressed', String(state.sharp));
      };
    b.onclick = () => {
      state.sharp = !state.sharp;
      keep('sharp', state.sharp ? 'on' : 'off');
      show();
    };
    show();
  }
  {
    const b = $('bFields'),
      show = () => {
        b.textContent = state.fields ? 'Magnetic fields: on' : 'Magnetic fields: off';
        b.setAttribute('aria-pressed', String(state.fields));
      };
    b.onclick = () => {
      state.fields = !state.fields;
      keep('fields', state.fields ? 'on' : 'off');
      show();
    };
    show();
  }
  {
    const b = $('bBig'),
      show = () => {
        b.textContent = state.big ? 'Larger than life' : 'True size';
        b.setAttribute('aria-pressed', String(state.big));
      };
    b.onclick = () => {
      state.big = !state.big;
      keep('sky', state.big ? 'big' : 'true');
      show();
    };
    show();
  }
  {
    const el = $('mapDrag'),
      P = new globalThis.Map();
    let d0 = 0,
      m = 0;
    el.addEventListener('pointerdown', e => {
      el.setPointerCapture(e.pointerId);
      P.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (P.size === 1) m = 0;
      d0 = 0;
      Galaxy.Map.held = true;
    });
    el.addEventListener('pointermove', e => {
      const p = P.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x,
        dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      m += Math.abs(dx) + Math.abs(dy);
      if (P.size === 2) {
        const [a, b] = [...P.values()],
          d = Math.max(20, Math.hypot(a.x - b.x, a.y - b.y));
        if (d0) zoomBy(Math.pow(d / d0, 2.2));
        d0 = d;
        m = 99;
        return;
      }
      dragBy(dx, dy);
    });
    const up = e => {
      if (!P.delete(e.pointerId)) return;
      d0 = 0;
      if (!P.size) Galaxy.Map.held = false;
      if (m < 9 && !P.size && e.type === 'pointerup' && Galaxy.Map.on) Galaxy.choose(Galaxy.hit(e.clientX, e.clientY));
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', e => zoomBy(Math.exp(-e.deltaY * 0.003)), { passive: true });
    $('mapZoom').addEventListener('input', e => {
      const S = NEAREST + (e.target.value / 1000) * 19.07;
      if (Galaxy.Map.on) {
        Galaxy.Map.home = false;
        const f = Galaxy.Map.focus;
        Galaxy.view(f && f.kind === 'world' ? S : Math.max(4.8, S));
        Galaxy.Map.held = true;
      } else {
        Zoom.hand = true;
        Zoom.start(S);
      }
    });
    $('mapZoom').addEventListener('change', () => {
      Galaxy.Map.held = false;
    });
    $('mapClose').onclick = homewards;
    $('mapSteps').addEventListener('click', e => {
      const s = e.target.dataset.s;
      if (s && !Galaxy.Map.on) {
        Zoom.hand = false;
        Zoom.start(+s);
      } else if (s) {
        Galaxy.Map.home = false;
        Galaxy.choose(null);
        Galaxy.view(+s, +s > 17 ? null : Galaxy.find('Sun'));
      }
    });
    $('mapFind').addEventListener('change', e => {
      const t = Galaxy.find(e.target.value);
      if (t) {
        Galaxy.view(t.kind === 'star' ? 14.2 : t.kind === 'far' ? (t.w.edge ? 10.6 : 15.6) : t.kind === 'hole' ? Galaxy.CLOSE : 9, t);
        Galaxy.choose(t);
        e.target.blur();
      }
    });
    $('destMap').onclick = pullBack;
  }
  $('destClose').onclick = () => Nav.panel(false);
  Nav.init(THREE.Quaternion);
  $('bLaunch').onclick = () => auto('launch');
  $('bReturn').onclick = () => auto('return');
  // live map tiles: only where this page may reach the tile servers
  $('bMenu').onclick = async () => {
    $('menu').hidden = false;
    $('menuMsg').textContent = 'Checking the connection to the map servers…';
    const ok = await Tiles.probe();
    $('menuMsg').textContent = ok
      ? 'Stream real terrain as you fly. Satellite and Roads need no key. For 3D cities, paste your own Google Maps key (Map Tiles API on) or your Cesium ion token. Keys stay in this browser.'
      : 'This page is not allowed to reach outside map servers, so the built-in Earth is used. Open the GitHub Pages copy of Space Engine to stream live maps.';
    for (const id of ['mSat', 'mRoads', 'mGoogle', 'mCesium', 'gkey', 'ckey']) $(id).disabled = !ok;
  };
  const live = async opt => {
    $('menuMsg').textContent = 'Starting…';
    try {
      await Tiles.start({ scene: world, camera, renderer, ...opt });
      $('credit').textContent = Tiles.credit;
      $('menu').hidden = true;
    } catch (err) {
      $('menuMsg').textContent = 'Could not start live maps: ' + err.message;
    }
  };
  $('mSat').onclick = () => live({ layer: 'satellite' });
  $('mRoads').onclick = () => live({ layer: 'roads' });
  // keys belong to the player: typed here, kept only in this browser, never part of the game's files
  const KEYS = { gkey: 'space-engine-google-key', ckey: 'space-engine-cesium-token' };
  for (const id in KEYS) {
    try {
      $(id).value = localStorage.getItem(KEYS[id]) || '';
    } catch (e) {
      /* no storage: type it each visit */
    }
  }
  const key = id => {
    const v = $(id).value.trim();
    try {
      v ? localStorage.setItem(KEYS[id], v) : localStorage.removeItem(KEYS[id]);
    } catch (e) {
      /* not saved */
    }
    return v;
  };
  $('mGoogle').onclick = () => {
    const k = key('gkey');
    if (!k) {
      $('menuMsg').textContent = 'Paste your Google Maps API key first.';
      return;
    }
    live({ googleKey: k });
  };
  $('mCesium').onclick = () => {
    const k = key('ckey');
    if (!k) {
      $('menuMsg').textContent = 'Paste your Cesium ion access token first.';
      return;
    }
    live({ cesiumToken: k });
  };
  $('mForget').onclick = () => {
    for (const id in KEYS) {
      $(id).value = '';
      key(id);
    }
    $('menuMsg').textContent = 'Saved keys removed from this browser.';
  };
  $('mOff').onclick = () => {
    Tiles.stop(world);
    $('credit').textContent = '';
    $('menu').hidden = true;
  };
  $('mClose').onclick = () => ($('menu').hidden = true);
}
