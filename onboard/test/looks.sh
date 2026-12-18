#!/bin/bash
# look-dev sheet: test/looks.sh "<extra query>" st...
cd ~/innerscape/onboard; x=$1; shift; f=""
for s in "$@"; do node test/look.cjs shots/_l$s.png "st=$s&$x" >> shots/_look.txt 2>&1; f="$f _l$s.png"; done
cd shots && node /tmp/pw/sheet.js _sheet.jpg $# 330 $f
