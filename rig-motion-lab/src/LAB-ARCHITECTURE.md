# Rig & Motion Lab — architecture and merge interface

Live artifact: "Rig & Motion Lab" (formerly Specimen WebGL Viewer). Plain WebGL2 + vanilla JS, no libraries, no build step.
Workspaces: **View** (original viewer) · **Generate** (2D views → mesh) · **Rig** (auto-rig + weights) · **Motion** (procedural runtime).

## Files and load order
| File | Global | Depends on | Purpose |
|---|---|---|---|
| lab-mesh.js | `LabMesh` | — | math (v3, quaternions), EDT 2D/3D, surface nets, normals, adjacency, Taubin smoothing, voxelise, **writeGLB** |
| lab-gen.js | `LabGen` | LabMesh | silhouette/height-map → mesh generator |
| lab-rig.js | `LabRig` | LabMesh | solid voxelisation, skeleton extraction, naming, geodesic skin weights |
| lab-motion.js | `LabMotion` | LabMesh | gait planner, two-bone IK, springs, look-at, hits, terrain |
| viewer.js | `LabHost` | — | renderer, glTF loader, GPU skinning, hooks |
| lab-app.js | `Lab` | all above | UI for the 3 lab workspaces, export |

The four `lab-*` core modules are **pure (no DOM, no GL)** and run in Node (`global.self = global; require(...)`). That is the merge seam: the other app can take them as-is and supply its own host.

## Core module APIs
### LabGen
- `extractMask(img, {mode:'alpha'|'key', tol, invert})` → `{w,h,mask}` (border-median colour key, largest blob, holes filled)
- `generate(views, opt)` → `{pos,nrm,col,idx,dims,info}`
  - `views[name]` for name in `front back left right top bottom`: `{mask, w, h, color?, height?, heightMode:'carve'|'symmetric'|'relief', pxWorld?, depthExtent?}`
  - `opt {height, res, round, thick, depth, symmetric, smooth, onProgress}`
  - Visual hull from silhouette SDFs with smooth-max rounding; axes no view covers are inflated (sphere profile) or height-mapped; colours projected from the best-facing view.

### LabRig
- `autoSkeleton(mesh{pos,idx,nrm}, {res, boneLen, prune, symmetric, forward})` → `{joints:[{name,pos,parent,radius}], chains, vox, size, bounds, forward}`
  - solid voxels → geodesic distance from the root → level-set (Reeb-like) graph → Douglas–Peucker chains → path-based names (spineN, neckN, head, tailN, thigh/shin/ankle/foot/toe.L/R, upperarm/forearm/hand/finger.L/R)
- `await solveWeights(mesh, skel, {vox, falloff, smooth, onProgress})` → `{joints, weights}` (vec4 per vertex, sum 1; geodesic voxel binding + Laplacian smoothing). Yields every ~150 ms.
- `symmetrize(skel)`, `romClip(skel)` (range-of-motion test clip), `boneRadii`.

### LabMotion
- `analyze(rig, restWorld)` → body, legs (ordered chains + side + ahead), tails, necks{joints,head}, arms, spine, forward axis. Name-based first, geometry fallback.
- `create(rig, {groundY, params, forward})` → controller
  - `update(pose, dt, env{speed, ground(x,z), normal(x,z), scrollAxis, lookTarget})` writes into a local pose `{t,r,s}` per joint
  - `hit(joint, point, dir, strength)`, `pick(ray, radii)`, `reset()`, `debug()`, `params`, `analysis`
  - params: `locomotion ik springs look breathe undulate hits stepHeight stride duty bob stiffness damping gravity lookMax hitStrength`
- `terrain(kind 'flat'|'hills'|'steps'|'rubble', amp, scale, period)` → `{height, normal, period}`

### LabMesh.writeGLB(scene)
```
scene = { generator, name, extras,
  meshes: [{pos,nrm,col?,uv?,idx,joints?,weights?,attrs?,
            material:{name,base,metal,rough,doubleSided,emissive,extras,
                      textures:{base,normal,mr,occ,emis /* PNG bytes */}}}],
  skeleton: {names, parents, world /* bind positions */, extras},
  anims: [{name, times?, tracks:[{joint, path:'translation'|'rotation'|'scale', values, times?}], extras}] }
```
Joints are bound with identity rotations and translation-only inverse bind matrices.

## glTF extras written on export
- `skins[0].extras.labRoles` = `{body, forward, legs:[{side,joints}], tails, necks, arms}` (joint names) — lets another app drive the rig without re-analysing.
- `scene.extras.lab.motion` = motion params in use.
- Baked procedural clips are ordinary glTF animations ("Proc walk 0.90× · hills").

## Host (LabHost, from viewer.js)
`gl, S, m4, P, HOOKS{pose,draw,pointer,tap,model,mode}, MODELS, TEXSRC, loadGLTF(buf,name), addModel, replaceModel, setModelClips, updateWorld, sampleClip, copyPose, camRay, project, drawLines, drawPoints, renderOrtho(m, axes, size)→{color,depth,worldSize,depthExtent}, toast, setView, setEnv, updateStats`.
`S.busy = true` pauses drawing during long jobs (auto-rig went from ~60 s to ~1.2 s in software GL because of this).
Model prims keep CPU copies in `prim.cpu {pos,nrm,uv,col,joints,weights}` for re-rigging and export.

## Merging another app
1. Keep the four core modules; the other app calls them directly (Node or browser).
2. If it has its own renderer, implement the minimum host: a pose hook called each frame with `(model, dt)`, world-matrix update, and a way to swap a prim's joints/weights buffers. Everything else in lab-app.js is UI.
3. Exchange format between apps = GLB with the extras above.

## Measured (headless Chrome, software GL)
- Rex 176k tris: skeleton 0.13 s, weights 1.2 s, 24 joints; export 10.7 MB, re-import 24 bones + clips.
- Motion analysis: Rex (2 legs, tail, neck, arms), Stegosaurus (4 legs, tail, neck), Megalodon (0 legs, 3 tails/fins, neck → swims via undulation).
- Foot IK error ≤0.11 m on flat, ≤0.16 m on hills; stance feet sit on the ground.

## Known limits
- Photos are treated as orthographic; generator needs clean silhouettes on plain or transparent backgrounds.
- Skeleton extraction assumes limbs are separated in the voxel grid (touching limbs merge).
- Only tested in headless software GL, not on a phone GPU.
