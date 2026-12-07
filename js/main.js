/* ==========================================================================
   EMBER COLLIMATOR (G1582) — Application Entry Point
   Initializes subsystems and launches the game loop.
   ========================================================================== */
(function (global) {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    const NS = global.EmberCollimator;
    const canvas = document.getElementById('game-canvas');

    const audio = new NS.ForgeAudio();
    const particles = new NS.ParticleSystem();
    const physics = NS.Physics;
    const levels = NS.Levels;
    const renderer = new NS.ForgeRenderer(canvas, physics, particles);
    const ui = new NS.ForgeUI();

    const game = new NS.EmberGame(canvas, {
      audio,
      particles,
      physics,
      levels,
      renderer,
      ui
    });

    const controls = new NS.ForgeControls(canvas, game);
    game.attachControls(controls);
    ui.bindCallbacks(game);

    // Expose read-only reference for debugging/automated test inspection
    global.__emberCollimatorGame = game;

    game.start();
  });
})(window);

