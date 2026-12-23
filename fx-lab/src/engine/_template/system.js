/* =====================================================================
   Predator Engine · <system> (<folder>/<file>.js): class <Name>System (<Global>). TEMPLATE: copy this file, do not add it to manifest.json.
   One paragraph: what the system does and what it costs per frame.
   <Global>.method(args)   what a caller gets
   Needs: the systems named in `static needs`, reached only through R in init(). Says on the event bus: <event names>. Takes commands: <command names>.
   ===================================================================== */
class TemplateSystem extends PESystem {
  static key = 'template'; /* the name other systems find it by: R.template */
  static needs = ['events']; /* systems that must exist before init(); engine/main.js checks this */
  static uses = []; /* systems it asks for when they are there (if (this.R.rocks) ...) */
  static persist = []; /* fields kept when the system is reloaded while the scene runs */
  constructor() {
    super('template', { label: 'What the panel and the report call it', file: 'template/system.js', groups: [ /* its settings groups */], tier: [ /* tier settings it reads */] });
    /* own state only: nothing of this system's lives on the engine object */ this.count = 0;
  }
  /* called once by engine/main.js after every system has been constructed. R holds every system by key, plus R.core (the scheduler), R.engine (the old engine object, for systems not moved yet) and R.gl */
  init(R) {
    this.R = R;
    R.core.step('template', 'what this step does', (dt, t, P) => this.update(dt, P), 200); /* update steps, in frame order by the number */
    /* R.core.job('template','name',P=>false); R.core.pass({fn,sys:'template',label,at}); R.core.busyIf('template',P=>''); R.core.freshIf('template',()=>{}); */ 
  }
  update(dt, P) {
    this.count++;
  }
  report() {
    return { count: this.count };
  }
}
