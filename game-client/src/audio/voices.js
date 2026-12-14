// The voices: ElevenLabs voice ids (not secret — they only name a voice; the
// API key that pays for using it stays in your terminal). Each traveler says
// their own thoughts; at the end, the one you didn't choose is the one crying
// by the tree, and speaks in their own voice there. And Hjalmar, the knight,
// says the few things he says on his own road.
//
// Recorded by tools/voices.mjs into src/audio/voices/<traveler>/<line>.mp3.

export const VOICES = {
  'lpc-khatira': '7Oe5w10Lkmw2m7thw7Bq',          // Khatira — a young woman
  'lpc-oliver': 'sy82hnCq3jGxFihPCnOh',           // Oliver — a young man
  'lpc-hjalmar': '4hO6XcDBaxgy2OqReu2N'           // Hjalmar — the knight (chosen with --design hjalmar, then --keep)
};

// whose lines are where: everything said on Hjalmar's road is his, and only
// his; everything else is the two travelers'
export const ROADS = { 'lpc-hjalmar': ['knight/', 'scenes/KnightScene.js'] };

// ElevenLabs' most natural voice model
export const MODEL = 'eleven_v3';

// how each voice is described, to design it (node tools/voices.mjs --design khatira):
// a real person quietly thinking to themselves — not performing — young, with a
// light Scandinavian accent, close and unhurried
export const DESCRIPTIONS = {
  'lpc-khatira': 'A young Swedish woman in her mid-twenties, speaking English with a soft, light Scandinavian accent. She is quietly thinking to herself, not performing: gentle, close and unhurried, warm but a little shy, curious about the world around her. Calm, natural pacing with small pauses. Intimate, close-microphone studio quality, no background noise.',
  // (his first voice, made from "intimate, close-microphone, low and quiet", came out whispery, like ASMR:
  // this one asks for an ordinary speaking voice, said out loud)
  'lpc-oliver': 'A young Swedish man in his mid-twenties, speaking English with a light Scandinavian accent. A clear, natural speaking voice at an ordinary conversational volume, like a friendly, down-to-earth guy talking to himself out loud on a walk through the woods: calm, warm and thoughtful, a little dry, with some lightness in it. A full, steady voice, medium-low pitch, relaxed natural pacing. Clean studio recording, no background noise.',
  // (he should sound like a KNIGHT: deep, dark, American, said out loud, and not old. So far, at their
  // middle pitch: deep and dark, about 75 Hz, was the closest; lighter and friendlier, about 95 Hz, was
  // worse, with an accent; "plain, everyday English" and "an ordinary conversational voice" came out 84-95 Hz
  // and like any man, not a knight; "an old knight in his fifties" and "a weathered old warrior in his
  // sixties, gravelly" came out sounding old: raspy all the way through, with hardly a clear note in them.
  // So this asks for a knight in his prime with a smooth voice, and nothing old, tired or worn: how tired
  // or sad a line is comes from its feeling, below. Two ages to choose between by ear; --design makes
  // three of each)
  'lpc-hjalmar': [
    { kind: 'knight in his thirties', text: 'A knight in his early thirties, in the prime of his life, like the hero of a fantasy film: tall and strong, with a very deep, dark bass-baritone voice, smooth, rich and resonant, and a standard American accent. A full, firm chest voice, said out loud with quiet confidence and authority: never whispering, never breathy, not ASMR. Noble and calm, a man of few words, with a gentle warmth under the strength. Steady, measured pacing. Clean studio recording, no background noise.' },
    { kind: 'knight about forty', text: 'A knight of about forty, at the height of his strength, like a dark, serious hero from a fantasy film: big and powerful, with a very deep, dark bass voice, low, smooth and resonant, and a standard American accent. He speaks out loud in a strong, steady chest voice that carries authority: never whispering, never breathy, not ASMR. Quiet and serious, a man of few words, but kind and gentle underneath. Steady, measured pacing. Clean studio recording, no background noise.' }
  ]
};

// what the voices say while they're being chosen: lines from the game (100 to 1000 letters)
export const SAMPLE = "that bird again. every morning it sings at my window, and then it flies north. today i'm going to see where it goes. a fish — in a puddle, on the road. the high water must have left it here.";
// (Hjalmar's: his lines, with a few words round them so they're said the way he means them: on their own,
// without the badger, "you can't see me, can you" sounds like a threat)
export const SAMPLES = {
  'lpc-hjalmar': "they always run. every one of them, from the armour, from the sword. from me. ...but you're not running. come on, out of the wind. there. go to your mother. good. off you go, home now. ...hello up there."
};

// how a line is said: an ElevenLabs v3 audio tag, put in front of the words
// when they're recorded (never shown on the screen). Keyed by the line exactly
// as it's written in the game. So far only Hjalmar's: if his come out well,
// the travelers' lines can have them too (and be recorded again, --redo)
export const FEELINGS = {
  'they always run.': 'tired',
  "it isn't the sword.": 'sad',
  "you're not running.": 'surprised',
  "you can't see me, can you.": 'gently',
  "your home's under the snow.": 'softly',
  '...hello.': 'moved, softly',
  'go on. home.': 'warmly',
  "it's caught under the tree.": 'worried',
  'there. go to your mother.': 'relieved',
  "it's gone through the ice.": 'alarmed',
  'too heavy. i need something long.': 'thinking',
  'good. off you go.': 'warmly',
  "they're too cold to fly.": 'worried',
  'come on. out of the wind.': 'gently',
  '...hello up there.': 'quiet laugh',
  "...they're not running.": 'quietly, almost smiling'
};
