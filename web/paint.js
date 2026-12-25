// Follows drawing orders on a canvas. What they mean is written in `app/ink.blood`.
const MOVE = 1, LINE = 2, CURVE = 3, CLOSE = 4, FILL = 5, STROKE = 6, WRITE = 7, PICTURE = 8, HOLE = 9, PLAY = 10, CLIP = 11, UNCLIP = 12, CAMERA = 13, SLIDE = 14, KEEP = 15, COPY = 16;

export const FAMILIES = ['"Shantell Sans", cursive', "Nunito, sans-serif", '"JetBrains Mono", monospace'];
const decoder = new TextDecoder();

const colours = new Map();
function colour(c) {
  let text = colours.get(c);
  if (!text) {
    text = `rgb(${(c >> 16) & 255} ${(c >> 8) & 255} ${c & 255} / ${(c >>> 24) / 255})`;
    colours.set(c, text);
  }
  return text;
}

/// Makes steps from orders, with paths that the browser can draw again and again.
export function prepare(words) {
  const f = new Float32Array(words.buffer, words.byteOffset, words.length), steps = [];
  let path = new Path2D(), i = 0;
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  const seen = (x, y, by = 0) => {
    box[0] = Math.min(box[0], x - by); box[1] = Math.min(box[1], y - by);
    box[2] = Math.max(box[2], x + by); box[3] = Math.max(box[3], y + by);
  };
  while (i < words.length) {
    const op = words[i++];
    if (op === MOVE) { seen(f[i], f[i + 1]); path.moveTo(f[i++], f[i++]); }
    else if (op === LINE) { seen(f[i], f[i + 1]); path.lineTo(f[i++], f[i++]); }
    else if (op === CURVE) {
      seen(f[i], f[i + 1]); seen(f[i + 2], f[i + 3]); seen(f[i + 4], f[i + 5]);
      path.bezierCurveTo(f[i++], f[i++], f[i++], f[i++], f[i++], f[i++]);
    } else if (op === CLOSE) path.closePath();
    else if (op === FILL) { steps.push({ op, path, colour: colour(words[i++]) }); path = new Path2D(); }
    else if (op === STROKE) {
      steps.push({ op, path, colour: colour(words[i]), wide: f[i + 1], dash: f[i + 2] ? [f[i + 2], f[i + 3]] : [] });
      path = new Path2D(); i += 4;
    } else if (op === WRITE) {
      const long = words[i + 5], at = words.byteOffset + (i + 6) * 4;
      const text = decoder.decode(new Uint8Array(words.buffer, at, long));
      seen(f[i + 3], f[i + 4], f[i + 1]); seen(f[i + 3] + f[i + 1] * long, f[i + 4]);
      steps.push({ op, font: `${f[i + 1]}px ${FAMILIES[words[i]]}`, colour: colour(words[i + 2]), x: f[i + 3], y: f[i + 4], text });
      i += 6 + Math.ceil(long / 4);
    } else if (op === PICTURE) {
      seen(f[i], f[i + 1]); seen(f[i] + f[i + 2], f[i + 1] + f[i + 3]);
      steps.push({ op, x: f[i], y: f[i + 1], w: f[i + 2], h: f[i + 3], r: f[i + 4], image: words[i + 5], flips: words[i + 6] });
      i += 7;
    } else if (op === HOLE || op === CLIP) { steps.push({ op, x: f[i], y: f[i + 1], w: f[i + 2], h: f[i + 3] }); i += 4; }
    else if (op === PLAY) {
      steps.push({ op, i: words[i], key: words[i + 2] * 4294967296 + words[i + 1], x: f[i + 3], y: f[i + 4], angle: f[i + 5], opacity: f[i + 6] });
      i += 7;
    } else if (op === UNCLIP) steps.push({ op });
    else if (op === CAMERA) { steps.push({ op, zoom: f[i], x: f[i + 1], y: f[i + 2] }); i += 3; }
    else if (op === SLIDE) { steps.push({ op, k: 1, x: f[i], y: f[i + 1] }); i += 2; }
    else if (op === KEEP) steps.push({ op });
    else if (op === COPY) { steps.push({ op, k: f[i], x: f[i + 1], y: f[i + 2] }); i += 3; }
    else throw new Error(`unknown order ${op}`);
  }
  steps.box = box;
  return steps;
}

let layer, copy;
/// Draws steps. `shape` gives the steps of a shape, and `image` the picture with a number, or nothing while it loads.
export function play(ctx, steps, shape, image) {
  for (const s of steps) {
    if (s.op === FILL) { ctx.fillStyle = s.colour; ctx.fill(s.path); }
    else if (s.op === STROKE) {
      ctx.strokeStyle = s.colour; ctx.lineWidth = s.wide; ctx.setLineDash(s.dash); ctx.stroke(s.path);
    } else if (s.op === WRITE) {
      ctx.font = s.font; ctx.fillStyle = s.colour; ctx.fontKerning = "none"; ctx.textBaseline = "alphabetic";
      ctx.fillText(s.text, s.x, s.y);
    } else if (s.op === PLAY) playShape(ctx, s, shape(s.i, s.key), shape, image);
    else if (s.op === PICTURE) {
      const picture = image(s.image);
      ctx.save();
      if (s.r) { ctx.beginPath(); ctx.roundRect(s.x, s.y, s.w, s.h, s.r); ctx.clip(); }
      if (picture) {
        ctx.scale(s.flips & 1 ? -1 : 1, s.flips & 2 ? -1 : 1);
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(picture, s.x, s.y, s.w, s.h);
      } else { ctx.fillStyle = "rgb(128 128 128 / 0.2)"; ctx.fillRect(s.x, s.y, s.w, s.h); }
      ctx.restore();
    } else if (s.op === HOLE) {
      ctx.beginPath(); ctx.rect(-1e6, -1e6, 2e6, 2e6); ctx.rect(s.x, s.y, s.w, s.h); ctx.clip("evenodd");
    } else if (s.op === CLIP) { ctx.save(); ctx.beginPath(); ctx.rect(s.x, s.y, s.w, s.h); ctx.clip(); }
    else if (s.op === UNCLIP) ctx.restore();
    else if (s.op === KEEP) {
      const { width, height } = ctx.canvas;
      copy ??= document.createElement("canvas").getContext("2d", { alpha: false });
      if (copy.canvas.width !== width || copy.canvas.height !== height) { copy.canvas.width = width; copy.canvas.height = height; }
      copy.drawImage(ctx.canvas, 0, 0);
    } else if (s.op === SLIDE || s.op === COPY) {
      // Both are in pixels.
      const from = s.op === SLIDE ? ctx.canvas : copy.canvas;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = s.op === COPY;
      ctx.drawImage(from, s.x, s.y, from.width * s.k, from.height * s.k);
      ctx.restore();
    } else if (s.op === CAMERA) { ctx.scale(s.zoom, s.zoom); ctx.translate(-s.x, -s.y); }
  }
}

function playShape(ctx, s, steps, shape, image) {
  if (!steps.length) return;
  ctx.save();
  ctx.translate(s.x, s.y);
  if (s.angle) ctx.rotate(s.angle);
  if (s.opacity > 0.995 || steps.length === 1) {
    ctx.globalAlpha = s.opacity;
    play(ctx, steps, shape, image);
  } else {
    // Lines over a filling would show through each other, so the whole shape is drawn aside first.
    const t = ctx.getTransform(), b = steps.box, xs = [], ys = [];
    for (const [x, y] of [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]) { xs.push(t.a * x + t.c * y + t.e); ys.push(t.b * x + t.d * y + t.f); }
    const edge = 12 * Math.hypot(t.a, t.b);
    const x0 = Math.max(0, Math.floor(Math.min(...xs) - edge)), y0 = Math.max(0, Math.floor(Math.min(...ys) - edge));
    const x1 = Math.min(ctx.canvas.width, Math.ceil(Math.max(...xs) + edge)), y1 = Math.min(ctx.canvas.height, Math.ceil(Math.max(...ys) + edge));
    if (x1 > x0 && y1 > y0) {
      layer ??= document.createElement("canvas").getContext("2d");
      if (layer.canvas.width < x1 - x0 || layer.canvas.height < y1 - y0) {
        layer.canvas.width = Math.max(layer.canvas.width, x1 - x0); layer.canvas.height = Math.max(layer.canvas.height, y1 - y0);
      }
      layer.setTransform(1, 0, 0, 1, 0, 0);
      layer.clearRect(0, 0, x1 - x0, y1 - y0);
      layer.lineCap = layer.lineJoin = "round";
      layer.setTransform(t.a, t.b, t.c, t.d, t.e - x0, t.f - y0);
      layer.save();
      play(layer, steps, shape, image);
      layer.restore();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = s.opacity;
      ctx.drawImage(layer.canvas, 0, 0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
    }
  }
  ctx.restore();
}
