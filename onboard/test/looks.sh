#!/bin/bash
# look-dev: test/looks.sh name "query" [name "query" ...]  ->  shots/_<name>.png, log in shots/_look.txt
cd ~/innerscape/onboard; : > shots/_look.txt
while [ $# -gt 1 ]; do node test/look.cjs shots/_$1.png "$2" 393 659 ${FR:-20} >> shots/_look.txt 2>&1; shift 2; done
echo done >> shots/_look.txt
