#!/bin/bash
# cvshots.sh id1 id2 ... — shoot each CVA day (served on :8771) to /tmp/<id>.png, report its error
cd /home/claude/fxlab
for id in "$@"; do echo "== $id"; NODE_PATH=/opt/npm-tools/node_modules timeout 280 node tools/shot.cjs "http://127.0.0.1:8771/index.html${Q}#$id" /tmp/$id.png "typeof CVAPP!=='undefined'&&CVAPP.ctx&&(CVAPP.ctx.started||CVAPP.ctx.error)" 200000 "[CVAPP.ctx.error, CVAPP.ctx.started]" ${SETTLE:-5000} 2>&1 | grep -v "404" | grep -v "^    at " | tail -4 | cut -c1-500; done
