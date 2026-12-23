// The animals of the forest, drawn as sprite sheets: the horse and its herd,
// the cat, the rabbits and the small brown bird (and, for Hjalmar's road,
// the fox in the ice and the bullfinches in the storm).
//
// Like the fox cub, every animal faces LEFT and is shown at 2x. Each function
// returns one image with its frames side by side; FRAMES at the bottom says
// which frame is which, and the scenes mirror those numbers in their animations.
import { Img, mix, outlined, sheet, limb } from './pixel.mjs';
import { C } from './palette.mjs';

const EYE = 0x17110d;

// ── the horse ──
//
// one drawing with a pose: how far the head is lowered (0 up … 1 grazing),
// where each hoof is, and which way the tail hangs. the walk is that drawing
// with the hooves taken through a four-beat stride.

const COATS = {
  // your horse: a chestnut with a blaze and one white sock
  chestnut: { body: [0x6b452a, 0x8f5f38, 0xae7c4a], hair: 0x3a2418, hoof: 0x2b1b14, blaze: 0xf3e7d2, sock: 0xf3e7d2 },
  grey: { body: [0x7b7f84, 0xa3a7aa, 0xc6c9c8], hair: 0xe8e4d8, hoof: 0x3a3d42, blaze: null, sock: null },
  dark: { body: [0x2e211b, 0x453024, 0x5c4132], hair: 0x17110d, hoof: 0x17110d, blaze: 0xf3e7d2, sock: null },
  foal: { body: [0x9c7647, 0xc29a62, 0xddbb85], hair: 0x6b452a, hoof: 0x4a2f1e, blaze: 0xf7efd9, sock: 0xf7efd9 }
};

// the grown horse and the foal are the same animal at two sets of measurements
const BUILDS = {
  horse: { w: 60, h: 40, cx: 30, back: 13, barrelRx: 12, barrelRy: 6, leg: 15, foreX: -10, hindX: 10,
           neck: 12, neckW: 8, head: 11, headW: 6, tail: 15, upper: 3 },
  foal: { w: 40, h: 30, cx: 20, back: 11, barrelRx: 7.5, barrelRy: 4, leg: 12, foreX: -6, hindX: 6,
          neck: 7, neckW: 5.4, head: 8, headW: 5, tail: 8, upper: 2 }
};

function drawHorse(coat, build, pose = {}) {
  const { headDrop = 0, hooves = [], tail = 0, bob = 0, ear = 0, chew = 0 } = pose;
  const B = build, [dk, md, lt] = coat.body;
  const ground = B.h - 1;
  const top = B.back + bob;                       // y of the line of the back
  const mid = top + B.barrelRy;                   // middle of the barrel
  const hipY = mid + B.barrelRy - 2;              // where the legs leave the body

  return outlined(B.w, B.h, (g) => {
    // one leg: hip → knee → hoof. `hoof` is [dx, lift] from standing square.
    // a foreleg lifts by folding its knee forward, a hind leg by folding the hock back
    const R = Math.round;
    const leg = (hipX, hoof = [0, 0], isFore, tone, sock) => {
      const [dx, lift] = hoof;
      const fx = hipX + dx + (isFore ? 0 : 1), fy = ground - lift;
      const kx = (hipX + fx) / 2 + (isFore ? -lift * 1.1 : 1.4 + lift * 0.7), ky = (hipY + fy) / 2;
      limb(g, R(hipX) - 1, hipY - 1, R(kx) - 1, R(ky), B.upper, tone);       // forearm / thigh
      limb(g, R(kx), R(ky), R(fx), fy - 2, 2, tone);                         // cannon
      if (sock) g.rect(R(fx), fy - 4, 2, 3, sock);
      g.rect(R(fx) - 1, fy - 1, 3, 2, coat.hoof);
    };
    const fore = B.cx + B.foreX, hind = B.cx + B.hindX;

    // far side first, in shadow
    leg(fore + 3, hooves[2], true, dk);
    leg(hind + 2, hooves[3], false, dk);

    // tail: out from the top of the rump, then hanging
    const tx = hind + B.barrelRx * 0.42, ty = top + 2;
    g.rect(R(tx), ty, 4, 2, coat.hair);
    for (let k = 0; k <= B.tail; k++) {
      const t = k / B.tail;
      const x = R(tx + 3 + Math.sin(t * Math.PI * 0.5) * 2 + Math.sin(t * Math.PI * 0.9) * tail * 2);
      g.rect(x, ty + 1 + k, t > 0.2 && t < 0.85 ? 3 : 2, 1, coat.hair);
    }

    // barrel, with a deep chest and a round rump
    g.ellipse(B.cx, mid, B.barrelRx, B.barrelRy, md);
    g.ellipse(fore + 1, mid + 0.5, B.barrelRx * 0.42, B.barrelRy + 0.5, md);
    g.ellipse(hind, mid - 0.5, B.barrelRx * 0.5, B.barrelRy + 0.6, md);
    g.ellipse(B.cx + 1, mid + B.barrelRy * 0.62, B.barrelRx * 0.8, B.barrelRy * 0.36, dk);     // belly in shade
    g.ellipse(B.cx, top + 1.6, B.barrelRx * 0.78, 1.2, lt);                                    // light along the back
    g.ellipse(hind + 1, mid - B.barrelRy * 0.35, B.barrelRx * 0.26, B.barrelRy * 0.4, lt);     // and on the rump

    // near legs over the body
    leg(fore, hooves[0], true, md, coat.sock);
    leg(hind, hooves[1], false, md);

    // neck: from the shoulder up to the poll, or down to the grass.
    // d runs along the neck, n points to its crest (where the mane grows)
    const th = (60 - headDrop * 105) * Math.PI / 180;
    const d = [-Math.cos(th), -Math.sin(th)], n = [-d[1], d[0]];
    const len = B.neck * (1 + headDrop * 0.2);
    const withers = [fore + B.neckW * 0.75, top + 1], chest = [fore - 2, mid + 1];
    const poll = [fore + 2 + d[0] * len, top + 2 + d[1] * len];
    const w1 = B.neckW / 2 - 1;
    g.poly([withers, chest, [poll[0] - n[0] * w1, poll[1] - n[1] * w1], [poll[0] + n[0] * w1, poll[1] + n[1] * w1]], md);

    // head: a wedge from the poll down to the muzzle. h runs along the face,
    // m points out of the forehead
    const ph = (50 + headDrop * 22) * Math.PI / 180;
    const h = [-Math.cos(ph), Math.sin(ph)], m = [-h[1], h[0]];
    const at = (along, out) => [poll[0] + h[0] * along + m[0] * out, poll[1] + h[1] * along + m[1] * out + (along > B.head * 0.6 ? chew : 0)];
    const cheek = B.headW / 2, nose = B.headW / 2 - 0.8;
    g.poly([at(-1, cheek), at(-1, -cheek), at(B.head, -nose), at(B.head, nose)], md);
    g.ellipse(...at(1.5, 0), cheek + 0.5, cheek + 0.5, md);                                   // the round of the cheek
    g.ellipse(...at(B.head - 1, 0), nose + 0.6, nose + 0.6, mix(md, dk, 0.55));                // soft dark muzzle
    if (coat.blaze) g.line(...at(1, cheek - 0.2), ...at(B.head - 2.5, nose), coat.blaze);
    const eye = at(2.6, 0.6), nostril = at(B.head - 0.8, 0.9);
    g.put(Math.round(eye[0]), Math.round(eye[1]), EYE);
    g.put(Math.round(nostril[0]), Math.round(nostril[1]), EYE);

    // an ear, the forelock, and the mane down the crest of the neck
    const eb = at(-0.5, cheek - 0.6);
    const ev = [-h[0] * 0.8 + m[0] * 0.6 + (ear ? 0.5 : 0), -h[1] * 0.8 + m[1] * 0.6];
    g.poly([[eb[0] - 1, eb[1] + 1], [eb[0] + 1.6, eb[1] + 1], [eb[0] + ev[0] * 3.6, eb[1] + ev[1] * 3.6]], md);
    g.put(Math.round(eb[0] + ev[0] * 1.6), Math.round(eb[1] + ev[1] * 1.6), dk);
    const crest = [poll[0] + n[0] * w1, poll[1] + n[1] * w1];
    const steps = Math.ceil(len) + 2;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      g.rect(Math.round(crest[0] + (withers[0] - crest[0]) * t), Math.round(crest[1] + (withers[1] - 1 - crest[1]) * t), 2, 2, coat.hair);
    }
    const fl = at(0.6, cheek);
    g.rect(Math.round(fl[0]), Math.round(fl[1]), 2, 2, coat.hair);
  }, C.ink);
}

// hoof positions through one stride. the order is near-fore, near-hind,
// far-fore, far-hind; each is [dx, lift] from standing square.
function stride(phase, reach, lift) {
  const one = (offset) => {
    const p = (phase + offset) % 1;
    if (p < 0.6) return [Math.round(-reach + (p / 0.6) * reach * 2), 0];                  // on the ground, sliding back
    const s = (p - 0.6) / 0.4;                                                             // in the air, swinging forward
    return [Math.round(reach - s * reach * 2), Math.max(1, Math.round(Math.sin(s * Math.PI) * lift))];
  };
  return [one(0.25), one(0), one(0.75), one(0.5)];
}

function horseFrames(coat, build) {
  const reach = build === BUILDS.foal ? 3 : 4, lift = build === BUILDS.foal ? 2 : 3;
  const frames = [
    drawHorse(coat, build, {}),                                       // 0 standing
    drawHorse(coat, build, { tail: 1 }),                              // 1   tail swings
    drawHorse(coat, build, { bob: 1 }),                               // 2   a breath
    drawHorse(coat, build, { ear: 1, tail: -1 })                      // 3   an ear turns
  ];
  for (let i = 0; i < 8; i++) {                                       // 4-11 walking
    frames.push(drawHorse(coat, build, { hooves: stride(i / 8, reach, lift), bob: i % 4 === 1 ? 1 : 0,
      tail: Math.sin((i / 8) * Math.PI * 2), headDrop: 0.04 + (i % 4 < 2 ? 0.03 : 0) }));
  }
  frames.push(drawHorse(coat, build, { headDrop: 1 }));               // 12 grazing
  frames.push(drawHorse(coat, build, { headDrop: 1, chew: -1, tail: 1 }));   // 13   chewing
  frames.push(drawHorse(coat, build, { headDrop: 0.45 }));            // 14 reaching for a carrot
  frames.push(drawHorse(coat, build, { headDrop: 0.45, chew: 1, ear: 1 })); // 15   eating it
  return sheet(frames, build.w + 2, build.h + 2);
}

export const horse = (coat) => horseFrames(COATS[coat], BUILDS.horse);
export const foal = () => horseFrames(COATS.foal, BUILDS.foal);
// how high the rider sits: art pixels from the hooves up to the horse's back
export const HORSE_BACK = BUILDS.horse.h - BUILDS.horse.back;

// ── deer: the doe and her fawn ──
//
// slighter than the horse in every line — thin legs, a small head on a slim
// neck, big ears, a flick of a tail with white under it. the fawn still has
// its spots.

const DEER = {
  doe: { body: [0x7d5535, 0xa87646, 0xc9995f], belly: 0xead9b8, hoof: 0x2b1b14, spots: false },
  fawn: { body: [0x8c6038, 0xb9844c, 0xd6a568], belly: 0xf0e2c4, hoof: 0x3a2418, spots: true }
};
DEER.far = DEER.doe;            // the doe a long way off between the trees: the same animal, small
const DEER_BUILD = {
  doe: { w: 48, h: 37, cx: 26, back: 14, rx: 10, ry: 4.6, foreX: -8, hindX: 8, neck: 11, neckW: 5, head: 8, headW: 4.6, ear: 5 },
  fawn: { w: 32, h: 26, cx: 17, back: 11, rx: 6.2, ry: 3.2, foreX: -5, hindX: 5, neck: 6, neckW: 4, head: 6, headW: 4.2, ear: 4 },
  far: { w: 28, h: 21, cx: 15, back: 8, rx: 5.6, ry: 2.5, foreX: -4.5, hindX: 4.5, neck: 6, neckW: 3, head: 4.6, headW: 3, ear: 3 }
};

function drawDeer(kind, pose = {}) {
  const { headDrop = 0, hooves = [], bob = 0, ear = 0, tail = 0 } = pose;
  const coat = DEER[kind], B = DEER_BUILD[kind], [dk, md, lt] = coat.body;
  const ground = B.h - 1, top = B.back + bob, mid = top + B.ry, hipY = mid + B.ry - 1;
  const R = Math.round;
  return outlined(B.w, B.h, (g) => {
    // a leg: slim, with a knee that folds forward (fore) or a hock that folds back (hind)
    const leg = (hipX, hoof = [0, 0], isFore, tone) => {
      const [dx, lift] = hoof;
      const fx = hipX + dx + (isFore ? 0 : 1), fy = ground - lift;
      const kx = (hipX + fx) / 2 + (isFore ? -lift * 0.9 : 1.2 + lift * 0.6), ky = (hipY + fy) / 2;
      limb(g, R(hipX) - 1, hipY - 1, R(kx) - 1, R(ky), 2, tone);
      g.line(R(kx), R(ky), R(fx), fy - 1, tone);
      g.rect(R(fx) - 1, fy, 2, 1, coat.hoof);
    };
    const fore = B.cx + B.foreX, hind = B.cx + B.hindX;
    leg(fore + 2, hooves[2], true, dk);
    leg(hind + 2, hooves[3], false, dk);

    // the tail: dark on top, white beneath — up like a flag when it's alarmed
    const tx = hind + B.rx * 0.55, ty = top + 1;
    if (tail) { g.rect(R(tx), ty - 3, 2, 4, 0xf7efd9); g.put(R(tx), ty - 3, dk); } else { g.rect(R(tx), ty, 2, 3, dk); g.put(R(tx) + 1, ty + 2, 0xf7efd9); }

    g.ellipse(B.cx, mid, B.rx, B.ry, md);
    g.ellipse(fore + 1, mid + 0.3, B.rx * 0.4, B.ry + 0.4, md);                            // chest
    g.ellipse(hind, mid - 0.4, B.rx * 0.46, B.ry + 0.5, md);                               // rump
    g.ellipse(B.cx + 0.5, mid + B.ry * 0.62, B.rx * 0.78, B.ry * 0.36, coat.belly);        // pale belly
    g.ellipse(B.cx, top + 1.3, B.rx * 0.74, 1, lt);                                        // light along the back
    g.rect(R(hind + B.rx * 0.42), R(mid - 1), 2, 3, coat.belly);                           // white rump patch
    if (coat.spots) [[-4, 1], [-1, 2], [2, 1], [4, 2], [0, 0], [-2, 3], [3, 3]].forEach(([dx, dy]) => g.put(B.cx + dx, R(top + 1 + dy), 0xf7efd9));

    leg(fore, hooves[0], true, md);
    leg(hind, hooves[1], false, md);

    // neck and head, as for the horse: up and alert, or down to nose at something
    const th = (64 - headDrop * 100) * Math.PI / 180;
    const d = [-Math.cos(th), -Math.sin(th)], n = [-d[1], d[0]];
    const len = B.neck * (1 + headDrop * 0.15);
    const withers = [fore + B.neckW * 0.8, top + 1], chest = [fore - 2, mid + 0.5];
    const poll = [fore + 1.5 + d[0] * len, top + 2 + d[1] * len];
    const w1 = B.neckW / 2 - 0.8;
    g.poly([withers, chest, [poll[0] - n[0] * w1, poll[1] - n[1] * w1], [poll[0] + n[0] * w1, poll[1] + n[1] * w1]], md);
    g.line(chest[0] + 1, chest[1] - 1, poll[0] - n[0] * w1 + 1, poll[1] - n[1] * w1 + 1, coat.belly);       // pale throat

    const ph = (38 + headDrop * 34) * Math.PI / 180;
    const h = [-Math.cos(ph), Math.sin(ph)], m = [-h[1], h[0]];
    const at = (along, out) => [poll[0] + h[0] * along + m[0] * out, poll[1] + h[1] * along + m[1] * out];
    const cheek = B.headW / 2, nose = B.headW / 2 - 1.1;
    g.poly([at(-1, cheek), at(-1, -cheek), at(B.head, -nose), at(B.head, nose)], md);
    g.ellipse(...at(1.2, 0), cheek + 0.4, cheek + 0.4, md);
    const tip = at(B.head - 0.3, 0);
    g.put(R(tip[0]), R(tip[1]), EYE);                                                      // nose
    const eye = at(2.2, 0.4);
    g.put(R(eye[0]), R(eye[1]), EYE);
    // ears: large, set back; one swivels
    const eb = at(-0.6, cheek - 0.4);
    const ev = [-h[0] * 0.75 + m[0] * 0.65 + (ear ? 0.55 : 0), -h[1] * 0.75 + m[1] * 0.65];
    g.poly([[eb[0] - 1, eb[1] + 1], [eb[0] + 2, eb[1] + 1], [eb[0] + ev[0] * B.ear + 1, eb[1] + ev[1] * B.ear], [eb[0] + ev[0] * B.ear, eb[1] + ev[1] * B.ear]], md);
    g.put(R(eb[0] + ev[0] * B.ear * 0.5 + 0.6), R(eb[1] + ev[1] * B.ear * 0.5), 0xe8c9b0);
  }, C.ink);
}

// the fawn down in the snow, under the tree on Hjalmar's road: on its belly,
// the forelegs out in front of it and the hind legs folded. Its ears back,
// struggling, or its head up, quiet
function fawnDown({ head = 'up', heave = 0, ear = 0 } = {}) {
  const coat = DEER.fawn, B = DEER_BUILD.fawn, [dk, md, lt] = coat.body, R = Math.round;
  const ground = B.h - 1;
  return outlined(B.w, B.h, (g) => {
    const y = ground - 5 - heave;                                                       // the middle of its body
    // the far foreleg, and the hind leg folded up beside it
    g.line(11, ground - 1, 5 + heave, ground - 1, dk); g.put(4 + heave, ground - 1, coat.hoof);
    g.rect(27, y - 3, 2, 3, dk); g.put(28, y - 1, 0xf7efd9);                            // tail
    g.ellipse(18, y, 9, 4, md);
    g.ellipse(23.5, y - 0.2, 4.8, 4.6, md);                                             // the rump, over its folded legs
    g.ellipse(12.4, y - 0.4, 3.8, 4, md);                                               // and its chest
    g.ellipse(18, y - 3, 7.4, 1, lt);
    g.ellipse(17.5, y + 3.2, 6, 1.1, coat.belly);
    [[15, -2], [18, -1], [21, -2], [24, -1], [17, 1], [22, 1], [26, -2]].forEach(([x, dy]) => g.put(x, y + dy, 0xf7efd9));
    g.line(20, ground, 26, ground, dk); g.line(20, ground - 1, 24, ground - 1, md); g.rect(18, ground, 2, 1, coat.hoof);     // a hind leg, tucked under
    // the near foreleg, out along the snow (pushing down on it, when it struggles)
    g.line(12, y + 2, 8, ground - heave, md); g.line(12, y + 3, 7, ground, md); g.line(8, ground, 4, ground, md); g.rect(2, ground, 2, 1, coat.hoof);
    // neck and head
    const [hx, hy] = head === 'back' ? [8, y - 11] : [6.4, y - 9.4];
    g.poly([[14.6, y - 3], [9.4, y + 1.4], [hx - 1, hy + 1.4], [hx + 2.6, hy - 0.4]], md); g.line(10, y + 1, hx, hy + 2, coat.belly);
    g.ellipse(hx + 0.6, hy, 2.6, 2.3, md);
    const nose = head === 'back' ? [hx - 5, hy - 0.6] : [hx - 4.6, hy + 2.2];
    g.poly([[hx + 0.4, hy - 1.9], [hx, hy + 2.1], [nose[0], nose[1] + 1.1], [nose[0], nose[1] - 0.7]], md);
    g.put(R(nose[0]), R(nose[1]), EYE);
    g.put(R(hx - 0.6), R(hy - 0.6), EYE);
    // its ears: up, one turning; or flat back along its neck
    if (head === 'up') { g.poly([[hx + 0.4, hy - 1], [hx + 3, hy - 1], [hx + 3 + ear, hy - 6], [hx + 1.6 + ear, hy - 5.6]], md); g.put(R(hx + 2 + ear), R(hy - 3), 0xe8c9b0); }
    else { g.poly([[hx + 1, hy - 1.8], [hx + 2, hy + 0.6], [hx + 6.4, hy - 0.8], [hx + 5.6, hy - 2.4]], md); g.put(R(hx + 4), R(hy - 1), 0xe8c9b0); }
  }, C.ink);
}

function deerFrames(kind) {
  const B = DEER_BUILD[kind], reach = kind === 'doe' ? 4 : 2, lift = kind === 'doe' ? 3 : 2;
  const frames = [
    drawDeer(kind, {}),                                                // 0 standing, alert
    drawDeer(kind, { ear: 1 })                                         // 1   an ear turns
  ];
  for (let i = 0; i < 6; i++) frames.push(drawDeer(kind, { hooves: stride(i / 6, reach, lift), bob: i % 3 === 1 ? 1 : 0 }));   // 2-7 walking
  frames.push(drawDeer(kind, { hooves: [[-reach - 1, 4], [reach + 2, 3], [-reach - 2, 5], [reach + 1, 4]], bob: -1, tail: 1 }));   // 8 mid-leap
  frames.push(drawDeer(kind, { headDrop: 0.75 }));                     // 9 head down, nosing
  frames.push(drawDeer(kind, { ear: 1, tail: 1, bob: 1 }));            // 10 frightened
  if (kind === 'fawn') {
    frames.push(fawnDown({ head: 'back', heave: 1 }), fawnDown({ head: 'back' }),        // 11-12 down under the tree, struggling
      fawnDown({}), fawnDown({ ear: 1 }));                                               // 13-14   quiet: its head up, an ear turning
  }
  return sheet(frames, B.w + 2, B.h + 2);
}

export const doe = () => deerFrames('doe');
export const fawn = () => deerFrames('fawn');
export const doeFar = () => deerFrames('far');

// ── the fox that went through the ice (Hjalmar's road) ──
//
// a grown red fox: long and low, slim legs in black stockings, a narrow
// muzzle, tall ears with black backs, a white bib, and the brush, as long again
// as half its body, white at the tip. in the water only its head and forelegs
// are above the ice, so those frames are drawn as it swims: chin up, ears flat
// back, a forepaw reaching for the edge.

const FOX = { body: [0x8a3f1a, 0xbd5f28, 0xdc8442], bib: 0xf3e7d2, sock: 0x2f1f17 };
const FOX_SIZE = [44, 24];

// the brush: out from the top of the rump, hanging (droop) or streaming back
function foxBrush(g, x0, y0, { droop = 8, reach = 9, fluff = 0 } = {}) {
  const [dk, md, lt] = FOX.body, n = 16;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = x0 + reach * t, y = y0 + droop * t ** 1.6;
    const r = 1.3 + 1.1 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.85) + fluff;
    g.ellipse(x, y, r, r, t > 0.8 ? FOX.bib : md);
    if (t <= 0.8) { g.put(Math.round(x), Math.round(y - r + 0.4), lt); g.put(Math.round(x), Math.round(y + r - 0.6), dk); }
  }
}

// head and ears, the muzzle pointing left from `at`; `up` lifts the chin, `back` lays the ears flat
function foxHead(g, [hx, hy], { up = 0, back = false, ear = 0 } = {}) {
  const [dk, md, lt] = FOX.body, R = Math.round;
  // ears first, the far one in shadow; black at the backs and tips
  if (back) {
    g.poly([[hx - 1, hy - 1.6], [hx + 1.4, hy - 2.4], [hx + 4.6, hy - 4.2], [hx + 2.6, hy - 1.2]], dk);
    g.poly([[hx + 0.6, hy - 1.2], [hx + 3, hy - 2.2], [hx + 6.2, hy - 3.4], [hx + 3.8, hy - 0.4]], md);
    g.put(R(hx + 6), R(hy - 3.4), FOX.sock); g.put(R(hx + 5), R(hy - 3), FOX.sock);
  } else {
    g.poly([[hx - 2.2, hy - 1.8], [hx - 0.2, hy - 2.2], [hx - 1.4, hy - 6.4]], dk);
    g.put(R(hx - 1.4), R(hy - 6), FOX.sock);
    const tip = [hx + 2.2 + ear * 1.4, hy - 6.6 + ear * 0.6];
    g.poly([[hx - 0.2, hy - 2], [hx + 3.2, hy - 1.8], tip], md);
    g.put(R(tip[0]), R(tip[1]) + 1, FOX.sock); g.put(R(tip[0]), R(tip[1]) + 2, FOX.sock);
    g.line(R(hx + 1.1), R(hy - 2.6), R(tip[0] - 0.6), R(tip[1] + 2.6), 0xe8c9a8);          // the pale inside of the ear
  }
  // the skull, and the long muzzle (tipped up when its chin is up)
  g.ellipse(hx + 0.5, hy, 3.1, 2.5, md);
  g.ellipse(hx + 1.2, hy - 1, 1.8, 1, lt);
  const nose = [hx - 7, hy + 1.2 - up * 2.4];
  g.poly([[hx - 2, hy - 1.2], [hx - 1.6, hy + 2.2], [nose[0] + 0.4, nose[1] + 0.9], [nose[0], nose[1] - 0.3]], md);
  g.poly([[hx - 1.2, hy + 1.6], [hx + 1.6, hy + 2.6], [hx - 1.2, hy + 3], [nose[0] + 1.4, nose[1] + 1.2]], FOX.bib);   // white cheek and lower jaw
  g.put(R(nose[0]), R(nose[1]), EYE);                                                                      // nose
  g.put(R(hx - 2.2), R(hy - 0.6 - up * 0.6), EYE);                                                         // eye
}

function drawFox(pose = {}) {
  const { hooves = [], bob = 0, ear = 0, stretch = 0, brush = {}, spiky = -1, headDrop = 0 } = pose;
  const [dk, md, lt] = FOX.body, R = Math.round;
  const [w, h] = FOX_SIZE, ground = h - 1;
  const cx = 22, top = 11 + bob, ry = 3.2 + (spiky >= 0 ? 0.7 : 0), rx = 8 + stretch * 1.6, mid = top + ry;
  const fore = cx - 6 - stretch, hind = cx + 6 + stretch, hipY = R(mid + ry - 1.4);
  return outlined(w, h, (g) => {
    // a leg: a slim upper leg in the coat, then the black stocking down to the paw
    const leg = (hipX, paw = [0, 0], isFore, tone) => {
      const [dx, lift] = paw;
      const fx = hipX + dx + (isFore ? 0 : 1), fy = ground - lift;
      const kx = (hipX + fx) / 2 + (isFore ? -lift * 0.8 : 1.4 + lift * 0.5), ky = (hipY + fy) / 2 + 0.5;
      limb(g, R(hipX) - 1, hipY - 1, R(kx) - 1, R(ky), 2, tone);
      g.line(R(kx), R(ky), R(fx), fy, FOX.sock);
      g.rect(R(fx) - 1, fy, 2, 1, FOX.sock);
    };
    leg(fore + 2, hooves[2], true, dk);
    leg(hind + 2, hooves[3], false, dk);

    foxBrush(g, hind + 2.5, top + 1.5, { droop: 8, reach: 9, ...brush, fluff: spiky >= 0 ? 0.5 : 0 });

    g.ellipse(cx, mid, rx, ry, md);
    g.ellipse(fore + 1, mid + 0.4, 3.4, ry + 0.4, md);                       // a deep chest
    g.ellipse(hind, mid - 0.3, 3.6, ry + 0.2, md);                           // the haunch
    g.ellipse(cx + 0.5, mid + ry * 0.66, rx * 0.72, ry * 0.32, dk);          // the belly, in shadow
    g.ellipse(cx, top + 1.1, rx * 0.74, 0.8, lt);                            // light along the back
    if (spiky >= 0) {
      // wet fur standing out in spikes as it shakes: on its back, its belly, its haunch
      for (let x = R(cx - rx + 2); x <= R(cx + rx - 1); x += 2) {
        const k = x + spiky;
        g.put(k, R(top) - 1, lt); g.put(k, R(mid + ry) + 1, dk);
      }
    }

    leg(fore, hooves[0], true, md);
    leg(hind, hooves[1], false, md);

    // the neck, up and forward from the chest, and the white bib down its front
    const head = [fore - 5, top - 3.4 + headDrop * 4];
    g.poly([[fore + 4, top + 0.4], [fore - 1.6, mid + 2], [head[0] - 0.6, head[1] + 2.4], [head[0] + 2.4, head[1] - 1.4]], md);
    g.poly([[fore - 1.6, mid + 2], [head[0] - 0.4, head[1] + 2.6], [head[0] + 1.6, head[1] + 2.6], [fore + 0.6, mid + 0.6]], FOX.bib);
    g.ellipse(fore - 1.2, mid + 1.2, 1.3, 2, FOX.bib);
    foxHead(g, head, { ear, back: stretch > 0.5 });
  }, C.ink);
}

// in the water: head up, ears flat, the forelegs out over the edge of the ice
// (the rest of it is under, and the scene cuts it off at the waterline)
function foxSwimming(reach) {
  const [dk, md, lt] = FOX.body, R = Math.round;
  const [w, h] = FOX_SIZE;
  return outlined(w, h, (g) => {
    const legOut = (sx, sy, px, py, tone) => {
      limb(g, R(sx) - 1, R(sy), R((sx + px) / 2), R((sy + py) / 2), 2, tone);
      g.line(R((sx + px) / 2), R((sy + py) / 2), R(px), R(py), FOX.sock);
      g.rect(R(px) - 1, R(py), 2, 1, FOX.sock);
    };
    // the far foreleg, and the near one, one reaching up over the edge, the other paddling
    const far = reach ? [8, 13.6] : [12, 17], near = reach ? [13, 17.4] : [7, 13.4];
    legOut(16, 14, far[0], far[1], dk);
    g.ellipse(19, 15, 5.6, 3.4, md);                                          // its shoulders, low in the water
    g.ellipse(19, 13.2, 4, 0.8, lt);
    g.ellipse(24, 17, 4.4, 3, md);
    legOut(15, 15, near[0], near[1], md);
    // the neck up out of the water, and the head with its chin up, ears back
    const head = [12, 7];
    g.poly([[18.6, 12], [13.8, 15.6], [head[0] - 0.6, head[1] + 2.4], [head[0] + 2.4, head[1] - 1.4]], md);
    g.poly([[13.8, 15.6], [head[0] - 0.4, head[1] + 2.6], [head[0] + 1.6, head[1] + 2.6], [15.6, 14]], FOX.bib);
    foxHead(g, head, { up: 1, back: true });
  }, C.ink);
}

// coming out of the water: its forelegs hooked over the branch in front of it,
// its chest up on it, and its back sloping down behind into the water
function foxHauling(reach) {
  const [dk, md, lt] = FOX.body, R = Math.round;
  const [w, h] = FOX_SIZE;
  return outlined(w, h, (g) => {
    const paw = (sx, sy, px, py, tone) => { limb(g, R(sx) - 1, R(sy), R(px) + 2, R(py) - 1, 2, tone); g.rect(R(px) - 1, R(py), 5, 2, FOX.sock); };
    paw(16, 15, 5 + reach, 20, dk);
    foxBrush(g, 34, 23, { droop: 1.5, reach: 6 });
    g.poly([[16, 11], [22, 12], [35, 20], [36, 24], [20, 24], [14, 19]], md);     // its body, dragging up out of it
    g.ellipse(18, 15.4, 4.4, 4.4, md);
    g.line(18, 11, 33, 19, lt); g.line(20, 23, 34, 23, dk);
    g.line(27, 21, 29, 24, dk);                                                    // a hind leg, pushing
    paw(17, 17, 9 - reach, 21, md);
    const head = [11.6, 8.6];
    g.poly([[18.6, 11], [13.6, 17], [head[0] - 0.6, head[1] + 2.4], [head[0] + 2.4, head[1] - 1.4]], md);
    g.poly([[13.6, 17], [head[0] - 0.4, head[1] + 2.6], [head[0] + 1.6, head[1] + 2.6], [15.6, 15]], FOX.bib);
    foxHead(g, head, { up: 0.4, back: true });
  }, C.ink);
}

// lying down in the snow, at dawn on Hjalmar's road: forelegs out in front of
// it along the ground, the hind legs folded under, the brush out behind; the
// head up, watching, or laid down on its paws
function foxLying({ ear = 0, resting = false } = {}) {
  const [dk, md, lt] = FOX.body, R = Math.round;
  const [w, h] = FOX_SIZE, ground = h - 1;
  return outlined(w, h, (g) => {
    foxBrush(g, 32.5, 18.8, { droop: 3.2, reach: 9.5 });
    // the far foreleg, a little behind the near one (only its paw shows past it)
    g.rect(15, ground - 2, 3, 1, dk);
    g.rect(12, ground - 2, 3, 1, FOX.sock);
    // the body low on the snow, the haunch folded up at the back, the chest up in front
    g.ellipse(24, 19.6, 8.5, 3.3, md);
    g.ellipse(29.5, 19, 4.6, 3.8, md);
    g.ellipse(17.5, 18.8, 3.4, 3.6, md);
    g.ellipse(24.5, 22, 6.5, 1, dk);                                           // the belly, in shadow
    g.ellipse(25, 16.6, 6.4, 0.8, lt);                                         // light along the back
    g.ellipse(30, 15.7, 2.6, 0.7, lt);                                         // and over the haunch
    g.rect(25, ground - 1, 3, 2, FOX.sock);                                    // a hind paw, tucked under
    // the near foreleg, out along the ground, the black stocking to the paw
    g.rect(15, ground - 1, 4, 2, md);
    g.rect(8, ground - 1, 7, 2, FOX.sock);
    // the neck up from the chest, the white bib down its front, and the head
    const head = resting ? [11, 18.2] : [11.5, 10.6];
    g.poly([[20.5, 16.2], [14.6, 20.4], [head[0] - 0.6, head[1] + 2.4], [head[0] + 2.4, head[1] - 1.4]], md);
    g.poly([[14.6, 20.4], [head[0] - 0.4, head[1] + 2.6], [head[0] + 1.6, head[1] + 2.6], [16.2, 18.6]], FOX.bib);
    if (!resting) g.ellipse(15.4, 18.6, 1.3, 2.2, FOX.bib);                   // (laid down, its chin hides it)
    foxHead(g, head, { ear, up: resting ? -0.3 : 0 });
  }, C.ink);
}

export function fox() {
  const frames = [
    drawFox({}),                                                             // 0 standing, alert
    drawFox({ ear: 1 })                                                      // 1   an ear turns
  ];
  for (let i = 0; i < 6; i++) frames.push(drawFox({ hooves: stride(i / 6, 3, 2), bob: i % 3 === 1 ? 1 : 0, brush: { droop: 6 } }));   // 2-7 trotting
  frames.push(drawFox({ hooves: [[-5, 4], [5, 3], [-6, 5], [4, 4]], bob: -1, stretch: 1, brush: { droop: 0.5, reach: 11 } }));      // 8 mid-leap
  frames.push(drawFox({ spiky: 0, hooves: [[-1, 0], [1, 0], [-1, 0], [1, 0]], headDrop: 0.3 }));                                   // 9 shaking the water off
  frames.push(drawFox({ spiky: 1, hooves: [[-1, 0], [1, 0], [-1, 0], [1, 0]], headDrop: 0.3, bob: 1 }));                           // 10   …and back
  frames.push(foxSwimming(true), foxSwimming(false));                     // 11-12 in the water, paws at the edge
  frames.push(foxLying(), foxLying({ ear: 1 }), foxLying({ resting: true }));   // 13-15 lying in the snow: watching, an ear, its head down
  frames.push(foxHauling(0), foxHauling(2));                              // 16-17 hauling itself out along the branch
  return sheet(frames, FOX_SIZE[0] + 2, FOX_SIZE[1] + 2);
}

// ── the old badger (Hjalmar's road) ──
//
// a European badger: low and wide, a wedge from its long striped face back to
// a broad grey rump and a short pale tail; short black legs, long claws on the
// forefeet; the coat grizzled silver-grey over black underneath. the face is
// white with a black stripe from behind the nose back over the eye to the ear,
// and the small ear is rimmed with white. this one is old and blind: its eye
// is clouded over, pale where it should be dark.

const BADGER = { coat: [0x4c494d, 0x7b787a, 0xaaa6a1], black: 0x221f26, far: 0x16141a, white: 0xebe6dc, claw: 0xcdbfa6, cloud: 0xb7c6cf };
const BADGER_SIZE = [40, 20];

// its head: `at` is the back of the skull, the snout pointing left and a little
// down; `drop` takes the nose down to the snow (sniffing), `up` lifts it (listening)
function badgerHead(g, [hx, hy], { drop = 0, up = 0, shut = false } = {}) {
  const R = Math.round;
  const nose = [hx - 7.6 + drop * 0.8, hy + 2.2 + drop * 2.6 - up * 3.4];
  const len = Math.hypot(nose[0] - hx, nose[1] - hy);
  const d = [(nose[0] - hx) / len, (nose[1] - hy) / len], n = [-d[1], d[0]];   // along the snout, and up from it
  const P = (a, b) => [hx + a * d[0] + b * n[0], hy + a * d[1] + b * n[1]];
  // the skull and the long snout, white
  g.ellipse(hx, hy, 3.2, 2.7, BADGER.white);
  g.poly([P(0.5, 2.4), P(len, 0.7), P(len, -0.7), P(0.5, -2.5)], BADGER.white);
  // the black stripe, from behind the nose over the eye and back to the ear
  g.poly([P(len - 1.3, 0.1), P(len - 1.5, 0.9), P(1.5, 1.7), P(-2.8, 2.3), P(-3.2, 0.3), P(1.2, -0.9), P(3.4, -0.7)], BADGER.black);
  // the ear, black with a white rim
  const ear = P(-2.2, 2.6);
  g.ellipse(ear[0], ear[1], 1.3, 1.1, BADGER.black);
  g.put(R(ear[0]), R(ear[1] - 1.4), BADGER.white); g.put(R(ear[0] + 1), R(ear[1] - 1.2), BADGER.white);
  // the eye, clouded over (asleep, it's shut, and the stripe goes unbroken)
  const eye = P(2.2, 0.5);
  if (!shut) g.put(R(eye[0]), R(eye[1]), BADGER.cloud);
  // the nose
  g.put(R(nose[0]), R(nose[1]), EYE); g.put(R(nose[0]) + 1, R(nose[1]), EYE);
}

// the grey of its coat, grizzled: lighter and darker hairs all through it
// (only where it's the plain coat colour, so it's done before legs and head)
function grizzle(g) {
  const [cd, cm, cl] = BADGER.coat;
  const plain = [(cm >> 16) & 255, (cm >> 8) & 255, cm & 255];
  for (let y = 0; y < g.h; y++) {
    for (let x = 0; x < g.w; x++) {
      const [r, gr, b, a] = g.get(x, y);
      if (!a || r !== plain[0] || gr !== plain[1] || b !== plain[2]) continue;
      const v = (((x * 73856093) ^ (y * 19349663)) >>> 0) % 100;
      if (v < 13) { g.put(x, y, cl); if (x + 1 < g.w && g.alpha(x + 1, y)) g.put(x + 1, y, cl); }   // a light hair, lying back along it
      else if (v > 91) g.put(x, y, cd);
    }
  }
}

// the top of whatever's drawn in column x (or -1)
function topOf(g, x) {
  for (let y = 0; y < g.h; y++) if (g.alpha(x, y)) return y;
  return -1;
}

function drawBadger(pose = {}) {
  const { paws = [], bob = 0, drop = 0, up = 0, hunch = 0 } = pose;
  const [cd, cm, cl] = BADGER.coat, R = Math.round;
  const [w, h] = BADGER_SIZE, ground = h - 1;
  const b = bob, k = hunch * 1.6;
  return outlined(w, h, (g) => {
    // a short thick leg, black, out from under the long fur of its flank;
    // the broad forefoot has its long claws out in front
    const leg = (x, [dx, lift] = [0, 0], tone, isFore, width) => {
      const fx = R(x + dx), fy = ground - lift;
      limb(g, R(x), 14 + b, fx, fy, width, tone);
      if (isFore) { g.rect(fx - 1, fy, width + 1, 1, tone); g.put(fx - 2, fy, BADGER.claw); }
      else g.rect(fx, fy, width, 1, tone);
    };
    leg(16, paws[2], BADGER.far, true, 2);
    leg(31, paws[3], BADGER.far, false, 2);
    // the body: low at the shoulders, a long broad arch up over the hips, a
    // rounded rump, and the grey fur of its flanks hanging down in a fringe
    g.poly([[11.5, 11.8 + b], [15, 9.8 + b - k * 0.6], [21, 8.6 + b - k], [27, 8.3 + b - k], [31, 9.2 + b - k * 0.7],
      [33.6, 11.4 + b - k * 0.3], [34, 14 + b], [32.6, 16.2 + b], [12, 16 + b], [10.6, 13.6 + b]], cm);
    g.ellipse(34.8, 12.4 + b - k * 0.3, 1.7, 1.1, cl);                         // the tail, a short pale stub
    grizzle(g);
    for (let x = 12; x <= 33; x++) { const y = R(16 + b); if (g.alpha(x, y)) g.put(x, y, cd); }   // shadow along the fringe
    if (hunch) for (let x = 14; x <= 32; x += 2) { const t = topOf(g, x); if (t > 0) g.put(x, t - 1, cl); }   // its fur stood on end
    leg(14, paws[0], BADGER.black, true, 3);
    leg(29, paws[1], BADGER.black, false, 3);
    // hardly any neck: the head comes straight out of the shoulders, the throat and chest black
    const head = [9.6 + hunch * 1.2, 13.2 + b + hunch * 1.4];
    g.poly([[14, 10.4 + b], [13.6, 16 + b], [head[0] + 1, head[1] + 2.2], [head[0] + 1.6, head[1] - 2.4]], cm);
    g.ellipse(13, 15.2 + b, 2.2, 1.6, BADGER.black);
    badgerHead(g, head, { drop, up });
  }, C.ink);
}

// asleep in the snow at dawn: curled into a round grey mound, the striped face
// tucked down on its forepaws in front
function badgerAsleep(breath = 0) {
  const [cd, cm] = BADGER.coat, R = Math.round;
  const [w, h] = BADGER_SIZE, ground = h - 1;
  const lift = breath * 0.4;
  return outlined(w, h, (g) => {
    g.poly([[13, ground - 1], [14.5, ground - 6.5 - lift], [19, ground - 9.4 - lift], [25, ground - 9.8 - lift],
      [30.5, ground - 8 - lift], [33, ground - 4.6], [32.6, ground - 1]], cm);
    grizzle(g);
    for (let x = 14; x <= 32; x++) if (g.alpha(x, ground - 1)) g.put(x, ground - 1, cd);
    g.rect(8, ground - 1, 7, 2, BADGER.black);                                 // the forepaws, out in front
    g.put(7, ground, BADGER.claw);
    badgerHead(g, [14.6, ground - 4.2], { drop: 0.7, shut: true });
  }, C.ink);
}

export function badger() {
  const frames = [
    drawBadger({}),                                                          // 0 standing
    drawBadger({ up: 1 })                                                    // 1   its nose up: listening, smelling the air
  ];
  for (let i = 0; i < 6; i++) frames.push(drawBadger({ paws: stride(i / 6, 2, 1), bob: i % 3 === 1 ? 1 : 0 }));   // 2-7 shuffling along
  frames.push(drawBadger({ drop: 1 }), drawBadger({ drop: 0.8, bob: 1 }));   // 8-9 its nose down in the snow
  frames.push(drawBadger({ hunch: 1, drop: 0.3 }));                         // 10 frightened: hunched, its fur on end
  frames.push(badgerAsleep(0), badgerAsleep(1));                             // 11-12 asleep, breathing
  return sheet(frames, BADGER_SIZE[0] + 2, BADGER_SIZE[1] + 2);
}

// ── the old stag ──
//
// lying down with his legs folded under him, and not going to get up. one
// drawing, with the head carried high, lowered to drink, or laid on the ground.

const STAG = { body: [0x5a4636, 0x7a6350, 0x998068], belly: 0xcbbfa6, grey: 0xd3ccc0, antler: [0x9c8a66, 0xd9cba4], hoof: 0x2b1b14 };

function drawStag({ headDrop = 0, eyeShut = false, ear = 0, reach = 0, breath = 0 } = {}) {
  const [dk, md, lt] = STAG.body;
  const W = 66, H = 36, R = Math.round;
  const ox = 10, oy = 2;                              // room on the left and above for the head and antlers
  return outlined(W, H, (g) => {
    // the body, heavy on the ground, legs tucked in under it
    // (breath lifts his back a pixel: the only thing about him that still moves much)
    g.ellipse(ox + 34, oy + 25 - breath * 0.5, 15, 6.4 + breath * 0.5, md);
    g.ellipse(ox + 45, oy + 24 - breath * 0.5, 6.5, 6.6 + breath * 0.5, md);    // haunch
    g.ellipse(ox + 22, oy + 25.5, 6, 5.6, md);                                  // shoulder
    g.ellipse(ox + 34, oy + 29.6, 12, 2.2, STAG.belly);
    g.ellipse(ox + 34, oy + 20.4 - breath, 11, 1.3, lt);
    g.rect(ox + 47, oy + 21, 2, 3, STAG.belly); g.rect(ox + 49, oy + 20, 2, 3, dk);                 // rump patch, tail
    g.poly([[ox + 14, oy + 30], [ox + 24, oy + 29], [ox + 25, oy + 33], [ox + 13, oy + 33]], dk);   // a foreleg folded forward
    g.rect(ox + 11, oy + 31, 3, 2, STAG.hoof);
    g.poly([[ox + 38, oy + 30], [ox + 47, oy + 28], [ox + 50, oy + 33], [ox + 39, oy + 33]], dk);   // a hind leg under the haunch
    g.rect(ox + 36, oy + 32, 3, 2, STAG.hoof);
    [[27, 22], [33, 23], [40, 22], [30, 26], [43, 26]].forEach(([x, y]) => g.put(ox + x, oy + y, STAG.grey));   // the grey coming into his coat

    // neck and head: d runs along the neck, h along the face
    const th = (58 - headDrop * 78) * Math.PI / 180;
    const d = [-Math.cos(th), -Math.sin(th)], n = [-d[1], d[0]];
    const len = 12 + headDrop * 3 + reach;            // reach: the neck stretched out toward something
    const poll = [ox + 20 + d[0] * len, oy + 21 + d[1] * len];
    g.poly([[ox + 25, oy + 21], [ox + 17, oy + 27], [poll[0] - n[0] * 2.4, poll[1] - n[1] * 2.4], [poll[0] + n[0] * 2.4, poll[1] + n[1] * 2.4]], md);
    g.line(ox + 17, oy + 26, poll[0] - n[0] * 2 + 1, poll[1] - n[1] * 2 + 1, STAG.belly);
    const ph = (34 + headDrop * 30) * Math.PI / 180;
    const h = [-Math.cos(ph), Math.sin(ph)], m = [-h[1], h[0]];
    const at = (along, out) => [poll[0] + h[0] * along + m[0] * out, poll[1] + h[1] * along + m[1] * out];

    // antlers first, so the head sits in front of where they spring from: a beam
    // sweeping up and back from the brow, three tines reaching forward — the far
    // one a shade darker behind the near one
    const up = [m[0] * 0.92 - h[0] * 0.4, m[1] * 0.92 - h[1] * 0.4], fwd = [h[0] * 0.75 + m[0] * 0.65, h[1] * 0.75 + m[1] * 0.65];
    const antler = (shift, tone) => {
      const brow = at(0.4 + shift, 2.2);
      const beam = (k) => [brow[0] + up[0] * k - h[0] * k * k * 0.035, brow[1] + up[1] * k - h[1] * k * k * 0.035];
      for (let k = 0; k <= 11; k += 0.5) { const [x, y] = beam(k); g.put(x, y, tone); g.put(x + 1, y, tone); }
      [[2.5, 4.4], [6, 4], [9.5, 3.2]].forEach(([k, tine]) => {
        const [x, y] = beam(k);
        g.line(x, y, x + fwd[0] * tine, y + fwd[1] * tine, tone);
      });
    };
    antler(-2.2, STAG.antler[0]);
    antler(0, STAG.antler[1]);

    g.poly([at(-1, 2.6), at(-1, -2.6), at(9, -1.6), at(9, 1.6)], md);
    g.ellipse(...at(1.4, 0), 3, 3, md);
    g.ellipse(...at(7.6, 0), 2.3, 2.1, STAG.grey);                    // his muzzle has gone grey
    const tip = at(9, 0.2); g.put(R(tip[0]), R(tip[1]), EYE);
    const eye = at(2.6, 0.5);
    if (eyeShut) { g.put(R(eye[0]), R(eye[1]), dk); g.put(R(eye[0]) - 1, R(eye[1]), dk); } else g.put(R(eye[0]), R(eye[1]), EYE);
    // an ear, set below the antlers
    const eb = at(-0.8, 1.2), ev = [-h[0] * 0.95 + m[0] * 0.2 + (ear ? 0.3 : 0), -h[1] * 0.95 + m[1] * 0.2 + (ear ? 0.5 : 0)];
    g.poly([[eb[0] - 1, eb[1] + 1], [eb[0] + 2, eb[1] + 1], [eb[0] + ev[0] * 5 + 1, eb[1] + ev[1] * 5], [eb[0] + ev[0] * 5, eb[1] + ev[1] * 5]], md);
  }, C.ink);
}

export function stag() {
  return sheet([
    drawStag({}),                                             // 0 head up, watching you
    drawStag({ ear: 1 }),                                     // 1   an ear moves
    drawStag({ breath: 1 }),                                  // 2   breathing in
    drawStag({ headDrop: 0.8, reach: 5 }),                    // 3 neck stretched down to the bowl, drinking
    drawStag({ headDrop: 0.86 }),                             // 4 head low, tired
    drawStag({ headDrop: 0.86, breath: 1 }),                  // 5   breathing in
    drawStag({ headDrop: 1, eyeShut: true }),                 // 6 head laid down, eyes shut
    drawStag({ headDrop: 1, eyeShut: true, breath: 1 })       // 7   breathing in
  ], 68, 38);
}

// ── the moose by the road ──
//
// a bull: taller at the shoulder than you are, a hump over the forelegs, pale
// stockings, a long face with a nose that hangs over, a bell under the chin,
// and broad flat antlers. one drawing with a pose, like the horse: how far the
// head is lowered (0 up and looking … 1 down in the bushes, eating), where
// each hoof is, an ear, the jaw.

const MOOSE = { body: [0x2c211a, 0x44342a, 0x5c4939], leg: [0x6f6456, 0x9a8d7a], muzzle: 0x7d6a58,
  antler: [0x8f7d5c, 0xd9cba4], hoof: 0x17110d };
const MOOSE_BUILD = { w: 84, h: 58, cx: 49, leg: 22, rx: 15, ry: 7.5, foreX: -11, hindX: 11, neck: 12, neckW: 10, head: 17 };

function drawMoose({ headDrop = 0, hooves = [], ear = 0, chew = 0, bob = 0 } = {}) {
  const B = MOOSE_BUILD, [dk, md, lt] = MOOSE.body, R = Math.round;
  const ground = B.h - 1;
  const hipY = ground - B.leg;                    // where the legs leave the body
  const mid = hipY - B.ry + 2 + bob;              // middle of the barrel
  const top = mid - B.ry;                         // the line of the back
  const fore = B.cx + B.foreX, hind = B.cx + B.hindX;

  return outlined(B.w, B.h, (g) => {
    // a long leg: dark to the knee, a pale stocking below it
    const leg = (hipX, hoof = [0, 0], isFore, far) => {
      const [dx, lift] = hoof;
      const fx = hipX + dx + (isFore ? 0 : 1), fy = ground - lift;
      const kx = (hipX + fx) / 2 + (isFore ? -lift * 1.1 : 1.6 + lift * 0.7), ky = (hipY + fy) / 2 - 1;
      limb(g, R(hipX) - 1, hipY - 2, R(kx) - 1, R(ky), 4, far ? dk : md);          // forearm / thigh
      limb(g, R(kx), R(ky), R(fx), fy - 2, 2, far ? MOOSE.leg[0] : MOOSE.leg[1]);  // the stocking
      g.rect(R(kx) - 1, R(ky) - 1, 3, 2, far ? dk : md);                           // a knobbly knee
      g.rect(R(fx) - 1, fy - 1, 3, 2, MOOSE.hoof);
    };

    // far side first, in shadow
    leg(fore + 4, hooves[2], true, true);
    leg(hind + 3, hooves[3], false, true);

    // a stub of a tail
    g.rect(R(hind + B.rx * 0.5), top + 4, 2, 4, dk);

    // the barrel, the hump over the shoulders, the rump falling away behind
    g.ellipse(B.cx + 1, mid + 0.5, B.rx - 1, B.ry - 0.5, md);
    g.ellipse(fore + 3, mid - 3, 8.5, B.ry + 4, md);                              // shoulder and hump
    g.ellipse(hind - 1, mid + 1.5, 6.5, B.ry - 0.5, md);
    g.poly([[fore + 6, top - 5], [hind + 4, top + 3], [hind + 4, mid], [fore + 6, mid]], md);   // the back, sloping down to the rump
    g.ellipse(B.cx + 3, mid + B.ry * 0.72, B.rx * 0.66, B.ry * 0.26, dk);         // belly in shade
    g.ellipse(fore - 2, mid + 3, 3, 4.5, dk);                                     // and the hollow behind the chest
    g.line(fore + 1, top - 6, fore + 7, top - 5, lt);                             // light on the hump
    g.line(fore + 9, top - 3, hind, top + 2, lt);                                 // and down the back
    for (let x = fore - 2; x <= fore + 8; x += 2) g.put(x, top - 7 + (x % 4 === 0 ? 0 : 1), dk);   // the coarse hair on it

    // near legs over the body
    leg(fore, hooves[0], true, false);
    leg(hind, hooves[1], false, false);

    // neck: thick and short, from the hump out to the poll (up) or down to the bushes.
    // d runs along the neck, n points to its crest
    const th = (38 - headDrop * 88) * Math.PI / 180;
    const d = [-Math.cos(th), -Math.sin(th)], n = [-d[1], d[0]];
    const len = B.neck * (1 + headDrop * 0.45);
    const withers = [fore + 7, top - 2], chest = [fore - 4, mid + 3];
    const poll = [fore - 1 + d[0] * len, top + 3 + d[1] * len];
    const w1 = B.neckW / 2 - 1.5;
    g.poly([withers, chest, [poll[0] - n[0] * w1, poll[1] - n[1] * w1], [poll[0] + n[0] * w1, poll[1] + n[1] * w1]], md);
    g.line(withers[0] - 1, withers[1], poll[0] + n[0] * w1, poll[1] + n[1] * w1, dk);                       // the mane down its crest

    // head: h runs along the face from the poll to the nose, m points out of the forehead
    const ph0 = 52, ph = ph0 + headDrop * 24;
    const pr = ph * Math.PI / 180;
    const h = [-Math.cos(pr), Math.sin(pr)], m = [-h[1], h[0]];
    const at = (along, out) => [poll[0] + h[0] * along + m[0] * out, poll[1] + h[1] * along + m[1] * out + (along > B.head * 0.62 && out < 0 ? chew : 0)];

    // antlers, before the head so it sits in front of where they spring from.
    // drawn for the head held up, and tipped forward with it as it goes down:
    // a short beam out of the brow, a broad flat palm, tines along its rim
    const tip = -headDrop * 62 * Math.PI / 180, ct = Math.cos(tip), sn = Math.sin(tip);
    const antler = (shift, tone, shade) => {
      const brow = at(0.8 + shift, 3);
      const P = ([x, y]) => [brow[0] + x * ct - y * sn, brow[1] + x * sn + y * ct];
      limb(g, ...P([0, 0]).map(R), ...P([4, -3]).map(R), 2, shade);
      g.poly([[3, -2], [2, -6], [5, -9], [10, -10], [15, -8], [16, -5], [12, -3], [7, -2]].map(P), tone);
      g.poly([[3, -2], [7, -2], [12, -3], [16, -5], [12, -4.4], [7, -3.6]].map(P), shade);     // its underside, in shade
      // tines along the rim, and one forward over the brow
      [[[2, -6], [0, -9]], [[5, -9], [4, -12]], [[10, -10], [10, -13]], [[15, -8], [17, -11]], [[16, -5], [19, -5]],
        [[3, -2], [-2, -3]], [[-2, -3], [-3, -6]]].forEach(([a, b]) => g.line(...P(a), ...P(b), tone));
    };
    antler(-3.5, MOOSE.antler[0], mix(MOOSE.antler[0], dk, 0.45));
    antler(0, MOOSE.antler[1], MOOSE.antler[0]);

    // an ear, behind the antler, turned back (or pricked toward a sound)
    const eb = at(-2, 2.2), ev = ear ? [0.25, -1] : [0.85, -0.6];
    g.poly([[eb[0] - 1, eb[1] + 1], [eb[0] + 2, eb[1] + 1], [eb[0] + ev[0] * 6 + 1, eb[1] + ev[1] * 6], [eb[0] + ev[0] * 6, eb[1] + ev[1] * 6]], md);
    g.put(R(eb[0] + ev[0] * 2.5), R(eb[1] + ev[1] * 2.5), dk);

    // the long face, and the nose hanging over the end of it
    g.poly([at(-2, 3.6), at(-2, -3.4), at(B.head - 3, -2.6), at(B.head - 3, 2.4)], md);
    g.ellipse(...at(1, 0), 4, 4, md);                                             // the round of the jaw
    g.ellipse(...at(B.head - 3, -0.4), 3.6, 3.4, MOOSE.muzzle);                   // the bulb of the nose
    g.ellipse(...at(B.head - 1.2, -1.6), 2.4, 2.3, MOOSE.muzzle);                 //   drooping over the lip
    g.ellipse(...at(B.head - 4.5, 1.2), 2, 1.2, mix(MOOSE.muzzle, lt, 0.5));      // light on the bridge of it
    const eye = at(3.4, 1.4), nostril = at(B.head - 1.4, 0.2);
    g.put(R(eye[0]), R(eye[1]), EYE); g.put(R(eye[0]) - 1, R(eye[1]) - 1, lt);
    g.put(R(nostril[0]), R(nostril[1]), EYE);
    // the bell: the flap of hair under its chin, which always hangs straight down
    const chin = at(5, -3.4);
    g.rect(R(chin[0]) - 1, R(chin[1]), 3, 3, md); g.rect(R(chin[0]), R(chin[1]) + 3, 2, 3, dk);
  }, C.ink);
}

export function moose() {
  const frames = [
    drawMoose({ headDrop: 1 }),                                   // 0 head down, eating
    drawMoose({ headDrop: 1, chew: 1 }),                          // 1   its jaw going
    drawMoose({ headDrop: 1, ear: 1 }),                           // 2   an ear turns (it's about to look up)
    drawMoose({ headDrop: 0.5, ear: 1 }),                         // 3 the head coming up
    drawMoose({}),                                                // 4 head up, looking
    drawMoose({ ear: 1 }),                                        // 5   an ear turns
    drawMoose({ bob: 1 }),                                        // 6   a breath
    drawMoose({ headDrop: 0.15, ear: 1, hooves: [[-2, 5]] })      // 7 a forefoot lifted to stamp: it has seen you
  ];
  for (let i = 0; i < 8; i++) {                                   // 8-15 walking, head low, antlers first
    frames.push(drawMoose({ headDrop: 0.22, ear: 1, hooves: stride(i / 8, 5, 3), bob: i % 4 === 1 ? 1 : 0 }));
  }
  return sheet(frames, MOOSE_BUILD.w + 2, MOOSE_BUILD.h + 2);
}

// ── the cat from the cliff: a grey tabby with a white bib and socks ──

const CAT = { fur: [0x4f545c, 0x767c85, 0x9aa0a8], stripe: 0x3d4148, white: 0xf2f0e8, nose: 0xe59a9a };

function catHead(g, x, y, { earsBack = false } = {}) {
  const f = CAT.fur;
  g.ellipse(x, y, 4.2, 3.6, f[1]); g.ellipse(x + 0.6, y - 1, 2.6, 1.8, f[2]);
  if (earsBack) {
    g.poly([[x - 3, y - 2], [x - 1, y - 4], [x, y - 2]], f[1]); g.poly([[x + 1, y - 3], [x + 4, y - 4], [x + 3, y - 1]], f[1]);
  } else {
    g.poly([[x - 4, y - 2], [x - 3, y - 6], [x - 1, y - 3]], f[1]); g.poly([[x + 1, y - 3], [x + 3, y - 6], [x + 4, y - 2]], f[1]);
    g.put(Math.round(x - 3), Math.round(y - 4), CAT.nose); g.put(Math.round(x + 3), Math.round(y - 4), CAT.nose);
  }
  g.ellipse(x - 1.8, y + 1.8, 2.4, 1.5, CAT.white);                       // muzzle
  g.put(Math.round(x - 4), Math.round(y + 1), CAT.nose);
  g.put(Math.round(x - 2), Math.round(y), EYE); g.put(Math.round(x + 2), Math.round(y), EYE);
  g.put(Math.round(x), Math.round(y - 3), CAT.stripe); g.put(Math.round(x + 1), Math.round(y - 3), CAT.stripe);   // tabby mark
}

function catWalk(step, { scared = false } = {}) {
  const f = CAT.fur;
  return outlined(26, 17, (g) => {
    const low = scared ? 3 : 0;
    const by = 9 + low;
    // legs: [x, shift, lift] — the diagonal pairs move together
    const s = [[0, 0], [-2, 0], [0, 1], [2, 0]][step % 4], o = [[0, 0], [2, 0], [0, 0], [-2, 0]][step % 4];
    const legs = scared
      ? [[8, 0, 0, f[0]], [18, 0, 0, f[0]], [6, 0, 0, f[1]], [16, 0, 0, f[1]]]
      : [[9, o[0], o[1], f[0]], [19, s[0], s[1], f[0]], [7, s[0], s[1], f[1]], [17, o[0], o[1], f[1]]];
    const legTop = by + 2;
    legs.slice(0, 2).forEach(([x, dx, up, tone]) => { limb(g, x, legTop, x + dx, 15 - up, 2, tone); });
    // tail: up like a question mark when it's happy, tucked low when it's frightened
    if (scared) { for (let k = 0; k < 6; k++) g.rect(20 + k, by + 1 + Math.round(k * 0.5), 2, 2, k > 3 ? f[0] : f[1]); }
    else {
      const sway = [0, 1, 0, -1][step % 4];
      for (let k = 0; k <= 8; k++) {
        const t = k / 8, x = 20 + Math.round(t * 2 + Math.sin(t * Math.PI) * (2 + sway)), y = by - 1 - k;
        g.rect(x, y, 2, 1, k > 6 ? f[0] : f[1]);
      }
    }
    g.ellipse(13.5, by, 7.2, 3.5, f[1]); g.ellipse(14.5, by - 1.4, 5, 1.5, f[2]);          // body
    [11, 14, 17].forEach((x) => g.vline(x, by - 3, 3, CAT.stripe));                          // stripes
    g.ellipse(9.5, by + 2, 3.4, 1.6, CAT.white);                                             // bib and belly
    legs.slice(2).forEach(([x, dx, up, tone]) => {
      limb(g, x, legTop, x + dx, 15 - up, 2, tone);
      g.rect(x + dx, 14 - up, 2, 2, CAT.white);                                              // socks
    });
    catHead(g, 5.5, by - 2.5 + (scared ? 1 : 0), { earsBack: scared });
  }, C.ink);
}

function catSit(tailFlick) {
  const f = CAT.fur;
  return outlined(20, 18, (g) => {
    g.ellipse(11, 12.5, 5.6, 5.4, f[1]); g.ellipse(12.4, 11, 3.2, 3.2, f[2]);              // haunches
    [11, 14].forEach((x) => g.vline(x, 8, 3, CAT.stripe));
    g.ellipse(8.4, 13.4, 2.6, 3.6, CAT.white);                                              // bib
    g.rect(7, 15, 2, 3, f[1]); g.rect(10, 15, 2, 3, f[1]); g.hline(7, 17, 2, CAT.white); g.hline(10, 17, 2, CAT.white);
    // tail curled round the feet, its tip lifting now and then
    g.poly([[14, 16], [19, 14], [20, 16], [15, 18]], f[1]);
    if (tailFlick) { g.rect(18, 11, 2, 3, f[1]); g.rect(18, 10, 2, 1, f[0]); } else g.rect(18, 14, 2, 2, f[0]);
    catHead(g, 6.5, 6.5);
  }, C.ink);
}

// carried in your arms: head up, front paws over your arm, tail hanging down
function catHeld() {
  const f = CAT.fur;
  return outlined(18, 14, (g) => {
    // the tail, hanging loose with a curl at the tip
    [[13, 7], [15, 8], [16, 9], [16, 10], [16, 11], [15, 12], [14, 13]].forEach(([x, y], k) => g.rect(x, y, 2, 1, k > 4 ? f[0] : f[1]));
    g.rect(12, 9, 2, 3, f[0]); g.rect(12, 11, 2, 2, CAT.white);                              // a hind paw dangling
    g.ellipse(10.5, 7.5, 4.6, 3, f[1]); g.ellipse(11.5, 6.2, 2.8, 1.4, f[2]);                // body, tucked along your arm
    g.vline(11, 5, 2, CAT.stripe); g.vline(13, 5, 2, CAT.stripe);
    g.rect(8, 9, 2, 3, f[1]); g.rect(8, 11, 2, 2, CAT.white);                                // a front paw hooked over your arm
    catHead(g, 5.5, 6.5);
  }, C.ink);
}

export function cat() {
  return sheet([
    catWalk(0), catWalk(1), catWalk(2), catWalk(3),              // 0-3 walking (0 is also standing)
    catSit(false), catSit(true),                                  // 4-5 sitting, tail tip flicking
    catWalk(0, { scared: true }),                                 // 6 crouched and frightened
    catHeld()                                                     // 7 in your arms
  ], 28, 20);
}

// ── rabbits ──

const RABBIT = { fur: [0x8a7560, 0xb39d82, 0xd2c1a6], belly: 0xefe6d4, tail: 0xf7f4ee, ear: 0xd9a0a0 };

function rabbitSit(earDown) {
  const f = RABBIT.fur;
  return outlined(16, 15, (g) => {
    g.ellipse(9.5, 10, 5, 4.4, f[1]); g.ellipse(10.6, 8.6, 3, 2.4, f[2]);                  // round back
    g.ellipse(7, 12, 2.6, 2.4, RABBIT.belly);
    g.rect(10, 13, 4, 2, f[0]); g.rect(5, 13, 2, 2, f[1]);                                  // big hind foot, front paws
    g.ellipse(14, 11.5, 1.6, 1.6, RABBIT.tail);
    g.ellipse(4.5, 7, 3.2, 2.8, f[1]); g.ellipse(5, 6.2, 2, 1.4, f[2]);                    // head
    g.rect(4, 0, 2, 5, f[1]); g.vline(4, 1, 3, RABBIT.ear);                                 // ears
    if (earDown) { g.rect(7, 3, 4, 2, f[1]); g.hline(8, 4, 2, RABBIT.ear); } else { g.rect(7, 1, 2, 5, f[1]); g.vline(8, 2, 3, RABBIT.ear); }
    g.put(3, 7, EYE); g.put(1, 8, RABBIT.ear);
  }, C.ink);
}

// one hop, in four moments: gather, spring, stretch, land
function rabbitHop(moment) {
  const f = RABBIT.fur;
  return outlined(20, 15, (g) => {
    const p = [
      { body: [10, 10.5, 5.6, 3.6], head: [4.5, 9], ear: [[6, 7], [10, 5]], fore: [[4, 12], [3, 14]], hind: [[13, 12], [11, 14]], tail: [15.5, 9.5] },
      { body: [10, 8, 6.4, 3], head: [3.5, 5.5], ear: [[5, 4], [9, 3]], fore: [[4, 8], [2, 10]], hind: [[14, 10], [16, 14]], tail: [16, 8] },
      { body: [10, 6, 7, 2.6], head: [3, 5], ear: [[5, 3.4], [10, 2.4]], fore: [[4, 8], [1, 9]], hind: [[15, 7], [19, 8]], tail: [16.6, 4.6] },
      { body: [10, 8.5, 6.2, 3.2], head: [4, 9.5], ear: [[6, 7.6], [10, 5.6]], fore: [[4, 11], [3, 14]], hind: [[14, 8], [17, 6]], tail: [16, 6.6] }
    ][moment];
    limb(g, p.hind[0][0], p.hind[0][1], p.hind[1][0], p.hind[1][1], 2, f[0]);
    limb(g, p.fore[0][0], p.fore[0][1], p.fore[1][0], p.fore[1][1], 2, f[1]);
    g.ellipse(...p.body, f[1]); g.ellipse(p.body[0] + 1, p.body[1] - 1.2, p.body[2] * 0.6, p.body[3] * 0.45, f[2]);
    g.ellipse(p.body[0] - 2, p.body[1] + p.body[3] * 0.5, p.body[2] * 0.5, 1.2, RABBIT.belly);
    g.ellipse(p.tail[0], p.tail[1], 1.6, 1.6, RABBIT.tail);
    limb(g, p.ear[0][0], p.ear[0][1], p.ear[1][0], p.ear[1][1], 2, f[1]);                     // ears laid back in the wind
    g.line(p.ear[0][0] + 1, p.ear[0][1], p.ear[1][0], p.ear[1][1], RABBIT.ear);
    g.ellipse(p.head[0], p.head[1], 3, 2.6, f[1]); g.ellipse(p.head[0] + 0.4, p.head[1] - 0.8, 1.8, 1.2, f[2]);
    g.put(Math.round(p.head[0] - 1.5), Math.round(p.head[1]), EYE); g.put(Math.round(p.head[0] - 3), Math.round(p.head[1] + 1), RABBIT.ear);
  }, C.ink);
}

export function rabbit() {
  return sheet([rabbitSit(false), rabbitSit(true), rabbitHop(0), rabbitHop(1), rabbitHop(2), rabbitHop(3)], 22, 17);
}

// ── the red squirrel, who has dropped its winter store ──

const SQUIRREL = { fur: [0x8a3f1e, 0xb85a2a, 0xdc8242], belly: 0xf3e3c6, tip: 0xf2b678, nut: [0x6b4a2a, 0xc9954a, 0xe8bd72] };

// a stroke that swells or thins along its length — a squirrel is mostly tail
function brush(g, x0, y0, x1, y1, r0, r1, c) {
  for (let i = 0; i <= 8; i++) {
    const t = i / 8, r = r0 + (r1 - r0) * t;
    g.ellipse(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, r, c);
  }
}

// up on its haunches with its tail curled up behind. `tail` swings the tip,
// `up` lifts its head to look at you, `nut` puts an acorn in its paws
function squirrelSit({ tail = 0, up = false, nut = false } = {}) {
  const f = SQUIRREL.fur;
  return outlined(22, 18, (g) => {
    brush(g, 12, 15, 15.5, 9, 1.8, 2.6, f[1]);                                    // the tail: up the back…
    brush(g, 15.5, 9, 15 + tail, 4, 2.6, 3, f[1]);                                // …and curling over at the top
    brush(g, 14, 13, 15.6, 8, 0.6, 1.2, f[2]); g.ellipse(15 + tail, 4.2, 1.6, 1.8, SQUIRREL.tip);
    g.ellipse(8.6, 11.6, 3.2, 4.4, f[1]); g.ellipse(9.8, 14.2, 3.4, 2.8, f[1]);   // back and haunch
    g.ellipse(9.4, 10.4, 1.6, 2.4, f[2]);
    g.ellipse(6.8, 12.4, 1.7, 3.2, SQUIRREL.belly);
    g.rect(5, 16, 6, 2, f[0]);                                                    // the long hind foot
    const hy = up ? 5 : 6;
    g.ellipse(5.6, hy, 3.1, 2.7, f[1]); g.ellipse(6.2, hy - 0.9, 1.8, 1.2, f[2]); // head
    g.rect(6, hy - 5, 2, 3, f[1]); g.put(6, hy - 5, f[0]); g.put(7, hy - 3, SQUIRREL.tip);   // a tufted ear
    g.rect(3, hy + 2, 3, 1, SQUIRREL.belly);                                      // pale chin
    g.put(4, hy, EYE); g.put(2, hy + 1, EYE);                                     // eye, nose
    g.line(7, 10, 4, 11, f[0]);                                                   // paws held up at the chest
    if (nut) { g.rect(2, 10, 3, 3, SQUIRREL.nut[1]); g.hline(2, 9, 3, SQUIRREL.nut[0]); g.put(2, 11, SQUIRREL.nut[2]); }
  }, C.ink);
}

// one bound, in four moments, the tail streaming out behind
function squirrelRun(moment) {
  const f = SQUIRREL.fur;
  return outlined(28, 15, (g) => {
    const p = [
      { body: [10, 10, 5, 3], head: [4.5, 8.6], fore: [[5, 12], [4, 14]], hind: [[12, 12], [11, 14]], tail: [14, 9, 22, 4] },
      { body: [10, 8, 5.6, 2.6], head: [3.8, 6], fore: [[5, 9], [2, 11]], hind: [[13, 10], [15, 14]], tail: [15, 8, 24, 5] },
      { body: [10, 6.6, 6, 2.4], head: [3.4, 5.4], fore: [[5, 8], [1, 9]], hind: [[14, 8], [18, 9]], tail: [15, 6, 25, 6] },
      { body: [10, 8.6, 5.4, 2.8], head: [4.2, 9], fore: [[5, 11], [3, 14]], hind: [[13, 9], [16, 7]], tail: [14, 7, 23, 3] }
    ][moment];
    brush(g, p.tail[0], p.tail[1], p.tail[2], p.tail[3], 1.6, 2.8, f[1]);
    brush(g, p.tail[0] + 2, p.tail[1], p.tail[2], p.tail[3], 0.5, 1.3, f[2]);
    g.ellipse(p.tail[2], p.tail[3], 1.2, 1.2, SQUIRREL.tip);
    limb(g, p.hind[0][0], p.hind[0][1], p.hind[1][0], p.hind[1][1], 2, f[0]);
    limb(g, p.fore[0][0], p.fore[0][1], p.fore[1][0], p.fore[1][1], 2, f[0]);
    g.ellipse(...p.body, f[1]); g.ellipse(p.body[0] + 1, p.body[1] - 1, p.body[2] * 0.6, p.body[3] * 0.45, f[2]);
    g.ellipse(p.body[0] - 2, p.body[1] + p.body[3] * 0.55, p.body[2] * 0.5, 1.1, SQUIRREL.belly);
    g.ellipse(p.head[0], p.head[1], 2.9, 2.5, f[1]); g.ellipse(p.head[0] + 0.5, p.head[1] - 0.8, 1.7, 1.1, f[2]);
    g.rect(Math.round(p.head[0]) + 1, Math.round(p.head[1]) - 4, 2, 2, f[1]);     // ear
    g.put(Math.round(p.head[0] - 1.5), Math.round(p.head[1]), EYE); g.put(Math.round(p.head[0] - 3), Math.round(p.head[1] + 1), EYE);
  }, C.ink);
}

// looking out of its hole: a face, an ear, two paws on the rim
function squirrelPeek() {
  const f = SQUIRREL.fur;
  return outlined(10, 10, (g) => {
    g.ellipse(4.8, 5.4, 3.6, 3.2, f[1]); g.ellipse(5.4, 4.2, 2.2, 1.4, f[2]);
    g.rect(5, 0, 2, 3, f[1]); g.put(5, 0, f[0]); g.put(6, 2, SQUIRREL.tip); g.rect(8, 2, 1, 2, f[0]);
    g.rect(2, 7, 3, 1, SQUIRREL.belly);
    g.put(3, 5, EYE); g.put(1, 6, EYE);
    g.rect(2, 9, 2, 1, f[0]); g.rect(6, 9, 2, 1, f[0]);
  }, C.ink);
}

export function squirrel() {
  return sheet([
    squirrelSit(), squirrelSit({ tail: 1 }),                                      // 0-1 sitting, the tail twitching
    squirrelSit({ up: true }),                                                    // 2 looking up at you
    squirrelRun(0), squirrelRun(1), squirrelRun(2), squirrelRun(3),               // 3-6 bounding
    squirrelSit({ up: true, nut: true }),                                         // 7 with an acorn in its paws
    squirrelPeek()                                                                // 8 looking out of its hole
  ], 30, 20);
}

// ── the ducks at the pond: a mallard hen, and her ducklings ──

const DUCK = { b: [0x5a3f26, 0x86623c, 0xb08a5a, 0xd9bd8e], bill: [0xb5701f, 0xe09a2e], leg: 0xd9772a, wing: 0x3f6fae };
const DUCKLING = { d: [0xc98f1c, 0xf2cc45, 0xfde98e], bill: 0xe8862e, leg: 0xc96a22 };
const RIPPLE = [0x8fcbd0, 0xc9ecec];

// on the water a bird is cut off at the waterline, with a ripple either side
function afloat(g, w, line) {
  g.rect(0, line + 1, w, 20, [0, 0, 0, 0]);
  g.hline(1, line, 3, RIPPLE[1]); g.hline(w - 5, line, 4, RIPPLE[0]);
}

// `neck` stretches it up, `open` is a quack, `step` is which foot is forward
function duckHen({ neck = 0, open = false, step = 0, swim = false } = {}) {
  const b = DUCK.b;
  return outlined(23, 16, (g) => {
    g.ellipse(13, 9.6, 7, 4, b[1]); g.ellipse(14, 8.2, 5, 2, b[2]);                    // body, lighter along the back
    g.poly([[18, 8], [22, 5], [21, 10]], b[1]); g.put(22, 5, b[0]);                    // the tail, cocked up
    g.ellipse(9.6, 11.4, 4, 2.2, b[3]);                                                // pale breast
    [[10, 9], [12, 11], [15, 10], [17, 9], [13, 8], [11, 7], [16, 11], [8, 12]].forEach(([x, y]) => g.put(x, y, b[0]));   // mottling
    g.rect(13, 9, 4, 1, DUCK.wing); g.put(17, 9, 0xf2f2ec); g.put(12, 9, 0xf2f2ec);     // the blue on her wing
    const hy = 4 - neck;
    limb(g, 6, hy + 2, 8, 8, 3, b[2]);                                                 // neck
    g.ellipse(6, hy, 2.6, 2.3, b[2]); g.hline(4, hy - 2, 4, b[0]); g.hline(5, hy, 3, b[0]);   // head: dark cap, a line through the eye
    g.put(5, hy, EYE);
    g.rect(1, hy + 1, 3, 1, DUCK.bill[1]); g.put(1, hy + 2, DUCK.bill[0]);             // bill
    if (open) { g.rect(1, hy + 3, 2, 1, DUCK.bill[1]); g.put(3, hy + 2, 0x6b2a1c); }
    if (swim) { afloat(g, 23, 12); return; }
    const feet = step === 0 ? [10, 14] : step === 1 ? [9, 15] : [11, 13];
    feet.forEach((x) => { g.vline(x, 13, 2, DUCK.leg); g.hline(x - 1, 15, 3, DUCK.leg); });
  }, C.ink);
}

export function duck() {
  return sheet([
    duckHen(), duckHen({ neck: 1 }),                             // 0-1 standing, looking about
    duckHen({ neck: 1, open: true }),                            // 2 calling
    duckHen({ step: 1 }), duckHen({ step: 2 }),                  // 3-4 waddling
    duckHen({ swim: true }), duckHen({ swim: true, neck: 1 })    // 5-6 on the water
  ], 26, 18);
}

// a ball of yellow down. `peep` opens its bill, `step` is which foot, `hop` is
// mid-air, `held` is sitting in your hands with its feet tucked under it
function ducklingBody({ peep = false, step = 0, hop = false, swim = false, held = false } = {}) {
  const d = DUCKLING.d;
  return outlined(11, 10, (g) => {
    g.ellipse(6, 6, 3.4, 2.7, d[1]); g.ellipse(6.8, 5, 2.2, 1.3, d[2]);                // body
    g.put(10, 5, d[1]); g.put(5, 8, d[0]); g.put(7, 8, d[0]);
    if (hop) { g.put(8, 3, d[2]); g.put(9, 2, d[1]); g.put(9, 3, d[1]); }              // a stub of a wing, held out
    const hy = peep ? 2 : 3;
    g.ellipse(3.4, hy, 2.3, 2.2, d[1]); g.put(4, hy - 2, d[2]); g.put(3, hy - 1, d[2]);   // head
    g.put(2, hy, EYE);
    g.put(0, hy + 1, DUCKLING.bill); if (peep) g.put(0, hy + 2, DUCKLING.bill); else g.put(1, hy + 1, DUCKLING.bill);
    if (swim) { afloat(g, 11, 7); return; }
    if (hop || held) return;
    (step === 0 ? [5, 7] : [4, 8]).forEach((x) => g.put(x, 9, DUCKLING.leg));
  }, C.ink);
}

export function duckling() {
  return sheet([
    ducklingBody(), ducklingBody({ peep: true }),                // 0-1 standing, peeping
    ducklingBody({ step: 0 }), ducklingBody({ step: 1 }),        // 2-3 waddling
    ducklingBody({ hop: true }),                                 // 4 a hop
    ducklingBody({ swim: true }),                                // 5 on the water
    ducklingBody({ held: true }), ducklingBody({ held: true, peep: true })   // 6-7 in your hands
  ], 14, 12);
}

// ── the turtle that ended up on its back ──

const TURTLE = { shell: [0x2e3a22, 0x48582f, 0x66743d, 0x8a9550], belly: [0xb59a52, 0xd9bf72, 0xeedc9a], skin: [0x5a6a3a, 0x7d8c4e, 0xa3ae68] };

// the right way up: a domed shell with its plates picked out, head and feet
// out from under it. `head` 0 is pulled in, 1 out; `step` moves the feet
function turtleUp({ head = 1, step = 0 } = {}) {
  const s = TURTLE.shell, k = TURTLE.skin;
  return outlined(24, 13, (g) => {
    const feet = step === 0 ? [[6, 11], [16, 11]] : [[8, 11], [14, 11]];
    feet.forEach(([x, y]) => { g.rect(x, y - 1, 3, 3, k[1]); g.put(x, y + 1, k[0]); });
    g.rect(19, 9, 3, 2, k[1]);                                                      // a stub of a tail
    if (head) { g.ellipse(3.2, 8, 2.8, 2.2, k[1]); g.rect(4, 8, 3, 2, k[1]); g.put(2, 7, EYE); g.put(3, 9, k[0]); g.put(4, 7, k[2]); }
    for (let y = 0; y < 10; y++) {                                                  // the shell: a low dome
      const half = 9.5 * Math.sqrt(1 - ((9.5 - y) / 10) ** 2);
      for (let x = Math.round(12 - half); x < Math.round(12 + half); x++) g.put(x, y, y < 3 ? s[2] : s[1]);
    }
    [[8, 3, 2.4, 2], [12.5, 2.4, 2.4, 1.8], [17, 3.4, 2.2, 2], [10, 6.6, 2.2, 1.6], [15, 6.6, 2.2, 1.6]]
      .forEach(([x, y, rx, ry]) => { g.ellipse(x, y, rx, ry, s[2]); g.put(Math.round(x), Math.round(y) - 1, s[3]); });   // its plates
    g.hline(3, 9, 18, s[0]); g.hline(4, 10, 16, TURTLE.belly[0]);                    // the rim, and the yellow underneath
  }, C.ink);
}

// upside down: the pale underside of the shell to the sky, all four feet going
function turtleBack(kick) {
  const s = TURTLE.shell, b = TURTLE.belly, k = TURTLE.skin;
  return outlined(24, 14, (g) => {
    const feet = kick ? [[5, 3], [9, 1], [15, 2], [19, 4]] : [[5, 2], [9, 3], [15, 1], [19, 3]];
    feet.forEach(([x, y]) => { g.rect(x, y, 2, 3, k[1]); g.put(x, y, k[2]); });
    g.ellipse(2.6, 8.6, 2.4, 2, k[1]); g.put(2, 9, EYE);                            // its head, craned round
    for (let y = 4; y < 14; y++) {                                                  // the dome, now underneath
      const half = 9.5 * Math.sqrt(1 - ((y - 4.5) / 10) ** 2);
      for (let x = Math.round(12 - half); x < Math.round(12 + half); x++) g.put(x, y, y > 11 ? s[0] : s[1]);
    }
    g.ellipse(12, 5.6, 8, 1.8, b[1]); g.hline(6, 5, 12, b[2]); g.vline(12, 4, 3, b[0]); g.hline(7, 6, 10, b[0], 0.6);   // its belly plate
  }, C.ink);
}

export function turtle() {
  return sheet([
    turtleBack(false), turtleBack(true),                        // 0-1 on its back, feet going
    turtleUp({ head: 0 }),                                      // 2 right way up, head pulled in
    turtleUp(), turtleUp({ step: 1 })                           // 3-4 head out, walking
  ], 26, 16);
}

// ── the brown trout left behind in a puddle ──

const TROUT = { back: 0x4f5232, side: 0x93804a, gold: 0xb89c55, belly: 0xe2d6a4, spot: 0x2e2416, red: 0xb5432c, fin: 0x6d6a43 };

// a trout lying on its side, head to the left. `curl` bends both ends up (it
// flapping), `flick` lifts just the tail
function trout({ curl = 0, flick = 0 } = {}) {
  const W = 20, H = 13, mid = 7, len = 17;
  return outlined(W, H, (g) => {
    // where the middle of the body is at a point u (0 snout … 1 tail tip), and how thick it is there
    const at = (u) => mid - curl * 20 * (u - 0.45) * (u - 0.45) - flick * 6 * Math.max(0, u - 0.6) ** 2 / 0.16;
    const half = (u) => (u < 0.12 ? 0.6 + u * 14 : u < 0.55 ? 2.3 + Math.sin((u - 0.12) / 0.43 * Math.PI / 2) * 0.6 : u < 0.82 ? 2.9 - (u - 0.55) * 7 : 0);
    for (let x = 0; x <= len; x++) {
      const u = x / len, cy = at(u), h = half(u);
      if (u >= 0.82) {
        // the tail fin, fanning out
        const f = 0.8 + (u - 0.82) * 14;
        for (let y = Math.round(cy - f); y <= Math.round(cy + f); y++) {
          if (u > 0.93 && Math.abs(y - cy) < 1) continue;            // forked
          g.put(x + 1, y, Math.abs(y - cy) > f - 0.8 ? TROUT.back : TROUT.fin);
        }
        continue;
      }
      for (let y = Math.round(cy - h); y <= Math.round(cy + h); y++) {
        const k = (y - (cy - h)) / (2 * h || 1);                  // 0 along its back … 1 along its belly
        g.put(x + 1, y, k < 0.28 ? TROUT.back : k < 0.55 ? TROUT.side : k < 0.75 ? TROUT.gold : TROUT.belly);
      }
    }
    // spots, dark along the back and a few red down the side; a fin on the back and one under
    [[0.3, -1.2], [0.42, -1.6], [0.55, -1.1], [0.64, -1.5], [0.36, 0.2], [0.72, -0.6]].forEach(([u, o]) => g.put(Math.round(u * len) + 1, Math.round(at(u) + o), TROUT.spot));
    [[0.47, 0.3], [0.6, 0.1]].forEach(([u, o]) => g.put(Math.round(u * len) + 1, Math.round(at(u) + o), TROUT.red));
    const dorsal = Math.round(0.5 * len) + 1, dy = Math.round(at(0.5) - half(0.5));
    g.put(dorsal, dy - 1, TROUT.fin); g.put(dorsal + 1, dy - 1, TROUT.fin); g.put(dorsal + 1, dy - 2, TROUT.back);
    const anal = Math.round(0.66 * len) + 1, ay = Math.round(at(0.66) + half(0.66));
    g.put(anal, ay + 1, TROUT.fin);
    // the eye, and the line of the gill behind it
    const ey = Math.round(at(0.1) - 0.6);
    g.put(2, ey, 0x111111); g.put(3, ey, TROUT.belly);
    g.put(4, Math.round(at(0.2)), TROUT.back); g.put(4, Math.round(at(0.2)) + 1, TROUT.back);
  }, C.ink);
}

export function fish() {
  return sheet([
    trout({ curl: 0.15 }),                                     // 0 lying on its side, gasping
    trout({ curl: 0.15, flick: 1 }),                           // 1 the tail flicks up
    trout({ curl: 0.9 }),                                      // 2 both ends up: a flap
    trout({ curl: -0.5 }),                                     // 3 the other way
    trout()                                                    // 4 straight: in your hands, going into the water
  ], 22, 15);
}

// ── the tawny owls: a chick fallen out of the nest, and its mother ──

const OWLET = { down: [0x8f8a80, 0xb7b1a5, 0xd9d4c8, 0xf0ece2], face: 0xe6dccb, eye: 0x161210, beak: 0x6a6258 };

// a ball of grey down with two big dark eyes. `blink`, `call` (beak open,
// head up a little), `lean` (wobbling over)
function owletBody({ blink = 0, call = 0, lean = 0 } = {}) {
  const O = OWLET;
  return outlined(12, 13, (g) => {
    const cx = 6 + lean, top = call ? 1 : 2;
    g.ellipse(cx, 8.5, 5, 4.4, O.down[1]);                                  // the body
    g.ellipse(cx - 1, 7.6, 3.4, 3, O.down[2]);
    g.ellipse(cx, top + 2.6, 4.2, 3.2, O.down[2]);                          // the head
    for (let i = 0; i < 9; i++) g.put(cx - 4 + ((i * 3) % 9), 6 + ((i * 5) % 7), i % 2 ? O.down[0] : O.down[3]);   // fluff
    g.ellipse(cx, top + 3, 3.2, 2.2, O.face);                               // its face
    if (blink) { g.hline(cx - 3, top + 3, 2, O.eye); g.hline(cx + 1, top + 3, 2, O.eye); }
    else {
      g.rect(cx - 3, top + 2, 2, 2, O.eye); g.rect(cx + 1, top + 2, 2, 2, O.eye);
      g.put(cx - 3, top + 2, 0xffffff); g.put(cx + 1, top + 2, 0xffffff);
    }
    g.put(cx, top + 4, O.beak); if (call) g.put(cx, top + 5, 0x3a2a24);
    g.put(cx - 4, top, O.down[2]); g.put(cx + 4, top, O.down[2]);          // little tufts
    g.put(cx - 2, 12, O.beak); g.put(cx + 2, 12, O.beak);                  // its feet
  }, 0x4a4540);
}

export function owlet() {
  return sheet([
    owletBody(), owletBody({ blink: 1 }),                       // 0-1 sitting, blinking
    owletBody({ call: 1 }),                                     // 2 calling for its mother
    owletBody({ lean: -1 }), owletBody({ lean: 1 })             // 3-4 wobbling
  ], 14, 15);
}

const TAWNY = { body: [0x4e301c, 0x6d4529, 0x8f6037, 0xb0804c], face: [0x9a7652, 0xc4a175], eye: 0x120c08, spot: 0xe0cfae };

// the mother, sitting up straight on her branch. `blink`, `turn` (her head
// round to one side), `wings` (spread, flying)
function tawnyBody({ blink = 0, turn = 0, wings = 0 } = {}) {
  const B = TAWNY.body;
  return outlined(22, 22, (g) => {
    if (wings) {
      g.poly([[11, 9], [1, 5], [0, 9], [4, 13], [11, 14]], B[1]);
      g.poly([[11, 9], [21, 5], [22, 9], [18, 13], [11, 14]], B[1]);
      [[3, 8], [6, 9], [16, 9], [19, 8]].forEach(([x, y]) => g.put(x, y, TAWNY.spot));
    }
    g.ellipse(11, 15, 6.6, 6.2, B[2]);                                       // body, round as a loaf
    g.ellipse(11, 16, 4.4, 4.6, B[3]);                                       // breast
    for (let y = 12; y < 20; y += 2) g.put(10 + (y % 4 ? 1 : 0), y, B[1]);   // streaks down it
    if (!wings) { g.ellipse(5.4, 15, 2.4, 5.6, B[1]); g.ellipse(16.6, 15, 2.4, 5.6, B[1]); [[5, 12], [17, 14], [5, 16], [17, 11]].forEach(([x, y]) => g.put(x, y, TAWNY.spot)); }
    const fx = 11 + turn * 1.5;
    g.ellipse(11, 6.6, 7, 5.8, B[2]);                                        // the head, big and round, no ear tufts
    g.hline(8, 1, 7, B[3]);
    g.ellipse(fx, 7.4, 5.2, 4.2, TAWNY.face[0]);                             // the face: two pale discs with a dark rim
    g.ellipse(fx - 2, 7.4, 2.6, 3, TAWNY.face[1]); g.ellipse(fx + 2, 7.4, 2.6, 3, TAWNY.face[1]);
    const eyes = turn ? [fx + 2] : [fx - 2, fx + 2];
    eyes.forEach((ex) => { if (blink) g.hline(Math.round(ex) - 1, 7, 2, TAWNY.eye); else { g.rect(Math.round(ex) - 1, 6, 2, 2, TAWNY.eye); g.put(Math.round(ex) - 1, 6, 0x6b5a48); } });
    g.put(Math.round(fx), 9, 0xc9b27a); g.put(Math.round(fx), 10, 0x9a8455); // beak
    g.hline(9, 21, 1, 0x8a7a5a); g.hline(12, 21, 1, 0x8a7a5a);              // talons
  }, C.ink);
}

export function tawny() {
  return sheet([
    tawnyBody(), tawnyBody({ blink: 1 }), tawnyBody({ turn: 1 }),   // 0-2 watching, blinking, looking away
    tawnyBody({ wings: 1 })                                          // 3 wings out
  ], 24, 24);
}

// ── the bumblebee that has run out of sugar ──

const BEE = { fur: [0x231a12, 0xd99a24, 0xf5cf55], wing: [0xc9dde6, 0xf4fbff] };
export const BEE_FUR = BEE.fur;

// a round, furry bumblebee in stripes. `wings` 0 lie folded on its back, 1 are
// up and 2 down (flying); `crawl` moves a foot
function beeBody({ wings = 0, crawl = 0 } = {}) {
  const f = BEE.fur;
  return outlined(11, 9, (g) => {
    if (wings === 1) { g.ellipse(5.4, 1.6, 1.6, 2, BEE.wing[0]); g.ellipse(7.4, 1.8, 1.5, 1.8, BEE.wing[1]); }
    g.ellipse(6, 5.4, 3.8, 2.8, f[1]);                                              // the round of it
    g.ellipse(6.4, 4.4, 2.2, 1.2, f[2]);
    g.vline(5, 3, 5, f[0]); g.vline(8, 3, 5, f[0]); g.put(10, 5, f[0]); g.put(10, 6, f[0]);   // its stripes, and the dark tail end
    g.ellipse(1.8, 5, 1.7, 1.7, f[0]); g.put(1, 4, 0x4a3a2a);                       // head
    g.put(1, 2, f[0]); g.put(0, 1, f[0]); g.put(2, 2, f[0]); g.put(3, 1, f[0]);     // feelers
    if (wings === 0) { g.ellipse(7, 3.2, 2.6, 1.1, BEE.wing[0]); g.hline(6, 3, 3, BEE.wing[1]); }
    if (wings === 2) { g.ellipse(6, 4.2, 2.6, 1, BEE.wing[0]); g.ellipse(7.6, 3.8, 2, 0.9, BEE.wing[1]); }
    if (wings === 0) [3, 6 + crawl, 8].forEach((x) => g.put(x, 8, f[0]));          // feet, when it's down on them
  }, C.ink);
}

export function bee() {
  return sheet([
    beeBody(), beeBody({ crawl: -1 }),                          // 0-1 crawling, too tired to fly
    beeBody({ wings: 1 }), beeBody({ wings: 2 })                // 2-3 flying
  ], 13, 11);
}

// ── the small brown bird — the one from your window ──

const BIRD = { b: [0x4a3a28, 0x6b5135, 0x8a6d49, 0xc9b08a], beak: 0xd9a441 };

// perched, with its wings shut, half-raised, or beating — the struggle in the thorns
function birdPerch(wing, b = BIRD.b) {
  return outlined(14, 12, (g) => {
    g.rect(10, 7, 4, 2, b[0]);                                                               // tail
    g.ellipse(7, 7, 4.2, 3.2, b[1]); g.ellipse(5.6, 8.4, 2.6, 1.6, b[3]);                    // body, pale breast
    g.ellipse(3.6, 4.4, 2.8, 2.6, b[1]); g.ellipse(4, 3.6, 1.6, 1.2, b[2]);                  // head
    g.put(0, 5, BIRD.beak); g.put(1, 5, BIRD.beak); g.put(3, 4, EYE);
    if (wing === 0) { g.ellipse(8.4, 6.8, 3, 1.8, b[0]); g.hline(7, 6, 3, b[2]); }
    if (wing === 1) { g.poly([[6, 6], [10, 6], [12, 1], [9, 2]], b[0]); g.line(7, 5, 10, 2, b[2]); }
    if (wing === 2) { g.poly([[6, 6], [10, 5], [13, 8], [9, 9]], b[0]); g.hline(8, 7, 3, b[2]); }
    g.put(6, 10, BIRD.beak); g.put(6, 11, BIRD.beak); g.put(8, 10, BIRD.beak); g.put(8, 11, BIRD.beak);   // feet
  }, C.ink);
}

function birdFly(beat, b = BIRD.b) {
  return outlined(16, 13, (g) => {
    const y = [6, 7, 7, 6][beat];
    g.rect(11, y, 4, 2, b[0]); g.put(15, y - 1, b[0]);                                       // tail spread behind
    // the far wing, a beat behind the near one
    if (beat === 0) g.poly([[6, y - 1], [9, y - 1], [12, y - 6], [9, y - 5]], b[0]);
    if (beat === 2) g.poly([[6, y + 1], [9, y + 1], [11, y + 5], [8, y + 4]], b[0]);
    g.ellipse(7.5, y, 4.6, 2.4, b[1]); g.ellipse(6, y + 1.2, 3, 1.2, b[3]);                  // body
    g.ellipse(3, y - 0.6, 2.6, 2.2, b[1]); g.ellipse(3.4, y - 1.2, 1.4, 1, b[2]);            // head, stretched forward
    g.put(0, y, BIRD.beak); g.put(2, y - 1, EYE);
    // the near wing
    if (beat === 0) { g.poly([[5, y - 1], [9, y - 1], [9, y - 7], [6, y - 5]], b[2]); g.line(6, y - 2, 8, y - 6, b[3]); }
    if (beat === 1 || beat === 3) { g.poly([[5, y - 1], [10, y - 1], [12, y - 3], [7, y - 3]], b[2]); g.hline(7, y - 2, 4, b[3]); }
    if (beat === 2) { g.poly([[5, y], [9, y], [9, y + 5], [6, y + 4]], b[2]); g.line(6, y + 1, 8, y + 4, b[0]); }
  }, C.ink);
}

export function bird() {
  return sheet([birdPerch(0), birdPerch(1), birdPerch(2), birdFly(0), birdFly(1), birdFly(2), birdFly(3)], 18, 15);
}

// ── the small life of the road (src/world/life.js): nobody you have to help,
// only who else is about ──

// the great tits that hop about on the road in twos and threes: blue-grey and
// yellow, so nobody takes one for the brown bird from the window. standing,
// head down pecking, and flying
const TIT = [0x2f3f4a, 0x56788a, 0x87a9b5, 0xecd05c];
function titPeck() {
  const b = TIT;
  return outlined(14, 12, (g) => {
    g.rect(10, 4, 4, 2, b[0]);                                                               // tail up
    g.ellipse(7, 7, 4.2, 3, b[1]); g.ellipse(5.8, 8.6, 2.6, 1.4, b[3]);
    g.ellipse(3.2, 8.4, 2.6, 2.4, b[1]); g.ellipse(3.6, 7.6, 1.4, 1.1, b[2]);                // head down at the ground
    g.put(1, 10, BIRD.beak); g.put(1, 11, BIRD.beak); g.put(2, 8, EYE);
    g.ellipse(8.4, 6.4, 3, 1.7, b[0]); g.hline(7, 6, 3, b[2]);
    g.put(6, 10, BIRD.beak); g.put(6, 11, BIRD.beak); g.put(8, 10, BIRD.beak); g.put(8, 11, BIRD.beak);
  }, C.ink);
}
export function tit() {
  const b = TIT;
  return sheet([birdPerch(0, b), titPeck(), birdFly(0, b), birdFly(1, b), birdFly(2, b), birdFly(3, b)], 18, 15);
}

// a butterfly: wings open, half shut, shut (no outline: it's too small to carry one)
export function butterfly(wing, edge) {
  const one = (open) => {
    const g = new Img(9, 8);
    if (open === 2) { g.poly([[4, 4], [1, 0], [0, 2], [1, 4]], wing); g.poly([[4, 4], [7, 0], [8, 2], [7, 4]], wing); g.rect(2, 5, 2, 2, wing); g.rect(5, 5, 2, 2, wing);
      g.put(0, 1, edge); g.put(1, 0, edge); g.put(8, 1, edge); g.put(7, 0, edge); }
    if (open === 1) { g.poly([[4, 4], [2, 0], [2, 4]], wing); g.poly([[4, 4], [6, 0], [6, 4]], wing); g.put(3, 5, wing); g.put(5, 5, wing); g.put(2, 0, edge); g.put(6, 0, edge); }
    if (open === 0) { g.rect(4, 0, 3, 4, wing); g.rect(4, 4, 2, 2, wing); g.put(6, 0, edge); g.put(6, 1, edge); }
    g.vline(4, 4, 2, 0x4a3426);
    return g;
  };
  return sheet([one(2), one(1), one(0)], 9, 8);
}

// a frog on the bank: sitting, its throat out, and stretched out in a leap
const FROG = [0x3d5a2c, 0x5f8a3c, 0x8bb457, 0xdfe3b0];
export function frog() {
  const f = FROG;
  const sit = (throat) => outlined(12, 9, (g) => {
    g.ellipse(6.4, 5.6, 4.4, 2.8, f[1]); g.ellipse(7, 4.6, 2.8, 1.4, f[2]);
    g.ellipse(3.2, 4, 2.4, 1.9, f[1]); g.rect(2, 1, 2, 2, f[2]); g.put(2, 2, EYE);           // head, and the eye standing up from it
    g.ellipse(2.8, 5.8, throat ? 2 : 1.4, throat ? 1.6 : 1, f[3]);
    g.rect(7, 7, 4, 2, f[0]); g.rect(3, 7, 2, 2, f[1]);
  }, C.ink);
  const leap = outlined(16, 9, (g) => {
    g.ellipse(6, 4, 4.4, 2.2, f[1]); g.ellipse(6, 3.2, 2.8, 1, f[2]); g.rect(2, 1, 2, 2, f[2]); g.put(2, 2, EYE);
    g.hline(3, 6, 4, f[3]); g.line(9, 4, 13, 6, f[0]); g.line(9, 5, 13, 7, f[0]); g.hline(13, 7, 3, f[0]); g.line(3, 5, 1, 7, f[1]);
  }, C.ink);
  return sheet([sit(false), sit(true), leap], 18, 11);
}

// ── the bullfinches, down in the snow in Hjalmar's storm ──
//
// small and round: a black cap, a grey back, black wings with a white bar
// and a white rump; the cock's breast and cheeks rose-red, the hen's a warm
// grey. Drawn pixel by pixel (they're too small for shapes), from these maps:
// k black, g/G grey back, r/R/q breast (mid, light, shadow), b the wing's bar,
// w white, e the eye catching the light, n the stubby beak, l legs.

const FINCH = { k: 0x17161b, g: 0x7f8692, G: 0xa3aab4, b: 0xd9dde3, w: 0xf0f2f4, e: 0xe4ebf2, n: 0x3a3840, l: 0x2a272c };
const COCK = { r: 0xc9502f, R: 0xe2724f, q: 0x9c3a26 };
const HEN = { r: 0x958476, R: 0xb09f90, q: 0x74655c };
const FINCH_MAPS = {
  puffed: [            // fluffed up into a ball against the cold
    '..........',
    '..kkk.....',
    '.kkkkkGG..',
    'nkekkgggg.',
    'nkrrrgggg.',
    '.rRrrbbbkk',
    '.rRrkkkkkk',
    '.rrrrkkww.',
    '..qqqqqw..'
  ],
  ruffled: [           // the wind getting into its feathers
    '..........',
    '..kkk.G.G.',
    '.kkkkkGGg.',
    'nkekkgggg.',
    'nkrrrggggg',
    '.rRrrbbbkk',
    '.rRrkkkkkk',
    '.rrrrkkww.',
    '..qqqqqw..'
  ],
  sleek: [             // up on its legs, head up
    '..kkk.....',
    '.kkkkk....',
    'nkekkgGG..',
    'nkrrrgggG.',
    '.rRrrbbbkk',
    '..rRkkkkkk',
    '..rrrkkww.',
    '...qqqqw..',
    '....l.l...'
  ],
  hop: [
    '.kkk......',
    'kkkkkG....',
    'kekkgGGG..',
    'nrrrggggkk',
    '.rRrbbbkkk',
    '.rRkkkkkk.',
    '.rrrkkww..',
    '..qqqqw...',
    '.....ll...'
  ],
  wingsUp: [
    '.......kk.',
    '..kkk.kbk.',
    '.kkkkkbk..',
    'nkekkbkG..',
    'nkrrrkgggk',
    '.rRrrggggk',
    '..rRrrggw.',
    '...qqqqw..',
    '....l.l...'
  ],
  wingsDown: [
    '..kkk.....',
    '.kkkkk....',
    'nkekkgGG..',
    'nkrrrgggG.',
    '.rRrkkkkkk',
    '..rRkbbbkk',
    '..rrrkbbk.',
    '...qqqkbk.',
    '....l.lk..'
  ],
  flyUp: [
    '......kk..',
    '.....kbk..',
    '.kk.kbk...',
    'kekkkgGG..',
    'nrrrgggwkk',
    '.rRrrgggkk',
    '..qqqqq...',
    '..........',
    '..........'
  ],
  flyMid: [
    '..........',
    '..........',
    '.kk.......',
    'kekkkgGG..',
    'nrrkkkkwkk',
    '.rRrbbbbkk',
    '..qqqqq...',
    '..........',
    '..........'
  ],
  flyDown: [
    '..........',
    '..........',
    '.kk.......',
    'kekkkgGG..',
    'nrrrggggkk',
    '.rRkkkkwkk',
    '..qkbbk...',
    '....kbk...',
    '....kk....'
  ]
};

function finchFrame(map, colours, spiky = false) {
  const img = outlined(10, 9, (g) => {
    map.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') g.put(x, y, colours[ch]); }));
  }, C.ink);
  // shaking the snow out of its feathers: every one of them stood out
  if (spiky) [[3, 1], [6, 1], [9, 2], [11, 5], [10, 9], [6, 10], [2, 10], [0, 7]].forEach(([x, y]) => { if (!img.alpha(x, y)) img.put(x, y, colours.G); });
  return img;
}

export function bullfinch(hen = false) {
  const c = { ...FINCH, ...(hen ? HEN : COCK) }, m = FINCH_MAPS;
  return sheet([
    finchFrame(m.puffed, c), finchFrame(m.ruffled, c),                        // 0-1 a ball in the snow, shivering
    finchFrame(m.sleek, c), finchFrame(m.hop, c),                             // 2-3 up on its legs, a hop
    finchFrame(m.wingsUp, c), finchFrame(m.wingsDown, c),                     // 4-5 trying its wings
    finchFrame(m.puffed, c, true),                                            // 6 shaking the snow off
    finchFrame(m.flyUp, c), finchFrame(m.flyMid, c), finchFrame(m.flyDown, c)  // 7-9 flying
  ], 12, 11);
}

// frame numbers, for the scenes
export const FRAMES = {
  horse: { size: [BUILDS.horse.w + 2, BUILDS.horse.h + 2], idle: [0, 3], walk: [4, 11], graze: [12, 13], eat: [14, 15] },
  foal: { size: [BUILDS.foal.w + 2, BUILDS.foal.h + 2], idle: [0, 3], walk: [4, 11], graze: [12, 13], eat: [14, 15] },
  cat: { size: [28, 20], walk: [0, 3], sit: [4, 5], scared: 6, held: 7 },
  rabbit: { size: [22, 17], sit: [0, 1], hop: [2, 5] },
  bird: { size: [18, 15], perch: 0, struggle: [1, 2], fly: [3, 6] },
  doe: { size: [DEER_BUILD.doe.w + 2, DEER_BUILD.doe.h + 2], idle: [0, 1], walk: [2, 7], leap: 8, nose: 9, frightened: 10 },
  fawn: { size: [DEER_BUILD.fawn.w + 2, DEER_BUILD.fawn.h + 2], idle: [0, 1], walk: [2, 7], leap: 8, nose: 9, frightened: 10, struggle: [11, 12], down: [13, 14] },
  'doe-far': { size: [DEER_BUILD.far.w + 2, DEER_BUILD.far.h + 2], idle: [0, 1], walk: [2, 7], nose: 9 },
  fox: { size: [FOX_SIZE[0] + 2, FOX_SIZE[1] + 2], idle: [0, 1], walk: [2, 7], leap: 8, shake: [9, 10], swim: [11, 12], lie: [13, 14], rest: 15, haul: [16, 17] },
  badger: { size: [BADGER_SIZE[0] + 2, BADGER_SIZE[1] + 2], idle: 0, listen: 1, walk: [2, 7], sniff: [8, 9], afraid: 10, asleep: [11, 12] },
  stag: { size: [68, 38], watching: [0, 2], drinking: 3, tired: [4, 5], asleep: [6, 7] },
  moose: { size: [MOOSE_BUILD.w + 2, MOOSE_BUILD.h + 2], graze: [0, 2], rising: 3, looking: [4, 6], stamp: 7, walk: [8, 15] },
  squirrel: { size: [30, 20], sit: [0, 1], alert: 2, run: [3, 6], holding: 7, peek: 8 },
  duck: { size: [26, 18], stand: [0, 1], call: 2, walk: [3, 4], swim: [5, 6] },
  duckling: { size: [14, 12], stand: 0, peep: 1, walk: [2, 3], hop: 4, swim: 5, held: [6, 7] },
  turtle: { size: [26, 16], back: [0, 1], shy: 2, walk: [3, 4] },
  fish: { size: [22, 15], gasping: [0, 1], flap: [2, 3], held: 4 },
  owlet: { size: [14, 15], sit: [0, 1], call: 2, wobble: [3, 4] },
  tawny: { size: [24, 24], watch: [0, 2], fly: 3 },
  bee: { size: [13, 11], tired: [0, 1], fly: [2, 3] },
  bullfinch: { size: [12, 11], puffed: 0, shiver: 1, sleek: 2, hop: 3, flutter: [4, 5], shake: 6, fly: [7, 9] }
};
