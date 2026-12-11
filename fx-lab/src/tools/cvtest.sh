#!/bin/bash
# cvtest.sh <fx id> <out.png> [settleMs] — build, open the effect, report CVA errors and shoot
cd /home/claude/fxlab && python3 -I tools/mkcv.py /home/claude/fxlab /home/claude/src_cv/cv 2>&1 | grep -v "^note\|WARNING\|import.meta\|^ *$\|│\|╵\|You need" ; python3 tools/build.py >/dev/null 2>&1
NODE_PATH=/opt/npm-tools/node_modules timeout 280 node tools/shot.cjs "http://127.0.0.1:8771/index.html#$1" $2 "typeof CVAPP!=='undefined'&&CVAPP.ctx&&(CVAPP.ctx.started||CVAPP.ctx.error)" 150000 "[CVAPP.ctx.error, CVAPP.ctx.started, CVAPP.ctx.gui&&CVAPP.ctx.gui.ctrls.length]" ${3:-8000} 2>&1 | tail -8
