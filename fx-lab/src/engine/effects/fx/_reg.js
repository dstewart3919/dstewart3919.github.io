/* Predator Engine · the effect object · one file per effect (effects/fx/_reg.js). v188.
   geOrbFx(entry, controls) registers one effect for the effect object: `entry` is a recipe in the form effects/orbfx_list.js uses ({name, from, blend, glsl, ...}),
   `controls` its own sliders in the GE_ORBCTL form (key:[default,min,max,step,'label']), named and ranged as the example it was ported from. An entry with the
   name of one already in the list takes its place (the migration away from the single list file); a new name is added before the "(simple ...)" entries.
   Each effect lives in its own file under effects/fx/, listed in the manifest after this file and before effects/orbfx_system.js. */
const GE_ORBFX_CTL = {}; /* controls of the per-file effects; effects/orbfx_system.js folds them into GE_ORBCTL before it builds the settings */
function geOrbFx(entry, controls) {
  const i = GE_ORBFX.findIndex(e => e.name === entry.name);
  if (i >= 0)
    GE_ORBFX[i] = entry;
  else {
    const s = GE_ORBFX.findIndex(e => /\(simple/.test(e.name));
    if (s >= 0)
      GE_ORBFX.splice(s, 0, entry);
    else
      GE_ORBFX.push(entry);
  }
  if (controls)
    GE_ORBFX_CTL[entry.name] = controls;
  return entry;
}
