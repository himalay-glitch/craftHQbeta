#!/bin/zsh
# Final team renders, once the GPU is free of the bots_v009 Builder job. Stills first (the priority), then loops.
cd "${0:A:h}"
B=/Applications/Blender.app/Contents/MacOS/Blender
SRC=../../blender/crafthq_bots_v001.blend
until ! ps -axo command | grep -q "[l]ook_v2_final.py"; do sleep 15; done
echo "GPU free $(date +%H:%M)" | tee -a render_log.txt
for bot in pm designer checker; do
  t0=$(date +%s)
  caffeinate -ims $B -b $SRC --python team.py -- still $bot "$PWD/final/$bot" 512 384 1 GPU 2>&1 | grep -E "MEASURED|Error|Traceback"
  echo "still $bot $(( $(date +%s) - t0 ))s" | tee -a render_log.txt
  $B -b --factory-startup --python finish.py -- $bot "$PWD/final/$bot/frame_0001.png" 2>&1 | grep -E "FINISHED|Error"
done
$B -b --factory-startup --python finish.py -- sheet_builder "$PWD/../bots_v009/idle/frame_0001.png" 1 2>&1 | grep -E "FINISHED|Error"
node sheet.mjs
$B -b $SRC --python team.py -- save "$PWD/../../blender/crafthq_team_v001.blend" 2>&1 | grep -E "SAVED|Error"
echo "STILLS_DONE $(date +%H:%M)" | tee -a render_log.txt
for bot in pm designer checker; do
  t0=$(date +%s)
  caffeinate -ims $B -b $SRC --python team.py -- loop $bot "$PWD/loops/$bot" 384 256 48 GPU 2>&1 | grep -E "DONE|Error|Traceback"
  echo "loop $bot $(( $(date +%s) - t0 ))s" | tee -a render_log.txt
  $B -b --factory-startup --python encode.py -- "$PWD/loops/$bot" "$PWD/out/$bot-idle" 2>&1 | grep -E "ENCODED|Error"
done
echo "ALL_DONE $(date +%H:%M)" | tee -a render_log.txt
