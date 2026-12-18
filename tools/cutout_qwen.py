"""Draw a colour image with Qwen Image 3.0 on Alibaba Model Studio, for the 2D cutout rigs (rules/art/characters/cutout/).

Unlike tools/gen_art.py, the result keeps its colour. At most 3 reference images.

    .venv/bin/python tools/cutout_qwen.py --prompt prompt.txt --neg "text, labels" --ref a.png --ref b.png \
        --size 1728*2368 --out out.png [--count 2]
"""
import argparse
import json
import sys
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from gen_art import MS_API, key, ref_url  # noqa: E402


def draw(prompt, refs, neg, size, count):
    body = {"model": "qwen-image-3.0",
            "input": {"messages": [{"role": "user", "content": [{"image": ref_url(r)} for r in refs] + [{"text": prompt}]}]},
            "parameters": {"size": size, "n": count, "negative_prompt": neg, "prompt_extend": False, "watermark": False}}
    req = urllib.request.Request(key("MODELSTUDIO_URL", MS_API), method="POST", data=json.dumps(body).encode(),
                                 headers={"Authorization": f"Bearer {key('DASHSCOPE_API_KEY')}",
                                          "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=400) as r:
            out = json.load(r)
    except urllib.error.HTTPError as e:
        raise SystemExit(f"Model Studio: HTTP {e.code} {e.read().decode(errors='replace')}")
    if "output" not in out:
        raise SystemExit(f"Model Studio {out.get('code')}: {out.get('message')}")
    return [c["image"] for ch in out["output"]["choices"] for c in ch["message"]["content"] if "image" in c]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--prompt", required=True, help="text file holding the prompt")
    ap.add_argument("--neg", default="")
    ap.add_argument("--ref", action="append", default=[])
    ap.add_argument("--size", default="1728*2368")
    ap.add_argument("--count", type=int, default=1)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    if len(a.ref) > 3:
        raise SystemExit("Model Studio takes 3 images at most")
    urls = draw(Path(a.prompt).read_text().strip(), a.ref, a.neg, a.size, a.count)
    out = Path(a.out)
    for i, u in enumerate(urls):
        p = out if len(urls) == 1 else out.with_stem(f"{out.stem}-{i + 1}")
        urllib.request.urlretrieve(u, p)
        print(p)


if __name__ == "__main__":
    main()
