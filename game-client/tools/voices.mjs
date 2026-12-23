// Records the voices with ElevenLabs: every line the game can say — each
// thought, and each line of the talk at the end — in both travelers' voices,
// and the few things Hjalmar says on his own road in his (src/audio/voices.js
// names them, and says whose lines are where), into src/audio/voices/.
//
// It finds the lines itself, by reading the game: whatever is handed to
// showThought(...) or guide.say(...), and the { who, text } lines of a talk.
// A line that's changed gets recorded afresh; the old recording is left until
// you tidy it away. A line with a feeling in src/audio/voices.js (FEELINGS) is
// recorded with it, as an audio tag in front of the words: "[tired] they always run."
//
// It needs your ElevenLabs API key in the environment, set in your own
// terminal (it's never written anywhere, and never printed):
//
//   export ELEVENLABS_API_KEY=...              (then, from game-client/)
//   node tools/voices.mjs --design khatira     make a few versions of her voice to listen to (or oliver, or hjalmar)
//   node tools/voices.mjs --keep khatira 2     keep version 2: it's saved to your account, and its id goes in the game
//   node tools/voices.mjs --voices             your ElevenLabs voices, with their ids
//   node tools/voices.mjs --lines              every line the game can say (no key needed)
//   node tools/voices.mjs --list               what isn't recorded yet, and roughly what it costs
//   node tools/voices.mjs                      record everything that isn't recorded yet
//   node tools/voices.mjs oliver               …only Oliver's (or khatira, or hjalmar)
//   node tools/voices.mjs --redo "a moose"     record again the lines with these words in them
//   node tools/voices.mjs --tidy               delete recordings of lines the game no longer has
//
// Each line is saved as soon as it's recorded, so you can stop and carry on later.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lineKey, spokenText } from '../src/audio/speech.js';
import { VOICES, ROADS, MODEL, DESCRIPTIONS, SAMPLE, SAMPLES, FEELINGS } from '../src/audio/voices.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const OUT = path.join(SRC, 'audio/voices');
const API = 'https://api.elevenlabs.io/v1';
const CREDITS_PER_CHARACTER = 1;          // ElevenLabs v3: one credit a character

// ── finding the lines ──

function sourceFiles(dir, found = []) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    if (fs.statSync(p).isDirectory()) { if (!['audio', 'dev'].includes(name)) sourceFiles(p, found); }
    else if (p.endsWith('.js')) found.push(p);
  }
  return found;
}

// the string literals in a piece of code: [{ text, dynamic }]
function literals(code) {
  const out = [];
  for (const m of code.matchAll(/(['"`])((?:\\.|(?!\1)[^\\])*)\1/g)) {
    const raw = m[2];
    if (m[1] === '`' && raw.includes('${')) { out.push({ text: raw, dynamic: true }); continue; }
    out.push({ text: raw.replace(/\\(['"`\\])/g, '$1').replace(/\\n/g, ' '), dynamic: false });
  }
  return out;
}

// the first argument of the call whose "(" is at `open`
function firstArgument(src, open) {
  let depth = 0, quote = null;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (quote) { if (c === '\\') i++; else if (c === quote) quote = null; continue; }
    if (c === '\'' || c === '"' || c === '`') { quote = c; continue; }
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') { depth--; if (depth === 0) return src.slice(open + 1, i); }
    else if (c === ',' && depth === 1) return src.slice(open + 1, i);
  }
  return '';
}

// all the arguments of the call whose "(" is at `open`
function argumentsOf(src, open) {
  const out = [];
  let depth = 0, quote = null, start = open + 1;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (quote) { if (c === '\\') i++; else if (c === quote) quote = null; continue; }
    if (c === '\'' || c === '"' || c === '`') { quote = c; continue; }
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') { depth--; if (depth === 0) { out.push(src.slice(start, i)); return out; } }
    else if (c === ',' && depth === 1) { out.push(src.slice(start, i)); start = i + 1; }
  }
  return out;
}

// what's handed in as `name`, when it's a method's parameter: setDown(thought) {…}
// → the words at that place in every setDown(…) in the same file
function passedIn(src, name) {
  const found = [];
  for (const d of src.matchAll(new RegExp(`^\\s*([A-Za-z_$][\\w$]*)\\(([^)]*)\\)\\s*\\{`, 'gm'))) {
    const at = d[2].split(',').map((p) => p.trim().split('=')[0].trim()).indexOf(name);
    if (at < 0) continue;
    for (const c of src.matchAll(new RegExp(`(?<![\\w$])${d[1]}\\(`, 'g'))) {
      if (c.index > d.index - 1 && c.index < d.index + d[0].length) continue;          // the definition itself
      const a = argumentsOf(src, c.index + c[0].length - 1)[at];
      if (a) found.push(a);
    }
  }
  return found.join(',');
}

// what `name` was set to, in the same file
function definition(src, name) {
  const m = src.match(new RegExp(`(?:const|let|var)\\s+${name}\\s*=([\\s\\S]*?);\\n`));
  return m ? m[1] : '';
}

// whose line it is, from where it's said: Hjalmar's on his road (ROADS), or
// null — the two travelers', both of them
function ownerOf(where) {
  const file = where.split(path.sep).join('/');
  return Object.keys(ROADS).find((who) => ROADS[who].some((place) => file.startsWith(place))) || null;
}

export function collectLines() {
  const lines = new Map(), dynamic = [];
  const add = (text, where) => {
    if (!/[a-z]/i.test(text) || text.length < 2) return;
    const key = lineKey(text);
    if (!lines.has(key)) lines.set(key, { key, text, spoken: spokenText(text), where, owner: ownerOf(where) });
  };
  for (const file of sourceFiles(SRC)) {
    const src = fs.readFileSync(file, 'utf8');
    const where = path.relative(SRC, file);
    // thoughts: showThought(…) and guide.say(…) — not where they're defined
    for (const m of src.matchAll(/(?:showThought|guide\.say)\(/g)) {
      const before = src.slice(Math.max(0, m.index - 30), m.index);
      if (/^\s*$/.test(before.split('\n').pop()) && /\)\s*\{/.test(src.slice(m.index, m.index + 80).split('\n')[0])) continue;   // a definition
      let arg = firstArgument(src, m.index + m[0].length - 1).trim();
      if (/^[A-Za-z_$][\w$]*$/.test(arg)) arg = definition(src, arg) || passedIn(src, arg);   // said from a variable: what it was set to, or what was handed in
      literals(arg).forEach((l) => (l.dynamic ? dynamic.push(`${where}: ${l.text}`) : add(l.text, where)));
    }
    // a puzzle's own small helper, say(id, text) → showThought(text): the words are its second argument
    if (/const say = \(\w+, \w+/.test(src)) {
      for (const m of src.matchAll(/(?<![.\w])say\(/g)) {
        const all = argumentsOf(src, m.index + m[0].length - 1).slice(1).join(',');
        literals(all).forEach((l) => (l.dynamic ? dynamic.push(`${where}: ${l.text}`) : add(l.text, where)));
      }
    }
    // the bird's stops: { seen: '…', gone: '…' } (src/world/guideBird.js)
    for (const m of src.matchAll(/\b(?:seen|gone):\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/g)) {
      add(m[2].replace(/\\(['"`\\])/g, '$1'), where);
    }
    // a talk: { who: '…', text: '…' }
    for (const m of src.matchAll(/who:\s*['"][a-z]+['"]\s*,\s*text:\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/g)) {
      add(m[2].replace(/\\(['"`\\])/g, '$1'), where);
    }
  }
  return { lines: [...lines.values()], dynamic };
}

// ── the commands ──

const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const value = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : null; };
const travelers = Object.keys(VOICES);
const short = (id) => id.replace(/^lpc-/, '');
const only = travelers.filter((t) => args.includes(short(t)));
const who = only.length ? only : travelers;
const file = (traveler, line) => path.join(OUT, traveler, `${line.key}.mp3`);
// whether `traveler` says `line`: their own road's lines, or (for the two
// travelers) everything that isn't anyone's own
const says = (traveler, line) => (line.owner ? line.owner === traveler : !ROADS[traveler]);
// what's sent to be said: the words, with the feeling to say them with in front
const toSay = (line) => (FEELINGS[line.text] ? `[${FEELINGS[line.text]}] ${line.spoken}` : line.spoken);

const { lines, dynamic } = collectLines();

if (flag('--lines')) {
  lines.forEach((l) => console.log(`${l.key}  ${l.owner ? `(${short(l.owner)}) ` : ''}${toSay(l)}${l.spoken !== l.text ? '   (written: ' + l.text + ')' : ''}`));
  const credits = travelers.reduce((n, t) => n + lines.filter((l) => says(t, l)).reduce((m, l) => m + toSay(l).length, 0), 0) * CREDITS_PER_CHARACTER;
  console.log(`\n${lines.length} lines — about ${credits} credits for all the voices`);
  if (dynamic.length) console.log(`\nput together as the game runs, so they can't be recorded ahead:\n  ${dynamic.join('\n  ')}`);
  process.exit(0);
}

if (flag('--tidy')) {
  const keys = new Set(lines.map((l) => l.key));
  let gone = 0;
  for (const traveler of travelers) {
    const dir = path.join(OUT, traveler);
    if (!fs.existsSync(dir)) continue;
    for (const name of fs.readdirSync(dir)) {
      if (name.endsWith('.mp3') && !keys.has(name.slice(0, -4))) { fs.unlinkSync(path.join(dir, name)); gone++; }
    }
  }
  console.log(`deleted ${gone} recording${gone === 1 ? '' : 's'} of lines the game no longer has.`);
  process.exit(0);
}

// (a voice nobody's chosen yet can't record anything: it's left out, and said so)
const voiceless = who.filter((t) => !VOICES[t]);
const recording = who.filter((t) => VOICES[t]);
const choose = (t) => `no voice for ${short(t)} yet — make one first:  node tools/voices.mjs --design ${short(t)}`;

const redo = value('--redo');
const jobs = [];
for (const traveler of recording) {
  for (const line of lines) {
    if (!says(traveler, line)) continue;
    if (redo ? line.text.includes(redo) : !fs.existsSync(file(traveler, line))) jobs.push({ traveler, line });
  }
}

if (flag('--list')) {
  const chars = jobs.reduce((n, j) => n + toSay(j.line).length, 0);
  recording.forEach((t) => console.log(`${short(t).padEnd(8)} ${jobs.filter((j) => j.traveler === t).length} lines to record`));
  voiceless.forEach((t) => console.log(`${short(t).padEnd(8)} ${lines.filter((l) => says(t, l)).length} lines, once there's a voice (--design ${short(t)})`));
  console.log(`\nabout ${chars * CREDITS_PER_CHARACTER} credits (${chars} characters, ${MODEL})`);
  process.exit(0);
}

const key = process.env.ELEVENLABS_API_KEY;
if (!key) {
  console.error('set ELEVENLABS_API_KEY in this terminal first:  export ELEVENLABS_API_KEY=...');
  process.exit(1);
}

if (flag('--voices')) {
  const response = await fetch(`${API}/voices`, { headers: { 'xi-api-key': key } });
  if (!response.ok) { console.error(`couldn't list your voices: ${response.status} ${(await response.text()).slice(0, 300)}`); process.exit(1); }
  const { voices } = await response.json();
  voices.forEach((v) => console.log(`${v.voice_id}   ${v.name}${v.category ? `   (${v.category})` : ''}`));
  console.log('\nput the two you want in src/audio/voices.js — or send them to Claude.');
  process.exit(0);
}

// ── choosing a voice: a few versions from its description, to listen to; then keep one ──
const PREVIEWS = path.join(ROOT, 'voice-previews');
const travelerNamed = (name) => travelers.find((t) => short(t) === name);
// a traveler's description: one, or a few kinds of voice ({ kind, text }) to compare by ear
const kindsOf = (traveler) => [].concat(DESCRIPTIONS[traveler]).map((d) => (typeof d === 'string' ? { kind: '', text: d } : d));

if (flag('--design')) {
  const traveler = travelerNamed(value('--design'));
  if (!traveler) { console.error(`which voice? --design ${travelers.map(short).join(' or --design ')}`); process.exit(1); }
  const kinds = kindsOf(traveler);
  console.log(`designing ${short(traveler)}'s voice — a few versions${kinds.length > 1 ? ` of each of ${kinds.length} kinds` : ''}, this takes a little while …`);
  const made = [];                                                  // every version, in the order of its file
  for (const [k, { text }] of kinds.entries()) {
    const response = await fetch(`${API}/text-to-voice/design?output_format=mp3_44100_128`, {
      method: 'POST',
      headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ voice_description: text, text: SAMPLES[traveler] || SAMPLE, model_id: 'eleven_ttv_v3' })
    });
    if (!response.ok) { console.error(`couldn't design it: ${response.status} ${(await response.text()).slice(0, 300)}`); process.exit(1); }
    const { previews } = await response.json();
    previews.forEach((p) => made.push({ id: p.generated_voice_id, kind: k, audio: p.audio_base_64 }));
  }
  // only once they've all come: the files and the list of them change together
  fs.mkdirSync(PREVIEWS, { recursive: true });
  made.forEach(({ audio }, i) => fs.writeFileSync(path.join(PREVIEWS, `${short(traveler)}-${i + 1}.mp3`), Buffer.from(audio, 'base64')));
  fs.readdirSync(PREVIEWS).forEach((f) => {                         // and none left over from a bigger batch before
    const n = f.match(new RegExp(`^${short(traveler)}-(\\d+)\\.mp3$`));
    if (n && Number(n[1]) > made.length) fs.unlinkSync(path.join(PREVIEWS, f));
  });
  fs.writeFileSync(path.join(PREVIEWS, `${short(traveler)}.json`), JSON.stringify(made.map(({ id, kind }) => ({ id, kind }))));
  console.log(`\n${made.length} versions, in game-client/voice-previews/. listen to them:`);
  made.forEach(({ kind }, i) => {
    // which kind on a line of its own, so every command below can be copied and run as it is
    if (i === 0 || kind !== made[i - 1].kind) console.log(kinds[kind].kind ? `\n  ${kinds[kind].kind}:` : '');
    console.log(`  afplay voice-previews/${short(traveler)}-${i + 1}.mp3`);
  });
  console.log(`\nor all of them, one after another:\n  for i in {1..${made.length}}; do echo $i; afplay voice-previews/${short(traveler)}-$i.mp3; done`);
  console.log(`\nthen keep the one you like, with its number at the end:\n  node tools/voices.mjs --keep ${short(traveler)} 1`);
  console.log(`\nor none of them? make new ones:\n  node tools/voices.mjs --design ${short(traveler)}`);
  process.exit(0);
}

if (flag('--keep')) {
  const traveler = travelerNamed(value('--keep'));
  const n = Number(args[args.indexOf('--keep') + 2]);
  const saved = traveler && path.join(PREVIEWS, `${short(traveler)}.json`);
  if (!traveler || !n || !fs.existsSync(saved)) { console.error('keep which? e.g. --keep khatira 2 (after --design khatira)'); process.exit(1); }
  const version = JSON.parse(fs.readFileSync(saved, 'utf8'))[n - 1];
  if (!version) { console.error(`there's no version ${n} — look in voice-previews/`); process.exit(1); }
  const { id: generated, kind = 0 } = typeof version === 'string' ? { id: version } : version;   // (older lists are only the ids)
  const kinds = kindsOf(traveler);
  const response = await fetch(`${API}/text-to-voice`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ voice_name: `northward ${short(traveler)}`, voice_description: (kinds[kind] || kinds[0]).text, generated_voice_id: generated })
  });
  if (!response.ok) { console.error(`couldn't keep it: ${response.status} ${(await response.text()).slice(0, 300)}`); process.exit(1); }
  const { voice_id: id } = await response.json();
  // and into the game
  const config = path.join(SRC, 'audio/voices.js');
  const text = fs.readFileSync(config, 'utf8').replace(new RegExp(`('${traveler}':\\s*)'[^']*'`), `$1'${id}'`);
  fs.writeFileSync(config, text);
  console.log(`kept: "northward ${short(traveler)}" is saved in your ElevenLabs voices (${id}), and the game uses it now.`);
  process.exit(0);
}

if (voiceless.length) {
  voiceless.forEach((t) => console.log(choose(t)));
  if (!recording.length) process.exit(1);
  console.log('');
}
if (!jobs.length) { console.log('nothing to record — every line is here.'); process.exit(0); }

async function record({ traveler, line }) {
  const response = await fetch(`${API}/text-to-speech/${VOICES[traveler]}?output_format=mp3_44100_64`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({ text: toSay(line), model_id: MODEL })
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`${response.status} ${detail.slice(0, 300)}`);
  }
  fs.mkdirSync(path.join(OUT, traveler), { recursive: true });
  fs.writeFileSync(file(traveler, line), Buffer.from(await response.arrayBuffer()));
}

let made = 0;
const failed = [];
for (const [i, job] of jobs.entries()) {
  process.stdout.write(`[${i + 1}/${jobs.length}] ${short(job.traveler)}: ${toSay(job.line).slice(0, 60)} … `);
  try {
    await record(job);
    made += 1;
    console.log('done');
  } catch (err) {
    failed.push(job);
    console.log(`couldn't: ${err.message}`);
    if (/^40[12]/.test(err.message)) { console.error('\nthe key or the voice id isn\'t right — stopping here.'); break; }
  }
}
console.log(`\nrecorded ${made}${failed.length ? `; couldn't record ${failed.length} — run it again to try those` : ''}.`);
