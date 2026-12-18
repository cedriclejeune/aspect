"""Live view of a side rig: the cycle keeps looping while you edit it, in GIMP, in the code or by hand in Blender.

    cutout/live.sh CHAR-side [ACTION]          e.g.  live.sh far-reacher-side far-reacher_side_run

Updates by itself:
  - a piece PNG saved in GIMP (CHAR-side/pieces/*.png, File > Overwrite, same canvas size): shown within a second;
  - build_side_rig.py, pieces.json, adjust.json or adjust.py saved: the rig is rebuilt in the background (about 2 s)
    and reloaded, still playing; hand edits not yet saved are kept (written to adjust.json first).
By hand (sidebar N > Cutout):
  - Object mode, a piece: G / R (and Size in the panel) = where it sits on its bone. "Rest" shows the rig unposed,
    which makes this easier: on a posed frame G moves along the turned bone.
  - Pose mode, a bone: R on any frame (on an odd one if the clip holds each key for 2 frames). Auto-key is on in
    pose mode.
    These tweaks are added to the code's keys, so editing the code later still works under them.
  - Save & rebuild writes the hand edits to CHAR-side/adjust.json and rebuilds CHAR-side-cutout.blend.
Never Ctrl+S here: CHAR-side-cutout.blend is the builder's output, and the shots append it.
"""
import math
import subprocess
import sys
import time
from pathlib import Path

import bpy
from bpy.app.handlers import persistent

CUT = Path(__file__).resolve().parent
sys.path.insert(0, str(CUT))
import adjust  # noqa: E402

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
CHAR_DIR = CUT / ARGS[0].strip("/")
BUILDER = CHAR_DIR / "build_side_rig.py"
PIECES = CHAR_DIR / "pieces"
BLEND = CHAR_DIR / f"{CHAR_DIR.name}-cutout.blend"
LOG = Path(bpy.app.tempdir or "/tmp") / "cutout-live-build.log"
DEBOUNCE = 0.4  # s a saved file must stay unchanged before it is read (GIMP writes in several goes)

S = {  # session state; this module stays loaded across the reloads
    "action": ARGS[1] if len(ARGS) > 1 else None, "frame": 1, "playing": True, "first": True,
    "status": "", "stale": False, "proc": None, "again": False,
    "pieces": {}, "base": {}, "mtimes": {}, "pending": {},
}


# ---------------------------------------------------------------- the rig in the open file
def rig():
    return next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)


def piece_objects(arm):
    return [o for o in bpy.data.objects if o.type == "MESH"
            and any(m.type == "ARMATURE" and m.object == arm for m in o.modifiers)]


def driven_scale(ob):
    return bool(ob.animation_data) and any(d.data_path == "scale" for d in ob.animation_data.drivers)


def bag_of(act):
    from bpy_extras import anim_utils
    return anim_utils.action_get_channelbag_for_slot(act, act.slots[0]) if act.slots else None


def tweak_curves(act):
    bag = bag_of(act)
    for fc in (bag.fcurves if bag else []):
        m = adjust.PATH_RE.match(fc.data_path)
        if m:
            yield f"{m[1]}|{m[2]}|{fc.array_index}", fc


def clips():
    return [a for a in bpy.data.actions if a.use_fake_user]


def snapshot():
    """Remember the rig as built, to tell the hand edits from it later."""
    arm = rig()
    S["pieces"] = {o.name: (o.location.x, o.location.z, o.rotation_euler.y, o.scale.x, o.scale.z)
                   for o in piece_objects(arm)}
    S["base"] = {a.name: {k: [(p.co.x, p.co.y) for p in fc.keyframe_points] for k, fc in tweak_curves(a)}
                 for a in clips()}


def capture():
    """adjust.json plus the hand edits made since the last load."""
    data = adjust.load(CHAR_DIR)
    arm = rig()
    default = {"x": 0.0, "y": 0.0, "z": 0.0, "rot": 0.0, "sx": 1.0, "sz": 1.0}
    for ob in piece_objects(arm):
        b = S["pieces"].get(ob.name)
        if b is None:
            continue
        sx, sz = ob.delta_scale.x, ob.delta_scale.z
        if not driven_scale(ob) and b[3] and b[4]:
            sx, sz = sx * ob.scale.x / b[3], sz * ob.scale.z / b[4]
        a = {"x": ob.delta_location.x + ob.location.x - b[0], "y": ob.delta_location.y, "z": ob.delta_location.z + ob.location.z - b[1],
             "rot": -math.degrees(ob.delta_rotation_euler.y + ob.rotation_euler.y - b[2]), "sx": sx, "sz": sz}
        a = {k: round(v, 5) for k, v in a.items() if abs(v - default[k]) > 1e-5}
        if a:
            data["pieces"][ob.name] = a
        else:
            data["pieces"].pop(ob.name, None)
    for act in clips():
        base = S["base"].get(act.name)
        if base is None:
            continue
        tw = data["poses"].setdefault(act.name, {})
        end = int(act.frame_range[1])
        live = dict(tweak_curves(act))
        for key in [k for k in tw if k not in live]:  # the whole curve was deleted: its tweaks go too
            del tw[key]
        for key, fc in live.items():
            conv = math.degrees if adjust.is_rotation(key) else float
            diffs = {int(round(p.co.x)): p.co.y - adjust.key_value(base.get(key, []), p.co.x) for p in fc.keyframe_points}
            # a loop's closing key repeats frame 1: a change on frame 1 goes there too, unless it was changed itself
            if act.use_cyclic and 1 in diffs and end + 1 in diffs and abs(diffs[end + 1]) < 1e-6:
                diffs[end + 1] = diffs[1]
            for f, d in diffs.items():
                if abs(d) > 1e-6:
                    t = tw.setdefault(key, {})
                    t[str(f)] = round(t.get(str(f), 0.0) + conv(d), 4)
            if key in tw:  # a saved tweak whose key was deleted here (Alt+I, X in the timeline) is dropped
                tw[key] = {f: v for f, v in tw[key].items() if abs(v) > 1e-4 and int(f) in diffs}
                if not tw[key]:
                    del tw[key]
    return data


def save_adjust(data):
    adjust.save(CHAR_DIR, data)
    S["mtimes"] = scan()  # our own write is not an outside change


# ---------------------------------------------------------------- files
def scan():
    files = [BUILDER, PIECES / "pieces.json", CHAR_DIR / "adjust.json", CUT / "adjust.py", *PIECES.glob("*.png")]
    return {p: p.stat().st_mtime_ns for p in files if p.exists()}


def reload_png(path):
    import json
    meta = json.loads((PIECES / "pieces.json").read_text()).get(path.stem, {})
    for img in bpy.data.images:
        if img.filepath and Path(bpy.path.abspath(img.filepath)).resolve() == path.resolve():
            if img.packed_file:
                img.unpack(method="USE_ORIGINAL")  # read from disk from now on (the rebuild packs it again)
            img.reload()
            want = meta.get("size")
            if want and list(img.size) != list(want):
                S["status"] = f"{path.name}: canvas {img.size[0]}×{img.size[1]}, the rig expects {want[0]}×{want[1]}"
            else:
                S["status"] = f"{path.name} reloaded"
    S["stale"] = True
    redraw()


def rebuild(capture_first=True):
    if S["proc"]:
        S["again"] = True
        return
    if capture_first:
        save_adjust(capture())
    log = open(LOG, "w")
    S["proc"] = subprocess.Popen([bpy.app.binary_path, "-b", "--factory-startup", "--python-exit-code", "1",
                                  "--python", str(BUILDER)], stdout=log, stderr=subprocess.STDOUT)
    S["status"] = "Rebuilding…"
    redraw()


def reload():
    """Open the rebuilt .blend in place (same window layout and view), carrying on where it was."""
    arm = rig()
    scene = bpy.context.scene
    S["action"] = arm.animation_data.action.name if arm and arm.animation_data and arm.animation_data.action else S["action"]
    S["frame"] = scene.frame_current
    S["rest"] = arm.data.pose_position if arm else "POSE"
    S["playing"] = any(w.screen.is_animation_playing for w in bpy.context.window_manager.windows)
    with bpy.context.temp_override(window=bpy.context.window_manager.windows[0]):
        bpy.ops.wm.open_mainfile(filepath=str(BLEND), load_ui=False)


# ---------------------------------------------------------------- after each load
def set_action(act):
    arm = rig()
    arm.animation_data.action = act
    scene = bpy.context.scene
    scene.frame_start, scene.frame_end = 1, int(act.frame_range[1])
    S["action"] = act.name


@persistent
def on_load(_=None):
    arm = rig()
    if arm is None:
        return
    snapshot()
    for ob in piece_objects(arm):  # pieces stay in their plane and their draw-order depth
        ob.lock_location[1] = True
        ob.lock_rotation[0] = ob.lock_rotation[2] = True
        ob.lock_scale = (True, True, True) if driven_scale(ob) else (False, True, False)
    act = bpy.data.actions.get(S["action"] or "") or arm.animation_data.action
    set_action(act)
    scene = bpy.context.scene
    scene.frame_current = min(max(S["frame"], 1), scene.frame_end)
    arm.data.pose_position = S.get("rest", "POSE")
    arm.hide_select = S.get("edit") == "PIECES"  # the bones are drawn in front: they would catch every click
    S["mtimes"], S["pending"], S["stale"] = scan(), {}, False
    bpy.app.timers.register(after_load, first_interval=0.1)


def view3d_areas():
    for win in bpy.context.window_manager.windows:
        for area in win.screen.areas:
            if area.type == "VIEW_3D":
                yield win, area


def after_load():
    for win, area in view3d_areas():
        sp = area.spaces.active
        sp.shading.type, sp.shading.use_scene_world = "MATERIAL", True
        if S["first"]:
            sp.region_3d.view_perspective = "CAMERA"
            sp.show_region_ui = True
    S["first"] = False
    if S["playing"]:
        play()
    redraw()
    return None


def play(on=True):
    for win, area in view3d_areas():
        if win.screen.is_animation_playing == on:
            return
        with bpy.context.temp_override(window=win, area=area):
            if on:
                bpy.ops.screen.animation_play()
            else:
                bpy.ops.screen.animation_cancel(restore_frame=False)
        return


def redraw():
    for _, area in view3d_areas():
        area.tag_redraw()


# ---------------------------------------------------------------- the watcher
def tick():
    try:
        proc = S["proc"]
        if proc and proc.poll() is not None:
            S["proc"] = None
            if proc.returncode == 0:
                S["status"] = time.strftime("Rebuilt %H:%M:%S")
                reload()
            else:
                tail = LOG.read_text().strip().splitlines()[-6:]
                S["status"] = "Build failed: " + (tail[-1] if tail else "?")
                print("cutout live: build failed\n" + "\n".join(tail))
            if S["again"]:
                S["again"] = False
                rebuild()
        ts = bpy.context.scene.tool_settings
        ts.use_keyframe_insert_auto = bpy.context.mode == "POSE"
        now, t = scan(), time.time()
        for p in set(now) | set(S["mtimes"]):
            if now.get(p) != S["mtimes"].get(p):
                S["pending"][p] = t
        S["mtimes"] = now
        ready = [p for p, t0 in S["pending"].items() if t - t0 >= DEBOUNCE]
        for p in ready:
            del S["pending"][p]
        if any(p.suffix == ".png" for p in ready):
            for p in ready:
                if p.suffix == ".png" and p.exists():
                    reload_png(p)
        if any(p.suffix != ".png" for p in ready):
            rebuild()
    except Exception as e:  # keep watching whatever happens
        S["status"] = f"Error: {e}"
        import traceback
        traceback.print_exc()
    return 0.25


# ---------------------------------------------------------------- UI
class CUTOUT_OT_clip(bpy.types.Operator):
    bl_idname, bl_label = "cutout.clip", "Play clip"
    name: bpy.props.StringProperty()

    def execute(self, context):
        set_action(bpy.data.actions[self.name])
        context.scene.frame_current = 1
        play()
        return {"FINISHED"}


class CUTOUT_OT_edit(bpy.types.Operator):
    bl_idname, bl_label = "cutout.edit", "Edit"
    bl_description = "Pieces: click a drawing, G/R it (keeps playing). Poses: the rig in Pose mode, paused"
    what: bpy.props.EnumProperty(items=[("PIECES", "Pieces", ""), ("POSES", "Poses", "")])

    def execute(self, context):
        arm = rig()
        S["edit"] = self.what
        if context.mode != "OBJECT":
            bpy.ops.object.mode_set(mode="OBJECT")
        bpy.ops.object.select_all(action="DESELECT")
        arm.hide_select = self.what == "PIECES"
        if self.what == "POSES":
            arm.hide_select = False
            arm.select_set(True)
            context.view_layer.objects.active = arm
            bpy.ops.object.mode_set(mode="POSE")
            play(False)  # while playing, the keys put every bone back each frame
        return {"FINISHED"}


def depth(ob):
    """Distance behind the front (smaller = nearer the camera, drawn in front)."""
    return ob.location.y + ob.delta_location.y


class CUTOUT_OT_depth(bpy.types.Operator):
    bl_idname, bl_label = "cutout.depth", "Depth"
    bl_description = ("Forward / Back: past the next piece in front or behind. "
                      "To front / To back: in front of or behind every piece")
    step: bpy.props.IntProperty()  # +1 forward, -1 back, +2 to the front, -2 to the back

    def execute(self, context):
        pieces = piece_objects(rig())
        for ob in [o for o in context.selected_objects if o.name in S["pieces"]]:
            me = depth(ob)
            others = sorted({round(depth(o), 5) for o in pieces if o is not ob})
            if self.step == 2:
                target = others[0] - 0.002
            elif self.step == -2:
                target = others[-1] + 0.002
            elif self.step == 1:
                ahead = [d for d in others if d < me - 1e-5]
                target = (max(ahead) - 0.001) if ahead else me
            else:
                behind = [d for d in others if d > me + 1e-5]
                target = (min(behind) + 0.001) if behind else me
            ob.delta_location.y += target - me
        return {"FINISHED"}


class CUTOUT_OT_save(bpy.types.Operator):
    bl_idname, bl_label = "cutout.save", "Save & rebuild"
    bl_description = "Write the hand edits to adjust.json and rebuild the rig's .blend"

    def execute(self, context):
        rebuild()
        return {"FINISHED"}


class CUTOUT_OT_discard(bpy.types.Operator):
    bl_idname, bl_label = "cutout.discard", "Drop unsaved edits"
    bl_description = "Reload the rig as last built (hand edits since the last save are lost)"

    def execute(self, context):
        reload()
        return {"FINISHED"}


class CUTOUT_OT_reset(bpy.types.Operator):
    bl_idname, bl_label = "cutout.reset", "Reset"
    bl_description = "Remove the saved adjustment and rebuild"
    what: bpy.props.EnumProperty(items=[("PIECE", "Piece", ""), ("BONE", "Bone", ""), ("CLIP", "Clip", "")])

    def execute(self, context):
        data = capture()
        act = rig().animation_data.action.name
        if self.what == "PIECE":
            data["pieces"].pop(context.object.name, None)
        elif self.what == "BONE":
            bone = context.active_pose_bone.name
            tw = data["poses"].get(act, {})
            for k in [k for k in tw if k.split("|")[0] == bone]:
                del tw[k]
        else:
            data["poses"].pop(act, None)
        save_adjust(data)
        rebuild(capture_first=False)
        return {"FINISHED"}


class CUTOUT_PT_live(bpy.types.Panel):
    bl_space_type, bl_region_type, bl_category, bl_label = "VIEW_3D", "UI", "Cutout", "Cutout live"

    def draw(self, context):
        lay = self.layout
        arm = rig()
        if arm is None:
            lay.label(text="No rig in this file")
            return
        lay.label(text=CHAR_DIR.name)
        col = lay.column(align=True)
        current = arm.animation_data.action
        for a in clips():
            col.operator("cutout.clip", text=a.name, depress=a == current).name = a.name
        row = lay.row(align=True)
        row.scale_y = 1.3
        for what, text in (("PIECES", "Pieces"), ("POSES", "Poses")):
            on = (context.mode == "POSE") == (what == "POSES") and (what == "POSES" or arm.hide_select)
            row.operator("cutout.edit", text=text, depress=on).what = what
        if context.mode == "POSE":
            lay.label(text="Paused frames only: Space plays/pauses", icon="INFO")
        elif arm.hide_select:
            lay.label(text="Click a drawing, then G / R", icon="INFO")
        row = lay.row()
        row.prop(arm.data, "pose_position", expand=True)
        row.prop(context.space_data.overlay, "show_bones", text="Show rig")
        ob = context.object
        if context.mode == "OBJECT" and ob and ob.name in S["pieces"]:
            box = lay.box()
            box.label(text=ob.name.split(".", 1)[-1], icon="IMAGE_DATA")
            row = box.row(align=True)
            row.prop(ob, "delta_scale", index=0, text="Size X")
            row.prop(ob, "delta_scale", index=2, text="Size Z")
            row = box.row(align=True)
            row.operator("cutout.depth", text="To front", icon="TRIA_UP_BAR").step = 2
            row.operator("cutout.depth", text="Forward", icon="TRIA_UP").step = 1
            row.operator("cutout.depth", text="Back", icon="TRIA_DOWN").step = -1
            row.operator("cutout.depth", text="To back", icon="TRIA_DOWN_BAR").step = -2
            box.operator("cutout.reset", text="Reset this piece").what = "PIECE"
        elif context.mode == "POSE" and context.active_pose_bone:
            box = lay.box()
            box.label(text=context.active_pose_bone.name, icon="BONE_DATA")
            box.operator("cutout.reset", text="Reset this bone's tweaks").what = "BONE"
            act = context.active_object.animation_data.action if context.active_object.animation_data else None
            stepped = act and any(m.type == "STEPPED" for fc in adjust.channelbag(context.active_object).fcurves
                                  for m in fc.modifiers)
            if stepped and context.scene.frame_current % 2 == 0:
                box.label(text="Even frame: key odd frames", icon="ERROR")
        lay.operator("cutout.reset", text="Reset this clip's tweaks").what = "CLIP"
        col = lay.column(align=True)
        col.scale_y = 1.4
        col.operator("cutout.save", icon="FILE_REFRESH")
        lay.operator("cutout.discard", icon="LOOP_BACK")
        if S["stale"]:
            lay.label(text="PNG changed: Save & rebuild to update the .blend", icon="INFO")
        if S["status"]:
            lay.label(text=S["status"])


CLASSES = (CUTOUT_OT_clip, CUTOUT_OT_edit, CUTOUT_OT_depth, CUTOUT_OT_save, CUTOUT_OT_discard, CUTOUT_OT_reset, CUTOUT_PT_live)


def register():
    for c in CLASSES:
        bpy.utils.register_class(c)
    bpy.app.handlers.load_post.append(on_load)
    bpy.app.timers.register(tick, first_interval=0.5, persistent=True)
    on_load()


if __name__ == "__main__":
    sys.modules["cutout_live"] = sys.modules[__name__]  # reachable from Blender's Python console: import cutout_live
    register()
