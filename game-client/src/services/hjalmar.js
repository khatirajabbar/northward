import { auth } from './auth.js';
import { game } from './game.js';
import { leaderboard } from './leaderboard.js';

// Hjalmar, the red knight, waits at the end of the forest road: whoever has
// walked it to the end can choose him, and walk his own short road.
//
// Who has him is kept in two places, and either is enough:
//   this browser: once the road has been walked here, with an account or
//     without one (walking without an account, it's the only place it's kept)
//   an account: the game service keeps a knight traveler for it, made locked,
//     and unlocked once the road's been walked (PATCH playercharacter/unlock-knight)
// An account signed in where the road was walked is given him too, and so is
// one that walked it before there was a knight to meet (it has a time on the
// leaderboard). Then he's there for it on any device.
const KEPT = 'northward.hjalmar';            // the road was walked to its end in this browser
const SEEN = 'northward.hjalmar-seen';       // …and he's been met (till then, he's new)
const KNIGHT_TYPE = 'knight';                // (what the game service calls him)
const NAME = 'Hjalmar';

function kept(key) {
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function keep(key) {
  try {
    window.localStorage.setItem(key, '1');
  } catch {
    // a browser that won't keep it: then he's here for this visit only
  }
}

const shrug = (err) => console.warn('hjalmar:', err.message);

export const hjalmar = {
  account: null,      // the account (its user id) the game service has unlocked him for
  walked: null,       // an account known to have walked the road (it's on the leaderboard)
  asked: null,        // whose leaderboard times we've asked for, this visit
  giving: null,       // the unlocking on its way, if it is

  // can he be chosen, here and now?
  has() {
    if (kept(KEPT)) return true;
    if (!auth.isAuthenticated()) return false;
    const who = auth.user.userId;
    return this.account === who || this.walked === who;
  },

  // he's been met: at the end of the road, or on the board where you choose
  seen() { return kept(SEEN); },
  see() { keep(SEEN); },

  // the road has been walked to its end: he's yours, here and on the account
  unlock() {
    keep(KEPT);
    return this.give();
  },

  // make sure the account signed in has him: its knight traveler, unlocked.
  // (one at a time, so two at once can't make him twice)
  give() {
    if (!auth.isAuthenticated() || this.account === auth.user.userId) return Promise.resolve();
    if (!this.giving) this.giving = this.unlockOnAccount().finally(() => { this.giving = null; });
    return this.giving;
  },

  async unlockOnAccount() {
    const who = auth.user.userId;
    const characters = await game.getCharacters();
    let knight = characters.find((c) => c.characterType === KNIGHT_TYPE);
    if (!knight) knight = await game.createCharacter(KNIGHT_TYPE, NAME);
    if (!knight.isUnlocked) await game.unlockKnight();
    this.account = who;
  },

  // what the journeys board heard from the game service about the account's
  // travelers. an account that hasn't got him yet is given him if the road was
  // walked in this browser, or if it's on the leaderboard (asked once a visit).
  // answers once it's known (has() is up to date), or false if the leaderboard
  // couldn't be reached
  async learn(characters) {
    if (!auth.isAuthenticated()) return true;
    const who = auth.user.userId;
    const knight = characters.find((c) => c.characterType === KNIGHT_TYPE);
    if (knight && knight.isUnlocked) { this.account = who; return true; }
    if (kept(KEPT)) { this.give().catch(shrug); return true; }
    if (this.asked === who) return true;
    this.asked = who;
    try {
      const entries = await leaderboard.mine();
      if (!entries.length || !auth.isAuthenticated() || auth.user.userId !== who) return true;
      this.walked = who;
    } catch (err) {
      this.asked = null;                             // (asked again next time)
      shrug(err);
      return false;
    }
    this.give().catch((err) => { this.asked = null; shrug(err); });
    return true;
  }
};
