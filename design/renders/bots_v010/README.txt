CraftHQ bot team v1 (2026-11-23)
================================

Three new bots in the blue Builder's exact look (bots_v009/look_v2_final.py): same plush particle fur, gem eyes
with glints, stitched smile, no pink cheeks, same lights and render settings. Builder (blue) is bots_v009;
Fixer is the old red Builder (git history: origin/main public/images/bots/builder.webp and builder-*.webm/mp4).

  pm        PM, answers the owner and assigns work. Round mochi (the old Asker body) with its cat-ear nubs,
            sunflower-yellow coat, a navy cotton baseball cap (six panel seams, button, curved peak) with the
            ears poking out at its sides. No glasses.
  designer  Designer. Onigiri body (a copy of the Checker's), soft violet coat, a black felt beret on the peak
            at a slant (with a headband and a little stalk), thin rounded-square black glasses with the
            Builder's lens glare.
  checker   Checker. Onigiri body, fresh green coat, the gold monocle with its chain.

Files
-----
  team.py            builds the team on top of design/blender/crafthq_bots_v001.blend (never saved over) and
                     renders one bot: calibrate | still | anim | save (usage at the top of the file)
  colors.json        each coat's calibrated linear RGB (input to the hair shader)
  calibrate_all.sh   calibrates coats to their sRGB targets: BOTS="designer checker" ./calibrate_all.sh [CPU|GPU]
  finish.py          a still -> out/<id>.png (transparent) + out/<id>.webp (over white, q90)
  encode.py          frames -> <name>.webm (VP9) + .mp4 (H.264) over white, through Blender's sequencer
  huefix_blue.py     the Builder's OKLCH hue grade (blue only; encode.py leaves it off by default)
  sheet.html/.mjs    the team reference sheet -> out/team_reference.png (node sheet.mjs)
  strip.py           quick side-by-side previews for checking
  tests/, cal/       test and calibration renders (frames are gitignored)

The saved scene: design/blender/crafthq_team_v001.blend (collections 04_Bot_Asker = PM, 03_Bot_Checker =
Checker, TEAM_05_Bot_Designer = Designer; 02_Bot_Builder hidden). New datablocks are prefixed TEAM_.

Colours (coat; the hair shader's input is linear, the result is the median of the coat's pixels in sRGB)
-----------------------------------------------------------------------------------------------------------
  bot        target sRGB        measured (final 512 px)   linear input (colors.json)     eye-gem glow (linear)
  pm         (246, 190, 40)     (245, 190, 56)            (0.80318, 0.36407, 0.0013)     (1.0, 0.468, 0.065) amber
  designer   (150, 118, 238)    (158, 115, 239)           (0.2752, 0.2483, 0.5933)       (1.0, 0.36, 0.80) orchid
  checker    (44, 196, 118)     (44, 198, 120)            (0.08493, 0.29893, 0.14636)    (0.107, 0.745, 0.479) mint
  builder    (43, 136, 241)     bots_v009                 (0.00326, 0.21105, 0.74963)
  The PM's blue can't go below ~56: the coat's white sheen sets a floor. The violet is very sensitive to the
  red-minus-green input, so it was interpolated between two calibration passes rather than solved.
  Cap navy: sRGB (17, 25, 62) cotton, sheen 0.12. Beret: near-black felt (0.008, 0.008, 0.010), sheen 0.22.

Render settings (same as the Builder)
-------------------------------------
  Cycles GPU (Metal), 512 x 512 stills at 384 samples, adaptive threshold 0.008 (min 64), clamp direct 4 /
  indirect 2, no caustics, blur glossy 1, OpenImageDenoise with albedo + normal (accurate), seed 7, Khronos PBR
  Neutral, transparent film, 16-bit RGBA PNG. Fur: 60 rendered children, 0.16 mm strands, close tips, clump
  0.12, no clump noise. Lights: the scene's key/fill/rim plus a fur-only front fill (energy 8); the warm key
  and pink left rim reach the fur only as neutral white copies (light linking), the rim at 45 % on the fur.
  Fur under the cap and beret is shortened (VG_FurDensity): inside each hat's footprint, in a ring just
  outside it, and wherever a strand would grow into the hat; the PM's ear nubs keep their fur.
  Timings on the M-series GPU: about 1 minute per 512 px still.

Idle loops (minimal animation)
------------------------------
  The bots' own idle cycle (breathe, gentle sway, one blink; frames 1-61, a 60-frame period) sampled at 48 evenly
  spaced times: 48 frames at 24 fps = a seamless 2 s loop. 384 x 384, 256 samples. Encoded over white to
  out/<id>-idle.webm (VP9) and .mp4 (H.264) by encode.py, with no hue grade.

Re-render
---------
  ./final.sh                     everything below, in order (waits for any bots_v009 render to finish first)
  Blender -b ../../blender/crafthq_bots_v001.blend --python team.py -- still pm "$PWD/final/pm" 512 384 1 GPU
  Blender -b --factory-startup --python finish.py -- pm "$PWD/final/pm/frame_0001.png"
  Blender -b ../../blender/crafthq_bots_v001.blend --python team.py -- loop pm "$PWD/loops/pm" 384 256 48 GPU
  Blender -b --factory-startup --python encode.py -- "$PWD/loops/pm" "$PWD/out/pm-idle"
  node sheet.mjs                 (after the stills and finish.py sheet_builder <bots_v009 frame> 1)
