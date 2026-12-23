/* =====================================================================
   Predator Engine · core · the command channel (core/pe_commands.js): class CommandSystem (Cmd). One way in for a script, another page, a tuning app or a live
   session to change the scene while it runs. Every system signs in its own commands in its init; every GE.* call is a command too (ge.<name>).
   Cmd.on(name, fn, help)        sign in a command (systems do this in init, through R.commands)
   Cmd.run(name, ...args)        run one; a Promise for its result. Also as one line: Cmd.run('set hour 17.5'), Cmd.run('sea.force 7')
   Cmd.list(words)               the commands with their help (all, or those matching the words)
   From outside the page, the same commands as messages: {predator:'cmd', id, name, args} or {predator:'cmd', id, line:'set hour 17.5'}
   window.postMessage   from the page that opened or framed this one, or from the same origin; the answer goes back to the sender
   BroadcastChannel('predator-engine')   from another tab of the same site; the answer goes back on the channel
   Answers: {predator:'result', id, ok, result} or {predator:'result', id, ok:false, error}. Results are sent as plain data (JSON).
   Built in: set, get, goto, keys, help, systems, switch (a system's on/off switch), commands. Needs: nothing. Says on the event bus: cmd.run (when debugging).
   Cost: nothing until a command arrives.
   ===================================================================== */
class CommandSystem extends PESystem {
  static key = 'commands';
  static needs = ['events'];
  constructor() {
    super('commands', { label: 'Commands: one channel to drive the engine', file: 'core/pe_commands.js' });
    this.cmds = new Map();
    this.runs = 0;
    this.last = null;
    this.bc = null;
  }
  init(R) {
    this.R = R;
    /* every GE.* call, as ge.<name> */
    for (const k of Object.keys(GE))
      if (typeof GE[k] === 'function' && k[0] !== '_')
        this.on('ge.' + k, (...a) => GE[k](...a), 'GE.' + k + '(...)');
    this.on('set', (k, v) => typeof k === 'object' ? GE.set(k) : GE.set({ [k]: v }), 'set key value, or set {key:value,...}: change settings live (numbers clamped, rebuilds when a setting needs one)');
    this.on('get', (...k) => GE.get(k.length ? k : undefined), 'get key ...: current values (all when none)');
    this.on('goto', (n, ...w) => GE.goto(typeof n === 'string' ? [n, ...w].join(' ') : n, typeof n === 'string' ? undefined : w[0]), 'goto name: a bookmarked view');
    this.on('pad', (x, z, r = 12, y) => GE.pad(+x, +z, +r, y == null ? {} : { y: +y }), 'pad x z [r] [y]: level a building pad (auto height = the mean of the ground there)');
    this.on('keys', (...w) => GE.keys(w.join(' ')), 'keys words: find settings by words');
    this.on('systems', () => GE.systems(), 'the engine\'s systems and the frame\'s order');
    this.on('switch', (name, on) => {
      const k = 'on' + String(name)[0].toUpperCase() + String(name).slice(1);
      return GE.set({ [k]: on !== false && on !== 'off' && on !== 0 });
    }, 'switch system on|off: a system\'s debugging switch (terrain, water, plants, planet, boat...)');
    this.on('commands', (...w) => this.list(w.join(' ')), 'the commands with their help');
    this.on('help', () => 'Cmd.run(name, ...args) or a line such as "set hour 17.5". "commands" lists them all.', 'how to use the channel');
    GE.cmd = (...a) => this.run(...a);
    GE.commands = w => this.list(w);
    /* from the page that framed or opened this one, or the same origin */
    if (typeof window !== 'undefined')
      window.addEventListener('message', e => {
        const d = e.data;
        if (!d || d.predator !== 'cmd')
          return;
        const trusted = e.source === window.parent || e.source === window.opener || e.origin === location.origin;
        if (!trusted || !e.source)
          return;
        this.answer(d, r => {
          try {
            e.source.postMessage(r, e.origin && e.origin !== 'null' ? e.origin : '*');
          }
          catch (_) { }
        });
      });
    /* from another tab of the same site */
    try {
      this.bc = new BroadcastChannel('predator-engine');
      this.bc.onmessage = e => {
        const d = e.data;
        if (d && d.predator === 'cmd')
          this.answer(d, r => this.bc.postMessage(r));
      };
    }
    catch (e) {
      this.bc = null;
    }
  }
  on(name, fn, help = '') {
    this.cmds.set(name, { fn, help });
    return () => this.cmds.delete(name);
  }
  list(words) {
    const rx = words ? new RegExp(String(words).split(/\s+/).filter(Boolean).join('|'), 'i') : null, out = [];
    for (const [k, c] of this.cmds)
      if (!rx || rx.test(k + ' ' + c.help))
        out.push({ name: k, help: c.help });
    return out;
  }
  /* "name a b c": each argument read as JSON where it parses (numbers, true, {...}), else as text */
  parse(line) {
    const p = String(line).trim().match(/("[^"]*"|\{.*\}|\[.*\]|\S+)/g) || [];
    const name = p.shift();
    return [name, ...p.map(a => {
        try {
          return JSON.parse(a);
        }
        catch (e) {
          return a;
        }
      })];
  }
  async run(name, ...args) {
    if (!args.length && typeof name === 'string' && /\s/.test(name.trim()))
      [name, ...args] = this.parse(name);
    const c = this.cmds.get(name);
    if (!c)
      throw new Error('no command "' + name + '" (try "commands")');
    this.runs++;
    this.last = { name, args, at: Date.now() };
    if (typeof GameEngine !== 'undefined' && this.R.events && this.R.core.debugOn)
      this.R.events.emit('cmd.run', { name });
    return await c.fn(...args);
  }
  async answer(d, send) {
    let r;
    try {
      const v = d.line ? await this.run(d.line) : await this.run(d.name, ...(d.args || []));
      r = { predator: 'result', id: d.id, ok: true, result: v === undefined ? null : JSON.parse(JSON.stringify(v)) };
    }
    catch (e) {
      r = { predator: 'result', id: d.id, ok: false, error: String(e && e.message || e) };
    }
    send(r);
  }
  report() {
    return { commands: this.cmds.size, runs: this.runs, last: this.last, tabs: !!this.bc };
  }
}
