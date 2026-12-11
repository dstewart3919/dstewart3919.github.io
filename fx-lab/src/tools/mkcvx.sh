#!/bin/bash
# new_effects47x.js: three.js's curve / shape / extrude / tube maths (MIT © three.js authors), tree-shaken from three.core.js.
# Pure geometry generation only — CVA wraps every geometry it makes into CV3 buffers drawn by FX Lab's renderer.
mkdir -p /tmp/cvx && cat > /tmp/cvx/entry.mjs <<'EOT'
export { Shape, Path, ShapePath, ShapeGeometry, ExtrudeGeometry, ShapeUtils, Curve, CurvePath, CatmullRomCurve3, CubicBezierCurve3, QuadraticBezierCurve3, LineCurve3, EllipseCurve, ArcCurve, SplineCurve, LineCurve, CubicBezierCurve, QuadraticBezierCurve, TubeGeometry, EdgesGeometry, WireframeGeometry, Vector2 as XVector2, Vector3 as XVector3 } from "/home/claude/src_cv/cv/third_party/three.core.js";
EOT
cd /tmp/cvx && node -e '
const esbuild=require("/opt/npm-tools/node_modules/esbuild");
esbuild.build({entryPoints:["entry.mjs"],bundle:true,format:"iife",globalName:"THREEX",minify:true,write:false,legalComments:"none"}).then(r=>{ require("fs").writeFileSync("/home/claude/fxlab/new_effects47x.js","/* three.js curve/shape/extrude maths, MIT © 2010-2026 three.js authors (tree-shaken; geometry generation only) */\n"+r.outputFiles[0].text); console.log("47x",r.outputFiles[0].text.length); });'
