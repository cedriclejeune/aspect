/* ============ Low-poly 3D models for the map's elements ============
   Each model is built from a few simple parts merged into one mesh (one draw call),
   coloured per part, flat-shaded. Origin: the element's centre on the ground;
   x runs along its width (w), z along its depth (h), y up. Sizes in feet, heights already at diorama scale. */
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

const PAL = {
  stone: ["#8f897c", "#9b9588", "#847e72", "#a39d90", "#7a7468"],
  wood: ["#6e5232", "#7d5f3b", "#5f4529", "#86663f"],
  dark: "#3a2a1c", iron: "#3b3936", straw: ["#d8c07a", "#cdb46a", "#e2cd8a"],
  leaf: ["#6f8a55", "#5f7a48", "#7f9a5e", "#86a062", "#58703f"], bark: "#5a4128",
  plaster: "#dccfb2", beam: "#4e3822", roof: ["#8a4b35", "#7b4230", "#94553c"], moss: "#6e7f4c",
};
const pick = (a, r) => Array.isArray(a) ? a[Math.floor(r() * a.length) % a.length] : a;

// a small seeded random, so a model looks the same every time it is rebuilt
export function seeded(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* unit shapes, made once */
const U = {};
const unit = (k, f) => U[k] || (U[k] = f());
const BOX = () => unit("box", () => new THREE.BoxGeometry(1, 1, 1));
const CYL = n => unit("cyl" + n, () => new THREE.CylinderGeometry(.5, .5, 1, n));
const CONE = n => unit("cone" + n, () => new THREE.ConeGeometry(.5, 1, n));
const BALL = () => unit("ball", () => new THREE.IcosahedronGeometry(.5, 1));
// faceted rocks: a few jittered variants, flat underneath, about 1 wide and 1 tall
const ROCKS = [];
function rockGeo(i) {
  i = i % 6;
  if (ROCKS[i]) return ROCKS[i];
  const gm = new THREE.IcosahedronGeometry(.5, 1), pos = gm.attributes.position, v = new THREE.Vector3(), r = seeded("rock" + i), bump = new Map();
  for (let j = 0; j < pos.count; j++) {
    v.fromBufferAttribute(pos, j); const key = v.toArray().map(n => n.toFixed(3)).join();
    if (!bump.has(key)) bump.set(key, .78 + r() * .38);
    v.multiplyScalar(bump.get(key)); v.y = Math.max(v.y, -.12) + .12; if (v.y > .5) v.y = .5 + (v.y - .5) * .6;
    pos.setXYZ(j, v.x, v.y, v.z);
  }
  gm.computeVertexNormals();
  return ROCKS[i] = gm;
}
// height of a placed rock's surface above a point, so things laid on it touch it
const RC = new THREE.Raycaster(), DOWN = new THREE.Vector3(0, -1, 0);
function rockTop(i, sx, sy, sz, ry, px, pz) {
  const m = new THREE.Mesh(rockGeo(i), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  m.scale.set(sx, sy, sz); m.rotation.y = ry; m.updateMatrixWorld(true);
  RC.set(new THREE.Vector3(px, sy * 3 + 10, pz), DOWN); const hit = RC.intersectObject(m)[0];
  return hit ? hit.point.y : null;
}
// leaves: a lumpy ball, centred, about 1 across
const BLOBS = [];
function blobGeo(i) {
  i = i % 4;
  if (BLOBS[i]) return BLOBS[i];
  const gm = new THREE.IcosahedronGeometry(.5, 1), pos = gm.attributes.position, v = new THREE.Vector3(), r = seeded("leaf" + i), bump = new Map();
  for (let j = 0; j < pos.count; j++) { v.fromBufferAttribute(pos, j); const key = v.toArray().map(n => n.toFixed(3)).join(); if (!bump.has(key)) bump.set(key, .85 + r() * .25); v.multiplyScalar(bump.get(key)); pos.setXYZ(j, v.x, v.y, v.z); }
  gm.computeVertexNormals();
  return BLOBS[i] = gm;
}

/* a bag of parts: each one a unit shape with a place, a size, a turn and a colour; merged at the end */
function kit() {
  const parts = [], lime = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
  const put = (geo, x, y, z, sx, sy, sz, col, rx = 0, ry = 0, rz = 0) => {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const a of Object.keys(g.attributes)) if (a !== "position" && a !== "normal") g.deleteAttribute(a);
    m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    g.applyMatrix4(m);
    c.set(col);
    const n = g.attributes.position.count, cols = new Float32Array(n * 3), uvs = new Float32Array(n * 2), P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < n; i++) {
      cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
      const ax = Math.abs(N.getX(i)), ay = Math.abs(N.getY(i)), az = Math.abs(N.getZ(i)), x = P.getX(i), y = P.getY(i), z = P.getZ(i);   // box projection, in feet
      uvs[i * 2] = (ay >= ax && ay >= az ? x : ax >= az ? z : x) / STUCCO_FT; uvs[i * 2 + 1] = (ay >= ax && ay >= az ? z : y) / STUCCO_FT;
    }
    g.setAttribute("color", new THREE.BufferAttribute(cols, 3)); g.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    (STUCCO_COLS.has(typeof col === "string" ? col.toLowerCase() : "") ? lime : parts).push(g);
  };
  const rod = (ax, ay, az, bx, by, bz, t, col, n = 5) => {
    const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz), len = a.distanceTo(b); if (len < .01) return;
    const qq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    e.setFromQuaternion(qq); const mid = a.add(b).multiplyScalar(.5);
    put(CYL(n), mid.x, mid.y, mid.z, t, len, t, col, e.x, e.y, e.z);
  };
  return {
    rod,
    box: (sx, sy, sz, x, y, z, col, ry = 0, rx = 0, rz = 0) => put(BOX(), x, y, z, sx, sy, sz, col, rx, ry, rz),
    cyl: (d, len, x, y, z, col, rx = 0, ry = 0, rz = 0, n = 8, dz) => put(CYL(n), x, y, z, d, len, dz ?? d, col, rx, ry, rz),
    cone: (d, len, x, y, z, col, n = 7, ry = 0) => put(CONE(n), x, y, z, d, len, d, col, 0, ry, 0),
    rock: (i, sx, sy, sz, x, y, z, col, ry = 0) => put(rockGeo(i), x, y, z, sx, sy, sz, col, 0, ry, 0),
    blob: (i, sx, sy, sz, x, y, z, col, ry = 0) => put(blobGeo(i), x, y, z, sx, sy, sz, col, 0, ry, 0),
    ball: (d, x, y, z, col) => put(BALL(), x, y, z, d, d, d, col),
    geo: (g, x, y, z, sx, sy, sz, col, rx = 0, ry = 0, rz = 0) => put(g, x, y, z, sx, sy, sz, col, rx, ry, rz),
    mesh(hit) {
      // plastered and limewashed walls get a faint stucco texture: a second material group in the same mesh (the dice still hit the walls)
      const plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
      let g, mat = plain;
      if (lime.length && parts.length) { g = mergeGeometries([mergeGeometries(parts, false), mergeGeometries(lime, false)], true); mat = [plain, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, map: stuccoTex() })]; }
      else if (lime.length) { g = mergeGeometries(lime, false); mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, map: stuccoTex() }); }
      else g = mergeGeometries(parts, false);
      g.userData.custom = 1; g.computeBoundingBox();
      const mesh = new THREE.Mesh(g, mat);
      mesh.castShadow = true; mesh.receiveShadow = true; if (hit) mesh.userData.hit = hit;
      return mesh;
    },
    get n() { return parts.length + lime.length; },
  };
}
/* stucco / limewash: near white, faint blotches of uneven wash, fine grit, a few brush sweeps; tiles seamlessly */
const STUCCO_FT = 7, STUCCO_COLS = new Set(["#dccfb2", "#ece7da", "#e3d3a8", "#e9e3d6"]);
let STUCCO = null;
function stuccoTex() {
  if (STUCCO) return STUCCO;
  const S = 256, c = document.createElement("canvas"); c.width = c.height = S; const x = c.getContext("2d"), r = seeded("stucco");
  x.fillStyle = "rgb(236,236,236)"; x.fillRect(0, 0, S, S);
  const wrap = f => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) f(ox, oy); };
  for (let i = 0; i < 90; i++) {                                      // uneven wash
    const px = r() * S, py = r() * S, rad = 14 + r() * 50, dark = r() < .5, a = .012 + r() * .022;
    wrap((ox, oy) => { const gr = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, rad); gr.addColorStop(0, `rgba(${dark ? "90,80,60" : "255,255,255"},${a})`); gr.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = gr; x.fillRect(px + ox - rad, py + oy - rad, rad * 2, rad * 2); });
  }
  for (let i = 0; i < 26; i++) {                                      // brush sweeps
    const px = r() * S, py = r() * S, len = 30 + r() * 60, a0 = (r() - .5) * .8;
    wrap((ox, oy) => { x.strokeStyle = `rgba(${r() < .5 ? "100,90,70" : "255,255,255"},.035)`; x.lineWidth = 3 + r() * 5; x.beginPath(); x.moveTo(px + ox, py + oy); x.quadraticCurveTo(px + ox + len / 2, py + oy + Math.sin(a0) * 12, px + ox + len * Math.cos(a0), py + oy + len * Math.sin(a0)); x.stroke(); });
  }
  const im = x.getImageData(0, 0, S, S), d = im.data;                // grit
  for (let i = 0; i < d.length; i += 4) { const n = (r() - .5) * 14; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  x.putImageData(im, 0, 0);
  STUCCO = new THREE.CanvasTexture(c); STUCCO.colorSpace = THREE.SRGBColorSpace; STUCCO.wrapS = STUCCO.wrapT = THREE.RepeatWrapping; STUCCO.anisotropy = 4;
  return STUCCO;
}

/* ---------- the models ---------- */
function stoneCourses(K, r, w, H, d, opt = {}) {
  // a dry-stone wall: courses of blocks, staggered, a little uneven
  const rows = Math.max(2, Math.round(H / (opt.course || 1.1))), rh = H / rows;
  for (let j = 0; j < rows; j++) {
    let x = -w / 2 - (j % 2 ? .9 : 0);
    while (x < w / 2) {
      const len = 1.6 + r() * 1.6, a = Math.max(x, -w / 2), b = Math.min(x + len, w / 2);
      if (b - a > .3) {
        const top = j === rows - 1 && opt.ragged ? r() * rh * .7 : 0;
        K.box(b - a - .08, rh - .06 - top, d * (.9 + r() * .12), (a + b) / 2, j * rh + (rh - top) / 2, (r() - .5) * .12, pick(PAL.stone, r));
      }
      x += len;
    }
  }
}


const PLANE = () => unit("plane", () => new THREE.PlaneGeometry(1, 1));
let GLOWTEX = null;
function glowTex() {                             // a round warm falloff, for pools of lamplight
  if (GLOWTEX) return GLOWTEX;
  const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(.45, "rgba(255,255,255,.45)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  GLOWTEX = new THREE.CanvasTexture(c); GLOWTEX.colorSpace = THREE.SRGBColorSpace; return GLOWTEX;
}
/* ---------- roof textures: clay tiles, wood shingles, slate, straw thatch, turf ----------
   Painted once on a canvas in light tones, so the roof's own colour tints them. One repeat covers RT feet of roof;
   rows run along the eaves, and v climbs from the eave to the ridge (the canvas's bottom edge is downhill). */
const RT = 4, RTEX = {};
function roofTex(kind) {
  if (RTEX[kind]) return RTEX[kind];
  const S = 256, c = document.createElement("canvas"); c.width = c.height = S;
  const x = c.getContext("2d"), r = seeded("roof" + kind), g = v => { const n = Math.round(Math.max(0, Math.min(1, v)) * 255); return `rgb(${n},${n},${n})`; };
  if (kind === "thatch") {
    x.fillStyle = g(.8); x.fillRect(0, 0, S, S);
    for (let i = 0; i < 5200; i++) {                       // straws, hanging down the slope, a little splayed
      const px = r() * S, py = r() * S, len = 10 + r() * 26, a = (r() - .5) * .35;
      x.strokeStyle = g(.55 + r() * .5); x.lineWidth = .8 + r() * 1.2; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.sin(a) * len, py + Math.cos(a) * len); x.stroke();
    }
    for (let y = 0; y < S; y += 64) {                      // courses: a shadow under each lip of straw
      const gr = x.createLinearGradient(0, y + 46, 0, y + 64); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(30,20,5,.38)"); x.fillStyle = gr; x.fillRect(0, y + 46, S, 18);
      for (let px = 0; px < S; px += 2) { x.fillStyle = g(.35 + r() * .2); x.fillRect(px, y + 62 + r() * 3, 2, 2); }
    }
  } else if (kind === "turf") {
    x.fillStyle = g(.78); x.fillRect(0, 0, S, S);
    for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${r() < .5 ? "0,0,0" : "255,255,255"},${.04 + r() * .08})`; x.beginPath(); x.arc(r() * S, r() * S, 6 + r() * 22, 0, 7); x.fill(); }   // lumps
    for (let i = 0; i < 4200; i++) { const px = r() * S, py = r() * S, len = 3 + r() * 7; x.strokeStyle = g(.5 + r() * .55); x.lineWidth = 1; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - .5) * 4, py - len); x.stroke(); }   // grass blades
    for (let i = 0; i < 40; i++) { x.fillStyle = g(.95); x.beginPath(); x.arc(r() * S, r() * S, 1.6, 0, 7); x.fill(); }   // a few flowers
  } else {
    // rows of tiles, shingles or slates, staggered; each row's lower edge casts a shadow on the row below
    const rows = { tile: 6, shingle: 8, slate: 10 }[kind], rh = S / rows, wmin = { tile: 42, shingle: 22, slate: 30 }[kind], wvar = { tile: 0, shingle: 22, slate: 10 }[kind];
    x.fillStyle = g(.3); x.fillRect(0, 0, S, S);
    for (let j = 0; j < rows; j++) {
      const y = j * rh, ws = [];
      if (kind === "tile") for (let k = 0; k < 6; k++) ws.push(S / 6);
      else { let t = 0; while (t < S) { const ww = wmin + Math.floor(r() * wvar); ws.push(ww); t += ww; } ws[ws.length - 1] -= t - S; if (ws.length > 1 && ws[ws.length - 1] < wmin / 2) ws[ws.length - 2] += ws.pop(); }
      let px = j % 2 ? (kind === "tile" ? S / 12 : wmin * .5 + r() * wmin) : 0;   // staggered rows; each tile drawn twice so the row wraps
      for (const ww of ws) {
        const l = .78 + r() * .2 - (kind === "slate" ? r() * .12 : 0), grain = [0, 1, 2, 3].map(() => [r() * (ww - 5), .86 + r() * .1]);
        for (const ox of [px, px - S]) {
          if (kind === "tile") {                            // a curved clay tile: lit along its crown, darker at the sides
            const gr = x.createLinearGradient(ox, 0, ox + ww, 0); gr.addColorStop(0, g(l * .55)); gr.addColorStop(.45, g(l)); gr.addColorStop(.6, g(l * .97)); gr.addColorStop(1, g(l * .5));
            x.fillStyle = gr; x.fillRect(ox + 1, y, ww - 2, rh);
          } else {
            x.fillStyle = g(l); x.fillRect(ox + 1, y + 1, ww - 2, rh - 1);
            if (kind === "shingle") for (const [gx, gl] of grain) { x.fillStyle = g(l * gl); x.fillRect(ox + 2 + gx, y + 2, 1, rh - 4); }   // wood grain
          }
        }
        px += ww;
      }
      const gr = x.createLinearGradient(0, y, 0, y + rh);    // top of the row tucked under the row above: darker; the lower edge catches light
      gr.addColorStop(0, "rgba(0,0,0,.42)"); gr.addColorStop(.35, "rgba(0,0,0,0)"); gr.addColorStop(.9, "rgba(255,255,255,.08)"); gr.addColorStop(1, "rgba(0,0,0,.5)");
      x.fillStyle = gr; x.fillRect(0, y, S, rh);
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return RTEX[kind] = t;
}
const ROOF_OF = c => WC.tile.includes(c) ? "tile" : c === WC.slate ? "slate" : WC.thatch.includes(c) || PAL.straw.includes(c) ? "thatch" : WC.turf.includes(c) ? "turf" : c === WC.shingle || c === "#6e5a48" ? "shingle" : null;
/* textured faces, merged per texture and colour: a sx × sz face lying on top of a box placed like kit.box places it */
function texKit() {
  const parts = new Map(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3();
  const top = (kind, col, sx, sy, sz, x, y, z, ry = 0, rx = 0, rz = 0) => {
    m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
    const el = m.elements; let ux = el[1], uz = el[9], n = Math.hypot(ux, uz);   // which way is uphill on the face (its local x and z, seen in world y)
    if (n < 1e-3) { ux = 0; uz = -1; n = 1; } ux /= n; uz /= n;
    const g = new THREE.PlaneGeometry(sx, sz); g.rotateX(-Math.PI / 2); g.translate(0, sy / 2 + .05, 0);
    const pos = g.attributes.position, uv = g.attributes.uv; let v0 = Infinity;
    for (let i = 0; i < pos.count; i++) v0 = Math.min(v0, pos.getX(i) * ux + pos.getZ(i) * uz);
    for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos, i); uv.setXY(i, (p.x * -uz + p.z * ux) / RT, (p.x * ux + p.z * uz - v0) / RT); }
    g.applyMatrix4(m);
    const key = kind + "|" + col; if (!parts.has(key)) parts.set(key, []); parts.get(key).push(g);
  };
  return {
    top,
    get n() { return parts.size; },
    meshes() {
      const out = [];
      for (const [key, list] of parts) {
        const [kind, col] = key.split("|"), c = new THREE.Color(col); c.multiplyScalar(kind === "thatch" || kind === "turf" ? 1.22 : 1.3);
        const mesh = new THREE.Mesh(mergeGeometries(list), new THREE.MeshStandardMaterial({ map: roofTex(kind), color: c, roughness: 1 }));
        mesh.geometry.userData.custom = 1; mesh.receiveShadow = true; mesh.userData.noHit = 1; out.push(mesh); list.forEach(x => x.dispose());
      }
      return out;
    },
  };
}
// a box that is a roof: the box, and the roof's texture on its top face
function roofBox(K, sx, sy, sz, x, y, z, col, ry = 0, rx = 0, rz = 0) {
  K.box(sx, sy, sz, x, y, z, col, ry, rx, rz);
  const kind = ROOF_OF(col); if (kind && K.T) K.T.top(kind, col, sx, sy, sz, x, y, z, ry, rx, rz);
}
/* level-2 detail helpers */
function tuft(D, r, x, z, s = 1, y = 0) {   // a clump of grass blades
  for (let i = 0; i < 4; i++) { const a = r() * 6.28; D.geo(CONE(4), x + Math.cos(a) * .15 * s, y + .35 * s, z + Math.sin(a) * .15 * s, .18 * s, .8 * s * (.7 + r() * .6), .18 * s, pick(PAL.leaf, r), Math.cos(a) * .35, 0, Math.sin(a) * .35); }
}
function pebbles(D, r, n, w, h, rad = .55, s = 1) {   // small stones scattered round a centre, out to rad of the footprint
  for (let i = 0; i < n; i++) { const a = r() * 6.28, d = rad + r() * .2; D.rock(i, (.35 + r() * .45) * s, (.2 + r() * .25) * s, (.35 + r() * .4) * s, Math.cos(a) * w * d, 0, Math.sin(a) * h * d, pick(PAL.stone, r), r() * 6); }
}
const MODELS = {
  wall(K, { w, h, H, r, D }) { stoneCourses(K, r, w, H, Math.max(h, 1.2)); K.box(w, .25, Math.max(h, 1.2) * 1.06, 0, H + .1, 0, "#7f796d"); const dd = Math.max(h, 1.2);
    for (let x = -w / 2 + .1; x < w / 2 - .3;) { const l = .9 + r() * 1.1, e = Math.min(l, w / 2 - x); D.box(e - .08, .3 + r() * .14, dd * (1.02 + r() * .1), x + e / 2, H + .36, (r() - .5) * .1, pick(PAL.stone, r), (r() - .5) * .08, 0, (r() - .5) * .08); x += l; }   // capstones
    for (let i = 0; i < Math.round(w / 3); i++) D.blob(i, 1 + r() * 1.2, .3, .7, -w / 2 + .8 + r() * (w - 1.6), H + .5, (r() - .5) * dd * .4, PAL.moss);
    for (let i = 0; i < Math.round(w / 5); i++) { const s = r() < .5 ? -1 : 1; D.blob(i + 2, 1.2 + r(), 1.4 + r() * H * .4, .25, -w / 2 + 1 + r() * (w - 2), H * .35 + r() * H * .3, s * (dd / 2 + .04), pick(PAL.leaf, r)); }   // ivy
    for (let i = 0; i < Math.round(w / 2.5); i++) { const s = r() < .5 ? -1 : 1; D.rock(i, .5 + r() * .6, .3 + r() * .3, .5 + r() * .5, -w / 2 + r() * w, 0, s * (dd / 2 + .3 + r() * .6), pick(PAL.stone, r), r() * 6); }
    for (let i = 0; i < Math.round(w / 3); i++) tuft(D, r, -w / 2 + r() * w, (r() < .5 ? -1 : 1) * (dd / 2 + .2), .9); return "box"; },
  lowwall(K, { w, h, H, r, D }) {
    stoneCourses(K, r, w, H, Math.max(h, 1.2), { course: .7, ragged: 1 });
    for (let i = 0; i < Math.round(w / 4); i++) K.blob(i, 1.4 + r(), .35, .9, -w / 2 + 1 + r() * (w - 2), H - .05, (r() - .5) * .4, PAL.moss);
    const dd = Math.max(h, 1.2);
    for (let i = 0; i < Math.round(w / 2); i++) { const s = r() < .5 ? -1 : 1; if (r() < .5) D.box(.8 + r() * .8, .4 + r() * .3, .6 + r() * .4, -w / 2 + r() * w, .25, s * (dd / 2 + .4 + r() * .8), pick(PAL.stone, r), r() * 6, (r() - .5) * .4, (r() - .5) * .4); else D.rock(i, .6 + r() * .5, .35 + r() * .3, .6 + r() * .4, -w / 2 + r() * w, 0, s * (dd / 2 + .3 + r() * .6), pick(PAL.stone, r), r() * 6); }
    for (let i = 0; i < Math.round(w / 2); i++) tuft(D, r, -w / 2 + r() * w, (r() < .5 ? -1 : 1) * (dd / 2 + .15), .9);
    for (let i = 0; i < Math.round(w / 3); i++) D.blob(i + 1, .7, .12, .5, -w / 2 + r() * w, H * (.3 + r() * .4), (r() < .5 ? -1 : 1) * (dd / 2 + .02), "#b9b48a");   // lichen
    return "box";
  },
  fence(K, { w, h, H, r, D }) {
    const n = Math.max(2, Math.round(w / 4) + 1);
    for (let i = 0; i < n; i++) { const x = -w / 2 + i * w / (n - 1); K.box(.35, H + .2, .35, x, (H + .2) / 2, 0, pick(PAL.wood, r), 0, 0, (r() - .5) * .06); K.cone(.5, .5, x, H + .45, 0, PAL.wood[2], 4, Math.PI / 4); }
    for (const y of [H * .38, H * .8]) K.box(w, .22, .16, 0, y, .22, pick(PAL.wood, r), 0, 0, (r() - .5) * .03);
    const n2 = Math.max(2, Math.round(w / 4) + 1);
    for (let i = 0; i < n2; i++) { const x = -w / 2 + i * w / (n2 - 1); for (const y of [H * .38, H * .8]) D.cyl(.52, .14, x, y, .05, "#8a7350", 0, 0, 0, 6); tuft(D, r, x + (r() - .5) * .6, (r() - .5) * .6, .8); }   // lashings, grass at the feet
    for (let i = 0; i < n2 - 1; i++) if (r() < .55) { const x0 = -w / 2 + i * w / (n2 - 1), x1 = x0 + w / (n2 - 1), up = r() < .5; D.rod(x0 + .2, up ? H * .38 : H * .8, .34, x1 - .2, up ? H * .8 : H * .38, .34, .16, pick(PAL.wood, r)); }   // braces
    return "box";
  },
  building(K, { w, h, H, r, D: DT, G, spots, lamp }) {
    // a timber-framed house: plaster walls, dark beams, a steep roof along the long side, a stone chimney
    const long = w >= h, L = long ? w : h, D = long ? h : w, wallH = H * .5, roofH = Math.min(H * .5, D * .55);
    const P = (x, z) => long ? [x, z] : [z, x];           // place in the house's own frame
    const B = (sx, sy, sz, x, y, z, col) => { const [px, pz] = P(x, z), [qx, qz] = long ? [sx, sz] : [sz, sx]; K.box(qx, sy, qz, px, y, pz, col); };
    B(L - .4, wallH, D - .4, 0, wallH / 2, 0, PAL.plaster);
    B(L, .6, D, 0, .3, 0, PAL.stone[2]);                                             // stone footing
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(.5, wallH, .5, sx * (L / 2 - .25), wallH / 2, sz * (D / 2 - .25), PAL.beam);
    for (let x = -L / 2 + 3; x < L / 2 - 1.5; x += 3) for (const sz of [-1, 1]) B(.35, wallH, .2, x, wallH / 2, sz * (D / 2 - .15), PAL.beam);
    for (const sz of [-1, 1]) B(L, .35, .25, 0, wallH - .15, sz * (D / 2 - .15), PAL.beam);
    // the roof: a prism along the long side, with an overhang
    const tri = new THREE.Shape(); tri.moveTo(-D / 2 - .8, 0); tri.lineTo(D / 2 + .8, 0); tri.lineTo(0, roofH); tri.lineTo(-D / 2 - .8, 0);
    const pr = unit("roof" + D.toFixed(1) + "x" + roofH.toFixed(1), () => { const g = new THREE.ExtrudeGeometry(tri, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -.5); return g; });
    K.geo(pr, 0, wallH - .1, 0, 1, 1, L + 1.2, pick(PAL.roof, r), 0, long ? Math.PI / 2 : 0, 0);
    // gable ends in plaster under the roof
    const gab = unit("gable" + D.toFixed(1) + "x" + roofH.toFixed(1), () => { const s = new THREE.Shape(); s.moveTo(-D / 2 + .2, 0); s.lineTo(D / 2 - .2, 0); s.lineTo(0, roofH - .5); s.lineTo(-D / 2 + .2, 0); const g = new THREE.ExtrudeGeometry(s, { depth: L - .4, bevelEnabled: false }); g.translate(0, 0, -(L - .4) / 2); return g; });
    K.geo(gab, 0, wallH - .1, 0, 1, 1, 1, PAL.plaster, 0, long ? Math.PI / 2 : 0, 0);
    // door and windows on the front (+depth side), chimney at one end
    B(2.4, wallH * .62, .3, L * .15, wallH * .31 + .3, D / 2 - .1, PAL.wood[2]);
    B(2.8, .3, .35, L * .15, wallH * .62 + .45, D / 2 - .08, PAL.beam);
    for (const x of [-L * .25, L * .38]) if (Math.abs(x) < L / 2 - 1.5) { B(1.8, 1.4, .3, x, wallH * .62, D / 2 - .08, "#3c3a3a"); B(2.2, .25, .35, x, wallH * .62 - .8, D / 2 - .05, PAL.beam); }
    B(2, roofH + 1.8, 2, -L / 2 + 2.2, wallH + (roofH + 1.8) / 2 - .6, -D * .18, PAL.stone[1]);
    {
      const long = w >= h, L = long ? w : h, D2 = long ? h : w, wallH = H * .5, roofH = Math.min(H * .5, D2 * .55), P = (x, z) => long ? [x, z] : [z, x];
      const B = (sx, sy, sz, x, y, z, col) => { const [px, pz] = P(x, z), [qx, qz] = long ? [sx, sz] : [sz, sx]; DT.box(qx, sy, qz, px, y, pz, col); };
      const run = D2 / 2 + .8, a = Math.atan2(roofH, run), nr = Math.max(4, Math.round(Math.hypot(run, roofH) / .7));
      for (const s of [-1, 1]) for (let i = 0; i < nr; i++) {    // rows of shingles down each slope
        const t = (i + .5) / nr, z = s * run * (1 - t), y = wallH - .1 + roofH * t + .1 * Math.cos(a), zz = z + s * .1 * Math.sin(a), col = pick(PAL.roof, r);
        if (long) DT.box(L + 1.3, .14, Math.hypot(run, roofH) / nr * .9, 0, y, zz, col, 0, s * a, 0); else DT.box(Math.hypot(run, roofH) / nr * .9, .14, L + 1.3, zz, y, 0, col, 0, 0, -s * a);
      }
      B(L + 1.5, .35, .45, 0, wallH - .1 + roofH + .15, 0, PAL.beam);                                  // ridge
      for (const x of [-L * .25, L * .38]) if (Math.abs(x) < L / 2 - 1.5) {                            // shutters, cross bars, a flower box
        const y = wallH * .62; for (const sx of [-1, 1]) B(.85, 1.4, .12, x + sx * 1.35, y, D2 / 2 + .05, PAL.wood[r() * 4 | 0]);
        B(.12, 1.4, .1, x, y, D2 / 2 + .1, PAL.beam); B(1.8, .12, .1, x, y, D2 / 2 + .1, PAL.beam);
        B(1.9, .35, .45, x, y - 1.05, D2 / 2 + .25, PAL.wood[2]);
        for (let k = 0; k < 4; k++) { const [px, pz] = P(x - .7 + k * .47, D2 / 2 + .25); DT.blob(k, .45, .4, .4, px, y - .7, pz, ["#c44a3a", "#e0b84a", "#7f9a5e", "#d07ab0"][k]); }
      }
      { const dx = L * .15, y = wallH * .31 + .3; for (const yy of [y - wallH * .2, y + wallH * .2]) B(1.6, .14, .1, dx - .3, yy, D2 / 2 + .1, PAL.iron); B(.3, .3, .2, dx + .8, y, D2 / 2 + .12, "#b08a3e"); B(3.2, .25, 1.1, dx, .12, D2 / 2 + .55, PAL.stone[3]); }   // hinges, latch, doorstep
      if (G) {                                                                                         // lamplight inside: panes, a line under the door, pools on the ground (lit at night)
        const GB = (sx, sy, sz, x, y, z, col) => { const [px, pz] = P(x, z), [qx, qz] = long ? [sx, sz] : [sz, sx]; G.box(qx, sy, qz, px, y, pz, col); };
        const spot = (x, z, sx, sz) => { const [px, pz] = P(x, z); spots.push([px, pz, long ? sx : sz, long ? sz : sx]); };
        for (const x of [-L * .25, L * .38]) if (Math.abs(x) < L / 2 - 1.5) { GB(1.6, 1.2, .04, x, wallH * .62, D2 / 2 + .1, "#ffc56e"); spot(x, D2 / 2 + 1.8, 2.8, 3.2); }
        GB(2.2, .1, .04, L * .15, .36, D2 / 2 + .09, "#ffd08a"); GB(.08, wallH * .55, .04, L * .15 + 1.08, wallH * .31 + .3, D2 / 2 + .09, "#ffb860");   // under the door, and the crack at its edge
        spot(L * .15, D2 / 2 + 1.9, 3.4, 3.6);
        for (const x of [-L * .1, L * .3]) if (Math.abs(x) < L / 2 - 1.5) {                               // windows on the back wall too
          B(1.8, 1.4, .3, x, wallH * .62, -D2 / 2 + .08, "#3c3a3a"); B(2.2, .25, .35, x, wallH * .62 - .8, -D2 / 2 + .05, PAL.beam);
          B(.12, 1.4, .1, x, wallH * .62, -D2 / 2 - .1, PAL.beam); B(1.8, .12, .1, x, wallH * .62, -D2 / 2 - .1, PAL.beam);
          GB(1.6, 1.2, .04, x, wallH * .62, -D2 / 2 - .09, "#ffc56e"); spot(x, -D2 / 2 - 1.8, 2.8, 3.2); }
        const [lx, lz] = P(L * .15, D2 / 2 + 1.2); lamp.push(lx, wallH * .5, lz);
      }
      B(2.5, .3, 2.5, -L / 2 + 2.2, wallH + roofH + 1.35, -D2 * .18, PAL.stone[2]);                    // chimney cap
      { const [px, pz] = P(L / 2 - 1.2, D2 / 2 + .9); DT.geo(BARREL(), px, 0, pz, 1.5, 1.9, 1.5, PAL.wood[1]); DT.cyl(1.6, .12, px, 1.5, pz, PAL.iron, 0, 0, 0, 12); }   // a water butt
      for (let i = 0; i < 4; i++) { const [px, pz] = P(-L / 2 + 1 + r() * (L - 2), D2 / 2 + .35 * (1 + r())); tuft(DT, r, px, pz, .9); }
    }
    return "box";
  },
  pillar(K, { w, h, H, r, D }) {
    const d = Math.min(w, h);
    K.box(d, .5, d, 0, .25, 0, PAL.stone[1]); K.box(d * .86, .3, d * .86, 0, .65, 0, PAL.stone[3]);
    K.cyl(d * .62, H - 1.6, 0, .8 + (H - 1.6) / 2, 0, PAL.stone[0], 0, 0, 0, 10);
    K.box(d * .86, .3, d * .86, 0, H - .65, 0, PAL.stone[3]); K.box(d, .5, d, 0, H - .25, 0, PAL.stone[1]);
    { const d = Math.min(w, h), sh = H - 1.6;
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; D.box(.1, sh * .96, .16, Math.cos(a) * d * .31, .8 + sh / 2, Math.sin(a) * d * .31, PAL.stone[4], -a); }   // fluting
      for (const y of [1.05, H - 1.05]) D.cyl(d * .72, .22, 0, y, 0, PAL.stone[3], 0, 0, 0, 12);
      pebbles(D, r, 4, d, d, .7);
      const ia = r() * 6; for (let i = 0; i < 5; i++) D.blob(i, .6 + r() * .4, .9 + r() * .6, .6, Math.cos(ia + (r() - .5) * .4) * d * .33, 1 + i * sh * .12, Math.sin(ia + (r() - .5) * .4) * d * .33, pick(PAL.leaf, r));   // ivy climbing one side
      tuft(D, r, d * .5, d * .3); tuft(D, r, -d * .45, -d * .4, .8); }
    return "cyl";
  },
  door(K, { w, h, H, r, D }) {
    const d = Math.max(h, .8);
    for (const sx of [-1, 1]) K.box(.6, H, d * .7, sx * (w / 2 - .3), H / 2, 0, PAL.beam);
    K.box(w, .6, d * .75, 0, H - .3, 0, PAL.beam);
    const iw = w - 1.2, n = 3;
    for (let i = 0; i < n; i++) K.box(iw / n - .05, H - .7, .3, -iw / 2 + (i + .5) * iw / n, (H - .7) / 2, 0, pick(PAL.wood, r));
    for (const y of [H * .25, H * .7]) K.box(iw, .18, .38, 0, y, 0, PAL.iron);
    K.box(.25, .25, .5, iw / 2 - .5, H * .45, 0, "#b08a3e");
    K.box(w + .4, .2, d, 0, .1, 0, PAL.stone[2]);
    { const d = Math.max(h, .8), iw = w - 1.2;
      for (const sz of [-1, 1]) for (let i = 0; i < 3; i++) for (const y of [H * .12, H * .45, H * .85]) D.box(.16, .16, .08, -iw / 2 + (i + .5) * iw / 3, y, sz * .2, PAL.iron);   // nail studs
      D.box(1, .9, d * .8, 0, H - .25, 0, PAL.stone[3]);                                               // keystone
      D.cyl(.7, .08, iw / 2 - .5, H * .45 - .4, .27, PAL.iron, Math.PI / 2, 0, 0, 8);                     // ring pull
      const lx = w / 2 - .3, lz = d * .35 + .5, ly = H * .75;                                           // a lamp on a bracket
      D.box(.12, .12, .9, lx, ly, lz - .3, PAL.iron); D.box(.45, .6, .45, lx, ly - .4, lz, "#e8c070"); for (const dy of [-.72, -.08]) D.box(.56, .1, .56, lx, ly + dy, lz, PAL.iron);
      for (const sx of [-1, 1]) D.rock(sx > 0 ? 1 : 2, .9, .5, .9, sx * (w / 2 + .3), 0, (r() - .5) * .4, pick(PAL.stone, r), r() * 6);
      tuft(D, r, -w / 2 - .5, .6, .8); }
    return "box";
  },
  stairs(K, { w, h, H, r, D }) {
    // they climb toward -z, the way the arrow on the plan points: the bottom step at +z, the top at -z.
    // Each step is solid down to the ground; its nosing is on its front edge, where the foot lands
    const n = Math.max(3, Math.round(h / 1.8)), sd = h / n, zAt = i => h / 2 - (i + .5) * sd;
    for (let i = 0; i < n; i++) { const top = H * (i + 1) / n, z = zAt(i); K.box(w, top, sd + .02, 0, top / 2, z, pick(PAL.stone, r)); K.box(w + .04, .12, sd * .3, 0, top - .02, z + sd * .35, PAL.stone[4]); }
    for (const sx of [-1, 1]) for (let i = 0; i < n; i++) { const top = H * (i + 1) / n; K.box(.4, top + .3, sd, sx * (w / 2 + .2), (top + .3) / 2, zAt(i), PAL.stone[2]); }
    for (let i = 0; i < n; i++) { const top = H * (i + 1) / n, z = zAt(i);
      if (r() < .6) D.blob(i, .6 + r() * .5, .16, .5, (r() < .5 ? -1 : 1) * (w / 2 - .4), top + .02, z - sd * .2, PAL.moss);
      if (r() < .5) D.rock(i, .35, .2, .3, (r() - .5) * w * .6, top, z - sd * .2 + (r() - .5) * sd * .2, pick(PAL.stone, r), r() * 6);
      for (const sx of [-1, 1]) if (i % 2 === 0) D.box(.56, .2, sd * .92, sx * (w / 2 + .2), top + .4, z, PAL.stone[3]); }   // coping on the side walls
    for (const sx of [-1, 1]) { tuft(D, r, sx * (w / 2 + .6), h / 2 - .3); tuft(D, r, sx * (w / 2 + .5), h / 2 - 1.2, .8); }
    for (let i = 0; i < 4; i++) D.rock(i, .35 + r() * .3, .2 + r() * .15, .35 + r() * .3, (r() - .5) * (w + 1), 0, h / 2 + .4 + r() * .5, pick(PAL.stone, r), r() * 6);   // pebbles at the foot
    return "box";
  },
  bridge(K, { w, h, H, r, D }) {
    // planks across, two stringers underneath, a low rail each side; rises a little in the middle
    const n = Math.max(4, Math.round(h / 1.1)), lift = H * .5;
    for (let i = 0; i < n; i++) {
      const t = (i + .5) / n, z = -h / 2 + t * h, y = H * .5 + Math.sin(t * Math.PI) * lift;
      K.box(w * .92, .3, h / n - .12, (r() - .5) * .2, y, z, pick(PAL.wood, r), (r() - .5) * .06);
    }
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 8; i++) { const t0 = i / 8, t1 = (i + 1) / 8, y0 = H * .5 + Math.sin(t0 * Math.PI) * lift, y1 = H * .5 + Math.sin(t1 * Math.PI) * lift;
        const z0 = -h / 2 + t0 * h, z1 = -h / 2 + t1 * h, len = Math.hypot(z1 - z0, y1 - y0), a = Math.atan2(y1 - y0, z1 - z0);
        K.box(.45, .5, len + .05, sx * w * .36, (y0 + y1) / 2 - .35, (z0 + z1) / 2, PAL.beam, 0, -a);
        K.box(.25, .25, len + .05, sx * w * .47, (y0 + y1) / 2 + 2.1, (z0 + z1) / 2, PAL.wood[1], 0, -a); }
      for (let i = 0; i <= 4; i++) { const t = i / 4, y = H * .5 + Math.sin(t * Math.PI) * lift, z = -h / 2 + t * h; K.box(.3, 2.4, .3, sx * w * .47, y + 1, z, PAL.wood[2]); }
      for (const ez of [-1, 1]) K.box(.7, H * .5 + .2, .7, sx * w * .4, (H * .5 + .2) / 2, ez * (h / 2 - .4), PAL.beam);
    }
    { const lift = H * .5, yAt = t => H * .5 + Math.sin(t * Math.PI) * lift, nb = Math.max(4, Math.round(h / 1.1));
      for (let i = 0; i < nb; i++) { const t = (i + .5) / nb; for (const sx of [-1, 1]) D.box(.1, .06, .1, sx * w * .36, yAt(t) + .17, -h / 2 + t * h, PAL.iron); }   // nail heads over the stringers
      for (const sx of [-1, 1]) for (let i = 0; i <= 4; i++) { const t = i / 4; D.cyl(.46, .3, sx * w * .47, yAt(t) + 2.1, -h / 2 + t * h, "#b9a27a", 0, 0, 0, 6); }   // rope lashings
      for (let i = 1; i < 4; i++) { const t = i / 4, z = -h / 2 + t * h, y = yAt(t) - 1; for (const s of [-1, 1]) D.box(w * .78, .22, .22, 0, y, z, PAL.beam, 0, 0, s * .3); }   // cross bracing
      const ly = yAt(.5) + 2.7; D.box(.5, .65, .5, w * .47, ly, 0, "#e8c070"); for (const dy of [-.38, .38]) D.box(.64, .12, .64, w * .47, ly + dy, 0, PAL.iron); D.box(.1, .3, .1, w * .47, ly + .55, 0, PAL.iron);
      D.cyl(1.1, .2, -w * .2, yAt(.3) + .3, -h / 2 + .3 * h, "#b9a27a", 0, 0, 0, 10); D.cyl(.7, .22, -w * .2, yAt(.3) + .5, -h / 2 + .3 * h, "#a8916a", 0, 0, 0, 10); }   // a coil of rope
    return "box";
  },
  table(K, { w, h, H, r, D }) {
    K.box(w, .35, h, 0, H - .17, 0, PAL.wood[1]);
    for (let i = 0; i < Math.round(w / 1.4); i++) K.box(.04, .36, h + .01, -w / 2 + (i + 1) * w / (Math.round(w / 1.4) + 1), H - .17, 0, PAL.wood[2]);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(.35, H - .35, .35, sx * (w / 2 - .5), (H - .35) / 2, sz * (h / 2 - .4), PAL.wood[2]);
    for (const sx of [-1, 1]) K.box(.2, .2, h - .8, sx * (w / 2 - .5), H * .3, 0, PAL.wood[2]);
    // a mug, a candle and a plate
    K.cyl(.5, .6, -w * .25, H + .3, (r() - .5) * h * .4, "#8a6a44", 0, 0, 0, 7);
    K.cyl(.25, .8, w * .2, H + .4, (r() - .5) * h * .4, "#efe6d2", 0, 0, 0, 6);
    K.cyl(1, .08, w * .05, H + .04, (r() - .5) * h * .3, "#cfc4ad", 0, 0, 0, 10);
    if (h > 3) for (const sz of [-1, 1]) { const bz = sz * (h / 2 - .55), bh = H * .5; D.box(w * .66, .22, .8, 0, bh, bz, PAL.wood[1]); for (const sx of [-1, 1]) D.box(.22, bh - .11, .6, sx * w * .27, (bh - .11) / 2, bz, PAL.wood[2]); }   // benches tucked under
    D.box(w * .72, .03, Math.min(1.4, h * .4), 0, H + .015, 0, "#8c3b2e");                               // a runner
    D.blob(2, .9, .45, .55, -w * .05, H + .2, h * .12, "#b9864a");                                         // bread
    D.cyl(.9, .3, w * .32, H + .15, -h * .15, "#a0896a", 0, 0, 0, 9); D.blob(1, .7, .2, .7, w * .32, H + .3, -h * .15, "#c46a3a");   // a bowl of apples
    D.cyl(.5, .9, -w * .38, H + .45, h * .18, "#6e6252", 0, 0, 0, 8); D.cyl(.3, .2, -w * .38, H + 1, h * .18, "#6e6252", 0, 0, 0, 8);   // a jug
    D.box(.8, .04, .1, w * .1, H + .04, -h * .22, "#c8c8c8", .5); D.box(.3, .08, .12, w * .1 - .45, H + .05, -h * .22 + .24, PAL.wood[2], .5);   // a knife
    return "box";
  },
  crate(K, { w, h, H, r, D }) {
    const s = Math.min(H, 2.6), nx = Math.max(1, Math.round(w / (s + .2))), nz = Math.max(1, Math.round(h / (s + .2)));
    const one = (x, y, z, sz, ry) => {
      const col = pick(PAL.wood, r);
      K.box(sz, sz, sz, x, y + sz / 2, z, col, ry);
      for (const t of [-1, 1]) { K.box(sz + .06, .22, sz + .06, x, y + sz / 2 + t * sz * .36, z, PAL.wood[2], ry); }
      K.box(.18, sz + .04, sz + .06, x, y + sz / 2, z, PAL.wood[2], ry);
      const at = (ox, oz) => [x + ox * Math.cos(ry) + oz * Math.sin(ry), z - ox * Math.sin(ry) + oz * Math.cos(ry)];
      for (const cx of [-1, 1]) for (const cz of [-1, 1]) { const [px, pz] = at(cx * sz / 2, cz * sz / 2); D.box(.2, sz + .02, .2, px, y + sz / 2, pz, PAL.wood[2], ry); }   // corner battens
      { const [px, pz] = at(0, sz / 2 + .03); D.box(sz * .38, sz * .38, .02, px, y + sz * .5, pz, "#3a2a1c", ry); }                   // a painted mark
      D.box(.16, .05, sz * 1.3, x, y + sz + .03, z, PAL.wood[2], ry + Math.PI / 4);                                                     // lid brace
      for (const cx of [-1, 1]) for (const cz of [-1, 1]) { const [px, pz] = at(cx * sz * .4, cz * sz * .4); D.box(.09, .05, .09, px, y + sz + .03, pz, PAL.iron, ry); }   // nails
    };
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if (r() > .12 || (i === 0 && j === 0)) one(-w / 2 + (i + .5) * w / nx, 0, -h / 2 + (j + .5) * h / nz, s * (.85 + r() * .15), (r() - .5) * .3);
    if (H > s * 1.4) one((r() - .5) * w * .3, s * .9, (r() - .5) * h * .3, s * .75, r());
    D.box(.12, .12, 3, w * .45, 1.1, -h * .3, PAL.iron, .3, .9); for (let i = 0; i < 8; i++) D.box(.05, .03, .6 + r() * .5, (r() - .5) * w, .02, (r() - .5) * h * 1.1, PAL.straw[0], r() * 6);   // a crowbar, packing straw
    return "box";
  },
  barrel(K, { w, h, H, r, D }) {
    const bd = Math.min(2.4, Math.min(w, h) * .55), spots = [[-.25, -.22], [.28, -.15], [0, .3], [-.3, .3], [.32, .32]];
    const n = Math.max(1, Math.min(5, Math.round((w * h) / (bd * bd * 1.3))));
    for (let i = 0; i < n; i++) {
      const [fx, fz] = n === 1 ? [0, 0] : spots[i], x = fx * w, z = fz * h, bh = H * (.92 + r() * .08);
      K.geo(BARREL(), x, 0, z, bd, bh, bd, pick(PAL.wood, r), 0, r() * 6, 0);
      for (const y of [.18, .5, .82]) K.cyl(bd * (y === .5 ? 1.06 : .98), .14, x, bh * y, z, PAL.iron, 0, 0, 0, 12);
      K.cyl(bd * .84, .06, x, bh + .02, z, PAL.wood[3], 0, 0, 0, 12);
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; D.box(.05, bh * .62, .05, x + Math.cos(a) * bd * .49, bh * .5, z + Math.sin(a) * bd * .49, PAL.wood[2], -a); }   // stave joints
      for (const o of [-.22, 0, .22]) D.box(bd * .74, .03, .05, x, bh + .06, z + o * bd, PAL.wood[2]);                                   // lid planks
      const ta = r() * 6.28; D.box(.5, .14, .14, x + Math.cos(ta) * (bd * .5 + .18), bh * .22, z + Math.sin(ta) * (bd * .5 + .18), PAL.wood[3], -ta);   // tap
      D.cyl(.2, .1, x + bd * .2, bh + .08, z - bd * .1, PAL.wood[3], 0, 0, 0, 6);                                                    // bung
    }
    return "cyl";
  },
  hay(K, { w, h, H, r, D }) {
    const bw = Math.min(w, 3.4), bh = Math.min(H * .5, 1.5), nx = Math.max(1, Math.round(w / bw)), nz = Math.max(1, Math.round(h / 2));
    const bale = (x, y, z, ry) => { const col = pick(PAL.straw, r); K.box(w / nx - .15, bh, h / nz - .12, x, y + bh / 2, z, col, ry); for (const t of [-.25, .25]) K.box(.08, bh + .04, h / nz - .08, x + t * (w / nx), y + bh / 2, z, "#8a6a3a", ry); };
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) bale(-w / 2 + (i + .5) * w / nx, 0, -h / 2 + (j + .5) * h / nz, (r() - .5) * .15);
    if (nx > 1) bale((r() - .5) * w * .2, bh, 0, (r() - .5) * .4);
    for (let i = 0; i < 6; i++) K.box(.05, .02, .8 + r(), (r() - .5) * w * 1.1, .02, (r() - .5) * h * 1.1, PAL.straw[0], r() * 6);
    { const fx = w / 2 - .3, fz = h * .2, tz = .35, dx = -Math.sin(tz), dy = Math.cos(tz), L = 4.2, tx = fx - .2 + dx * L / 2, ty = 2 + dy * L / 2;   // a pitchfork leaning on the stack
      D.cyl(.14, L, fx - .2, 2, fz, PAL.wood[3], 0, 0, tz, 6); D.box(.08, .08, .7, tx, ty, fz, PAL.iron, 0, 0, tz);
      for (const oz of [-.28, 0, .28]) D.box(.06, .8, .06, tx + dx * .4, ty + dy * .4, fz + oz, PAL.iron, 0, 0, tz); }
    for (let i = 0; i < 26; i++) D.box(.05, .03, .6 + r() * .6, (r() - .5) * w * .95, Math.min(H * .5, 1.5) * (r() < .3 ? 2 : 1) + .02, (r() - .5) * h * .95, pick(PAL.straw, r), r() * 6, (r() - .5) * .7);   // loose straws on the bales
    for (let i = 0; i < 10; i++) D.box(.05, .02, .7 + r(), (r() - .5) * w * 1.3, .02, (r() - .5) * h * 1.3, PAL.straw[0], r() * 6);
    return "box";
  },
  cart(K, { w, h, H, r, D }) {
    // a two-wheeled hand cart: bed, low sides, wheels, two shafts out to the front (+x)
    const bl = w * .62, bx = -w * .12, bedY = H * .55, wr = Math.min(H * .5, 1.9);
    K.box(bl, .3, h * .9, bx, bedY, 0, PAL.wood[1]);
    for (const sz of [-1, 1]) K.box(bl, .9, .2, bx, bedY + .55, sz * h * .45, PAL.wood[0]);
    K.box(.2, .9, h * .9, bx - bl / 2, bedY + .55, 0, PAL.wood[0]); K.box(.2, .9, h * .9, bx + bl / 2, bedY + .55, 0, PAL.wood[0]);
    for (const sz of [-1, 1]) {
      K.cyl(wr * 2, .3, bx, wr, sz * (h * .5 + .15), PAL.wood[2], Math.PI / 2, 0, 0, 12);
      K.cyl(wr * 1.6, .34, bx, wr, sz * (h * .5 + .15), PAL.wood[3], Math.PI / 2, 0, 0, 12);
      for (let k = 0; k < 3; k++) K.box(.18, wr * 1.7, .36, bx, wr, sz * (h * .5 + .15), PAL.wood[2], 0, 0, k * Math.PI / 3);
      K.cyl(.5, .5, bx, wr, sz * (h * .5 + .2), PAL.iron, Math.PI / 2, 0, 0, 6);
      const sl = w * .45, a = Math.atan2(bedY - .4, sl);
      K.box(sl, .22, .22, bx + bl / 2 + sl / 2 - .3, (bedY + .4) / 2, sz * h * .3, PAL.wood[2], 0, 0, -a);
    }
    K.box(1.4, .7, 1.2, bx - bl * .2, bedY + .5, -h * .15, PAL.straw[1]);
    K.box(1, .8, 1, bx + bl * .2, bedY + .55, h * .15, PAL.wood[3], .4);
    { const bl = w * .62, bx = -w * .12, bedY = H * .55, wr = Math.min(H * .5, 1.9), sl = w * .45;
      for (const sz of [-1, 1]) { for (let k = 0; k < 4; k++) D.box(.16, 1.3, .16, bx - bl / 2 + (k + .5) * bl / 4, bedY + .6, sz * (h * .45 + .14), PAL.wood[2]);   // stakes
        D.cyl(wr * 2.06, .16, bx, wr, sz * (h * .5 + .15), PAL.iron, Math.PI / 2, 0, 0, 14); }            // iron tyres
      D.box(.2, .2, h * .62, bx + bl / 2 + sl - .7, .5, 0, PAL.wood[2]);                                 // the crossbar between the shafts
      for (let i = 0; i < 2; i++) D.blob(i, 1.1, .9, .8, bx + bl * (.05 + i * .18), bedY + .7, h * (i ? -.2 : .05), "#b7a17a", r());   // sacks
      D.box(.14, 2.4, .14, bx - bl / 2 - .1, bedY + 1.2, h * .42, PAL.wood[2]); D.box(.45, .55, .45, bx - bl / 2 - .1, bedY + 2.2, h * .42 + .35, "#e8c070"); D.box(.1, .1, .45, bx - bl / 2 - .1, bedY + 2.55, h * .42 + .18, PAL.iron);   // a lantern pole
      D.cyl(.8, .14, bx + bl * .3, bedY + .25, -h * .3, "#b9a27a", 0, 0, 0, 9); }
    return "box";
  },
  log(K, { w, h, H, r, D }) {
    const d = Math.min(h, H * 1.6, 3.2);
    K.cyl(d, w * .96, 0, d / 2, 0, PAL.bark, 0, 0, Math.PI / 2, 9);
    for (const sx of [-1, 1]) K.cyl(d * .86, .1, sx * w * .48, d / 2, 0, "#b8975f", 0, 0, Math.PI / 2, 9);
    K.cyl(d * .35, d * 1.2, w * .15, d * .9, d * .35, PAL.bark, -.7, 0, -.3, 6);
    for (let i = 0; i < 3; i++) K.blob(i, .8 + r() * .6, .3, .6, (r() - .5) * w * .8, d * .92, (r() - .5) * d * .3, PAL.moss);
    { const d = Math.min(h, H * 1.6, 3.2);
      for (const sx of [-1, 1]) { D.cyl(d * .56, .12, sx * (w * .48 + .02), d / 2, 0, "#9a7a48", 0, 0, Math.PI / 2, 9); D.cyl(d * .2, .14, sx * (w * .48 + .04), d / 2, 0, "#7a5c36", 0, 0, Math.PI / 2, 7); }   // growth rings
      for (let i = 0; i < 3; i++) { const x = (r() - .5) * w * .7, a = .4 + r() * 2.3; D.cyl(d * .16, d * .45, x, d / 2 + Math.sin(a) * d * .6, Math.cos(a) * d * .6, PAL.bark, Math.PI / 2 - a, 0, 0, 6); }   // branch stubs
      for (let i = 0; i < 3; i++) D.cyl(.7 + r() * .4, .14, (r() - .5) * w * .6, d * .3 + r() * d * .3, d / 2 + .1, "#c9a86a", 0, 0, 0, 8);   // shelf fungus
      for (let i = 0; i < 3; i++) { const x = (r() - .5) * w * .8, z = -d / 2 - .4 - r() * .6; D.cyl(.14, .4, x, .2, z, "#e6dcc4", 0, 0, 0, 5); D.blob(i, .45, .2, .45, x, .44, z, "#a8452f"); }   // mushrooms
      for (let i = 0; i < 3; i++) tuft(D, r, (r() - .5) * w, (r() < .5 ? -1 : 1) * (d / 2 + .2), .9); }
    return "cylx";
  },
  boat(K, { w, h, H, r, D }) {
    K.geo(HULL(), 0, 0, 0, w, H, h, PAL.wood[1]);
    K.box(w * .86, .12, h * .7, 0, H * .38, 0, PAL.wood[2]);              // the floor inside
    for (const x of [-w * .18, w * .14]) K.box(.7, .18, h * .82, x, H * .75, 0, PAL.wood[3]);
    for (const sz of [-1, 1]) { K.box(w * .5, .14, .22, w * .05, H * .82, sz * h * .3, PAL.wood[3], sz * .12); K.box(1, .1, .45, w * .05 + w * .26, H * .8, sz * h * .33, PAL.wood[3], sz * .12); }
    for (const sz of [-1, 1]) { D.box(w * .66, .12, .12, -w * .02, H * .9, sz * h * .18, PAL.wood[3], sz * .06); D.box(1.4, .06, .42, -w * .35, H * .9, sz * h * .2, PAL.wood[3], sz * .06);   // oars shipped inside
      D.cyl(.14, .45, w * .05, H + .12, sz * h * .45, PAL.iron, 0, 0, 0, 5); }                             // oarlocks
    D.cyl(.9, .18, w * .3, H * .48, 0, "#b9a27a", 0, 0, 0, 10); D.cyl(.55, .2, w * .3, H * .62, 0, "#a8916a", 0, 0, 0, 10);   // rope coil
    D.cyl(.6, .55, -w * .28, H * .65, h * .12, PAL.wood[2], 0, 0, 0, 8);                                   // a bailing bucket
    D.box(w * .9, .2, .16, 0, .1, 0, PAL.wood[2]); D.cyl(.4, .08, w * .5, H * .8, 0, PAL.iron, 0, 0, Math.PI / 2, 8);   // keel strip, bow ring
    return "box";
  },
  tree(K, { w, h, H, r, D }) {
    // a broadleaf: a tapered trunk, two boughs, and a crown of lumpy clusters
    const tr = Math.min(1.3, Math.min(w, h) * .12) + .4, trunkH = H * .55;
    K.geo(TRUNK(), 0, 0, 0, tr, trunkH + 1, tr, PAL.bark);
    for (const s of [-1, 1]) K.cyl(tr * .4, trunkH * .5, s * tr * .7, trunkH * .85, 0, PAL.bark, 0, 0, -s * .7, 6);
    const n = 6 + Math.floor(r() * 3), cr = Math.min(w, h) / 2, cy = trunkH + cr * .45;
    K.blob(0, w * .72, cr * 1.05, h * .72, 0, cy, 0, pick(PAL.leaf, r));
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + r() * .5, rad = cr * (.42 + r() * .22), s = cr * (.62 + r() * .3);
      K.blob(i, s * w / Math.min(w, h), s * .78, s * h / Math.min(w, h), Math.cos(a) * rad * w / Math.min(w, h), cy + (r() - .4) * cr * .55, Math.sin(a) * rad * h / Math.min(w, h), pick(PAL.leaf, r), r() * 6);
    }
    K.blob(3, cr * .9, cr * .7, cr * .9, (r() - .5) * cr * .3, cy + cr * .55, (r() - .5) * cr * .3, PAL.leaf[3]);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + r() * .4; D.cyl(tr * .32, tr * 1.3, Math.cos(a) * tr * .55, .28, Math.sin(a) * tr * .55, PAL.bark, 0, Math.PI - a, 1.2, 6); }   // root flare
    for (let i = 0; i < 7; i++) { const a = r() * Math.PI * 2, rad = cr * (.55 + r() * .3), s = cr * (.3 + r() * .2); D.blob(i, s * w / Math.min(w, h), s * .8, s * h / Math.min(w, h), Math.cos(a) * rad * w / Math.min(w, h), cy - cr * (.15 + r() * .25), Math.sin(a) * rad * h / Math.min(w, h), pick(PAL.leaf, r), r() * 6); }   // lower clumps
    for (let i = 0; i < 4; i++) { const a = r() * Math.PI * 2; D.blob(i, cr * .35, cr * .3, cr * .35, Math.cos(a) * cr * .3, cy + cr * .75, Math.sin(a) * cr * .3, PAL.leaf[3]); }   // top tufts
    D.box(tr * .3, tr * .45, .1, 0, trunkH * .4, tr * .4, "#2e2216"); for (let i = 0; i < 3; i++) tuft(D, r, (r() - .5) * tr * 3, (r() - .5) * tr * 3);
    return "tree";
  },
  rock(K, { w, h, H, r, D }) {
    const ri = Math.floor(r() * 6), rc = pick(PAL.stone, r), ry = r() * 6;
    K.rock(ri, w, H, h, 0, 0, 0, rc, ry);
    if (w * h > 20) K.rock(Math.floor(r() * 6), w * .35, H * .4, h * .35, w * .42, 0, h * .3, pick(PAL.stone, r), r() * 6);
    const top = rockTop(ri, w, H, h, ry, -w * .1, 0);                 // moss sits on the stone, sunk a little into it
    if (top != null) K.blob(1, w * .3, .3, h * .25, -w * .1, top - .06, 0, PAL.moss);
    pebbles(D, r, 6, w, h, .5);
    for (const [px, pz] of [[w * .15, h * .12], [-w * .05, -h * .18]]) { const t = rockTop(ri, w, H, h, ry, px, pz); if (t != null) D.blob(2, w * .14, .12, h * .12, px, t - .03, pz, "#b9b48a"); }   // lichen
    tuft(D, r, w * .45, h * .1, .9); tuft(D, r, -w * .3, -h * .42, .8);
    return "ellipsoid";
  },
  rubble(K, { w, h, H, r, D }) {
    const n = Math.round(Math.min(26, 6 + w * h / 8));
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * .5, x = Math.cos(a) * d * w, z = Math.sin(a) * d * h, s = .6 + r() * 1.6 * (1 - d);
      if (r() < .35) K.box(s * 1.3, s * .6, s * .8, x, s * .25, z, pick(PAL.stone, r), r() * 6, (r() - .5) * .5, (r() - .5) * .5);
      else K.rock(i, s * 1.2, s * .8, s, x, 0, z, pick(PAL.stone, r), r() * 6);
    }
    for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * .58; D.rock(i, .25 + r() * .35, .15 + r() * .2, .25 + r() * .3, Math.cos(a) * d * w, 0, Math.sin(a) * d * h, pick(PAL.stone, r), r() * 6); }   // grit
    for (let i = 0; i < 2; i++) D.box(.35, .3, 2.2 + r() * 1.5, (r() - .5) * w * .5, .3, (r() - .5) * h * .5, PAL.beam, r() * 6, (r() - .5) * .3, (r() - .5) * .5);   // broken beams
    D.box(1.2, .8, 1.2, (r() - .5) * w * .3, .4, (r() - .5) * h * .3, PAL.stone[3], r(), .2, .15);   // a dressed block
    return "box";
  },
  cliff(K, { w, h, H, r, D }) {
    const n = Math.max(3, Math.round(w / 4));
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (i + .5) * w / n + (r() - .5) * 1.2, ht = H * (.75 + r() * .3), wd = w / n * (1.4 + r() * .4), dz = h * (1 + r() * .3), z = (r() - .5) * h * .2, ry = (r() - .5) * .6;
      K.rock(i, wd, ht, dz, x, 0, z, pick(PAL.stone, r), ry);
      const top = rockTop(i, wd, ht, dz, ry, 0, 0);                      // a cap of turf and grass on each crag
      if (top != null) { D.blob(i, wd * .45, .35, dz * .4, x, top - .12, z, PAL.moss); tuft(D, r, x + wd * .1, z, 1.1, top - .15); tuft(D, r, x - wd * .12, z + dz * .1, .9, top - .15); }
      if (r() < .5) D.rock(i + 1, wd * .3, ht * .35, dz * .3, x + (r() - .5) * wd * .5, 0, z + (r() < .5 ? -1 : 1) * dz * .42, pick(PAL.stone, r), r() * 6);   // a lower shoulder of rock
    }
    for (let i = 0; i < n; i++) K.rock(i + 3, 1 + r() * 1.5, .6 + r() * .6, 1 + r(), -w / 2 + r() * w, 0, h * (.6 + r() * .3) * (r() < .5 ? -1 : 1), pick(PAL.stone, r), r() * 6);
    for (let i = 0; i < n * 3; i++) D.rock(i, .3 + r() * .5, .2 + r() * .3, .3 + r() * .4, -w / 2 + r() * w, 0, h * (.55 + r() * .4) * (r() < .5 ? -1 : 1), pick(PAL.stone, r), r() * 6);   // scree
    for (let i = 0; i < n; i++) tuft(D, r, -w / 2 + r() * w, h * (.6 + r() * .3) * (r() < .5 ? -1 : 1));
    return "box";
  },
  pit(K, { w, h, H, r, D }) {
    const n = Math.max(8, Math.round((w + h) * 1.1));
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; K.rock(i, 1 + r() * .6, .5 + r() * .5, .9 + r() * .4, Math.cos(a) * w / 2, 0, Math.sin(a) * h / 2, pick(PAL.stone, r), a); }
    for (let i = 0; i < 4; i++) { const a = r() * Math.PI * 2; K.box(.2, 1.4, .2, Math.cos(a) * w * .28, .5, Math.sin(a) * h * .28, PAL.wood[2], 0, (r() - .5) * .6, (r() - .5) * .6); }
    { const n2 = Math.max(6, Math.round((w + h) * .6));
      for (let i = 0; i < n2; i++) { const a = i / n2 * Math.PI * 2 + .2; D.geo(CONE(4), Math.cos(a) * w * .44, .6, Math.sin(a) * h * .44, .22, 1.5, .22, PAL.wood[3], 0, -a, .5); }   // sharpened stakes leaning in
      for (let i = 0; i < 4; i++) { const a = r() * 6.28; D.blob(i, 1.4, .45, 1, Math.cos(a) * w * .62, 0, Math.sin(a) * h * .62, "#6b5236", r() * 6); }   // dug earth
      for (let i = 0; i < 3; i++) { const a = r() * 6.28; tuft(D, r, Math.cos(a) * w * .6, Math.sin(a) * h * .6); } }
    return "flat";
  },
};


/* ---------- buildings, wave 1 (level 1): built along x (the long side), the front is +z; buildModel turns them when the footprint is deeper than wide ---------- */
const WC = { plaster: "#dccfb2", white: "#ece7da", beam: "#4a3422", tile: ["#9a4e36", "#8a4430", "#a5583d"], slate: "#5b6068", shingle: "#4e4239", thatch: ["#c4a463", "#b8975a", "#cfae6c"], turf: ["#6f8a55", "#62804b", "#7a9660"], plank: ["#7a5c38", "#6b4f30", "#836341"] };
function H_(K, G, spots, lamp, L, D) {
  // helpers in the building's own frame
  const gableRoof = (len, dep, y, rh, col, ov = .8, xo = 0, zo = 0) => {
    const key = "hroof" + dep.toFixed(2) + "x" + rh.toFixed(2) + "o" + ov;
    const g = unit(key, () => { const s = new THREE.Shape(); s.moveTo(-dep / 2 - ov, 0); s.lineTo(dep / 2 + ov, 0); s.lineTo(0, rh); s.lineTo(-dep / 2 - ov, 0); const e = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); e.translate(0, 0, -.5); return e; });
    K.geo(g, xo, y, zo, 1, 1, len, col, 0, Math.PI / 2, 0);
    const kind = ROOF_OF(col);
    if (kind && K.T) {                                               // the two slopes, textured; a ridge cap where they meet
      const run = dep / 2 + ov, a = Math.atan2(rh, run), sl = Math.hypot(run, rh);
      for (const s of [-1, 1]) K.T.top(kind, col, len, 0, sl, xo, y + rh / 2, zo + s * run / 2, 0, s * a, 0);
      if (kind !== "turf") K.box(len + .1, .32, .5, xo, y + rh + .02, zo, kind === "thatch" ? col : new THREE.Color(col).multiplyScalar(.8).getStyle(), 0, Math.PI / 4, 0);
    }
  };
  const gableFill = (len, dep, y, rh, col, xo = 0, zo = 0) => {
    const key = "hgab" + dep.toFixed(2) + "x" + rh.toFixed(2);
    const g = unit(key, () => { const s = new THREE.Shape(); s.moveTo(-dep / 2, 0); s.lineTo(dep / 2, 0); s.lineTo(0, rh); s.lineTo(-dep / 2, 0); const e = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); e.translate(0, 0, -.5); return e; });
    K.geo(g, xo, y, zo, 1, 1, len, col, 0, Math.PI / 2, 0);
  };
  // a thing on a face: face is "z+", "z-", "x+", "x-"; u runs along the face; off pushes it out of the wall
  const onFace = (kit, face, u, y, fw, fh, dep, off, col, l = L, d = D, xo = 0, zo = 0) => {
    if (face === "z+") kit.box(fw, fh, dep, xo + u, y, zo + d / 2 + off, col);
    else if (face === "z-") kit.box(fw, fh, dep, xo + u, y, zo - d / 2 - off, col);
    else if (face === "x+") kit.box(dep, fh, fw, xo + l / 2 + off, y, zo + u, col);
    else kit.box(dep, fh, fw, xo - l / 2 - off, y, zo + u, col);
  };
  const spotAt = (face, u, sx, sz, l = L, d = D, xo = 0, zo = 0) => {
    if (face === "z+") spots.push([xo + u, zo + d / 2 + sz / 2 + .2, sx, sz]); else if (face === "z-") spots.push([xo + u, zo - d / 2 - sz / 2 - .2, sx, sz]);
    else if (face === "x+") spots.push([xo + l / 2 + sz / 2 + .2, zo + u, sz, sx]); else spots.push([xo - l / 2 - sz / 2 - .2, zo + u, sz, sx]);
  };
  const win = (face, u, y, ww = 1.6, wh = 1.3, o = {}) => {        // a window: dark opening, frame, cross bars, a pane lit at night
    const l = o.l ?? L, d = o.d ?? D, xo = o.xo || 0, zo = o.zo || 0;
    onFace(K, face, u, y, ww, wh, .3, -.08, "#2e2a28", l, d, xo, zo);
    onFace(K, face, u, y - wh / 2 - .1, ww + .4, .22, .3, .02, o.sill || WC.beam, l, d, xo, zo);
    onFace(K, face, u, y + wh / 2 + .1, ww + .3, .18, .28, .0, o.sill || WC.beam, l, d, xo, zo);
    if (!o.slit) { onFace(K, face, u, y, .1, wh, .1, .1, WC.beam, l, d, xo, zo); onFace(K, face, u, y, ww, .1, .1, .1, WC.beam, l, d, xo, zo); }
    onFace(G, face, u, y, ww - .14, wh - .14, .03, .09, o.slit ? "#ffb04a" : "#ffc56e", l, d, xo, zo);
    if (o.spot) spotAt(face, u, ww + 1.4, 2.6, l, d, xo, zo);
  };
  const door = (face, u, dw = 2.4, dh = 3.3, o = {}) => {           // a plank door in a frame, light under it at night
    // the door stands on its sill at y0, a little proud of the wall so footings and stones never cover it.
    // Raised (y0 > 0): solid steps come down from the sill to the ground, starting o.out beyond the face (a plinth's edge)
    const l = o.l ?? L, d = o.d ?? D, xo = o.xo || 0, zo = o.zo || 0, y0 = o.y0 || 0, out = o.out || 0;
    onFace(K, face, u, y0 + dh / 2, dw, dh, .3, .04, o.col || PAL.wood[2], l, d, xo, zo);
    for (const s of [-1, 1]) onFace(K, face, u + s * (dw / 2 + .15), y0 + dh / 2 + .1, .3, dh + .2, .4, .02, WC.beam, l, d, xo, zo);
    onFace(K, face, u, y0 + dh + .25, dw + .7, .32, .4, .02, WC.beam, l, d, xo, zo);
    for (const t of [.25, .75]) onFace(K, face, u - dw * .15, y0 + dh * t, dw * .6, .12, .06, .2, PAL.iron, l, d, xo, zo);
    onFace(G, face, u, y0 + (y0 > .05 || o.steps === false ? .08 : .2), dw - .2, .1, .04, .2, "#ffd08a", l, d, xo, zo);   // above the doorstep
    if (y0 > .05 && o.steps !== false) {
      const n = Math.max(1, Math.ceil(y0 / .5)), sh = y0 / n, tread = o.tread || .9, col = o.stepCol || PAL.stone[3];
      onFace(K, face, u, y0 / 2, dw + 1, y0, out + .3, (out + .3) / 2 - .05, col, l, d, xo, zo);              // the landing at the sill
      for (let i = 1; i < n; i++) onFace(K, face, u, (y0 - i * sh) / 2, dw + 1, y0 - i * sh, tread, out + .25 + (i - .5) * tread, col, l, d, xo, zo);
    } else if (o.steps !== false) onFace(K, face, u, .06, dw + .9, .12, .9, .4, o.stepCol || PAL.stone[3], l, d, xo, zo);   // a doorstep
    spotAt(face, u, dw + 1.6, 3, l, d, xo, zo);
    if (!lamp.length) { const p = face === "z+" ? [xo + u, y0 + dh * .7, zo + d / 2 + 1.4] : face === "z-" ? [xo + u, y0 + dh * .7, zo - d / 2 - 1.4] : face === "x+" ? [xo + l / 2 + 1.4, y0 + dh * .7, zo + u] : [xo - l / 2 - 1.4, y0 + dh * .7, zo + u]; lamp.push(...p); }
  };

  const timber = (face, u0, u1, y0, y1, o = {}) => {                // half-timbering: posts, rails, braces, on a plaster face
    const l = o.l ?? L, d = o.d ?? D, xo = o.xo || 0, zo = o.zo || 0, step = o.step || 2.6, off = .04;
    const n = Math.max(1, Math.round((u1 - u0) / step)), s = (u1 - u0) / n;
    for (let i = 0; i <= n; i++) onFace(K, face, u0 + i * s, (y0 + y1) / 2, .3, y1 - y0, .2, off, WC.beam, l, d, xo, zo);
    for (const y of [y0 + .15, (y0 + y1) / 2, y1 - .15]) onFace(K, face, (u0 + u1) / 2, y, u1 - u0, .26, .2, off, WC.beam, l, d, xo, zo);
    for (let i = 0; i < n; i++) if (i % 2 === 0 || o.dense) {                     // braces, alternating direction
      const a = Math.atan2((y1 - y0) / 2, s) * (i % 4 < 2 ? 1 : -1), len = Math.hypot(s, (y1 - y0) / 2), uc = u0 + (i + .5) * s, yc = y0 + (y1 - y0) * .25;
      if (face === "z+" || face === "z-") K.box(len, .22, .18, xo + uc, yc, zo + (face === "z+" ? d / 2 + off : -d / 2 - off), WC.beam, 0, 0, a);
      else K.box(.18, .22, len, xo + (face === "x+" ? l / 2 + off : -l / 2 - off), yc, zo + uc, WC.beam, 0, -a, 0);
    }
  };
  return { gableRoof, gableFill, onFace, spotAt, win, door, timber };
}
function chimney(K, x, z, y0, top, s = 1.8, col = PAL.stone[1]) { K.box(s, top - y0, s, x, (y0 + top) / 2, z, col); K.box(s + .4, .3, s + .4, x, top + .15, z, PAL.stone[2]); }
function crossedGable(K, x, y, dir, col = WC.beam, dragon = false) {   // two boards crossing above a gable peak, their tips carved
  for (const s of [-1, 1]) {
    K.box(.25, 3.4, .3, x, y + .9, s * .6, col, 0, s * .55, 0);
    if (dragon) { K.box(.3, .9, .5, x, y + 2.4, s * 1.5, col, 0, s * 1.1, 0); K.box(.25, .5, .9, x, y + 2.9, s * 1.9, col); }
  }
}
const HOUSES = {
  turfhouse(K, { w: L, h: D, H, r, G, spots, lamp }) {
    const X = H_(K, G, spots, lamp, L, D), wallH = H * .32, rh = H - wallH;
    for (const s of [-1, 1]) { K.box(L, wallH, 1.6, 0, wallH / 2, s * (D / 2 - .8), PAL.stone[2]); K.box(1.6, wallH, D - 3.2, s * (L / 2 - .8), wallH / 2, 0, PAL.stone[2]); }   // low dry-stone walls
    for (let i = 0; i < 14; i++) { const s = r() < .5 ? -1 : 1; K.rock(i, 1.4 + r(), .8 + r() * .6, 1, -L / 2 + r() * L, r() * wallH * .5, s * (D / 2 - .1), pick(PAL.stone, r), r() * 6); }
    K.box(L - 2, wallH, D - 2, 0, wallH / 2, 0, "#3a3028");
    X.gableRoof(L + .6, D, wallH - .1, rh, pick(WC.turf, r), 1);                                   // the turf roof, thick and green
    K.box(L * .96, wallH + rh * .96, .2, 0, (wallH + rh * .96) / 2, 0, pick(WC.plank, r));         // (hidden spine)
    // the plank gable front (+x), full height, the door in it
    X.gableFill(.5, D - 1.4, wallH - .1, rh * .92, pick(WC.plank, r), L / 2 - .1, 0);
    K.box(.5, wallH, D - 1.4, L / 2 - .1, wallH / 2, 0, pick(WC.plank, r));
    for (let z = -D / 2 + 1.4; z < D / 2 - 1; z += 1.1) K.box(.12, wallH + rh * (1 - Math.abs(z) / (D / 2 + 1)) * .9, .1, L / 2 + .2, (wallH + rh * (1 - Math.abs(z) / (D / 2 + 1)) * .9) / 2, z, WC.beam);
    X.door("x+", 0, 2.6, Math.min(wallH + rh * .4, 4), { l: L + .4 });              // in front of the plank gable, not behind it
    X.win("x+", 0, wallH + rh * .55, 1, .8);
    crossedGable(K, L / 2 + .3, wallH + rh - .2, 1);
    K.box(1.4, 1.8, 1.4, -L * .2, H + .4, 0, "#4a3f36");                                             // smoke hole hood
    X.win("z+", -L * .2, wallH * .6, 1.2, .9, { spot: 1 });
    return "box";
  },
  halftimber(K, { w: L, h: D, H, r, G, spots, lamp }) {
    const X = H_(K, G, spots, lamp, L, D), s0 = 4.4, s1 = 4.2, jet = .8, top = s0 + s1 * 2, rh = Math.max(3, H - top);
    K.box(L, s0, D, 0, s0 / 2, 0, PAL.stone[1]);                                                     // stone ground floor
    for (let x = -L / 2 + 1; x < L / 2; x += 2.2) K.box(.05, s0, D + .02, x, s0 / 2, 0, PAL.stone[4]);
    const d1 = D + jet * 2, d2 = D + jet * 4;
    K.box(L, s1, d1, 0, s0 + s1 / 2, 0, WC.plaster); K.box(L, s1, d2, 0, s0 + s1 * 1.5, 0, WC.plaster);   // jettied upper storeys
    for (const [d, y] of [[d1, s0], [d2, s0 + s1]]) for (let x = -L / 2 + .6; x < L / 2; x += 1.6) for (const sz of [-1, 1]) K.box(.35, .35, jet * 1.6, x, y - .1, sz * (d / 2 - jet * .6), WC.beam);   // joist ends
    for (const [d, y] of [[d1, s0], [d2, s0 + s1]]) for (const f of ["z+", "z-"]) X.timber(f, -L / 2 + .2, L / 2 - .2, y, y + s1, { d });
    for (const [d, y] of [[d1, s0], [d2, s0 + s1]]) for (const f of ["x+", "x-"]) X.timber(f, -d / 2 + .2, d / 2 - .2, y, y + s1, { d, step: 3 });
    X.gableRoof(L + 1, d2, top - .1, rh, pick(WC.tile, r), .9);
    X.gableFill(L, d2 - .4, top - .1, rh - .4, WC.plaster);
    X.door("z+", -L * .25); X.win("z+", L * .15, s0 * .55, 3.2, 2, { spot: 1 }); X.win("z-", 0, s0 * .55, 1.4, 1.2, { spot: 1 });
    for (const [d, y] of [[d1, s0 + s1 * .55], [d2, s0 + s1 * 1.55]]) for (const u of [-L * .3, 0, L * .3]) { X.win("z+", u, y, 1.5, 1.5, { d }); X.win("z-", u, y, 1.5, 1.5, { d }); }
    for (const u of [-L * .3, 0, L * .3]) { K.box(1.9, .4, .5, u, s0 + s1 * .55 - 1.05, d1 / 2 + .3, PAL.wood[2]); for (let k = 0; k < 3; k++) K.blob(k, .55, .5, .45, u - .6 + k * .6, s0 + s1 * .55 - .7, d1 / 2 + .3, ["#c44a3a", "#e0b84a", "#d07ab0"][k]); }
    X.win("x+", 0, top + rh * .3, 1.2, 1.2, { l: L }); X.win("x-", 0, top + rh * .3, 1.2, 1.2, { l: L });
    chimney(K, -L * .3, -d2 * .15, top, H + 1.6);
    return "box";
  },
  farmhouse(K, { w: L, h: D, H, r, G, spots, lamp }) {
    const X = H_(K, G, spots, lamp, L, D), base = 1.8, wallH = H * .42, rh = H - wallH;
    K.box(L, base, D, 0, base / 2, 0, PAL.stone[2]);
    for (let i = 0; i < 16; i++) { const s = r() < .5 ? -1 : 1; K.box(1.2 + r(), .6, .3, -L / 2 + r() * L, .3 + r() * (base - .6), s * (D / 2 + .05), pick(PAL.stone, r)); }
    K.box(L - .4, wallH - base, D - .4, 0, base + (wallH - base) / 2, 0, pick(WC.plank, r));       // log walls
    for (let y = base + .5; y < wallH; y += .7) for (const s of [-1, 1]) K.box(L - .2, .14, .1, 0, y, s * (D / 2 - .15), "#4e3a24");
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let y = base + .35; y < wallH; y += .7) K.box(1, .55, 1, sx * (L / 2 - .2), y, sz * (D / 2 - .2), pick(WC.plank, r));   // notched log ends
    X.gableRoof(L + 1.6, D, wallH - .1, rh, pick(WC.thatch, r), 1.6);                                // thick thatch, deep eaves
    X.gableFill(L - .4, D - .4, wallH - .1, rh - .6, pick(WC.plank, r));
    K.box(L + 1.8, .9, 1.6, 0, H - .2, 0, WC.thatch[1]);                                             // ridge roll
    for (const s of [-1, 1]) crossedGable(K, s * (L / 2 + .7), H - .6, s, WC.beam, true);           // dragon-headed gable boards
    X.door("z+", L * .1, 2.6, Math.max(2.8, wallH - base - .3), { y0: base });       // on the stone footing, steps down to the yard
    roofBox(K, 4.6, .3, 3, L * .1, wallH + .6, D / 2 + 1.4, pick(WC.thatch, r), 0, .35, 0); for (const s of [-1, 1]) K.box(.35, wallH + .4, .35, L * .1 + s * 2, (wallH + .4) / 2, D / 2 + 2.6, WC.beam);   // porch
    for (const u of [-L * .3, L * .35]) X.win("z+", u, base + (wallH - base) * .55, 1.6, 1.2, { spot: 1 });
    for (const u of [-L * .2, L * .25]) X.win("z-", u, base + (wallH - base) * .55, 1.4, 1.1, { spot: 1 });
    chimney(K, -L * .32, 0, wallH, H + 2.2, 2.6);
    K.box(3, 1.6, 1.4, -L / 2 - 1.2, .8, D * .2, PAL.wood[1]);                                       // woodpile
    for (let i = 0; i < 6; i++) K.cyl(.45, 1.4, -L / 2 - 1.2 + (i % 3 - 1) * .5, 1.8 + Math.floor(i / 3) * .45, D * .2, PAL.wood[3], Math.PI / 2, 0, 0, 6);
    return "box";
  },
  shop(K, { w: L, h: D, H, r, G, spots, lamp }) {
    const X = H_(K, G, spots, lamp, L, D), s0 = 4.6, s1 = 4.2, jet = .7, top = s0 + s1, rh = Math.max(3, H - top);
    K.box(L, s0, D, 0, s0 / 2, 0, WC.white); K.box(L + .1, .5, D + .1, 0, .25, 0, PAL.stone[2]);
    const d1 = D + jet * 2; K.box(L, s1, d1, 0, s0 + s1 / 2, jet * 0, WC.plaster);
    for (const f of ["z+", "z-"]) X.timber(f, -L / 2 + .2, L / 2 - .2, s0, top, { d: d1 }); for (const f of ["x+", "x-"]) X.timber(f, -d1 / 2 + .2, d1 / 2 - .2, s0, top, { d: d1, step: 3 });
    X.gableRoof(L + 1, d1, top - .1, rh, pick(WC.tile, r), .9); X.gableFill(L, d1 - .4, top - .1, rh - .4, WC.plaster);
    // the shop front: a wide opening, the shutter let down as a counter, an awning above, goods
    const ow = L * .5, ox = L * .12;
    K.box(ow, 2.4, .3, ox, 2.6, D / 2 - .1, "#2e2a28"); G.box(ow - .3, 2.1, .03, ox, 2.6, D / 2 + .08, "#ffc56e"); X.spotAt("z+", ox, ow + 1, 3);
    K.box(ow, .25, 1.3, ox, 1.3, D / 2 + .65, PAL.wood[1]); for (const s of [-1, 1]) K.box(.15, 1.3, .15, ox + s * (ow / 2 - .3), .65, D / 2 + 1.2, PAL.wood[2]);
    for (let i = 0; i < 8; i++) K.box(ow / 8 - .05, .12, 2.4, ox - ow / 2 + (i + .5) * ow / 8, 4.25, D / 2 + 1.05, i % 2 ? "#efe3c4" : "#a8322c", 0, -.45, 0);   // striped awning
    for (let i = 0; i < 5; i++) { const x = ox - ow / 2 + .8 + i * (ow - 1.6) / 4; if (i % 2) K.cyl(.9, .55, x, 1.7, D / 2 + .7, "#b9864a", 0, 0, 0, 8); else K.box(.9, .7, .8, x, 1.78, D / 2 + .7, PAL.wood[3]); }
    X.door("z+", -L * .3, 2.2, 3.2);
    for (const u of [-L * .25, L * .25]) { X.win("z+", u, s0 + s1 * .55, 1.5, 1.4, { d: d1 }); X.win("z-", u, s0 + s1 * .55, 1.5, 1.4, { d: d1 }); }
    X.win("z-", 0, s0 * .55, 1.4, 1.2, { spot: 1 });
    const sx = L / 2 + .2; K.box(.12, .12, 2.2, sx, s0 + .6, D / 2 - .2, PAL.iron); K.box(.08, 1.4, 1.3, sx, s0 - .3, D / 2 + .4, "#b08a3e");   // hanging sign
    chimney(K, L * .3, -d1 * .2, top, H + 1.4, 1.5);
    return "box";
  },
  forge(K, { w: L, h: D, H, r, G, spots, lamp }) {
    const X = H_(K, G, spots, lamp, L, D), wallH = H * .55, back = D * .55, bz = -D / 2 + back / 2, rh = H - wallH;
    K.box(L, wallH, back, 0, wallH / 2, bz, PAL.stone[0]);                                           // the stone workshop at the back
    for (let i = 0; i < 20; i++) K.box(1 + r(), .5, .2, -L / 2 + r() * L, .3 + r() * (wallH - .6), -D / 2 - .05, pick(PAL.stone, r));
    X.gableRoof(L + .8, back, wallH - .1, rh, WC.slate, .7, 0, bz); X.gableFill(L, back - .4, wallH - .1, rh - .4, PAL.stone[1], 0, bz);
    // the open shed in front: posts, a lean-to roof sloping to the front
    const fz0 = bz + back / 2, fd = D - back, low = wallH * .62;
    for (const x of [-L / 2 + .4, -L / 6, L / 6, L / 2 - .4]) K.box(.45, low, .45, x, low / 2, D / 2 - .4, WC.beam);
    K.box(L, .35, .4, 0, low, D / 2 - .4, WC.beam);
    { const a = Math.atan2(wallH - low, fd), len = Math.hypot(fd, wallH - low) + 1; roofBox(K, L + .8, .3, len, 0, (wallH + low) / 2 + .2, fz0 + fd / 2, WC.slate, 0, a, 0); }
    // the hearth and chimney, the anvil, bellows, trough
    const hx = -L * .28, hz = fz0 + fd * .35;
    K.box(4, 2.2, 3, hx, 1.1, hz, PAL.stone[2]); K.box(3.2, .2, 2.2, hx, 2.25, hz, "#2a1810"); G.box(2.8, .1, 1.8, hx, 2.36, hz, "#ff7a2a");
    chimney(K, hx, hz - .6, 2.2, H + 2.4, 2.2, PAL.stone[2]);
    K.cyl(1.2, 1.4, L * .05, .7, hz + .4, PAL.bark, 0, 0, 0, 8); K.box(1.6, .5, .6, L * .05, 1.65, hz + .4, PAL.iron); K.box(.6, .3, .5, L * .05 + 1, 1.7, hz + .4, PAL.iron);
    K.box(1.8, .9, 1.4, hx + 2.9, 1.6, hz - .4, "#6e4a2e", 0, 0, .25);
    K.box(3, 1, 1.2, L * .3, .5, hz + 1, PAL.wood[2]); K.box(2.7, .1, .9, L * .3, 1.02, hz + 1, "#5f7f88");
    for (let i = 0; i < 4; i++) K.box(.12, 1.8, .12, L * .3 - 1 + i * .6, 2.6, fz0 + .1, PAL.iron);
    X.door("z+", L * .32, 2.4, 3.2, { d: back, zo: bz });
    X.win("z-", 0, wallH * .55, 1.4, 1, { d: back, zo: bz, spot: 1 });
    return "box";
  },
  tavern(K, { w: L, h: D, H, r, G, spots, lamp }) {
    const X = H_(K, G, spots, lamp, L, D), stab = Math.min(7, L * .2), M = L - stab, mx = stab / 2, s0 = 4.6, s1 = 4.4, jet = .8, top = s0 + s1, rh = Math.max(3.5, H - top);
    const o = { l: M, xo: mx };
    K.box(M, s0, D, mx, s0 / 2, 0, PAL.stone[1]);
    const d1 = D + jet * 2; K.box(M, s1, d1, mx, s0 + s1 / 2, 0, WC.plaster);
    for (const f of ["z+", "z-"]) X.timber(f, -M / 2 + .2, M / 2 - .2, s0, top, { ...o, d: d1 }); for (const f of ["x+", "x-"]) X.timber(f, -d1 / 2 + .2, d1 / 2 - .2, s0, top, { ...o, d: d1, step: 3 });
    X.gableRoof(M + 1, d1, top - .1, rh, pick(WC.tile, r), .9, mx); X.gableFill(M, d1 - .4, top - .1, rh - .4, WC.plaster, mx);
    for (const u of [-M * .22, M * .22]) {                                                            // dormers
      const dz = d1 * .18; K.box(2.4, 2, 2.4, mx + u, top + rh * .3, dz + .6, WC.plaster); X.gableRoof(2.8, 2.6, top + rh * .3 + 1, 1.3, pick(WC.tile, r), .3, mx + u, dz + .6);
      G.box(1.2, 1, .04, mx + u, top + rh * .3, dz + 1.83, "#ffc56e"); K.box(1.3, 1.1, .1, mx + u, top + rh * .3, dz + 1.8, "#2e2a28"); }
    X.door("z+", mx, 3, 3.4, { ...o });
    for (const u of [-M * .3, M * .3]) X.win("z+", u, s0 * .55, 2, 1.5, { ...o, spot: 1 });
    for (const u of [-M * .3, 0, M * .3]) { X.win("z+", u, s0 + s1 * .55, 1.5, 1.5, { ...o, d: d1 }); X.win("z-", u, s0 + s1 * .55, 1.5, 1.5, { ...o, d: d1 }); X.win("z-", u, s0 * .55, 1.5, 1.2, { ...o }); }
    // balcony over the door
    K.box(6, .3, 1.6, mx, s0 + .1, d1 / 2 + .8, PAL.wood[1]); for (let i = 0; i <= 6; i++) K.box(.12, 1.1, .12, mx - 3 + i, s0 + .75, d1 / 2 + 1.5, PAL.wood[2]); K.box(6, .15, .15, mx, s0 + 1.3, d1 / 2 + 1.5, PAL.wood[2]);
    // the hanging sign
    const sx = mx + M / 2 - .5; K.box(.12, .12, 2.6, sx, s0 - .2, D / 2 + 1.2, PAL.iron); K.box(.1, 1.5, 1.6, sx, s0 - 1.2, D / 2 + 1.8, "#7a2a22"); K.box(.12, .7, .7, sx, s0 - 1.2, D / 2 + 1.8, "#d8b25a");
    // a lean-to stable on the -x end
    const sx0 = -L / 2 + stab / 2; for (const z of [-D / 2 + .4, 0, D / 2 - .4]) K.box(.4, s0 * .8, .4, -L / 2 + .4, s0 * .4, z, WC.beam);
    roofBox(K, stab + .8, .3, D + 1, sx0, s0 * .9, 0, WC.shingle, 0, 0, .25); K.box(stab - 1, 1.2, D * .3, sx0, .6, -D * .2, PAL.straw[0]); K.box(stab - 1.5, .9, .5, sx0, .8, D * .25, PAL.wood[2]);
    chimney(K, mx - M * .35, -d1 * .2, top, H + 1.6); chimney(K, mx + M * .38, d1 * .15, top, H + 1.2, 1.5);
    for (const s of [-1, 1]) { K.box(3, .25, .8, mx + s * 5.5, 1.1, D / 2 + 1, PAL.wood[1]); K.geo(BARREL(), mx + s * 7.5, 0, D / 2 + .9, 1.3, 1.8, 1.3, PAL.wood[1]); }
    return "box";
  },
  warehouse(K, { w: L, h: D, H, r, G, spots, lamp }) {
    const X = H_(K, G, spots, lamp, L, D), wallH = H * .62, rh = H - wallH;
    K.box(L, wallH, D, 0, wallH / 2, 0, PAL.stone[0]);
    for (let i = 0; i < 30; i++) { const s = r() < .5 ? -1 : 1; K.box(1.2 + r() * 1.2, .55, .2, -L / 2 + r() * L, .4 + r() * (wallH - .8), s * (D / 2 + .05), pick(PAL.stone, r)); }
    for (let x = -L / 2 + 3; x < L / 2 - 2; x += 6) for (const s of [-1, 1]) K.box(1.2, wallH, .8, x, wallH / 2, s * (D / 2 + .3), PAL.stone[2]);   // buttresses
    K.box(L + .2, .5, D + .2, 0, wallH - .1, 0, PAL.stone[3]);
    X.gableRoof(L + .6, D, wallH - .1, rh, WC.slate, .6); X.gableFill(L, D - .4, wallH - .1, rh - .4, PAL.stone[1]);
    // the loading front on +x: big doors, a loft door above, a hoist beam with rope, hook and crate
    X.door("x+", 0, 5, 4.4, { col: PAL.wood[1] }); K.box(.25, 4, .2, L / 2 + .2, 2.2, 0, WC.beam);
    X.door("x+", 0, 2.4, 3, { y0: wallH - 1, col: PAL.wood[1], steps: false });
    K.box(3.2, .45, .45, L / 2 + 1.4, wallH + rh * .55, 0, WC.beam); K.box(.06, wallH * .6, .06, L / 2 + 2.7, wallH * .55 + rh * .25, 0, "#b9a27a");
    K.box(1.6, 1.4, 1.6, L / 2 + 2.7, wallH * .3, 0, PAL.wood[3]); K.cyl(.5, .3, L / 2 + 2.7, wallH + rh * .55 - .35, 0, PAL.iron, Math.PI / 2, 0, 0, 8);
    for (const u of [-L * .3, -L * .1, L * .1, L * .3]) { X.win("z+", u, wallH * .7, .5, 1.4, { slit: 1 }); X.win("z-", u, wallH * .7, .5, 1.4, { slit: 1 }); }
    X.door("z+", -L / 2 + 6, 2.4, 3.2);                                                              // between two buttresses
    for (let i = 0; i < 5; i++) K.box(1.8, 1.8, 1.8, L / 2 + 1.6 + (i % 2) * .2, .9 + Math.floor(i / 3) * 1.8, -D * .3 + (i % 3) * 2, pick(PAL.wood, r), r() * .4);
    for (let i = 0; i < 3; i++) K.geo(BARREL(), L / 2 + 1.8, 0, D * .25 + i * 1.6, 1.4, 1.9, 1.4, PAL.wood[1]);
    return "box";
  },
  church(K, { w: L, h: D, H, r, G, spots, lamp }) {
    const X = H_(K, G, spots, lamp, L, D), tw = Math.min(D * .5, 11), tx = L / 2 - tw / 2, nL = L - tw - 3.5, nx = -L / 2 + 3.5 + nL / 2, nD = D * .72, wallH = 7, rh = 6.5;
    const o = { l: nL, d: nD, xo: nx };
    K.box(nL, wallH, nD, nx, wallH / 2, 0, WC.white); K.box(nL + .2, .6, nD + .2, nx, .3, 0, PAL.stone[2]);
    X.gableRoof(nL + .8, nD, wallH - .1, rh, pick(WC.tile, r), .8, nx); X.gableFill(nL, nD - .4, wallH - .1, rh - .4, WC.white, nx);
    for (let i = 0; i < 4; i++) { const u = -nL / 2 + (i + .5) * nL / 4; X.win("z+", u, wallH * .55, 1.2, 3, { ...o, sill: PAL.stone[3], spot: i === 1 }); X.win("z-", u, wallH * .55, 1.2, 3, { ...o, sill: PAL.stone[3] }); }
    // the apse at the east end (-x): a half drum with a cone of tiles
    const ar = nD * .38, ax = -L / 2 + 3.5;
    K.cyl(ar * 2, wallH * .85, ax, wallH * .425, 0, WC.white, 0, 0, 0, 12); K.cone(ar * 2.3, rh * .8, ax, wallH * .85 + rh * .4 - .1, 0, pick(WC.tile, r), 12);
    // the tower at the west end (+x): whitewashed, then a timbered belfry, a steep spire
    const th = 18, bh = 6;
    K.box(tw, th, tw, tx, th / 2, 0, WC.white); K.box(tw + .3, .6, tw + .3, tx, .3, 0, PAL.stone[2]);
    K.box(tw + .5, bh, tw + .5, tx, th + bh / 2, 0, WC.plaster);
    for (const f of ["x+", "x-"]) X.timber(f, -tw / 2, tw / 2, th, th + bh, { l: tw + .5, d: tw + .5, xo: tx, step: 1.8, dense: 1 });
    for (const f of ["z+", "z-"]) X.timber(f, -tw / 2, tw / 2, th, th + bh, { l: tw + .5, d: tw + .5, xo: tx, step: 1.8, dense: 1 });
    K.geo(CONE(4), tx, th + bh + 2.2, 0, (tw + 1.6) * 1.414, 4.4, (tw + 1.6) * 1.414, WC.shingle, 0, Math.PI / 4, 0);   // the bell roof
    K.cyl(2.6, 1.4, tx, th + bh + 4.8, 0, "#6e5a48", 0, 0, 0, 8); { const sp = Math.max(8, H - (th + bh + 5.5)); K.cone(2.8, sp, tx, th + bh + 5.5 + sp / 2, 0, "#6e5a48", 8); K.box(.12, 2.4, .12, tx, th + bh + 5.5 + sp + 1.1, 0, PAL.iron); K.box(1, .5, .08, tx + .4, th + bh + 5.5 + sp + 1.8, 0, PAL.iron); }
    for (const f of ["x+", "z+", "z-"]) X.win(f, 0, th + bh * .55, 1, 1.3, { l: tw + .5, d: tw + .5, xo: tx });
    X.win("z+", 0, th * .6, .5, 1.8, { l: tw, d: tw, xo: tx, slit: 1 });
    X.door("x+", 0, 3, 4.2, { l: tw, d: tw, xo: tx, steps: false });
    K.box(4.6, .5, 2.4, L / 2 + 1.2, .25, 0, PAL.stone[3]);
    for (let i = 0; i < 4; i++) K.box(.8, 1.4 + r() * .4, .25, -L / 2 + 1 + i * 2.2, .75, D / 2 - 1, PAL.stone[4], r() * .3 - .15);   // gravestones
    return "box";
  },
  jarlhall(K, { w: L, h: D, H, r, G, spots, lamp }) {
    const X = H_(K, G, spots, lamp, L, D), base = 1.4, gal = 2.6, iD = D - gal * 2, wallH = 6.2, rh = Math.max(6, H * .62 - wallH), top = wallH + rh;
    K.box(L, base, D, 0, base / 2, 0, PAL.stone[2]);
    for (let i = 0; i < 24; i++) { const s = r() < .5 ? -1 : 1; K.box(1.4 + r(), .55, .3, -L / 2 + r() * L, .3 + r() * .8, s * (D / 2 + .05), pick(PAL.stone, r)); }
    K.box(L - 1, wallH - base, iD, 0, base + (wallH - base) / 2, 0, pick(WC.plank, r));              // stave walls
    for (let x = -L / 2 + .8; x < L / 2 - .5; x += .9) for (const s of [-1, 1]) K.box(.12, wallH - base, .1, x, base + (wallH - base) / 2, s * (iD / 2 + .02), "#4e3a24");
    // the gallery round the long sides: carved posts under a lower roof
    for (const s of [-1, 1]) { for (let x = -L / 2 + 1; x <= L / 2 - 1; x += 3.4) { K.box(.5, wallH * .7, .5, x, base + wallH * .35, s * (D / 2 - .5), WC.beam); K.box(1, .5, .8, x, base + wallH * .7 - .1, s * (D / 2 - .7), WC.beam); }
      const a = Math.atan2(1.6, gal + 1), len = Math.hypot(gal + 1.4, 1.6); roofBox(K, L + .4, .3, len, 0, base + wallH * .7 + .9, s * (iD / 2 + gal / 2 + .3), WC.shingle, 0, s * a, 0); }
    X.gableRoof(L + 1.2, iD + 1, wallH - .1, rh, WC.shingle, .9); X.gableFill(L - .6, iD, wallH - .1, rh - .4, pick(WC.plank, r));
    // the raised roof-lantern along the ridge, a second steep roof on it
    const lh = Math.max(1.6, H - top - 2), lL = L * .6; K.box(lL, lh + 1, 3.2, 0, top - .6 + (lh + 1) / 2, 0, pick(WC.plank, r)); X.gableRoof(lL + .6, 3.2, top + lh, Math.max(1.8, H - top - lh), WC.shingle, .5);
    for (let i = 0; i < 6; i++) G.box(.7, .7, .04, -lL / 2 + 1.5 + i * (lL - 3) / 5, top + lh * .5, 1.62, "#ffc56e");
    for (const s of [-1, 1]) crossedGable(K, s * (L / 2 + .9), top - .4, s, WC.beam, true);
    // the entrance on +x: a flight of steps, a tall door, a carved surround
    X.door("x+", 0, 3.4, 4.6, { l: L - 1, d: iD, y0: base, out: .5 });
    X.win("x+", 0, wallH + rh * .4, 1.6, 1.6, { l: L - .6, d: iD });
    for (const u of [-L * .3, -L * .1, L * .1, L * .3]) { X.win("z+", u, base + 2.6, 1.2, 1, { d: iD, spot: 1 }); X.win("z-", u, base + 2.6, 1.2, 1, { d: iD, spot: 1 }); }
    for (const s of [-1, 1]) { K.box(.7, 4, .7, L / 2 + 3.2, 2, s * 3.6, WC.beam); K.box(.9, .9, .9, L / 2 + 3.2, 4.4, s * 3.6, "#c9a24a"); }   // carved posts by the stair
    return "box";
  },
  guardtower(K, { w: L, h: D, H, r, G, spots, lamp }) {
    const X = H_(K, G, spots, lamp, L, D), s = Math.min(L, D), sh = H * .8;
    K.box(s, 2, s, 0, 1, 0, PAL.stone[2]); K.box(s * .9, sh - 2, s * .9, 0, 2 + (sh - 2) / 2, 0, PAL.stone[0]);   // battered base, the shaft
    for (let i = 0; i < 40; i++) { const f = ["z+", "z-", "x+", "x-"][i % 4]; X.onFace(K, f, (r() - .5) * s * .8, 2.4 + r() * (sh - 3), 1.2 + r(), .55, .2, .02, pick(PAL.stone, r), s * .9, s * .9); }
    for (const f of ["z+", "z-", "x+", "x-"]) for (let i = 0; i < 5; i++) X.onFace(K, f, -s * .4 + i * s * .2, sh - .4, .6, .8, .9, .3, PAL.stone[3], s * .9, s * .9);   // corbels
    K.box(s * 1.04, 2.2, s * 1.04, 0, sh + 1.1, 0, PAL.stone[1]);                                     // the parapet ring
    K.box(s * .86, .3, s * .86, 0, sh + .5, 0, "#6e665a");
    const n = 4; for (const f of ["z+", "z-", "x+", "x-"]) for (let i = 0; i < n; i++) X.onFace(K, f, -s * .5 + (i + .5) * s / n, sh + 2.2 + .7, s / n * .55, 1.4, .8, -.4, PAL.stone[1], s * 1.04, s * 1.04);   // merlons
    K.box(.2, H - sh + 3, .2, s * .25, sh + (H - sh + 3) / 2, -s * .25, WC.beam); K.box(2.4, 1.4, .06, s * .25 + 1.25, H + 1.6, -s * .25, "#8a1c1c");   // a flag
    X.door("z+", 0, 2.4, 3.4, { l: s * .9, d: s * .9, y0: 2, out: s * .05 });   // above the battered base, steps up to it
    for (const f of ["z+", "z-", "x+", "x-"]) for (const y of [sh * .45, sh * .75]) X.win(f, f === "z+" && y < sh * .5 ? s * .25 : 0, y, .45, 1.5, { l: s * .9, d: s * .9, slit: 1 });
    return "box";
  },
};
Object.assign(MODELS, HOUSES);


/* ---------- buildings, wave 2 (level 1) ---------- */
const taper = (rt, rb, n = 14) => unit("taper" + rt + "_" + rb + "_" + n, () => new THREE.CylinderGeometry(rt, rb, 1, n));
function merlons(K, X, s, y, l, d, xo = 0, zo = 0, col = PAL.stone[1], n) {   // a ring of merlons round a square top
  for (const f of ["z+", "z-", "x+", "x-"]) { const len = f[0] === "z" ? l : d, m = n || Math.max(2, Math.round(len / 3)); for (let i = 0; i < m; i++) X.onFace(K, f, -len / 2 + (i + .5) * len / m, y + .7, len / m * .55, 1.4, .8, -.4, col, l, d, xo, zo); }
}
const HOUSES2 = {
  hut(K, { w: L, h: D, H, r, G, spots, lamp }) {
    const X = H_(K, G, spots, lamp, L, D), wallH = H * .3, rh = H - wallH + .4;
    K.box(L - 1, wallH, D - 1, 0, wallH / 2, 0, pick(WC.plank, r));
    for (let y = .3; y < wallH; y += .55) for (const s of [-1, 1]) K.cyl(.55, L - .6, 0, y, s * (D / 2 - .5), pick(WC.plank, r), 0, 0, Math.PI / 2, 6);
    X.gableRoof(L + 1.2, D, wallH - .5, rh, pick(WC.thatch, r), 1.8);                               // the thatch comes down low
    K.box(L + 1.4, .8, 1.4, 0, H, 0, WC.thatch[1]);
    X.gableFill(L - 1, D - 1.2, wallH - .4, rh - 1.2, pick(WC.plank, r));
    K.box(1.2, 1.2, 1.2, L * .2, H + .6, 0, "#3e342a");                                               // smoke hole
    X.door("x+", 0, 2, Math.min(3, wallH + 1.2), { l: L - 1 });
    X.win("z+", -L * .2, wallH * .6, .9, .7, { d: D - 1, spot: 1 });
    for (let i = 0; i < 3; i++) K.box(.25, 1.6, .25, L / 2 + 1.6, .8, -D * .3 + i * .5, PAL.wood[2], 0, 0, .3);   // a rack of poles
    return "box";
  },
  townhouse(K, { w: L, h: D, H, r, G, spots, lamp }) {
    // the gable faces the street (+x): stone ground floor, two plastered storeys, a steep tiled roof with dormers
    const X = H_(K, G, spots, lamp, L, D), s0 = 5, s1 = 4.4, top = s0 + s1 * 2, rh = Math.max(4, H - top);
    K.box(L, s0, D, 0, s0 / 2, 0, PAL.stone[3]); K.box(L + .1, .6, D + .1, 0, .3, 0, PAL.stone[2]);
    K.box(L, s1 * 2, D, 0, s0 + s1, 0, r() < .5 ? WC.plaster : "#e3d3a8");
    for (const y of [s0, s0 + s1]) K.box(L + .2, .35, D + .2, 0, y, 0, WC.beam);
    for (const s of [-1, 1]) K.box(.5, top, .5, L / 2 - .1, top / 2, s * (D / 2 - .1), PAL.stone[2]);
    const plaster = r() < .5 ? WC.plaster : "#e3d3a8";
    X.gableRoof(L + 1, D, top - .1, rh, pick(WC.tile, r), .8); X.gableFill(L + 1.02, D - .4, top - .1, rh - .4, plaster);   // the plastered gables come out to the roof's ends
    { // half-timbering in the street gable, cut to the triangle under the roof so nothing pokes through the slopes
      const gl = L + 1.06, hw = (D - .4) / 2 - .25, gh = rh - .7, yt = top - .1, hAt = u => gh * (1 - Math.abs(u) / hw), wAt = y => hw * (1 - (y - yt) / gh);
      for (let u = -hw + .4; u <= hw - .2; u += 2.2) { const h = hAt(u) - .2; if (h > .4) X.onFace(K, "x+", u, yt + h / 2, .3, h, .2, .04, WC.beam, gl); }
      for (const y of [yt + .15, yt + gh * .45]) { const w = wAt(y + .15) * 2 - .3; if (w > .6) X.onFace(K, "x+", 0, y, w, .26, .2, .04, WC.beam, gl); }
    }
    X.door("x+", -D * .22, 2.4, 3.8); X.win("x+", D * .2, s0 * .55, 2.6, 2, { spot: 1 });
    for (const y of [s0 + s1 * .55, s0 + s1 * 1.55]) for (const u of [-D * .28, 0, D * .28]) X.win("x+", u, y, 1.4, 1.8);
    X.win("x+", 0, top + rh * .3, 1.2, 1.2, { l: L + 1.06 });
    for (const y of [s0 + s1 * .55, s0 + s1 * 1.55]) for (const u of [-L * .28, L * .1]) { X.win("z+", u, y, 1.4, 1.6); X.win("z-", u, y, 1.4, 1.6); }
    for (const u of [-L * .2, L * .15]) { const dz = D * .2; K.box(2.2, 2, 2.2, u, top + rh * .25, dz + .5, WC.plaster); X.gableRoof(2.6, 2.4, top + rh * .25 + 1, 1.2, pick(WC.tile, r), .3, u, dz + .5); G.box(1.1, 1, .04, u, top + rh * .25, dz + 1.63, "#ffc56e"); K.box(1.2, 1.1, .1, u, top + rh * .25, dz + 1.6, "#2e2a28"); }
    chimney(K, -L * .3, -D * .25, top, H + 1.8, 1.6); chimney(K, L * .25, D * .25, top, H + 1.2, 1.4);
    K.box(.12, .12, 2, L / 2 + .6, s0 - .4, D * .3, PAL.iron); K.box(.08, 1, 1.2, L / 2 + 1.4, s0 - 1.1, D * .3, "#2f5a7a");   // a guild sign
    return "box";
  },
  cabin(K, { w: L, h: D, H, r, G, spots, lamp }) {
    const X = H_(K, G, spots, lamp, L, D), wallH = H * .5, rh = H - wallH;
    K.box(L - .6, wallH, D - .6, 0, wallH / 2, 0, pick(WC.plank, r));
    for (let y = .3; y < wallH; y += .6) { for (const s of [-1, 1]) { K.cyl(.6, L + .6, 0, y, s * (D / 2 - .3), pick(WC.plank, r), 0, 0, Math.PI / 2, 6); K.cyl(.6, D + .6, s * (L / 2 - .3), y + .3, 0, pick(WC.plank, r), Math.PI / 2, 0, 0, 6); } }
    X.gableRoof(L + 1.4, D, wallH - .1, rh, WC.shingle, 1); X.gableFill(L - .6, D - .6, wallH - .1, rh - .5, pick(WC.plank, r));
    K.box(2.4, H + 1.2, 2.2, -L / 2 - .6, (H + 1.2) / 2, 0, PAL.stone[1]); K.box(2.8, .3, 2.6, -L / 2 - .6, H + 1.35, 0, PAL.stone[2]);   // stone chimney on the end
    X.door("z+", L * .15, 2, wallH - .5);
    roofBox(K, 4, .25, 2.2, L * .15, wallH + .2, D / 2 + 1, WC.shingle, 0, .3, 0); for (const s of [-1, 1]) K.box(.3, wallH, .3, L * .15 + s * 1.8, wallH / 2, D / 2 + 1.9, WC.beam);
    X.win("z+", -L * .25, wallH * .55, 1.1, .9, { spot: 1 }); X.win("x+", 0, wallH * .55, 1.1, .9);
    for (let i = 0; i < 8; i++) K.cyl(.5, 1.6, L / 2 + 1, .3 + Math.floor(i / 4) * .45, -D * .3 + (i % 4) * .5, PAL.wood[3], 0, 0, Math.PI / 2, 6);   // woodpile
    K.cyl(1, 1, -L * .2, .5, D / 2 + 1.5, PAL.bark, 0, 0, 0, 8); K.box(.12, 1, .12, -L * .2 + .2, 1.4, D / 2 + 1.5, PAL.iron, 0, 0, .5);   // chopping block, axe
    return "box";
  },
  watermill(K, { w: L, h: D, H, r, G, spots, lamp }) {
    const X = H_(K, G, spots, lamp, L, D), wz = D / 2 - 1.6, bD = D - 3.6, bz = -D / 2 + bD / 2, s0 = 4.6, top = H * .58, rh = H - top;
    K.box(L, s0, bD, 0, s0 / 2, bz, PAL.stone[0]); K.box(L, top - s0, bD, 0, (s0 + top) / 2, bz, WC.plaster);
    X.timber("z+", -L / 2 + .2, L / 2 - .2, s0, top, { d: bD, zo: bz }); X.timber("z-", -L / 2 + .2, L / 2 - .2, s0, top, { d: bD, zo: bz });
    X.gableRoof(L + 1, bD, top - .1, rh, WC.shingle, .8, 0, bz); X.gableFill(L, bD - .4, top - .1, rh - .4, WC.plaster, 0, bz);
    // the wheel on the -z side, turning in a stone channel; a wooden flume feeds it from above
    const wr = Math.min(s0 + 1.5, H * .42), wx = -L * .1;
    K.box(L + 4, .6, 3.4, 0, .1, wz, "#4f7480"); for (const s of [-1, 1]) K.box(L + 4, 1.2, .6, 0, .6, wz + s * 1.9, PAL.stone[2]);
    for (const dz of [-.9, .9]) K.geo(unit("ring", () => new THREE.TorusGeometry(.5, .04, 4, 16)), wx, wr, wz + dz, wr * 2, wr * 2, 12, PAL.wood[2]);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; K.box(1.1, .18, 2, wx + Math.cos(a) * wr * .92, wr + Math.sin(a) * wr * .92, wz, PAL.wood[1], 0, 0, a + Math.PI / 2); for (const dz of [-.9, .9]) K.box(.14, wr, .14, wx + Math.cos(a) * wr * .5, wr + Math.sin(a) * wr * .5, wz + dz, PAL.wood[3], 0, 0, a + Math.PI / 2); }
    K.cyl(.9, 3.4, wx, wr, wz - .3, PAL.iron, Math.PI / 2, 0, 0, 8);
    K.box(L * .5, .7, 1.4, wx + L * .3, wr * 2 + .6, wz, PAL.wood[2]); for (const x of [wx + L * .35, wx + L * .5]) K.box(.3, wr * 2 + .4, .3, x, wr + .2, wz, WC.beam);
    X.door("x+", bz, 2.6, 3.4); X.win("z+", L * .3, s0 * .55, 1.4, 1.2, { d: bD, zo: bz }); X.win("z-", 0, s0 * .55, 1.4, 1.2, { d: bD, zo: bz, spot: 1 });
    for (const u of [-L * .3, L * .3]) X.win("z+", u, s0 + (top - s0) * .55, 1.3, 1.2, { d: bD, zo: bz });
    X.win("x+", bz, s0 + (top - s0) * .55, 1.2, 1.2);
    for (let i = 0; i < 4; i++) K.blob(i, .9, .8, .7, L / 2 + 1 + (i % 2) * .9, .4, bz + 2 + Math.floor(i / 2) * .8, "#d8c8a0");   // flour sacks
    return "box";
  },
  markethall(K, { w: L, h: D, H, r, G, spots, lamp }) {
    const X = H_(K, G, spots, lamp, L, D), s0 = 4.6, s1 = 4.2, top = s0 + s1, rh = Math.max(3.5, H - top);
    for (let x = -L / 2 + .5; x <= L / 2 - .4; x += (L - 1) / 4) for (const z of [-D / 2 + .5, 0, D / 2 - .5]) { K.box(.8, s0, .8, x, s0 / 2, z, PAL.stone[3]); K.box(1.2, .4, 1.2, x, s0 - .2, z, PAL.stone[2]); }   // open arcade
    K.box(L + .4, .5, D + .4, 0, s0 + .1, 0, WC.beam); K.box(L, .3, D, 0, .15, 0, PAL.stone[4]);
    K.box(L, s1, D, 0, s0 + .3 + s1 / 2, 0, WC.plaster);
    for (const f of ["z+", "z-"]) X.timber(f, -L / 2 + .2, L / 2 - .2, s0 + .3, top + .3); for (const f of ["x+", "x-"]) X.timber(f, -D / 2 + .2, D / 2 - .2, s0 + .3, top + .3, { step: 3 });
    X.gableRoof(L + 1.2, D, top + .2, rh, pick(WC.tile, r), 1); X.gableFill(L, D - .4, top + .2, rh - .4, WC.plaster);
    for (const u of [-L * .3, -L * .1, L * .1, L * .3]) { X.win("z+", u, s0 + .3 + s1 * .55, 1.4, 1.5); X.win("z-", u, s0 + .3 + s1 * .55, 1.4, 1.5); }
    K.box(.3, 2.4, .3, 0, top + rh + .9, 0, PAL.iron); K.cone(1.4, 1.8, 0, top + rh + 1.4, 0, WC.slate, 6);   // a little bell turret
    for (let i = 0; i < 4; i++) { const x = -L * .32 + i * L * .21, z = (i % 2 ? -1 : 1) * D * .18; K.box(3, .2, 1.6, x, 1.4, z, PAL.wood[1]); for (const s of [-1, 1]) K.box(.2, 1.3, 1.4, x + s * 1.3, .65, z, PAL.wood[2]);
      K.box(.9, .6, .8, x - .6, 1.8, z, PAL.wood[3]); K.cyl(.8, .4, x + .7, 1.7, z, ["#c46a3a", "#b9864a", "#7f9a5e", "#d8c8a0"][i], 0, 0, 0, 8); }   // stalls and their goods
    { const fl = s0 + .3, n = 6, z0 = -D / 2 + 1.2, x = L / 2 + 1.3;                                  // outside stair up to the hall: solid steps, a landing, a door
      for (let i = 0; i < n; i++) K.box(2.2, fl * (i + 1) / (n + 1), .9, x, fl * (i + 1) / (n + 1) / 2, z0 + i * .9, PAL.stone[3]);
      K.box(2.2, fl, 2.6, x, fl / 2, z0 + n * .9 + .85, PAL.stone[3]); X.door("x+", z0 + n * .9 + .85, 2, 3.2, { y0: fl, l: L + .4, steps: false }); }
    lamp.push(0, 3, D / 2 + 1); spots.push([0, D / 2 + 1.2, L * .6, 3]); G.box(L * .3, .3, .3, 0, s0 - .5, 0, "#ffc56e");
    return "box";
  },
  granary(K, { w: L, h: D, H, r, G, spots, lamp }) {
    const X = H_(K, G, spots, lamp, L, D), lift = 2.2, wallH = lift + H * .4, rh = H - wallH;
    for (const x of [-L / 2 + 1, 0, L / 2 - 1]) for (const z of [-D / 2 + 1, D / 2 - 1]) { K.cyl(.7, lift - .4, x, (lift - .4) / 2, z, PAL.stone[2], 0, 0, 0, 7); K.cyl(1.5, .4, x, lift - .2, z, PAL.stone[1], 0, 0, 0, 9); }   // staddle stones
    K.box(L, .4, D, 0, lift + .2, 0, WC.beam);
    K.box(L - .4, wallH - lift, D - .4, 0, (lift + wallH) / 2 + .2, 0, pick(WC.plank, r));
    for (let x = -L / 2 + .6; x < L / 2; x += .8) for (const s of [-1, 1]) K.box(.1, wallH - lift, .08, x, (lift + wallH) / 2 + .2, s * (D / 2 - .18), "#4e3a24");
    X.gableRoof(L + 1, D, wallH + .1, rh, pick(WC.thatch, r), 1.1); X.gableFill(L - .4, D - .4, wallH + .1, rh - .5, pick(WC.plank, r));
    X.door("x+", 0, 1.8, 2.6, { y0: lift + .4, l: L - .4, out: .2, stepCol: PAL.wood[2], tread: .7 });
    return "box";
  },
  boathouse(K, { w: L, h: D, H, r, G, spots, lamp }) {
    // a naust: two dry-stone side walls, a low turf roof, open toward the water at +x, a boat drawn up inside
    const X = H_(K, G, spots, lamp, L, D), wallH = H * .38, rh = H - wallH;
    for (const s of [-1, 1]) { K.box(L, wallH, 1.6, 0, wallH / 2, s * (D / 2 - .8), PAL.stone[2]); for (let i = 0; i < 8; i++) K.rock(i, 1.4 + r(), .8 + r() * .5, 1, -L / 2 + r() * L, r() * wallH * .6, s * (D / 2 - .1), pick(PAL.stone, r), r() * 6); }
    K.box(1.6, wallH, D - 3.2, -L / 2 + .8, wallH / 2, 0, PAL.stone[2]);
    X.gableRoof(L, D, wallH - .1, rh, pick(WC.turf, r), .8); X.gableFill(.4, D - 1, wallH - .1, rh - .6, pick(WC.plank, r), -L / 2 + .2);
    X.gableFill(.3, D - 1.6, wallH + rh * .45, rh * .5, pick(WC.plank, r), L / 2 - .2);            // boards over the opening
    for (const s of [-1, 1]) K.box(.5, wallH + rh * .4, .5, L / 2 - .3, (wallH + rh * .4) / 2, s * (D / 2 - 1.8), WC.beam);
    K.box(.5, .5, D - 3, L / 2 - .3, wallH + rh * .42, 0, WC.beam);
    K.geo(HULL(), L * .05, .6, 0, L * .7, 2.4, D * .38, PAL.wood[1]);
    for (let i = 0; i < 8; i++) K.box(1.4, .15, D * .5, L * .1 + (i - 3.5) * 2.4, .08, 0, PAL.wood[2]);   // slipway timbers
    for (let i = 0; i < 4; i++) K.box(1.2, .18, D * .45, L / 2 + .8 + i * 1.6, .1, 0, PAL.wood[2]);
    K.box(.2, 4, .2, -L * .2, 2.2, -D / 2 + 1.8, PAL.wood[3], 0, 0, .1); K.box(.2, 4, .2, -L * .15, 2.2, -D / 2 + 1.8, PAL.wood[3], 0, 0, -.1);   // oars stood up
    X.win("x-", 0, wallH + rh * .3, .9, .7, { l: L - .4 });
    lamp.push(L / 2 + 1, 2.5, 0); spots.push([L / 2 + 1.5, 0, 3, D * .5]); G.box(.4, .5, .4, L / 2 - .3, wallH + rh * .3, D / 2 - 1.8, "#ffc56e");
    return "box";
  },
  quay(K, { w: L, h: D, H, r, G, spots, lamp }) {
    const X = H_(K, G, spots, lamp, L, D), deck = H;
    for (let x = -L / 2 + .5; x <= L / 2 - .4; x += 3) for (const z of [-D / 2 + .4, 0, D / 2 - .4]) K.cyl(.8, deck + 2, x, deck / 2 - 1, z, PAL.wood[2], 0, 0, 0, 7);   // pilings into the water
    for (const z of [-D / 2 + .4, D / 2 - .4]) K.box(L, .6, .5, 0, deck - .5, z, WC.beam);
    for (let x = -L / 2 + .45; x < L / 2; x += .9) K.box(.85, .25, D, x, deck, 0, pick(PAL.wood, r));
    for (let x = -L / 2 + 3; x < L / 2 - 1; x += 8) { K.cyl(.7, 1, x, deck + .6, D / 2 - .6, PAL.wood[3], 0, 0, 0, 8); K.cyl(.9, .2, x, deck + 1.1, D / 2 - .6, PAL.wood[3], 0, 0, 0, 8); }   // bollards on the water side
    for (let i = 0; i < 4; i++) K.box(1.6, 1.6, 1.6, -L * .3 + (i % 2) * 1.7, deck + .9 + Math.floor(i / 2) * 1.6, -D * .2, pick(PAL.wood, r), r() * .3);
    for (let i = 0; i < 3; i++) K.geo(BARREL(), L * .2 + i * 1.4, deck + .1, -D * .25, 1.2, 1.7, 1.2, PAL.wood[1]);
    K.cyl(1.4, .25, L * .05, deck + .25, D * .2, "#b9a27a", 0, 0, 0, 10);
    for (let i = 0; i < 4; i++) K.box(1.2, .15, .4, L / 2 - 2, deck - .6 - i * .7, D / 2 + .1, PAL.wood[2]);   // a ladder down to the water
    K.box(.25, 4.4, .25, L * .38, deck + 2.2, -D / 2 + .7, WC.beam); K.box(.1, .1, 1, L * .38, deck + 4.3, -D / 2 + 1.1, PAL.iron); K.box(.45, .6, .45, L * .38, deck + 3.9, -D / 2 + 1.5, "#e8c070");
    G.box(.4, .5, .4, L * .38, deck + 3.9, -D / 2 + 1.5, "#ffd08a"); lamp.push(L * .38, deck + 3.6, -D / 2 + 1.6); spots.push([L * .38, -D / 2 + 2.5, 4, 4]);
    return "box";
  },
  lighthouse(K, { w: L, h: D, H, r, G, spots, lamp }) {
    const X = H_(K, G, spots, lamp, L, D), s = Math.min(L, D), R0 = s * .32, R1 = s * .22, th = H * .78;
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + r() * .3; K.rock(i, 2.2 + r() * 1.5, 1.4 + r(), 2 + r(), Math.cos(a) * s * .38, 0, Math.sin(a) * s * .38, pick(PAL.stone, r), r() * 6); }   // the rocky foot
    K.geo(taper(R1, R0, 14), 0, th / 2, 0, 1, th, 1, "#e9e3d6");
    for (const y of [th * .3, th * .62]) K.geo(taper(R1 + (R0 - R1) * (1 - (y + 1.2) / th), R1 + (R0 - R1) * (1 - y / th), 14), 0, y + .6, 0, 1.03, 1.2, 1.03, "#8a2a24");   // red bands
    K.cyl(R1 * 2 + 2, .5, 0, th + .25, 0, PAL.stone[2], 0, 0, 0, 14);                                // gallery floor
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; K.box(.1, 1, .1, Math.cos(a) * (R1 + .9), th + 1, Math.sin(a) * (R1 + .9), PAL.iron); }
    K.geo(unit("ring", () => new THREE.TorusGeometry(.5, .04, 4, 16)), 0, th + 1.5, 0, R1 * 2 + 1.8, 2, R1 * 2 + 1.8, PAL.iron, Math.PI / 2, 0, 0);
    K.cyl(R1 * 1.5, 3, 0, th + 2, 0, "#2e2a28", 0, 0, 0, 10); G.cyl(R1 * 1.5 + .1, 2.4, 0, th + 2, 0, "#ffe09a", 0, 0, 0, 10);   // the lantern room
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; K.box(.14, 3, .14, Math.cos(a) * R1 * .76, th + 2, Math.sin(a) * R1 * .76, PAL.iron); }
    K.cone(R1 * 1.9, H - th - 3.4 > 1.5 ? H - th - 3.4 : 2, 0, th + 3.5 + (H - th - 3.4 > 1.5 ? H - th - 3.4 : 2) / 2, 0, "#3b3936", 10);
    lamp.push(0, th + 2, 0);
    X.door("z+", 0, 2, 3.2, { d: R0 * 2 - .2 });
    for (const y of [th * .45, th * .78]) X.win("z+", 0, y, .45, 1.3, { d: (R1 + (R0 - R1) * (1 - y / th)) * 2 - .1, slit: 1 });
    return "cyl";
  },
  stavechurch(K, { w: L, h: D, H, r, G, spots, lamp }) {
    const X = H_(K, G, spots, lamp, L, D), tar = "#3e3128", tar2 = "#4a3a2e", nL = L * .8, nD = D * .62, wallH = 6, rh = 7;
    K.box(L - 1, 1, D - 1, 0, .5, 0, PAL.stone[2]);
    // the gallery round it, with its own skirt of roof
    for (let x = -L / 2 + 1; x <= L / 2 - 1; x += 2.4) for (const s of [-1, 1]) K.box(.4, 3, .4, x, 2.5, s * (D / 2 - 1), tar2);
    for (const s of [-1, 1]) { const a = Math.atan2(1.4, (D - nD) / 2), len = Math.hypot((D - nD) / 2 + .8, 1.4); roofBox(K, L, .25, len, 0, 4.6, s * (nD / 2 + (D - nD) / 4), WC.shingle, 0, s * a, 0); }
    K.box(nL, wallH, nD, 0, wallH / 2 + .8, 0, tar);
    for (let x = -nL / 2 + .5; x < nL / 2; x += .7) for (const s of [-1, 1]) K.box(.1, wallH, .06, x, wallH / 2 + .8, s * (nD / 2 + .02), "#2a211a");
    X.gableRoof(nL + 1, nD, wallH + .7, rh, WC.shingle, .8); X.gableFill(nL, nD - .4, wallH + .7, rh - .4, tar);
    for (const s of [-1, 1]) crossedGable(K, s * (nL / 2 + .6), wallH + rh + .3, s, tar2, true);
    // the stepped tower over the crossing: two more roof tiers and a spire
    const t1 = wallH + rh - 1.2, tw = nD * .42;
    K.box(tw, 3, tw, 0, t1 + 1.5, 0, tar); K.geo(CONE(4), 0, t1 + 3.8, 0, tw * 1.75, 2.6, tw * 1.75, WC.shingle, 0, Math.PI / 4, 0);
    K.box(tw * .6, 2.4, tw * .6, 0, t1 + 5.6, 0, tar); K.geo(CONE(4), 0, t1 + 7.4, 0, tw * 1.1, 2, tw * 1.1, WC.shingle, 0, Math.PI / 4, 0);
    const sp = Math.max(4, H - (t1 + 8.4)); K.cone(tw * .5, sp, 0, t1 + 8.2 + sp / 2, 0, WC.shingle, 6);
    X.door("x+", 0, 2.4, 3.6, { l: nL, d: nD, y0: 1, out: (L - 1) / 2 - nL / 2 });
    for (const u of [-nL * .3, 0, nL * .3]) { X.win("z+", u, wallH * .7 + .8, .6, .6, { d: nD }); X.win("z-", u, wallH * .7 + .8, .6, .6, { d: nD }); }
    spots.push([L / 2 + 1.5, 0, 3, 4]);
    return "box";
  },
  shrine(K, { w: L, h: D, H, r, G, spots, lamp }) {
    const n = 9;
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, rad = .43; K.rock(i, 1.6 + r() * .6, H * (.7 + r() * .4), 1.2 + r() * .4, Math.cos(a) * L * rad, 0, Math.sin(a) * D * rad, pick(PAL.stone, r), -a); }
    K.rock(2, 4, 1.6, 2.6, 0, 0, 0, PAL.stone[3], .4);                                                  // the altar stone
    for (let i = 0; i < 3; i++) { const x = -1 + i, z = (i - 1) * .4; K.cyl(.22, .6, x, 1.85, z, "#efe6d2", 0, 0, 0, 6); G.cone(.2, .4, x, 2.35, z, "#ffd08a", 5); }   // candles
    K.blob(0, 1, .3, .7, .8, 1.6, -.6, "#a8452f"); K.box(.15, 2.6, .15, -L * .25, 1.3, D * .1, PAL.wood[2]); K.box(1.2, .9, .08, -L * .25, 2.3, D * .1, "#c9b48a");   // offerings, a carved post
    for (let i = 0; i < 6; i++) tuft(K, r, (r() - .5) * L * .8, (r() - .5) * D * .8);
    lamp.push(0, 2.6, 0); spots.push([0, 0, 5, 5]);
    return "box";
  },
  gatehouse(K, { w: L, h: D, H, r, G, spots, lamp }) {
    // two square towers either side of an arched passage through x; the passage runs along z
    const X = H_(K, G, spots, lamp, L, D), tw = Math.min(L * .34, D), pass = L - tw * 2, th = H * .9, mh = H * .62;
    for (const s of [-1, 1]) { const tx = s * (L / 2 - tw / 2);
      K.box(tw + .6, 1.6, D + .6, tx, .8, 0, PAL.stone[2]); K.box(tw, th, D, tx, th / 2, 0, PAL.stone[0]);
      for (let i = 0; i < 18; i++) { const f = ["z+", "z-", s > 0 ? "x+" : "x-"][i % 3]; X.onFace(K, f, (r() - .5) * (f[0] === "z" ? tw : D) * .8, 2 + r() * (th - 3), 1.2 + r(), .55, .2, .02, pick(PAL.stone, r), tw, D, tx); }
      merlons(K, X, 0, th, tw + .3, D + .3, tx);
      for (const y of [th * .45, th * .75]) X.win("z+", 0, y, .45, 1.4, { l: tw, d: D, xo: tx, slit: 1 }); }
    K.box(pass + .2, th - mh, D * .8, 0, mh + (th - mh) / 2 - .5, 0, PAL.stone[1]);                      // the arch block over the passage
    K.geo(unit("arch", () => { const g = new THREE.CylinderGeometry(.5, .5, 1, 12, 1, false, 0, Math.PI); return g; }), 0, mh - .8, 0, pass, D * .8, pass * .5, PAL.stone[3], Math.PI / 2, 0, Math.PI / 2);
    merlons(K, X, 0, th - .5, pass, D * .8, 0, 0, PAL.stone[1], 3);
    for (let i = 0; i < 6; i++) K.box(.14, mh - 2.2, .14, -pass / 2 + (i + .5) * pass / 6, mh - 1.1 - (mh - 2.2) / 2 + 1.6, D * .3, PAL.iron);   // the raised portcullis
    for (let j = 0; j < 4; j++) K.box(pass, .14, .14, 0, mh - 1.6 - j * 1, D * .3, PAL.iron);
    for (const s of [-1, 1]) K.box(pass / 2 - .1, mh - 1.6, .3, s * (pass / 2 - .1) * .5 + s * .1, (mh - 1.6) / 2, D / 2 - .6, PAL.wood[1], s * .9);   // gates swung open
    K.box(pass, .1, D, 0, .05, 0, PAL.stone[4]);
    lamp.push(0, mh - 2, D / 2 + 1); for (const s of [-1, 1]) { K.box(.12, .12, .9, s * (pass / 2 + .3), mh * .55, D / 2 + .4, PAL.iron); G.box(.4, .6, .4, s * (pass / 2 + .3), mh * .55 - .3, D / 2 + .85, "#ffb050"); K.box(.5, .12, .5, s * (pass / 2 + .3), mh * .55 + .05, D / 2 + .85, PAL.iron); }
    spots.push([0, D / 2 + 1.5, pass + 2, 3.5]);
    return "box";
  },
  castlekeep(K, { w: L, h: D, H, r, G, spots, lamp }) {
    // a square keep inside a low curtain wall, round towers at the corners, a gate in the front wall
    const X = H_(K, G, spots, lamp, L, D), cw = 1.8, ch = H * .36, kw = Math.min(L, D) * .48, kh = H * .88, tr = 2.6;
    for (const s of [-1, 1]) { K.box(L - tr * 2, ch, cw, 0, ch / 2, s * (D / 2 - cw / 2), PAL.stone[0]); K.box(cw, ch, D - tr * 2, s * (L / 2 - cw / 2), ch / 2, 0, PAL.stone[0]); }
    merlons(K, X, 0, ch, L - .2, D - .2, 0, 0, PAL.stone[1]);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * (L / 2 - tr), z = sz * (D / 2 - tr); K.cyl(tr * 2, ch + 3, x, (ch + 3) / 2, z, PAL.stone[1], 0, 0, 0, 12); K.cone(tr * 2.5, 3.4, x, ch + 3 + 1.7, z, WC.slate, 12); }
    const kx = -L * .08, kz = -D * .1;
    K.box(kw + .8, 1.4, kw + .8, kx, .7, kz, PAL.stone[2]); K.box(kw, kh, kw, kx, kh / 2, kz, PAL.stone[3]);
    for (let i = 0; i < 24; i++) { const f = ["z+", "z-", "x+", "x-"][i % 4]; X.onFace(K, f, (r() - .5) * kw * .8, 2 + r() * (kh - 3), 1.2 + r(), .55, .2, .02, pick(PAL.stone, r), kw, kw, kx, kz); }
    merlons(K, X, 0, kh, kw + .3, kw + .3, kx, kz);
    K.cyl(3.2, kh * .3, kx + kw / 2 - 1, kh + kh * .15, kz - kw / 2 + 1, PAL.stone[3], 0, 0, 0, 10); K.cone(4, 3.6, kx + kw / 2 - 1, kh * 1.3 + 1.8, kz - kw / 2 + 1, WC.slate, 10);
    K.box(.2, 5, .2, kx - kw * .3, kh + 2.5, kz + kw * .3, WC.beam); K.box(2.6, 1.5, .06, kx - kw * .3 + 1.35, kh + 4.3, kz + kw * .3, "#8a1c1c");
    for (const y of [kh * .35, kh * .6, kh * .82]) for (const f of ["z+", "x+", "z-", "x-"]) X.win(f, 0, y, f === "z+" && y > kh * .5 ? 1.2 : .5, f === "z+" && y > kh * .5 ? 1.6 : 1.4, { l: kw, d: kw, xo: kx, zo: kz, slit: !(f === "z+" && y > kh * .5) });
    X.door("z+", 0, 2.4, 3.6, { l: kw, d: kw, xo: kx, zo: kz, y0: 1.4, out: .4 });
    K.box(5, ch + 1.6, cw + 1.2, L * .15, (ch + 1.6) / 2, D / 2 - cw / 2, PAL.stone[1]); K.box(3, 4, cw + 1.4, L * .15, 2, D / 2 - cw / 2, "#2a2420");   // the wall gate
    G.box(2.6, .12, .04, L * .15, .1, D / 2 + .5, "#ffd08a"); lamp.push(L * .15, 3, D / 2 + 1.5); spots.push([L * .15, D / 2 + 2, 4, 3.5]);
    return "box";
  },
  palisadewalk(K, { w: L, h: D, H, r, G, spots, lamp }) {
    // sharpened logs along the outer edge (-z), a walkway on posts behind them, a ladder up
    const n = Math.round(L / .85), wh = H * .62, oz = -D / 2 + .5;
    for (let i = 0; i < n; i++) { const x = -L / 2 + (i + .5) * L / n, ht = H * (.92 + r() * .12); K.cyl(.85, ht, x, ht / 2, oz, pick(WC.plank, r), 0, 0, (r() - .5) * .04, 7); K.cone(.85, 1.1, x, ht + .55, oz, PAL.wood[3], 7); }
    for (const y of [H * .3, H * .75]) K.box(L, .3, .3, 0, y, oz + .6, WC.beam);
    K.box(L, .3, D * .55, 0, wh, oz + .6 + D * .28, PAL.wood[1]);
    for (let x = -L / 2 + .6; x <= L / 2 - .5; x += 3) { K.box(.4, wh, .4, x, wh / 2, oz + .6 + D * .52, WC.beam); K.box(.25, wh * .9, .25, x, wh * .45, oz + .9, WC.beam, 0, 0, 0); }
    K.box(L, .2, .2, 0, wh + 1.2, oz + .6 + D * .54, PAL.wood[2]); for (let x = -L / 2 + .6; x <= L / 2 - .5; x += 1.5) K.box(.18, 1.2, .18, x, wh + .6, oz + .6 + D * .54, PAL.wood[2]);
    { const len = Math.hypot(wh, 2.4), a = Math.atan2(wh, 2.4); for (const s of [-1, 1]) K.box(.25, .25, len, L * .25 + s * .5, wh / 2, D / 2 - 1.2, PAL.wood[3], 0, -a, 0); for (let i = 1; i < 6; i++) K.box(1.2, .15, .18, L * .25, wh * i / 6, D / 2 - 2.4 + 2.4 * (1 - i / 6) + .0, PAL.wood[2]); }
    K.box(.2, 2.4, .2, -L * .3, wh + 1.2, oz + .6 + D * .3, WC.beam); G.box(.4, .5, .4, -L * .3, wh + 2.4, oz + .6 + D * .3, "#ffb050"); lamp.push(-L * .3, wh + 2.4, oz + 1 + D * .3); spots.push([-L * .3, oz + .6 + D * .3, 4, D * .5]);
    return "box";
  },
};
Object.assign(HOUSES, HOUSES2);
Object.assign(MODELS, HOUSES2);


/* ---------- the gothic cathedral (level 1): built along x, the west front with its two spires at +x, the apse at -x ---------- */
const GLASS = ["#2a4c9c", "#9e2530", "#d8a22c", "#2e7646", "#62368a", "#3a7cc2", "#b8462a", "#2a4c9c", "#9e2530"];
const LEAD = "#1c1a20", ASH = "#b3ab9a", ASH2 = "#a29a89", ASH3 = "#c2bba9";   // pale limestone
// a pointed arch outline (two arcs of radius w), w wide and h tall, its foot centred on (cx, y0)
function lancetPts(w, h, cx = 0, y0 = 0) {
  const hs = Math.max(0, h - w * .866), p = [new THREE.Vector2(cx - w / 2, y0), new THREE.Vector2(cx - w / 2, y0 + hs)];
  for (let i = 1; i <= 6; i++) { const a = Math.PI - i / 6 * Math.PI / 3; p.push(new THREE.Vector2(cx + w / 2 + w * Math.cos(a), y0 + hs + w * Math.sin(a))); }
  for (let i = 1; i <= 6; i++) { const a = Math.PI / 3 - i / 6 * Math.PI / 3; p.push(new THREE.Vector2(cx - w / 2 + w * Math.cos(a), y0 + hs + w * Math.sin(a))); }
  p.push(new THREE.Vector2(cx + w / 2, y0));
  return p;
}
const inLancet = (x, y, w, h) => { const hs = Math.max(0, h - w * .866); if (Math.abs(x) > w / 2 || y < 0) return false; if (y <= hs) return true; return (x - w / 2) ** 2 + (y - hs) ** 2 <= w * w && (x + w / 2) ** 2 + (y - hs) ** 2 <= w * w; };
// a solid lancet 1 wide, ratio tall, 1 deep (scaled by the caller); its foot at the origin
const LANCET = ratio => unit("lancet" + ratio, () => { const e = new THREE.ExtrudeGeometry(new THREE.Shape(lancetPts(1, ratio)), { depth: 1, bevelEnabled: false }); e.translate(0, 0, -.5); return e; });
// a wall panel w × h pierced by lancet openings [cx, y0, ow, oh]: real holes you see through
const PIERCED = (w, h, holes) => unit("pierced" + w.toFixed(2) + "x" + h.toFixed(2) + JSON.stringify(holes), () => {
  const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(w / 2, h), new THREE.Vector2(-w / 2, h)]);
  for (const [cx, y0, ow, oh] of holes) s.holes.push(new THREE.Path(lancetPts(ow, oh, cx, y0).reverse()));
  const e = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); e.translate(0, 0, -.5); return e;
});
function gothic(K, G) {
  // a frame on a wall: its foot at (x, z), facing outward along (sin ry, cos ry); at(f, du, out) moves along and out of it
  const face = (fc, u, l, d, xo = 0, zo = 0) => fc === "z+" ? { x: xo + u, z: zo + d / 2, ry: 0 } : fc === "z-" ? { x: xo - u, z: zo - d / 2, ry: Math.PI } : fc === "x+" ? { x: xo + l / 2, z: zo - u, ry: Math.PI / 2 } : { x: xo - l / 2, z: zo + u, ry: -Math.PI / 2 };
  const at = (f, du, out) => ({ x: f.x + du * Math.cos(f.ry) + out * Math.sin(f.ry), z: f.z - du * Math.sin(f.ry) + out * Math.cos(f.ry) });
  const lancet = (kit, f, du, y0, w, h, dep, out, col) => { const ratio = Math.max(1, Math.round(h / w * 10) / 10), p = at(f, du, out); kit.geo(LANCET(ratio), p.x, y0, p.z, w, w, dep, col, 0, f.ry, 0); return w * ratio; };
  // a stained-glass lancet: a moulded stone surround, lead, a mosaic of coloured panes (they glow at night), a mullion
  const glass = (f, du, y0, w, h, o = {}) => {
    h = lancet(K, f, du, y0 - .3, w + .7, h + .55, .5, .1, o.trim || ASH3) - .55;
    lancet(K, f, du, y0, w, h, .3, .22, LEAD);
    const nc = o.cols || Math.max(2, Math.round(w / 1.1)), cs = w / nc, hs = Math.max(0, h - w * .866);
    const k = o.seed || 0;
    for (let j = 0; (j + .5) * cs < h; j++) for (let i = 0; i < nc; i++) {
      const x = -w / 2 + (i + .5) * cs, y = (j + .5) * cs; if (!inLancet(x, y, w - cs * .5, h - cs * .3)) continue;
      const col = GLASS[(i * 3 + j * 5 + k) % GLASS.length], p = at(f, du + x, .39), q = at(f, du + x, .41);
      K.box(cs * .8, cs * .8, .06, p.x, y0 + y, p.z, col, f.ry); G.box(cs * .8, cs * .8, .03, q.x, y0 + y, q.z, col, f.ry);
    }
    if (w > 1.8) { const p = at(f, du, .42); K.box(.16, hs + w * .3, .1, p.x, y0 + (hs + w * .3) / 2, p.z, ASH2, f.ry); }
  };
  // a rose: a stone ring, coloured petals round a golden heart, tracery spokes
  const rose = (f, y, R, seed = 0) => {
    const a0 = at(f, 0, -.1), a1 = at(f, 0, .45); K.rod(a0.x, y, a0.z, a1.x, y, a1.z, R * 2 + 1, ASH3, 18);
    const b1 = at(f, 0, .5); K.rod(a0.x, y, a0.z, b1.x, y, b1.z, R * 2, LEAD, 18);
    for (const [n, rr, s] of [[12, .74, .34], [12, .5, .28], [6, .26, .3]]) for (let i = 0; i < n; i++) {
      const a = (i + (rr === .5 ? .5 : 0)) / n * Math.PI * 2, p = at(f, Math.cos(a) * R * rr, .56), q = at(f, Math.cos(a) * R * rr, .58), col = GLASS[(i + seed + n) % GLASS.length];
      K.box(R * s, R * s, .06, p.x, y + Math.sin(a) * R * rr, p.z, col, f.ry); G.box(R * s, R * s, .03, q.x, y + Math.sin(a) * R * rr, q.z, col, f.ry);
    }
    { const c = at(f, 0, .5), c1 = at(f, 0, .62); K.rod(c.x, y, c.z, c1.x, y, c1.z, R * .24, "#d8a22c", 10); G.box(R * .2, R * .2, .03, c1.x, y, c1.z, "#ffd06a", f.ry); }
    for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * Math.PI * 2, p = at(f, Math.cos(a) * R * .14, .64), q = at(f, Math.cos(a) * R * .98, .64); K.rod(p.x, y + Math.sin(a) * R * .14, p.z, q.x, y + Math.sin(a) * R * .98, q.z, .16, ASH2, 4); }
  };
  // a portal: stepped archivolts round a dark doorway, a carved tympanum above it, a gable and two pinnacles, steps, light at night
  const portal = (f, du, w, h, o = {}) => {
    for (const [dw, out, col] of [[2.6, .9, ASH], [1.7, .7, ASH3], [.9, .5, ASH2]]) lancet(K, f, du, 0, w + dw, h + dw * .5, .6, out, col);
    lancet(K, f, du, 0, w, h, .4, .95, ASH3);                                                     // the tympanum
    const dh = h * .58, p = at(f, du, 1.2); K.box(w - .3, dh, .1, p.x, dh / 2, p.z, "#16120e", f.ry);   // the doorway, wide open on a dark nave
    const lt = at(f, du, 1.24); K.box(w + .1, .35, .12, lt.x, dh + .17, lt.z, ASH2, f.ry);             // lintel
    for (let i = 0; i < 3; i++) { const s = at(f, du - w * .25 + i * w * .25, 1.2); K.box(w * .16, h * .14, .08, s.x, dh + .5 + h * .1, s.z, ASH, f.ry); }   // carved figures
    const g = at(f, du, 1.27); G.box(w - .5, dh - .3, .03, g.x, dh / 2, g.z, "#ffb860", f.ry);      // candlelight inside
    const ga = at(f, du, .9), gw = w + 3.4, gh = gw * .62, gy = h + 1.1 * .5;                        // the gable (wimperg)
    K.geo(unit("wimperg", () => { const s = new THREE.Shape([new THREE.Vector2(-.5, 0), new THREE.Vector2(.5, 0), new THREE.Vector2(0, 1)]); const e = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); e.translate(0, 0, -.5); return e; }), ga.x, gy, ga.z, gw, gh, .5, ASH, 0, f.ry, 0);
    for (const s of [-1, 1]) { const p2 = at(f, du + s * (w / 2 + 1.7), .9); K.box(.9, h + 1.4, .9, p2.x, (h + 1.4) / 2, p2.z, ASH2, f.ry); K.cone(1.1, 2.6, p2.x, h + 2.7, p2.z, ASH3, 6); }
    if (!o.noSteps) for (let i = 0; i < 3; i++) { const p3 = at(f, du, 1.3 + i * .8); K.box(w + 3.6 - i * .4, .3 * (3 - i), .9, p3.x, .15 * (3 - i), p3.z, PAL.stone[3], f.ry); }
  };
  const pinnacle = (x, y, z, s = 1) => { K.box(1.1 * s, 2 * s, 1.1 * s, x, y + s, z, ASH2); K.cone(1.3 * s, 3.2 * s, x, y + 2 * s + 1.6 * s, z, ASH3, 4, Math.PI / 4); K.ball(.35 * s, x, y + 2 * s + 3.3 * s, z, ASH3); };
  return { face, at, lancet, glass, rose, portal, pinnacle };
}
const HOUSES3 = {
  cathedral(K, { w: L, h: D, H, r, G, spots, lamp }) {
    const X = H_(K, G, spots, lamp, L, D), O = gothic(K, G);
    const tw = Math.min(11, D * .3), nD = D * .4, aW = (D * .78 - nD) / 2, aH = 11, nH = 24, rh = nD * .72;
    const fx = L / 2 - tw, ex = -L / 2 + nD / 2 + aW + .8, tx = -L * .17, tW = 12, tD = D - 1, ridge = nH + rh;
    K.box(L - 1, .6, D * .82, 0, .3, 0, PAL.stone[2]);                                                   // the plinth
    // nave and choir: the tall vessel; the aisles low on each side under lean-to roofs
    K.box(fx - ex + 1, nH, nD, (ex + fx) / 2, nH / 2, 0, ASH);
    for (const s of [-1, 1]) { K.box(fx - ex, aH, aW, (ex + fx) / 2, aH / 2, s * (nD / 2 + aW / 2), ASH2);
      const a = Math.atan2(3.4, aW), len = Math.hypot(aW + .8, 3.4); roofBox(K, fx - ex, .3, len, (ex + fx) / 2, aH + 1.7, s * (nD / 2 + aW / 2), WC.slate, 0, s * a, 0);
      K.box(fx - ex, .5, .5, (ex + fx) / 2, nH - .2, s * (nD / 2 + .1), ASH3); }                       // the cornice under the eaves
    X.gableRoof(L / 2 - 1.4 - ex, nD, nH - .1, rh, WC.slate, .7, (ex + L / 2 - 1.4) / 2);
    // the transept, its roof running across, a rose window at each end and a portal under the south rose
    K.box(tW, nH, tD, tx, nH / 2, 0, ASH);
    { const run = tW / 2 + .7, a = Math.atan2(rh, run), sl = Math.hypot(run, rh);                       // the transept roof, its ridge across the nave's
      K.geo(unit("troof" + tW + "x" + rh.toFixed(2), () => { const s = new THREE.Shape(); s.moveTo(-run, 0); s.lineTo(run, 0); s.lineTo(0, rh); s.lineTo(-run, 0); const e = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); e.translate(0, 0, -.5); return e; }), tx, nH - .1, 0, 1, 1, tD, WC.slate);
      if (K.T) for (const s of [-1, 1]) K.T.top("slate", WC.slate, sl, 0, tD, tx + s * run / 2, nH - .1 + rh / 2, 0, 0, 0, -s * a);
      K.box(.5, .32, tD + .1, tx, ridge - .08, 0, new THREE.Color(WC.slate).multiplyScalar(.8).getStyle(), 0, 0, Math.PI / 4); }
    for (const s of [-1, 1]) { const f = O.face(s > 0 ? "z+" : "z-", 0, tW, tD, tx);
      O.rose(f, nH * .66, tW * .3, s > 0 ? 0 : 3);
      const g = O.at(f, 0, .3); K.geo(unit("tgable", () => { const sh = new THREE.Shape([new THREE.Vector2(-.5, 0), new THREE.Vector2(.5, 0), new THREE.Vector2(0, 1)]); const e = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false }); e.translate(0, 0, -.5); return e; }), g.x, nH - .2, g.z, tW + .6, rh + .8, .7, ASH, 0, f.ry, 0);
      for (const sx of [-1, 1]) { K.box(1.6, nH + 2, 1.6, tx + sx * (tW / 2 + .2), (nH + 2) / 2, s * (tD / 2 - .2), ASH2); O.pinnacle(tx + sx * (tW / 2 + .2), nH + 2, s * (tD / 2 - .2), .9); }
      if (s > 0) O.portal(f, 0, 3.6, 7.6); else for (const du of [-2.4, 2.4]) O.glass(f, du, 3, 2, 7, { seed: 2 });
    }
    // the crossing: a lantern and a slender lead flèche
    K.box(5, 4.5, 5, tx, ridge + 1, 0, ASH2); for (const f of ["x+", "x-", "z+", "z-"]) O.glass(O.face(f, 0, 5, 5, tx), 0, ridge - .4, 1.3, 2.6, { cols: 2 });
    K.cyl(4.4, 1, tx, ridge + 3.6, 0, "#5f6670", 0, 0, 0, 8); K.cone(4, Math.max(10, H * .3), tx, ridge + 4 + Math.max(10, H * .3) / 2, 0, "#5f6670", 8);
    K.box(.16, 2.4, .16, tx, ridge + 5 + Math.max(10, H * .3), 0, "#c9a24a"); K.box(1.2, .16, .16, tx, ridge + 5.3 + Math.max(10, H * .3), 0, "#c9a24a");
    // the apse: a seven-sided chevet over a ring of low chapels
    K.cyl(nD + 2 * aW, aH, ex, aH / 2, 0, ASH2, 0, 0, 0, 14); K.cone(nD + 2 * aW + 1.4, 7, ex, aH + 3.4, 0, WC.slate, 14);
    K.cyl(nD, nH, ex, nH / 2, 0, ASH, 0, 0, 0, 14); K.cone(nD + 1.4, rh + 1.4, ex, nH + (rh + 1.4) / 2 - .1, 0, WC.slate, 14);
    for (let k = -2; k <= 2; k++) { const ry = -Math.PI / 2 + k * .52, R1 = nD / 2 - .05, R2 = nD / 2 + aW - .1;
      O.glass({ x: ex + Math.sin(ry) * R1, z: Math.cos(ry) * R1, ry }, 0, aH + 4.2, 1.8, nH - aH - 6.5, { seed: k + 3 });
      O.glass({ x: ex + Math.sin(ry) * R2, z: Math.cos(ry) * R2, ry }, 0, 2.4, 1.6, aH - 5, { seed: k });
      const b = R2 + .7; K.box(1.4, aH + 2, 1.4, ex + Math.sin(ry + .26) * b, (aH + 2) / 2, Math.cos(ry + .26) * b, ASH2, ry + .26); }
    // bays: buttresses down the aisles, flying arches from them to the clerestory, a pinnacle on each, windows between
    const bay = 5.8, xs = []; for (let x = tx + tW / 2 + bay; x < fx - 1; x += bay) xs.push(x); for (let x = tx - tW / 2 - bay * .9; x > ex + 1; x -= bay) xs.push(x);
    const xw = xs.map(x => x - bay / 2).filter(x => x > ex + 1 && (x < tx - tW / 2 - 1 || x > tx + tW / 2 + 1) && x < fx - 1.5);
    for (const s of [-1, 1]) {
      const zo = s * (nD / 2 + aW + 1), zi = s * (nD / 2 + .2), yl = aH + 3.4, yh = nH - 4.5;
      for (const x of xs) {
        K.box(1.6, aH + 6, 2.4, x, (aH + 6) / 2, zo - s * .3, ASH2); K.box(1.9, 2.4, 3, x, 1.2, zo - s * .1, ASH2); O.pinnacle(x, aH + 6, zo - s * .3);
        let px = zo, py = yl;                                                                               // the flying arch: a quarter ellipse under a straight sloping coping
        for (let i = 1; i <= 6; i++) { const t = i / 6 * Math.PI / 2, nz = zi + (zo - zi) * Math.cos(t), ny = yl + (yh - yl) * Math.sin(t); K.rod(x, py, px, x, ny, nz, .7, ASH3, 5); px = nz; py = ny; }
        K.rod(x, aH + 5.6, zo, x, yh + 1.6, zi, .8, ASH3, 5); K.rod(x, aH + 4.4, zo - s * 1.4, x, yh + .6, zi + s * .6, .5, ASH3, 4);
      }
      for (const [i, x] of xw.entries()) {
        const fa = O.face(s > 0 ? "z+" : "z-", 0, 0, (nD / 2 + aW) * 2), fn = O.face(s > 0 ? "z+" : "z-", 0, 0, nD);
        O.glass({ ...fa, x }, 0, 2.6, 2.2, aH - 5.4, { seed: i }); O.glass({ ...fn, x }, 0, aH + 3.6, 2.2, nH - aH - 6.6, { seed: i + 4 });
      }
    }
    // the west front: two towers with open belfries and spires, the great portal and the rose between them
    const tH = nH + 8, bh = 10, sp0 = tH + bh + 2.2, spH = Math.max(14, H - sp0);
    for (const s of [-1, 1]) { const tz = s * (D / 2 - tw / 2), tcx = L / 2 - tw / 2;
      K.box(tw, tH, tw, tcx, tH / 2, tz, ASH); K.box(tw + .6, 1.2, tw + .6, tcx, .6, tz, PAL.stone[2]);
      for (const y of [aH, nH]) K.box(tw + .4, .5, tw + .4, tcx, y, tz, ASH3);                       // string courses
      for (const cx of [-1, 1]) for (const cz of [-1, 1]) { const bx = tcx + cx * (tw / 2 + .2), bz = tz + cz * (tw / 2 + .2); K.box(1.8, tH - 4, 1.8, bx, (tH - 4) / 2, bz, ASH2); K.box(1.3, 4, 1.3, bx - cx * .2, tH - 2, bz - cz * .2, ASH2); }
      const tf = O.face("x+", -tz, 0, 0); tf.x = L / 2;
      O.portal(tf, 0, 3.2, 7); O.glass(tf, 0, aH + 2, 2.2, 7.5, { seed: s > 0 ? 1 : 5 });
      for (const fc of ["z+", "z-"]) if ((fc === "z+") === (s > 0)) O.glass(O.face(fc, 0, tw, tw, tcx, tz), 0, aH + 2, 2, 7.5, { seed: 6 });
      // the belfry: four open pierced walls (you see the sky through them), a bell inside, a parapet, corner pinnacles
      const holes = [[-tw * .22, 1.4, tw * .28, bh - 2.4], [tw * .22, 1.4, tw * .28, bh - 2.4]], pw = PIERCED(tw, bh, holes), pw2 = PIERCED(tw - 1.6, bh, [[-tw * .2, 1.4, tw * .26, bh - 2.4], [tw * .2, 1.4, tw * .26, bh - 2.4]]);
      for (const fc of ["z+", "z-"]) K.geo(pw, tcx, tH, tz + (fc === "z+" ? 1 : -1) * (tw / 2 - .4), 1, 1, .8, ASH);
      for (const fc of ["x+", "x-"]) K.geo(pw2, tcx + (fc === "x+" ? 1 : -1) * (tw / 2 - .4), tH, tz, 1, 1, .8, ASH, 0, Math.PI / 2, 0);
      K.box(tw - .6, .5, tw - .6, tcx, tH + .25, tz, "#6e665a"); K.box(tw + .5, .6, tw + .5, tcx, tH + bh + .3, tz, ASH3);
      K.geo(taper(.32, .5, 10), tcx, tH + bh - 3.4, tz, 2.6, 2.4, 2.6, "#9c7a3a"); K.box(.2, 1, .2, tcx, tH + bh - 1.7, tz, PAL.iron); K.box(tw - 1, .4, .4, tcx, tH + bh - 1.1, tz, WC.beam);
      for (const cx of [-1, 1]) for (const cz of [-1, 1]) O.pinnacle(tcx + cx * (tw / 2 - .4), tH + bh + .6, tz + cz * (tw / 2 - .4), 1.1);
      for (const f of ["z+", "z-", "x+", "x-"]) for (let i = 0; i < 4; i++) X.onFace(K, f, -tw * .3 + i * tw * .2, tH + bh + 1.1, .9, 1, .4, -.2, ASH3, tw + .5, tw + .5, tcx, tz);   // pierced parapet posts
      // the spire: an octagonal needle with crocket bands, small gabled lucarnes at its foot, a gilt cross
      K.cyl(tw * .72, 2.2, tcx, sp0 - 1.1, tz, ASH2, 0, 0, 0, 8); K.cone(tw * .7, spH, tcx, sp0 + spH / 2, tz, ASH, 8);
      for (const t of [.25, .5, .72]) K.cyl(tw * .7 * (1 - t) + .4, .45, tcx, sp0 + spH * t, tz, ASH3, 0, 0, 0, 8);
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, lx = tcx + Math.cos(a) * tw * .3, lz = tz + Math.sin(a) * tw * .3; K.box(1.4, 2.2, 1.4, lx, sp0 + 1.1, lz, ASH2, -a); K.cone(1.6, 2.2, lx, sp0 + 3.3, lz, ASH3, 4, Math.PI / 4 - a); }
      K.box(.2, 2.6, .2, tcx, sp0 + spH + 1.2, tz, "#c9a24a"); K.box(1.2, .2, .2, tcx, sp0 + spH + 1.6, tz, "#c9a24a");
    }
    // between the towers: the nave's west wall, the great portal, a gallery of kings, the rose, the gable
    { const wf = { x: L / 2 - 1, z: 0, ry: Math.PI / 2 }, gw = D - tw * 2;
      K.box(tw - 1, nH, gw + .2, fx + (tw - 1) / 2, nH / 2, 0, ASH);
      O.portal(wf, 0, 5, 10);
      for (let i = 0; i < 7; i++) { const du = -gw * .38 + i * gw * .76 / 6; O.lancet(K, wf, du, aH + 2.4, 1.2, 2.6, .3, .15, "#3a352e"); const p = O.at(wf, du, .3); K.box(.8, 1.9, .3, p.x, aH + 3.4, p.z, ASH3, wf.ry); }   // kings in their niches
      K.box(.8, .5, gw, L / 2 - .7, aH + 2.1, 0, ASH3);
      O.rose(wf, nH * .73, Math.min(gw * .36, 5));
      X.gableFill(1, nD + 1.6, nH - .2, rh + 1, ASH, L / 2 - 1.5); K.box(.2, 2.4, .2, L / 2 - 1.5, ridge + 1.8, 0, "#c9a24a"); K.box(.2, .2, 1.2, L / 2 - 1.5, ridge + 2.2, 0, "#c9a24a");
      lamp.push(L / 2 + 2.4, 5, 0); spots.push([L / 2 + 3, 0, 5, 8]); spots.push([L / 2 + 2.5, D / 2 - tw / 2, 3.5, 5]); spots.push([L / 2 + 2.5, -D / 2 + tw / 2, 3.5, 5]); }
    return "box";
  },
};
Object.assign(HOUSES, HOUSES3);
Object.assign(MODELS, HOUSES3);

/* shapes with a profile */
function BARREL() {
  return unit("barrel", () => {
    const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2(.42 + Math.sin(t * Math.PI) * .08, t)); }
    const g = new THREE.LatheGeometry(pts, 12); const top = new THREE.CircleGeometry(.42, 12); top.rotateX(-Math.PI / 2); top.translate(0, 1, 0);
    return mergeGeometries([g.toNonIndexed(), top.toNonIndexed()].map(x => { for (const a of Object.keys(x.attributes)) if (a !== "position" && a !== "normal") x.deleteAttribute(a); return x; }));
  });
}
function TRUNK() {
  return unit("trunk", () => { const pts = [new THREE.Vector2(.62, 0), new THREE.Vector2(.42, .12), new THREE.Vector2(.34, .5), new THREE.Vector2(.28, 1)]; return new THREE.LatheGeometry(pts, 8); });
}
function HULL() {
  // a rowboat hull, 1 long (x), 1 wide (z), 1 high: pointed ends, round bottom, open on top, seen from both sides
  return unit("hull", () => {
    const g = new THREE.CylinderGeometry(.5, .5, 1, 10, 12, true, Math.PI / 2, Math.PI).toNonIndexed(), pos = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);                              // y is the axis; on this half z runs from -.5 (keel) to 0 (rim)
      const taper = Math.max(.04, 1 - Math.pow(Math.abs(v.y * 2), 2.4));
      pos.setXYZ(i, v.y, 1 + v.z * 2 * (.55 + .45 * taper), v.x * taper);
    }
    g.deleteAttribute("uv"); g.computeVertexNormals();
    const back = g.clone(), a = back.attributes.position.array;
    for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { const t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; }
    back.computeVertexNormals();
    return mergeGeometries([g, back]);
  });
}

/* the ladder leans, so it is built on its own: rails and rungs along a tilted frame */
function ladderModel(w, h, H) {
  // it leans: the foot at one end of its footprint, the top at the other end, up in the air
  const K = kit(), len = Math.hypot(h, H), a = Math.atan2(H, h), n = Math.max(4, Math.round(len / 1.1));
  for (const sx of [-1, 1]) K.box(.4, .4, len, sx * (w / 2 - .25), H / 2, 0, PAL.wood[3], 0, -a, 0);
  for (let i = 1; i < n; i++) { const t = i / n; K.box(w - .3, .18, .22, 0, t * H, -h / 2 + t * h, PAL.wood[2]); }
  const D = kit();
  for (let i = 1; i < n; i++) { const t = i / n; for (const sx of [-1, 1]) D.box(.52, .34, .3, sx * (w / 2 - .25), t * H, -h / 2 + t * h, "#b9a27a", 0, -a, 0); }   // rope lashings at each rung
  D.box(w - .2, .14, .14, 0, .25, -h / 2 + .1, PAL.wood[1]);
  const g = new THREE.Group(), dm = D.mesh(); dm.userData.noHit = 1; g.add(K.mesh("box"), dm); return g;
}

export function buildModel(k, it, w, h, H) {
  if (k === "ladder") return ladderModel(w, h, H);
  const f = MODELS[k]; if (!f) return null;
  const K = kit(), D = kit(), G = kit(), T = texKit(), spots = [], lamp = [], r = seeded(it.id + k), turn = k in HOUSES && h > w;
  K.T = T;
  const hit = turn ? f(K, { w: h, h: w, H, r, D, G, spots, lamp }) : f(K, { w, h, H, r, D, G, spots, lamp });
  if (k in HOUSES && !/^(quay|shrine|palisadewalk|lighthouse|boathouse)$/.test(k)) D.box((turn ? h : w) * .9, 4, (turn ? w : h) * .9, 0, -2.02, 0, PAL.stone[2]);   // footings below the ground: where a house sits across a drop in the relief, it stands on stone, not on air
  const base = K.mesh(hit);
  let mesh = base;
  if (D.n || G.n || T.n) { mesh = new THREE.Group(); mesh.add(base); if (D.n) { const dm = D.mesh(); dm.userData.noHit = 1; mesh.add(dm); } for (const tm of T.meshes()) mesh.add(tm); }
  if (G.n) {                                     // glowing panes: unlit, faded in by v3 at night (userData.glow = how strong)
    const gm = G.mesh(); gm.material.dispose(); gm.material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false });
    gm.castShadow = gm.receiveShadow = false; gm.userData.noHit = 1; gm.userData.glow = 1; mesh.add(gm);
    for (const [x, z, sx, sz] of spots) {        // soft pools of light on the ground
      const pl = new THREE.Mesh(PLANE(), new THREE.MeshBasicMaterial({ map: glowTex(), color: "#ff9440", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      pl.rotation.x = -Math.PI / 2; pl.scale.set(sx, sz, 1); pl.position.set(x, .06, z); pl.renderOrder = 2; pl.userData.noHit = 1; pl.userData.glow = .42; mesh.add(pl);
    }
    if (lamp.length) { const o = new THREE.Object3D(); o.position.set(...lamp); o.userData.lamp = 1; mesh.add(o); }
  }
  if (turn) { if (mesh === base) { mesh = new THREE.Group(); mesh.add(base); } mesh.rotation.y = Math.PI / 2; const o = new THREE.Group(); o.add(mesh); mesh = o; }
  if (k === "pit") { /* scale the first part (the hole) to the footprint: rebuilt as its own mesh for clarity */
    const g = new THREE.Group();
    const hole = new THREE.Mesh(CYL(24), new THREE.MeshStandardMaterial({ color: "#140e0a", roughness: 1 })); hole.scale.set(w * .92, .05, h * .92); hole.position.y = .03; hole.receiveShadow = true; hole.userData.noHit = 1;
    const inner = new THREE.Mesh(CYL(24), new THREE.MeshStandardMaterial({ color: "#050302", roughness: 1 })); inner.scale.set(w * .6, .06, h * .6); inner.position.y = .05; inner.userData.noHit = 1;
    mesh.traverse(o => o.userData.noHit = 1);
    g.add(hole, inner, mesh); return g;
  }
  return mesh;
}
Object.assign(MODELS, window.PROPS?.models);   // the interior props (props.js): level-1 models
export const MODELLED = new Set([...Object.keys(MODELS), "ladder"]);
// heights for things that lie flat on the rules map but stand up a little in 3D (diorama feet)
export const EXTRA_HGT = { bridge: 1.4, stairs: 2.6, ladder: 5.2, door: 4.4, pit: .3 };

/* level-2 detail for the kinds v3.js builds itself (ship, torch, fire, pine, bigrock, bush): one merged mesh, no dice collider */
export function extraDetail(k, it, w, h, H, topAt) {
  const D = kit(), r = seeded(it.id + k + "d2");
  if (k === "ship") {
    const hw = w / 2, hh = h / 2, bz = (P0, P1, P2, P3, t) => { const u = 1 - t; return u * u * u * P0 + 3 * u * u * t * P1 + 3 * u * t * t * P2 + t * t * t * P3; };
    const edge = []; for (let i = 0; i <= 12; i++) { const t = i / 12; edge.push([bz(-hw, -hw * .5, hw * .4, hw, t), bz(-hh * .78, -hh, -hh, 0, t)]); }   // the hull outline, one side
    for (const s of [-1, 1]) {
      for (let i = 0; i < edge.length; i++) { const [x, y] = edge[i], z = -s * y * .97; D.box(.22, 1.1, .22, x, H + .55, z, "#5a3d24");   // rail posts and a top rail
        if (i) { const [x0, y0] = edge[i - 1]; D.rod(x0, H + 1.1, -s * y0 * .97, x, H + 1.1, z, .2, "#6e4f30", 4); D.rod(x0, H * .62, -s * y0 * 1.01, x, H * .62, -s * y * 1.01, .32, "#4a3420", 4); } }   // and a wale
      const mx = w * .07, mz = hh * .9;                                                       // shrouds and ratlines down to the rail by the mast
      for (const dx of [-1.6, 0, 1.6]) D.rod(mx, H + 18 * .82, 0, mx + dx, H + 1.1, s * mz, .07, "#3a2a1c", 4);
      for (let j = 1; j < 7; j++) { const t = j / 7, y = H + 1.1 + t * (18 * .82 - 1.1), zz = s * mz * (1 - t); D.rod(mx - 1.6 * (1 - t), y, zz, mx + 1.6 * (1 - t), y, zz, .05, "#3a2a1c", 3); }
      D.cyl(.5, 1.2, hw * .55, H * .55, s * hh * .55, "#3b3936", 0, 0, Math.PI / 2 * .3, 6);   // anchors hanging at the bow
    }
    const mx = w * .07;
    D.cyl(2, .7, mx, H + 18 * .78, 0, "#5a3d24", 0, 0, 0, 10);                                       // a crow's nest
    D.rod(hw - .5, H + .6, 0, hw + w * .14, H + 2.6, 0, .4, "#5a3d24", 6);                         // bowsprit
    for (let i = 0; i < 3; i++) D.geo(unit("barrelD", () => BARREL()), mx + 3 + i * 1.3, H, (i - 1) * 1.1 - hh * .2, 1.1, 1.4, 1.1, PAL.wood[i % 4]);   // cargo
    D.box(1.6, 1.4, 1.6, mx - 3.5, H + .7, hh * .3, PAL.wood[1], .2); D.box(1.2, 1.1, 1.2, mx - 3.4, H + 1.95, hh * .3, PAL.wood[3], .5);
    D.box(2.6, .3, 2, mx + 6, H + .15, 0, "#4a3420"); D.box(2.2, .1, 1.6, mx + 6, H + .32, 0, "#2e2216");   // a hatch
    D.cyl(1.4, .2, mx - 6, H + .12, -hh * .35, "#b9a27a", 0, 0, 0, 10);                             // a coil of rope
    const cx = -hw + w * .1; for (const z of [-h * .12, h * .12]) D.box(.1, .7, .8, cx - w * .085 - .02, H + H * .45, z, "#e8c070");   // stern windows
    D.box(.25, .25, 2.4, -hw + .2, H + .9, 0, "#5a3d24", 0, 0, -.4); D.rod(-hw - .2, H * .2, 0, -hw - .3, H + .6, 0, .35, "#4a3420");   // tiller and rudder post
    D.box(.5, .7, .5, -hw + .6, H + H * .8 + 1.2, 0, "#e8c070"); D.box(.62, .12, .62, -hw + .6, H + H * .8 + 1.6, 0, "#3b3936");   // a stern lantern
  } else if (k === "torch") {
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + r() * .5; D.rock(i, .3 + r() * .15, .2 + r() * .1, .3 + r() * .1, Math.cos(a) * .32, 0, Math.sin(a) * .32, pick(PAL.stone, r), r() * 6); }   // a cairn at the foot
    for (const y of [H * .3, H * .55]) D.cyl(.34, .1, 0, y, 0, "#7a6a52", 0, 0, 0, 7);              // leather bands
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2; D.box(.05, .6, .05, Math.cos(a) * .27, H - .05, Math.sin(a) * .27, PAL.iron); }   // an iron cage round the head
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; D.box(.05, .05, .3, Math.cos(a) * .28, H + .22, Math.sin(a) * .28, PAL.iron, -a + Math.PI / 2); }
    for (let i = 0; i < 3; i++) { const a = r() * 6.28; D.box(.06, .22, .06, Math.cos(a) * .19, H - .45, Math.sin(a) * .19, "#1e1510"); }   // pitch drips
  } else if (k === "fire") {
    const R = Math.min(w, h) / 2;
    D.cyl(R * 1.5, .08, 0, .04, 0, "#4a4440", 0, 0, 0, 14); D.cyl(R * 1.05, .1, 0, .06, 0, "#3a1d10", 0, 0, 0, 12);   // ash and a bed of embers
    for (let i = 0; i < 7; i++) { const a = r() * 6.28, d = r() * R * .45; D.box(.25, .14, .22, Math.cos(a) * d, .14, Math.sin(a) * d, ["#ff7a2a", "#c2401a", "#2a1810"][i % 3], r() * 6); }   // coals
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + .4; D.cyl(R * .14, R * 1.1, Math.cos(a) * R * .22, R * .42, Math.sin(a) * R * .22, PAL.bark, 0, Math.PI - a, .45, 6); }   // split logs leaning in, a tepee
    const sp = R * .95, top = Math.max(H * 2.2, R * 1.2);                                                  // a spit: two forked posts and a bar with a pot
    for (const s of [-1, 1]) { D.box(.2, top, .2, s * sp, top / 2, 0, PAL.wood[2]); D.box(.12, .5, .12, s * sp - .12, top + .1, 0, PAL.wood[2], 0, 0, .4); D.box(.12, .5, .12, s * sp + .12, top + .1, 0, PAL.wood[2], 0, 0, -.4); }
    D.box(sp * 2 + .6, .14, .14, 0, top - .05, 0, PAL.wood[3]); D.box(.06, .9, .06, 0, top - .5, 0, PAL.iron);
    D.geo(unit("barrelD", () => BARREL()), 0, top - 1.75, 0, .95, .8, .95, "#2b2a28"); D.cyl(.9, .06, 0, top - .97, 0, PAL.iron, 0, 0, 0, 10);
    for (let i = 0; i < 4; i++) { const a = r() * 6.28; D.box(.08, .08, .9 + r() * .4, Math.cos(a) * R * 1.15, .05, Math.sin(a) * R * 1.15, PAL.wood[2], a); }   // kindling
  } else if (k === "pine") {
    const R = Math.min(w, h) / 2, green = ["#4f6b45", "#5a7a4d", "#678a56", "#46613e"];
    for (let i = 0; i < 2; i++) { const ch = H * (.36 - i * .06), cr = R * (.88 - i * .24); D.cone(cr * 2, ch, 0, H * (.34 + i * .24) + ch / 2, 0, green[3 - i], 9, .3 + i); }   // inner tiers, denser
    D.cone(R * .9, H * .5, 0, H * .32, 0, green[3], 8, .9);                                          // a skirt of low branches
    D.cone(R * .32, H * .2, 0, H * 1.1, 0, green[2], 6, .2);                                        // the leader at the top
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + r() * .5; D.cyl(.22, 1.1, Math.cos(a) * .6, .2, Math.sin(a) * .6, "#5a4128", 0, Math.PI - a, 1.25, 5); }   // roots
    for (let i = 0; i < 5; i++) { const a = r() * 6.28, d = R * (.5 + r() * .5); D.blob(i, .35, .45, .35, Math.cos(a) * d, .15, Math.sin(a) * d, "#7a5530"); }   // fallen cones
    for (let i = 0; i < 3; i++) { const a = r() * 6.28; for (let j = 0; j < 4; j++) { const b = r() * 6.28; D.geo(CONE(4), Math.cos(a) * R * .8 + Math.cos(b) * .15, .3, Math.sin(a) * R * .8 + Math.sin(b) * .15, .16, .7, .16, pick(PAL.leaf, r), Math.cos(b) * .35, 0, Math.sin(b) * .35); } }
  } else if (k === "bigrock") {
    const ri = Math.floor(r() * 6);
    for (let i = 0; i < 2; i++) { const a = r() * 6.28; D.rock(ri + i, w * (.22 + r() * .1), H * (.2 + r() * .12), h * (.22 + r() * .1), Math.cos(a) * w * .5, 0, Math.sin(a) * h * .5, pick(PAL.stone, r), r() * 6); }   // two fallen pieces
    for (let i = 0; i < 9; i++) { const a = r() * 6.28, d = .55 + r() * .25; D.rock(i, .4 + r() * .6, .25 + r() * .35, .4 + r() * .5, Math.cos(a) * w * d, 0, Math.sin(a) * h * d, pick(PAL.stone, r), r() * 6); }
    if (topAt) {
      const t = topAt(-w * .08, h * .05); if (t != null) D.blob(1, w * .38, .45, h * .32, -w * .08, t - .15, h * .05, PAL.moss);   // moss on the crown
      for (const [px, pz] of [[w * .22, -h * .15], [-w * .25, -h * .2], [w * .05, h * .28]]) { const tt = topAt(px, pz); if (tt != null) D.blob(2, w * .12, .14, h * .1, px, tt - .05, pz, "#b9b48a"); }   // lichen
    }
    for (let i = 0; i < 5; i++) { const a = r() * 6.28; for (let j = 0; j < 4; j++) { const b = r() * 6.28; D.geo(CONE(4), Math.cos(a) * w * .5 + Math.cos(b) * .15, .35, Math.sin(a) * h * .5 + Math.sin(b) * .15, .18, .8, .18, pick(PAL.leaf, r), Math.cos(b) * .35, 0, Math.sin(b) * .35); } }
  } else if (k === "bush") {
    const cut = Math.PI * 2 / 3, rb = Math.sin(cut), hs = Math.min(w, h) * .65, sy = hs / (1 - Math.cos(cut)), ax = w / 2 / rb, az = h / 2 / rb, y0 = -Math.cos(cut) * sy;
    const at = (th, ph, k2 = 1) => [Math.sin(th) * Math.cos(ph) * ax * k2, y0 + Math.cos(th) * sy * k2, Math.sin(th) * Math.sin(ph) * az * k2];
    const s0 = Math.min(w, h) * .22;
    for (let i = 0; i < 12; i++) { const [x, y, z] = at(.3 + r() * 1.35, r() * 6.28, .93); D.blob(i, s0 * (.8 + r() * .6), s0 * (.7 + r() * .5), s0 * (.8 + r() * .6), x, y, z, pick(PAL.leaf, r), r() * 6); }   // lumps on the dome
    const berry = r() < .5 ? "#b8323a" : "#4a4a8a";
    for (let i = 0; i < 22; i++) { const [x, y, z] = at(.2 + r() * 1.4, r() * 6.28, 1.04); D.box(.22, .22, .22, x, y, z, berry, r() * 6); }   // berries
    for (let i = 0; i < 4; i++) { const a = r() * 6.28; D.cyl(.12, 1, Math.cos(a) * ax * .6, .3, Math.sin(a) * az * .6, "#5a4128", 0, Math.PI - a, .9, 4); }   // twigs at the foot
  } else return null;
  if (!D.n) return null;
  const m = D.mesh(); m.userData.noHit = 1; return m;
}
