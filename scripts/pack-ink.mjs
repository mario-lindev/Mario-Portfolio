// Packs the city's big data files so a first visitor downloads less. Reads public/ink and public/sf, writes *.pack.gz and *.glb.gz into public/ink; engine.js unpacks them and falls back to the originals.
// node scripts/pack-ink.mjs
import {readFileSync, writeFileSync} from 'node:fs'; import {gzipSync, gunzipSync} from 'node:zlib';
const R = new URL('../public/', import.meta.url).pathname, W = 1792, H = 1664;
const raw = f => { const b = readFileSync(R + f), u = b[0] === 0x1f ? gunzipSync(b) : b; return u.buffer.slice(u.byteOffset, u.byteOffset + u.length); };
const save = (f, b) => { const z = gzipSync(b, {level: 9}); writeFileSync(R + f, z); console.log(f, Math.round(z.length / 1024) + ' KB'); };
// 16-bit numbers as two planes: all low bytes, then all high bytes.
const planes = a => { const n = a.length, o = Buffer.alloc(n * 2); for (let i = 0; i < n; i++) { o[i] = a[i] & 255; o[n + i] = a[i] >> 8 & 255; } return o; }, zig = d => { d = d << 16 >> 16; return (d << 1 ^ d >> 31) & 0xffff; };
// Heights: each pixel as the difference from what its neighbours suggest. Exact.
{ const h = new Int16Array(raw('sf/height.i16.gz')), o = new Uint16Array(h.length); for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { const a = x ? h[i - 1] : 0, u = y ? h[i - W] : 0, c = x && y ? h[i - W - 1] : 0; o[i] = zig(h[i] - (x && y ? a + u - c : x ? a : u)); } save('ink/height.pack.gz', planes(o)); }
{ const l = new Uint8Array(raw('ink/lines.rgba.gz')), n = W * H, o = Buffer.alloc(n * 2); for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) o[k * n + i] = l[i * 4 + k]; save('ink/lines.pack.gz', o); } // red and green; the shaders use nothing else
// Streets, woods, street trees: the same numbers in the same order, column by column.
for (const [a, b, k] of [['ink/streets.i16.gz', 'streets', 5], ['ink/woods.i16.gz', 'woods', 4], ['sf/trees.bin.gz', 'trees', 4]]) { const v = new Int16Array(raw(a)), n = v.length / k; save(`ink/${b}.pack.gz`, Buffer.concat(Array.from({length: k}, (_, c) => planes(Array.from({length: n}, (_, i) => v[i * k + c]))))); }
// Houses: already in the squares of boxes.js and in its drawing order. Places to 2.5 cm, sizes to 2 cm, heights to 1 cm. The ground area only served the order, so it stays out.
{ const f = new Float32Array(raw('ink/boxes.f32.gz')), n = f.length / 7, T = 1600, tiles = new Map(); for (let i = 0; i < n; i++) { const o = i * 7, k = Math.floor(f[o] / 100 / 16) + ',' + Math.floor(-f[o + 1] / 100 / 16); let t = tiles.get(k); if (!t) tiles.set(k, t = []); t.push(o); }
  const head = [tiles.size], c = Array.from({length: 6}, () => []), q = (v, s) => Math.max(0, Math.min(65535, Math.round(v / s)));
  for (const [k, t] of tiles) { const [x, z] = k.split(',').map(Number); t.sort((p, r) => f[r + 6] * f[r + 5] - f[p + 6] * f[p + 5]); head.push(x, z, t.length); for (const o of t) { c[0].push(Math.min(63999, q(f[o] - x * T, .025))); c[1].push(Math.min(63999, q(-f[o + 1] - z * T, .025))); c[2].push(q(f[o + 2], .02)); c[3].push(q(f[o + 3], .02)); c[4].push(q(f[o + 4] + Math.PI, .0005)); c[5].push(q(f[o + 5], .01)); } }
  const hd = Buffer.from(new Int32Array(head).buffer); save('ink/boxes.pack.gz', Buffer.concat([hd, ...c.map(planes)])); }
for (const [a, b] of [['sf/landmarks.glb', 'landmarks'], ['ink/a-rover.glb', 'a-rover'], ['ink/a-cablecar.glb', 'a-cablecar'], ['models/auquara.glb', 'auquara']]) save(`ink/${b}.glb.gz`, Buffer.from(raw(a)));
