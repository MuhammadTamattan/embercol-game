/* ==========================================================================
   EMBER COLLIMATOR (G1582) — Multi-Layer 2D Blacksmith Forge Renderer
   Renders stone brick walls, furnaces, bellows, gears, hanging chains,
   collimator rings, parallel ember beams, draft hazards, and menu forge.
   ========================================================================== */
(function (global) {
  'use strict';

  const WIDTH = 1280;
  const HEIGHT = 720;

  class ForgeRenderer {
    constructor(canvas, physics, particles) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.physics = physics;
      this.particles = particles;

      this.backdropCanvas = document.createElement('canvas');
      this.backdropCanvas.width = WIDTH;
      this.backdropCanvas.height = HEIGHT;
      this.backdropCtx = this.backdropCanvas.getContext('2d');
      this.cachedLevelKey = null;
    }

    ensureBackdrop(key, level) {
      if (this.cachedLevelKey === key) return;
      this.cachedLevelKey = key;
      this._buildStaticBackdrop(this.backdropCtx, level);
    }

    _buildStaticBackdrop(ctx, level) {
      // Base charcoal cavern fill
      const bgGrad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
      bgGrad.addColorStop(0, '#140e0b');
      bgGrad.addColorStop(0.55, '#1c130f');
      bgGrad.addColorStop(1, '#0d0907');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      // Stone brick masonry grid
      const brickH = 28;
      const brickW = 64;
      ctx.lineWidth = 1;
      for (let row = 0; row * brickH < HEIGHT; row++) {
        const y = row * brickH;
        const offset = (row % 2) * (brickW * 0.5);
        for (let col = -1; col * brickW < WIDTH + brickW; col++) {
          const x = col * brickW + offset;
          const shade = ((row * 17 + col * 31) & 15) - 8;
          const r = 34 + shade;
          const g = 25 + Math.floor(shade * 0.7);
          const b = 21 + Math.floor(shade * 0.5);
          ctx.fillStyle = `rgb(${r},${g},${b})`;
          ctx.fillRect(x + 1, y + 1, brickW - 2, brickH - 2);
          ctx.strokeStyle = 'rgba(8, 5, 4, 0.55)';
          ctx.strokeRect(x + 0.5, y + 0.5, brickW - 1, brickH - 1);
        }
      }

      // Recessed stone archways & industrial blast door silhouette
      this._drawVaultArch(ctx, 210, 140, 260, 480);
      this._drawVaultArch(ctx, 595, 130, 300, 490);
      this._drawIndustrialDoor(ctx, 975, 290, 130, 295);

      // Heavy dark iron support pillars & ceiling girder
      ctx.fillStyle = '#1b1411';
      ctx.fillRect(0, 0, 36, HEIGHT);
      ctx.fillRect(WIDTH - 36, 0, 36, HEIGHT);
      ctx.fillRect(0, 626, WIDTH, HEIGHT - 626);
      ctx.fillRect(0, 0, WIDTH, 74);

      // Riveted iron chamber frame
      ctx.strokeStyle = '#4a3122';
      ctx.lineWidth = 3;
      ctx.strokeRect(36, 74, WIDTH - 72, 626 - 74);

      // Iron rivets along top & bottom frame
      ctx.fillStyle = '#8b572e';
      for (let x = 52; x < WIDTH - 48; x += 48) {
        ctx.beginPath();
        ctx.arc(x, 66, 2.8, 0, Math.PI * 2);
        ctx.arc(x, 634, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Static iron & copper pipes from level decor
      if (level && level.decor && level.decor.pipes) {
        for (const p of level.decor.pipes) {
          this._drawPipe(ctx, p.x1, p.y1, p.x2, p.y2);
        }
      }

      // Static platforms / obstacles
      if (level && level.obstacles) {
        for (const obs of level.obstacles) {
          this._drawIronPlatform(ctx, obs.x, obs.y, obs.w, obs.h);
        }
      }

      // Charcoal piles
      if (level && level.decor && level.decor.charcoalPiles) {
        for (const pile of level.decor.charcoalPiles) {
          this._drawCharcoalPile(ctx, pile.x, pile.y, pile.w);
        }
      }

      // Depth vignette
      const vig = ctx.createRadialGradient(WIDTH * 0.5, HEIGHT * 0.5, 220, WIDTH * 0.5, HEIGHT * 0.5, 760);
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, 'rgba(5, 3, 2, 0.62)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }

    _drawVaultArch(ctx, x, y, w, h) {
      ctx.save();
      ctx.fillStyle = 'rgba(10, 7, 6, 0.62)';
      ctx.beginPath();
      ctx.moveTo(x, y + h);
      ctx.lineTo(x, y + w * 0.45);
      ctx.arc(x + w * 0.5, y + w * 0.45, w * 0.5, Math.PI, 0, false);
      ctx.lineTo(x + w, y + h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(72, 49, 36, 0.5)';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
    }

    _drawIndustrialDoor(ctx, x, y, w, h) {
      ctx.save();
      ctx.fillStyle = '#18120f';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#473021';
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, w, h);

      // Crossed iron reinforcement bars & center wheel lock
      ctx.fillStyle = '#251a14';
      ctx.fillRect(x + 10, y + 12, w - 20, h - 24);
      ctx.strokeStyle = '#3d2a1e';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x + 12, y + 14);
      ctx.lineTo(x + w - 12, y + h - 14);
      ctx.moveTo(x + w - 12, y + 14);
      ctx.lineTo(x + 12, y + h - 14);
      ctx.stroke();

      ctx.strokeStyle = '#734424';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h * 0.5, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    _drawPipe(ctx, x1, y1, x2, y2) {
      ctx.save();
      const grad = ctx.createLinearGradient(0, y1 - 8, 0, y1 + 8);
      grad.addColorStop(0, '#4f3524');
      grad.addColorStop(0.4, '#8d5730');
      grad.addColorStop(1, '#2a1a11');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Pipe joints
      ctx.fillStyle = '#a46432';
      const dist = Math.hypot(x2 - x1, y2 - y1);
      const steps = Math.max(2, Math.floor(dist / 120));
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const jx = x1 + (x2 - x1) * t;
        const jy = y1 + (y2 - y1) * t;
        ctx.fillRect(jx - 5, jy - 10, 10, 20);
      }
      ctx.restore();
    }

    _drawIronPlatform(ctx, x, y, w, h) {
      ctx.save();
      const grad = ctx.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, '#3e2d23');
      grad.addColorStop(0.2, '#281d17');
      grad.addColorStop(1, '#140e0b');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);

      // Top bronze lip
      ctx.fillStyle = '#8b5328';
      ctx.fillRect(x, y, w, 6);

      ctx.strokeStyle = '#5c3a23';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);

      // Rivets
      ctx.fillStyle = '#b9783c';
      for (let rx = x + 14; rx < x + w - 10; rx += 28) {
        ctx.beginPath();
        ctx.arc(rx, y + 14, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawCharcoalPile(ctx, cx, baseY, w) {
      ctx.save();
      ctx.fillStyle = '#1b1817';
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.5, baseY);
      ctx.quadraticCurveTo(cx - w * 0.25, baseY - 34, cx, baseY - 36);
      ctx.quadraticCurveTo(cx + w * 0.28, baseY - 32, cx + w * 0.5, baseY);
      ctx.closePath();
      ctx.fill();

      // Chunk facets
      for (let i = 0; i < 11; i++) {
        const px = cx + ((i - 5) / 5.5) * (w * 0.36);
        const py = baseY - 8 - ((i * 7) % 16);
        ctx.fillStyle = i % 3 === 0 ? '#2b2624' : '#141110';
        ctx.beginPath();
        ctx.arc(px, py, 6 + (i % 4), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    /**
     * Draw toothed bronze/copper gear wheel centered at (0, 0).
     */
    _drawGearWheel(ctx, radius, teeth, angle, style) {
      ctx.save();
      ctx.rotate(angle);

      const outerR = radius + 6;
      const rootR = radius - 4;
      const innerR = style.innerR || radius * 0.68;

      ctx.beginPath();
      const step = (Math.PI * 2) / teeth;
      for (let i = 0; i < teeth; i++) {
        const a0 = i * step;
        const a1 = a0 + step * 0.22;
        const a2 = a0 + step * 0.34;
        const a3 = a0 + step * 0.66;
        const a4 = a0 + step * 0.78;
        if (i === 0) ctx.moveTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
        else ctx.lineTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
        ctx.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
        ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
        ctx.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
        ctx.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
      }
      ctx.closePath();

      // Hollow ring cutout if open hub
      if (style.hollow) {
        ctx.moveTo(innerR, 0);
        ctx.arc(0, 0, innerR, 0, Math.PI * 2, true);
      }

      const metalGrad = ctx.createLinearGradient(-outerR, -outerR, outerR, outerR);
      metalGrad.addColorStop(0, style.light || '#d6883c');
      metalGrad.addColorStop(0.5, style.mid || '#8d4f20');
      metalGrad.addColorStop(1, style.dark || '#42220d');
      ctx.fillStyle = metalGrad;
      ctx.fill(style.hollow ? 'evenodd' : 'nonzero');

      ctx.strokeStyle = style.stroke || '#e8a85a';
      ctx.lineWidth = style.lineWidth || 1.4;
      ctx.stroke();

      // Spokes
      const spokeCount = style.spokes || 4;
      ctx.strokeStyle = style.spokeColor || '#6c3a16';
      ctx.lineWidth = style.spokeWidth || 4;
      for (let s = 0; s < spokeCount; s++) {
        const sa = (s / spokeCount) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(sa) * (style.hubR || 10), Math.sin(sa) * (style.hubR || 10));
        ctx.lineTo(Math.cos(sa) * (innerR + 2), Math.sin(sa) * (innerR + 2));
        ctx.stroke();
      }

      ctx.restore();
    }

    _traceRoundedRect(ctx, x, y, w, h, r) {
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(x, y, w, h, r);
        return;
      }
      const rad = Math.min(r, w * 0.5, h * 0.5);
      ctx.moveTo(x + rad, y);
      ctx.lineTo(x + w - rad, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
      ctx.lineTo(x + w, y + h - rad);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
      ctx.lineTo(x + rad, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
      ctx.lineTo(x, y + rad);
      ctx.quadraticCurveTo(x, y, x + rad, y);
    }

    _drawLabelPill(ctx, line1, line2, cx, cy, highlighted = false) {
      ctx.save();
      ctx.font = '700 10px Consolas, monospace';
      const w = Math.max(ctx.measureText(line1).width, ctx.measureText(line2).width) + 16;
      const h = 28;
      const x = cx - w * 0.5;
      const y = cy - 11;

      ctx.fillStyle = highlighted ? 'rgba(38, 25, 14, 0.9)' : 'rgba(15, 11, 9, 0.84)';
      ctx.strokeStyle = highlighted ? 'rgba(255, 211, 92, 0.7)' : 'rgba(180, 112, 50, 0.36)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      this._traceRoundedRect(ctx, x, y, w, h, 4);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = highlighted ? '#ffe688' : '#e0b886';
      ctx.fillText(line1, cx, cy);
      ctx.fillStyle = highlighted ? '#ffbe4d' : '#9c7f66';
      ctx.fillText(line2, cx, cy + 12);
      ctx.restore();
    }

    _drawFurnace(ctx, f, time, boost = 0) {
      ctx.save();
      const flicker = 0.85 + Math.sin(time * 9 + f.x) * 0.1 + Math.cos(time * 15 + f.y) * 0.05;
      const power = Math.min(1.6, f.intensity * flicker + boost);

      // Ambient warm furnace glow cast onto workshop floor/wall
      const glow = ctx.createRadialGradient(f.x, f.y + 18, 12, f.x, f.y + 18, 155 + boost * 85);
      glow.addColorStop(0, `rgba(255, 165, 45, ${0.46 * power})`);
      glow.addColorStop(0.5, `rgba(220, 75, 16, ${0.2 * power})`);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(f.x, f.y + 18, 155 + boost * 85, 0, Math.PI * 2);
      ctx.fill();

      // Chimney stack with iron collar
      ctx.fillStyle = '#241a15';
      ctx.fillRect(f.x - 24, f.y - f.h * 0.96, 48, f.h * 0.66);
      ctx.strokeStyle = '#5b3923';
      ctx.lineWidth = 2;
      ctx.strokeRect(f.x - 24, f.y - f.h * 0.96, 48, f.h * 0.66);
      ctx.fillStyle = '#734424';
      ctx.fillRect(f.x - 28, f.y - f.h * 0.65, 56, 7);

      // Stone & iron furnace dome
      const domeGrad = ctx.createLinearGradient(f.x - f.w * 0.5, f.y, f.x + f.w * 0.5, f.y);
      domeGrad.addColorStop(0, '#231814');
      domeGrad.addColorStop(0.5, '#392820');
      domeGrad.addColorStop(1, '#1d1410');
      ctx.fillStyle = domeGrad;
      ctx.beginPath();
      ctx.moveTo(f.x - f.w * 0.5, f.y + f.h * 0.48);
      ctx.lineTo(f.x - f.w * 0.42, f.y - f.h * 0.35);
      ctx.quadraticCurveTo(f.x, f.y - f.h * 0.62, f.x + f.w * 0.42, f.y - f.h * 0.35);
      ctx.lineTo(f.x + f.w * 0.5, f.y + f.h * 0.48);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#7c4b29';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Riveted iron lintel band across furnace
      ctx.fillStyle = '#4a2e1e';
      ctx.fillRect(f.x - f.w * 0.41, f.y - 16, f.w * 0.82, 8);
      ctx.fillStyle = '#b46f38';
      for (let rx = -f.w * 0.34; rx <= f.w * 0.34; rx += 18) {
        ctx.beginPath();
        ctx.arc(f.x + rx, f.y - 12, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Glowing arched hearth mouth
      const mouthW = f.w * 0.46;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(f.x - mouthW * 0.5, f.y + f.h * 0.46);
      ctx.lineTo(f.x - mouthW * 0.5, f.y + 6);
      ctx.arc(f.x, f.y + 6, mouthW * 0.5, Math.PI, 0, false);
      ctx.lineTo(f.x + mouthW * 0.5, f.y + f.h * 0.46);
      ctx.closePath();

      const fireGrad = ctx.createRadialGradient(f.x, f.y + 32, 4, f.x, f.y + 24, mouthW * 0.78);
      fireGrad.addColorStop(0, boost > 0.2 ? '#fffde6' : '#fff0a6');
      fireGrad.addColorStop(0.45, '#ff9824');
      fireGrad.addColorStop(0.85, '#c9380c');
      fireGrad.addColorStop(1, '#3b1005');
      ctx.fillStyle = fireGrad;
      ctx.fill();
      ctx.clip();

      // Animated molten flame tongues inside hearth
      for (let t = -1; t <= 1; t++) {
        const fx = f.x + t * (mouthW * 0.22);
        const fh = 22 + Math.sin(time * 11 + t * 2.3 + f.x) * 6 + boost * 10;
        ctx.fillStyle = 'rgba(255, 240, 160, 0.55)';
        ctx.beginPath();
        ctx.ellipse(fx, f.y + f.h * 0.42 - fh * 0.45, 7, fh * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Iron grate bars across furnace mouth
      ctx.strokeStyle = '#1b120e';
      ctx.lineWidth = 3;
      for (let gx = -mouthW * 0.32; gx <= mouthW * 0.32; gx += mouthW * 0.21) {
        ctx.beginPath();
        ctx.moveTo(f.x + gx, f.y - 6);
        ctx.lineTo(f.x + gx, f.y + f.h * 0.46);
        ctx.stroke();
      }
      ctx.restore();
      ctx.restore();
    }

    _drawBellows(ctx, b, time) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale((b.dir || 1) * b.scale, b.scale);

      const pump = (Math.sin(time * 2.2) + 1) * 0.5;
      const squeeze = pump * 11;

      // Grounded iron support legs & cross-frame
      ctx.strokeStyle = '#533522';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-42, 26);
      ctx.lineTo(-48, 56);
      ctx.moveTo(16, 12);
      ctx.lineTo(20, 56);
      ctx.stroke();

      // Brass air duct nozzle
      ctx.fillStyle = '#9a5b26';
      ctx.strokeStyle = '#d48d44';
      ctx.lineWidth = 1.4;
      ctx.fillRect(28, -6, 36, 12);
      ctx.strokeRect(28, -6, 36, 12);
      ctx.fillStyle = '#5e3416';
      ctx.fillRect(58, -9, 8, 18);

      // Pleated leather accordion body
      ctx.fillStyle = '#3d2417';
      ctx.strokeStyle = '#8b5126';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-42, -26 + squeeze);
      ctx.lineTo(28, -10);
      ctx.lineTo(28, 10);
      ctx.lineTo(-42, 26 - squeeze);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Pleats
      ctx.strokeStyle = '#22130b';
      for (let px = -26; px <= 12; px += 12) {
        const t = (px + 42) / 70;
        const halfH = (26 - squeeze) * (1 - t) + 10 * t;
        ctx.beginPath();
        ctx.moveTo(px, -halfH);
        ctx.lineTo(px, halfH);
        ctx.stroke();
      }

      // Wooden handle plates & brass rivets
      ctx.fillStyle = '#6c3e20';
      ctx.fillRect(-56, -28 + squeeze, 18, 8);
      ctx.fillRect(-56, 20 - squeeze, 18, 8);

      ctx.restore();
    }

    _drawChains(ctx, chains, time) {
      if (!chains) return;
      ctx.save();
      for (let i = 0; i < chains.length; i++) {
        const c = chains[i];
        const sway = Math.sin(time * 1.1 + i * 1.7) * 0.045;
        ctx.save();
        ctx.translate(c.x, 74);
        ctx.rotate(sway);
        ctx.strokeStyle = '#4e3c32';
        ctx.lineWidth = 2.2;
        for (let y = 0; y < c.len; y += 12) {
          ctx.strokeRect(-3, y, 6, 10);
        }
        // Iron hook at bottom
        ctx.beginPath();
        ctx.arc(0, c.len + 6, 6, Math.PI, 0.35, true);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    _drawDraftCorridors(ctx, level, time) {
      if (!level.drafts || level.drafts.length === 0) return;

      for (let i = 0; i < level.drafts.length; i++) {
        const d = level.drafts[i];
        ctx.save();

        // Ceiling vent hood
        ctx.fillStyle = '#252b27';
        ctx.strokeStyle = d.state === 'SAFE' ? '#56645a' : '#8fb89d';
        ctx.lineWidth = 2;
        ctx.fillRect(d.ventX - 44, d.ventY - 12, 88, 22);
        ctx.strokeRect(d.ventX - 44, d.ventY - 12, 88, 22);

        // Louver slats
        ctx.strokeStyle = '#111513';
        for (let sx = -32; sx <= 32; sx += 16) {
          ctx.beginPath();
          ctx.moveTo(d.ventX + sx, d.ventY - 8);
          ctx.lineTo(d.ventX + sx + 6, d.ventY + 6);
          ctx.stroke();
        }

        if (d.state === 'WARNING') {
          const pulse = 0.25 + (Math.sin(time * 11) + 1) * 0.25;
          // Warning corridor guide lines
          ctx.fillStyle = `rgba(115, 148, 124, ${pulse * 0.22})`;
          ctx.fillRect(d.x, d.y, d.w, d.h);

          ctx.strokeStyle = `rgba(154, 198, 168, ${pulse + 0.25})`;
          ctx.setLineDash([8, 8]);
          ctx.lineWidth = 2;
          ctx.strokeRect(d.x, d.y, d.w, d.h);
          ctx.setLineDash([]);

          // Downward warning arrows
          ctx.fillStyle = `rgba(180, 220, 192, ${pulse + 0.3})`;
          for (let ay = d.y + 42; ay < d.y + d.h - 30; ay += 95) {
            const shift = ((time * 70) % 28);
            ctx.beginPath();
            ctx.moveTo(d.ventX - 10, ay + shift);
            ctx.lineTo(d.ventX + 10, ay + shift);
            ctx.lineTo(d.ventX, ay + 12 + shift);
            ctx.closePath();
            ctx.fill();
          }
        } else if (d.state === 'ACTIVE') {
          const progress = Math.min(1, 0.75 + (d.phaseTime / 0.25) * 0.25);
          const curH = d.h * progress;
          const smokeGrad = ctx.createLinearGradient(d.x, d.y, d.x + d.w, d.y);
          smokeGrad.addColorStop(0, 'rgba(62, 78, 68, 0.08)');
          smokeGrad.addColorStop(0.5, 'rgba(84, 105, 92, 0.44)');
          smokeGrad.addColorStop(1, 'rgba(62, 78, 68, 0.08)');
          ctx.fillStyle = smokeGrad;
          ctx.fillRect(d.x, d.y, d.w, curH);

          // Animated smoke wave ribbons
          ctx.strokeStyle = 'rgba(138, 168, 148, 0.34)';
          ctx.lineWidth = 3;
          for (let w = 0; w < 3; w++) {
            ctx.beginPath();
            const baseX = d.x + (w + 1) * (d.w * 0.25);
            for (let py = 0; py <= curH; py += 20) {
              const wx = baseX + Math.sin(py * 0.04 - time * 6 + w * 2) * 10;
              if (py === 0) ctx.moveTo(wx, d.y + py);
              else ctx.lineTo(wx, d.y + py);
            }
            ctx.stroke();
          }
        }

        ctx.restore();
      }
    }

    _drawEmitter(ctx, level, time, surgeTimer = 0) {
      const { emitter, beamWidth, minBeamWidth, maxBeamWidth } = level;
      ctx.save();
      ctx.translate(emitter.x, emitter.y);
      ctx.rotate(emitter.angle);

      // Glowing hearth chamber behind nozzle (radiance scales with narrower slit focus & surge)
      const normW = (beamWidth - minBeamWidth) / (maxBeamWidth - minBeamWidth);
      const focusFactor = 1 - normW;
      const surgeBoost = Math.min(1, surgeTimer / 1.0);
      const halfAperture = beamWidth * 0.5;
      const glowR = 52 + focusFactor * 16 + surgeBoost * 24;

      const glow = ctx.createRadialGradient(8, 0, 4, 8, 0, glowR);
      glow.addColorStop(0, `rgba(255, 232, 145, ${0.72 + focusFactor * 0.22 + surgeBoost * 0.06})`);
      glow.addColorStop(0.55, `rgba(255, 130, 28, ${0.24 + focusFactor * 0.16 + surgeBoost * 0.2})`);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(8, 0, glowR, 0, Math.PI * 2);
      ctx.fill();

      // Bronze emitter barrel housing
      const bodyGrad = ctx.createLinearGradient(-34, -46, 26, 46);
      bodyGrad.addColorStop(0, '#5a361d');
      bodyGrad.addColorStop(0.5, '#9d5b27');
      bodyGrad.addColorStop(1, '#3a2112');
      ctx.fillStyle = bodyGrad;
      ctx.strokeStyle = '#dfa055';
      ctx.lineWidth = 2;
      ctx.beginPath();
      this._traceRoundedRect(ctx, -34, -46, 56, 92, 8);
      ctx.fill();
      ctx.stroke();

      // Glowing ember core window (brighter & tighter white-hot core when focused)
      const pulse = 0.85 + Math.sin(time * (8 + focusFactor * 6)) * 0.15;
      ctx.fillStyle = `rgba(255, ${Math.round(195 + focusFactor * 50)}, ${Math.round(70 + focusFactor * 110)}, ${pulse})`;
      ctx.beginPath();
      ctx.arc(-8, 0, 12 + focusFactor * 2 + surgeBoost * 3, 0, Math.PI * 2);
      ctx.fill();

      // Adjustable collimator shutter jaws showing beamWidth visually!
      ctx.fillStyle = '#2b1b13';
      ctx.strokeStyle = '#d1863c';
      ctx.lineWidth = 1.6;
      // Top shutter jaw
      ctx.fillRect(14, -44, 16, Math.max(4, 44 - halfAperture));
      ctx.strokeRect(14, -44, 16, Math.max(4, 44 - halfAperture));
      // Bottom shutter jaw
      ctx.fillRect(14, halfAperture, 16, Math.max(4, 44 - halfAperture));
      ctx.strokeRect(14, halfAperture, 16, Math.max(4, 44 - halfAperture));

      // Label pill
      ctx.rotate(-emitter.angle);
      this._drawLabelPill(ctx, `EMITTER (${Math.round(beamWidth)}px)`, `SLIT ${Math.round(normW * 100)}%`, 0, 64, false);

      ctx.restore();
    }

    _drawCoupledLinks(ctx, rings, selectedRingId, time) {
      const drawnPairs = new Set();
      const map = new Map(rings.map((r) => [r.id, r]));

      for (const r of rings) {
        if (!r.coupledTo || r.coupledTo.length === 0) continue;
        for (const targetId of r.coupledTo) {
          const pairKey = r.id < targetId ? `${r.id}-${targetId}` : `${targetId}-${r.id}`;
          if (drawnPairs.has(pairKey)) continue;
          drawnPairs.add(pairKey);

          const other = map.get(targetId);
          if (!other) continue;

          const active = r.id === selectedRingId || other.id === selectedRingId;
          ctx.save();

          // Mechanical brass linkage strut behind gears
          ctx.strokeStyle = active ? 'rgba(255, 200, 88, 0.72)' : 'rgba(180, 110, 48, 0.38)';
          ctx.lineWidth = active ? 5 : 3;
          ctx.beginPath();
          ctx.moveTo(r.x, r.y);
          ctx.lineTo(other.x, other.y);
          ctx.stroke();

          // Pitch-contact spark/mesh point
          const totalR = r.radius + other.radius;
          const mx = r.x + (other.x - r.x) * (r.radius / totalR);
          const my = r.y + (other.y - r.y) * (r.radius / totalR);

          ctx.fillStyle = active ? '#ffe27a' : '#c67c39';
          ctx.beginPath();
          ctx.arc(mx, my, active ? 5.5 + Math.sin(time * 8) * 1 : 4, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
        }
      }
    }

    _drawCollimatorRings(ctx, rings, selectedRingId, hoveredRingId, time) {
      const selectedCoupledSet = this.physics.getCoupledGroupIds
        ? this.physics.getCoupledGroupIds(rings, selectedRingId)
        : new Set();

      for (const ring of rings) {
        const isSelected = ring.id === selectedRingId;
        const isHovered = ring.id === hoveredRingId;
        const isCoupledHighlight = selectedCoupledSet.has(ring.id);
        const geom = this.physics.getRingGeometry(ring);

        ctx.save();
        ctx.translate(ring.x, ring.y);

        // Selection or coupled-response outer aura
        if (isSelected || isCoupledHighlight || isHovered) {
          const pulse = 0.65 + Math.sin(time * 6) * 0.25;
          ctx.strokeStyle = isSelected
            ? `rgba(255, 218, 92, ${pulse})`
            : isCoupledHighlight
              ? `rgba(255, 148, 48, ${pulse * 0.75})`
              : 'rgba(235, 175, 95, 0.45)';
          ctx.lineWidth = isSelected ? 3 : 2;
          ctx.setLineDash(isSelected ? [10, 6] : [5, 7]);
          ctx.beginPath();
          ctx.arc(0, 0, ring.radius + 15, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Outer toothed collimator gear ring (hollow interior so beams pass cleanly!)
        this._drawGearWheel(ctx, ring.radius, ring.teeth, ring.angle, {
          hollow: true,
          innerR: ring.radius - 13,
          spokes: 4,
          spokeWidth: 3.2,
          hubR: 12,
          light: isSelected ? '#f2b05c' : '#c97e38',
          mid: isSelected ? '#b56a28' : '#7b4319',
          dark: '#381c0a',
          stroke: isSelected ? '#ffe285' : '#d69049',
          spokeColor: 'rgba(130, 74, 30, 0.65)'
        });

        // Static degree dial ticks around inner rim
        ctx.strokeStyle = 'rgba(255, 200, 120, 0.25)';
        ctx.lineWidth = 1;
        for (let deg = 0; deg < 360; deg += 30) {
          const rad = (deg * Math.PI) / 180;
          ctx.beginPath();
          ctx.moveTo(Math.cos(rad) * (ring.radius - 13), Math.sin(rad) * (ring.radius - 13));
          ctx.lineTo(Math.cos(rad) * (ring.radius - 8), Math.sin(rad) * (ring.radius - 8));
          ctx.stroke();
        }

        // Coupled-gear directional torque arc indicator while actively turning
        if (ring.rotHintTimer > 0 && ring.lastRotDir) {
          const hintAlpha = Math.min(1, ring.rotHintTimer / 0.55) * 0.85;
          const arcR = ring.radius + 21;
          const dir = ring.lastRotDir;
          ctx.strokeStyle = isSelected
            ? `rgba(255, 232, 120, ${hintAlpha})`
            : `rgba(255, 165, 65, ${hintAlpha})`;
          ctx.fillStyle = ctx.strokeStyle;
          ctx.lineWidth = 2.2;
          const startA = -Math.PI * 0.68;
          const endA = -Math.PI * 0.32;
          ctx.beginPath();
          ctx.arc(0, 0, arcR, startA, endA);
          ctx.stroke();

          const tipA = dir > 0 ? endA : startA;
          const tx = Math.cos(tipA) * arcR;
          const ty = Math.sin(tipA) * arcR;
          const tangentA = tipA + dir * Math.PI * 0.5;
          ctx.beginPath();
          ctx.moveTo(tx + Math.cos(tangentA) * 6, ty + Math.sin(tangentA) * 6);
          ctx.lineTo(tx + Math.cos(tangentA + 2.4) * 5, ty + Math.sin(tangentA + 2.4) * 5);
          ctx.lineTo(tx + Math.cos(tangentA - 2.4) * 5, ty + Math.sin(tangentA - 2.4) * 5);
          ctx.closePath();
          ctx.fill();
        }

        ctx.restore();

        // Central Cinder-Hearth Mirror Blade (in world coords from geom)
        ctx.save();
        // Blade backing glow
        ctx.strokeStyle = isSelected ? 'rgba(255, 210, 90, 0.45)' : 'rgba(255, 145, 42, 0.25)';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(geom.bladeA.x, geom.bladeA.y);
        ctx.lineTo(geom.bladeB.x, geom.bladeB.y);
        ctx.stroke();

        // Polished molten-bronze collimator blade
        ctx.strokeStyle = isSelected ? '#fff2b0' : '#ffbe55';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(geom.bladeA.x, geom.bladeA.y);
        ctx.lineTo(geom.bladeB.x, geom.bladeB.y);
        ctx.stroke();

        // Collar jaw stops at both tips of blade
        ctx.strokeStyle = '#8b4d21';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(geom.jawTopA.x, geom.jawTopA.y);
        ctx.lineTo(geom.jawTopB.x, geom.jawTopB.y);
        ctx.moveTo(geom.jawBotA.x, geom.jawBotA.y);
        ctx.lineTo(geom.jawBotB.x, geom.jawBotB.y);
        ctx.stroke();

        // Center pivot cap
        ctx.fillStyle = isSelected ? '#ffd566' : '#a45f29';
        ctx.strokeStyle = '#24140b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Brass normal-axis index pointer on outer collar
        const ptrR = ring.radius - 1;
        const px = ring.x + Math.cos(ring.angle) * ptrR;
        const py = ring.y + Math.sin(ring.angle) * ptrR;
        ctx.fillStyle = isSelected ? '#fff2a6' : '#e09a4e';
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fill();

        // Label badge above or below ring to prevent overlap with meshed gears
        const degDisplay = (((ring.angle * 180) / Math.PI) % 360 + 360) % 360;
        const badgeText = ring.coupledTo && ring.coupledTo.length
          ? `${ring.label} · ${ring.teeth}T`
          : ring.label;
        const labelY = ring.labelPos === 'top'
          ? ring.y - ring.radius - 30
          : ring.y + ring.radius + 26;
        this._drawLabelPill(ctx, badgeText, `${degDisplay.toFixed(1)}°`, ring.x, labelY, isSelected);

        ctx.restore();
      }
    }

    _drawTargetAperture(ctx, level, evalResult, surgeTimer, time) {
      const { target } = level;
      const geom = this.physics.getTargetGeometry(target);
      const isLit = evalResult && evalResult.isAligned;
      const isActiveGlow = isLit && surgeTimer > 0;

      ctx.save();

      // Wall anchor mounting pipe behind Target Aperture
      ctx.strokeStyle = '#5f3a22';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(target.x - geom.fx * 42, target.y - geom.fy * 42);
      ctx.lineTo(1244, target.y - geom.fy * 28);
      ctx.stroke();

      // Alignment guide axis reticle & angular tolerance arc extending from aperture mouth
      const tolRad = (target.angleToleranceDeg * Math.PI) / 180;
      const arcColor = isLit
        ? 'rgba(255, 232, 110, 0.72)'
        : (evalResult && evalResult.raysReached > 0 && !evalResult.angleValid)
          ? 'rgba(255, 110, 62, 0.65)'
          : 'rgba(217, 130, 54, 0.28)';
      ctx.strokeStyle = arcColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(target.x, target.y, 44, target.facingAngle - tolRad, target.facingAngle + tolRad);
      ctx.stroke();

      ctx.strokeStyle = isLit ? 'rgba(255, 228, 105, 0.55)' : 'rgba(217, 130, 54, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(target.x, target.y);
      ctx.lineTo(target.x + geom.fx * 72, target.y + geom.fy * 72);
      ctx.stroke();
      ctx.setLineDash([]);

      // Target core glow when aligned
      const glowRadius = isActiveGlow ? 115 : isLit ? 72 : 42;
      const coreGlow = ctx.createRadialGradient(target.x, target.y, 4, target.x, target.y, glowRadius);
      if (isLit) {
        coreGlow.addColorStop(0, 'rgba(255, 248, 185, 0.95)');
        coreGlow.addColorStop(0.45, 'rgba(255, 198, 56, 0.55)');
        coreGlow.addColorStop(1, 'rgba(255, 130, 20, 0)');
      } else {
        coreGlow.addColorStop(0, 'rgba(255, 150, 45, 0.28)');
        coreGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }
      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(target.x, target.y, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      // Receiver vault body behind mouth
      ctx.save();
      ctx.translate(target.x, target.y);
      ctx.rotate(target.facingAngle);

      // Vault housing behind aperture (negative x is behind facing normal)
      const vaultGrad = ctx.createLinearGradient(-56, -42, 0, 42);
      vaultGrad.addColorStop(0, '#1f1510');
      vaultGrad.addColorStop(0.5, '#4b2d1a');
      vaultGrad.addColorStop(1, '#261811');
      ctx.fillStyle = vaultGrad;
      ctx.strokeStyle = isLit ? '#ffe275' : '#b87236';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      this._traceRoundedRect(ctx, -52, -(target.apertureWidth * 0.5 + 24), 52, target.apertureWidth + 48, 8);
      ctx.fill();
      ctx.stroke();

      // Collector coil core inside vault
      ctx.fillStyle = isLit ? '#ffe985' : '#7b4319';
      ctx.beginPath();
      ctx.arc(-28, 0, 10, 0, Math.PI * 2);
      ctx.fill();

      // Inner receiving lens bar
      ctx.fillStyle = isLit
        ? `rgba(255, 240, 145, ${0.85 + Math.sin(time * 12) * 0.15})`
        : 'rgba(180, 105, 36, 0.55)';
      ctx.fillRect(-10, -target.apertureWidth * 0.5, 10, target.apertureWidth);

      // Upper and Lower armored aperture jaws
      ctx.fillStyle = '#7c4521';
      ctx.strokeStyle = '#e5a454';
      ctx.lineWidth = 1.8;
      ctx.fillRect(-4, -(target.apertureWidth * 0.5 + 26), 16, 26);
      ctx.strokeRect(-4, -(target.apertureWidth * 0.5 + 26), 16, 26);
      ctx.fillRect(-4, target.apertureWidth * 0.5, 16, 26);
      ctx.strokeRect(-4, target.apertureWidth * 0.5, 16, 26);

      ctx.restore();

      // Crisp label pill
      this._drawLabelPill(
        ctx,
        'TARGET APERTURE',
        `MAX WIDTH ${target.apertureWidth}px`,
        target.x,
        target.y + 62,
        isLit
      );

      ctx.restore();
    }

    _drawBeam(ctx, evalResult, surgeTimer, time) {
      if (!evalResult || !evalResult.rays) return;
      const isSurge = surgeTimer > 0;
      const rays = evalResult.rays;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Volumetric thermal glow ribbon spanning between the two outer parallel rays
      if (rays.length >= 3) {
        const upper = rays[0];
        const lower = rays[rays.length - 1];
        const sharedSegs = Math.min(upper.segments.length, lower.segments.length);
        for (let s = 0; s < sharedSegs; s++) {
          const uSeg = upper.segments[s];
          const lSeg = lower.segments[s];
          if (uSeg.scattered || lSeg.scattered) continue;
          ctx.fillStyle = evalResult.isAligned
            ? (isSurge ? 'rgba(255, 224, 110, 0.22)' : 'rgba(255, 198, 72, 0.11)')
            : (isSurge ? 'rgba(255, 145, 45, 0.16)' : 'rgba(255, 130, 38, 0.06)');
          ctx.beginPath();
          ctx.moveTo(uSeg.x1, uSeg.y1);
          ctx.lineTo(uSeg.x2, uSeg.y2);
          ctx.lineTo(lSeg.x2, lSeg.y2);
          ctx.lineTo(lSeg.x1, lSeg.y1);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Draw each traced parallel ray
      for (let i = 0; i < rays.length; i++) {
        const ray = rays[i];
        const segs = ray.segments;
        if (!segs.length) continue;

        for (let s = 0; s < segs.length; s++) {
          const seg = segs[s];
          const isScattered = seg.scattered;

          // Outer glow stroke
          ctx.lineCap = 'round';
          if (isScattered) {
            ctx.strokeStyle = isSurge ? 'rgba(145, 195, 155, 0.5)' : 'rgba(118, 155, 128, 0.28)';
            ctx.lineWidth = isSurge ? 10 : 6;
          } else if (evalResult.isAligned) {
            ctx.strokeStyle = isSurge ? 'rgba(255, 224, 96, 0.68)' : 'rgba(255, 196, 68, 0.25)';
            ctx.lineWidth = ray.isCenter ? (isSurge ? 13 : 7) : (isSurge ? 9 : 4.5);
          } else {
            ctx.strokeStyle = isSurge ? 'rgba(255, 138, 36, 0.58)' : 'rgba(255, 140, 38, 0.2)';
            ctx.lineWidth = ray.isCenter ? (isSurge ? 11 : 6) : (isSurge ? 7 : 4);
          }

          ctx.beginPath();
          ctx.moveTo(seg.x1, seg.y1);
          ctx.lineTo(seg.x2, seg.y2);
          ctx.stroke();

          // Crisp incandescent core filament
          if (isScattered) {
            ctx.strokeStyle = isSurge ? '#c7e5cf' : 'rgba(170, 210, 180, 0.6)';
            ctx.lineWidth = isSurge ? 2.4 : 1.4;
          } else {
            ctx.strokeStyle = isSurge
              ? (ray.isCenter ? '#fffbe2' : '#ffd872')
              : (ray.isCenter ? 'rgba(255, 220, 130, 0.72)' : 'rgba(255, 165, 65, 0.55)');
            ctx.lineWidth = ray.isCenter ? (isSurge ? 3.4 : 1.9) : (isSurge ? 2.2 : 1.3);
          }
          ctx.beginPath();
          ctx.moveTo(seg.x1, seg.y1);
          ctx.lineTo(seg.x2, seg.y2);
          ctx.stroke();

          // Animated travelling energy dash pulses along each ray
          const dashOffset = -(time * (isSurge ? 260 : 95)) % 40;
          ctx.save();
          ctx.setLineDash([8, 32]);
          ctx.lineDashOffset = dashOffset;
          ctx.strokeStyle = isScattered ? 'rgba(210, 240, 218, 0.75)' : 'rgba(255, 250, 210, 0.85)';
          ctx.lineWidth = isSurge ? 3 : 1.6;
          ctx.beginPath();
          ctx.moveTo(seg.x1, seg.y1);
          ctx.lineTo(seg.x2, seg.y2);
          ctx.stroke();
          ctx.restore();
        }

        // Terminal flare at the end of the ray
        const last = segs[segs.length - 1];
        const flareColor = ray.hitTargetMouth
          ? 'rgba(255, 236, 120, 0.9)'
          : ray.draftAffected
            ? 'rgba(135, 178, 148, 0.7)'
            : 'rgba(255, 135, 42, 0.8)';
        ctx.fillStyle = flareColor;
        ctx.beginPath();
        ctx.arc(last.x2, last.y2, isSurge ? 6 : 3.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    renderGameplay(level, evalResult, uiState, time) {
      const ctx = this.ctx;
      this.ensureBackdrop(`level-${level.id}`, level);

      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      ctx.drawImage(this.backdropCanvas, 0, 0);

      // Background animated machinery gears
      if (level.decor && level.decor.bgGears) {
        for (const g of level.decor.bgGears) {
          ctx.save();
          ctx.translate(g.x, g.y);
          ctx.globalAlpha = 0.45;
          this._drawGearWheel(ctx, g.r, g.teeth, time * g.speed, {
            hollow: true,
            innerR: g.r - 10,
            light: '#74482a',
            mid: '#4b2d1a',
            dark: '#23140c',
            stroke: '#8b5835',
            spokeColor: '#3a2214'
          });
          ctx.restore();
        }
      }

      // Furnaces & Bellows & Hanging Chains
      const boost = uiState.victoryBoost || 0;
      if (level.decor && level.decor.furnaces) {
        for (const f of level.decor.furnaces) {
          this._drawFurnace(ctx, f, time, boost);
        }
      }
      if (level.decor && level.decor.bellows) {
        for (const b of level.decor.bellows) {
          this._drawBellows(ctx, b, time);
        }
      }
      if (level.decor && level.decor.chains) {
        this._drawChains(ctx, level.decor.chains, time);
      }

      // Draft corridors (underneath beam & rings, or glowing softly)
      this._drawDraftCorridors(ctx, level, time);

      // Coupled gear struts & pitch mesh contacts
      this._drawCoupledLinks(ctx, level.rings, uiState.selectedRingId, time);

      // Emitter, Collimator Rings, Target Aperture
      this._drawEmitter(ctx, level, time, uiState.surgeTimer);
      this._drawTargetAperture(ctx, level, evalResult, uiState.surgeTimer, time);
      this._drawCollimatorRings(ctx, level.rings, uiState.selectedRingId, uiState.hoveredRingId, time);

      // Parallel Particle Beams
      this._drawBeam(ctx, evalResult, uiState.surgeTimer, time);

      // Particles (embers, sparks, smoke, drafts, victory bursts)
      this.particles.render(ctx);
    }

    /**
     * Animated Forge scene rendered behind Main Menu / Level Select / Modals.
     */
    renderMenuForge(time) {
      const ctx = this.ctx;
      this.ensureBackdrop('menu-forge', {
        obstacles: [],
        decor: {
          pipes: [
            { x1: 36, y1: 120, x2: 1244, y2: 120 },
            { x1: 36, y1: 585, x2: 440, y2: 585 },
            { x1: 840, y1: 585, x2: 1244, y2: 585 }
          ],
          charcoalPiles: [
            { x: 220, y: 624, w: 170 },
            { x: 1050, y: 624, w: 175 }
          ]
        }
      });

      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      ctx.drawImage(this.backdropCanvas, 0, 0);

      // Giant slowly rotating showcase gears flanking the forge
      const showcaseGears = [
        { x: 215, y: 270, r: 95, teeth: 28, speed: 0.18 },
        { x: 350, y: 375, r: 72, teeth: 22, speed: -0.24 },
        { x: 1065, y: 265, r: 102, teeth: 30, speed: -0.16 },
        { x: 925, y: 380, r: 68, teeth: 20, speed: 0.24 }
      ];

      for (const g of showcaseGears) {
        ctx.save();
        ctx.translate(g.x, g.y);
        ctx.globalAlpha = 0.72;
        this._drawGearWheel(ctx, g.r, g.teeth, time * g.speed, {
          hollow: true,
          innerR: g.r - 16,
          spokes: 5,
          spokeWidth: 5,
          light: '#b96f32',
          mid: '#6f3c19',
          dark: '#2b1509',
          stroke: '#d98f46',
          spokeColor: '#542d13'
        });
        ctx.restore();
      }

      // Grand central burning furnace & side hearths
      this._drawFurnace(ctx, { x: 640, y: 515, w: 245, h: 210, intensity: 1.15 }, time, 0.1);
      this._drawFurnace(ctx, { x: 145, y: 545, w: 140, h: 120, intensity: 0.85 }, time, 0);
      this._drawFurnace(ctx, { x: 1135, y: 545, w: 140, h: 120, intensity: 0.85 }, time, 0);

      this._drawBellows(ctx, { x: 430, y: 560, scale: 1.05 }, time);
      this._drawBellows(ctx, { x: 850, y: 560, scale: 1.05 }, time + 1.4);

      this._drawChains(ctx, [
        { x: 155, len: 120 },
        { x: 380, len: 95 },
        { x: 900, len: 95 },
        { x: 1125, len: 120 }
      ], time);

      // Decorative collimated golden ray arc across top of forge
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(255, 175, 55, 0.24)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(215, 270);
      ctx.lineTo(640, 175 + Math.sin(time * 0.8) * 14);
      ctx.lineTo(1065, 265);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 232, 130, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();

      this.particles.render(ctx);
    }
  }

  global.EmberCollimator = global.EmberCollimator || {};
  global.EmberCollimator.ForgeRenderer = ForgeRenderer;
})(window);

