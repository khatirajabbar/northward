// A postcard of the day, at the very end: the two of you by the fire, and
// around it whoever you stopped for on the road — so nobody's is quite like
// anybody else's. It's yours to save as a picture, or send to someone.
//
// It's put together here from the forest's own art, pixel by pixel, on a
// canvas three times the art's size: the same picture on screen and in the file.
import { FLAGS } from '../services/progress.js';
import { auth } from '../services/auth.js';
import { play } from '../audio/sound.js';

const U = 3;                              // one art pixel, on the card
const W = 360, H = 206;                   // the card, in art pixels
const PIC = { x: 8, y: 8, w: 344, h: 160 };
const G = PIC.y + 138;                    // where the ground is in the picture
const INK = '#2b1b14', PENCIL = '#8a7a64', PAPER = '#f3ead2', EDGE = '#d9c9a3';
const DEPTH = 160;

// who comes to the fire: what they did it for, where they are, and how they're
// drawn: [sheet or picture, frame, x, feet y, turned to face right?]
const GUESTS = [
  { flag: FLAGS.stag, parts: [['stag', 0, 52, G + 2, true]] },
  { flag: FLAGS.goodbye, parts: [['horse', 0, 318, G + 1, false]] },
  { flag: FLAGS.fawn, parts: [['doe', 0, 272, G + 1, false], ['fawn', 0, 246, G + 3, false]] },
  { flag: FLAGS.owl, parts: [['tawny', 0, 98, G - 74, true], ['owlet', 0, 78, G - 70, true]] },
  { flag: FLAGS.bird, parts: [['bird', 3, 226, G - 62, false]] },
  { flag: FLAGS.fox, parts: [['fox-cub-sit', null, 112, G + 4, false]] },
  { flag: FLAGS.squirrel, parts: [['squirrel', 7, 288, G + 7, false]] },
  { flag: FLAGS.duckling, parts: [['duck', 0, 92, G + 13, true], ['duckling', 0, 110, G + 13, true], ['duckling', 1, 122, G + 14, true]] },
  { flag: FLAGS.turtle, parts: [['turtle', 3, 236, G + 14, false]] },
  { flag: FLAGS.bee, parts: [['daisy-tall', null, 224, G + 5, false], ['bee', 2, 227, G - 17, false]] },
  { flag: FLAGS.fish, parts: [['puddle', null, 34, G + 19, false], ['fish', 2, 34, G + 12, true]] }
];

export function drawPostcard(scene, { flags, cat, you, them, kindness, time }) {
  const canvas = document.createElement('canvas');
  canvas.width = W * U;
  canvas.height = H * U;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // a piece of the game's art, its feet at (x, y) in art pixels
  const put = (key, frame, x, y, right = false, size = U) => {
    const f = scene.textures.getFrame(key, frame ?? undefined);
    const w = f.cutWidth * size, h = f.cutHeight * size;
    ctx.save();
    ctx.translate(Math.round(x * U), Math.round(y * U));
    if (right) ctx.scale(-1, 1);
    ctx.drawImage(f.source.image, f.cutX, f.cutY, f.cutWidth, f.cutHeight, -Math.round(w / 2), -h, w, h);
    ctx.restore();
  };
  // part of one of the big pictures: from its (sx, sy), laid over the whole picture
  const lay = (key, sx, sy) => ctx.drawImage(scene.textures.get(key).getSourceImage(), sx, sy, PIC.w, PIC.h, PIC.x * U, PIC.y * U, PIC.w * U, PIC.h * U);
  const wash = (color, how = 'multiply') => {
    ctx.globalCompositeOperation = how;
    ctx.fillStyle = color;
    ctx.fillRect(PIC.x * U, PIC.y * U, PIC.w * U, PIC.h * U);
    ctx.globalCompositeOperation = 'source-over';
  };

  // ── the card ──
  ctx.fillStyle = EDGE;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = PAPER;
  ctx.fillRect(U, U, canvas.width - 2 * U, canvas.height - 2 * U);

  // ── the picture: the last of the sun behind the trees ──
  ctx.save();
  ctx.beginPath();
  ctx.rect(PIC.x * U, PIC.y * U, PIC.w * U, PIC.h * U);
  ctx.clip();
  lay('woods-dusk-warm', 0, 168);
  put('woods-sun', null, 300, G - 34);
  lay('woods-far', 60, 330 - (G - PIC.y));
  lay('woods-mid', 120, 330 - (G - PIC.y));
  wash('#e0a48c');
  put('woods-spruce-a', null, 24, G + 2);
  put('woods-spruce-b', null, 156, G + 2);
  put('woods-birch-b', null, 214, G + 2, true);
  put('woods-spruce-a', null, 346, G + 2, true);
  put('woods-spruce-c', null, 290, G + 2);
  put('woods-oak-a', null, 88, G + 3);
  for (let x = 0; x < PIC.w; x += 128) {
    const earth = scene.textures.get('woods-ground').getSourceImage(), blades = scene.textures.get('woods-fringe').getSourceImage();
    ctx.drawImage(earth, (PIC.x + x) * U, G * U, earth.width * U, earth.height * U);
    ctx.drawImage(blades, (PIC.x + x) * U, (G + 1 - blades.height) * U, blades.width * U, blades.height * U);
  }
  [[18, 'tuft-b'], [70, 'flower-white'], [138, 'tuft-c'], [204, 'flower-yellow'], [262, 'tuft-b'], [300, 'flower-pink'], [346, 'tuft-c']]
    .forEach(([x, key]) => put(`woods-${key}`, null, x, G + 2));

  // ── everyone ──
  const here = GUESTS.filter((g) => flags & g.flag).flatMap((g) => g.parts);
  here.filter(([, , , y]) => y <= G + 4).forEach(([key, ...at]) => put(`woods-${key}`, ...at));
  // the evening's gold over all of it, and then the fire, which has a light of its own
  wash('#f6cfa4');
  put('woods-fire-pit', null, 178, G + 5);
  put('woods-fire-logs', null, 178, G + 4);
  ctx.globalCompositeOperation = 'lighter';
  // (many faint rings, so it has no edge)
  for (let r = 66; r > 6; r -= 6) {
    ctx.fillStyle = 'rgba(255, 170, 80, 0.026)';
    for (let y = -r; y <= r; y++) {
      const half = Math.round(Math.sqrt(r * r - y * y));
      ctx.fillRect((178 - half) * U, (G - 10 + y) * U, half * 2 * U, U);
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  put('woods-campfire', 1, 178, G + 1);
  // (a traveler's frame has 4 empty pixels under the feet)
  const seated = (id, x) => put(`${id}-sit-sheet`, 27, x, G + 5 + (4 * 2) / U, false, 2);
  seated(them, 206);
  seated(you, 150);
  if (cat) put('woods-cat', 4, 130, G + 6, true);
  here.filter(([, , , y]) => y > G + 4).forEach(([key, ...at]) => put(`woods-${key}`, ...at));
  ctx.restore();

  // ── what's written on it ──
  const words = (str, x, y, color, size = 1, right = false) => write(scene, ctx, str, x, y, color, size, right);
  words('i followed the bird north.', 10, 174, INK, 1.5);
  const name = auth.isAuthenticated() ? `${auth.user.username} · ` : '';
  const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).toLowerCase();
  words(`${name}♥ ${kindness} · ${time} on the road · ${today}`, 10, 190, PENCIL);

  // the stamp: the bird itself, on a perforated edge
  const sx = W - 36, sy = 172, sw = 26, sh = 28;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(sx * U, sy * U, sw * U, sh * U);
  ctx.fillStyle = PAPER;
  for (let i = 1; i < sw; i += 3) { ctx.fillRect((sx + i) * U, sy * U, U, U); ctx.fillRect((sx + i) * U, (sy + sh - 1) * U, U, U); }
  for (let i = 1; i < sh; i += 3) { ctx.fillRect(sx * U, (sy + i) * U, U, U); ctx.fillRect((sx + sw - 1) * U, (sy + i) * U, U, U); }
  ctx.fillStyle = '#8fbccb';
  ctx.fillRect((sx + 3) * U, (sy + 3) * U, (sw - 6) * U, (sh - 6) * U);
  put('woods-bird', 3, sx + sw / 2, sy + 21, true);
  // where to find it, for whoever it's sent to
  if (!/^(localhost|127\.|192\.168\.|\[)/.test(window.location.host)) words(window.location.host, W - 42, 190, PENCIL, 1, true);
  return canvas;
}

// words in the game's own lettering, straight from its picture
function write(scene, ctx, str, x, y, color, size, fromRight) {
  const { data, texture, frame } = scene.cache.bitmapFont.get('px');
  const image = scene.textures.getFrame(texture, frame).source.image;
  const letters = [...str].map((ch) => data.chars[ch.codePointAt(0)] || data.chars[32]).filter(Boolean);
  const width = letters.reduce((w, l) => w + l.xAdvance, 0);
  const ink = document.createElement('canvas');
  ink.width = Math.max(1, width);
  ink.height = data.lineHeight + 4;
  const pen = ink.getContext('2d');
  let at = 0;
  letters.forEach((l) => {
    if (l.width && l.height) pen.drawImage(image, l.x, l.y, l.width, l.height, at + l.xOffset, l.yOffset, l.width, l.height);
    at += l.xAdvance;
  });
  pen.globalCompositeOperation = 'source-in';
  pen.fillStyle = color;
  pen.fillRect(0, 0, ink.width, ink.height);
  // (size 1.5 makes each letter pixel 4 or 5 across: keep it whole)
  const px = Math.round(size * 2);
  ctx.drawImage(ink, Math.round(x * U - (fromRight ? width * px : 0)), y * U, ink.width * px, ink.height * px);
}

// save it: to the photos or a friend on a phone (its own share sheet), as a
// file anywhere else. answers with what to say it did
async function keep(blob) {
  const file = new File([blob], 'northward.png', { type: 'image/png' });
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'sent';
    } catch (err) {
      if (err.name === 'AbortError') return null;         // changed their mind
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'northward.png';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  return 'saved';
}

export function showPostcard(scene, day, onClose) {
  const { W: SW, guide } = scene;
  const canvas = drawPostcard(scene, day);
  if (scene.textures.exists('postcard')) scene.textures.remove('postcard');
  scene.textures.addCanvas('postcard', canvas);

  guide.blocking = true;                  // (a phone's buttons step aside, as they do for a page)
  play(scene, 'ui-paper');
  const card = scene.add.image(SW / 2, 26 + canvas.height / 2, 'postcard').setScrollFactor(0).setDepth(DEPTH).setAlpha(0).setAngle(-3);
  const shadow = scene.add.rectangle(card.x + 6, card.y + 8, canvas.width, canvas.height, 0x0a0d14, 0.35).setScrollFactor(0).setDepth(DEPTH - 1).setAlpha(0).setAngle(-3);
  card.y += 40; shadow.y += 40;
  scene.tweens.add({ targets: [card, shadow], alpha: 1, duration: 420 });
  scene.tweens.add({ targets: [card, shadow], angle: 0, y: '-=40', duration: 620, ease: 'Back.out' });

  // under it: save the picture, or go on. (the words can be tapped too)
  const row = scene.add.container(0, 684).setScrollFactor(0).setDepth(DEPTH + 1).setAlpha(0);
  const choices = [['s', 'keep the picture', 's'], ['e', 'continue', 'e']];
  let x = 0;
  const parts = choices.map(([key, says, press]) => {
    const made = guide.keyRow([key], says, 2);
    made.parts.forEach((p) => { p.x += x; });
    const hit = scene.add.zone(x - 12, 0, made.width + 24, 56).setOrigin(0, 0.5).setScrollFactor(0).setInteractive({ useHandCursor: true });
    // (as the finger lifts, and at once: a phone only opens its share sheet for that)
    hit.on('pointerup', () => { if (!ready) return; if (press === 's') save(); else close(); });
    row.add([...made.parts, hit]);
    x += made.width + 44;
    return made.parts;
  });
  row.x = Math.round(SW / 2 - (x - 44) / 2);
  scene.tweens.add({ targets: row, alpha: 1, duration: 500, delay: 700 });

  let busy = false, closing = false, ready = false, picture = null;
  canvas.toBlob((blob) => { picture = blob; }, 'image/png');     // made now, so it's there the moment it's asked for
  const save = async () => {
    if (busy || closing || !picture) return;
    busy = true;
    const did = await keep(picture).catch((err) => { console.warn('could not save the postcard:', err.message); return 'couldn\'t save it'; });
    busy = false;
    if (did && !closing) { play(scene, 'ui-tick'); parts[0][1].setText(did); }
  };
  const close = () => {
    if (closing) return;
    closing = true;
    scene.input.keyboard.off('keydown-S', save);
    ['E', 'ENTER', 'SPACE'].forEach((k) => scene.input.keyboard.off(`keydown-${k}`, close));
    scene.tweens.add({ targets: [card, shadow, row], alpha: 0, duration: 320, onComplete: () => {
      [card, shadow, row].forEach((thing) => thing.destroy());
      guide.blocking = false;
      onClose();
    } });
  };
  // (a beat first, so the E that closed the page before doesn't close this too)
  scene.time.delayedCall(700, () => {
    ready = true;
    scene.input.keyboard.on('keydown-S', save);
    ['E', 'ENTER', 'SPACE'].forEach((k) => scene.input.keyboard.on(`keydown-${k}`, close));
  });
}
