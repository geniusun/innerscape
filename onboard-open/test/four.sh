#!/bin/bash
# all four pictures at phone size, full pixels:  test/four.sh [outdir]   ONLY=d4 draws one
O=${1:-/tmp}; T=$(dirname $(realpath $0)); for a in "d01-open w=springNoon&st=open" "d02-half w=springNoon&st=half&on=sea,peaks" "d03-spring-noon w=springNoon&st=end" "d04-winter-midnight w=winterMidnight&st=end"; do set -- $a; [[ -n $ONLY && $1 != *$ONLY* ]] && continue; timeout 150 node $T/look.cjs $O/$1.png "$2&q=3" | grep -v "^ok"; done
cd $O; node $T/sheet.cjs d00-sheet.jpg 4 480 d01-open.png d02-half.png d03-spring-noon.png d04-winter-midnight.png
