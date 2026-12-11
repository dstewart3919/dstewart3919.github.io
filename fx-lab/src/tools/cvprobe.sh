#!/bin/bash
# cvprobe.sh <fx id> <day> — runs the day once in FX Lab and writes its panel schema (from the GUI calls it made) to tools/cv_schema/<day>.json
cd /home/claude/fxlab
EXPR='(()=>{ const c=CVAPP.ctx, S={}; const hex=v=>typeof v==="number"?"#"+v.toString(16).padStart(6,"0"):v;
 for(const t of c.gui.ctrls){ const k=t.sig&&c.sigKey.get(t.sig); if(!k||!(k in c.defaults)) continue; const d=c.defaults[k], sec=S[t.sec]=S[t.sec]||{}; const nr=t.randomizable?{}:{norand:true};
  if(t.kind==="slider") sec[k]={v:d,min:t.a,max:t.b,step:t.c,label:t.label,...nr};
  else if(t.kind==="select"){ const o=Array.isArray(t.a)?t.a:Object.keys(t.a); sec[k]={v:d,options:o,label:t.label,...nr}; }
  else if(t.kind==="check") sec[k]={v:!!d,label:t.label,...nr};
  else if(t.kind==="color") sec[k]=hex(d); }
 return JSON.stringify(S); })()'
NODE_PATH=/opt/npm-tools/node_modules timeout 280 node -e '
const { chromium } = require("playwright"); const fs=require("fs");
(async()=>{ const b=await chromium.launch({executablePath:"/usr/bin/google-chrome",args:["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader"]}); const p=await b.newPage({viewport:{width:640,height:400}});
 await p.goto("http://127.0.0.1:8771/index.html#"+process.argv[1]); await p.waitForFunction("typeof CVAPP!==\"undefined\"&&CVAPP.ctx&&CVAPP.ctx.gui&&(CVAPP.ctx.started||CVAPP.ctx.error)",null,{timeout:200000,polling:500});
 const s=await p.evaluate(process.argv[3]); fs.writeFileSync("tools/cv_schema/"+process.argv[2]+".json",JSON.stringify(JSON.parse(s),null,1)); console.log(s.slice(0,400)); await b.close(); })();' "$1" "$2" "$EXPR"
