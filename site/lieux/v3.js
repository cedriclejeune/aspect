/* ============ 2.5D view (three.js): the flat map becomes the ground, tall things stand up ============ */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { mergeVertices, mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { buildModel, MODELLED, EXTRA_HGT, seeded, extraDetail } from "./models.js";

// Heights in feet. Anything not listed stays flat and is painted into the ground.
const HGT = { ...HEIGHT_FT };
const SIDE = {
  wall: "#6f675c", lowwall: "#9c937f", fence: "#6e5232", building: "#a8946f", tent: "#c2ae80", bush: "#5f6b3f", rock: "#8f887b",
  rubble: "#998f7c", cliff: "#857a66", pillar: "#867d6e", table: "#7d5f3b", crate: "#97764a", barrel: "#80603a", hay: "#c4ad62",
  cart: "#7f6140", log: "#6d5438", boat: "#7f6140",
};
for (const k in HGT) HGT[k] = +(HGT[k] * .6).toFixed(2);   // diorama scale: tall enough to read, low enough not to hide the board
Object.assign(HGT, EXTRA_HGT);                                // flat on the rules map, standing a little in 3D
const tall = k => k in HGT || !!KINDS[k]?.unit;
window.TALL3D = tall;

const box = document.getElementById("map3d");
let renderer, scene, camera, controls, pivot, world, ground, groundTex, groundCanvas, itemsRoot, selLine, sun, hemi;
let overlay, ovTex, rulesKeyNow = "";
const ovCanvas = document.createElement("canvas");
const groups = new Map();          // item id -> { g, sig, h }
const texCache = new Map();
const fires = [];
const cards = [], flames = [], glows = [], lamps = [];                 // standing paper figures: they turn to face the camera
let moveRoot, shadowSway = { x: 9, y: 9 }, orbiting = false, PR = 1;
let sway = { x: 0, y: 0, tx: 0, ty: 0 }, fitKey = "", groundKey = "", groundBusy = false, groundAgain = false, running = false;

function tex(url) {
  if (!texCache.has(url)) {
    const t = new THREE.TextureLoader().load(url, () => kick());
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    texCache.set(url, t);
  }
  return texCache.get(url);
}
function artURL(k) {
  const d = KINDS[k];
  if (d.art) return `forts/${d.art}.webp`;
  return SPRITES.has(k) ? `sprites/${k}.webp` : null;
}

function init() {
  renderer = new THREE.WebGLRenderer({ antialias: true });
  PR = Math.min(devicePixelRatio, 1.5); renderer.setPixelRatio(PR);
  renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  box.appendChild(renderer.domElement);
  scene = new THREE.Scene();
  scene.background = new THREE.Color("#dccfb2");
  scene.fog = new THREE.Fog("#dccfb2", 1e5, 2e5);                 // no haze on the map unless Mist is chosen in the weather menu
  camera = new THREE.PerspectiveCamera(35, 1, 1, 2000);
  hemi = new THREE.HemisphereLight("#f6e7c8", "#3d3a2c", 1.15); scene.add(hemi);
  sun = new THREE.DirectionalLight("#ffe0b0", 2.1);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  pivot = new THREE.Group(); world = new THREE.Group(); pivot.add(world); scene.add(pivot);
  // the table under the map
  table = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ color: "#b9a888", roughness: 1 }));
  table.rotation.x = -Math.PI / 2; table.position.y = -0.4; table.receiveShadow = true; pivot.add(table); if (THEMEP) table.material.color.set(THEMEP.table);
  groundCanvas = document.createElement("canvas");
  groundTex = new THREE.CanvasTexture(groundCanvas); groundTex.colorSpace = THREE.SRGBColorSpace; groundTex.anisotropy = 8;
  ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; world.add(ground);
  // the rules overlay and painted patches: a thin sheet just above the ground, with a small texture of its own
  ovTex = new THREE.CanvasTexture(ovCanvas); ovTex.colorSpace = THREE.SRGBColorSpace; ovTex.generateMipmaps = false; ovTex.minFilter = THREE.LinearFilter;
  overlay = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: ovTex, roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  overlay.rotation.x = -Math.PI / 2; overlay.position.y = .02; overlay.receiveShadow = true; overlay.renderOrder = 1; world.add(overlay);
  itemsRoot = new THREE.Group(); world.add(itemsRoot);
  moveRoot = new THREE.Group(); world.add(moveRoot);
  rulerRoot = new THREE.Group(); rulerRoot.renderOrder = 8; world.add(rulerRoot);
  for (let i = 0; i < 30; i++) { const l = new THREE.PointLight("#ff9a3c", 0, 30, 1.6); l.userData.seed = Math.random() * 9; world.add(l); fires.push(l); }   // a fixed pool: adding lights later recompiles every shader
  selLine = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: "#e3953f", depthTest: false, transparent: true }));
  selLine.renderOrder = 10; selLine.visible = false; world.add(selLine);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = .08;
  // la molette : notre propre zoom, proportionnel à la distance réellement défilée (OrbitControls fait un pas fixe à chaque
  // événement, et Firefox en envoie beaucoup par cran : le zoom sautait)
  controls.enableZoom = false;
  controls.mouseButtons = { LEFT: null, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE };
  controls.touches = { ONE: null, TWO: null };      // fingers are handled by the touch layer in index.html: one finger moves things, two move, turn and zoom the map
  controls.minPolarAngle = .12; controls.maxPolarAngle = 1.2;
  controls.addEventListener("change", kick);
  // while the view turns: lower resolution; full quality once it stops
  controls.addEventListener("start", () => { orbiting = true; if (PR > 1) { renderer.setPixelRatio(1); size(); } });
  controls.addEventListener("end", () => { orbiting = false; shadowsDirty = true; kick(); if (PR > 1) { renderer.setPixelRatio(PR); size(); } });

  const cv = renderer.domElement;
  cv.style.touchAction = "none";
  cv.addEventListener("wheel", e => {
    e.preventDefault();
    const px = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1), k = Math.exp(Math.max(-120, Math.min(120, px)) * WHEEL_ZOOM);
    const off = camera.position.clone().sub(controls.target), d = Math.max(controls.minDistance, Math.min(controls.maxDistance, off.length() * k));
    camera.position.copy(controls.target).add(off.setLength(d)); controls.update(); kick();
  }, { passive: false });
  cv.addEventListener("pointerdown", down);
  cv.addEventListener("pointermove", move);
  cv.addEventListener("pointerup", up);
  cv.addEventListener("pointercancel", up);
  cv.addEventListener("pointerleave", () => { sway.tx = 0; sway.ty = 0; kick(); });
  cv.addEventListener("contextmenu", e => e.preventDefault());
  // items dragged from the list on the left
  cv.addEventListener("dragover", e => { if ([...e.dataTransfer.types].includes("text/x-kind")) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; } });
  cv.addEventListener("drop", e => { const k = e.dataTransfer.getData("text/x-kind"); if (!KINDS[k]) return; e.preventDefault(); dropKind(k, groundPt(e)); });
  new ResizeObserver(size).observe(box);
  size();
}
/* ---------- time of day: the sun crosses the sky from east to west, the moon lights the night ---------- */
let HOUR = 15, sunR = 60, playing = false, litHour = -1;
const C = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t)));
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
let rulerRoot = null, night = 0, moonOn = true, table = null, SKY = "#dccfb2", THEMEP = null;
function light(h, force) {
  HOUR = ((h % 24) + 24) % 24;
  const a = (HOUR - 6) / 12 * Math.PI, up = Math.sin(a);            // the sun: rises at 6, highest at 12, sets at 18
  const am = (HOUR - 18) / 12 * Math.PI, mup = Math.sin(am);       // the moon: rises at 18, highest at midnight
  const day = smooth(-.12, .22, up), low = 1 - smooth(.05, .55, up);
  night = 1 - day;
  const R = sunR;
  if (up > -.05) {                                                  // sunlight, warm and long near dawn and dusk
    sun.position.set(Math.cos(a) * R * 1.6, Math.max(up, .06) * R * 2.2, R * .55);
    sun.color.copy(C("#fff1d8", "#ff9d5c", low)); sun.intensity = 2.3 * smooth(-.05, .12, up);
  } else if (moonOn) {                                              // moonlight: cool, bright enough to play by, with soft long shadows
    sun.position.set(Math.cos(am) * R * 1.6, Math.max(mup, .18) * R * 2.2, R * .7);
    sun.color.set("#b4c8ff"); sun.intensity = 1 + .9 * smooth(0, .3, mup);
  } else {                                                          // no moon: a faint blue light from straight above so the table stays readable
    sun.position.set(R * .1, R * 2, R * 1.3);
    sun.color.set("#8095d2"); sun.intensity = 1.25;
  }
  const nite = moonOn ? ["#46598a", "#1a2030"] : ["#4a5c90", "#2a3352"];
  hemi.color.copy(C(nite[0], "#f6e7c8", day)); hemi.groundColor.copy(C(nite[1], "#3d3a2c", day));
  hemi.intensity = (moonOn ? 1 : 1.6) + (moonOn ? .15 : -.45) * day;
  const bg = C(C("#070b14", "#6a4f4a", smooth(-.25, 0, up) * (1 - day) + low * day * .6).getStyle(), SKY, day * (1 - low * .5));
  scene.background.copy(bg); scene.fog.color.copy(bg);
  renderer.toneMappingExposure = .9 + .15 * day;
  { const a = L.atmo || {}; if (a.rain || a.lightning) { sun.intensity *= .45; hemi.intensity *= .8; scene.background.lerp(new THREE.Color("#5d6670"), .45); scene.fog.color.copy(scene.background); }
    else if (a.mist || a.snow) { sun.intensity *= .7; scene.background.lerp(new THREE.Color("#d9dde0"), .35); scene.fog.color.copy(scene.background); } }
  if (force || Math.abs(HOUR - litHour) > .08) { litHour = HOUR; shadowsDirty = true; }
  setGlow();
  kick();
}
// lamplit windows: invisible by day, warm from dusk, full at night
function setGlow() {
  const k = smooth(.15, .7, night);
  for (const o of glows) o.material.opacity = L.items.find(i => i.id === o.userData.of)?.lightsOff ? 0 : k * o.userData.glow;
  for (const l of fires) if (l.userData.house) l.intensity = 14 * k;
}
function size() {
  const w = box.clientWidth, h = box.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); kick();
}
function fit(force) {
  const key = L.w + "x" + L.h;
  if (!force && key === fitKey) return;
  fitKey = key;
  world.position.set(-L.w / 2, 0, -L.h / 2);
  const span = Math.max(L.w, L.h * camera.aspect * .9, 30);
  const d = span / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / camera.aspect * 1.18 + 10;
  const p = .78;                                 // tilt from straight down, radians
  camera.position.set(0, d * Math.cos(p), d * Math.sin(p));
  controls.target.set(0, 0, 0); controls.maxDistance = d * 3; controls.minDistance = 12; controls.update();
  const r = Math.max(L.w, L.h) * .75 + 10;
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: r * 6 });
  sun.shadow.camera.updateProjectionMatrix();
  sunR = r; sun.target.position.set(0, 0, 0); light(HOUR, true);
}

/* ---------- the ground: the same drawing as the flat map, minus everything that stands up ---------- */
const dataURLs = new Map();
async function asData(url) {
  if (dataURLs.has(url)) return dataURLs.get(url);
  const p = fetch(url).then(r => r.blob()).then(b => new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); })).catch(() => url);
  dataURLs.set(url, p); return p;
}
async function inlineArt(svgText) {             // pictures inside an SVG drawn onto a canvas must come as data
  const urls = [...new Set([...svgText.matchAll(/href="((?:sprites|forts|tiles)\/[^"]+)"/g)].map(m => m[1]))];
  const datas = await Promise.all(urls.map(asData));
  urls.forEach((u, i) => { svgText = svgText.split(`href="${u}"`).join(`href="${datas[i]}"`); });
  return svgText;
}
async function paintGround(svgText) {
  svgText = await inlineArt(svgText);
  const W = L.w * S + 24, H = L.h * S + 24, k = Math.min(3, 4096 / Math.max(W, H));
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="-12 -12 ${W} ${H}" width="${Math.round(W * k)}" height="${Math.round(H * k)}">${svgText}</svg>`;
  const img = new Image();
  const url = URL.createObjectURL(new Blob([doc], { type: "image/svg+xml" }));
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; }).catch(() => null);
  URL.revokeObjectURL(url);
  if (!img.naturalWidth) return;
  const cw = Math.round(W * k), ch = Math.round(H * k);
  if (groundCanvas.width !== cw || groundCanvas.height !== ch) {
    groundCanvas.width = cw; groundCanvas.height = ch;
    groundTex.dispose(); groundTex = new THREE.CanvasTexture(groundCanvas); groundTex.colorSpace = THREE.SRGBColorSpace; groundTex.anisotropy = 8;
    ground.material.map = groundTex; ground.material.needsUpdate = true;
  }
  // un canevas en mémoire (willReadFrequently) : Firefox n'arrive pas toujours à envoyer un grand canevas accéléré à WebGL
  // (« texSubImage: Failed to map source surface ») et le sol reste noir
  groundCanvas.getContext("2d", { willReadFrequently: true }).drawImage(img, 0, 0, cw, ch);
  groundTex.needsUpdate = true;
  ground.scale.set(W / S, H / S, 1); ground.position.set(L.w / 2, terraBase, L.h / 2);
  shadowsDirty = true; kick();
}
function composeGround() {
  if (!overlay || !window.rulesKey) return;
  const key = rulesKey();
  if (key === rulesKeyNow) return;
  rulesKeyNow = key;
  const W = L.w * S + 24, H = L.h * S + 24, k = Math.min(1.5, 2048 / Math.max(W, H)), cw = Math.round(W * k), ch = Math.round(H * k);
  if (ovCanvas.width !== cw || ovCanvas.height !== ch) {
    ovCanvas.width = cw; ovCanvas.height = ch;
    ovTex.dispose(); ovTex = new THREE.CanvasTexture(ovCanvas); ovTex.colorSpace = THREE.SRGBColorSpace; ovTex.generateMipmaps = false; ovTex.minFilter = THREE.LinearFilter;
    overlay.material.map = ovTex; overlay.material.needsUpdate = true;
  }
  const x = ovCanvas.getContext("2d", { willReadFrequently: true }); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cw, ch);
  drawRules(x, k);
  overlay.scale.set(W / S, H / S, 1); overlay.position.x = L.w / 2; overlay.position.z = L.h / 2;
  ovTex.needsUpdate = true; kick();
}
// at most about eight redraws a second while something is dragged, and always one at the end
let composeQ = 0, composeLast = 0;
const composeSoon = () => {
  if (composeQ) return;
  const wait = Math.max(0, 120 - (performance.now() - composeLast));
  composeQ = setTimeout(() => requestAnimationFrame(() => { composeQ = 0; composeLast = performance.now(); composeGround(); }), wait);
};
/* what the ground picture is made of: its size, ground, grid, the drawings switch and every element that lies flat on it */
function groundSig() {
  return JSON.stringify([L.w, L.h, L.ground, GRID, ART, window.LIFTED, L.items.filter(it => !tall(it.kind))], (k, v) => k === "label" ? undefined : v);
}
async function groundLoop() {
  if (groundBusy) { groundAgain = true; return; }
  groundBusy = true;
  do { groundAgain = false; await paintGround(buildMap(true, true).o); } while (groundAgain);
  groundBusy = false;
  if (LIFT?.down) dropLift();                 // the ground now holds the item where it was put down
}

/* ---------- an item of the ground being dragged: it leaves the ground picture (repainted once, without it)
   and rides on a little plane of its own that follows the pointer; it goes back into the ground on the drop ---------- */
let LIFT = null;                              // { id, g, down }
function liftItem(it) {
  if (LIFT && LIFT.id !== it.id) dropLift();
  if (LIFT?.down) { LIFT.down = false; window.LIFTED = it.id; groundKey = ""; groundLoop(); }     // picked up again before the ground was repainted
  if (!LIFT) {
    LIFT = { id: it.id, g: new THREE.Group(), down: false }; window.LIFTED = it.id;
    LIFT.g.renderOrder = 6; world.add(LIFT.g);
    groundKey = ""; groundLoop();                // the ground without it; the drop repaints it in its new place
    const L0 = LIFT, { body } = drawItem(it), w = it.w * S, h = it.h * S, m = Math.max(w, h) * .25 + 20, W = w + 2 * m, H = h + 2 * m, k = Math.min(3, 2048 / Math.max(W, H));
    inlineArt(DEFS + body).then(svg => {
      const img = new Image(), url = URL.createObjectURL(new Blob([`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${-W / 2} ${-H / 2} ${W} ${H}" width="${Math.round(W * k)}" height="${Math.round(H * k)}">${svg}</svg>`], { type: "image/svg+xml" }));
      img.onload = () => {
        URL.revokeObjectURL(url); if (LIFT !== L0) return;
        const c = document.createElement("canvas"); c.width = Math.round(W * k); c.height = Math.round(H * k); c.getContext("2d", { willReadFrequently: true }).drawImage(img, 0, 0, c.width, c.height);
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
        const p = new THREE.Mesh(new THREE.PlaneGeometry(W / S, H / S), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
        p.rotation.x = -Math.PI / 2; p.renderOrder = 6; L0.g.add(p); kick();
      };
      img.onerror = () => URL.revokeObjectURL(url);
      img.src = url;
    });
  }
  LIFT.g.position.set(it.x, ((it.elev || 0) + groundFt(it.x, it.y)) * .6 + .06, it.y); LIFT.g.rotation.y = -it.rot * Math.PI / 180;
}
function dropLift() {
  if (!LIFT) return;
  world.remove(LIFT.g); LIFT.g.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
  LIFT = null; window.LIFTED = null; kick();
}

/* ---------- standing things ---------- */
function shieldTex(full) {
  const c = document.createElement("canvas"); c.width = 64; c.height = 76;
  const x = c.getContext("2d"); x.translate(32, 36); x.scale(3, 3);
  const p = new Path2D("M0,-9L8,-6V0C8,6 4,9 0,11C-4,9 -8,6 -8,0V-6Z");
  x.lineWidth = 3; x.strokeStyle = "#f6efdc"; x.stroke(p);                    // a pale halo so the mark reads on dark rock and at night
  x.fillStyle = full ? "#2b1d12" : "#f6efdc"; x.fill(p); x.lineWidth = 1.4; x.strokeStyle = "#2b1d12"; x.stroke(p);
  if (!full) { x.fillStyle = "#2b1d12"; x.fill(new Path2D("M0,-9L8,-6V0C8,6 4,9 0,11Z")); }
  else { x.save(); x.scale(.62, .62); x.lineWidth = 1.8; x.strokeStyle = "#e0b45a"; x.stroke(p); x.restore(); x.fillStyle = "#e0b45a"; x.beginPath(); x.arc(0, 0, 1.9, 0, Math.PI * 2); x.fill(); }   // full cover: a solid shield with a gold rim and boss
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const SHIELD = { cover: null, full: null };
let FABRIC = null, BIGROCK = null;
function fabricTex() {                          // sand canvas: a fine weave with a few darker seams
  if (FABRIC) return FABRIC;
  const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d");
  x.fillStyle = "#d6c29a"; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 128; i += 2) { x.fillStyle = i % 4 ? "rgba(90,70,40,.07)" : "rgba(255,250,235,.08)"; x.fillRect(i, 0, 1, 128); x.fillRect(0, i, 128, 1); }
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? "80,60,35" : "250,240,215"},${Math.random() * .12})`; x.fillRect(Math.random() * 128, Math.random() * 128, 2, 1); }
  x.fillStyle = "rgba(90,66,38,.28)"; x.fillRect(0, 62, 128, 2);
  FABRIC = new THREE.CanvasTexture(c); FABRIC.colorSpace = THREE.SRGBColorSpace; FABRIC.wrapS = FABRIC.wrapT = THREE.RepeatWrapping; FABRIC.repeat.set(.25, .25); FABRIC.anisotropy = 4;
  return FABRIC;
}
function artPlane(url, w, h, y, tint) {
  const t = tex(url);
  const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: .35, roughness: 1, color: tint || "#ffffff", side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  mesh.rotation.x = -Math.PI / 2; mesh.position.y = y; mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t, alphaTest: .35 });
  return mesh;
}
function build(it) {
  const d = KINDS[it.kind], k = it.kind, hgt = it.zft != null ? +(it.zft * .6).toFixed(2) : HGT[k], w = Math.max(it.w, .5), h = Math.max(it.h, .5);
  const g = new THREE.Group(); g.userData.id = it.id;
  const url = ART ? artURL(k) : null;
  const wood = d.art && (d.art.startsWith("w") || d.art.includes("pal") || d.art === "walkway");
  const side = SIDE[k] || (d.art ? (wood ? "#5f4529" : "#6d665d") : "#8a7f6c");
  const stone = { wall: "tiles/tile-slate.jpg", lowwall: "tiles/tile-rough.jpg", cliff: "tiles/tile-rough.jpg", pillar: "tiles/tile-flaggrey.jpg" }[k]
    || (d.art && !wood ? "tiles/tile-slate.jpg" : null);
  const mat = new THREE.MeshStandardMaterial({ color: stone ? "#ffffff" : side, roughness: 1 });
  if (stone) {
    const rx = Math.max(1, Math.round(Math.max(w, h) / 10)), ry = Math.max(1, Math.round(hgt / 5)), key = stone + "@" + rx + "x" + ry;
    if (!texCache.has(key)) { const t = tex(stone).clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); if (t.image) t.needsUpdate = true; texCache.set(key, t); }
    mat.map = texCache.get(key);
  }
  if (MODELLED.has(k)) {                       // a real low-poly model (models.js)
    const fit = k === "stairs" && it.zft == null ? stairFit(it) : null;   // stairs on the relief: from the lower ground up to the higher, not buried in either
    { const base = fit ? fit.H : HGT[k] || hgt, m = buildModel(k, it, w, h, base); if (m && it.zft != null && base > 0) m.scale.y = hgt / base; if (m && fit) m.position.y = fit.dy; g.add(m); } const bb = new THREE.Box3().setFromObject(g); g.userData.top = bb.max.y;
  } else if (k === "ship") {                           // a sailing ship: an extruded hull up to the deck, mast, yard, a bellied sail, cabin and flag
    const hw = w / 2, hh = h / 2, sh = new THREE.Shape();
    sh.moveTo(-hw, -hh * .78); sh.bezierCurveTo(-hw * .5, -hh, hw * .4, -hh, hw, 0); sh.bezierCurveTo(hw * .4, hh, -hw * .5, hh, -hw, hh * .78); sh.closePath();
    const woodM = new THREE.MeshStandardMaterial({ color: "#6e4f30", roughness: 1, flatShading: true });
    const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: hgt, bevelEnabled: false, curveSegments: 10 }), woodM);
    hull.rotation.x = -Math.PI / 2; hull.castShadow = true; hull.receiveShadow = true; g.add(hull);
    const deck = new THREE.Mesh(new THREE.ShapeGeometry(sh, 10), new THREE.MeshStandardMaterial({ color: "#a7865a", roughness: 1 }));
    deck.rotation.x = -Math.PI / 2; deck.scale.set(.94, .9, 1); deck.position.y = hgt + .02; deck.receiveShadow = true; g.add(deck);
    const mx = w * .07, mastH = 30 * .6, mast = new THREE.Mesh(new THREE.CylinderGeometry(.28, .4, mastH, 8), new THREE.MeshStandardMaterial({ color: "#5a3d24", roughness: 1 }));
    mast.position.set(mx, hgt + mastH / 2, 0); mast.castShadow = true; g.add(mast);
    const yardY = hgt + mastH * .86, yard = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, h * 1.25, 6), mast.material);
    yard.rotation.x = Math.PI / 2; yard.position.set(mx, yardY, 0); yard.castShadow = true; g.add(yard);
    const canvasM = new THREE.MeshStandardMaterial({ color: "#efe3c4", roughness: .95, side: THREE.DoubleSide });
    if (it.furled) {                             // sails furled: a rolled bundle lashed under the yard, the jib rolled along its stay
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, h * 1.1, 8), canvasM);
      roll.rotation.x = Math.PI / 2; roll.position.set(mx + .15, yardY - .55, 0); roll.castShadow = true; g.add(roll);
      const a = new THREE.Vector3(mx + .4, hgt + mastH * .8, 0), bq = new THREE.Vector3(hw * .97, hgt + .9, 0);
      const jr = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, a.distanceTo(bq), 6), canvasM);
      jr.position.copy(a).add(bq).multiplyScalar(.5); jr.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), bq.clone().sub(a).normalize()); jr.castShadow = true; g.add(jr);
    } else {
      const sailH = mastH * .62, sg = new THREE.PlaneGeometry(h * 1.2, sailH, 12, 8), pos = sg.attributes.position;
      for (let i = 0; i < pos.count; i++) {        // belly the sail forward (toward the bow), most in the middle
        const u = pos.getX(i) / (h * .6), v = pos.getY(i) / (sailH / 2);
        pos.setZ(i, (1 - u * u) * (1 - v * v * .5) * h * .22);
      }
      sg.computeVertexNormals(); sg.userData.custom = 1;
      const sail = new THREE.Mesh(sg, canvasM);
      sail.rotation.y = Math.PI / 2; sail.position.set(mx + .3, yardY - sailH / 2 - .2, 0); sail.castShadow = true; sail.receiveShadow = true; g.add(sail);
      const jibG = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(mx + .4, hgt + mastH * .8, 0), new THREE.Vector3(mx + .4, hgt + 1.5, 0), new THREE.Vector3(hw * .97, hgt + .9, 0)]);
      jibG.computeVertexNormals();
      const jib = new THREE.Mesh(jibG, sail.material); jib.castShadow = true; g.add(jib);
    }
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(w * .17, hgt * .8, h * .46), woodM);
    cabin.position.set(-hw + w * .1, hgt + hgt * .4, 0); cabin.castShadow = true; cabin.receiveShadow = true; g.add(cabin);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w * .19, .3, h * .5), deck.material);
    roof.position.set(cabin.position.x, hgt + hgt * .8 + .15, 0); roof.castShadow = true; g.add(roof);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.3), new THREE.MeshStandardMaterial({ color: "#8a1c1c", roughness: 1, side: THREE.DoubleSide }));
    flag.position.set(mx - 1.2, hgt + mastH + .5, 0); g.add(flag);
  } else if (k === "drakkar") {                        // a Viking longship: low clinker hull, dragon prow, shields on the rails, oars, one striped square sail
    const hw = w / 2, hh = h / 2, NS = 44, ST = 6, rnd = seeded(it.id + "dmg");
    const beam = x => hh * Math.pow(Math.max(0, 1 - (x / hw) ** 2), .55);
    const sheer = x => hgt + 3.2 * Math.pow(Math.abs(x / hw), 6);
    const woodM = new THREE.MeshStandardMaterial({ color: "#6e4b2b", roughness: 1, flatShading: true, side: THREE.DoubleSide });
    const darkM = new THREE.MeshStandardMaterial({ color: "#3b2716", roughness: 1, flatShading: true });
    const lightM = new THREE.MeshStandardMaterial({ color: "#a8845a", roughness: 1, flatShading: true });
    const ironM = new THREE.MeshStandardMaterial({ color: "#5c5a55", roughness: .6, metalness: .4, flatShading: true });
    const ropeM = new THREE.MeshStandardMaterial({ color: "#3a2c1e", roughness: 1 });
    // clinker hull: each strake steps out a little over the one below
    const pos = [], idx = [], row = 2 * ST * 2 + 1;
    for (let i = 0; i <= NS; i++) {
      const x = -hw + w * i / NS, b = beam(x), sy = sheer(x);
      for (let j = -ST * 2; j <= ST * 2; j++) {
        const sd = Math.sign(j) || 1, a = Math.abs(j), t = Math.ceil(a / 2) / ST, lip = a % 2 ? .25 * b / hh : 0;
        const y = a === 0 ? 0 : sy * (a % 2 ? t - .5 / ST : t), z = sd * (b * Math.sin(Math.min(1, (a % 2 ? t - .5 / ST : t)) * Math.PI / 2) + lip);
        pos.push(x, y, a === 0 ? 0 : z);
      }
    }
    for (let i = 0; i < NS; i++) for (let j = 0; j < row - 1; j++) { const a = i * row + j, b2 = a + row; idx.push(a, b2, a + 1, a + 1, b2, b2 + 1); }
    const hg = new THREE.BufferGeometry(); hg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); hg.setIndex(idx); hg.computeVertexNormals(); hg.userData.custom = 1;
    const hull = new THREE.Mesh(hg, woodM); hull.castShadow = true; hull.receiveShadow = true; g.add(hull);
    const n0 = g.children.length;
    const up = new THREE.Vector3(0, 1, 0);
    const rod = (a, b, r, seg, m, r2) => { const d = new THREE.Vector3().subVectors(b, a), len = d.length(), c = new THREE.Mesh(new THREE.CylinderGeometry(r2 ?? r, r, len, seg, 1, true), m); c.position.copy(a).addScaledVector(d, .5); c.quaternion.setFromUnitVectors(up, d.normalize()); g.add(c); return c; };
    // floor boards and rowing benches
    const fl = new THREE.Shape(); for (let i = 0; i <= 30; i++) { const x = -hw * .8 + hw * 1.6 * i / 30; fl.lineTo(x, -beam(x) * .62); } for (let i = 30; i >= 0; i--) { const x = -hw * .8 + hw * 1.6 * i / 30; fl.lineTo(x, beam(x) * .62); }
    const floor = new THREE.Mesh(new THREE.ShapeGeometry(fl), lightM); floor.rotation.x = -Math.PI / 2; floor.position.y = hgt * .42; g.add(floor);
    const NO = 15, ox0 = -hw * .62, ox1 = hw * .55;
    const shieldC = ["#a8322a", "#e8d9a8", "#2f5a7a", "#d9a63a"].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .9, flatShading: true }));
    for (let i = 0; i < NO; i++) {
      const x = ox0 + (ox1 - ox0) * i / (NO - 1), b = beam(x), sy = sheer(x);
      if (!it.noBench) { const bench = new THREE.Mesh(new THREE.BoxGeometry(1, .35, b * 1.7), lightM); bench.position.set(x - .6, hgt * .72, 0); g.add(bench); }
      for (const sd of [-1, 1]) {
        if (!it.noBench) { const chest = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1, 1.8), darkM); chest.position.set(x - .6, hgt * .42 + .5, sd * b * .45); g.add(chest); }
        const lost = it.dmgShields && rnd() < .6, shM = shieldC[(i + (sd > 0 ? 1 : 0)) % 4];
        if (!lost) {
          const tilt = it.dmgShields ? (rnd() - .5) * .9 : 0;              // the ones left hang crooked
          const sh = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, .18, 12), shM);
          sh.rotation.set(Math.PI / 2, 0, tilt); sh.position.set(x + .9, sy - .55 - Math.abs(tilt) * .6, sd * (b + .45)); g.add(sh);
          const boss = new THREE.Mesh(new THREE.SphereGeometry(.32, 6, 4), ironM); boss.position.set(x + .9, sy - .55 - Math.abs(tilt) * .6, sd * (b + .58)); g.add(boss);
          const rim = new THREE.Mesh(new THREE.TorusGeometry(1.35, .09, 4, 12), darkM); rim.position.set(x + .9, sy - .55 - Math.abs(tilt) * .6, sd * (b + .5)); rim.rotation.z = tilt; g.add(rim);
        } else if (rnd() < .5) {                                         // knocked off: some lie in the bilge, others float alongside
          const inBoat = rnd() < .5, fs = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, .18, 12), shM);
          fs.rotation.set((rnd() - .5) * .5, rnd() * 3, (rnd() - .5) * .5);
          fs.position.set(x + (rnd() - .5) * 2, inBoat ? hgt * .42 + .3 : .15, inBoat ? sd * b * (.2 + rnd() * .3) : sd * (b + 2 + rnd() * 5)); g.add(fs);
        }
        if (it.noOars) { /* no oars */ } else if (!it.furled) {                                           // oars out when under way; shipped along the benches when the sail is furled
          const a = new THREE.Vector3(x - .2, sy + .3, sd * (b - .6)), e = new THREE.Vector3(x - 2.2, -.3, sd * (b + h * .75));
          rod(a, e, .12, 5, lightM);
          const blade = new THREE.Mesh(new THREE.BoxGeometry(.9, .12, 2.6), lightM); blade.position.copy(e); blade.lookAt(a); blade.rotateX(Math.PI / 2); g.add(blade);
        } else { const oar = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, h * .9, 5), lightM); oar.rotation.x = Math.PI / 2; oar.position.set(x - .6, hgt * .72 + .3, sd * .6); g.add(oar); }
      }
    }
    // gunwale rail along both sheers
    for (const sd of [-1, 1]) { let prev = null; for (let i = 1; i < NS; i++) { const x = -hw + w * i / NS, p2 = new THREE.Vector3(x, sheer(x) + .1, sd * (beam(x) + .2)); if (prev) rod(prev, p2, .22, 5, darkM); prev = p2; } }
    // stem rising into a dragon head, stern post curling into a tail
    const stem = new THREE.CatmullRomCurve3([[hw - 2, sheer(hw - 2) - 1, 0], [hw + 1, hgt + 3.5, 0], [hw + 2.6, hgt + 7, 0], [hw + 2.2, hgt + 10, 0], [hw + 3.4, hgt + 12, 0]].map(v => new THREE.Vector3(...v)));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(stem, 24, .7, 7), darkM));
    if (!it.noHead) {
    const hx = hw + 3.4, hy = hgt + 12;
    const skull = new THREE.Mesh(new THREE.DodecahedronGeometry(1.25, 0), darkM); skull.position.set(hx + .4, hy + .3, 0); skull.scale.set(1.3, 1, .9); g.add(skull);
    const snout = new THREE.Mesh(new THREE.ConeGeometry(.75, 3.2, 6), darkM); snout.rotation.z = -Math.PI / 2; snout.position.set(hx + 2.6, hy - .1, 0); g.add(snout);
    const jaw = new THREE.Mesh(new THREE.ConeGeometry(.45, 2.6, 5), darkM); jaw.rotation.z = -Math.PI / 2 - .35; jaw.position.set(hx + 2.2, hy - .9, 0); g.add(jaw);
    for (const sd of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(.3, 2.2, 5), lightM); horn.rotation.z = .9; horn.rotation.x = sd * .35; horn.position.set(hx - .5, hy + 1.6, sd * .5); g.add(horn);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(.22, 6, 4), new THREE.MeshStandardMaterial({ color: "#e0b040", emissive: "#6a4a10", roughness: .6 })); eye.position.set(hx + 1.1, hy + .6, sd * .85); g.add(eye);
      const fang = new THREE.Mesh(new THREE.ConeGeometry(.12, .6, 4), lightM); fang.rotation.z = Math.PI; fang.position.set(hx + 3, hy - .5, sd * .3); g.add(fang);
    }
    for (let i = 0; i < 5; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(.25, 1.1, 4), lightM); sp.position.set(hx - 1.2 - i * .55, hy + .9 - i * 1.6, 0); sp.rotation.z = .5; g.add(sp); }   // spines down the neck
    }
    const tail = new THREE.CatmullRomCurve3([[-hw + 2, sheer(-hw + 2) - 1, 0], [-hw - 1, hgt + 3.5, 0], [-hw - 2.4, hgt + 7, 0], [-hw - 1.6, hgt + 9.6, 0], [-hw + .4, hgt + 10, 0], [-hw + .8, hgt + 8.6, 0], [-hw - .2, hgt + 8, 0]].map(v => new THREE.Vector3(...v)));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(tail, 28, .6, 7), darkM));
    // steering oar on the right side near the stern
    const so = new THREE.Vector3(-hw * .86, sheer(-hw * .86) + 1, -(beam(-hw * .86) + .6)), se = new THREE.Vector3(-hw * .93, -.4, -(beam(-hw * .86) + 1.4));
    rod(so, se, .3, 6, darkM); const sblade = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.4, .3), darkM); sblade.position.copy(se).y += .9; g.add(sblade);
    const tiller = new THREE.Mesh(new THREE.BoxGeometry(.25, .25, 3), darkM); tiller.position.set(so.x, so.y, so.z + 1.5); g.add(tiller);
    // mast, yard, rigging and the striped sail
    const mx = w * .04, fullH = 32, mastH = it.dmgMast ? fullH * .34 : fullH, mast = new THREE.Mesh(new THREE.CylinderGeometry(it.dmgMast ? .55 : .42, .7, mastH, 8), darkM);
    mast.position.set(mx, hgt * .42 + mastH / 2, 0); g.add(mast);
    if (it.dmgMast) {                                                 // snapped: splinters on the stump, the top lying across the boat and over the side
      for (let i = 0; i < 6; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(.16, .9 + rnd() * .9, 4), lightM); const a = i / 6 * Math.PI * 2; sp.position.set(mx + Math.cos(a) * .35, hgt * .42 + mastH + .35, Math.sin(a) * .35); sp.rotation.set((rnd() - .5) * .6, 0, (rnd() - .5) * .6); g.add(sp); }
      const a = new THREE.Vector3(mx - 1.2, hgt * .42 + mastH - .6, .4), e = new THREE.Vector3(mx - 11, -.6, beam(mx - 11) + 13);
      rod(a, e, .5, 8, darkM, .4);
      const yd = new THREE.Mesh(new THREE.CylinderGeometry(.28, .28, h * 1.4, 6), darkM); yd.position.set(mx - 7, .9, beam(mx - 7) + 6); yd.rotation.set(Math.PI / 2, .9, .25); g.add(yd);
      const rag = new THREE.Mesh(new THREE.PlaneGeometry(9, 6, 4, 3), new THREE.MeshStandardMaterial({ color: "#c9a8a0", roughness: 1, side: THREE.DoubleSide, flatShading: true }));
      { const rp = rag.geometry.attributes.position; for (let i = 0; i < rp.count; i++) rp.setZ(i, (rnd() - .5) * 1.4); rag.geometry.computeVertexNormals(); }
      rag.rotation.set(-Math.PI / 2 + .15, 0, .9); rag.position.set(mx - 6, .35, beam(mx - 6) + 7); g.add(rag);
      for (let j = 0; j < 4; j++) rod(new THREE.Vector3(mx - 2.5 - j * 2, hgt * .42 + mastH * .7, (j % 2 ? 1 : -1) * .3), new THREE.Vector3(mx - 3 - j * 2.4, sheer(mx) + .2 - j * .5, (j % 2 ? 1 : -1) * beam(mx) * .9), .06, 3, ropeM);   // slack rigging
    }
    const mfish = new THREE.Mesh(new THREE.BoxGeometry(5, .6, 1.4), darkM); mfish.position.set(mx, hgt * .8, 0); g.add(mfish);   // the mast fish holding it
    const top = hgt * .42 + mastH, vane = it.dmgMast ? null : new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.1, .08), new THREE.MeshStandardMaterial({ color: "#c9a24a", metalness: .5, roughness: .5 })); vane && (vane.position.set(mx - .9, top + .7, 0), g.add(vane));
    if (!it.dmgMast) for (const sd of [-1, 1]) for (let j = 0; j < 3; j++) { const ex = mx - 2 - j * 2.2; rod(new THREE.Vector3(mx, top - 1.5, 0), new THREE.Vector3(ex, sheer(ex) + .2, sd * beam(ex)), .06, 3, ropeM); }
    if (!it.dmgMast) { rod(new THREE.Vector3(mx, top - 1, 0), new THREE.Vector3(hw - 3, sheer(hw - 3) + .5, 0), .07, 3, ropeM);
    rod(new THREE.Vector3(mx, top - 1, 0), new THREE.Vector3(-hw + 4, sheer(-hw + 4) + .5, 0), .07, 3, ropeM); }
    const span = h * 1.55, yardY = top - 2.5;
    if (!it.dmgMast) {
    const yard = new THREE.Mesh(new THREE.CylinderGeometry(.28, .28, span, 6), darkM); yard.rotation.x = Math.PI / 2; yard.position.set(mx + .5, it.furled ? hgt * .42 + mastH * .55 : yardY, 0); g.add(yard);
    if (it.furled) { const roll = new THREE.Mesh(new THREE.CylinderGeometry(.75, .75, span * .92, 8), new THREE.MeshStandardMaterial({ color: "#d8c69a", roughness: 1 })); roll.rotation.x = Math.PI / 2; roll.position.set(mx + .8, yard.position.y - .9, 0); g.add(roll); }
    for (const sd of [-1, 1]) rod(new THREE.Vector3(mx + .5, yard.position.y, sd * span / 2), new THREE.Vector3(mx - 6, sheer(mx - 6) + .2, sd * beam(mx - 6)), .05, 3, ropeM);   // braces
    }
    if (it.dmgFire) {                                                 // scorched planks under the fires
      for (const fx of [-hw * .45, hw * .05, hw * .4]) { const sc = new THREE.Mesh(new THREE.CircleGeometry(beam(fx) * .7, 9), new THREE.MeshStandardMaterial({ color: "#1d1712", roughness: 1 })); sc.rotation.x = -Math.PI / 2; sc.scale.x = 1.8; sc.position.set(fx, hgt * .42 + .05, 0); g.add(sc);
        for (let i = 0; i < 3; i++) { const ember = new THREE.Mesh(new THREE.BoxGeometry(2.2, .3, .4), new THREE.MeshStandardMaterial({ color: "#2a1a10", emissive: "#a03a08", roughness: 1 })); ember.position.set(fx + (rnd() - .5) * 4, hgt * .42 + .3, (rnd() - .5) * beam(fx)); ember.rotation.y = rnd() * 3; g.add(ember); } }
    }
    const nM = g.children.length;
    {                                                                 // merge the small parts per material: a few draw calls, no dice colliders
      const byM = new Map();
      for (const o of g.children.slice(n0, nM)) { if (!o.isMesh) continue; o.updateMatrix(); const gg = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrix); if (gg.attributes.uv) gg.deleteAttribute("uv"); if (!byM.has(o.material)) byM.set(o.material, []); byM.get(o.material).push(gg); }
      for (const o of g.children.slice(n0, nM)) { g.remove(o); o.geometry.dispose(); }
      for (const [m, list] of byM) { const mm = new THREE.Mesh(mergeGeometries(list), m); mm.castShadow = true; mm.receiveShadow = true; mm.userData.noHit = true; g.add(mm); list.forEach(x => x.dispose()); }
    }
    if (it.dmgFire) {                                                 // fires: the same flickering cones as campfires and torches, a dark smoke column above each
      const fireAt = (fx, fz, s2) => { const y0 = hgt * .42 + .2;
        for (const [rad, ht, col, op] of [[2.2, 6.5, "#ff6a1f", .85], [1.5, 4.8, "#ffb23a", .92], [.75, 3, "#fff0a0", .95]]) {
          const f = new THREE.Mesh(new THREE.ConeGeometry(rad * s2, ht * s2, 9, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide }));
          f.position.set(fx, y0 + ht * s2 / 2, fz); f.userData.flame = { ht: ht * s2, y0, seed: rnd() * 9 }; f.userData.noHit = true; g.add(f); }
        for (let i = 0; i < 4; i++) { const pf = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6 + i * .7, 0), new THREE.MeshStandardMaterial({ color: "#3a3430", transparent: true, opacity: .42 - i * .07, depthWrite: false, roughness: 1, flatShading: true })); pf.position.set(fx - i * 1.4, y0 + 7 * s2 + i * 3.2, fz + i * .5); pf.userData.noHit = true; g.add(pf); } };
      fireAt(-hw * .45, 0, 1); fireAt(hw * .05, beam(hw * .05) * .3, .8); fireAt(hw * .4, -beam(hw * .4) * .2, .65);
    }
    if (!it.furled && !it.dmgMast) {                                  // the sail: red and cream vertical stripes, bellied forward
      const sailH = mastH * .52, sw2 = span * .95, sg = new THREE.PlaneGeometry(sw2, sailH, 16, 10), sp = sg.attributes.position, col = [];
      for (let i = 0; i < sp.count; i++) { const u = sp.getX(i) / (sw2 / 2), v = sp.getY(i) / (sailH / 2); sp.setZ(i, (1 - u * u) * (1 - v * v * .45) * sw2 * .16); }
      const sg2 = sg.toNonIndexed(), p2 = sg2.attributes.position, red = new THREE.Color("#a8322a"), cream = new THREE.Color("#ece0bc");
      for (let i = 0; i < p2.count; i += 3) { const cx = (p2.getX(i) + p2.getX(i + 1) + p2.getX(i + 2)) / 3, band = Math.floor((cx / sw2 + .5) * 8), c = band % 2 ? red : cream; for (let q = 0; q < 3; q++) col.push(c.r, c.g, c.b); }
      sg2.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); sg2.computeVertexNormals(); sg2.userData.custom = 1;
      const sail = new THREE.Mesh(sg2, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: THREE.DoubleSide, flatShading: true }));
      sail.rotation.y = Math.PI / 2; sail.position.set(mx + .6, yardY - sailH / 2 - .3, 0); sail.castShadow = true; sail.receiveShadow = true; g.add(sail);
    }
    if (it.dmgSink) {                                                 // partially submerged: settled by the stern, listing, the water line up the hull
      const inner = new THREE.Group(); for (const o of [...g.children]) inner.add(o);
      inner.rotation.set(.09, 0, .06); inner.position.y = -hgt * .75; g.add(inner);
      for (const fl of [[-hw * .3, beam(-hw * .3) + 4], [hw * .2, -beam(hw * .2) - 5], [-hw * .6, -beam(-hw * .6) - 3]]) { const pl = new THREE.Mesh(new THREE.BoxGeometry(4 + rnd() * 3, .25, .8), lightM); pl.position.set(fl[0], .12, fl[1]); pl.rotation.y = rnd() * 3; pl.userData.noHit = true; g.add(pl); }   // planks adrift
    }
  } else if (k === "carrack") {                        // a big three-master: high castles fore and aft, three masts with square sails
    const hw = w / 2, hh = h / 2, sh = new THREE.Shape();
    sh.moveTo(-hw, -hh * .82); sh.bezierCurveTo(-hw * .5, -hh, hw * .4, -hh, hw, 0); sh.bezierCurveTo(hw * .4, hh, -hw * .5, hh, -hw, hh * .82); sh.closePath();
    const woodM = new THREE.MeshStandardMaterial({ color: "#6a4a2c", roughness: 1, flatShading: true });
    const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: hgt, bevelEnabled: false, curveSegments: 12 }), woodM);
    hull.rotation.x = -Math.PI / 2; hull.castShadow = true; hull.receiveShadow = true; g.add(hull);
    const stripe = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .9, bevelEnabled: false, curveSegments: 12 }), new THREE.MeshStandardMaterial({ color: "#c9a24a", roughness: .9 }));
    stripe.rotation.x = -Math.PI / 2; stripe.scale.set(1.006, 1.02, 1); stripe.position.y = hgt * .62; g.add(stripe);
    const deckM = new THREE.MeshStandardMaterial({ color: "#a7865a", roughness: 1 });
    const deck = new THREE.Mesh(new THREE.ShapeGeometry(sh, 12), deckM);
    deck.rotation.x = -Math.PI / 2; deck.scale.set(.95, .9, 1); deck.position.y = hgt + .02; deck.receiveShadow = true; g.add(deck);
    // castles: the stern castle high and wide, the forecastle smaller, each with a rail
    const castle = (x, len, wid, ht) => {
      const c = new THREE.Mesh(new THREE.BoxGeometry(len, ht, wid), woodM); c.position.set(x, hgt + ht / 2, 0); c.castShadow = true; c.receiveShadow = true; g.add(c);
      const top = new THREE.Mesh(new THREE.BoxGeometry(len + .6, .35, wid + .6), deckM); top.position.set(x, hgt + ht + .17, 0); top.receiveShadow = true; g.add(top);
      for (const sz of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(len, 1.1, .35), woodM); r.position.set(x, hgt + ht + .9, sz * (wid / 2)); r.castShadow = true; g.add(r); }
      const back = new THREE.Mesh(new THREE.BoxGeometry(.35, 1.1, wid), woodM); back.position.set(x - Math.sign(x) * len / 2, hgt + ht + .9, 0); g.add(back);
    };
    castle(-hw + w * .12, w * .22, h * .7, hgt * .9);
    castle(hw - w * .17, w * .14, h * .42, hgt * .6);
    // windows along the stern
    for (const sz of [-1, 1]) for (let i = 0; i < 4; i++) { const wi = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1, .3), new THREE.MeshStandardMaterial({ color: "#2a2018", roughness: 1 })); wi.position.set(-hw + w * .03 + i * w * .05, hgt + hgt * .45, sz * (h * .35 + .1)); g.add(wi); }
    const mastM = new THREE.MeshStandardMaterial({ color: "#5a3d24", roughness: 1 });
    const canvasM = new THREE.MeshStandardMaterial({ color: "#efe3c4", roughness: .95, side: THREE.DoubleSide });
    for (const [mx, sc] of [[w * .22, .82], [w * .02, 1], [-w * .2, .72]]) {
      const mastH = 30 * .6 * 2.3 * sc, mast = new THREE.Mesh(new THREE.CylinderGeometry(.5, .8, mastH, 8), mastM);
      mast.position.set(mx, hgt + mastH / 2, 0); mast.castShadow = true; g.add(mast);
      for (const [fy, fw] of [[.88, 1], [.55, 1.12]]) {               // two square sails a mast, the top one narrower
        const yardY = hgt + mastH * fy, span = h * 1.05 * fw * sc, yard = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, span, 6), mastM);
        yard.rotation.x = Math.PI / 2; yard.position.set(mx, yardY, 0); yard.castShadow = true; g.add(yard);
        const sailH = mastH * .3;
        if (it.furled) { const roll = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, span * .92, 8), canvasM); roll.rotation.x = Math.PI / 2; roll.position.set(mx + .3, yardY - .8, 0); roll.castShadow = true; g.add(roll); continue; }
        const sg = new THREE.PlaneGeometry(span * .95, sailH, 12, 8), pos = sg.attributes.position;
        for (let i = 0; i < pos.count; i++) { const u = pos.getX(i) / (span * .475), v = pos.getY(i) / (sailH / 2); pos.setZ(i, (1 - u * u) * (1 - v * v * .5) * span * .14); }
        sg.computeVertexNormals(); sg.userData.custom = 1;
        const sail = new THREE.Mesh(sg, canvasM); sail.rotation.y = Math.PI / 2; sail.position.set(mx + .4, yardY - sailH / 2 - .3, 0); sail.castShadow = true; sail.receiveShadow = true; g.add(sail);
      }
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(4, 2), new THREE.MeshStandardMaterial({ color: "#8a1c1c", roughness: 1, side: THREE.DoubleSide }));
      flag.position.set(mx - 2, hgt + mastH + .8, 0); g.add(flag);
    }
    const n0 = g.children.length;
    /* ---- finer detail: wales, gun deck, rails, rigging, crow's nests, rudder, anchors, deck gear ---- */
    const pts = sh.getPoints(40), halfW = x => { let m = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a.x - x) * (b.x - x) <= 0 && a.x !== b.x) m = Math.max(m, Math.abs(a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x))); } return m; };
    const darkM = new THREE.MeshStandardMaterial({ color: "#3b2716", roughness: 1, flatShading: true });
    const ironM = new THREE.MeshStandardMaterial({ color: "#2b2b2e", roughness: .6, metalness: .4, flatShading: true });
    const ropeM = new THREE.MeshStandardMaterial({ color: "#3a2c1e", roughness: 1 });
    const up = new THREE.Vector3(0, 1, 0);
    const rod = (a, b, r, seg, m) => { const d = new THREE.Vector3().subVectors(b, a), len = d.length(), c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg, 1, true), m); c.position.copy(a).addScaledVector(d, .5); c.quaternion.setFromUnitVectors(up, d.normalize()); g.add(c); return c; };
    for (const [y, d] of [[hgt * .3, .6], [hgt * .86, .5]]) {             // two dark wales along the hull
      const wl = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 16 }), darkM);
      wl.rotation.x = -Math.PI / 2; wl.scale.set(1.008, 1.03, 1); wl.position.y = y; g.add(wl);
    }
    const x0 = -hw + w * .25, x1 = hw - w * .26;
    for (let i = 0; i < 6; i++) {                                     // six gun ports a side, each with a cannon poking out
      const x = x0 + (x1 - x0) * (i + .5) / 6, z = halfW(x);
      for (const sd of [-1, 1]) {
        const port = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, .4), darkM); port.position.set(x, hgt * .5, sd * (z + .05)); g.add(port);
        const gun = new THREE.Mesh(new THREE.CylinderGeometry(.28, .38, 2.4, 8), ironM); gun.rotation.x = Math.PI / 2; gun.position.set(x, hgt * .5, sd * (z + .9)); gun.castShadow = true; g.add(gun);
        const lid = new THREE.Mesh(new THREE.BoxGeometry(1.6, .2, 1.3), woodM); lid.position.set(x, hgt * .5 + 1.05, sd * (z + .6)); lid.rotation.x = sd * .5; g.add(lid);
      }
    }
    for (const sd of [-1, 1]) {                                       // waist rail: balusters and a curved top rail
      let prev = null;
      for (let x = x0 - 2; x <= x1 + 2; x += 3) {
        const z = sd * halfW(x) * .97, post = new THREE.Mesh(new THREE.BoxGeometry(.3, 1.3, .3), woodM); post.position.set(x, hgt + .65, z); g.add(post);
        const top = new THREE.Vector3(x, hgt + 1.35, z); if (prev) rod(prev, top, .18, 5, woodM); prev = top;
      }
    }
    const castleRail = (x, len, wid, ht) => { for (const sd of [-1, 1]) for (let t = 0; t <= 1.001; t += 1 / 7) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, 1.1, 5), darkM); b.position.set(x - len / 2 + len * t, hgt + ht + .7, sd * (wid / 2 - .2)); g.add(b); } };
    castleRail(-hw + w * .12, w * .22, h * .7, hgt * .9); castleRail(hw - w * .17, w * .14, h * .42, hgt * .6);
    for (let i = 0; i < 5; i++) { const wi = new THREE.Mesh(new THREE.BoxGeometry(.3, 1.4, 1.1), new THREE.MeshStandardMaterial({ color: "#f2c66d", emissive: "#5a3a10", roughness: .8 })); wi.position.set(-hw - .05, hgt * 1.3, (i - 2) * h * .12); g.add(wi); }   // stern gallery
    const rud = new THREE.Mesh(new THREE.BoxGeometry(2.2, hgt * 1.05, .5), darkM); rud.position.set(-hw - .9, hgt * .48, 0); rud.castShadow = true; g.add(rud);
    for (const sd of [-1, 1]) {                                       // stern lanterns
      const lp = new THREE.Vector3(-hw + w * .01, hgt * 1.9 + 1.2, sd * h * .3);
      rod(new THREE.Vector3(lp.x, lp.y - 1.6, lp.z), lp, .12, 5, ironM);
      const lan = new THREE.Mesh(new THREE.CylinderGeometry(.45, .3, 1, 6), new THREE.MeshStandardMaterial({ color: "#ffd27a", emissive: "#a06a1a", roughness: .7 })); lan.position.copy(lp).y += .5; g.add(lan);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(.55, .5, 6), ironM); cap.position.copy(lp).y += 1.25; g.add(cap);
    }
    const masts = [[w * .22, .82], [w * .02, 1], [-w * .2, .72]];
    for (const [mx, sc] of masts) {                                   // shrouds and ratlines to the rails, a crow's nest on the two tall masts
      const mastH = 30 * .6 * 2.3 * sc, topY = hgt + mastH * .93;
      for (const sd of [-1, 1]) {
        const ends = [];
        for (let j = 0; j < 4; j++) { const ex = mx - 1.5 - j * 1.6, a = new THREE.Vector3(mx, topY, 0), b = new THREE.Vector3(ex, hgt + 1.2, sd * halfW(ex) * .98); rod(a, b, .07, 4, ropeM); ends.push([a, b]); }
        for (let r = 1; r < 6; r++) { const t = r / 6, a = ends[0][0].clone().lerp(ends[0][1], t), b = ends[3][0].clone().lerp(ends[3][1], t); rod(a, b, .05, 3, ropeM); }
        const chain = new THREE.Mesh(new THREE.BoxGeometry(5, .3, .9), darkM); chain.position.set(mx - 3.5, hgt * .9, sd * (halfW(mx - 3.5) + .3)); g.add(chain);
      }
      if (sc > .8) { const nest = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.3, 1.3, 12, 1, true), new THREE.MeshStandardMaterial({ color: "#6a4a2c", roughness: 1, side: THREE.DoubleSide })); nest.position.set(mx, hgt + mastH * .95, 0); nest.castShadow = true; g.add(nest);
        const floor = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, .2, 12), darkM); floor.position.set(mx, hgt + mastH * .95 - .6, 0); g.add(floor); }
      const step = (a, b) => rod(a, b, .06, 3, ropeM);               // stays fore and aft
      if (mx > 0) step(new THREE.Vector3(mx, hgt + mastH * .97, 0), new THREE.Vector3(hw + w * .1, hgt + 1 + w * .05, 0));
      else step(new THREE.Vector3(mx, hgt + mastH * .97, 0), new THREE.Vector3(w * .02, hgt + mastH * .6, 0));
    }
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.2, 1.6, 12), woodM); cap.position.set(-w * .08, hgt + .8, 0); cap.castShadow = true; g.add(cap);   // capstan with its bars
    for (let i = 0; i < 4; i++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(4.5, .2, .2), woodM); bar.position.set(-w * .08, hgt + 1.4, 0); bar.rotation.y = i * Math.PI / 4; g.add(bar); }
    for (const hx of [w * .12, -w * .12 + 6]) {                      // grated hatches
      const hb = new THREE.Mesh(new THREE.BoxGeometry(5, .5, 4), darkM); hb.position.set(hx, hgt + .25, 0); g.add(hb);
      for (let i = 0; i < 4; i++) { const sl = new THREE.Mesh(new THREE.BoxGeometry(.25, .2, 3.6), woodM); sl.position.set(hx - 1.8 + i * 1.2, hgt + .58, 0); g.add(sl); }
    }
    for (let i = 0; i < 4; i++) { const br = new THREE.Mesh(new THREE.CylinderGeometry(.7, .7, 1.6, 10), woodM); br.position.set(w * .3 - (i % 2) * 1.6, hgt + .8, (i < 2 ? 1 : -1) * h * .22); br.castShadow = true; g.add(br);
      for (const yy of [-.5, .5]) { const hoop = new THREE.Mesh(new THREE.TorusGeometry(.72, .08, 4, 10), ironM); hoop.rotation.x = Math.PI / 2; hoop.position.set(br.position.x, br.position.y + yy, br.position.z); g.add(hoop); } }
    for (const sd of [-1, 1]) {                                       // anchors hung at the bow
      const ax = hw - w * .1, az = sd * (halfW(ax) + .5);
      const shank = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, 3.6, 6), ironM); shank.position.set(ax, hgt * .55, az); g.add(shank);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.45, .1, 5, 10), ironM); ring.position.set(ax, hgt * .55 + 2, az); ring.rotation.y = Math.PI / 2; g.add(ring);
      const arms = new THREE.Mesh(new THREE.TorusGeometry(1.2, .16, 5, 10, Math.PI), ironM); arms.rotation.z = Math.PI; arms.rotation.y = Math.PI / 2; arms.position.set(ax, hgt * .55 - 1.6 + 1.2, az); g.add(arms);
      const stock = new THREE.Mesh(new THREE.BoxGeometry(.25, .25, 2.6), woodM); stock.rotation.y = Math.PI / 2; stock.position.set(ax, hgt * .55 + 1.5, az); g.add(stock);
    }
    {                                                                 // the detail is hundreds of small parts: merge them per material, one draw call each, no dice colliders
      const byM = new Map();
      for (const o of g.children.slice(n0)) { if (!o.isMesh) continue; o.updateMatrix(); const gg = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrix); gg.deleteAttribute("uv"); if (!byM.has(o.material)) byM.set(o.material, []); byM.get(o.material).push(gg); }
      for (const o of g.children.slice(n0)) { g.remove(o); o.geometry.dispose(); }
      for (const [m, list] of byM) { const mm = new THREE.Mesh(mergeGeometries(list), m); mm.castShadow = true; mm.receiveShadow = true; mm.userData.noHit = true; g.add(mm); list.forEach(x => x.dispose()); }
    }
    const bl = w * .16, bow = new THREE.Mesh(new THREE.CylinderGeometry(.35, .55, bl, 6), mastM);    // bowsprit, out and up from the bow
    bow.rotation.z = -(Math.PI / 2 - .35); bow.position.set(hw - 3 + Math.cos(.35) * bl / 2, hgt + .6 + Math.sin(.35) * bl / 2, 0); bow.castShadow = true; g.add(bow);
  } else if (k === "torch") {                          // a wooden stick about 1 m tall, a little cone of flame on top
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(.13, .19, hgt, 6), new THREE.MeshStandardMaterial({ color: "#5a3d24", roughness: 1 }));
    stick.position.y = hgt / 2; stick.castShadow = true; g.add(stick);
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(.24, .2, .45, 7), new THREE.MeshStandardMaterial({ color: "#3a2a1c", roughness: 1 }));
    wrap.position.y = hgt - .15; g.add(wrap);
    const flame = (rad, ht, col, op) => {
      const f = new THREE.Mesh(new THREE.ConeGeometry(rad, ht, 8, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide }));
      f.position.y = hgt + ht / 2; f.userData.flame = { ht, y0: hgt, seed: Math.random() * 9 }; g.add(f);
    };
    flame(.32, 1.25, "#ff6a1f", .85); flame(.2, .85, "#ffb23a", .92); flame(.1, .5, "#fff0a0", .95);
  } else if (k === "fire") {                           // a campfire: a ring of stones, crossed logs and a cone of flame
    const r = Math.min(w, h) / 2;
    const stoneM = new THREE.MeshStandardMaterial({ color: "#7d766a", roughness: 1, flatShading: true });
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2, st = new THREE.Mesh(new THREE.DodecahedronGeometry(r * .2, 0), stoneM);
      st.position.set(Math.cos(a) * r * .82, r * .1, Math.sin(a) * r * .82); st.scale.y = .7; st.rotation.set(i, i * 2, 0); st.castShadow = true; st.receiveShadow = true; g.add(st);
    }
    const logM = new THREE.MeshStandardMaterial({ color: "#5a3d24", roughness: 1 });
    for (let i = 0; i < 3; i++) {
      const lg = new THREE.Mesh(new THREE.CylinderGeometry(r * .09, r * .11, r * 1.3, 7), logM);
      lg.rotation.z = Math.PI / 2 - .25; lg.rotation.y = i * Math.PI / 3; lg.position.y = r * .14; lg.castShadow = true; g.add(lg);
    }
    const flame = (rad, ht, col, op) => {
      const f = new THREE.Mesh(new THREE.ConeGeometry(rad, ht, 9, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide }));
      f.position.y = r * .2 + ht / 2; f.userData.flame = { ht, y0: r * .2, seed: Math.random() * 9 }; g.add(f); return f;
    };
    flame(r * .6, hgt * 1.7, "#ff6a1f", .85); flame(r * .4, hgt * 1.25, "#ffb23a", .92); flame(r * .2, hgt * .8, "#fff0a0", .95);
  } else if (k === "pine") {                           // a tall conifer: a trunk and three stacked cones
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.35, .55, hgt * .35, 8), new THREE.MeshStandardMaterial({ color: "#5a4128", roughness: 1 }));
    trunk.position.y = hgt * .175; trunk.castShadow = true; g.add(trunk);
    const r = Math.min(w, h) / 2, green = ["#4f6b45", "#5a7a4d", "#678a56"];
    for (let i = 0; i < 3; i++) {
      const ch = hgt * (.5 - i * .08), cr = r * (1 - i * .24), y = hgt * (.22 + i * .24) + ch / 2;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(cr, ch, 10), new THREE.MeshStandardMaterial({ color: green[i], roughness: 1, flatShading: true }));
      cone.position.y = y; cone.rotation.y = i * .5; cone.castShadow = true; cone.receiveShadow = true; g.add(cone);
    }
  } else if (k === "tent") {                           // an A-frame tent in sand canvas, held by guy ropes and pegs, the door flaps on the +x end
    const L2 = w * .4, W2 = h * .4, H = Math.max(hgt, W2 * 1.45); g.userData.top = H;
    const canvas = new THREE.MeshStandardMaterial({ map: fabricTex(), color: "#ffffff", roughness: 1, side: THREE.DoubleSide });
    const tri = new THREE.Shape(); tri.moveTo(-W2, 0); tri.lineTo(W2, 0); tri.lineTo(0, H); tri.closePath();
    const body = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: L2 * 2, bevelEnabled: false }), canvas);
    body.rotation.y = Math.PI / 2; body.position.x = -L2; body.castShadow = true; body.receiveShadow = true; g.add(body);
    const dark = new THREE.MeshBasicMaterial({ color: "#2a211a", side: THREE.DoubleSide });
    const doorS = new THREE.Shape(); doorS.moveTo(-W2 * .42, 0); doorS.lineTo(W2 * .42, 0); doorS.lineTo(0, H * .78); doorS.closePath();
    const door = new THREE.Mesh(new THREE.ShapeGeometry(doorS), dark); door.rotation.y = Math.PI / 2; door.position.x = L2 + .03; g.add(door);
    for (const sd of [-1, 1]) {                    // two flaps tied back, folded outward from the door
      const fs = new THREE.Shape(); fs.moveTo(0, 0); fs.lineTo(sd * W2 * .5, 0); fs.lineTo(0, H * .8); fs.closePath();
      const flap = new THREE.Mesh(new THREE.ShapeGeometry(fs), canvas);
      flap.rotation.y = Math.PI / 2 + sd * .55; flap.position.set(L2 + .05, 0, sd * W2 * .42); flap.castShadow = true; g.add(flap);
    }
    const woodM = new THREE.MeshStandardMaterial({ color: "#5a3d24", roughness: 1 });
    const ridge = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, L2 * 2 + 1, 6), woodM);
    ridge.rotation.z = Math.PI / 2; ridge.position.y = H; ridge.castShadow = true; g.add(ridge);
    for (const sx of [-1, 1]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, H, 6), woodM); pole.position.set(sx * (L2 + .2), H / 2, 0); g.add(pole); }
    const ropeM = new THREE.MeshStandardMaterial({ color: "#d9cdb0", roughness: 1 });
    const rope = (a, b) => {                       // a cord from a to b, and an iron-headed peg where it meets the ground
      const len = a.distanceTo(b), r = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, len, 4), ropeM);
      r.position.copy(a).add(b).multiplyScalar(.5); r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); g.add(r);
      const peg = new THREE.Mesh(new THREE.CylinderGeometry(.07, .03, .7, 5), woodM); peg.position.set(b.x, .25, b.z); peg.rotation.set(b.z * .03, 0, -b.x * .03); peg.castShadow = true; g.add(peg);
    };
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    rope(V(L2 + .5, H, 0), V(L2 + 2.6, .4, 0)); rope(V(-L2 - .5, H, 0), V(-L2 - 2.6, .4, 0));
    for (const sz of [-1, 1]) for (const fx of [-.55, .55]) rope(V(fx * L2, H * .55, sz * W2 * .45), V(fx * L2 * 1.15, .4, sz * (W2 + 2.2)));
  } else if (k === "bigrock") {                        // a big faceted boulder, flat underneath, about 3 m tall
    if (!BIGROCK) {
      const gm = new THREE.IcosahedronGeometry(1, 1), pos = gm.attributes.position, v = new THREE.Vector3(); let sd = 7;
      const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      const bump = new Map();                       // one jitter per corner, so shared corners stay joined
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i); const key = v.toArray().map(n => n.toFixed(3)).join();
        if (!bump.has(key)) bump.set(key, .82 + rnd() * .3);
        v.multiplyScalar(bump.get(key)); v.y = Math.max(v.y, -.25) + .25; v.y *= v.y > .9 ? .92 : 1;
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      gm.computeVertexNormals(); gm.parameters = { bigrock: 1 }; BIGROCK = gm;
    }
    const rk = new THREE.Mesh(BIGROCK, new THREE.MeshStandardMaterial({ color: "#8f897c", roughness: 1, flatShading: true }));
    const top = 1.2;                                 // the shape's own height before scaling
    rk.scale.set(w / 2, hgt / top, h / 2); rk.castShadow = true; rk.receiveShadow = true; g.add(rk);
  } else if (k === "bush") {                           // a three-quarter sphere sitting on a flat bottom
    const cut = Math.PI * 2 / 3, rb = Math.sin(cut), hy = 1 - Math.cos(cut);      // dome from the top down to a quarter of its height
    const hs = Math.min(w, h) * .65, sy = hs / hy;
    const leafM = new THREE.MeshStandardMaterial({ color: "#6f8a55", roughness: 1, flatShading: true });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, cut), leafM);
    dome.scale.set(w / 2 / rb, sy, h / 2 / rb); dome.position.y = -Math.cos(cut) * sy; dome.castShadow = true; dome.receiveShadow = true; g.add(dome);
    const base = new THREE.Mesh(new THREE.CircleGeometry(1, 14), leafM);
    base.rotation.x = Math.PI / 2; base.scale.set(w / 2, h / 2, 1); base.position.y = .02; g.add(base); g.userData.top = hs;
  } else if (k === "tree") {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.45, .7, hgt, 8), new THREE.MeshStandardMaterial({ color: "#5a4128", roughness: 1 }));
    trunk.position.y = hgt / 2; trunk.castShadow = true; g.add(trunk);
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(.5, 18, 12), new THREE.MeshStandardMaterial({ color: "#9aa676", roughness: 1 }));
    leaf.scale.set(w * .92, Math.min(w, h) * .45, h * .92); leaf.position.y = hgt - Math.min(w, h) * .2; leaf.castShadow = true; leaf.receiveShadow = true;
    if (url) { g.add(leaf); g.add(artPlane(url, w, h, hgt + .05, null)); }
    else { const c = new THREE.Mesh(new THREE.SphereGeometry(.5, 12, 8), new THREE.MeshStandardMaterial({ color: "#8d9a68", roughness: 1 })); c.scale.set(w, w * .6, h); c.position.y = hgt - 1; c.castShadow = true; g.add(c); }
  } else {
    const body = d.shape === "ellipse" ? new THREE.CylinderGeometry(.5, .5, 1, 28) : new THREE.BoxGeometry(1, 1, 1);
    const top = url ? .9 : 1;                    // with art, the body stops just short so the drawing sits on top
    const m = new THREE.Mesh(body, mat);
    m.scale.set(w * (url ? .96 : 1), hgt * top, h * (url ? .96 : 1)); m.position.y = hgt * top / 2; m.castShadow = true; m.receiveShadow = true; g.add(m);
    if (url && !d.art && TINT[k]) {
      const wash = new THREE.Mesh(d.shape === "ellipse" ? new THREE.CircleGeometry(.5, 28) : new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ color: TINT[k], roughness: 1 }));
      wash.rotation.x = -Math.PI / 2; wash.scale.set(w * .94, h * .94, 1); wash.position.y = hgt - .03; wash.receiveShadow = true; g.add(wash);
    }
    if (url) g.add(artPlane(url, w, h, hgt, null));
  }
  if (/^(ship|torch|fire|pine|bigrock|bush)$/.test(k)) {     // level-2 detail, merged, no collider
    const rc = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), solid = g.children.filter(o => o.isMesh && !o.userData.flame);
    g.updateMatrixWorld(true);
    const topAt = (x, z) => { rc.set(new THREE.Vector3(x, 500, z), down); const hit = rc.intersectObjects(solid, false)[0]; return hit ? hit.point.y : null; };
    const dm = extraDetail(k, it, w, h, hgt, topAt); if (dm) g.add(dm);
  }
  g.position.set(it.x, 0, it.y); g.rotation.y = -it.rot * Math.PI / 180;
  const cov = it.tags.includes("full") ? "full" : it.tags.includes("cover") ? "cover" : null;
  if (cov && TAC) {
    SHIELD[cov] = SHIELD[cov] || shieldTex(cov === "full");
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: SHIELD[cov], depthTest: false }));
    s.scale.set(2.2, 2.6, 1); s.position.set(0, (g.userData.top || hgt) + 2.6, 0); s.renderOrder = 5; s.userData.mark = 1; s.userData.cover = 1; g.add(s);
  }
  return g;
}
const FIGTEX = new Map();
function labelTex(text, col) {
  const c = document.createElement("canvas"), x = c.getContext("2d"), f = "700 34px system-ui,sans-serif";
  x.font = f; const w = Math.ceil(x.measureText(text).width) + 40; c.width = w; c.height = 56;
  x.font = f; x.fillStyle = col; x.strokeStyle = "#f6efde"; x.lineWidth = 4;
  x.beginPath(); x.roundRect(2, 2, w - 4, 52, 26); x.fill(); x.stroke();
  x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(text, w / 2, 30);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return { t, a: w / 56 };
}
function eyeTex() {
  const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d");
  x.fillStyle = "#f6efde"; x.strokeStyle = "#2b1d12"; x.lineWidth = 3; x.beginPath(); x.arc(32, 32, 28, 0, 7); x.fill(); x.stroke();
  x.beginPath(); x.moveTo(14, 32); x.quadraticCurveTo(32, 14, 50, 32); x.quadraticCurveTo(32, 50, 14, 32); x.stroke();
  x.fillStyle = "#2b1d12"; x.beginPath(); x.arc(32, 32, 5, 0, 7); x.fill();
  x.lineWidth = 4; x.beginPath(); x.moveTo(15, 49); x.lineTo(49, 15); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let EYE = null;
function stateTex(u) {
  const c = document.createElement("canvas"), x = c.getContext("2d");
  if (u.state === "dead") {
    c.width = c.height = 64;
    x.fillStyle = "#f6efde"; x.strokeStyle = "#2b1d12"; x.lineWidth = 3; x.beginPath(); x.arc(32, 32, 28, 0, 7); x.fill(); x.stroke();
    x.lineWidth = 6; x.lineCap = "round"; x.beginPath(); x.moveTo(20, 20); x.lineTo(44, 44); x.moveTo(44, 20); x.lineTo(20, 44); x.stroke();
  } else {
    const s = u.saves || { ok: 0, ko: 0 }; c.width = 134; c.height = 64;
    x.fillStyle = "#f6efde"; x.strokeStyle = "#2b1d12"; x.lineWidth = 3; x.beginPath(); x.roundRect(2, 8, 130, 48, 24); x.fill(); x.stroke();
    for (let i = 0; i < 6; i++) {
      const ok = i < 3, on = ok ? i < s.ok : i - 3 < s.ko, cx = 22 + i * 18 + (ok ? 0 / 1 : 10);
      x.beginPath(); x.arc(cx, 32, 7, 0, 7); x.lineWidth = 3; x.strokeStyle = ok ? "#2f6b4a" : "#a8432f"; x.fillStyle = x.strokeStyle; if (on) x.fill(); x.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const figH = d => d.figH || (d.big ? 9.2 : 6.6);   // figH: a set height in scene units (1 m = 1.5)
function standee(u, cov) {
  const d = KINDS[u.kind], g = new THREE.Group(); g.userData.id = u.id; g.userData.unit = 1;
  const col = d.unit === "hero" ? "#3f6f8f" : d.unit === "npc" ? "#b08a2e" : "#a8432f";
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.3, .45, 32), new THREE.MeshStandardMaterial({ color: "#3a3029", roughness: .85 }));
  base.position.y = .22; base.castShadow = true; base.receiveShadow = true; g.add(base);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.0, .17, 8, 40), new THREE.MeshStandardMaterial({ color: col, roughness: .6 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = .46; g.add(ring);
  const t = tex(`figs/${u.kind}.webp`), H = figH(d);
  const card = new THREE.Group(); card.position.y = .45;
  const tint = u.state === "dead" ? "#77736c" : u.state === "down" ? "#e3c2b8" : u.hidden ? "#8f9aa8" : "#ffffff";
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: .5, side: THREE.DoubleSide, roughness: .95, color: tint }));
  m.scale.set(H * d.asp, H, 1); m.position.y = H / 2; m.castShadow = true;
  m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t, alphaTest: .5 });
  card.add(m);
  const down = fallen(u);
  if (down) {                                   // tipped over: the cut-out lies on its side, face up
    let h = 0; for (const ch of u.id) h = (h * 31 + ch.charCodeAt(0)) | 0;
    card.rotation.order = "YXZ"; card.rotation.y = (h % 628) / 100; card.rotation.x = -Math.PI / 2 + .05; card.position.y = .5;
  } else if (u.hidden) { card.scale.y = .72; card.children[0].rotation.x = -.28; }    // crouched behind cover
  g.add(card); if (!down) g.userData.card = card;
  if (down && u.state !== "prone") {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: stateTex(u), depthTest: false }));
    s.scale.set(u.state === "dead" ? 2 : 4.2, 2, 1); s.position.set(0, 3.2, 0); s.renderOrder = 6; s.userData.mark = 1; g.add(s);
  }
  let y = down ? 5.6 : H * (u.hidden ? .72 : 1) + 1.8;
  if (cov && TAC) {
    SHIELD[cov] = SHIELD[cov] || shieldTex(cov === "full");
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: SHIELD[cov], depthTest: false }));
    s.scale.set(1.8, 2.1, 1); s.position.set(u.hidden ? 1.1 : 0, y, 0); s.renderOrder = 6; s.userData.mark = 1; g.add(s);
  }
  if (u.hidden) {
    EYE = EYE || eyeTex();
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: EYE, depthTest: false }));
    s.scale.set(1.8, 1.8, 1); s.position.set(cov ? -1.1 : 0, y, 0); s.renderOrder = 6; s.userData.mark = 1; g.add(s);
  }
  return g;
}
function drawMove() {
  for (const o of [...moveRoot.children]) { moveRoot.remove(o); o.traverse(n => { n.geometry?.dispose?.(); n.material?.map?.dispose?.(); n.material?.dispose?.(); }); }
  const sel = SEL && L.items.find(i => i.id === SEL);
  const m = MOVE?.plan ? { plan: MOVE.plan, u: MOVE.u, live: true } : isUnit(sel) && sel.last ? { plan: sel.last, u: sel, live: false } : null;
  if (!m) return;
  const over = m.plan.cost > speedOf(m.u), col = over ? "#c0503a" : "#3e8a5e", op = m.live ? 1 : .55;
  const zy = c => c.z * .6 + .12;
  const pts = m.plan.path.map(c => new THREE.Vector3(c.cx, zy(c) + .05, c.cy));
  if (pts.length > 1) {
    const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: col, dashSize: .6, gapSize: .5, transparent: true, opacity: op, depthTest: false }));
    ln.computeLineDistances(); ln.renderOrder = 7; moveRoot.add(ln);
  }
  for (const c of m.plan.path.slice(1)) {
    const dot = new THREE.Mesh(new THREE.CircleGeometry(c.z ? .85 : .65, 20), new THREE.MeshBasicMaterial({ color: c.z ? "#7d8f5a" : col, transparent: true, opacity: op, depthTest: false }));
    dot.rotation.x = -Math.PI / 2; dot.position.set(c.cx, zy(c), c.cy); dot.renderOrder = 7; moveRoot.add(dot);
  }
  const e = m.plan.end;
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.4, 2.75, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthTest: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(e.cx, zy(e), e.cy); ring.renderOrder = 7; moveRoot.add(ring);
  if (m.live && m.plan.obstacle) {
    const w = m.plan.obstacle.want;
    const x = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.6, 4), new THREE.MeshBasicMaterial({ color: col, depthTest: false }));
    x.rotation.x = -Math.PI / 2; x.position.set(w.cx, terrainZ(w) + .2, w.cy); x.renderOrder = 7; moveRoot.add(x);
  }
  const { t, a } = labelTex(moveLabel(m.plan, m.u), col);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, opacity: m.live ? 1 : .8 }));
  const hh = 2.6; s.scale.set(hh * a, hh, 1); s.position.set(e.cx, zy(e) + figH(KINDS[m.u.kind]) + 2.6, e.cy); s.renderOrder = 8; moveRoot.add(s);
}
const terrainZ = c => terrain(c).z * .6;
/* stairs climb toward their local -z (the plan's arrow). On the relief, measure the ground at the foot and at the top:
   if the top stands higher, the flight starts on the lower ground and rises exactly to the higher one */
function stairFit(it) {
  if (typeof groundFt !== "function" || !hasRelief(L)) return null;
  const a = -(it.rot || 0) * Math.PI / 180, e = Math.max(it.h / 2 - 1.2, it.h * .3), at = s => groundFt(it.x + s * e * Math.sin(a), it.y + s * e * Math.cos(a));
  const foot = at(1), top = at(-1), mid = groundFt(it.x, it.y);
  if (top - foot < 1) return null;
  return { H: +((top - foot) * .6).toFixed(2), dy: +((foot - mid) * .6).toFixed(2) };
}
function sig(it) {
  if (isUnit(it)) return [it.kind, !!it.hidden, coverOf(it), TAC, it.state || "up", it.saves?.ok, it.saves?.ko].join("|"); return [it.kind, it.w, it.h, it.rot, it.tags.join(","), ART, TAC, !!it.furled, !!it.noHead, !!it.noOars, !!it.noBench, !!it.dmgMast, !!it.dmgFire, !!it.dmgShields, !!it.dmgSink, it.zft ?? "", it.kind === "stairs" ? JSON.stringify(stairFit(it)) : ""].join("|"); }
/* ---------- relief: each hexagon raised or sunk to its level, rock faces where the ground steps, ramps sloped ---------- */
let terra = null, terraTop = null, terraKey = "", terraBase = 0, rockTex = null;
function rockTexture() {
  if (rockTex) return rockTex;
  const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d"), r = (() => { let a = 7; return () => (a = (a * 16807) % 2147483647) / 2147483647; })();
  x.fillStyle = "#4a3f33"; x.fillRect(0, 0, 256, 256);                 // dark earth between the stones
  const stone = (cx, cy, rx, ry) => { const n = 7, v = 118 + r() * 70 | 0, w = r() * 14 - 7;
    for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) {       // wrapped, so the texture tiles
      x.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, k = .78 + r() * .3; x.lineTo(cx + dx + Math.cos(a) * rx * k, cy + dy + Math.sin(a) * ry * k); } x.closePath();
      x.fillStyle = `rgb(${v + 8 + w},${v + 2},${v - 10 - w})`; x.fill();
      x.fillStyle = "rgba(255,246,225,.18)"; x.fillRect(cx + dx - rx * .6, cy + dy - ry * .8, rx * 1.1, ry * .35); } };
  for (let i = 0; i < 70; i++) stone(r() * 256, r() * 256, 14 + r() * 22, 9 + r() * 12);
  x.globalAlpha = .2; for (let i = 0; i < 1400; i++) { x.fillStyle = r() < .5 ? "#1e1812" : "#efe4c8"; x.fillRect(r() * 256, r() * 256, 2, 2); } x.globalAlpha = 1;
  rockTex = new THREE.CanvasTexture(c); rockTex.colorSpace = THREE.SRGBColorSpace; rockTex.wrapS = rockTex.wrapT = THREE.RepeatWrapping; rockTex.anisotropy = 4;
  return rockTex;
}
function clipRect(poly, x0, y0, x1, y1) {          // a convex polygon cut to the board
  const cut = (pts, inside, at) => { const out = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], ia = inside(a), ib = inside(b); if (ia) out.push(a); if (ia !== ib) out.push(at(a, b)); } return out; };
  const lerpX = (X) => (a, b) => { const t = (X - a[0]) / (b[0] - a[0]); return [X, a[1] + (b[1] - a[1]) * t]; }, lerpY = (Y) => (a, b) => { const t = (Y - a[1]) / (b[1] - a[1]); return [a[0] + (b[0] - a[0]) * t, Y]; };
  poly = cut(poly, p => p[0] >= x0, lerpX(x0)); if (poly.length) poly = cut(poly, p => p[0] <= x1, lerpX(x1));
  if (poly.length) poly = cut(poly, p => p[1] >= y0, lerpY(y0)); if (poly.length) poly = cut(poly, p => p[1] <= y1, lerpY(y1));
  return poly;
}
function heightFn(q, r) {                           // 3D height (ft × 0.6) over one hexagon
  const n = lvAt(L, q, r), rp = rampOf(L, q, r), c = hexC(q, r);
  if (!rp) return () => n * LV_FT * .6;
  return (x, z) => (rp.lo + (rp.hi - rp.lo) * Math.max(0, Math.min(1, ((x - c.cx) * rp.ux + (z - c.cy) * rp.uy) / 5 + .5))) * .6;
}
function syncTerrain() {
  const on = hasRelief(L), key = on ? JSON.stringify([L.w, L.h, L.lv || {}, L.ramp || {}]) : "";
  if (key === terraKey) return; terraKey = key;
  if (terra) { world.remove(terra); terra.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== ground.material && o.material !== overlay.material) o.material.dispose(); }); terra = null; terraTop = null; }
  let minLv = 0; if (on) for (const v of Object.values(L.lv || {})) minLv = Math.min(minLv, v);
  terraBase = on ? minLv * LV_FT * .6 - (minLv < 0 ? .9 : 0) - .04 : 0;
  ground.position.y = terraBase; overlay.visible = !on; table.position.y = Math.min(-.4, terraBase - .4);
  if (!on) { shadowsDirty = true; return; }
  const W = L.w, H = L.h, Wt = W + 2.4, Ht = H + 2.4, top = [], tuv = [], side = [], suv = [];
  const uvOf = (x, z) => [(x + 1.2) / Wt, 1 - (z + 1.2) / Ht];
  const tri = (P, UV, a, b, c, uvf) => {          // one triangle of a top, turned to face up
    if ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) < 0) [b, c] = [c, b];
    for (const v of [a, b, c]) { P.push(v[0], v[1], v[2]); UV.push(...uvf(v)); }
  };
  const quad = (a, b, ya, yb, na, nb, nx, nz) => {  // a rock face along the edge a→b, from the top down, facing out (nx, nz)
    let s0 = (a[0] + a[1]) / 6, s1 = s0 + Math.hypot(b[0] - a[0], b[1] - a[1]) / 6;
    const A = [a[0], ya, a[1]], B = [b[0], yb, b[1]], C = [b[0], nb, b[1]], D = [a[0], na, a[1]];
    const uvf = v => [v === A || v === D ? s0 : s1, v[1] / 6];
    const face = (p, q, r) => { const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
      const cx = uy * vz - uz * vy, cz = ux * vy - uy * vx; if (cx * nx + cz * nz < 0) [q, r] = [r, q]; for (const v of [p, q, r]) { side.push(v[0], v[1], v[2]); suv.push(...uvf(v)); } };
    if (ya - na > .005 || yb - nb > .005) { face(A, B, C); face(A, C, D); }
  };
  const onEdge = (a, b) => (Math.abs(a[0]) < .01 && Math.abs(b[0]) < .01) || (Math.abs(a[0] - W) < .01 && Math.abs(b[0] - W) < .01) || (Math.abs(a[1]) < .01 && Math.abs(b[1]) < .01) || (Math.abs(a[1] - H) < .01 && Math.abs(b[1] - H) < .01);
  for (const h of reliefHexes(L)) {
    const hf = heightFn(h.q, h.r);
    let poly = []; for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i; poly.push([h.cx + HEX_R * Math.cos(a), h.cy + HEX_R * Math.sin(a)]); }
    poly = clipRect(poly, 0, 0, W, H); if (poly.length < 3) continue;
    let mx = 0, mz = 0; for (const p of poly) { mx += p[0]; mz += p[1]; } mx /= poly.length; mz /= poly.length;
    const m = [mx, hf(mx, mz), mz];
    for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; tri(top, tuv, m, [b[0], hf(b[0], b[1]), b[1]], [a[0], hf(a[0], a[1]), a[1]], v => uvOf(v[0], v[2])); }
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < .01) continue;
      let nx = b[1] - a[1], nz = -(b[0] - a[0]); const l = Math.hypot(nx, nz); nx /= l; nz /= l;
      const ex = (a[0] + b[0]) / 2, ez = (a[1] + b[1]) / 2; if (nx * (ex - h.cx) + nz * (ez - h.cy) < 0) { nx = -nx; nz = -nz; }
      const ya = hf(a[0], a[1]), yb = hf(b[0], b[1]);
      if (onEdge(a, b)) { quad(a, b, ya, yb, terraBase, terraBase, nx, nz); continue; }
      const [q2, r2] = hexQR(h.cx + nx * 5, h.cy + nz * 5), nf = heightFn(q2, r2);
      quad(a, b, ya, yb, Math.min(ya, nf(a[0], a[1])), Math.min(yb, nf(b[0], b[1])), nx, nz);
    }
  }
  const geo = (P, UV) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(UV, 2)); g.computeVertexNormals(); g.userData.custom = 1; return g; };
  terra = new THREE.Group();
  terraTop = new THREE.Mesh(geo(top, tuv), ground.material); terraTop.receiveShadow = true; terraTop.castShadow = true; terra.add(terraTop);
  const ov = new THREE.Mesh(terraTop.geometry, overlay.material); ov.renderOrder = 1; ov.receiveShadow = true; terra.add(ov);
  if (side.length) { const tint = { snow: "#dfe3e6", sand: "#d8c49a", stone: "#b9b2a6", water: "#9aa6a8" }[L.ground] || "#c9b9a0";
    const rock = new THREE.Mesh(geo(side, suv), new THREE.MeshStandardMaterial({ map: rockTexture(), color: tint, roughness: 1, flatShading: true, side: THREE.DoubleSide }));
    rock.castShadow = true; rock.receiveShadow = true; terra.add(rock); }
  world.add(terra); shadowsDirty = true;
}
/* ---------- rough sea: a rolling wave surface over the whole board, white tips on the crests ---------- */
let sea = null, seaKey = "", seaShader = null;
function syncSea() {
  const want = L.ground === "roughsea" || L.ground === "drawnsea", key = want ? L.ground + L.w + "x" + L.h : "";
  if (key === seaKey) return; seaKey = key;
  if (sea) { world.remove(sea); sea.geometry.dispose(); sea.material.dispose(); sea = null; seaShader = null; }
  if (!want) return;
  if (L.ground === "drawnsea") { drawnSea(); return; }
  const geo = new THREE.PlaneGeometry(L.w, L.h, Math.min(220, Math.ceil(L.w / 1.2)), Math.min(220, Math.ceil(L.h / 1.2)));
  const mat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: .3, metalness: .05, transparent: true, opacity: .93 });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uT = { value: 0 }; seaShader = sh;
    const H = `uniform float uT; varying float vH; varying vec2 vP;
      float seaH(vec2 p) { return .55 * sin(dot(p, vec2(.17, .05)) + uT * 1.1) + .35 * sin(dot(p, vec2(.12, -.2)) + uT * 1.45)
        + .2 * sin(dot(p, vec2(.38, .22)) + uT * 2.3) + .09 * sin(dot(p, vec2(-.31, .7)) + uT * 3.2); }
      float seaY(vec2 p) { float h = (seaH(p) + 1.19) / 2.38; return pow(h, 1.6) * 1.35 - .3; }`;
    sh.vertexShader = H + "\n" + sh.vertexShader
      .replace("#include <beginnormal_vertex>", `float e = .35; vec2 P = position.xy; float h0 = seaY(P);
        vec3 objectNormal = normalize(vec3(-(seaY(P + vec2(e, 0.)) - h0) / e, -(seaY(P + vec2(0., e)) - h0) / e, 1.)); vH = h0; vP = P;`)
      .replace("#include <begin_vertex>", "vec3 transformed = vec3(position.xy, h0);");
    sh.fragmentShader = `uniform float uT; varying float vH; varying vec2 vP;
      float hsh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnz(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(hsh(i), hsh(i + vec2(1., 0.)), f.x), mix(hsh(i + vec2(0., 1.)), hsh(i + vec2(1., 1.)), f.x), f.y); }
` + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      float n1 = vnz(vP * .45 + vec2(uT * .35, uT * .1)), n2 = vnz(vP * 1.6 - vec2(uT * .6, -uT * .25));
      float foam = smoothstep(.6, .85, vH + .45 * (n1 - .5)) * smoothstep(.3, .62, n2);
      foam = max(foam, smoothstep(.93, 1.05, vH) * .8);
      vec3 deep = vec3(.1, .22, .28), crest = vec3(.33, .5, .56);
      diffuseColor.rgb = mix(mix(deep, crest, clamp((vH + .3) / 1.35, 0., 1.)), vec3(.95, .97, .97), foam * .95);
      diffuseColor.a = mix(diffuseColor.a, 1., foam);`);
  };
  sea = new THREE.Mesh(geo, mat); sea.rotation.x = -Math.PI / 2; sea.position.set(L.w / 2, .35, L.h / 2);
  sea.receiveShadow = true; sea.userData.noHit = true; sea.renderOrder = 2; world.add(sea);
}
/* the drawn sea: flat, with little inked wave marks, white-tipped, that rise here and there, roll a little and fade */
function drawnSea() {
  const mat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uT = { value: 0 }; seaShader = sh;
    sh.vertexShader = "varying vec2 vP;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vP = position.xy;");
    sh.fragmentShader = `uniform float uT; varying vec2 vP;
      vec2 h2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
      float seg(vec2 q, float w) {                  // a crest: an arched stroke, thinning to its ends
        float x = clamp(q.x, -1., 1.), y = .32 - .55 * x * x - .12 * x, d = abs(q.y - y);
        return (1. - smoothstep(w * .6, w, d)) * step(abs(q.x), 1.) * (1. - smoothstep(.75, 1., abs(q.x)));
      }
      vec4 mark(vec2 p) {
        vec4 o = vec4(0.);
        for (int k = 0; k < 2; k++) {
          float cs = k == 0 ? 12. : 17.;
          vec2 pp = p + float(k) * vec2(3.7, 5.1), cell = floor(pp / cs), r = h2(cell + float(k) * 17.);
          float per = 5. + r.x * 4., ph = fract(uT / per + r.y), life = smoothstep(0., .25, ph) * (1. - smoothstep(.55, .85, ph));
          if (r.x < .25) life = 0.;                 // some cells stay calm
          vec2 c = (cell + .3 + .4 * h2(cell + 3.1)) * cs + vec2(ph * 1.2, 0.);
          float sz = cs * (.2 + .1 * r.y);
          vec2 q = (pp - c) / sz;
          float ink = seg(q, .16), tip = seg(q + vec2(-.25, -.17), .14) * step(-.15, q.x) * step(q.x, .75);
          o = max(o, vec4(ink * life, tip * life, 0., 0.));
        }
        return o;
      }
` + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      vec4 m = mark(vP);
      diffuseColor.rgb = mix(vec3(.18, .33, .4), vec3(.97), m.g / max(.001, max(m.r, m.g)));
      diffuseColor.a = max(m.r, m.g) * .9;`);
  };
  sea = new THREE.Mesh(new THREE.PlaneGeometry(L.w, L.h), mat); sea.rotation.x = -Math.PI / 2; sea.position.set(L.w / 2, .05, L.h / 2);
  sea.userData.noHit = true; sea.renderOrder = 2; world.add(sea);
}
const BOBS = new Set(["boat", "ship", "carrack", "drakkar"]);
function bobShips(t) {                       // ships ride the swell
  for (const it of L.items) { if (!BOBS.has(it.kind)) continue; const e = groups.get(it.id); if (!e) continue; const g = e.g;
    const ph = (it.x * .17 + it.y * .05) + t * 1.1; g.position.y = ((it.elev || 0) + groundFt(it.x, it.y)) * .6 + .55 + .25 * Math.sin(ph); g.rotation.x = .025 * Math.sin(ph * .8 + 1); g.rotation.z = .018 * Math.sin(ph * 1.3); }
}
function unbobShips() { for (const it of L.items) { if (!BOBS.has(it.kind)) continue; const e = groups.get(it.id); if (e) { e.g.position.y = ((it.elev || 0) + groundFt(it.x, it.y)) * .6; e.g.rotation.x = 0; e.g.rotation.z = 0; } } }
/* ---------- atmosphere: mist, rain, lightning, snow, wind (L.atmo) ---------- */
const ATM = { key: "", root: null, rain: null, snow: null, mist: [], flash: null, bolt: null, next: 0, until: 0, wind: 0 };
const atmo = () => L.atmo || {};
const atmoOn = () => { const a = atmo(); return !!(a.mist || a.rain || a.lightning || a.snow || a.wind || a.gale); };
function mistTex() {
  const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d");
  for (let i = 0; i < 46; i++) { const px = Math.random() * 256, py = Math.random() * 256, r = 30 + Math.random() * 70;
    for (const [ox, oy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) { const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, r); g.addColorStop(0, "rgba(255,255,255,.22)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 256, 256); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
function syncAtmo() {
  const a = atmo(), key = [!!a.mist, !!a.rain, !!a.lightning, !!a.snow, !!a.wind, !!a.gale, L.w, L.h].join("|");
  if (key === ATM.key) return; ATM.key = key;
  if (ATM.root) { ATM.root.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); world.remove(ATM.root); }
  ATM.root = new THREE.Group(); ATM.root.userData.noHit = true; world.add(ATM.root); ATM.rain = ATM.snow = ATM.bolt = ATM.debris = ATM.streaks = null; ATM.mist = [];
  ATM.wind = a.gale ? 2 : a.wind ? 1 : 0;
  const W = L.w, D = L.h, TOP = 36, area = W * D;
  if (a.rain) {
    const n = Math.min(6000, Math.round(area * .9)), pos = new Float32Array(n * 6), sp = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = Math.random() * W, y = Math.random() * TOP, z = Math.random() * D; pos.set([x, y, z, x, y + 1.4, z], i * 6); sp[i] = 28 + Math.random() * 10; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    ATM.rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: "#c4d3de", transparent: true, opacity: .5, depthWrite: false })); ATM.rain.userData = { sp, n, TOP, noHit: true }; ATM.rain.frustumCulled = false; ATM.root.add(ATM.rain);
  }
  if (a.snow) {
    const n = Math.min(5000, Math.round(area * .7)), pos = new Float32Array(n * 3), ph = new Float32Array(n);
    for (let i = 0; i < n; i++) { pos.set([Math.random() * W, Math.random() * TOP, Math.random() * D], i * 3); ph[i] = Math.random() * 9; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    ATM.snow = new THREE.Points(g, new THREE.PointsMaterial({ color: "#ffffff", size: .45, transparent: true, opacity: .9, depthWrite: false })); ATM.snow.userData = { ph, n, TOP, noHit: true }; ATM.snow.frustumCulled = false; ATM.root.add(ATM.snow);
  }
  if (a.mist) for (const [y, op, sc] of [[.9, .7, 1], [2.4, .5, 1.6], [4.6, .32, 2.3]]) {
    const t = mistTex(); t.repeat.set(W / (40 * sc), D / (40 * sc));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.1, D * 1.1), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: op, depthWrite: false, color: "#eef0f0", fog: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(W / 2, y, D / 2); m.renderOrder = 3; m.userData.noHit = true; ATM.root.add(m); ATM.mist.push(m);
  }
  if (a.gale) {                                    // a gale: leaves and grit tumbling across the board, and long streaks of blown air
    const n = Math.min(1400, Math.round(area * .18)), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), ph = new Float32Array(n), c = new THREE.Color();
    const pal = ["#7f9a5e", "#a8864a", "#c9a24a", "#6e5232", "#b9b48a", "#8a6a3a"];
    for (let i = 0; i < n; i++) { pos.set([Math.random() * W, Math.random() * 7, Math.random() * D], i * 3); ph[i] = Math.random() * 9; c.set(pal[i % pal.length]); col.set([c.r, c.g, c.b], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    ATM.debris = new THREE.Points(g, new THREE.PointsMaterial({ size: .55, vertexColors: true, transparent: true, opacity: .95, depthWrite: false })); ATM.debris.userData = { ph, n, noHit: true }; ATM.debris.frustumCulled = false; ATM.root.add(ATM.debris);
    const m = Math.min(260, Math.round(area * .035)), sp = new Float32Array(m * 6), len = new Float32Array(m);
    for (let i = 0; i < m; i++) { const x = Math.random() * W, y = .5 + Math.random() * 9, z = Math.random() * D; len[i] = 4 + Math.random() * 8; sp.set([x, y, z, x - len[i], y, z - len[i] * .33], i * 6); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
    ATM.streaks = new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: "#f4f1e8", transparent: true, opacity: .32, depthWrite: false })); ATM.streaks.userData = { len, m, noHit: true }; ATM.streaks.frustumCulled = false; ATM.root.add(ATM.streaks);
  }
  if (a.lightning) {
    if (!ATM.flash) { ATM.flash = new THREE.AmbientLight("#dfe8ff", 0); scene.add(ATM.flash); }
    ATM.next = performance.now() + 1500;
  } else if (ATM.flash) { scene.remove(ATM.flash); ATM.flash = null; }
  scene.fog.near = a.mist ? 40 : 1e5; scene.fog.far = a.mist ? 230 : 2e5;   // fog only with Mist
  light(HOUR, true);
}
function boltAt() {                          // a jagged white line from the sky to a point on the board
  if (ATM.bolt) { ATM.root.remove(ATM.bolt); ATM.bolt.geometry.dispose(); }
  const x0 = Math.random() * L.w, z0 = Math.random() * L.h, pts = []; let x = x0 + (Math.random() - .5) * 10, z = z0 + (Math.random() - .5) * 10;
  for (let i = 0; i <= 12; i++) { const y = 60 * (1 - i / 12); pts.push(new THREE.Vector3(x, y, z)); x += (Math.random() - .5) * 4 + (x0 - x) * .15; z += (Math.random() - .5) * 4 + (z0 - z) * .15; }
  ATM.bolt = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: "#ffffff", fog: false })); ATM.bolt.userData.noHit = true; ATM.root.add(ATM.bolt);
}
function stepAtmo(dt, now) {
  const a = atmo(), wind = ATM.wind, t = now / 1000; dt = Math.min(dt, .1);
  const gust = wind === 2 ? .75 + .25 * Math.sin(t * .9) + .2 * Math.max(0, Math.sin(t * 2.3 + 1)) : 1;   // a gale comes in gusts
  ATM.gust = gust;
  const wx = (wind === 2 ? 24 : wind ? 9 : 1.2) * gust, wz = (wind === 2 ? 8 : wind ? 3 : .3) * gust;
  if (ATM.rain) { const p = ATM.rain.geometry.attributes.position, { sp, n, TOP } = ATM.rain.userData, arr = p.array;
    for (let i = 0; i < n; i++) { const o = i * 6, v = sp[i] * dt; let x = arr[o] + wx * dt, y = arr[o + 1] - v, z = arr[o + 2] + wz * dt;
      if (y < 0) { y = TOP; x = Math.random() * L.w; z = Math.random() * L.h; } if (x > L.w) x -= L.w; if (z > L.h) z -= L.h;
      arr[o] = x; arr[o + 1] = y; arr[o + 2] = z; arr[o + 3] = x - wx * .05; arr[o + 4] = y + 1.4; arr[o + 5] = z - wz * .05; }
    p.needsUpdate = true; }
  if (ATM.snow) { const p = ATM.snow.geometry.attributes.position, { ph, n, TOP } = ATM.snow.userData, arr = p.array;
    for (let i = 0; i < n; i++) { const o = i * 3; let x = arr[o] + (Math.sin(t * .9 + ph[i]) * .8 + wx * .6) * dt, y = arr[o + 1] - 2.6 * dt, z = arr[o + 2] + (Math.cos(t * .7 + ph[i]) * .6 + wz * .6) * dt;
      if (y < 0) { y = TOP; x = Math.random() * L.w; z = Math.random() * L.h; } if (x > L.w) x -= L.w; if (x < 0) x += L.w; if (z > L.h) z -= L.h; if (z < 0) z += L.h;
      arr[o] = x; arr[o + 1] = y; arr[o + 2] = z; }
    p.needsUpdate = true; }
  ATM.mist.forEach((m, i) => { m.material.map.offset.x += dt * (wind === 2 ? .16 * gust : wind ? .05 : .008) * (1 + i * .4); m.material.map.offset.y += dt * (wind === 2 ? .05 : wind ? .015 : .003); });
  if (ATM.debris) { const p = ATM.debris.geometry.attributes.position, { ph, n } = ATM.debris.userData, arr = p.array;
    for (let i = 0; i < n; i++) { const o = i * 3; let x = arr[o] + wx * (.8 + (ph[i] % 1) * .5) * dt, y = arr[o + 1] + Math.sin(t * 3 + ph[i]) * 2.2 * dt + (Math.sin(t * .7 + ph[i] * 3) - .15) * .8 * dt, z = arr[o + 2] + (wz + Math.cos(t * 2.1 + ph[i]) * 2) * dt;
      if (y < .1) y = .1 + Math.random() * 2; if (y > 9) y = 9; if (x > L.w) { x -= L.w; y = Math.random() * 4; } if (z > L.h) z -= L.h; if (z < 0) z += L.h;
      arr[o] = x; arr[o + 1] = y; arr[o + 2] = z; }
    p.needsUpdate = true; }
  if (ATM.streaks) { const p = ATM.streaks.geometry.attributes.position, { len, m } = ATM.streaks.userData, arr = p.array;
    for (let i = 0; i < m; i++) { const o = i * 6; let x = arr[o] + wx * 2.2 * dt, z = arr[o + 2] + wz * 2.2 * dt;
      if (x - len[i] > L.w) { x = -Math.random() * 10; z = Math.random() * L.h; arr[o + 1] = arr[o + 4] = .5 + Math.random() * 9; } if (z > L.h) z -= L.h;
      arr[o] = x; arr[o + 2] = z; arr[o + 3] = x - len[i]; arr[o + 5] = z - len[i] * .33; }
    p.needsUpdate = true; ATM.streaks.material.opacity = .18 + .22 * (gust - .75); }
  if (ATM.flash) {
    if (now > ATM.next) { ATM.until = now + 90 + Math.random() * 120; ATM.next = now + 3500 + Math.random() * 7000; boltAt(); ATM.double = Math.random() < .6; }
    const on = now < ATM.until || (ATM.double && now > ATM.until + 60 && now < ATM.until + 130);
    ATM.flash.intensity = on ? 4.5 : 0; if (ATM.bolt) ATM.bolt.visible = on;
  }
  if (wind) for (const it of L.items) { if (!/^(tree|pine|bush)$/.test(it.kind)) continue; const e = groups.get(it.id); if (!e) continue;   // trees lean and sway in the wind
    if (wind === 2) { e.g.rotation.z = -(.06 + .07 * gust) + Math.sin(t * 3.1 + it.x * .3) * .035; e.g.rotation.x = .03 * gust + Math.sin(t * 2.6 + it.y * .3) * .03; }   // bent hard downwind, whipping
    else { e.g.rotation.z = .035 + Math.sin(t * 1.7 + it.x * .3) * .03; e.g.rotation.x = Math.sin(t * 1.3 + it.y * .3) * .02; } }
}
function calmTrees() { for (const it of L.items) { if (!/^(tree|pine|bush)$/.test(it.kind)) continue; const e = groups.get(it.id); if (e) { e.g.rotation.z = 0; e.g.rotation.x = 0; } } }
function syncItems() {
  const seen = new Set();
  for (const it of L.items) {
    if (!tall(it.kind)) continue;
    seen.add(it.id);
    const s = sig(it), cur = groups.get(it.id);
    const y = isUnit(it) ? (it.z || 0) * .6 : ((it.elev || 0) + groundFt(it.x, it.y)) * .6;
    if (cur && cur.sig === s) { if (cur.g.position.x !== it.x || cur.g.position.y !== y || cur.g.position.z !== it.y) { cur.g.position.set(it.x, y, it.y); shadowsDirty = true; } continue; }
    if (cur) { itemsRoot.remove(cur.g); dispose(cur.g); }
    const g = share(isUnit(it) ? standee(it, coverOf(it)) : build(it)); g.position.set(it.x, y, it.y); itemsRoot.add(g); groups.set(it.id, { g, sig: s }); shadowsDirty = true;
  }
  for (const [id, cur] of groups) if (!seen.has(id)) { itemsRoot.remove(cur.g); dispose(cur.g); groups.delete(id); shadowsDirty = true; }
  cards.length = 0; for (const [, cur] of groups) if (cur.g.userData.card) cards.push(cur.g);
  for (const it of L.items) {                    // cover marks on elements: only near a figure
    const cur = !isUnit(it) && groups.get(it.id); if (!cur) continue;
    const vis = nearFig(it); for (const ch of cur.g.children) if (ch.userData.cover) ch.visible = vis;
  }
  flames.length = 0; glows.length = 0; lamps.length = 0; itemsRoot.traverse(o => { if (o.userData.flame) flames.push(o); if (o.userData.glow || o.userData.lamp) { let p = o; while (p && p.userData.id == null) p = p.parent; o.userData.of = p && p.userData.id; } if (o.userData.glow) glows.push(o); if (o.userData.lamp && !L.items.find(i => i.id === o.userData.of)?.lightsOff) lamps.push(o); });
  setGlow();
  drawMove();
  // fires glow
  const lit = [...L.items.filter(i => i.kind === "fire" || i.dmgFire), ...L.items.filter(i => i.kind === "torch")].slice(0, fires.length);   // campfires and burning ships first, then torches
  world.updateMatrixWorld(true);
  fires.forEach((l, i) => { l.userData.house = false; const it = lit[i]; l.userData.on = !!it; l.userData.k = !it ? 1 : it.kind === "torch" ? .45 : it.dmgFire ? 1.6 : 1;
    if (!it && lamps[i - lit.length]) {             // left-over lights go to the houses: a warm light at the door, on only at night
      const p = world.worldToLocal(lamps[i - lit.length].getWorldPosition(new THREE.Vector3())); l.position.copy(p); l.distance = 26; l.userData.house = true; l.intensity = 14 * night; return; }
    if (it) { l.position.set(it.x, groundFt(it.x, it.y) * .6 + (it.kind === "torch" ? HGT.torch + 1.3 : it.dmgFire ? (HGT[it.kind] || 3) + 6 : HGT.fire * 1.4), it.y); l.distance = it.kind === "torch" ? 22 : it.dmgFire ? 60 : 30; } else l.intensity = 0; });
  const it = SEL && L.items.find(i => i.id === SEL);
  selLine.visible = !!it;
  if (it && isUnit(it)) selLine.visible = false;
  else if (it) {
    const hgt = (it.zft != null ? it.zft * .6 : HGT[it.kind] || .4) + .3, ey = ((it.elev || 0) + groundFt(it.x, it.y)) * .6;
    selLine.scale.set(it.w + 1, hgt, it.h + 1); selLine.position.set(it.x, ey + hgt / 2, it.y); selLine.rotation.y = -it.rot * Math.PI / 180;
  }
}
/* copies share their GPU resources: identical shapes and materials are built once and counted, freed when the last user goes */
const POOL = new Map();
const MKEYS = ["color", "roughness", "metalness", "transparent", "opacity", "alphaTest", "side", "flatShading", "depthWrite", "depthTest", "depthPacking"];
function geoKey(gm) { return gm.userData.custom || gm.type === "BufferGeometry" || !gm.parameters ? null : "g|" + gm.type + "|" + JSON.stringify(gm.parameters); }
function matKey(m) { return "m|" + m.type + "|" + (m.map ? m.map.uuid : "") + "|" + MKEYS.map(k => m[k] && m[k].isColor ? m[k].getHexString() : m[k]).join(","); }
function pooled(res, key) {
  if (!key) return res;
  const p = POOL.get(key);
  if (p) { p.n++; if (p.res !== res) res.dispose(); return p.res; }
  res.userData.pool = key; POOL.set(key, { res, n: 1 }); return res;
}
function share(g) {
  g.traverse(o => {
    if (o.geometry) o.geometry = pooled(o.geometry, geoKey(o.geometry));
    if (o.material && !Array.isArray(o.material) && !o.userData.glow) o.material = pooled(o.material, matKey(o.material));   // lamplight fades per building: never shared
    if (o.customDepthMaterial) o.customDepthMaterial = pooled(o.customDepthMaterial, matKey(o.customDepthMaterial));
  });
  return g;
}
function release(res) {
  const key = res.userData?.pool;
  if (!key) { if (!(res.isMaterial && res.map?.isCanvasTexture)) res.dispose?.(); return; }
  const p = POOL.get(key); if (!p) return;
  if (--p.n <= 0) { POOL.delete(key); res.dispose(); }
}
function dispose(g) { g.traverse(o => { if (o.geometry) release(o.geometry); if (o.material) [].concat(o.material).forEach(release); if (o.customDepthMaterial) release(o.customDepthMaterial); }); }

/* ---------- pointer: left edits, right turns the view, wheel zooms ---------- */
const WHEEL_ZOOM = .0004;     // zoom par pixel de molette : un cran (≈ 50 à 100 px) rapproche de 2 à 4 %
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function aim(e) {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  ray.setFromCamera(ndc, camera);
}
function groundPt(e) {
  aim(e);
  const inv = new THREE.Matrix4().copy(world.matrixWorld).invert();
  const r = ray.ray.clone().applyMatrix4(inv), p = new THREE.Vector3();
  if (terraTop) { const h = ray.intersectObject(terraTop, false)[0]; if (h) { const q = h.point.clone().applyMatrix4(inv); return { x: q.x, y: q.z }; } }
  return r.intersectPlane(plane, p) ? { x: p.x, y: p.z } : null;
}
function pick(e) {
  aim(e);
  const hit = ray.intersectObjects(itemsRoot.children, true).find(h => !h.object.userData.mark);
  let o = hit?.object; while (o && !o.userData.id) o = o.parent;
  if (o) return o.userData.id;
  // flat things: the topmost one under the pointer on the ground
  const pt = groundPt(e); if (!pt) return null;
  const flat = [...L.items].filter(i => !tall(i.kind)).sort((a, b) => KINDS[b.kind].z - KINDS[a.kind].z);
  for (const i of flat) {
    const a = -i.rot * Math.PI / 180, dx = pt.x - i.x, dy = pt.y - i.y;
    const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
    if (Math.abs(lx) <= i.w / 2 && Math.abs(ly) <= i.h / 2) return i.id;
  }
  return null;
}
function down(e) {
  if (e.button !== 0 && e.pointerType === "mouse") return;
  if (e.pointerType === "touch" && !e.isPrimary) { drag = null; return; }
  const pt = groundPt(e); if (!pt) return;
  if (TOOL === "paint") { paint(pt); drag = { paint: true }; return; }
  if (TOOL === "add") {
    if (pt.x < 0 || pt.y < 0 || pt.x > L.w || pt.y > L.h) return;
    const it = item(ADDKIND, pt.x, pt.y, { fixed: true }); L.items.push(it); SEL = it.id; changed();
    drag = { move: it, dx: 0, dy: 0, moved: false, x0: it.x, y0: it.y, added: true }; renderer.domElement.setPointerCapture(e.pointerId); return;     // keep pressing to slide it into place
  }
  let id = pick(e);
  if (id && !editable(L.items.find(i => i.id === id))) id = null;     // locked scenery: the press slides the map instead
  if (id) { const it = L.items.find(i => i.id === id);
    if (isUnit(it)) { unitDown(it); return; }
    SEL = id; drag = { move: it, dx: pt.x - it.x, dy: pt.y - it.y, moved: false, x0: it.x, y0: it.y }; changed(false); return; }
  // empty ground: left-drag slides the map, a plain click clears the selection
  drag = { pan: pt, x: e.clientX, y: e.clientY, moved: false, touch: e.pointerType === "touch" };     // a finger on the ground does not slide the map: two fingers do
  renderer.domElement.setPointerCapture(e.pointerId); renderer.domElement.style.cursor = "grabbing";
}
function move(e) {
  if (orbiting) return;                      // turning the view: nothing else to do
  if (!drag) { if (e.pointerType === "mouse" && TOOL === "select" && !e.buttons) renderer.domElement.style.cursor = (id => id && editable(L.items.find(i => i.id === id)))(pick(e)) ? "grab" : "default"; return; }
  const pt = groundPt(e); if (!pt) return;
  if (drag.pan) {
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return;
    drag.moved = true;
    if (drag.touch) return;
    // keep the grabbed point under the pointer: move the camera and its target by the gap
    const d = new THREE.Vector3(drag.pan.x - pt.x, 0, drag.pan.y - pt.y).applyQuaternion(pivot.quaternion);
    camera.position.add(d); controls.target.add(d); kick(); return;
  }
  if (drag.paint) { paint(pt); return; }
  if (drag.unit) { unitMove(pt); return; }
  if (drag.move) { drag.move.x = clamp(pt.x - drag.dx, 0, L.w); drag.move.y = clamp(pt.y - drag.dy, 0, L.h); drag.moved = true; render(); }
}
function up(e) {
  if (drag?.pan) {
    const click = !drag.moved; drag = null; renderer.domElement.style.cursor = "default";
    if (click && SEL) { SEL = null; changed(false); }
    return;
  }
  onUp(e);
}

/* ---------- loop ---------- */
let raf = 0, pending = 0, shadowsDirty = true;
function kick() { pending = 3; if (!raf && running) raf = requestAnimationFrame(frame); }
let lastT = 0;
function frame(t) {
  raf = 0;
  const dt = lastT ? (t - lastT) / 1000 : 1 / 60; lastT = t;
  let rolling = false;
  try { rolling = stepDice(dt); } catch (err) { console.error("dice", err); abandonRoll(); }
  try { if (stepCelebration(dt, t)) rolling = true; } catch (err) { console.error("nat 20", err); endCelebration(); }
  if (!running) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches || drag || orbiting;
  if (!still) { sway.x += (sway.tx - sway.x) * .08; sway.y += (sway.ty - sway.y) * .08; }
  pivot.rotation.y = -sway.x * .07; pivot.rotation.x = sway.y * .035;      // the board no longer leans after the pointer: sway stays at rest
  if (playing) { light(HOUR + Math.min(dt, .1) * .5); window.dispatchEvent(new CustomEvent("v3hour", { detail: HOUR })); }     // an hour every two seconds
  if (ATM.root && atmoOn()) stepAtmo(dt, t);
  if (sea && seaShader && !matchMedia("(prefers-reduced-motion: reduce)").matches) { seaShader.uniforms.uT.value = t / 1000; if (L.ground === "roughsea") bobShips(t / 1000); }
  for (const f of flames) { const d = f.userData.flame, k = 1 + Math.sin(t / 110 + d.seed) * .12 + Math.sin(t / 47 + d.seed * 2) * .07; f.scale.set(1 + (k - 1) * .4, k, 1 + (k - 1) * .4); f.position.y = d.y0 + d.ht * k / 2;
    if (d.x0 == null) { d.x0 = f.position.x; d.z0 = f.position.z; }
    if (ATM.wind) {                                   // flames lie over downwind: the wind blows toward +x, +z on the board, turned into the item's own frame
      let pr = 0; for (let o = f.parent; o && o !== itemsRoot; o = o.parent) pr += o.rotation.y;
      const lean = (ATM.wind === 2 ? .55 + .25 * (ATM.gust || 1) : .22) + Math.sin(t / 70 + d.seed) * .08, wx0 = .95, wz0 = .32, dx = wx0 * Math.cos(pr) - wz0 * Math.sin(pr), dz = wx0 * Math.sin(pr) + wz0 * Math.cos(pr);
      f.rotation.set(dz * lean, 0, -dx * lean); f.position.x = d.x0 + dx * Math.sin(lean) * d.ht * k / 2; f.position.z = d.z0 + dz * Math.sin(lean) * d.ht * k / 2; f.position.y = d.y0 + Math.cos(lean) * d.ht * k / 2;
    } else { f.rotation.set(0, t / 900 + d.seed, 0); f.position.x = d.x0; f.position.z = d.z0; } }
  for (const f of fires) if (f.userData.on && !f.userData.house) f.intensity = (26 + Math.sin(t / 90 + f.userData.seed) * 5 + Math.sin(t / 37 + f.userData.seed * 3) * 3) * (1 + 1.6 * night) * (f.userData.k || 1);
  const moved = controls.update();
  if (cards.length) {                       // paper figures turn to face the camera
    world.updateMatrixWorld(); const cam = world.worldToLocal(camera.position.clone());
    for (const g of cards) { const a = Math.atan2(cam.x - g.position.x, cam.z - g.position.z); if (Math.abs(g.userData.card.rotation.y - a) > 1e-3) { g.userData.card.rotation.y = a; if (!orbiting) shadowsDirty = true; } }
  }
  if (Math.abs(sway.x - shadowSway.x) > .015 || Math.abs(sway.y - shadowSway.y) > .015) { shadowSway.x = sway.x; shadowSway.y = sway.y; shadowsDirty = true; }
  if (shadowsDirty) { renderer.shadowMap.needsUpdate = true; shadowsDirty = false; }
  renderer.render(scene, camera);
  window.LOUPE3D?.(renderer.domElement);          // the touch magnifier copies the picture while it is still in the canvas
  const swaying = Math.abs(sway.tx - sway.x) > .002 || Math.abs(sway.ty - sway.y) > .002;
  // one frame per screen refresh: controls.update() can call kick() above and schedule a frame already
  if ((moved || swaying || rolling || playing || sea || atmoOn() || fires.some(f => f.userData.on) || pending > 0) && !raf) raf = requestAnimationFrame(frame);
  pending = Math.max(0, pending - 1);
  if (!raf) lastT = 0;                      // the loop rests: the next frame starts fresh, so a throw does not begin with the whole pause simulated at once
}


/* ---------- dice thrown on the table (cannon-es physics, loaded on the first roll) ---------- */
let PHYS = null, pworld = null, diceRoot = null, dice = [], diceDone = null, diceT = 0, diceNudges = 0, diceLabel = null, diceClear = 0;
const DIE_R = 2.3;                                  // radius of a die, in feet at the table's scale
const DIE_COL = { hero: ["#fbf6e9", "#2b1d12"], enemy: ["#8a1c1c", "#fbf6e9"], none: ["#b07d2b", "#fbf6e9"] };   // the manual's parchment, red and gold
const DIE_GEO = {};
function d10Geometry() {
  // pentagonal trapezohedron: two apexes and a zig-zag ring; e is solved so each kite is flat
  const h = 1, flat = e => {
    const top = new THREE.Vector3(0, h, 0), a = new THREE.Vector3(1, e, 0), b = new THREE.Vector3(Math.cos(Math.PI / 5), -e, Math.sin(Math.PI / 5)), c = new THREE.Vector3(Math.cos(2 * Math.PI / 5), e, Math.sin(2 * Math.PI / 5));
    const n = new THREE.Vector3().subVectors(a, top).cross(new THREE.Vector3().subVectors(c, top));
    return n.dot(new THREE.Vector3().subVectors(b, top));
  };
  let lo = .001, hi = .9; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (Math.sign(flat(m)) === Math.sign(flat(lo))) lo = m; else hi = m; }
  const e = (lo + hi) / 2, v = [[0, h, 0], [0, -h, 0]];
  for (let i = 0; i < 10; i++) v.push([Math.cos(i * Math.PI / 5), i % 2 ? -e : e, Math.sin(i * Math.PI / 5)]);
  const R = i => 2 + (i % 10), tris = [];
  for (let k = 0; k < 5; k++) {
    const a = R(2 * k), b = R(2 * k + 1), c = R(2 * k + 2);
    tris.push([0, c, b], [0, b, a]);                 // upper kite: apex, two upper ring points, the lower one between
    const d = R(2 * k + 1), f = R(2 * k + 2), g = R(2 * k + 3);
    tris.push([1, d, f], [1, f, g]);                 // lower kite
  }
  const pos = [];
  for (const t of tris) for (const i of t) pos.push(...v[i]);
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  // keep outward winding
  const p = geo.attributes.position, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  for (let t = 0; t < p.count / 3; t++) {
    A.fromBufferAttribute(p, t * 3); B.fromBufferAttribute(p, t * 3 + 1); C.fromBufferAttribute(p, t * 3 + 2);
    const n = new THREE.Vector3().subVectors(B, A).cross(new THREE.Vector3().subVectors(C, A)), mid = A.clone().add(B).add(C);
    if (n.dot(mid) < 0) { p.setXYZ(t * 3 + 1, C.x, C.y, C.z); p.setXYZ(t * 3 + 2, B.x, B.y, B.z); }
  }
  return geo;
}
function dieShape(sides) {
  if (DIE_GEO[sides]) return DIE_GEO[sides];
  let g = sides === 4 ? new THREE.TetrahedronGeometry(1) : sides === 6 ? new THREE.BoxGeometry(1.2, 1.2, 1.2) : sides === 8 ? new THREE.OctahedronGeometry(1)
    : sides === 10 ? d10Geometry() : sides === 12 ? new THREE.DodecahedronGeometry(1) : new THREE.IcosahedronGeometry(1);
  g = g.index ? g.toNonIndexed() : g;
  const p = g.attributes.position, faces = [], A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  for (let t = 0; t < p.count / 3; t++) {
    A.fromBufferAttribute(p, t * 3); B.fromBufferAttribute(p, t * 3 + 1); C.fromBufferAttribute(p, t * 3 + 2);
    const n = new THREE.Vector3().subVectors(B, A).cross(new THREE.Vector3().subVectors(C, A)).normalize();
    let f = faces.find(f => f.n.dot(n) > .999);
    if (!f) { f = { n, tris: [], verts: [] }; faces.push(f); }
    f.tris.push([A.clone(), B.clone(), C.clone()]);
    for (const q of [A, B, C]) if (!f.verts.some(w => w.distanceTo(q) < 1e-4)) f.verts.push(q.clone());
  }
  // one material group per face, its UVs centred on the face so a number can sit in the middle
  const pos = [], uv = [], geo = new THREE.BufferGeometry();
  faces.forEach((f, i) => {
    const c = f.verts.reduce((s, q) => s.add(q), new THREE.Vector3()).divideScalar(f.verts.length);
    const t = f.verts[0].clone().sub(c).normalize(), b = new THREE.Vector3().crossVectors(f.n, t), R = Math.max(...f.verts.map(q => q.distanceTo(c)));
    f.c = c; f.t = t; f.b = b; f.R = R; f.value = i + 1;
    const start = pos.length / 3;
    for (const tri of f.tris) for (const q of tri) { pos.push(q.x, q.y, q.z); const d = q.clone().sub(c); uv.push(.5 + d.dot(t) / (2 * R) * .98, .5 + d.dot(b) / (2 * R) * .98); }
    geo.addGroup(start, f.tris.length * 3, i);
  });
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
  // the physics hull: unique corners, faces as triangles
  const corners = [];
  const idx = q => { let i = corners.findIndex(w => w.distanceTo(q) < 1e-4); if (i < 0) { corners.push(q.clone()); i = corners.length - 1; } return i; };
  const hullFaces = faces.flatMap(f => f.tris.map(tri => tri.map(idx)));
  return DIE_GEO[sides] = { geo, faces, corners, hullFaces };
}
const faceTex = new Map();
// the dice set chosen in the manual (../des-jeux.js): heroes' and free dice wear it; enemies' dice stay red, so the table shows who rolled
const dieSet = col => col !== "enemy" && window.DES_JEUX ? DES_JEUX.get() : null;
function numberTex(sides, face, faces, col, set, glow) {
  const key = sides + ":" + face.value + ":" + col + ":" + (set ? set.id : "") + (glow ? ":glow" : "");
  if (faceTex.has(key)) return faceTex.get(key);
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d"), [bg, ink] = set ? (sides === 20 ? set.d20 : set.d) : DIE_COL[col];
  if (glow) { x.fillStyle = "#000"; x.fillRect(0, 0, 128, 128); }            // the glow map: only the numbers shine
  else if (set) DES_JEUX.paintFace(x, 128, set, bg, face.value * 7 + sides);
  else { x.fillStyle = bg; x.fillRect(0, 0, 128, 128); }
  x.textAlign = "center"; x.textBaseline = "middle";
  const m = set && !glow ? set.m : {}, put = (txt, px, py, fs) => {               // a number with the set's finish: engraved, outlined, carved or glowing
    x.font = `700 ${fs}px Cinzel,Georgia,serif`;
    if (m.engrave) { x.fillStyle = "rgba(255,255,255,.45)"; x.fillText(txt, px + 1.2, py + 1.2); }
    if (m.clear) { x.strokeStyle = "rgba(10,40,70,.75)"; x.lineWidth = Math.max(2, fs * .09); x.lineJoin = "round"; x.strokeText(txt, px, py); }
    if (m.grain) { x.shadowColor = "rgba(0,0,0,.45)"; x.shadowBlur = 2; }
    if (m.glow) { x.shadowColor = ink; x.shadowBlur = fs * .25; }
    x.fillStyle = ink; x.fillText(txt, px, py); x.shadowBlur = 0;
  };
  const tri = face.verts.length === 3;
  if (sides === 4) {
    // a d4 shows its result at the top corner: near each corner, the number of the face opposite it
    for (const q of face.verts) {
      const opp = faces.find(f => !f.verts.some(w => w.distanceTo(q) < 1e-4));
      const d = q.clone().sub(face.c), u = d.dot(face.t) / (2 * face.R) * .98, v = d.dot(face.b) / (2 * face.R) * .98;
      x.save(); x.translate(64 + u * 128 * .62, 64 - v * 128 * .62); x.rotate(Math.atan2(u, v)); put(opp.value, 0, 2, 30); x.restore();
    }
  } else {
    const n = face.value, big = sides === 6 ? 64 : tri ? 40 : 50;
    put(n, 64, tri ? 70 : 66, n > 9 ? big * .85 : big);
    x.fillStyle = ink; if (n === 6 || n === 9) x.fillRect(64 - big * .22, (tri ? 70 : 66) + big * .42, big * .44, 4);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  faceTex.set(key, t); return t;
}
let diceEnv = null;
function dieMats(s, sh, col) {
  const set = dieSet(col);
  if (!set) return sh.faces.map(f => new THREE.MeshStandardMaterial({ map: numberTex(s, f, sh.faces, col), roughness: .45, metalness: .05 }));
  if (!diceEnv) try { const et = new THREE.CanvasTexture(DES_JEUX.envCanvas()); et.mapping = THREE.EquirectangularReflectionMapping; et.colorSpace = THREE.SRGBColorSpace; const pm = new THREE.PMREMGenerator(renderer); diceEnv = pm.fromEquirectangular(et).texture; pm.dispose(); et.dispose(); } catch (e) { diceEnv = false; }
  return sh.faces.map(f => {
    const o = { map: numberTex(s, f, sh.faces, col, set), roughness: set.m.r, metalness: set.m.mt, envMap: diceEnv || null, envMapIntensity: set.m.env };
    if (set.m.clear) o.transparent = true;
    if (set.m.glow) Object.assign(o, { emissive: new THREE.Color(0xffffff), emissiveMap: numberTex(s, f, sh.faces, col, set, true), emissiveIntensity: set.m.glow });
    return new THREE.MeshStandardMaterial(o);
  });
}
async function physics() {
  if (PHYS) return PHYS;
  PHYS = await import("cannon-es");
  pworld = new PHYS.World({ gravity: new PHYS.Vec3(0, -70, 0) });
  pworld.allowSleep = true; pworld.broadphase = new PHYS.SAPBroadphase(pworld);
  pworld.defaultContactMaterial.friction = .6; pworld.defaultContactMaterial.restitution = .3;   // felt, not ice: the dice grip and tumble instead of sliding
  const floor = new PHYS.Body({ mass: 0, shape: new PHYS.Plane() }); floor.quaternion.setFromEuler(-Math.PI / 2, 0, 0); pworld.addBody(floor); floorBody = floor;
  diceRoot = new THREE.Group(); world.add(diceRoot);
  return PHYS;
}
let tableBodies = [], floorBody = null;
function tableColliders() {
  // the board's edges and whatever stands on it, as boxes
  for (const b of tableBodies) pworld.removeBody(b);
  tableBodies = [];
  const box = (hx, hy, hz, x, y, z, ry) => { const b = new PHYS.Body({ mass: 0, shape: new PHYS.Box(new PHYS.Vec3(hx, hy, hz)) }); b.position.set(x, y, z); if (ry) b.quaternion.setFromEuler(0, ry, 0); pworld.addBody(b); tableBodies.push(b); };
  box(4, 30, L.h / 2 + 8, -4, 30, L.h / 2); box(4, 30, L.h / 2 + 8, L.w + 4, 30, L.h / 2);
  box(L.w / 2 + 8, 30, 4, L.w / 2, 30, -4); box(L.w / 2 + 8, 30, 4, L.w / 2, 30, L.h + 4);
  box(L.w / 2 + 8, 1, L.h / 2 + 8, L.w / 2, 61, L.h / 2);                                         // and a lid, so nothing leaves the box
  if (floorBody) floorBody.position.y = terraBase;
  if (terra) {
    // the relief: one height grid over the whole board (a column per hexagon made thousands of bodies: a throw then took seconds to work out)
    const es = 1.25, nx = Math.ceil(L.w / es) + 1, nz = Math.ceil(L.h / es) + 1, data = [];
    for (let i = 0; i < nx; i++) { const col = []; for (let j = 0; j < nz; j++) { const x = Math.min(i * es, L.w), z = Math.max(L.h - j * es, 0), [q, r] = hexQR(x, z); col.push(Math.max(heightFn(q, r)(x, z), terraBase)); } data.push(col); }
    const b = new PHYS.Body({ mass: 0, shape: new PHYS.Heightfield(data, { elementSize: es }) });
    b.quaternion.setFromEuler(-Math.PI / 2, 0, 0); b.position.set(0, 0, L.h); pworld.addBody(b); tableBodies.push(b);   // its rows run along x, its columns from the far edge back to the near one
  }
  // everything standing on the board, shaped close to what is drawn: one collider per solid part
  world.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(world.matrixWorld).invert(), m = new THREE.Matrix4();
  const P = new THREE.Vector3(), Q = new THREE.Quaternion(), Sc = new THREE.Vector3(), c = new THREE.Vector3(), sz = new THREE.Vector3();
  const add = (shape, pos, quat) => { const b = new PHYS.Body({ mass: 0, shape }); b.position.set(pos.x, pos.y, pos.z); b.quaternion.set(quat.x, quat.y, quat.z, quat.w); pworld.addBody(b); tableBodies.push(b); };
  for (const [id, cur] of groups) {
    const g = cur.g;
    if (g.userData.unit) {        // a figure: its round base and the paper figure above it, as one post
      const u = L.items.find(i => i.id === id); if (!u || u.hidden) continue;
      const ht = fallen(u) ? 1.2 : figH(KINDS[u.kind]) + .45; add(new PHYS.Cylinder(2.2, 2.3, ht, 10), new THREE.Vector3(g.position.x, g.position.y + ht / 2, g.position.z), new THREE.Quaternion());
      continue;
    }
    g.traverse(o => {
      if (!o.isMesh || !o.visible || o.userData.noHit) return;
      if (o.geometry.type === "PlaneGeometry" || o.geometry.type === "CircleGeometry") return;   // painted cards, sails, flags, washes
      const mat = Array.isArray(o.material) ? o.material[0] : o.material;
      if (mat && mat.transparent && mat.opacity < .95) return;          // flames, glow
      const geo = o.geometry; if (!geo.boundingBox) geo.computeBoundingBox();
      m.multiplyMatrices(inv, o.matrixWorld); m.decompose(P, Q, Sc);
      geo.boundingBox.getCenter(c); geo.boundingBox.getSize(sz);
      const ex = Math.abs(sz.x * Sc.x) / 2, ey = Math.abs(sz.y * Sc.y) / 2, ez = Math.abs(sz.z * Sc.z) / 2;
      if (Math.max(ex, ey, ez) < .35 || [ex, ey, ez].sort((a, b) => a - b)[1] < .12) return;   // ropes, pegs, pebbles
      const pos = c.clone().applyMatrix4(o.matrixWorld).applyMatrix4(inv);
      const t = geo.type, p = geo.parameters || {}, hit = o.userData.hit;
      if (hit === "ellipsoid") { add(ellipsoid(ex, ey, ez), pos, Q); return; }
      if (hit === "cyl") { add(prism(ex, ez, ex, ez, ey * 2, 12), pos, Q); return; }
      if (hit === "tree") {                                       // a trunk post and the crown above it
        const ground = pos.y - ey, crownLow = ground + ey * 2 * .45, tr = Math.min(1, Math.min(ex, ez) * .2);
        add(prism(tr, tr, tr * 1.3, tr * 1.3, crownLow - ground + 1, 8), new THREE.Vector3(pos.x, ground + (crownLow - ground + 1) / 2, pos.z), Q);
        const ch = (ground + ey * 2 - crownLow) / 2; add(ellipsoid(ex, ch, ez), new THREE.Vector3(pos.x, crownLow + ch, pos.z), Q); return;
      }
      if (t === "CylinderGeometry" || t === "ConeGeometry") {      // round posts, cones, oval rocks and tables
        const rt = Math.max(t === "ConeGeometry" ? .05 : p.radiusTop, .05), rb = Math.max(t === "ConeGeometry" ? p.radius : p.radiusBottom, .05), sx = Math.abs(Sc.x), sz = Math.abs(Sc.z);
        add(prism(rt * sx, rt * sz, rb * sx, rb * sz, p.height * Math.abs(Sc.y), 12), pos, Q);
      } else if (t === "SphereGeometry" || t === "IcosahedronGeometry" || t === "DodecahedronGeometry" || t === "LatheGeometry") {
        add(ellipsoid(ex, ey, ez), pos, Q);                          // leaves, domes, round stones
      } else add(new PHYS.Box(new PHYS.Vec3(Math.max(ex, .1), Math.max(ey, .1), Math.max(ez, .1))), pos, Q);
    });
  }
}
function prism(tx, tz, bx, bz, h, n) {
  const v = [], f = [];
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; v.push(new PHYS.Vec3(Math.cos(a) * bx, -h / 2, -Math.sin(a) * bz)); }
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; v.push(new PHYS.Vec3(Math.cos(a) * tx, h / 2, -Math.sin(a) * tz)); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; f.push([i, j, n + j, n + i]); }
  f.push([...Array(n).keys()].map(i => n + i));           // top, counter-clockwise seen from above
  f.push([...Array(n).keys()].map(i => n - 1 - i));       // bottom
  return new PHYS.ConvexPolyhedron({ vertices: v, faces: f });
}
let ICO = null;
function ellipsoid(ex, ey, ez) {
  if (!ICO) { const g = mergeVertices(new THREE.IcosahedronGeometry(1, 1).deleteAttribute("normal").deleteAttribute("uv")), a = g.attributes.position, ix = g.index; ICO = { v: [], f: [] }; for (let i = 0; i < a.count; i++) ICO.v.push([a.getX(i), a.getY(i), a.getZ(i)]); for (let i = 0; i < ix.count; i += 3) ICO.f.push([ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]); }
  return new PHYS.ConvexPolyhedron({ vertices: ICO.v.map(([x, y, z]) => new PHYS.Vec3(x * ex, y * ey, z * ez)), faces: ICO.f });
}
const DICE_PACE = 1.1;      // the throw plays a little faster than it was simulated (Ced: 1.43 was too fast, 30 % slower since 2026-12-17)
const DICE_STAY = 7000;      // the dice stay on the table this long after they land (ms), then go
function clearDice() {
  clearTimeout(diceClear); endCelebration();
  for (const d of dice) { diceRoot.remove(d.mesh); pworld.removeBody(d.body); for (const m of d.mesh.material) m.dispose(); }
  dice = [];
  if (diceLabel) { diceRoot.remove(diceLabel); diceLabel.material.map.dispose(); diceLabel.material.dispose(); diceLabel = null; }
  shadowsDirty = true; kick();
}
// the height of whatever stands at (x, z), so a die is never born inside a wall, a roof or a tree
function topAtXZ(x, z, from = 58) {
  const res = new PHYS.RaycastResult();
  pworld.raycastClosest(new PHYS.Vec3(x, from, z), new PHYS.Vec3(x, -1, z), { skipBackfaces: true, collisionFilterMask: 1 | 4 }, res);
  return res.hasHit ? res.hitPointWorld.y : 0;
}
// turn a die so its best face lies flat (used when a die cannot come to rest on its own)
function flatPose(d) {
  const q = new THREE.Quaternion(d.body.quaternion.x, d.body.quaternion.y, d.body.quaternion.z, d.body.quaternion.w);
  const f = d.sh.faces.find(f => f.value === readDie(d).value), n = f.n.clone().applyQuaternion(q), up = new THREE.Vector3(0, d.sides === 4 ? -1 : 1, 0);
  const fix = new THREE.Quaternion().setFromUnitVectors(n, up).multiply(q);
  const low = Math.min(...d.sh.corners.map(c => c.clone().multiplyScalar(DIE_R).applyQuaternion(fix).y));
  const p = new THREE.Vector3(d.body.position.x, 0, d.body.position.z);
  p.y = topAtXZ(p.x, p.z, d.body.position.y) - low;                                  // sit flat on what is right under it, never left hanging in the air nor dropped through a tree
  return { q: fix, p };
}
function setPose(d, p, q) {
  d.body.position.set(p.x, p.y, p.z); d.body.quaternion.set(q.x, q.y, q.z, q.w); d.body.velocity.set(0, 0, 0); d.body.angularVelocity.set(0, 0, 0);
  d.body.previousPosition.copy(d.body.position); d.body.interpolatedPosition.copy(d.body.position); d.body.previousQuaternion.copy(d.body.quaternion); d.body.interpolatedQuaternion.copy(d.body.quaternion);
  d.mesh.position.copy(p); d.mesh.quaternion.copy(q);
}
function layFlat(d) { const { p, q } = flatPose(d); setPose(d, p, q); }
// ready before the first throw: the physics loaded, the dice shaders compiled and their faces painted, so the first die does not stall the table
let diceWarm = null, warmMats = [];
function warmDice() {
  if (diceWarm) return diceWarm;
  return diceWarm = physics().then(() => {
    if (!running) { diceWarm = null; return; }
    world.updateMatrixWorld(true);
    for (const col of ["hero", "enemy"]) for (const s of [20, 6]) {
      const sh = dieShape(s), mats = dieMats(s, sh, col), mesh = new THREE.Mesh(sh.geo, mats);
      mesh.scale.setScalar(DIE_R); mesh.castShadow = mesh.receiveShadow = true; diceRoot.add(mesh);
      try { renderer.compile(scene, camera); for (const m of mats) { if (m.map) renderer.initTexture(m.map); if (m.emissiveMap) renderer.initTexture(m.emissiveMap); } } finally { diceRoot.remove(mesh); }
      warmMats.push(...mats);          // kept, never drawn: disposing them would throw the compiled shaders away again
    }
  }).catch(e => { diceWarm = null; console.warn("dice warm-up", e); });
}
let rollSeq = 0;
async function roll(sides, who, aim, keep, want) {
  abandonRoll();
  const seq = ++rollSeq;
  await physics();
  if (seq !== rollSeq) return null;                 // a newer throw started while physics loaded
  const stay = keep && keep.length ? dice.filter((d, i) => keep.includes(i)) : [];
  if (stay.length) {                                // a reroll: the dice that are not rerolled stay where they lie, fixed, and the new ones bounce off them
    clearTimeout(diceClear); endCelebration();
    for (const d of dice) if (!stay.includes(d)) { diceRoot.remove(d.mesh); pworld.removeBody(d.body); for (const m of d.mesh.material) m.dispose(); }
    if (diceLabel) { diceRoot.remove(diceLabel); diceLabel.material.map.dispose(); diceLabel.material.dispose(); diceLabel = null; }
    dice = stay;
    for (const d of stay) { d.kept = true; d.body.type = PHYS.Body.STATIC; d.body.mass = 0; d.body.updateMassProperties(); d.body.velocity.set(0, 0, 0); d.body.angularVelocity.set(0, 0, 0); }
    tableColliders();
  } else { clearDice(); tableColliders(); }
  const col = who ? (KINDS[who.kind].unit === "hero" ? "hero" : "enemy") : "none";
  const ox = who ? who.x : L.w / 2, oz = who ? who.y : L.h / 2;
  // throw towards the middle of the board, landing a few cells from the figure
  let dx = L.w / 2 - ox, dz = L.h / 2 - oz; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
  const jit = () => Math.random() - .5;
  const spawn = (body, i) => {
    const side = (i - (sides.length - 1) / 2) * 3.6;
    body.position.set(clamp(ox - dx * 2 + -dz * side + jit(), 3, L.w - 3), 12 + i * .6, clamp(oz - dz * 2 + dx * side + jit(), 3, L.h - 3));
    body.quaternion.setFromEuler(Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3);
    const sp = 14 + Math.random() * 6;
    body.velocity.set(dx * sp + jit() * 4, 4 + Math.random() * 3, dz * sp + jit() * 4);
    body.angularVelocity.set(jit() * 30, jit() * 30, jit() * 30);
    if (aim) {                                // thrown by hand: from where the pointer let go, with its speed
      let vx = aim.vx * .6, vz = aim.vy * .6; const sp = Math.hypot(vx, vz);
      if (sp > 60) { vx *= 60 / sp; vz *= 60 / sp; }
      if (sp < 3) { vx = jit() * 4; vz = jit() * 4; }
      const ax = clamp(aim.x + jit() * 2.5, 2, L.w - 2), az = clamp(aim.y + jit() * 2.5, 2, L.h - 2);
      body.position.set(ax + (i % 3 - 1) * 2.2, 8 + i * .7, az + (Math.floor(i / 3) % 3 - 1) * 2.2);
      body.velocity.set(vx + jit() * 3, -2 + Math.random() * 3, vz + jit() * 3);
      body.angularVelocity.set(jit() * 30 + vz * .4, jit() * 30, jit() * 30 - vx * .4);
    }
    { const top = topAtXZ(body.position.x, body.position.z); if (body.position.y < top + DIE_R * 1.8) body.position.y = top + DIE_R * 1.8 + i * .6; }
    body.linearDamping = .05; body.angularDamping = .08; body.wakeUp();
  };
  const fresh = [];
  sides.forEach((s, i) => {
    const sh = dieShape(s), mats = dieMats(s, sh, col);
    const mesh = new THREE.Mesh(sh.geo, mats); mesh.scale.setScalar(DIE_R); mesh.castShadow = true; mesh.receiveShadow = true; mesh.visible = false; diceRoot.add(mesh);
    const shape = s === 6 ? new PHYS.Box(new PHYS.Vec3(.6 * DIE_R, .6 * DIE_R, .6 * DIE_R))
      : new PHYS.ConvexPolyhedron({ vertices: sh.corners.map(q => new PHYS.Vec3(q.x * DIE_R, q.y * DIE_R, q.z * DIE_R)), faces: sh.hullFaces });
    const body = new PHYS.Body({ mass: 1, shape, collisionFilterGroup: 2, sleepSpeedLimit: .25, sleepTimeLimit: .35 });
    pworld.addBody(body);
    const d = { sides: s, mesh, body, sh }; dice.push(d); fresh.push(d);
  });
  // like the manual's tray: the whole throw is worked out now, in a few milliseconds, then played back frame by frame.
  // A throw that ends leaning on a tree or a figure, or takes too long, is thrown again (unseen) — the first clean one is kept.
  let best = null;
  for (let a = 0; a < 5; a++) {
    fresh.forEach((d, i) => spawn(d.body, i));
    const rec = simulateThrow();
    if (!best || rec.score < best.score) best = rec;
    if (rec.score < 3) break;
  }
  // des faces voulues (le même jet vu chez tous) : la face qui tombe en haut porte le nombre voulu — on échange les deux faces peintes
  if (want) fresh.forEach((d, i) => {
    const w = Math.round(+want[i]), a = best.vals[i];
    if (!(w >= 1 && w <= d.sides) || w === a) return;
    const m = d.mesh.material.slice(); [m[a - 1], m[w - 1]] = [m[w - 1], m[a - 1]]; d.mesh.material = m;
    d.swap = [a, w]; best.vals[i] = w;
  });
  for (const d of dice) { const f = best.final.get(d); if (f) setPose(d, f.p, f.q); d.body.sleep(); }
  diceT = 0; diceNudges = 0; DICE_PLAY = { rec: best, t: 0 };
  for (const d of fresh) d.mesh.visible = true;
  stepPlay(0);
  return new Promise(res => { diceDone = res; kick(); });
}
// a roll that cannot finish on the table (view hidden, physics error, a new throw, too long): its caller gets the faces showing now
function abandonRoll() {
  const play = DICE_PLAY; DICE_PLAY = null;
  if (play) for (const d of dice) { d.mesh.position.copy(d.body.position); d.mesh.quaternion.copy(d.body.quaternion); }   // played to the end at once: the dice already lie where the throw ends
  const done = diceDone; diceDone = null; if (!done) return;
  if (play) { kick(); done(play.rec.vals); return; }
  let vals = null; try { const live = dice.filter(d => !d.kept); if (live.length) { live.forEach(layFlat); vals = live.map(shownValue); kick(); } } catch (e) { }
  clearTimeout(diceClear); diceClear = setTimeout(clearDice, DICE_STAY);   // a cut-short throw leaves its dice too: they go like the others, not at the next throw
  done(vals);
}
function readDie(d) {
  const q = new THREE.Quaternion(d.body.quaternion.x, d.body.quaternion.y, d.body.quaternion.z, d.body.quaternion.w);
  let best = null, bd = -2;
  for (const f of d.sh.faces) { const n = f.n.clone().applyQuaternion(q), s = d.sides === 4 ? -n.y : n.y; if (s > bd) { bd = s; best = f; } }
  return { value: best.value, flat: bd };
}
// the number a die shows: its face, or the face painted there (a shared throw swaps two faces' paint)
const shownValue = d => { const v = readDie(d).value; return d.swap ? (v === d.swap[0] ? d.swap[1] : v === d.swap[1] ? d.swap[0] : v) : v; };
// the throw, run ahead of time: a frame every 1/60 s for each die, then the face each one shows
const SIM_DT = 1 / 60;
let DICE_PLAY = null;
function simulateThrow() {
  const live = dice.filter(d => !d.kept), frames = [];
  const snap = () => { const f = new Float32Array(dice.length * 7); dice.forEach((d, i) => { const p = d.body.position, q = d.body.quaternion; f.set([p.x, p.y, p.z, q.x, q.y, q.z, q.w], i * 7); }); frames.push(f); };
  snap();
  let t = 0, nudges = 0;
  for (const d of live) d.rest = null;
  for (let n = 0; n < 60 * 7; n++) {
    pworld.step(SIM_DT); t += SIM_DT;
    // the table's felt: past the first bounces, a die that touches something slows down for good; in the air it flies freely
    const touch = new Set(); for (const c of pworld.contacts) { touch.add(c.bi); touch.add(c.bj); }
    for (const d of live) { const on = t > .8 && touch.has(d.body), k = on ? Math.min(1, (t - .8) * 1.2) : 0; d.body.linearDamping = .05 + k * .75; d.body.angularDamping = .08 + k * .8; }
    for (const d of live) if (d.body.position.y < -2 || d.body.position.x < -6 || d.body.position.x > L.w + 6 || d.body.position.z < -6 || d.body.position.z > L.h + 6) { d.body.position.set(clamp(d.body.position.x, 3, L.w - 3), 14, clamp(d.body.position.z, 3, L.h - 3)); d.body.velocity.set(0, -5, 0); }
    snap();
    // a die that has hardly moved for a quarter of a second has stopped, even if the contacts keep it trembling
    for (const d of live) {
      const b = d.body, r = d.rest, qd = r ? Math.abs(r.q.x * b.quaternion.x + r.q.y * b.quaternion.y + r.q.z * b.quaternion.z + r.q.w * b.quaternion.w) : 0;
      if (!r || b.position.distanceTo(r.p) > .12 || qd < .9996) d.rest = { p: b.position.clone(), q: b.quaternion.clone(), t };
    }
    if (t > .5 && live.every(d => d.body.sleepState === PHYS.Body.SLEEPING || t - d.rest.t > .25)) {
      const cocked = live.filter(d => readDie(d).flat < .9);
      if (cocked.length && nudges < 1 && t < 4) {          // leaning on something: tip it over towards the face it nearly shows
        nudges++;
        for (const d of cocked) {
          const b = d.body, q = new THREE.Quaternion(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w), f = d.sh.faces.find(f => f.value === readDie(d).value);
          const nn = f.n.clone().applyQuaternion(q); if (d.sides === 4) nn.negate();
          const ax = new THREE.Vector3().crossVectors(nn, new THREE.Vector3(0, 1, 0)); if (ax.lengthSq() < 1e-6) ax.set(1, 0, 0); ax.normalize();
          b.wakeUp(); b.velocity.set(nn.x * 3, 3, nn.z * 3); b.angularVelocity.set(ax.x * 7, ax.y * 7, ax.z * 7); d.rest = null;
        }
        continue;
      }
      break;
    }
  }
  // the end: whatever still leans turns flat in a short ease (as the manual's dice do); a die tilted on a slope stays as it lies
  const reads = live.map(readDie), final = new Map(), ease = [];
  for (const d of dice) final.set(d, { p: new THREE.Vector3(d.body.position.x, d.body.position.y, d.body.position.z), q: new THREE.Quaternion(d.body.quaternion.x, d.body.quaternion.y, d.body.quaternion.z, d.body.quaternion.w) });
  live.forEach((d, i) => { if (reads[i].flat < .9) { const to = flatPose(d), from = final.get(d); ease.push({ i: dice.indexOf(d), from: { p: from.p.clone(), q: from.q.clone() }, to }); final.set(d, to); } });
  const cocked = ease.length;
  if (ease.length) {
    const last = frames[frames.length - 1], P = new THREE.Vector3(), Q = new THREE.Quaternion();
    for (let k = 1; k <= 18; k++) {
      const e = 1 - Math.pow(1 - k / 18, 3), f = last.slice();
      for (const m of ease) { P.lerpVectors(m.from.p, m.to.p, e); Q.slerpQuaternions(m.from.q, m.to.q, e); f.set([P.x, P.y, P.z, Q.x, Q.y, Q.z, Q.w], m.i * 7); }
      frames.push(f);
    }
  }
  return { frames, dur: (frames.length - 1) * SIM_DT, final, vals: reads.map(r => r.value), score: cocked * 10 + nudges * 3 + Math.max(0, t - 2) * 2 };
}
// playback, at the screen's own pace: between two recorded frames, the pose is blended, so 60, 120 or 144 Hz all glide
function stepPlay(dt) {
  const P = DICE_PLAY, fr = P.rec.frames; P.t = Math.min(P.t + Math.min(dt, .1) * DICE_PACE, P.rec.dur);
  const x = P.t / SIM_DT, i0 = Math.min(Math.floor(x), fr.length - 1), i1 = Math.min(i0 + 1, fr.length - 1), k = x - i0, a = fr[i0], b = fr[i1];
  const Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion();
  dice.forEach((d, i) => {
    const o = i * 7; if (o + 6 >= a.length) return;
    d.mesh.position.set(a[o] + (b[o] - a[o]) * k, a[o + 1] + (b[o + 1] - a[o + 1]) * k, a[o + 2] + (b[o + 2] - a[o + 2]) * k);
    Q0.set(a[o + 3], a[o + 4], a[o + 5], a[o + 6]); Q1.set(b[o + 3], b[o + 4], b[o + 5], b[o + 6]); d.mesh.quaternion.slerpQuaternions(Q0, Q1, k);
  });
  shadowsDirty = true;
  return P.t >= P.rec.dur;
}
function stepDice(dt) {
  if (diceDone && !dice.length) { abandonRoll(); return false; }
  if (!dice.length || !diceDone || !DICE_PLAY) return false;
  if (!stepPlay(dt)) return true;
  const vals = DICE_PLAY.rec.vals; DICE_PLAY = null;
  for (const d of dice) { d.mesh.position.copy(d.body.position); d.mesh.quaternion.copy(d.body.quaternion); }
  const done = diceDone; diceDone = null;
  showDiceTotal(dice.map(shownValue));            // the label shows every die on the table, the kept ones first
  done(vals);
  return false;
}
function showDiceTotal(vals) {
  const c = dice.reduce((s, d) => s.add(d.mesh.position), new THREE.Vector3()).divideScalar(dice.length);
  const { t, a } = labelTex(vals.join(" · "), "#8a1c1c");
  diceLabel = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false }));
  diceLabel.scale.set(3 * a, 3, 1); diceLabel.position.set(c.x, 8, c.z); diceLabel.renderOrder = 9; diceRoot.add(diceLabel);
  clearTimeout(diceClear); diceClear = setTimeout(clearDice, DICE_STAY);
  kick();
}

/* ---------- a natural 20: the die rises, glows in every colour, and the table bursts into fireworks and stars ---------- */
let CEL = null, celTex = null;
function celTextures() {
  if (celTex) return celTex;
  const mk = draw => { const c = document.createElement("canvas"); c.width = c.height = 64; draw(c.getContext("2d")); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const glow = mk(x => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "#fff"); g.addColorStop(.25, "rgba(255,255,255,.85)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  const star = mk(x => {
    x.translate(32, 32); x.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 11 : 29, a = i * Math.PI / 5 - Math.PI / 2; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    x.closePath(); x.shadowColor = "#fff"; x.shadowBlur = 6; x.fillStyle = "#fff"; x.fill();
  });
  const twinkle = mk(x => {                         // a four-pointed sparkle
    x.translate(32, 32); x.fillStyle = "#fff"; x.shadowColor = "#fff"; x.shadowBlur = 8;
    x.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 4 : 30, a = i * Math.PI / 4; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.fill();
  });
  return celTex = { glow, star, twinkle };
}
function celebrate() {
  const hits = dice.filter(d => d.sides === 20 && shownValue(d) === 20);
  if (!hits.length) return false;
  endCelebration();
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, tex = celTextures();
  const N = 1800, pos = new Float32Array(N * 3), col = new Float32Array(N * 4), geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.BufferAttribute(col, 4));     // with alpha: the sparks fade, and stay bright on a light board
  const sparks = new THREE.Points(geo, new THREE.PointsMaterial({ size: 1.3, map: tex.glow, vertexColors: true, transparent: true, depthWrite: false }));
  sparks.frustumCulled = false; sparks.renderOrder = 10; diceRoot.add(sparks);
  const glow = new THREE.PointLight("#ffd36b", 0, 40, 1.6); diceRoot.add(glow);
  CEL = {
    t: 0, calm, sparks, glow, N, P: Array.from({ length: N }, () => ({ life: 0 })), next: 0, burstT: 0, sprites: [], rings: [],
    dice: hits.map((d, i) => ({ d, base: d.mesh.position.clone(), q: d.mesh.quaternion.clone(), seed: i * 1.7, em: d.mesh.material.map(m => [m.emissive.clone(), m.emissiveIntensity, m.emissiveMap]) })),
    label: diceLabel && { s: diceLabel, y: diceLabel.position.y, sc: diceLabel.scale.clone() },
  };
  if (!calm) for (const c of CEL.dice) { ring(c.base, 0); ring(c.base, .18); burst(c.base.clone().setY(c.base.y + 4), 140, Math.random()); }
  clearTimeout(diceClear); diceClear = setTimeout(clearDice, DICE_STAY + 3000);
  kick(); return true;
}
function ring(at, delay) {                          // a golden shock wave on the table
  const m = new THREE.Mesh(new THREE.RingGeometry(.8, 1.2, 48), new THREE.MeshBasicMaterial({ color: "#f2a91a", transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2; m.position.set(at.x, at.y - DIE_R * .7, at.z); m.renderOrder = 10; diceRoot.add(m);
  CEL.rings.push({ m, t: -delay });
}
function burst(at, n, hue) {                        // one firework: a sphere of sparks in one or two colours
  const c1 = new THREE.Color().setHSL(hue, 1, .55), c2 = new THREE.Color().setHSL((hue + .12 + Math.random() * .3) % 1, 1, .6), sp = 11 + Math.random() * 7;
  for (let k = 0; k < n; k++) {
    const p = CEL.P[CEL.next]; CEL.next = (CEL.next + 1) % CEL.N;
    const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u), v = sp * (.75 + Math.random() * .25);
    p.x = at.x; p.y = at.y; p.z = at.z; p.vx = Math.cos(a) * s * v; p.vy = u * v + 2; p.vz = Math.sin(a) * s * v;
    p.life = p.max = 1.1 + Math.random() * .8; p.c = Math.random() < .5 ? c1 : c2; p.tw = Math.random() < .3;
  }
}
function sprite(kind, at, hue, life) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: celTex[kind], color: new THREE.Color().setHSL(hue, 1, .6), transparent: true, depthWrite: false, depthTest: false }));
  s.position.copy(at); s.renderOrder = 11; diceRoot.add(s); return s;
}
function stepCelebration(dt, t) {
  if (!CEL) return false;
  const C = CEL; dt = Math.min(dt, .1); C.t += dt;
  const T = C.t, show = 6.5, end = show + 1.2, rise = Math.min(T / .9, 1), ease = 1 - Math.pow(1 - rise, 3), fall = T > show ? Math.min((T - show) / 1.2, 1) : 0, up = (C.calm ? 0 : 1) * ease * (1 - fall * fall);
  // the die floats up, bobs, turns slowly and flashes through the rainbow
  for (const c of C.dice) {
    const m = c.d.mesh;
    m.position.set(c.base.x, c.base.y + up * (6 + Math.sin(T * 2.6 + c.seed) * .7), c.base.z);
    if (!C.calm) m.quaternion.copy(c.q).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), up * (T * 2.2 + Math.sin(T * 1.3) * .4)));
    const flash = T < end ? (.55 + .45 * Math.sin(T * (C.calm ? 4 : 14))) * (1 - fall) : 0, hue = (T * .35 + c.seed) % 1;
    for (const mt of m.material) { if (mt.emissiveMap) { mt.emissiveMap = null; mt.needsUpdate = true; } mt.emissive.setHSL(hue, 1, .5); mt.emissiveIntensity = flash * .9; }
  }
  if (C.label) { const k = 1 + up * (.25 + Math.sin(T * 7) * .08); C.label.s.position.y = C.label.y + up * 7; C.label.s.scale.set(C.label.sc.x * k, C.label.sc.y * k, 1); }
  const top = C.dice[0].d.mesh.position;
  C.glow.position.copy(top); C.glow.color.setHSL((T * .35) % 1, 1, .6); C.glow.intensity = T < end ? (C.calm ? 30 : 60 + 40 * Math.sin(T * 14)) * (1 - fall) : 0;
  if (!C.calm && T < show) {
    // fireworks around and above the die, faster at first
    C.burstT -= dt;
    if (C.burstT <= 0) { C.burstT = T < 2 ? .28 : .5; const a = Math.random() * Math.PI * 2, r = 4 + Math.random() * 9; burst(new THREE.Vector3(top.x + Math.cos(a) * r, top.y + 5 + Math.random() * 9, top.z + Math.sin(a) * r), 90 + (Math.random() * 60 | 0), Math.random()); }
    // stars fly out of the die, twinkles pop up around it
    if (Math.random() < dt * 14) { const s = sprite("star", top.clone(), Math.random(), 0), a = Math.random() * Math.PI * 2, v = 5 + Math.random() * 6; C.sprites.push({ s, vx: Math.cos(a) * v, vy: 5 + Math.random() * 7, vz: Math.sin(a) * v, life: 2.2, max: 2.2, spin: (Math.random() - .5) * 8, size: 1.5 + Math.random() * 1.5 }); }
    if (Math.random() < dt * 10) { const a = Math.random() * Math.PI * 2, r = 2 + Math.random() * 10, s = sprite("twinkle", new THREE.Vector3(top.x + Math.cos(a) * r, top.y - 2 + Math.random() * 12, top.z + Math.sin(a) * r), Math.random() * .12 + .1, 0); C.sprites.push({ s, vx: 0, vy: .6, vz: 0, life: .9, max: .9, spin: 1.5, size: 1.4 + Math.random() * 1.6, pop: true }); }
  }
  // sparks: fall, slow down, fade
  const pos = C.sparks.geometry.attributes.position.array, col = C.sparks.geometry.attributes.color.array; let alive = 0;
  C.P.forEach((p, i) => {
    if (p.life <= 0) { col[i * 4 + 3] = 0; return; }
    alive++; p.life -= dt; const drag = Math.exp(-dt * 1.6);
    p.vx *= drag; p.vy = p.vy * drag - 9 * dt; p.vz *= drag; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    let k = Math.min(Math.max(p.life / p.max, 0) * 1.6, 1); if (p.tw) k *= .5 + .5 * Math.sin(t / 30 + i);
    pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; col[i * 4] = p.c.r; col[i * 4 + 1] = p.c.g; col[i * 4 + 2] = p.c.b; col[i * 4 + 3] = k;
  });
  C.sparks.geometry.attributes.position.needsUpdate = C.sparks.geometry.attributes.color.needsUpdate = true;
  C.sprites = C.sprites.filter(o => {
    o.life -= dt; if (o.life <= 0) { diceRoot.remove(o.s); o.s.material.dispose(); return false; }
    const k = o.life / o.max; o.vy -= 4 * dt; o.s.position.x += o.vx * dt; o.s.position.y += o.vy * dt; o.s.position.z += o.vz * dt;
    o.s.material.rotation += o.spin * dt; o.s.material.opacity = o.pop ? Math.sin(k * Math.PI) : Math.min(1, k * 2);
    const sz = o.size * (o.pop ? Math.sin(k * Math.PI) : 1); o.s.scale.set(sz, sz, 1); return true;
  });
  C.rings = C.rings.filter(o => {
    o.t += dt; if (o.t < 0) return true; const k = o.t / 1.1;
    if (k >= 1) { diceRoot.remove(o.m); o.m.geometry.dispose(); o.m.material.dispose(); return false; }
    o.m.scale.setScalar(1 + k * 14); o.m.material.opacity = (1 - k) * .7; return true;
  });
  shadowsDirty = true;
  if (T > end && !alive && !C.sprites.length && !C.rings.length) { endCelebration(); return false; }
  return true;
}
function endCelebration() {
  const C = CEL; if (!C) return; CEL = null;
  for (const c of C.dice) { c.d.mesh.position.copy(c.base); c.d.mesh.quaternion.copy(c.q); c.d.mesh.material.forEach((m, i) => { const [e, k, map] = c.em[i]; m.emissive.copy(e); m.emissiveIntensity = k; if (m.emissiveMap !== map) { m.emissiveMap = map; m.needsUpdate = true; } }); }
  if (C.label && C.label.s.parent) { C.label.s.position.y = C.label.y; C.label.s.scale.copy(C.label.sc); }
  for (const o of C.sprites) { diceRoot.remove(o.s); o.s.material.dispose(); }
  for (const o of C.rings) { diceRoot.remove(o.m); o.m.geometry.dispose(); o.m.material.dispose(); }
  diceRoot.remove(C.sparks); C.sparks.geometry.dispose(); C.sparks.material.dispose(); diceRoot.remove(C.glow); C.glow.dispose();
  shadowsDirty = true; kick();
}

window.V3 = {
  on: false,
  canvas: () => renderer && renderer.domElement,
  ground(x, y) { return groundPt({ clientX: x, clientY: y }); },
  // a map point (ft) at height h (scene units) → screen pixels, for effects drawn over the canvas
  screen(x, y, h = 0) {
    if (!renderer) return null;
    const p = new THREE.Vector3(x, h, y).applyMatrix4(world.matrixWorld).project(camera), r = renderer.domElement.getBoundingClientRect();
    return p.z > 1 ? null : { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height };
  },
  update() {
    if (!this.on) return;
    if (LIFT && !LIFT.down) { LIFT.down = true; window.LIFTED = null; }     // dropped: the plane stays until the ground is repainted with the item
    fit(false); syncTerrain(); syncItems(); { syncSea(); if (L.ground !== "roughsea") unbobShips(); const hadWind = ATM.wind; syncAtmo(); if (hadWind && !ATM.wind) calmTrees(); }
    if ((L.moon !== false) !== moonOn) { moonOn = L.moon !== false; light(HOUR, true); window.dispatchEvent(new CustomEvent("v3moon")); }
    if (!playing && L.hour != null && Math.abs(L.hour - HOUR) > .01) { light(L.hour); window.dispatchEvent(new CustomEvent("v3hour", { detail: HOUR })); }
    const gk = groundSig();                     // a short note of what the ground picture shows, instead of drawing it to compare
    if (gk !== groundKey) { groundKey = gk; groundLoop(); }
    composeSoon();
    kick();
  },
  // something being dragged: only the figures and the move line change, and an item of the ground rides on its own plane
  figures(it) { if (!this.on) return; syncItems(); if (it && !tall(it.kind)) liftItem(it); kick(); },
  show(on) {
    this.on = on; running = on; if (!on) { abandonRoll(); dropLift(); }
    box.hidden = !on; document.getElementById("map").style.display = on ? "none" : "";
    if (on) { size(); fit(true); groundKey = ""; this.update(); if (window.requestIdleCallback) requestIdleCallback(warmDice, { timeout: 2500 }); else setTimeout(warmDice, 800); }
  },
  recenter() { fit(true); kick(); },
  // two fingers: the ground point under the first centroid follows the fingers, turned by da (radians) and zoomed by k
  gesture(x0, y0, x1, y1, k, da) {
    const scenePt = (x, y) => { aim({ clientX: x, clientY: y }); const p = new THREE.Vector3(); return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p) ? p : null; };
    const G = scenePt(x0, y0); if (!G) return;
    const off = camera.position.clone().sub(controls.target), dist = off.length();
    const k2 = Math.min(Math.max(k, dist / controls.maxDistance), dist / controls.minDistance);       // stay between the nearest and farthest views
    for (const v of [camera.position, controls.target]) v.sub(G).divideScalar(k2).applyAxisAngle(new THREE.Vector3(0, 1, 0), da).add(G);
    camera.up.set(0, 1, 0); camera.lookAt(controls.target); camera.updateMatrixWorld();
    const G2 = scenePt(x1, y1);
    if (G2) { const d = G.clone().sub(G2); d.y = 0; camera.position.add(d); controls.target.add(d); }
    controls.update(); kick();
  },
  calm() { sway.tx = sway.ty = 0; kick(); },
  kick() { kick(); },
  pick(x, y) { return this.on ? pick({ clientX: x, clientY: y }) : null; },
  roll(sides, who, aim, keep, want) { return this.on ? roll(sides, who, aim, keep, want) : Promise.resolve(null); },   // want: the faces to show (a throw shared with the table)   // keep: indices of the last throw's dice that stay on the table
  clearDice() { abandonRoll(); if (pworld) clearDice(); },
  settle() { abandonRoll(); },
  celebrate() { return this.on && pworld ? celebrate() : false; },
  setHour(h) { light(h); },
  cam(az, el, dist, ty = 0) { camera.position.set(dist * Math.cos(el) * Math.sin(az), ty + dist * Math.sin(el), dist * Math.cos(el) * Math.cos(az)); controls.target.set(0, ty, 0); controls.update(); kick(); },   // for renders and tests
  lit() { const on = []; itemsRoot.traverse(o => { if (o.userData.glow && o.material.opacity > 0) on.push("glow:" + o.userData.of); if (o.isLight && o.intensity > 0) on.push("light"); }); fires.forEach(f => { if (f.intensity > 0) on.push("pool:" + (f.userData.house ? "house" : "fire")); }); return on; },
  tris(id) { let n = 0; groups.get(id)?.g.traverse(o => { if (o.isMesh) { const gg = o.geometry; n += (gg.index ? gg.index.count : gg.attributes.position.count) / 3; } }); return n; },
  stats() { return { geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, programs: renderer.info.programs.length, pooled: POOL.size, bodies: tableBodies.length, dice: dice.map(d => [+d.body.position.x.toFixed(1), +d.body.position.y.toFixed(2), +d.body.position.z.toFixed(1)]) }; },
  setTheme(t) { if (!t) return; THEMEP = t; SKY = t.sky; if (!table) return; table.material.color.set(t.table); light(HOUR, true); },
  ruler(a, b, text) {                          // the measuring line: dashed red, a dot at each end, a label in the middle
    if (!rulerRoot) return;
    for (const o of [...rulerRoot.children]) { rulerRoot.remove(o); o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }
    if (a && b) {
      const P = [new THREE.Vector3(a.x, groundFt(a.x, a.y) * .6 + .35, a.y), new THREE.Vector3(b.x, groundFt(b.x, b.y) * .6 + .35, b.y)];
      const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints(P), new THREE.LineDashedMaterial({ color: "#8a1c1c", dashSize: 1.2, gapSize: .7, depthTest: false }));
      ln.computeLineDistances(); ln.renderOrder = 8; rulerRoot.add(ln);
      for (const p of P) { const d = new THREE.Mesh(new THREE.CircleGeometry(.55, 16), new THREE.MeshBasicMaterial({ color: "#8a1c1c", depthTest: false })); d.rotation.x = -Math.PI / 2; d.position.copy(p); d.renderOrder = 8; rulerRoot.add(d); }
      if (text) { const L = labelTex(text, "#8a1c1c"), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: L.t, depthTest: false })); sp.scale.set(2.4 * L.a, 2.4, 1); sp.position.set((a.x + b.x) / 2, (P[0].y + P[1].y) / 2 + 2.3, (a.y + b.y) / 2); sp.renderOrder = 9; rulerRoot.add(sp); }
    }
    kick();
  },
  setMoon(on) { moonOn = !!on; light(HOUR, true); },
  setAtmo() { if (!running) return; const hadWind = ATM.wind; syncAtmo(); if (hadWind && !ATM.wind) calmTrees(); kick(); },
  play(on) { playing = !!on; kick(); },
  get hour() { return HOUR; },
};
init();
document.dispatchEvent(new Event("v3ready"));
