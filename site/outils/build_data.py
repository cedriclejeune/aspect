"""Build the manual's data from the Porteurs/Bearers repo, in one language.
Usage: python3 build_data.py /path/to/aspect /path/to/site fr|en
Writes site/data/<lang>/ (rules, glossary, cards) plus shared art, symbols and figures. Reads the repo only."""
import html, json, re, sys, subprocess
from pathlib import Path

REPO, SITE, LANG = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3]
sys.path[:0] = [str(REPO / "tools"), str(REPO / "cards")]

import markdown
import build_pdf as bp
import illustrations as ill
import i18n_fr

FR = LANG == "fr"
if FR:
    bp.use_french()
DATA = SITE / "data" / LANG
DATA.mkdir(parents=True, exist_ok=True)

def fig_file(m):
    """Figures point at local files: copy each into site/fig/ and link it relatively."""
    from PIL import Image
    src = Path(m.group(0)[len("file://"):])
    out = SITE / "fig" / (src.parent.name + "-" + src.name)
    out.parent.mkdir(exist_ok=True)
    if not out.exists():
        if src.suffix == ".png":
            im = Image.open(src); im.thumbnail((128, 128)); im.save(out, optimize=True)
        else:
            out.write_bytes(src.read_bytes())
    return "fig/" + out.name

# ---------- Rules books ----------
def book(src, figures):
    md = (REPO / "rules" / src).read_text(encoding="utf-8")
    md = "## 1. " + md.split("## 1. ", 1)[1]
    if FR:
        md = bp.french_spaces(md)
    md = re.sub(r"^(>.*)\n(?=>)", r"\1\n>\n", md, flags=re.M)
    md = re.sub(r"^(>.*)\n\n(?=>)", r"\1\n\n<div></div>\n\n", md, flags=re.M)
    md = re.sub(r"^([^\s\-|>#].*)\n(?=(?:- |\d+\. ))", r"\1\n\n", md, flags=re.M)
    md = re.sub(r"^ {2,3}- ", "    - ", md, flags=re.M)
    body = markdown.markdown(md, extensions=["tables", "sane_lists"])
    toc = []

    def heading(m):
        level, text = m.group(1), m.group(2)
        hid = "r-" + bp.slug(text)
        out = f'<h{level} id="{hid}">{text}</h{level}>'
        plain = html.unescape(re.sub(r"<[^>]+>", "", text))
        if level in "23":
            toc.append({"id": hid, "t": plain, "l": int(level)})
        for key in figures:
            if plain.startswith(key):
                out += bp.figure(key)
        return out

    body = re.sub(r"<h([234])>(.*?)</h\1>", heading, body)
    body = re.sub(r"<!-- figure: (.+?) -->", lambda m: bp.figure(m.group(1)), body)
    body = re.sub(r"<!--.*?-->", "", body)
    body = bp.classify_blockquotes(body)
    body = bp.inline_symbols(body)
    body = body.replace("<table>", '<div class="tbl"><table>').replace("</table>", "</table></div>")
    body = re.sub(r'file://[^"\')]+', fig_file, body)
    return body, toc

books = {}
SRC = {"fr": [("joueurs", "fr/JOUEURS.md", bp.FIGURES), ("mj", "fr/MJ.md", {})],
       "en": [("joueurs", "PLAYERS.md", bp.FIGURES), ("mj", "GM.md", {})]}[LANG]
for key, src, figs in SRC:
    body, toc = book(src, figs)
    books[key] = toc
    (DATA / f"{key}.html").write_text(body, encoding="utf-8")
    print(LANG, key, len(body), "chars,", len(toc), "headings")

# ---------- Glossary ----------
def parse_glossary(path):
    gl, cat = [], ""
    lines = path.read_text(encoding="utf-8").splitlines()
    i = 0
    while i < len(lines):
        ln = lines[i]
        if ln.startswith("### "):
            cat = ln[4:].strip()
        m = re.match(r"^\*\*(.+?)\*\*\s*:\s*$", ln)
        if m:
            term, j, defn, avoid = m.group(1), i + 1, [], ""
            while j < len(lines) and lines[j].strip() and not lines[j].startswith("**"):
                if re.match(r"^_(À éviter|Avoid)_", lines[j]):
                    avoid = lines[j]
                else:
                    defn.append(lines[j].strip())
                j += 1
            en = re.search(r"\(EN\s*:\s*([^)]+)\)", avoid)
            gl.append({"t": term, "d": " ".join(defn), "c": cat, "alt": en.group(1).strip() if en else ""})
            i = j
            continue
        i += 1
    return gl

gl_fr = parse_glossary(REPO / "rules/fr/GLOSSAIRE.md")
if FR:
    gl = gl_fr
else:
    gl = parse_glossary(REPO / "GLOSSARY.md")
    back = {norm.lower(): g["t"] for g in gl_fr for norm in [g["alt"]] if norm}
    for g in gl:  # the French name, read back from the French glossary
        g["alt"] = back.get(g["t"].lower(), "")
(DATA / "glossaire.json").write_text(json.dumps(gl, ensure_ascii=False), encoding="utf-8")
print(LANG, "glossary", len(gl))

# ---------- Cards ----------
import export_sim
bs, foes = export_sim.bs, export_sim.foes
foe_built = export_sim.build()["foes"]
import build_cards as bc

# Language-neutral facts, read from the English data before any translation.
facts = {}
for i, c in enumerate(bs.CARDS + bs.WOUNDS):
    key = c.get("key", c["name"])
    cid = c.get("id") or f"WD-{i - len(bs.CARDS) + 1:02d}"
    atk = c.get("atk")
    facts[id(c)] = {"id": cid, "tk": c["kw"].split(" · ")[0], "two": bool(atk and atk.get("twoHanded")),
                    "abil": list(atk["abil"]) if atk else []}
for d in bs.DECKS:
    cov = d["cover"]
    t = " ".join(cov["text"]).replace("**", "")
    sp = re.search(r"Spell points: \+(\d+)", t); ar = re.search(r"Resolve: \+(\d+)", t)
    sa = re.search(r"(?:Spell attack|Attack): (INT|WIL) \+ (\d+)", t)
    facts[("deck", cov["id"])] = {"sp": int(sp.group(1)) if sp else 0, "ar": int(ar.group(1)) if ar else 0,
                                 "satk": [sa.group(1), int(sa.group(2))] if sa else None}
foe_keys = [f["name"] for f in foes.FOES]
foe_carries = [list(f["carries"]) for f in foes.FOES]
en_names = {id(c): c["name"] for c in bs.CARDS + bs.WOUNDS}

if FR:
    import fr
    fr.localize(bs, foes)

ART = REPO / "rules" / "art"
art_needed = {}
def art_for(key, kind):
    p = bc.drawing(key, kind)
    if p:
        name = p.stem.replace("'", "") + ".jpg"
        art_needed[name] = p
        return "art/" + name
    return ""

def clean(s):
    return str(s).replace("**", "").replace("*", "")

STRIP = ["STR", "DEX", "INT", "WIL", "STRd", "DEXd", "INTd", "WILd", "HP", "SPD"]
def strip_of(c):
    out = {}
    for k in STRIP:
        v = str(c["strip"].get(k, "")).replace("−", "-")
        if k == "SPD" and v and FR:
            v = i18n_fr.signed_feet(v)
        out[k] = v
    return out

cards = []
for c in bs.CARDS + bs.WOUNDS:
    f = facts[id(c)]
    kw = c["kw"].split(" · ")
    atk = c.get("atk")
    deck = facts.get(("deck", f["id"]), {})
    key = c.get("key", en_names[id(c)])
    cards.append({
        "id": f["id"], "n": c["name"], "en": key, "type": kw[0], "tk": f["tk"], "rank": c["rank"],
        "group": c["group"], "kind": c.get("kind", ""), "sym": list(c["sym"]), "copies": c["copies"], "strip": strip_of(c),
        "hit": f"+{atk['hit']}" if atk else "", "dmg": (atk["dice"] + (f" / {atk['two']}" if atk["two"] else "")) if atk else "",
        "two": f["two"], "abil": f["abil"], **({k: deck[k] for k in ("sp", "ar", "satk") if deck.get(k)}),
        "kw": " · ".join(kw[1:]), "text": clean(" ".join(c["text"])), "lore": c.get("lore", ""),
        "art": art_for(key, c.get("kind", "")),
    })

powers = []
for d in bs.DECKS:
    for p in d["cards"]:
        powers.append({"deck_id": d["cover"]["id"], "deck": d["cover"]["name"], "n": p["name"], "en": p.get("key", p["name"]),
                       "kind": p["level"], "cost": p["cost"], "kw": p["kw"], "text": clean(" ".join(p["text"])),
                       "art": art_for(p.get("key", p["name"]), "deck")})

by_key = {c["en"]: c for c in cards}
foe_rows = []
for f, src, key, carries in zip(foe_built, foes.FOES, foe_keys, foe_carries):
    b, t = f["body"], f["totals"]
    p = ART / f"{bc.slug(key)}.png"
    art = ""
    if p.exists():
        art = "art/" + p.stem + ".jpg"; art_needed[p.stem + ".jpg"] = p
    tags = (["boss"] if f["boss"] else []) + (["leader"] if f["leader"] else [])
    foe_rows.append({
        "n": fr.NAMES.get(key, key) if FR else key, "en": key,
        "size": fr.KEYWORDS.get(b["size"], b["size"]) if FR else b["size"], "sk": b["size"], "tags": tags,
        "senses": (fr.keyword(src["senses"]) if FR else src["senses"]) if src["senses"] else "",
        "totals": {k: (i18n_fr.feet(t[k]) if (k == "SPD" and FR) else t[k]) for k in STRIP},
        "carries": [{"n": by_key[n]["n"], "id": by_key[n]["id"]} for n in carries if n in by_key],
        "own": clean(" ".join(src["own"])), "art": art,
    })

(DATA / "cartes.json").write_text(json.dumps({"cards": cards, "powers": powers, "foes": foe_rows}, ensure_ascii=False), encoding="utf-8")
print(LANG, "cards", len(cards), "powers", len(powers), "foes", len(foe_rows))

# ---------- Shared art, symbols ----------
from PIL import Image
(SITE / "art").mkdir(exist_ok=True)
for name, p in art_needed.items():
    out = SITE / "art" / name
    if not out.exists():
        im = Image.open(p).convert("L"); im.thumbnail((420, 576)); im.save(out, "JPEG", quality=70, optimize=True)
(SITE / "symbols").mkdir(exist_ok=True)
for name, (k, shield) in bp.SYMBOLS.items():
    (SITE / "symbols" / f"{name}.svg").write_text(ill.stat_symbol(k, shield), encoding="utf-8")

git = lambda *a: subprocess.run(["git", "-C", str(REPO), *a], capture_output=True, text=True).stdout.strip()
(DATA / "meta.json").write_text(json.dumps({"commit": git("rev-parse", "--short", "HEAD"), "date": git("log", "-1", "--format=%cs"), "books": books}, ensure_ascii=False), encoding="utf-8")
