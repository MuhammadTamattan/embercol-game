/* ==========================================================================
   EMBER COLLIMATOR (G1582) — Zero-Allocation Pooled Particle System
   Handles forge embers, impact sparks, beam motes, furnace smoke,
   green-grey charcoal draft dust, and victory bursts.
   ========================================================================== */
(function (global) {
  'use strict';

  const MAX_PARTICLES = 650;

  class ParticleSystem {
    constructor() {
      this.pool = new Array(MAX_PARTICLES);
      for (let i = 0; i < MAX_PARTICLES; i++) {
        this.pool[i] = {
          active: false,
          type: 'ember',
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          ax: 0,
          ay: 0,
          size: 2,
          life: 0,
          maxLife: 1,
          alpha: 1,
          color: '#ff9d2e',
          drag: 0.99
        };
      }
      this.cursor = 0;
      this.qualityScale = 1.0; // high=1.0, medium=0.65, low=0.35
    }

    setQuality(quality) {
      if (quality === 'low') this.qualityScale = 0.35;
      else if (quality === 'medium') this.qualityScale = 0.65;
      else this.qualityScale = 1.0;
    }

    clear() {
      for (let i = 0; i < MAX_PARTICLES; i++) {
        this.pool[i].active = false;
      }
    }

    spawn(type, x, y, vx, vy, size, maxLife, color, ax = 0, ay = 0, drag = 0.99) {
      // Find next slot using ring cursor
      for (let step = 0; step < MAX_PARTICLES; step++) {
        const idx = (this.cursor + step) % MAX_PARTICLES;
        const p = this.pool[idx];
        if (!p.active) {
          this.cursor = (idx + 1) % MAX_PARTICLES;
          p.active = true;
          p.type = type;
          p.x = x;
          p.y = y;
          p.vx = vx;
          p.vy = vy;
          p.ax = ax;
          p.ay = ay;
          p.size = size;
          p.life = maxLife;
          p.maxLife = maxLife;
          p.alpha = 1;
          p.color = color;
          p.drag = drag;
          return;
        }
      }
      // Overwrite cursor if pool is saturated
      const p = this.pool[this.cursor];
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;
      p.active = true;
      p.type = type;
      p.x = x;
      p.y = y;
      p.vx = vx;
      p.vy = vy;
      p.ax = ax;
      p.ay = ay;
      p.size = size;
      p.life = maxLife;
      p.maxLife = maxLife;
      p.alpha = 1;
      p.color = color;
      p.drag = drag;
    }

    emitForgeEmber(x, y) {
      if (Math.random() > this.qualityScale) return;
      const palette = ['#ffbe44', '#ff8c24', '#ff5719', '#ffe285'];
      const color = palette[(Math.random() * palette.length) | 0];
      this.spawn(
        'ember',
        x + (Math.random() - 0.5) * 44,
        y + (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 26,
        -28 - Math.random() * 48,
        1.4 + Math.random() * 2.4,
        1.4 + Math.random() * 1.8,
        color,
        (Math.random() - 0.5) * 14,
        -6,
        0.992
      );
    }

    emitFurnaceSmoke(x, y) {
      if (Math.random() > this.qualityScale * 0.65) return;
      this.spawn(
        'smoke',
        x + (Math.random() - 0.5) * 32,
        y,
        (Math.random() - 0.5) * 14,
        -18 - Math.random() * 22,
        10 + Math.random() * 14,
        2.2 + Math.random() * 1.4,
        '#4c433e',
        4,
        -4,
        0.995
      );
    }

    emitSparkBurst(x, y, count = 10, color = '#ffd260') {
      const scaled = Math.max(2, Math.round(count * this.qualityScale));
      for (let i = 0; i < scaled; i++) {
        const ang = Math.random() * Math.PI * 2;
        const speed = 55 + Math.random() * 155;
        this.spawn(
          'spark',
          x,
          y,
          Math.cos(ang) * speed,
          Math.sin(ang) * speed,
          1.4 + Math.random() * 2.1,
          0.25 + Math.random() * 0.35,
          color,
          0,
          240,
          0.96
        );
      }
    }

    emitNozzleFocusSparks(emitterX, emitterY, angle, beamWidth, narrower) {
      const scaled = Math.max(2, Math.round(5 * this.qualityScale));
      const ex = Math.cos(angle);
      const ey = Math.sin(angle);
      const px = -ey;
      const py = ex;
      const halfW = beamWidth * 0.5;
      for (let i = 0; i < scaled; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const sx = emitterX + ex * 22 + px * side * halfW;
        const sy = emitterY + ey * 22 + py * side * halfW;
        const speed = 35 + Math.random() * 55;
        this.spawn(
          'spark',
          sx,
          sy,
          ex * speed + px * side * (narrower ? -22 : 24),
          ey * speed + py * side * (narrower ? -22 : 24),
          1.3 + Math.random() * 1.4,
          0.18 + Math.random() * 0.16,
          narrower ? '#fff2a6' : '#ff9836',
          0,
          90,
          0.95
        );
      }
    }

    emitBeamMote(x, y, dx, dy, isSurge = false) {
      if (!isSurge && Math.random() > this.qualityScale * 0.5) return;
      const speed = isSurge ? 160 + Math.random() * 120 : 65 + Math.random() * 55;
      const spread = (Math.random() - 0.5) * 0.16;
      const cos = Math.cos(spread);
      const sin = Math.sin(spread);
      const vx = (dx * cos - dy * sin) * speed;
      const vy = (dx * sin + dy * cos) * speed;
      this.spawn(
        'beam',
        x + (Math.random() - 0.5) * 4,
        y + (Math.random() - 0.5) * 4,
        vx,
        vy,
        isSurge ? 2.4 + Math.random() * 2.0 : 1.5 + Math.random() * 1.4,
        isSurge ? 0.28 + Math.random() * 0.24 : 0.35 + Math.random() * 0.25,
        isSurge ? '#fff3a8' : '#ffb845',
        0,
        0,
        0.985
      );
    }

    emitDraftCloud(x, y, width, vyDir = 1) {
      if (Math.random() > this.qualityScale * 0.85) return;
      const tones = ['#5a6f61', '#45574c', '#6e8373', '#39473e'];
      const color = tones[(Math.random() * tones.length) | 0];
      this.spawn(
        'draft',
        x + (Math.random() - 0.5) * width,
        y,
        (Math.random() - 0.5) * 28,
        vyDir * (75 + Math.random() * 90),
        12 + Math.random() * 18,
        1.1 + Math.random() * 0.9,
        color,
        (Math.random() - 0.5) * 20,
        0,
        0.992
      );
    }

    emitTargetIntake(targetX, targetY, facingAngle) {
      if (Math.random() > this.qualityScale * 0.75) return;
      const inDx = -Math.cos(facingAngle);
      const inDy = -Math.sin(facingAngle);
      const px = -inDy;
      const py = inDx;
      const offset = (Math.random() - 0.5) * (targetX ? 18 : 14);
      const sx = targetX - inDx * 26 + px * offset;
      const sy = targetY - inDy * 26 + py * offset;
      const speed = 95 + Math.random() * 65;
      this.spawn(
        'beam',
        sx,
        sy,
        inDx * speed,
        inDy * speed,
        1.8 + Math.random() * 1.4,
        0.26 + Math.random() * 0.18,
        '#fff6b0',
        0,
        0,
        0.98
      );
    }

    emitVictoryBurst(x, y) {
      const scaled = Math.max(16, Math.round(48 * this.qualityScale));
      const goldSet = ['#fff6b8', '#ffd35c', '#ff9f2e', '#ffe985'];
      for (let i = 0; i < scaled; i++) {
        const ang = Math.random() * Math.PI * 2;
        const speed = 70 + Math.random() * 220;
        this.spawn(
          'victory',
          x,
          y,
          Math.cos(ang) * speed,
          Math.sin(ang) * speed - 35,
          2.2 + Math.random() * 3.0,
          0.9 + Math.random() * 0.9,
          goldSet[i % goldSet.length],
          0,
          120,
          0.97
        );
      }
    }

    update(dt) {
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const p = this.pool[i];
        if (!p.active) continue;

        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
          continue;
        }

        const dragPow = Math.pow(p.drag, dt * 60);
        p.vx = (p.vx + p.ax * dt) * dragPow;
        p.vy = (p.vy + p.ay * dt) * dragPow;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.alpha = Math.max(0, p.life / p.maxLife);
      }
    }

    render(ctx) {
      ctx.save();
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const p = this.pool[i];
        if (!p.active) continue;

        if (p.type === 'smoke' || p.type === 'draft') {
          ctx.globalCompositeOperation = 'source-over';
          const expand = 1 + (1 - p.alpha) * 0.9;
          ctx.globalAlpha = p.alpha * (p.type === 'draft' ? 0.36 : 0.22);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * expand, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.color;

          if (p.type === 'spark') {
            ctx.strokeStyle = p.color;
            ctx.lineWidth = p.size * 0.85;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - p.vx * 0.025, p.y - p.vy * 0.025);
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();
    }
  }

  global.EmberCollimator = global.EmberCollimator || {};
  global.EmberCollimator.ParticleSystem = ParticleSystem;
})(window);

