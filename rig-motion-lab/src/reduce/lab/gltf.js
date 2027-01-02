// window.LabGltf: opens packed files (meshopt, Draco, moved texture coordinates) for the viewer, as plain GLB bytes.
import { Glb, untransform } from '../glb.mjs';
import { draco } from './draco.js';
export const needed = J => /"(EXT_meshopt_compression|KHR_meshopt_compression|KHR_draco_mesh_compression|KHR_texture_transform)"/.test(JSON.stringify([J.extensionsUsed || [], J.extensionsRequired || []]));
export async function plain(buf) { const g = await Glb.open(new Uint8Array(buf), { draco }); untransform(g); const b = g.write(); return b.buffer; }
