/**
 * High-FPS Canvas Motion Graphics Engine:
 * - Multi-shape confetti & 4-point twinkling sparkles
 * - Multi-wave fireworks burst
 * - Flying Golden Star / Brick Arc Orb that launches from a checked card into the 3D Castle!
 * - Shockwave ripple ring at tap point
 */
const COLORS = ['#F59E0B', '#38BDF8', '#34D399', '#FB7185', '#A78BFA', '#FBBF24', '#F97316'];

class ConfettiEngine {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.particles = [];
    this.rafId = null;
  }

  _ensureCanvas() {
    if (this.canvas) return;
    this.canvas = document.getElementById('confetti-canvas');
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');
    const resize = () => {
      this.canvas.width = window.innerWidth;
      this.canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);
  }

  burst(count = 75, originX = window.innerWidth / 2, originY = window.innerHeight * 0.38) {
    this._ensureCanvas();
    if (!this.ctx) return;

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 3.5 + Math.random() * 10.5;
      const rShape = Math.random();
      this.particles.push({
        x: originX + (Math.random() - 0.5) * 44,
        y: originY + (Math.random() - 0.5) * 32,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 4.8,
        size: 6 + Math.random() * 7.5,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        rotation: Math.random() * 360,
        vRot: (Math.random() - 0.5) * 16,
        shape: rShape > 0.62 ? 'sparkle' : rShape > 0.32 ? 'star' : 'rect',
        alpha: 1,
        gravity: 0.22 + Math.random() * 0.08,
        drag: 0.982,
      });
    }

    if (!this.rafId) {
      this._loop();
    }
  }

  fireworks() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.burst(70, w * 0.28, h * 0.34);
    setTimeout(() => this.burst(75, w * 0.72, h * 0.3), 180);
    setTimeout(() => this.burst(90, w * 0.5, h * 0.24), 360);
  }

  shower(count = 135) {
    this._ensureCanvas();
    if (!this.ctx) return;
    for (let i = 0; i < count; i++) {
      const rShape = Math.random();
      this.particles.push({
        x: Math.random() * window.innerWidth,
        y: -20 - Math.random() * 180,
        vx: (Math.random() - 0.5) * 3.8,
        vy: 3.2 + Math.random() * 4.8,
        size: 7 + Math.random() * 7.5,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        rotation: Math.random() * 360,
        vRot: (Math.random() - 0.5) * 12,
        shape: rShape > 0.65 ? 'sparkle' : rShape > 0.32 ? 'star' : 'rect',
        alpha: 1,
        gravity: 0.095,
        drag: 0.992,
      });
    }
    this.fireworks();
    if (!this.rafId) {
      this._loop();
    }
  }

  _drawStar(ctx, r) {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i * 4 * Math.PI) / 5 - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }

  _drawSparkle(ctx, r) {
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(0, 0, r, 0);
    ctx.quadraticCurveTo(0, 0, 0, r);
    ctx.quadraticCurveTo(0, 0, -r, 0);
    ctx.quadraticCurveTo(0, 0, 0, -r);
    ctx.closePath();
    ctx.fill();
  }

  _loop() {
    if (!this.ctx || !this.canvas) return;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.vx *= p.drag;
      p.vy = p.vy * p.drag + p.gravity;
      p.x += p.vx;
      p.y += p.vy;
      p.rotation += p.vRot;
      if (p.y > this.canvas.height * 0.72) {
        p.alpha -= 0.025;
      }

      if (p.alpha <= 0 || p.y > this.canvas.height + 40) {
        this.particles.splice(i, 1);
        continue;
      }

      this.ctx.save();
      this.ctx.globalAlpha = Math.max(0, p.alpha);
      this.ctx.translate(p.x, p.y);
      this.ctx.rotate((p.rotation * Math.PI) / 180);
      this.ctx.fillStyle = p.color;
      if (p.shape === 'sparkle') {
        this._drawSparkle(this.ctx, p.size * 0.85);
      } else if (p.shape === 'star') {
        this._drawStar(this.ctx, p.size * 0.72);
      } else {
        this.ctx.fillRect(-p.size / 2, -p.size * 0.32, p.size, p.size * 0.64);
      }
      this.ctx.restore();
    }

    if (this.particles.length > 0) {
      this.rafId = requestAnimationFrame(() => this._loop());
    } else {
      this.rafId = null;
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }
}

export const confetti = new ConfettiEngine();

/**
 * Floating "+COMBO / 🧱 벽돌 하나 뚝딱!" popup near tapped element.
 */
export function spawnFloatPopup(text, x, y, tone = 'gold') {
  const el = document.createElement('div');
  el.className = `float-popup float-popup--${tone}`;
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 980);
}

/**
 * Expanding radial shockwave ripple ring at tap coordinates.
 */
export function spawnRippleRing(x, y, tone = 'mint') {
  const ring = document.createElement('div');
  ring.className = `fx-ripple fx-ripple--${tone}`;
  ring.style.left = `${x}px`;
  ring.style.top = `${y}px`;
  document.body.appendChild(ring);
  setTimeout(() => ring.remove(), 620);
}

/**
 * Launches a glowing orb (⭐ or 🧱) along a smooth parabolic curve
 * from (startX, startY) directly into targetEl (the 3D Castle diorama!),
 * triggering a celebratory impact sparkle + bounce on arrival!
 */
export function launchFlyingOrb(startX, startY, targetEl, symbol = '⭐', onArrive = null) {
  if (!targetEl) return;
  const rect = targetEl.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return;

  const endX = rect.left + rect.width / 2;
  const endY = rect.top + rect.height / 2;
  const ctrlX = (startX + endX) / 2;
  const ctrlY = Math.min(startY, endY) - 110;

  const orb = document.createElement('div');
  orb.className = 'fx-flying-orb';
  orb.textContent = symbol;
  orb.style.left = `${startX}px`;
  orb.style.top = `${startY}px`;
  document.body.appendChild(orb);

  const duration = 560;
  const t0 = performance.now();

  function step(now) {
    const rawT = Math.min(1, (now - t0) / duration);
    // Cubic ease-in-out
    const t = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
    const inv = 1 - t;
    const x = inv * inv * startX + 2 * inv * t * ctrlX + t * t * endX;
    const y = inv * inv * startY + 2 * inv * t * ctrlY + t * t * endY;
    const scale = 1 + Math.sin(rawT * Math.PI) * 0.55;
    const rot = rawT * 360;

    orb.style.left = `${x}px`;
    orb.style.top = `${y}px`;
    orb.style.transform = `translate(-50%, -50%) scale(${scale}) rotate(${rot}deg)`;

    if (rawT < 1) {
      requestAnimationFrame(step);
    } else {
      orb.remove();
      spawnRippleRing(endX, endY, 'gold');
      confetti.burst(22, endX, endY);
      if (onArrive) onArrive();
    }
  }

  requestAnimationFrame(step);
}
