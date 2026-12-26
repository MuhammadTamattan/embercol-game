/* ==========================================================================
   EMBER COLLIMATOR (G1582) — Unified Keyboard, Mouse & Touch Controls
   Supports ring selection, smooth + stepped rotation, beam width,
   beam testing (SPACE), restart (R), pause (ESC), and touch HUD buttons.
   ========================================================================== */
(function (global) {
  'use strict';

  class ForgeControls {
    constructor(canvas, game) {
      this.canvas = canvas;
      this.game = game;

      this.heldKeys = new Set();
      this.heldAction = null; // 'ccw' | 'cw' | 'narrow' | 'widen'
      this.holdTimer = 0;
      this.dragState = null;

      this._bindEvents();
    }

    _canvasCoords(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.canvas.width / (rect.width || 1);
      const scaleY = this.canvas.height / (rect.height || 1);
      return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY
      };
    }

    _bindEvents() {
      // Keyboard down
      global.addEventListener('keydown', (e) => {
        const code = e.code;
        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
          if (this.game.state === 'PLAYING') {
            e.preventDefault();
          }
        }

        if (code === 'Escape') {
          e.preventDefault();
          this.game.handleEscape();
          return;
        }

        if (code === 'KeyP' && !e.repeat && (this.game.state === 'PLAYING' || this.game.state === 'PAUSED')) {
          e.preventDefault();
          this.game.handleEscape();
          return;
        }

        if (code === 'KeyM' && !e.repeat) {
          e.preventDefault();
          this.game.toggleAudio();
          return;
        }

        if (code === 'Enter' && !e.repeat && this.game.state === 'LEVEL_COMPLETE') {
          const activeTag = document.activeElement && document.activeElement.tagName;
          if (activeTag !== 'BUTTON') {
            e.preventDefault();
            const nextBtn = document.getElementById('lc-continue-btn');
            if (nextBtn) nextBtn.click();
          }
          return;
        }

        if (this.game.state !== 'PLAYING') return;

        if (code === 'KeyR' && !e.repeat) {
          this.game.restartCurrentLevel();
          return;
        }

        if (code === 'Space' && !e.repeat) {
          this.game.triggerBeamTest();
          return;
        }

        if (code === 'Tab' && !e.repeat) {
          e.preventDefault();
          this.game.cycleSelectedRing(e.shiftKey ? -1 : 1);
          return;
        }

        if (!e.repeat && ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].includes(code)) {
          const idx = Number(code.replace('Digit', '')) - 1;
          this.game.selectRingByIndex(idx);
          return;
        }

        const wasHeld = this.heldKeys.has(code);
        this.heldKeys.add(code);

        if (!wasHeld) {
          const fine = e.shiftKey;
          if (code === 'KeyA' || code === 'ArrowLeft') {
            this.game.rotateSelectedRing(fine ? -0.25 : -0.75, true);
            this.holdTimer = 0;
          } else if (code === 'KeyD' || code === 'ArrowRight') {
            this.game.rotateSelectedRing(fine ? 0.25 : 0.75, true);
            this.holdTimer = 0;
          } else if (code === 'KeyW' || code === 'ArrowUp') {
            this.game.adjustBeamWidth(-4, true);
            this.holdTimer = 0;
          } else if (code === 'KeyS' || code === 'ArrowDown') {
            this.game.adjustBeamWidth(4, true);
            this.holdTimer = 0;
          }
        }
      });

      global.addEventListener('keyup', (e) => {
        this.heldKeys.delete(e.code);
      });

      global.addEventListener('blur', () => {
        this.heldKeys.clear();
        this.heldAction = null;
      });

      // Pointer selection, tangential drag-rotate & hover on Canvas
      this.canvas.addEventListener('pointerdown', (e) => {
        this.game.audio.unlock();
        if (this.game.state !== 'PLAYING') return;
        const pos = this._canvasCoords(e.clientX, e.clientY);
        this.game.handleCanvasClick(pos.x, pos.y);
        const ring = this.game.getSelectedRing();
        if (ring && Math.hypot(pos.x - ring.x, pos.y - ring.y) <= ring.radius + 14) {
          this.dragState = {
            ringId: ring.id,
            startX: pos.x,
            startY: pos.y,
            moved: false,
            prevAngle: Math.atan2(pos.y - ring.y, pos.x - ring.x)
          };
        }
      });

      this.canvas.addEventListener('pointermove', (e) => {
        if (this.game.state !== 'PLAYING') return;
        const pos = this._canvasCoords(e.clientX, e.clientY);
        if (this.dragState) {
          const ring = this.game.getSelectedRing();
          if (ring && ring.id === this.dragState.ringId) {
            const distFromCenter = Math.hypot(pos.x - ring.x, pos.y - ring.y);
            const dragDist = Math.hypot(pos.x - this.dragState.startX, pos.y - this.dragState.startY);
            if (!this.dragState.moved && dragDist < 5) return;
            this.dragState.moved = true;
            if (distFromCenter >= 12) {
              const curAngle = Math.atan2(pos.y - ring.y, pos.x - ring.x);
              const deltaRad = this.game.physics.angleDiff(curAngle, this.dragState.prevAngle);
              this.dragState.prevAngle = curAngle;
              const deltaDeg = deltaRad * this.game.physics.RAD_TO_DEG;
              if (Math.abs(deltaDeg) > 0.02) {
                this.game.rotateSelectedRing(deltaDeg, false);
              }
            }
            return;
          }
        }
        this.game.handleCanvasHover(pos.x, pos.y);
      });

      const endDrag = () => {
        if (this.dragState && this.dragState.moved) {
          this.game.stats.adjustments++;
        }
        this.dragState = null;
      };
      global.addEventListener('pointerup', endDrag);
      global.addEventListener('pointercancel', endDrag);

      // Mouse wheel fine rotation on selected ring
      this.canvas.addEventListener('wheel', (e) => {
        if (this.game.state !== 'PLAYING') return;
        e.preventDefault();
        const dir = e.deltaY > 0 ? 1 : -1;
        this.game.rotateSelectedRing(dir * (e.shiftKey ? 0.35 : 1.0), true);
      }, { passive: false });

      // HUD hold-buttons for Mouse & Touch
      this._bindHoldButton('btn-rotate-ccw', 'ccw', () => this.game.rotateSelectedRing(-0.75, true));
      this._bindHoldButton('btn-rotate-cw', 'cw', () => this.game.rotateSelectedRing(0.75, true));
      this._bindHoldButton('btn-narrow-beam', 'narrow', () => this.game.adjustBeamWidth(-4, true));
      this._bindHoldButton('btn-widen-beam', 'widen', () => this.game.adjustBeamWidth(4, true));
    }

    _bindHoldButton(elementId, actionName, tapFn) {
      const btn = document.getElementById(elementId);
      if (!btn) return;

      const start = (e) => {
        e.preventDefault();
        this.game.audio.unlock();
        if (this.game.state !== 'PLAYING') return;
        btn.classList.add('is-pressed');
        this.heldAction = actionName;
        this.holdTimer = 0;
        tapFn();
      };

      const stop = () => {
        btn.classList.remove('is-pressed');
        if (this.heldAction === actionName) {
          this.heldAction = null;
        }
      };

      btn.addEventListener('pointerdown', start);
      btn.addEventListener('pointerup', stop);
      btn.addEventListener('pointerleave', stop);
      btn.addEventListener('pointercancel', stop);
    }

    resetHeld() {
      this.heldKeys.clear();
      this.heldAction = null;
      this.holdTimer = 0;
      this.dragState = null;
      document.querySelectorAll('.forge-btn.is-pressed').forEach((el) => {
        el.classList.remove('is-pressed');
      });
    }

    update(dt) {
      if (this.game.state !== 'PLAYING') return;

      const fine = this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight');
      const rotSpeedDegPerSec = fine ? 9 : 34;
      const widthSpeedPxPerSec = 28;

      const ccw = this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft') || this.heldAction === 'ccw';
      const cw = this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight') || this.heldAction === 'cw';
      const narrow = this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp') || this.heldAction === 'narrow';
      const widen = this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown') || this.heldAction === 'widen';

      if (ccw || cw || narrow || widen) {
        this.holdTimer += dt;
        if (this.holdTimer >= 0.16) {
          if (ccw && !cw) {
            this.game.rotateSelectedRing(-rotSpeedDegPerSec * dt, false);
          } else if (cw && !ccw) {
            this.game.rotateSelectedRing(rotSpeedDegPerSec * dt, false);
          }

          if (narrow && !widen) {
            this.game.adjustBeamWidth(-widthSpeedPxPerSec * dt, false);
          } else if (widen && !narrow) {
            this.game.adjustBeamWidth(widthSpeedPxPerSec * dt, false);
          }
        }
      } else {
        this.holdTimer = 0;
      }
    }
  }

  global.EmberCollimator = global.EmberCollimator || {};
  global.EmberCollimator.ForgeControls = ForgeControls;
})(window);

