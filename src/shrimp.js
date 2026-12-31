// The shrimp are cut from a photograph of a Qi Baishi painting (public/images/qi-baishi-shrimp.webp):
// the brushwork is his; the swimming is added here. Only the longest feelers are drawn in code.
const ink = alpha => `rgba(24,24,22,${Math.min(1, alpha)})`;
const FEELER = 22;

// For each whole shrimp: the outlines that enclose it, the middle of its body and its eyes,
// in the painting's own pixels (1008 wide).
const CUTS = [
  {middle: [665, 345], eyes: [598, 372], shapes: [
    '560,372 590,345 640,330 670,308 700,262 715,235 765,205 803,168 814,172 797,200 840,238 832,247 775,228 745,252 724,290 720,335 702,366 662,390 630,420 614,418 598,396 562,386',
    '503,452 514,447 556,466 600,470 700,414 662,390 678,382 722,420 712,432 606,482 548,482',
    '453,446 468,418 505,365 532,342 610,268 624,274 618,335 603,338 607,292 542,358 486,430 462,452']},
  {middle: [150, 255], eyes: [92, 305], shapes: [
    '146,205 164,140 262,60 274,72 262,96 303,110 302,127 240,122 214,160 208,232 192,286 160,332 112,347 72,335 62,300 80,278 122,232',
    '2,292 28,262 112,186 124,192 72,252 36,300 20,385 2,382',
    '150,318 188,300 150,372 118,426 40,450 10,444 14,430 96,416 138,344']},
  {middle: [405, 372], eyes: [325, 385], shapes: [
    '290,372 330,352 402,354 440,318 470,302 530,296 580,290 582,303 557,318 572,366 556,374 524,336 478,334 457,350 450,396 420,414 360,418 306,414 290,404 318,390',
    '202,440 216,434 256,466 294,490 402,480 352,414 372,406 418,480 414,494 292,503 248,480']},
  {middle: [325, 305], eyes: [240, 322], shapes: [
    '194,322 232,293 300,284 362,256 386,224 440,212 502,204 505,216 472,232 500,262 500,277 478,274 453,240 407,250 388,298 372,326 322,346 278,372 250,364 214,347 194,340',
    '160,328 172,292 206,260 312,226 318,238 214,273 186,308 170,334', '312,354 372,326 418,296 428,306 382,338 322,368']}
];
const sprites = [];

// Lift the ink off the paper: the darker the pixel, the more solid it is.
function cut(image, {shapes, middle, eyes}){
  const scale = image.width / 1008;
  const outlines = shapes.map(text => text.split(' ').map(pair => pair.split(',').map(Number)));
  const xs = outlines.flat().map(p => p[0]), ys = outlines.flat().map(p => p[1]);
  const left = Math.min(...xs), top = Math.min(...ys);
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil((Math.max(...xs) - left) * scale); canvas.height = Math.ceil((Math.max(...ys) - top) * scale);
  const c = canvas.getContext('2d', {willReadFrequently: true});
  c.fillStyle = '#000';
  for (const outline of outlines) {
    c.beginPath();
    outline.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo']((x - left) * scale, (y - top) * scale));
    c.fill();
  }
  c.globalCompositeOperation = 'source-in';
  c.drawImage(image, -left * scale, -top * scale);
  const data = c.getImageData(0, 0, canvas.width, canvas.height), px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    const grey = .2126 * px[i] + .7152 * px[i + 1] + .0722 * px[i + 2];
    const depth = Math.min(1, Math.max(0, (228 - grey) / 205));
    px[i] = 20; px[i + 1] = 20; px[i + 2] = 18;
    px[i + 3] = px[i + 3] * depth;
  }
  c.putImageData(data, 0, 0);
  const at = ([x, y]) => [(x - left) * scale, (y - top) * scale];
  const bent = document.createElement('canvas');
  bent.width = canvas.width; bent.height = canvas.height + 40;
  const [mx, my] = at(middle), [ex, ey] = at(eyes);
  return {still: canvas, bent, middle: [mx, my + 20], nose: [(ex - mx) / scale, (ey - my) / scale], scale};
}

// `anew` cuts them out again, when the browser took the pictures back.
export async function loadShrimp(anew = false){
  if (sprites.length && !anew) return;
  const image = new Image();
  image.src = '/images/qi-baishi-shrimp.webp';
  await image.decode();
  if (!sprites.length || anew) sprites.splice(0, sprites.length, ...CUTS.map(spec => cut(image, spec)));
}

export function createShrimp({x, y, size, heading = Math.PI, tone = 1, which = 0}){
  const shrimp = {x, y, size, heading, tone, which, speed: 0, side: Math.cos(heading) > 0 ? 1 : -1, phase: Math.random() * 9,
    wait: Math.random() * 1.5, clock: Math.random() * 60, seed: Math.random() * 9, kick: 0, energy: 0, hovering: false, feelers: []};
  for (const way of [-1, 1]) shrimp.feelers.push({way, points: Array.from({length: FEELER}, () => ({x, y}))});
  return shrimp;
}

// Shrimp move in fits: a flick, a glide, then a wait of no fixed length. Returns true on a flick.
export function stir(s, delta){
  s.wait -= delta; s.clock += delta;
  const flicked = s.wait <= 0;
  if (flicked) { s.wait = .5 + Math.random() ** 2 * 2.8; s.kick = .35 + Math.random() * .65; }
  s.kick *= Math.exp(-delta * 1.8);
  s.energy += (s.kick - s.energy) * Math.min(1, delta * 6);
  s.phase += delta * (1 + s.energy * 4);
  return flicked;
}

// A slow, never-quite-repeating wander between about -1 and 1.
export const meander = s => Math.sin(s.clock * 1.3 + s.seed) * .6 + Math.sin(s.clock * 3.1 + s.seed * 2.7) * .4;

// Turn towards a point and swim there, no faster than `fastest` pixels a second.
export function steer(s, target, delta, fastest, turnRate = 2.4, rest){
  const dx = target.x - s.x, dy = target.y - s.y, far = Math.hypot(dx, dy);
  // Near enough, it can settle facing `rest` and not circle the spot.
  const settled = rest !== undefined && far < s.size * .7;
  if (settled || far > s.size * .15) {
    // Weave on the way there, less as it gets close.
    const weave = meander(s) * .8 * Math.min(1, far / (s.size * 5));
    let turn = (settled ? rest : Math.atan2(dy, dx) + weave) - s.heading;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    s.heading += Math.max(-turnRate * delta, Math.min(turnRate * delta, turn));
  }
  s.hovering = false;
  stir(s, delta);
  const push = .82 + .45 * s.energy;
  const wanted = Math.min(fastest, far * 1.4) * (settled ? .15 : push);
  s.speed += (wanted - s.speed) * Math.min(1, delta * 3);
  s.x += Math.cos(s.heading) * s.speed * delta;
  s.y += Math.sin(s.heading) * s.speed * delta;
  s.phase += delta * Math.min(3, s.speed / s.size * 3);
}

// Each long feeler follows one flowing curve (out ahead, then swept back); the far end lags,
// so it trails as the shrimp turns.
function feelers(c, s, delta, nose){
  const L = s.size, cos = Math.cos(s.heading), sin = Math.sin(s.heading);
  const rootX = nose[0], rootY = nose[1];
  const bezier = (u, a, b, d, e) => (1 - u) ** 3 * a + 3 * (1 - u) ** 2 * u * b + 3 * (1 - u) * u * u * d + u ** 3 * e;
  for (const {way, points} of s.feelers) {
    for (let i = 0; i < points.length; i++) {
      const u = i / (points.length - 1), wave = Math.sin(s.phase * .8 - u * 5 + way) * (.018 + .025 * s.energy) * u;
      const ahead = bezier(u, 0, .8, .55, way < 0 ? -.55 : -.2) * L, out = way * (bezier(u, 0, .04, way < 0 ? .5 : .34, way < 0 ? .3 : .48) + wave) * L;
      const x = rootX + cos * ahead - sin * out, y = rootY + sin * ahead + cos * out;
      const ease = i ? Math.min(1, delta * (14 - 11 * u)) : 1;
      points[i].x += (x - points[i].x) * ease; points[i].y += (y - points[i].y) * ease;
      // Trail, but never stretch out into long lines.
      const lag = Math.hypot(x - points[i].x, y - points[i].y), most = L * .22;
      if (lag > most) { points[i].x = x - (x - points[i].x) * most / lag; points[i].y = y - (y - points[i].y) * most / lag; }
    }
    c.beginPath(); c.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length - 1; i++)
      c.quadraticCurveTo(points[i].x, points[i].y, (points[i].x + points[i + 1].x) / 2, (points[i].y + points[i + 1].y) / 2);
    c.lineWidth = Math.max(.55, L * .0026); c.strokeStyle = ink(.6); c.stroke();
  }
}

export function drawShrimp(c, s, delta){
  const sprite = sprites[s.which];
  if (!sprite) return;
  // Painted facing left. Heading right, it is mirrored so its back stays uppermost.
  const facing = Math.cos(s.heading);
  if (Math.abs(facing) > .35) s.side = facing > 0 ? 1 : -1;
  const turn = s.side < 0 ? s.heading - Math.PI : s.heading, mirror = s.side < 0 ? 1 : -1;
  const unit = s.size * 1.2 / 330;  // screen pixels to one pixel of the painting
  const [nx, ny] = [sprite.nose[0] * unit * mirror, sprite.nose[1] * unit];
  const nose = [s.x + nx * Math.cos(turn) - ny * Math.sin(turn), s.y + nx * Math.sin(turn) + ny * Math.cos(turn)];
  c.lineCap = 'round'; c.lineJoin = 'round';
  feelers(c, s, delta, nose);

  // The tail flexes: the painting is redrawn in narrow upright slices, each a touch higher or lower.
  const {still, bent} = sprite, b = bent.getContext('2d'), slice = 5;
  b.clearRect(0, 0, bent.width, bent.height);
  for (let x = 0; x < still.width; x += slice) {
    const u = x / still.width, wide = Math.min(slice, still.width - x);
    const tail = Math.max(0, u - .42) ** 1.5 * (7 + 17 * s.energy), claws = Math.max(0, .3 - u) * (3 + 5 * s.energy);
    const dy = Math.round(Math.sin(s.phase * 1.35 - u * 2.6) * tail + (Math.sin(s.phase * .9) * .7 + Math.sin(s.phase * 2.17) * .3) * claws);
    b.drawImage(still, x, 0, wide, still.height, x, 20 + dy, wide, still.height);
  }
  c.save();
  c.translate(s.x, s.y); c.rotate(turn);
  c.scale(mirror * unit / sprite.scale, unit / sprite.scale);
  c.drawImage(bent, -sprite.middle[0], -sprite.middle[1]);
  c.restore();
}
