#!/bin/bash
# tools/views.sh outdir name=px,py,pz,lx,ly,lz,f,a ...   (env W,H)
out=$1; shift
for kv in "$@"; do n=${kv%%=*}; v=${kv#*=}; EXTRA="&view=$v${Q}" node tools/snap.cjs index.html $out $n 2>&1 | grep -v "^errors 0" | cut -c1-300; done
