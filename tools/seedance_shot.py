"""Send one animatic shot to Seedance 2.5 (Runway API, text_to_video) with its Blender render as reference video and
character / prop sheets as reference images. Dry run by default: prints the request and its cost; --send submits it,
polls the task and saves the video.

Usage: .venv/bin/python tools/seedance_shot.py <shot.json> [--send]
The shot file gives: video (Blender render), images (list, in order), prompt, duration, ratio, out.
Or, for image_to_video without a reference video: first (and optionally last) frame image instead of video/images.
Key: `seedance` in .env (Runway dev API).
"""
import base64, io, json, sys, time, urllib.request, urllib.error
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
API = "https://api.dev.runwayml.com/v1"
LIMIT = 5_000_000  # data-URI limit (encoded)

def key():
    for line in (ROOT / ".env").read_text().splitlines():
        k, sep, v = line.partition("=")
        if sep and k.strip() == "seedance": return v.strip().strip('"\'')
    sys.exit("no `seedance` key in .env")

def image_uri(p):
    im = Image.open(p).convert("RGB"); w = 2048
    while True:
        if im.width > w: im2 = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        else: im2 = im
        buf = io.BytesIO(); im2.save(buf, "JPEG", quality=88)
        uri = "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()
        if len(uri) < LIMIT: return uri, im2.size
        w = int(w * 0.8)

def video_uri(p):
    uri = "data:video/mp4;base64," + base64.b64encode(Path(p).read_bytes()).decode()
    if len(uri) >= LIMIT: sys.exit(f"{p}: {len(uri)} bytes as a data URI, over the 5 MB limit (use /v1/uploads)")
    return uri

def call(method, path, body=None):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body else None,
                                 headers={"Authorization": f"Bearer {key()}", "X-Runway-Version": "2024-11-06", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=120) as r: return json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit(f"HTTP {e.code}: {e.read().decode(errors='replace')[:800]}")

def main():
    shot = json.loads(Path(sys.argv[1]).read_text()); send = "--send" in sys.argv
    if "first" in shot:
        frames = [{"uri": image_uri(ROOT / shot["first"])[0], "position": "first"}]
        if shot.get("last"): frames.append({"uri": image_uri(ROOT / shot["last"])[0], "position": "last"})
        body = {"model": "seedance2_5", "promptText": shot["prompt"], "promptImage": frames,
                "duration": shot["duration"], "ratio": shot["ratio"], "audio": False}
        print(f"image_to_video: {len(frames)} frames; prompt {len(shot['prompt'])} chars; estimate {20*shot['duration']} credits at 480p")
        return run(shot, body, "/image_to_video", send)
    refs = []
    for p in shot["images"]:
        uri, size = image_uri(ROOT / p); refs.append({"uri": uri}); print(f"image {len(refs)}: {p} -> {size[0]}x{size[1]} JPEG, {len(uri)/1e6:.2f} MB")
    vid = video_uri(ROOT / shot["video"]); print(f"video: {shot['video']}, {len(vid)/1e6:.2f} MB as data URI")
    body = {"model": "seedance2_5", "promptText": shot["prompt"], "references": refs,
            "referenceVideos": [{"type": "video", "uri": vid}], "duration": shot["duration"], "ratio": shot["ratio"], "audio": False}
    out_s = shot["duration"]; in_s = shot.get("video_seconds", shot["duration"])
    print(f"prompt: {len(shot['prompt'])} chars; estimate {20*out_s + 10*in_s} credits at 480p")
    return run(shot, body, "/text_to_video", send)

def run(shot, body, endpoint, send):
    if not send:
        print("dry run: nothing sent (add --send)"); return
    task = call("POST", endpoint, body); tid = task["id"]; print("task", tid, "estimated", task.get("estimatedCost"))
    while True:
        time.sleep(8); t = call("GET", f"/tasks/{tid}"); print(t["status"], t.get("progress"), flush=True)
        if t["status"] in ("SUCCEEDED", "FAILED", "CANCELLED"): break
    if t["status"] != "SUCCEEDED": sys.exit(f"{t['status']}: {t.get('failure')} {t.get('failureCode')}")
    out = ROOT / shot["out"]; out.parent.mkdir(parents=True, exist_ok=True); urllib.request.urlretrieve(t["output"][0], out)
    print("saved", out, "cost", t.get("cost"))

if __name__ == "__main__":
    main()
