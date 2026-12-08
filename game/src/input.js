// Volcano Cup — keyboard and mouse input.
// Movement: WASD or arrow keys. Shift: sprint. Space (hold to charge, release
// to shoot). X: pass to a teammate. Mouse click on the pitch: pass toward
// that spot. M: mute. R: restart after full time. Enter: start from the title.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.shootHeld = false;
    this.shootPressedAt = 0;
    this.shootReleased = false; // consumed by the game loop each frame
    this.passPressed = false; // consumed by the game loop each frame
    this.clickPass = null; // {x, y} in pitch coordinates, consumed each frame
    this.restartPressed = false;
    this.startPressed = false;
    this.mutePressed = false;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (e.repeat) return;
      this.keys.add(e.key.toLowerCase());
      if (e.key === ' ') {
        this.shootHeld = true;
        this.shootPressedAt = performance.now();
      }
      if (e.key.toLowerCase() === 'x') this.passPressed = true;
      if (e.key.toLowerCase() === 'r') this.restartPressed = true;
      if (e.key === 'Enter') this.startPressed = true;
      if (e.key.toLowerCase() === 'm') this.mutePressed = true;
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
      if (e.key === ' ') {
        this.shootHeld = false;
        this.shootReleased = true;
      }
    });
    canvas.addEventListener('mousedown', (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
      const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
      this.clickPass = { x, y };
    });
    // Never let the page scroll or lose the keys when the window blurs.
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.shootHeld = false;
    });
  }

  // Normalised movement vector from WASD / arrows, length 0..1.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  get sprinting() {
    return this.keys.has('shift');
  }

  // How long Space has been held, in seconds (0 when not held).
  shootCharge() {
    if (!this.shootHeld) return 0;
    return Math.min((performance.now() - this.shootPressedAt) / 1000, 1);
  }

  // One-shot flags, cleared after the game loop reads them.
  consume() {
    const out = {
      shootReleased: this.shootReleased,
      passPressed: this.passPressed,
      clickPass: this.clickPass,
      restartPressed: this.restartPressed,
      startPressed: this.startPressed,
      mutePressed: this.mutePressed,
    };
    this.shootReleased = false;
    this.passPressed = false;
    this.clickPass = null;
    this.restartPressed = false;
    this.startPressed = false;
    this.mutePressed = false;
    return out;
  }
}
