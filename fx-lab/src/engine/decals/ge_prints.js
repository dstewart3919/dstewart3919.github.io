/* =====================================================================
   Game Engine · footprints (after sand-snow-mud-sandbox). A deformation map follows the player: each step presses a boot sole into it and raises a rim of the
   ground it pushed aside, a landing presses both feet, and balls rolling on soft ground leave grooves. The ground under the foot decides how: wet sand, mud and
   snow take deep, crisp prints (water seeps into them at the waterline and in mud), dry sand slumps to its angle of repose, dirt and grass take only a faint
   press, and rock, roads, scree and ice take none. Nothing is added to the mesh: the terrain shader marches the view ray through the map near the camera
   (parallax occlusion, GE_PRINTS in ge_core.js), with the print's own normal, tint, cavity shade and a short self-shadow toward the sun.
   Map texel: r = height offset (m), g = pressed, b = rim already raised (so overlapping rims do not stack), a = water seeped in.
   GPU work happens only on the frame a print is made or while it settles, and only over each print's own rectangle (one instanced draw for all of them,
   then one to copy the result back). Off: no map, no passes, and the shader code is compiled out.
   ===================================================================== */
