#!/bin/bash
# every picture for the report, one browser at a time: bash onboard-opus/test/all.sh > /tmp/all.txt
cd "$(dirname "$0")/.."; S=shots; A=forest,clear,grow,write,root; B=1995-3-10-6
node test/shots.cjs $S/ $B $A 小满
node test/look.cjs $S/c03-through.png "q=3&st=0&in=.47&b=$B"
node test/look.cjs $S/c11-ball.png "q=3&st=5&out=1&b=$B&a=$A"
v() { NAME=$1 node test/shots.cjs $S/ $2 $3 小满 ${4:-393} ${5:-659} end; }
v c13-forest $B forest,clear,grow,write,root
v c14-sea $B sea,cloud,warm,say,far
v c15-mountain $B mountain,rain,sharp,make,high
v c16-plain $B plain,mist,deep,draw,deep
v c17-spring-noon $B plain,cloud,warm,move,root
v c18-autumn-dusk 1992-10-20-9 plain,cloud,warm,move,root
v c19-winter-midnight 1984-1-21-0 plain,cloud,warm,move,root
v c20-landscape $B sea,cloud,warm,say,far 734 343
rm -f $S/x.png $S/q[0-9]*.png
cd $S
node ../test/sheet.cjs c00-sheet.jpg 6 400 c01-open.png c02-birth.png c02b-outside.png c03-through.png c04-inside.png c05-land.png c06-weather.png c07-light.png c08-river.png c09-way.png c10-name.png c12-end.png
node ../test/sheet.cjs c00-variants.jpg 4 480 c13-forest.png c14-sea.png c15-mountain.png c16-plain.png c17-spring-noon.png c18-autumn-dusk.png c19-winter-midnight.png
node ../test/sheet.cjs c00-first.jpg 2 700 c01-open.png c12-end.png
echo done
