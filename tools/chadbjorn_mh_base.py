import bpy, sys, os, zipfile
from bl_ext.user_default.mpfb.services import HumanService, LocationService, AssetService, TargetService
OUT = sys.argv[sys.argv.index("--") + 1]
if not AssetService.system_assets_pack_is_installed():
    with zipfile.ZipFile("/home/cedric/Documents/DnD_Ced/build/dl/mhsys/sys.zip") as z:
        z.extractall(LocationService.get_user_data())
    AssetService.update_all_asset_lists()
print("PACK", AssetService.system_assets_pack_is_installed(), LocationService.get_user_data())
bpy.ops.wm.read_factory_settings(use_empty=True)
macro = TargetService.get_default_macro_info_dict()
macro.update(gender=1.0, age=0.28, muscle=0.30, weight=0.18, proportions=0.75, height=0.82)
macro["race"] = {"asian": 0.0, "caucasian": 1.0, "african": 0.0}
h = HumanService.create_human(macro_detail_dict=macro)
h.name = "Chadbjorn"
TD = LocationService.get_mpfb_data("targets")
FACE = {
    "head/head-rectangular": 0.45, "head/head-scale-vert-incr": 0.35, "head/head-scale-horiz-decr": 0.25,
    "head/head-fat-decr": 0.8, "head/head-age-incr": 0.25,
    "cheek/l-cheek-volume-decr": 0.9, "cheek/r-cheek-volume-decr": 0.9,
    "cheek/l-cheek-bones-incr": 0.8, "cheek/r-cheek-bones-incr": 0.8,
    "cheek/l-cheek-inner-decr": 0.6, "cheek/r-cheek-inner-decr": 0.6,
    "chin/chin-cleft-incr": 0.9, "chin/chin-prominent-incr": 0.5, "chin/chin-bones-incr": 0.8,
    "chin/chin-width-incr": 0.35, "chin/chin-height-incr": 0.35,
    "mouth/mouth-trans-forward": 0.8, "mouth/mouth-upperlip-volume-incr": 0.6, "mouth/mouth-lowerlip-volume-incr": 0.5,
    "mouth/mouth-scale-horiz-decr": 0.55, "mouth/mouth-upperlip-middle-up": 0.3,
    "nose/nose-hump-decr": 0.6, "nose/nose-scale-vert-incr": 0.25, "nose/nose-point-width-decr": 0.3,
    "eyebrows/eyebrows-trans-forward": 0.7, "eyebrows/eyebrows-angle-down": 0.3,
    "neck/measure-neck-circ-decr": 0.5, "neck/neck-scale-vert-incr": 0.5,
}
for t, w in FACE.items():
    TargetService.load_target(h, os.path.join(TD, t + ".target.gz"), weight=w)
rig = HumanService.add_builtin_rig(h, "game_engine")
def find(frag, sub):
    p = AssetService.find_asset_absolute_path(frag, sub); print("ASSET", frag, p); return p
HumanService.set_character_skin(find("young_caucasian_male/young_caucasian_male.mhmat", "skins"), h)
for frag, sub, typ in (("high-poly/high-poly.mhclo", "eyes", "Eyes"), ("eyebrow001/eyebrow001.mhclo", "eyebrows", "Eyebrows"),
                       ("eyelashes01/eyelashes01.mhclo", "eyelashes", "Eyelashes"), ("teeth_base/teeth_base.mhclo", "teeth", "Teeth")):
    p = find(frag, sub)
    if p:
        HumanService.add_mhclo_asset(p, h, asset_type=typ)
hb = rig.data.bones["head"]; print("HEADZ", (rig.matrix_world @ hb.head_local).z, (rig.matrix_world @ hb.tail_local).z)
TargetService.bake_targets(h)
dims = h.dimensions; print("DIMS", tuple(dims))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "mh_base.blend"))
