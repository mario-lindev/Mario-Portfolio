// The name gathers in the shrimp's wake: fine grains of ink drift a short way onto the very
// pixels of the real lettering, right to left, so the text is in its own font and place from
// the first grain. Then the real text takes over, unseen.
const START = .9, SWEEP = .8, TRAVEL = .9, SPREAD = 90;

export default function inkName(element, play){
  if (!element) return {draw(){}, stop(){}};
  const formed = () => element.classList.add('is-formed');
  if (!play) { formed(); return {draw(){}, stop(){}}; }
  let grains = null, age = 0, stopped = false, ready = false, sheet, pen, image, pixels, ink;
  const style = getComputedStyle(element), font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;

  document.fonts.load(font).catch(() => {}).then(() => { ready = !stopped; });
  // Measured when first drawn: a hidden screen has no size to measure.
  const gather = () => {
    const box = element.getBoundingClientRect();
    if (!box.width) return;
    const ratio = Math.min(devicePixelRatio, 2);
    const w = Math.ceil(box.width * ratio), h = Math.ceil(box.height * ratio), margin = Math.ceil(SPREAD * ratio);
    const text = document.createElement('canvas');
    text.width = w; text.height = h;
    const c = text.getContext('2d', {willReadFrequently: true});
    c.scale(ratio, ratio); c.font = font;
    // Set the baseline where the page sets it.
    const size = c.measureText(element.textContent), up = size.fontBoundingBoxAscent, down = size.fontBoundingBoxDescent;
    c.fillText(element.textContent, 0, (box.height - up - down) / 2 + up);
    const data = c.getImageData(0, 0, w, h).data;
    grains = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const alpha = data[(y * w + x) * 4 + 3];
      if (alpha < 16) continue;
      const far = (.25 + Math.random() * .75) * SPREAD * ratio, turn = (Math.random() - .5) * 1.9;
      grains.push({x: x + margin, y: y + margin, alpha, dx: Math.cos(turn) * far, dy: Math.sin(turn) * far * .7,
        wait: START + (1 - x / w) * SWEEP + Math.random() * .2});
    }
    sheet = document.createElement('canvas');
    sheet.width = w + margin * 2; sheet.height = h + margin * 2;
    pen = sheet.getContext('2d');
    image = pen.createImageData(sheet.width, sheet.height);
    pixels = new Uint32Array(image.data.buffer);
    ink = {margin: SPREAD, ratio};
    ready = false;
  };

  return {
    draw(ctx, delta){
      if (ready) gather();
      if (!grains) return;
      age += delta;
      const end = START + SWEEP + TRAVEL + .2;
      if (age > end) formed();
      const fade = 1 - Math.min(1, Math.max(0, (age - end) / .3));
      if (!fade) { grains = null; return; }
      const {width, height} = sheet;
      pixels.fill(0);
      for (const g of grains) {
        const u = Math.min(1, (age - g.wait) / TRAVEL);
        if (u <= 0) continue;
        const left = (1 - u) ** 3;
        const x = Math.round(g.x + g.dx * left), y = Math.round(g.y + g.dy * left);
        // Ink #161615, little-endian, with the lettering's own softness at each pixel.
        const colour = ((g.alpha * Math.min(1, u * 2.5) | 0) << 24 | 0x151616) >>> 0;
        const wide = u < .8 ? 2 : 1;
        for (let b = 0; b < wide; b++) for (let a = 0; a < wide; a++)
          if (x + a >= 0 && x + a < width && y + b >= 0 && y + b < height) pixels[(y + b) * width + x + a] = colour;
      }
      pen.putImageData(image, 0, 0);
      const box = element.getBoundingClientRect();
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.drawImage(sheet, box.left - ink.margin, box.top - ink.margin, width / ink.ratio, height / ink.ratio);
      ctx.restore();
    },
    stop(){ stopped = true; grains = null; }
  };
}
