#!/bin/bash
# probe every day in cvdays.json that lacks a schema (or all with FORCE=1)
cd /home/claude/fxlab
python3 -c "import json; [print(d['id'],d['day']) for d in json.load(open('tools/cvdays.json'))]" | while read id day; do
  if [ -z "$FORCE" ] && [ -s tools/cv_schema/$day.json ]; then continue; fi
  echo "== $id $day"; timeout 290 tools/cvprobe.sh $id $day 2>&1 | tail -1 | cut -c1-120
done
