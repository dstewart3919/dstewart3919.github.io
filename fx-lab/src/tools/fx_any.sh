#!/bin/bash
# fx_any.sh <hash id> <out.png> [fx json]   render an FX Lab effect in embed mode after ~4 s
id=$1; out=$2; js="{\"fx\":{${3}},\"post\":{}}"; d=$(mktemp -d /tmp/crx_XXXX)
p=$(python3 -c "import base64,sys; print(base64.urlsafe_b64encode(sys.argv[1].encode()).decode().rstrip('='))" "$js")
timeout 200 google-chrome --headless=new --no-sandbox --use-angle=swiftshader --enable-unsafe-swiftshader --user-data-dir=$d --window-size=1280,863 --virtual-time-budget=${VT:-6000} --enable-logging=stderr --v=0 --screenshot=$out "file:///home/claude/fxlab/index.html?embed=1&p=$p#$id" 2>&1 | grep -i "uncaught\|CONSOLE.*rror" | cut -c1-300 | head -3
rm -rf $d
