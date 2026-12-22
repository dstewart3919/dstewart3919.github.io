/* Predator Engine · core · systems sign themselves in (core/pe_auto.js). v188.  @after engine/core/pe_core.js
   A new system needs no line in main.js, pe_log.js or manifest.json:
   - its file ends with  Predator.auto(MySystem,'MyGlobal');  and main.js makes every such system, in manifest order, just before the wiring
     (the global name then works everywhere, as the ones made in main.js do);
   - its line() shows in the Report by itself (core/pe_log.js lists every system that has one);
   - tools/build.py adds the file to the manifest (tools/pe_manifest.py: after the last file of its folder, or after the file its header names with @after).
   The systems made in main.js stay as they are. */
PECore.prototype.auto = function (Cls, name) {
  (this.autoList || (this.autoList = [])).push([Cls, name]);
};
PECore.prototype.autoMake = function () {
  for (const [C, n] of this.autoList || []) {
    try {
      globalThis[n] = this.make(C);
    }
    catch (e) {
      console.error('Predator.auto: ' + n + ' failed', e);
    }
  }
  this.autoList = [];
};
