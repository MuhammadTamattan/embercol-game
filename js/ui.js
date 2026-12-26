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
        widthStatus: document.getElementById('hud-width-status'),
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
          2: null,
          3: null,
          4: null,
          5: null
        },
        settings: {
          sfx: true,
          music: true,
          quality: 'high'
        }
      };
    }

    _sanitizeSaveData(parsed) {
      const fallback = this._defaultSave();
      if (!parsed || typeof parsed !== 'object') return fallback;

      const bestStats = {};
      let highestCompleted = 0;
      const rawStats = parsed.bestStats && typeof parsed.bestStats === 'object' ? parsed.bestStats : {};
      for (let id = 1; id <= 5; id++) {
        const entry = rawStats[id];
        if (entry && typeof entry === 'object' && isFinite(Number(entry.time)) && isFinite(Number(entry.efficiency))) {
          bestStats[id] = {
            time: Math.max(0, Number(entry.time)),
            tests: Math.max(1, Math.round(Number(entry.tests) || 1)),
            adjustments: Math.max(0, Math.round(Number(entry.adjustments) || 0)),
            efficiency: Math.max(40, Math.min(100, Math.round(Number(entry.efficiency))))
          };
          highestCompleted = id;
        } else {
          bestStats[id] = null;
        }
      }

      const rawUnlocked = Math.max(1, Math.min(5, Math.round(Number(parsed.unlockedLevel) || 1)));
      const migratedUnlocked = highestCompleted > 0 ? Math.min(5, Math.max(rawUnlocked, highestCompleted + 1)) : rawUnlocked;

      const rawSettings = parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {};
      const quality = ['high', 'medium', 'low'].includes(rawSettings.quality) ? rawSettings.quality : 'high';

      return {
        unlockedLevel: migratedUnlocked,
        bestStats,
        settings: {
          sfx: rawSettings.sfx !== false,
          music: rawSettings.music !== false,
          quality
        }
      };
    }

    _loadSaveData() {
      const fallback = this._defaultSave();
      try {
        const raw = global.localStorage.getItem(STORAGE_KEY);
        if (!raw) return fallback;
        return this._sanitizeSaveData(JSON.parse(raw));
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

      // Level Select (dynamic 5-level builder + click delegation)
      this._renderLevelCards(game);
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

      // Level Complete (Levels 1-4)
      document.getElementById('lc-continue-btn').addEventListener('click', () => {
        const nextId = Math.min(5, (game.lastCompletedLevelId || 1) + 1);
        game.startLevel(nextId);
      });
      document.getElementById('lc-restart-btn').addEventListener('click', () => {
        game.startLevel(game.lastCompletedLevelId || 1);
      });
      document.getElementById('lc-menu-btn').addEventListener('click', () => {
        game.setState('MAIN_MENU');
      });

      // Game Complete (Level 5)
      document.getElementById('gc-replay-btn').addEventListener('click', () => {
        game.startLevel(5);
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

    _renderLevelCards(game) {
      const grid = document.getElementById('level-cards-grid');
      if (!grid) return;
      const metaList = (global.EmberCollimator.Levels && global.EmberCollimator.Levels.LEVEL_META) || [];
      grid.innerHTML = '';

      metaList.forEach((meta) => {
        const card = document.createElement('article');
        card.id = `card-level-${meta.id}`;
        card.className = 'level-card locked';
        card.innerHTML = `
          <div class="level-card-top">
            <span class="level-badge">LEVEL ${meta.id}</span>
            <span id="level-${meta.id}-status-badge" class="unlock-badge locked">LOCKED</span>
          </div>
          <h3>${meta.title}</h3>
          <p>${meta.desc}</p>
          <ul class="level-meta-list">
            <li><strong>Nodes:</strong> ${meta.nodes}</li>
            <li><strong>Target Aperture:</strong> ${meta.aperture}</li>
            <li><strong>Hazards:</strong> ${meta.hazards}</li>
          </ul>
          <div id="level-${meta.id}-best" class="level-best-stats">Complete Level ${meta.id - 1} to unlock</div>
          <button id="select-level-${meta.id}-btn" class="forge-btn menu-btn" type="button" disabled>LOCKED</button>
        `;
        grid.appendChild(card);

        const btn = card.querySelector(`#select-level-${meta.id}-btn`);
        btn.addEventListener('click', () => {
          if (this.saveData.unlockedLevel >= meta.id) {
            game.startLevel(meta.id);
          }
        });
      });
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
      const metaList = (global.EmberCollimator.Levels && global.EmberCollimator.Levels.LEVEL_META) || [];
      metaList.forEach((meta) => {
        const id = meta.id;
        const unlocked = this.saveData.unlockedLevel >= id;
        const card = document.getElementById(`card-level-${id}`);
        const badge = document.getElementById(`level-${id}-status-badge`);
        const btn = document.getElementById(`select-level-${id}-btn`);
        const bestEl = document.getElementById(`level-${id}-best`);
        if (!card || !badge || !btn || !bestEl) return;

        const best = this.saveData.bestStats[id];
        if (unlocked) {
          card.classList.remove('locked');
          card.classList.add('unlocked');
          badge.classList.remove('locked');
          badge.classList.add('unlocked');
          badge.textContent = 'UNLOCKED';
          btn.disabled = false;
          btn.classList.add('menu-btn-primary');
          btn.textContent = `ENTER CHAMBER ${id}`;
          bestEl.textContent = best
            ? `Best: ${formatTime(best.time)} · Efficiency ${best.efficiency}%`
            : (id === 1 ? 'Best: Not completed' : 'Chamber unlocked — ready for trial');
        } else {
          card.classList.add('locked');
          card.classList.remove('unlocked');
          badge.classList.add('locked');
          badge.classList.remove('unlocked');
          badge.textContent = 'LOCKED';
          btn.disabled = true;
          btn.classList.remove('menu-btn-primary');
          btn.textContent = 'LOCKED';
          bestEl.textContent = `Complete Level ${id - 1} to unlock`;
        }
      });
    }

    recordLevelCompletion(levelId, stats) {
      if (levelId < 5 && this.saveData.unlockedLevel < levelId + 1) {
        this.saveData.unlockedLevel = levelId + 1;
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

      const subtitles = {
        1: 'THE FIRST ALIGNMENT ACHIEVED.',
        2: 'THE BELLOWS HAVE BEEN MASTERED.',
        3: 'THE TWIN CRUCIBLES HARMONIZED.',
        4: "THE MASTER'S HEARTH CONQUERED."
      };

      if (levelId < 5) {
        document.getElementById('lc-title').textContent = `LEVEL ${levelId} COMPLETE`;
        document.getElementById('lc-subtitle').textContent = subtitles[levelId] || 'CHAMBER ALIGNED.';
        document.getElementById('lc-continue-btn').textContent = `CONTINUE TO LEVEL ${levelId + 1}`;
        document.getElementById('lc-restart-btn').textContent = `REPLAY LEVEL ${levelId}`;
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

    updateHUD(level, gameStats, selectedRingId, evalResult = null) {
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

      if (this.hudEls.widthStatus) {
        this.hudEls.widthStatus.classList.remove('fit-ok', 'fit-over');
        if (w <= ap) {
          const angleNote = evalResult && evalResult.maxAngleErrDeg != null
            ? ` · Δθ ${evalResult.maxAngleErrDeg.toFixed(1)}°`
            : '';
          this.hudEls.widthStatus.textContent = `FITS APERTURE${angleNote}`;
          this.hudEls.widthStatus.classList.add('fit-ok');
        } else {
          this.hudEls.widthStatus.textContent = `TOO WIDE (+${w - ap} px)`;
          this.hudEls.widthStatus.classList.add('fit-over');
        }
      }

      // Draft status (supports shared draftCycle or independent staggered draft timers)
      const Physics = global.EmberCollimator.Physics;
      const ds = Physics && Physics.getDraftSummary ? Physics.getDraftSummary(level) : { hasDrafts: false };
      if (ds.hasDrafts) {
        const secLeft = Math.max(0, ds.timer).toFixed(1);
        this.hudEls.draftStatus.classList.remove('status-safe', 'status-warning', 'status-active');
        if (ds.state === 'SAFE') {
          this.hudEls.draftStatus.textContent = 'CLEAR AIR';
          this.hudEls.draftStatus.classList.add('status-safe');
          this.hudEls.draftTimer.textContent = `Draft in ${secLeft}s`;
          this.hudEls.draftWarningBanner.classList.add('hidden');
        } else if (ds.state === 'WARNING') {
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

