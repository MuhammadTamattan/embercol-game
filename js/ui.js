/* ==========================================================================
   EMBER COLLIMATOR (G1582) — UI, HUD, Persistence & Screen Controller
   Manages menus, level unlock states, settings, HUD gauges, and results.
   ========================================================================== */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'ember_collimator_g1582_save_v1';

  function formatTime(seconds) {
    const s = Math.max(0, Math.floor(seconds));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  class ForgeUI {
    constructor() {
      this.saveData = this._loadSaveData();
      this.returnScreenFromSettings = 'MAIN_MENU';

      // Cache screen elements
      this.screens = {
        MAIN_MENU: document.getElementById('screen-main-menu'),
        LEVEL_SELECT: document.getElementById('screen-level-select'),
        HOW_TO_PLAY: document.getElementById('screen-how-to-play'),
        SETTINGS: document.getElementById('screen-settings'),
        CREDITS: document.getElementById('screen-credits'),
        PAUSED: document.getElementById('screen-paused'),
        LEVEL_COMPLETE: document.getElementById('screen-level-complete'),
        GAME_COMPLETE: document.getElementById('screen-game-complete')
      };

      this.hudLayer = document.getElementById('hud-layer');
      this.hudEls = {
        levelName: document.getElementById('hud-level-name'),
        objective: document.getElementById('hud-objective'),
        selectedRing: document.getElementById('hud-selected-ring'),
        ringAngle: document.getElementById('hud-ring-angle'),
        beamWidth: document.getElementById('hud-beam-width'),
        widthFill: document.getElementById('hud-width-fill'),
        apertureMarker: document.getElementById('hud-aperture-marker'),
        draftStatus: document.getElementById('hud-draft-status'),
        draftTimer: document.getElementById('hud-draft-timer'),
        timer: document.getElementById('hud-timer'),
        attempts: document.getElementById('hud-attempts'),
        feedbackBanner: document.getElementById('hud-feedback-banner'),
        puzzleStatus: document.getElementById('hud-puzzle-status'),
        draftWarningBanner: document.getElementById('draft-warning-banner'),
        draftWarningText: document.getElementById('draft-warning-text'),
        audioIcon: document.getElementById('hud-audio-icon')
      };
    }

    _defaultSave() {
      return {
        unlockedLevel: 1,
        bestStats: {
          1: null,
          2: null
        },
        settings: {
          sfx: true,
          music: true,
          quality: 'high'
        }
      };
    }

    _loadSaveData() {
      const fallback = this._defaultSave();
      try {
        const raw = global.localStorage.getItem(STORAGE_KEY);
        if (!raw) return fallback;
        const parsed = JSON.parse(raw);
        return {
          unlockedLevel: Math.max(1, Math.min(2, Number(parsed.unlockedLevel) || 1)),
          bestStats: Object.assign({ 1: null, 2: null }, parsed.bestStats || {}),
          settings: Object.assign(fallback.settings, parsed.settings || {})
        };
      } catch (err) {
        return fallback;
      }
    }

    _persist() {
      try {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.saveData));
      } catch (err) {
        // Ignore if localStorage is restricted or unavailable
      }
    }

    bindCallbacks(game) {
      // Main Menu
      document.getElementById('menu-play-btn').addEventListener('click', () => {
        game.audio.unlock();
        game.startLevel(1);
      });
      document.getElementById('menu-levels-btn').addEventListener('click', () => {
        game.audio.unlock();
        game.setState('LEVEL_SELECT');
      });
      document.getElementById('menu-howto-btn').addEventListener('click', () => {
        game.audio.unlock();
        game.setState('HOW_TO_PLAY');
      });
      document.getElementById('menu-settings-btn').addEventListener('click', () => {
        game.audio.unlock();
        this.returnScreenFromSettings = 'MAIN_MENU';
        game.setState('SETTINGS');
      });
      document.getElementById('menu-credits-btn').addEventListener('click', () => {
        game.audio.unlock();
        game.setState('CREDITS');
      });

      // Level Select
      document.getElementById('select-level-1-btn').addEventListener('click', () => {
        game.startLevel(1);
      });
      document.getElementById('select-level-2-btn').addEventListener('click', () => {
        if (this.saveData.unlockedLevel >= 2) {
          game.startLevel(2);
        }
      });
      document.getElementById('levels-back-btn').addEventListener('click', () => {
        game.setState('MAIN_MENU');
      });

      // How To Play & Credits
      document.getElementById('howto-back-btn').addEventListener('click', () => {
        game.setState('MAIN_MENU');
      });
      document.getElementById('credits-back-btn').addEventListener('click', () => {
        game.setState('MAIN_MENU');
      });

      // Settings controls
      const sfxCheck = document.getElementById('setting-sfx');
      const musicCheck = document.getElementById('setting-music');
      const qualitySelect = document.getElementById('setting-quality');

      sfxCheck.checked = this.saveData.settings.sfx;
      musicCheck.checked = this.saveData.settings.music;
      qualitySelect.value = this.saveData.settings.quality;

      sfxCheck.addEventListener('change', () => {
        this.saveData.settings.sfx = sfxCheck.checked;
        game.applySettings(this.saveData.settings);
        this._persist();
      });

      musicCheck.addEventListener('change', () => {
        this.saveData.settings.music = musicCheck.checked;
        game.applySettings(this.saveData.settings);
        this._persist();
      });

      qualitySelect.addEventListener('change', () => {
        this.saveData.settings.quality = qualitySelect.value;
        game.applySettings(this.saveData.settings);
        this._persist();
      });

      document.getElementById('btn-reset-progress').addEventListener('click', () => {
        const currentSettings = Object.assign({}, this.saveData.settings);
        this.saveData = this._defaultSave();
        this.saveData.settings = currentSettings;
        this._persist();
        this.refreshLevelSelect();
      });

      document.getElementById('settings-back-btn').addEventListener('click', () => {
        game.setState(this.returnScreenFromSettings);
      });

      // In-Game Utility Buttons
      document.getElementById('btn-test-beam').addEventListener('click', () => {
        game.audio.unlock();
        if (game.state === 'PLAYING') game.triggerBeamTest();
      });
      document.getElementById('btn-restart').addEventListener('click', () => {
        if (game.state === 'PLAYING') game.restartCurrentLevel();
      });
      document.getElementById('btn-pause').addEventListener('click', () => {
        if (game.state === 'PLAYING') game.setState('PAUSED');
      });
      document.getElementById('btn-audio-toggle').addEventListener('click', () => {
        game.audio.unlock();
        const next = !(this.saveData.settings.sfx || this.saveData.settings.music);
        this.saveData.settings.sfx = next;
        this.saveData.settings.music = next;
        sfxCheck.checked = next;
        musicCheck.checked = next;
        game.applySettings(this.saveData.settings);
        this._persist();
        this.updateAudioIcon();
      });

      // Pause Menu
      document.getElementById('pause-resume-btn').addEventListener('click', () => {
        game.setState('PLAYING');
      });
      document.getElementById('pause-restart-btn').addEventListener('click', () => {
        game.restartCurrentLevel();
      });
      document.getElementById('pause-settings-btn').addEventListener('click', () => {
        this.returnScreenFromSettings = 'PAUSED';
        game.setState('SETTINGS');
      });
      document.getElementById('pause-menu-btn').addEventListener('click', () => {
        game.setState('MAIN_MENU');
      });

      // Level 1 Complete
      document.getElementById('lc-continue-btn').addEventListener('click', () => {
        game.startLevel(2);
      });
      document.getElementById('lc-restart-btn').addEventListener('click', () => {
        game.startLevel(1);
      });
      document.getElementById('lc-menu-btn').addEventListener('click', () => {
        game.setState('MAIN_MENU');
      });

      // Game Complete (Level 2)
      document.getElementById('gc-replay-btn').addEventListener('click', () => {
        game.startLevel(2);
      });
      document.getElementById('gc-levels-btn').addEventListener('click', () => {
        game.setState('LEVEL_SELECT');
      });
      document.getElementById('gc-menu-btn').addEventListener('click', () => {
        game.setState('MAIN_MENU');
      });

      this.refreshLevelSelect();
      this.updateAudioIcon();
    }

    showScreen(stateName) {
      Object.keys(this.screens).forEach((key) => {
        const el = this.screens[key];
        if (!el) return;
        if (key === stateName) el.classList.add('active');
        else el.classList.remove('active');
      });

      const showHud = stateName === 'PLAYING' || stateName === 'PAUSED' || stateName === 'LEVEL_COMPLETE' || stateName === 'GAME_COMPLETE';
      if (showHud) this.hudLayer.classList.remove('hidden');
      else this.hudLayer.classList.add('hidden');

      if (stateName === 'LEVEL_SELECT') {
        this.refreshLevelSelect();
      }
    }

    refreshLevelSelect() {
      const lvl2Unlocked = this.saveData.unlockedLevel >= 2;
      const card2 = document.getElementById('card-level-2');
      const badge2 = document.getElementById('level-2-status-badge');
      const btn2 = document.getElementById('select-level-2-btn');
      const best1El = document.getElementById('level-1-best');
      const best2El = document.getElementById('level-2-best');

      const best1 = this.saveData.bestStats[1];
      best1El.textContent = best1
        ? `Best: ${formatTime(best1.time)} · Efficiency ${best1.efficiency}%`
        : 'Best: Not completed';

      if (lvl2Unlocked) {
        card2.classList.remove('locked');
        card2.classList.add('unlocked');
        badge2.classList.remove('locked');
        badge2.classList.add('unlocked');
        badge2.textContent = 'UNLOCKED';
        btn2.disabled = false;
        btn2.classList.add('menu-btn-primary');
        btn2.textContent = 'ENTER CHAMBER 2';

        const best2 = this.saveData.bestStats[2];
        best2El.textContent = best2
          ? `Best: ${formatTime(best2.time)} · Efficiency ${best2.efficiency}%`
          : 'Chamber unlocked — ready for trial';
      } else {
        card2.classList.add('locked');
        card2.classList.remove('unlocked');
        badge2.classList.add('locked');
        badge2.classList.remove('unlocked');
        badge2.textContent = 'LOCKED';
        btn2.disabled = true;
        btn2.classList.remove('menu-btn-primary');
        btn2.textContent = 'LOCKED';
        best2El.textContent = 'Complete Level 1 to unlock';
      }
    }

    recordLevelCompletion(levelId, stats) {
      if (levelId === 1 && this.saveData.unlockedLevel < 2) {
        this.saveData.unlockedLevel = 2;
      }
      const prev = this.saveData.bestStats[levelId];
      if (!prev || stats.efficiency > prev.efficiency || (stats.efficiency === prev.efficiency && stats.time < prev.time)) {
        this.saveData.bestStats[levelId] = {
          time: stats.time,
          tests: stats.tests,
          adjustments: stats.adjustments,
          efficiency: stats.efficiency
        };
      }
      this._persist();
      this.refreshLevelSelect();

      if (levelId === 1) {
        document.getElementById('lc-time').textContent = formatTime(stats.time);
        document.getElementById('lc-tests').textContent = String(stats.tests);
        document.getElementById('lc-adjustments').textContent = String(stats.adjustments);
        document.getElementById('lc-efficiency').textContent = `${stats.efficiency}%`;
      } else {
        document.getElementById('gc-time').textContent = formatTime(stats.time);
        document.getElementById('gc-tests').textContent = String(stats.tests);
        document.getElementById('gc-adjustments').textContent = String(stats.adjustments);
        document.getElementById('gc-efficiency').textContent = `${stats.efficiency}%`;
      }
    }

    updateAudioIcon() {
      const on = this.saveData.settings.sfx || this.saveData.settings.music;
      this.hudEls.audioIcon.innerHTML = on ? '&#128266;' : '&#128263;';
    }

    setFeedback(message, tone = 'neutral') {
      const banner = this.hudEls.feedbackBanner;
      this.hudEls.puzzleStatus.textContent = message;
      banner.classList.remove('feedback-success', 'feedback-error', 'feedback-draft');
      if (tone === 'success') banner.classList.add('feedback-success');
      else if (tone === 'error') banner.classList.add('feedback-error');
      else if (tone === 'draft') banner.classList.add('feedback-draft');
    }

    updateHUD(level, gameStats, selectedRingId) {
      if (!level) return;
      this.hudEls.levelName.textContent = `${level.code}: ${level.name}`;
      this.hudEls.objective.textContent = level.objective;

      const ring = level.rings.find((r) => r.id === selectedRingId) || level.rings[0];
      if (ring) {
        const deg = (((ring.angle * 180) / Math.PI) % 360 + 360) % 360;
        const coupledNote = ring.coupledTo && ring.coupledTo.length
          ? `Coupled (${ring.teeth}T) · ${deg.toFixed(1)}°`
          : `Independent · ${deg.toFixed(1)}°`;
        this.hudEls.selectedRing.textContent = ring.label;
        this.hudEls.ringAngle.textContent = coupledNote;
      }

      // Beam width gauge & aperture threshold marker
      const w = Math.round(level.beamWidth);
      const ap = level.target.apertureWidth;
      this.hudEls.beamWidth.textContent = `${w} / ${ap} px`;

      const pct = ((level.beamWidth - level.minBeamWidth) / (level.maxBeamWidth - level.minBeamWidth)) * 100;
      const apPct = ((ap - level.minBeamWidth) / (level.maxBeamWidth - level.minBeamWidth)) * 100;
      this.hudEls.widthFill.style.width = `${Math.max(4, Math.min(100, pct))}%`;
      this.hudEls.apertureMarker.style.left = `${Math.max(0, Math.min(98, apPct))}%`;

      this.hudEls.widthFill.classList.remove('width-fit', 'width-over');
      this.hudEls.widthFill.classList.add(w <= ap ? 'width-fit' : 'width-over');

      // Draft status
      if (level.draftCycle) {
        const dc = level.draftCycle;
        const secLeft = Math.max(0, dc.timer).toFixed(1);
        this.hudEls.draftStatus.classList.remove('status-safe', 'status-warning', 'status-active');
        if (dc.state === 'SAFE') {
          this.hudEls.draftStatus.textContent = 'CLEAR AIR';
          this.hudEls.draftStatus.classList.add('status-safe');
          this.hudEls.draftTimer.textContent = `Draft in ${secLeft}s`;
          this.hudEls.draftWarningBanner.classList.add('hidden');
        } else if (dc.state === 'WARNING') {
          this.hudEls.draftStatus.textContent = 'DRAFT WARNING';
          this.hudEls.draftStatus.classList.add('status-warning');
          this.hudEls.draftTimer.textContent = `Impact in ${secLeft}s`;
          this.hudEls.draftWarningBanner.classList.remove('hidden');
          this.hudEls.draftWarningText.textContent = `WARNING: CHARCOAL DRAFT APPROACHING (${secLeft}s)`;
        } else {
          this.hudEls.draftStatus.textContent = 'DRAFT ACTIVE';
          this.hudEls.draftStatus.classList.add('status-active');
          this.hudEls.draftTimer.textContent = `Clearing in ${secLeft}s`;
          this.hudEls.draftWarningBanner.classList.remove('hidden');
          this.hudEls.draftWarningText.textContent = `CHARCOAL DRAFT ACTIVE — BEAM UNSTABLE (${secLeft}s)`;
        }
      } else {
        this.hudEls.draftStatus.className = 'hud-value status-safe';
        this.hudEls.draftStatus.textContent = 'CALM AIR';
        this.hudEls.draftTimer.textContent = 'No active drafts';
        this.hudEls.draftWarningBanner.classList.add('hidden');
      }

      // Timer & counters
      this.hudEls.timer.textContent = formatTime(gameStats.elapsed);
      this.hudEls.attempts.textContent = `Tests: ${gameStats.tests} · Adj: ${gameStats.adjustments}`;
    }
  }

  global.EmberCollimator = global.EmberCollimator || {};
  global.EmberCollimator.ForgeUI = ForgeUI;
})(window);

