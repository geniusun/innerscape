#!/bin/sh
# the six acceptance stills, from the page's own canvas.  sh tools/shots.sh [outdir]
O=${1:-/home/ubuntu/clawd/tmp/innerscape}; cd "$(dirname "$0")/.."
node tools/snap.cjs $O/stone-spawn.png "shot=spawn&png" 1280 720 | tail -1
node tools/snap.cjs $O/stone-close.png "shot=stone&png" 1280 720 | tail -1
node tools/snap.cjs $O/stone-moss.png "shot=moss&prints&png" 1280 720 | tail -1
node tools/snap.cjs $O/stone-climax.png "shot=climax&png" 1280 720 | tail -1
node tools/snap.cjs $O/stone-portrait.png "shot=spawn&touch&png&pr=2" 393 659 | tail -1
node tools/snap.cjs $O/stone-landscape.png "shot=spawn&touch&png&pr=2" 734 343 | tail -1
