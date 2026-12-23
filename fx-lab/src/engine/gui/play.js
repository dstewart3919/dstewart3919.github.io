/* Predator Engine · gui · from new_effects67.js (split by system in v99) */
/* the player overlay (v132): a part of the gui system; its own state (_uiT) lives in the system, everything else is reached through the engine (this.G) */
Predator.part('gui', { fields: ["_uiT"], methods: {
    /* ---------- controls on screen ---------- */
    playUI(on) {
      const old = document.getElementById('gePlayUI');
      if (old)
        old.remove();
      if (this._uiT) {
        clearInterval(this._uiT);
        this._uiT = 0;
      }
      const Y = this.R.player.ply, fly = on === 'fly';
      Y.stick = [0, 0];
      Y.jump = Y.fire = Y.fast = Y.slow = false;
      if (!on)
        return;
      const root = document.createElement('div');
      root.id = 'gePlayUI';
      root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:30;font:600 13px system-ui,-apple-system,sans-serif;color:#fff;user-select:none;-webkit-user-select:none';
      const mk = (css, label) => {
        const d = document.createElement('div');
        d.style.cssText = 'position:absolute;pointer-events:auto;touch-action:none;display:flex;align-items:center;justify-content:center;border-radius:999px;background:rgba(18,20,26,.5);border:1px solid rgba(255,255,255,.22);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);' + css;
        if (label)
          d.textContent = label;
        root.appendChild(d);
        return d;
      };
      const pad = mk('left:22px;bottom:118px;width:124px;height:124px;'), nub = document.createElement('div');
      nub.style.cssText = 'width:52px;height:52px;border-radius:50%;background:rgba(255,255,255,.3);border:1px solid rgba(255,255,255,.5);pointer-events:none';
      pad.appendChild(nub);
      let pid = null;
      const move = e => {
        const r = pad.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), l = Math.hypot(dx, dy), k = l > 44 ? 44 / l : 1;
        nub.style.transform = `translate(${dx * k}px,${dy * k}px)`;
        Y.stick = [dx * k / 44, -dy * k / 44];
      }, end = e => {
        if (e.pointerId !== pid)
          return;
        pid = null;
        nub.style.transform = '';
        Y.stick = [0, 0];
      };
      pad.addEventListener('pointerdown', e => {
        pid = e.pointerId;
        try {
          pad.setPointerCapture(pid);
        }
        catch (_) { }
        move(e);
        e.preventDefault();
      });
      pad.addEventListener('pointermove', e => {
        if (e.pointerId === pid)
          move(e);
      });
      pad.addEventListener('pointerup', end);
      pad.addEventListener('pointercancel', end);
      const hold = (el, set) => {
        const dn = e => {
          set(true);
          el.style.background = 'rgba(255,122,26,.75)';
          try {
            el.setPointerCapture(e.pointerId);
          }
          catch (_) { }
          e.preventDefault();
        }, up = () => {
          set(false);
          el.style.background = 'rgba(18,20,26,.5)';
        };
        el.addEventListener('pointerdown', dn);
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
      };
      if (fly) {
        hold(mk('right:22px;bottom:200px;width:72px;height:72px;border-color:rgba(255,122,26,.9);', 'Faster'), v => {
          Y.fast = v;
        });
        hold(mk('right:22px;bottom:118px;width:72px;height:72px;', 'Slower'), v => {
          Y.slow = v;
        });
      }
      else {
        hold(mk('right:22px;bottom:118px;width:78px;height:78px;border-color:rgba(255,122,26,.9);', 'Shoot'), v => {
          Y.fire = v;
        });
        hold(mk('right:112px;bottom:112px;width:62px;height:62px;', 'Jump'), v => {
          Y.jump = v;
        });
        const run = mk('right:34px;bottom:208px;width:62px;height:62px;', 'Run');
        run.addEventListener('pointerdown', e => {
          Y.run = !Y.run;
          run.style.background = Y.run ? 'rgba(255,122,26,.75)' : 'rgba(18,20,26,.5)';
          e.preventDefault();
        });
        if (Y.run)
          run.style.background = 'rgba(255,122,26,.75)';
        const lb = mk('right:118px;bottom:190px;width:56px;height:56px;', this.R.lighting.spotLabel(state.game_engine.fx));
        GameEngine.spotBtn = lb;
        lb.addEventListener('pointerdown', e => {
          e.preventDefault();
          this.R.lighting.spotNext(state.game_engine.fx);
        });
      } /* the spot light: Off, Torch, Beam, Gobo */
      const exit = mk('left:50%;top:58px;transform:translateX(-50%);padding:7px 14px;', 'Orbit camera');
      exit.addEventListener('pointerdown', e => {
        e.preventDefault();
        this.R.camera.playToggle(state.game_engine.fx);
      });
      const tip = mk('left:50%;bottom:74px;transform:translateX(-50%);padding:5px 12px;border:none;background:rgba(18,20,26,.35);font-weight:500;font-size:11.5px;white-space:nowrap;pointer-events:none;', fly ? 'Drag or stick to steer · pinch for speed · double-tap: next mode' : 'Drag to look · stick to move · double-tap: next mode');
      setTimeout(() => tip.remove(), 6000);
      document.body.appendChild(root);
      this._uiT = setInterval(() => {
        if (typeof cur === 'undefined' || cur !== GameEngine) {
          Y.on = false;
          Y.fly = false;
          Y.ui = '';
          this.R.player.camUp = null;
          this.G.playUI(false);
        }
      }, 600);
      if (!window.__geKeys) {
        window.__geKeys = 1;
        const ok = e => typeof cur !== 'undefined' && cur === GameEngine && this.R.player.ply && (this.R.player.ply.on || this.R.player.ply.fly) && !/INPUT|SELECT|TEXTAREA/.test((e.target || {}).tagName || '');
        window.addEventListener('keydown', e => {
          if (!ok(e))
            return;
          if (e.code === 'Escape') {
            this.R.camera.playToggle(state.game_engine.fx);
            return;
          }
          if (e.code === 'KeyL') {
            this.R.lighting.spotNext(state.game_engine.fx);
            return;
          }
          this.R.player.ply.keys.add(e.code);
          if (e.code === 'Space' || e.code.startsWith('Arrow'))
            e.preventDefault();
        });
        window.addEventListener('keyup', e => {
          if (this.R.player.ply)
            this.R.player.ply.keys.delete(e.code);
        });
        window.addEventListener('blur', () => {
          if (this.R.player.ply)
            this.R.player.ply.keys.clear();
        });
      }
    }
  } });
