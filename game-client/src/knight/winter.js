// Winter, for Hjalmar's road: the forest's own pictures (tools/forest-art.mjs)
// made over in code, once, the first time his road is walked. Snow settles
// along the top of everything (every upper edge of a branch, a stump, a
// trunk gets a line of white, and a second, softer one where there's room),
// and everything else goes over to the cold blues of a snowy night, more so
// the further off it is, the way distance looks through falling snow.
//
// The snow on the ground is drawn here too, in the same art pixels (shown at
// 2x like the rest): a blanket lumpy along its top edge, the field of it
// below, and drifts to heap against the trees.

const SNOW = [238, 244, 250];        // fresh snow catching the moon
const SNOW_SOFT = [214, 226, 238];   // the second line down, in a little shadow

// `key` (a loaded picture) under snow, as a new picture: `${key}-winter`.
// `toward` and `amount`: the colour everything that isn't snow goes toward,
// and how far (0 none, 1 all the way)
export function wintry(scene, key, { toward = [24, 36, 54], amount = 0.4 } = {}) {
  const out = `${key}-winter`;
  if (scene.textures.exists(out)) return out;
  const source = scene.textures.get(key).getSourceImage();
  const w = source.width, h = source.height;
  const canvas = scene.textures.createCanvas(out, w, h);
  const ctx = canvas.getContext();
  ctx.drawImage(source, 0, 0);
  const image = ctx.getImageData(0, 0, w, h);
  const d = image.data;
  const alpha = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) alpha[i] = d[i * 4 + 3];
  const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && alpha[y * w + x] > 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!solid(x, y)) continue;
      const i = (y * w + x) * 4;
      let colour;
      if (!solid(x, y - 1)) colour = SNOW;                                            // the top of something: snow on it
      else if (!solid(x, y - 2) && solid(x - 1, y) && solid(x + 1, y)) colour = SNOW_SOFT;   // and a little more, where it's wide enough to lie
      if (colour) {
        d[i] = colour[0]; d[i + 1] = colour[1]; d[i + 2] = colour[2];
      } else {
        d[i] = Math.round(d[i] + (toward[0] - d[i]) * amount);
        d[i + 1] = Math.round(d[i + 1] + (toward[1] - d[i + 1]) * amount);
        d[i + 2] = Math.round(d[i + 2] + (toward[2] - d[i + 2]) * amount);
      }
    }
  }
  ctx.putImageData(image, 0, 0);
  canvas.refresh();
  return out;
}

// a clump of young spruces deep in snow, that the animals go off into: drawn
// in front of them, so they're simply gone in among it (tools/winter-art.mjs)
export function youngSpruces(scene, x, which = 'a', flip = false) {
  return scene.add.image(x, scene.groundY + 8, `woods-snow-spruces-${which}`).setOrigin(0.5, 1).setScale(2).setDepth(9.4).setFlipX(flip);
}

// the snow on the ground: its lumpy top edge, the field of it, drifts
export function snowTextures(scene) {
  if (scene.textures.exists('knight-snow')) return;
  const px = (c, x, y, colour) => { c.fillStyle = colour; c.fillRect(x, y, 1, 1); };

  // the blanket's top edge, lumpy, a lit line along the top
  const W = 32, H = 10;
  const edge = scene.textures.createCanvas('knight-snow', W, H);
  const e = edge.getContext();
  const tops = [1, 1, 0, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 1, 1, 1, 2, 2, 2, 1, 0, 0, 0, 1, 2, 2, 1, 1, 0, 1, 1, 2];
  for (let x = 0; x < W; x++) {
    for (let y = tops[x]; y < H; y++) px(e, x, y, y === tops[x] ? '#f6f9fc' : '#e3ebf3');
  }
  edge.refresh();

  // the field of snow below it: a little uneven, blue in its hollows, glittering here and there
  const FW = 48, FH = 32;
  const field = scene.textures.createCanvas('knight-snowfield', FW, FH);
  const f = field.getContext();
  for (let y = 0; y < FH; y++) {
    for (let x = 0; x < FW; x++) {
      const n = Math.sin(x * 0.9 + y * 0.35) + Math.sin(x * 0.23 - y * 1.1) + Math.sin((x + y) * 0.61);
      const deep = Math.min(y, (FH - y) * 1.6) / FH + 0.3;   // a touch bluer in the middle of it, fading in and out (it's laid again and again)
      px(f, x, y, n > 1.6 ? '#d2dde9' : n < -1.9 ? '#eef3f8' : deep + ((x * 5 + y * 3) % 8) / 16 > 0.86 ? '#d9e3ee' : '#e3ebf3');
    }
  }
  [[5, 3], [17, 9], [29, 4], [41, 12], [11, 19], [36, 24], [23, 28], [2, 26]].forEach(([x, y]) => px(f, x, y, '#ffffff'));
  field.refresh();

  // the print of a boot in it: the hollow, the lit edge of the snow pushed up beside it
  const boot = scene.textures.createCanvas('knight-print', 6, 3);
  const b = boot.getContext();
  [[1, 0], [2, 0], [4, 0]].forEach(([x, y]) => px(b, x, y, '#8fa3ba'));
  [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1]].forEach(([x, y]) => px(b, x, y, x === 3 ? '#b4c4d6' : '#7f94ad'));
  [[1, 2], [2, 2], [4, 2]].forEach(([x, y]) => px(b, x, y, '#f6f9fc'));
  boot.refresh();

  // a drift heaped against something
  const DW = 30, DH = 8;
  const drift = scene.textures.createCanvas('knight-drift', DW, DH);
  const d = drift.getContext();
  for (let x = 0; x < DW; x++) {
    const t = (x - DW / 2) / (DW / 2);
    const top = Math.round(DH - 1 - (DH - 1) * Math.max(0, 1 - t * t) ** 0.7);
    for (let y = top; y < DH; y++) px(d, x, y, y === top ? '#f6f9fc' : y >= DH - 2 ? '#d6e0ea' : '#e6edf4');
  }
  drift.refresh();
}
