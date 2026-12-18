"""The shore where the boat lies (shots 13, 15), run after r2.py: empties the opened scene, builds sky, beach, water, boat.
ground(x): the shingle's height; stern_x(shift); boat_moves(shift(t), shake)."""
for n in [o.name for o in OB if o != cam and o.name not in LAYERS]:
    if n in OB:
        OB.remove(OB[n], do_unlink=True)
SW = 24.0
SH = SW * 1536 / 2688
sky = spr("shore.sky", "shore-sky", SW * 1.25, 0.5, 0.5)
sky.location = (5.5, 9, 4.1)
beach = spr("shore.beach", "shore", SW, 0.0, 0.0)
beach.location = (-6.5, 4, -3.2)
BOAT_W, BOAT_X, BOAT_Z = 11.0, 2.55, 0.10          # (stern where the 7.6 boat had it: Chad pushes there)
TILT = 5.0
boat = spr("shore.boat", "boat", BOAT_W, 0.5, 0.0)
SLOPE = math.tan(math.radians(TILT))


def ground(x):
    return 0.10 + (x - 8.0) * SLOPE if x < 8 else 0.10


def stern_x(shift):
    return BOAT_X + 0.5 * BOAT_W * 0.97 - shift


def boat_moves(shift, shake=(), float_=lambda t: 0):
    def fn(t):
        s = shift(t)
        a, dz = TILT, 0.0
        for t0, amp in shake:
            k = t - t0
            if 0 <= k < 14:
                a += amp * math.exp(-k / 5) * (-1) ** (k // 2)
        f = float_(t)
        a = a * (1 - f) + f * 2.5 * math.sin(t * 0.2)
        dz = f * 0.12 * math.sin(t * 0.17)
        x = BOAT_X - s
        return (x, 0, ground(x) - 0.12 + dz, a, 1)
    anim(boat, fn)
