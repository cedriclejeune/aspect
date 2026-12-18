# Brief: a side-view (profile) cutout puppet

Build CHAR's right profile puppet (facing screen right), as `../chadbjorn-side/` did for Chadbjorn. Read first:
`chadbjorn-side/README.md` (the whole method and its lessons), `NEW_CHARACTER.md` (incl. the 2026-11-28 lessons),
`CUTOUT.md`, `draw_order.py`, `cast.py`, and CHAR's front puppet folder `CHAR/` (its ASSETS.md, proposals, parts,
pieces): the profile must be the SAME character, same colours, same gear, same crayon look.

Work ONLY in `CHAR-side/` (new) — copy `chadbjorn-side/prep_side.py` and `build_side_rig.py` into it and adapt.
Do NOT edit shared files (build_rig.py, draw_order.py, cast.py, render_clip.py, encode.py, setup_project.py,
NEW_CHARACTER.md, CUTOUT.md), other characters' folders, or Campagnes/. Other agents run in parallel. Do not commit.

Unique names so puppets can share a shot: rig object `CHARNAME_side.rig`, objects `CHAR_side.*`, materials
`CHAR_side_*`, actions `CHAR_side_run`, `CHAR_side_idle`, plus the extra actions below. Collections
`CHAR Side Rig`, `CHAR Side Parts`. Same scale (0.0015 units/px) and the same height as CHAR's front puppet at rest
(compare head-bone tail z, as chadbjorn-side did); feet on z = 0.

Pieces: head in profile (blank face) + profile eyes ×5, brows ×4, mouths ×6 (as lower-face patches, see the
README lesson; a moustache/beard drawn in if CHAR has one), torso, near/far arm (whole), near/far leg (whole, foot
in profile), profile hands (open, fist, grip, flat, near + far darker), and CHAR's gear in profile as separate pieces
(cloak/pack/quiver/braids/beard... on the right slots, behind or in front as fits). Far limbs darker ×(0.70,0.70,0.78).
WEAPON IN HAND for the run (see CHAR notes below): a separate piece on the near hand bone, drawn in profile.

Clips (posed on 2s, keys on odd frames like chadbjorn-side): `CHAR_side_run` (12-frame run cycle, runs on the spot,
with CHAR's character in the motion — see notes; the weapon held as described), `CHAR_side_idle` (72 f), plus the
extra actions listed in the notes. Render each with render_clip.py + encode.py to `CHAR-side/render/*.mp4`.
Look at frames, iterate until it reads. Write `CHAR-side/README.md`: prompts, kept sheets, pieces, controls, bone
signs, actions, known faults, how to use in a shot.

Tools: `.venv/bin/python tools/cutout_qwen.py` (Qwen Image 3.0, max 3 refs; on HTTP 429 wait 30-60 s and retry;
on HTTP 400 about aspect ratio, pad the reference), `tools/cutout_extract.py`; Blender only as
`flatpak run org.blender.Blender --gpu-backend opengl -b ...` with absolute paths; temp files in the git-ignored
`build/CHAR-side/`. 2 tries per sheet, then change approach. Look at every image before using it.

Report back: files, how it looks (honest), the action names and frame ranges, bone sign conventions, and anything
the shot builder must know (where the weapon grip is, facing, height check).
