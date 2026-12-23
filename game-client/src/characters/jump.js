// A jump that does what you meant. Two small kindnesses, too short to notice
// except as the game "feeling right":
//
//   - press a moment before you land, and you jump as you land
//   - press a moment after you've walked off an edge, and you still jump
//
// Ask every frame; it answers true on the frame to jump.
const EARLY = 120;            // ms
const LATE = 90;

export default class Jump {
  constructor() {
    this.asked = -Infinity;
    this.stood = -Infinity;
  }

  ask(now, pressed, onGround, fallSpeed) {
    if (pressed) this.asked = now;
    if (onGround && fallSpeed >= 0) this.stood = now;
    // already on the way up (off a mushroom, say): that's not to be cut short
    if (fallSpeed < 0 || now - this.asked > EARLY || now - this.stood > LATE) return false;
    this.asked = this.stood = -Infinity;
    return true;
  }

  // whatever was pressed is forgotten (you were moved, or your hands are full)
  forget() { this.asked = this.stood = -Infinity; }
}
