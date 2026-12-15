#!/bin/sh
# Rebuild ../index.html from the shell parts and the two scripts.
cd "$(dirname "$0")"
{ cat head.part; printf '<script id="lib" type="text/plain">\n'; cat lib.js; printf '</script>'; cat mid.part; printf '<script type="module">\n'; cat main.js; printf '</script>'; cat tail.part; } > ../index.html
