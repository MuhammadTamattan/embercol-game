/* ==========================================================================
   EMBER COLLIMATOR (G1582) — Core Game Controller & State Machine
   Coordinates levels, physics, particles, renderer, audio, controls, and UI.
   ========================================================================== */
(function (global) {
  'use strict';

  class EmberGame {
    constructor(canvas, deps) {
      this.canvas = canvas;
      this.audio = deps.audio;
      this.particles = deps.particles;
      this.physics = deps.physics;
      this.levels = deps.levels;
      this.renderer = deps.renderer;
      this.ui = deps.ui;

      this.state = 'MAIN_MENU';
      this.level = null;
      this.evalResult = null;

      this.selectedRingId = null;
      this.hoveredRingId = null;
      this.lastCompletedLevelId = 1;

      this.totalTime = 0;
      this.surgeTimer = 0;
      this.victoryTimer = 0;
      this.victoryBoost = 0;
      this.pendingCompletion = false;

      this.stats = {
        elapsed: 0,
        tests: 0,
        adjustments: 0
      };

      this._lastFrameTime = 0;
      this._rafId = null;
      this._boundTick = this._tick.bind(this);
      this._controls = null;
    }

    attachControls(controls) {
      this._controls = controls;
    }

    applySettings(settings) {
      this.audio.setSfxEnabled(settings.sfx);
      this.audio.setMusicEnabled(settings.music);
      this.particles.setQuality(settings.quality);
    }

    start() {
      this.applySettings(this.ui.saveData.settings);
      this.setState('MAIN_MENU');
      this._lastFrameTime = performance.now();
      this._rafId = global.requestAnimationFrame(this._boundTick);
    }

    setState(newState) {
      this.state = newState;
      if (newState !== 'PLAYING' && this._controls) {
        this._controls.resetHeld();
      }
      this.ui.showScreen(newState);
    }

    startLevel(levelId) {
      this.audio.unlock();
      this.particles.clear();
      if (this._controls) {
        this._controls.resetHeld();
      }

      this.level = this.levels.createLevel(levelId);
      this.selectedRingId = this.level.rings[0] ? this.level.rings[0].id : null;
      this.hoveredRingId = null;

      this.surgeTimer = 0;
      this.victoryTimer = 0;
      this.victoryBoost = 0;
      this.pendingCompletion = false;

      this.stats = {
        elapsed: 0,
        tests: 0,
        adjustments: 0
      };

      this.evalResult = this.physics.traceBeam(this.level, this.totalTime);
      this.setState('PLAYING');
      this.ui.setFeedback('COLLIMATOR READY — SELECT A RING & ALIGN BEAM', 'neutral');
      this.ui.updateHUD(this.level, this.stats, this.selectedRingId, this.evalResult);
    }

    restartCurrentLevel() {
      if (!this.level) return;
      this.startLevel(this.level.id);
    }

    toggleAudio() {
      const btn = document.getElementById('btn-audio-toggle');
      if (btn) btn.click();
    }

    handleEscape() {
      if (this.state === 'PLAYING' && !this.pendingCompletion) {
        this.setState('PAUSED');
      } else if (this.state === 'PAUSED') {
        this.setState('PLAYING');
      } else if (['LEVEL_SELECT', 'HOW_TO_PLAY', 'SETTINGS', 'CREDITS'].includes(this.state)) {
        const target = this.state === 'SETTINGS' ? this.ui.returnScreenFromSettings : 'MAIN_MENU';
        this.setState(target);
      }
    }

    _findRingAt(x, y) {
      if (!this.level) return null;
      for (let i = this.level.rings.length - 1; i >= 0; i--) {
        const r = this.level.rings[i];
        const dist = Math.hypot(x - r.x, y - r.y);
        if (dist <= r.radius + 14) {
          return r;
        }
      }
      return null;
    }

    handleCanvasClick(x, y) {
      if (!this.level || this.pendingCompletion) return;
      const ring = this._findRingAt(x, y);
      if (ring) {
        this.selectedRingId = ring.id;
        this.audio.playSelect();
        const isCoupled = ring.coupledTo && ring.coupledTo.length > 0;
        this.ui.setFeedback(
          isCoupled
            ? `${ring.label} SELECTED (COUPLED TO GEAR NETWORK)`
            : 'COLLIMATOR NODE SELECTED',
          'neutral'
        );
      }
    }

    handleCanvasHover(x, y) {
      if (!this.level) return;
      const ring = this._findRingAt(x, y);
      this.hoveredRingId = ring ? ring.id : null;
      this.canvas.style.cursor = ring ? 'pointer' : 'crosshair';
    }

    selectRingByIndex(index) {
      if (!this.level || this.pendingCompletion) return;
      const ring = this.level.rings[index];
      if (!ring) return;
      this.selectedRingId = ring.id;
      this.audio.playSelect();
      const isCoupled = ring.coupledTo && ring.coupledTo.length > 0;
      this.ui.setFeedback(
        isCoupled
          ? `${ring.label} SELECTED (COUPLED TO GEAR NETWORK)`
          : 'COLLIMATOR NODE SELECTED',
        'neutral'
      );
    }

    getSelectedRing() {
      if (!this.level || !this.selectedRingId) return null;
      return this.level.rings.find((r) => r.id === this.selectedRingId) || null;
    }

    cycleSelectedRing(step = 1) {
      if (!this.level || !this.level.rings.length || this.pendingCompletion) return;
      const len = this.level.rings.length;
      const idx = this.level.rings.findIndex((r) => r.id === this.selectedRingId);
      const nextIdx = (idx + step + len) % len;
      this.selectRingByIndex(nextIdx);
    }

    rotateSelectedRing(deltaDeg, countAdjustment = true) {
      if (!this.level || !this.selectedRingId || this.pendingCompletion) return;
      const deltaRad = deltaDeg * this.physics.DEG_TO_RAD;
      const moved = this.physics.propagateGearRotation(this.level.rings, this.selectedRingId, deltaRad);
      if (!moved.length) return;

      for (let i = 0; i < moved.length; i++) {
        moved[i].ring.lastRotDir = moved[i].delta >= 0 ? 1 : -1;
        moved[i].ring.rotHintTimer = 0.55;
      }

      if (countAdjustment) {
        this.stats.adjustments++;
      }

      const coupled = moved.length > 1;
      this.audio.playGearTick(moved.length);
      if (countAdjustment || this.surgeTimer <= 0.25) {
        this.ui.setFeedback(
          coupled
            ? `RING ROTATION UPDATED (${moved.length} COUPLED GEARS MOVED)`
            : 'RING ROTATION UPDATED',
          'neutral'
        );
      }
    }

    adjustBeamWidth(deltaPx, countAdjustment = true) {
      if (!this.level || this.pendingCompletion) return;
      const prev = this.level.beamWidth;
      const next = Math.max(
        this.level.minBeamWidth,
        Math.min(this.level.maxBeamWidth, prev + deltaPx)
      );
      if (Math.abs(next - prev) < 0.01) return;

      this.level.beamWidth = next;
      if (countAdjustment) {
        this.stats.adjustments++;
      }

      const narrower = deltaPx < 0;
      const normW = (next - this.level.minBeamWidth) / (this.level.maxBeamWidth - this.level.minBeamWidth);
      this.audio.playWidthAdjust(narrower, normW);
      if (countAdjustment || Math.random() < 0.35) {
        this.particles.emitNozzleFocusSparks(
          this.level.emitter.x,
          this.level.emitter.y,
          this.level.emitter.angle,
          next,
          narrower
        );
      }
      if (countAdjustment || this.surgeTimer <= 0.25) {
        this.ui.setFeedback(
          narrower ? 'BEAM WIDTH REDUCED' : 'BEAM WIDTH WIDENED',
          'neutral'
        );
      }
    }

    triggerBeamTest() {
      if (!this.level || this.state !== 'PLAYING' || this.pendingCompletion) return;

      this.stats.tests++;
      this.surgeTimer = 1.05;
      this.audio.playBeamTest();

      // Re-evaluate at exact test moment
      this.evalResult = this.physics.traceBeam(this.level, this.totalTime);

      // Emit energized motes along every ray segment
      for (const ray of this.evalResult.rays) {
        for (const seg of ray.segments) {
          const steps = 6;
          for (let s = 1; s <= steps; s++) {
            const t = s / (steps + 1);
            this.particles.emitBeamMote(
              seg.x1 + (seg.x2 - seg.x1) * t,
              seg.y1 + (seg.y2 - seg.y1) * t,
              seg.dx,
              seg.dy,
              true
            );
          }
        }
        const last = ray.segments[ray.segments.length - 1];
        if (last && !ray.hitTargetMouth) {
          this.particles.emitSparkBurst(
            last.x2,
            last.y2,
            12,
            ray.draftAffected ? '#9bc2a6' : '#ffae38'
          );
        }
      }

      if (this.evalResult.isAligned) {
        this.pendingCompletion = true;
        this.victoryTimer = 1.15;
        this.audio.playAlignSuccess();
        this.particles.emitVictoryBurst(this.level.target.x, this.level.target.y);
        this.ui.setFeedback('PERFECT ALIGNMENT!', 'success');
      } else {
        this.audio.playAlignFail();
        this.ui.setFeedback(this.evalResult.feedback, this.evalResult.tone);
      }
    }

    _updateDraftCycle(dt) {
      if (!this.level || !this.level.drafts || !this.level.drafts.length) return;

      if (this.level.draftCycle) {
        const dc = this.level.draftCycle;
        dc.timer -= dt;

        if (dc.timer <= 0) {
          if (dc.state === 'SAFE') {
            dc.state = 'WARNING';
            dc.timer = dc.warningDuration;
            this.audio.playDraftWarning();
            this.ui.setFeedback('CHARCOAL DRAFT APPROACHING', 'draft');
          } else if (dc.state === 'WARNING') {
            dc.state = 'ACTIVE';
            dc.timer = dc.activeDuration;
            this.audio.playDraftGust();
            this.ui.setFeedback('CHARCOAL DRAFT ACTIVE — BEAM PATH UNSTABLE', 'draft');
          } else {
            dc.state = 'SAFE';
            dc.timer = dc.safeDuration;
            this.ui.setFeedback('DRAFT CLEARED — AIR STEADY FOR ALIGNMENT', 'neutral');
          }
        }

        for (let i = 0; i < this.level.drafts.length; i++) {
          const d = this.level.drafts[i];
          if (d.state !== dc.state) {
            d.state = dc.state;
            d.phaseTime = 0;
          } else {
            d.phaseTime += dt;
          }
          if (d.state === 'ACTIVE') {
            this.particles.emitDraftCloud(d.ventX, d.y + 16, d.w * 0.72, 1);
            this.particles.emitDraftCloud(d.ventX, d.y + d.h * 0.35, d.w * 0.72, 1);
          }
        }
        return;
      }

      // Staggered independent per-vent draft timers (Levels 3-5)
      let enteredWarn = false;
      let enteredActive = false;
      let anyStillHazard = false;
      let anyJustCleared = false;

      for (let i = 0; i < this.level.drafts.length; i++) {
        const d = this.level.drafts[i];
        if (!d.cycle) continue;
        d.timer -= dt;
        d.phaseTime += dt;

        if (d.timer <= 0) {
          if (d.state === 'SAFE') {
            d.state = 'WARNING';
            d.timer = d.cycle.warningDuration;
            d.phaseTime = 0;
            enteredWarn = true;
          } else if (d.state === 'WARNING') {
            d.state = 'ACTIVE';
            d.timer = d.cycle.activeDuration;
            d.phaseTime = 0;
            enteredActive = true;
          } else {
            d.state = 'SAFE';
            d.timer = d.cycle.safeDuration;
            d.phaseTime = 0;
            anyJustCleared = true;
          }
        }

        if (d.state === 'WARNING' || d.state === 'ACTIVE') {
          anyStillHazard = true;
        }
        if (d.state === 'ACTIVE') {
          this.particles.emitDraftCloud(d.ventX, d.y + 16, d.w * 0.72, 1);
          this.particles.emitDraftCloud(d.ventX, d.y + d.h * 0.35, d.w * 0.72, 1);
        }
      }

      if (enteredWarn) {
        this.audio.playDraftWarning();
        this.ui.setFeedback('CHARCOAL DRAFT APPROACHING', 'draft');
      } else if (enteredActive) {
        this.audio.playDraftGust();
        this.ui.setFeedback('CHARCOAL DRAFT ACTIVE — BEAM PATH UNSTABLE', 'draft');
      } else if (anyJustCleared && !anyStillHazard) {
        this.ui.setFeedback('DRAFT CLEARED — AIR STEADY FOR ALIGNMENT', 'neutral');
      }
    }

    _emitEnvironmentParticles() {
      if (this.state === 'PLAYING' && this.level) {
        const furnaces = this.level.decor.furnaces || [];
        for (const f of furnaces) {
          this.particles.emitForgeEmber(f.x, f.y + 12);
          if (Math.random() < 0.28) {
            this.particles.emitFurnaceSmoke(f.x, f.y - f.h * 0.92);
          }
        }
        if (this.evalResult && this.evalResult.rays) {
          for (const ray of this.evalResult.rays) {
            for (const seg of ray.segments) {
              if (Math.random() < 0.14) {
                const t = Math.random();
                this.particles.emitBeamMote(
                  seg.x1 + (seg.x2 - seg.x1) * t,
                  seg.y1 + (seg.y2 - seg.y1) * t,
                  seg.dx,
                  seg.dy,
                  this.surgeTimer > 0
                );
              }
            }
          }
          if (this.evalResult.isAligned) {
            this.particles.emitTargetIntake(
              this.level.target.x,
              this.level.target.y,
              this.level.target.facingAngle
            );
          }
        }
      } else {
        // Menu animated forge ambient sparks & smoke
        this.particles.emitForgeEmber(640, 520);
        this.particles.emitForgeEmber(145, 550);
        this.particles.emitForgeEmber(1135, 550);
        if (Math.random() < 0.35) {
          this.particles.emitFurnaceSmoke(640, 320);
        }
      }
    }

    _computeEfficiency() {
      // Base 100%, small penalty for extra failed tests & excessive idle time
      const extraTests = Math.max(0, this.stats.tests - 1);
      const budgets = { 1: 45, 2: 95, 3: 110, 4: 125, 5: 145 };
      const timeBudget = budgets[this.level.id] || 95;
      const overtime = Math.max(0, this.stats.elapsed - timeBudget);
      const score = 100 - extraTests * 8 - Math.floor(overtime * 0.25);
      return Math.max(40, Math.min(100, score));
    }

    _finishLevel() {
      const efficiency = this._computeEfficiency();
      const summary = {
        time: this.stats.elapsed,
        tests: this.stats.tests,
        adjustments: this.stats.adjustments,
        efficiency
      };
      this.lastCompletedLevelId = this.level.id;
      this.ui.recordLevelCompletion(this.level.id, summary);
      this.audio.playLevelComplete();
      this.pendingCompletion = false;
      this.setState(this.level.id < 5 ? 'LEVEL_COMPLETE' : 'GAME_COMPLETE');
    }

    _tick(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - this._lastFrameTime) / 1000));
      this._lastFrameTime = now;
      this.totalTime += dt;

      if (this.state === 'PLAYING' && this.level) {
        if (this._controls) {
          this._controls.update(dt);
        }

        if (!this.pendingCompletion) {
          this.stats.elapsed += dt;
          this._updateDraftCycle(dt);
        } else {
          this.victoryBoost = Math.min(0.65, this.victoryBoost + dt * 0.9);
          this.victoryTimer -= dt;
          if (Math.random() < 0.45) {
            this.particles.emitForgeEmber(this.level.target.x, this.level.target.y);
          }
          if (this.victoryTimer <= 0) {
            this._finishLevel();
          }
        }

        if (this.surgeTimer > 0) {
          this.surgeTimer = Math.max(0, this.surgeTimer - dt);
        }

        for (let i = 0; i < this.level.rings.length; i++) {
          const r = this.level.rings[i];
          if (r.rotHintTimer > 0) {
            r.rotHintTimer = Math.max(0, r.rotHintTimer - dt);
          }
        }

        this.evalResult = this.physics.traceBeam(this.level, this.totalTime);
        this._emitEnvironmentParticles();
        this.particles.update(dt);

        this.renderer.renderGameplay(
          this.level,
          this.evalResult,
          {
            selectedRingId: this.selectedRingId,
            hoveredRingId: this.hoveredRingId,
            surgeTimer: this.surgeTimer,
            victoryBoost: this.victoryBoost
          },
          this.totalTime
        );

        this.ui.updateHUD(this.level, this.stats, this.selectedRingId, this.evalResult);
      } else if (
        this.state === 'PAUSED' ||
        this.state === 'LEVEL_COMPLETE' ||
        this.state === 'GAME_COMPLETE' ||
        (this.state === 'SETTINGS' && this.ui.returnScreenFromSettings === 'PAUSED')
      ) {
        // Freeze gameplay physics while keeping current scene rendered cleanly
        if (this.level) {
          this.renderer.renderGameplay(
            this.level,
            this.evalResult,
            {
              selectedRingId: this.selectedRingId,
              hoveredRingId: this.hoveredRingId,
              surgeTimer: this.surgeTimer,
              victoryBoost: this.victoryBoost
            },
            this.totalTime
          );
        }
      } else {
        // Animated Blacksmith Forge background for Main Menu / Level Select / Modals
        this._emitEnvironmentParticles();
        this.particles.update(dt);
        this.renderer.renderMenuForge(this.totalTime);
      }

      this._rafId = global.requestAnimationFrame(this._boundTick);
    }
  }

  global.EmberCollimator = global.EmberCollimator || {};
  global.EmberCollimator.EmberGame = EmberGame;
})(window);

