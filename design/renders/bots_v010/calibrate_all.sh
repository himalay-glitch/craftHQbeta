#!/bin/zsh
# Calibrate each new bot's coat to its sRGB target (median of fur pixels), writing colors.json.
cd "${0:A:h}"
B=/Applications/Blender.app/Contents/MacOS/Blender
DEV=${1:-CPU}
for bot in ${=BOTS:-designer checker}; do
  $B -b ../../blender/crafthq_bots_v001.blend --python team.py -- calibrate $bot "$PWD/cal" $DEV 2>&1 | grep -E "^(CAL|FINAL)|Error|Traceback"
done
echo CAL_DONE
