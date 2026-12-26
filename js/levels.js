/* ==========================================================================
   EMBER COLLIMATOR (G1582) — Level Configurations & Blacksmith Room Layouts
   Defines Level 1 (The First Alignment) and Level 2 (The Bellows of Cinders).
   ========================================================================== */
(function (global) {
  'use strict';

  const DEG_TO_RAD = Math.PI / 180;
  const LEVEL_COUNT = 5;

  function computeSolvedNormal(inDx, inDy, outDx, outDy) {
    const inLen = Math.hypot(inDx, inDy) || 1;
    const outLen = Math.hypot(outDx, outDy) || 1;
    const ix = inDx / inLen;
    const iy = inDy / inLen;
    const ox = outDx / outLen;
    const oy = outDy / outLen;
    return Math.atan2(oy - iy, ox - ix);
  }

  /**
   * Compute initial angles for a linear meshed gear chain [r0, r1, ...]
   * shifted from solvedAngles along the exact w1*R1 = -w2*R2 manifold.
   */
  function computeCoupledInitialAngles(solvedAngles, radii, firstOffsetDeg) {
    const result = [solvedAngles[0] + firstOffsetDeg * DEG_TO_RAD];
    let deltaRad = firstOffsetDeg * DEG_TO_RAD;
    for (let i = 1; i < solvedAngles.length; i++) {
      deltaRad = -deltaRad * (radii[i - 1] / radii[i]);
      result.push(solvedAngles[i] + deltaRad);
    }
    return result;
  }

  function createLevel1() {
    const emitter = { x: 110, y: 200, angle: 0 };
    const r1 = { x: 380, y: 200 };
    const r2 = { x: 470, y: 480 };
    const targetPos = { x: 1020, y: 250 };

    const n1Star = computeSolvedNormal(1, 0, r2.x - r1.x, r2.y - r1.y);
    const n2Star = computeSolvedNormal(r2.x - r1.x, r2.y - r1.y, targetPos.x - r2.x, targetPos.y - r2.y);
    const targetFacing = Math.atan2(r2.y - targetPos.y, r2.x - targetPos.x);

    return {
      id: 1,
      code: 'LEVEL 1',
      name: 'THE FIRST ALIGNMENT',
      objective: 'Rotate both rings & narrow beam into aperture (≤ 36 px)',
      bounds: { minX: 36, minY: 74, maxX: 1244, maxY: 626 },
      emitter,
      beamWidth: 64,
      minBeamWidth: 16,
      maxBeamWidth: 80,
      rings: [
        {
          id: 'R1',
          label: 'RING 1',
          x: r1.x,
          y: r1.y,
          radius: 62,
          teeth: 24,
          bladeHalfLen: 48,
          angle: n1Star - 22 * DEG_TO_RAD,
          solvedAngle: n1Star,
          coupledTo: [],
          gearGroup: null
        },
        {
          id: 'R2',
          label: 'RING 2',
          x: r2.x,
          y: r2.y,
          radius: 62,
          teeth: 24,
          bladeHalfLen: 48,
          angle: n2Star + 24 * DEG_TO_RAD,
          solvedAngle: n2Star,
          coupledTo: [],
          gearGroup: null
        }
      ],
      target: {
        x: targetPos.x,
        y: targetPos.y,
        facingAngle: targetFacing,
        apertureWidth: 36,
        angleToleranceDeg: 6.5
      },
      obstacles: [
        { x: 640, y: 558, w: 230, h: 68, kind: 'platform' },
        { x: 620, y: 92, w: 150, h: 34, kind: 'pipe_bracket' }
      ],
      drafts: [],
      draftCycle: null,
      decor: {
        furnaces: [
          { x: 205, y: 545, w: 150, h: 130, intensity: 0.9 },
          { x: 1030, y: 545, w: 145, h: 128, intensity: 0.8 }
        ],
        bellows: [
          { x: 100, y: 545, scale: 0.95, dir: 1 }
        ],
        bgGears: [
          { x: 185, y: 125, r: 42, teeth: 16, speed: 0.25 },
          { x: 760, y: 185, r: 50, teeth: 18, speed: -0.22 },
          { x: 1120, y: 150, r: 46, teeth: 16, speed: 0.2 }
        ],
        chains: [
          { x: 280, len: 105 },
          { x: 560, len: 92 },
          { x: 925, len: 108 }
        ],
        charcoalPiles: [
          { x: 325, y: 624, w: 115 },
          { x: 910, y: 624, w: 120 }
        ],
        pipes: [
          { x1: 36, y1: 115, x2: 520, y2: 115 },
          { x1: 820, y1: 115, x2: 1244, y2: 115 },
          { x1: 870, y1: 590, x2: 1244, y2: 590 }
        ]
      }
    };
  }

  function createLevel2() {
    const emitter = { x: 105, y: 200, angle: 0 };
    const r1 = { x: 290, y: 200, r: 60 };  // 24 teeth (module 2.5)
    const r2 = { x: 380, y: 320, r: 90 };  // 36 teeth -> dist(R1,R2)=hypot(90,120)=150=60+90
    const r3 = { x: 508, y: 224, r: 70 };  // 28 teeth -> dist(R2,R3)=hypot(128,-96)=160=90+70
    const r4 = { x: 850, y: 460, r: 58 };  // Independent precision trim ring
    const targetPos = { x: 1135, y: 225 };

    const n1Star = computeSolvedNormal(1, 0, r2.x - r1.x, r2.y - r1.y);
    const n2Star = computeSolvedNormal(r2.x - r1.x, r2.y - r1.y, r3.x - r2.x, r3.y - r2.y);
    const n3Star = computeSolvedNormal(r3.x - r2.x, r3.y - r2.y, r4.x - r3.x, r4.y - r3.y);
    const n4Star = computeSolvedNormal(r4.x - r3.x, r4.y - r3.y, targetPos.x - r4.x, targetPos.y - r4.y);
    const targetFacing = Math.atan2(r4.y - targetPos.y, r4.x - targetPos.x);

    // Perturb coupled gear train by exact gear-ratio manifold offset (-27 deg on R1)
    const offsetDeg = -27;
    const offsetRad = offsetDeg * DEG_TO_RAD;
    const r1Init = n1Star + offsetRad;
    const r2Init = n2Star - offsetRad * (r1.r / r2.r);
    const r3Init = n3Star + offsetRad * (r1.r / r3.r);
    const r4Init = n4Star + 24 * DEG_TO_RAD;

    return {
      id: 2,
      code: 'LEVEL 2',
      name: 'THE BELLOWS OF CINDERS',
      objective: 'Align coupled gear train + trim ring, narrow ≤ 28 px, avoid drafts',
      bounds: { minX: 36, minY: 74, maxX: 1244, maxY: 626 },
      emitter,
      beamWidth: 68,
      minBeamWidth: 16,
      maxBeamWidth: 80,
      rings: [
        {
          id: 'R1',
          label: 'GEAR 1',
          x: r1.x,
          y: r1.y,
          radius: r1.r,
          teeth: 24,
          bladeHalfLen: 46,
          angle: r1Init,
          solvedAngle: n1Star,
          coupledTo: ['R2'],
          gearGroup: 'TRAIN_A',
          labelPos: 'top'
        },
        {
          id: 'R2',
          label: 'GEAR 2',
          x: r2.x,
          y: r2.y,
          radius: r2.r,
          teeth: 36,
          bladeHalfLen: 50,
          angle: r2Init,
          solvedAngle: n2Star,
          coupledTo: ['R1', 'R3'],
          gearGroup: 'TRAIN_A'
        },
        {
          id: 'R3',
          label: 'GEAR 3',
          x: r3.x,
          y: r3.y,
          radius: r3.r,
          teeth: 28,
          bladeHalfLen: 48,
          angle: r3Init,
          solvedAngle: n3Star,
          coupledTo: ['R2'],
          gearGroup: 'TRAIN_A'
        },
        {
          id: 'R4',
          label: 'RING 4',
          x: r4.x,
          y: r4.y,
          radius: r4.r,
          teeth: 24,
          bladeHalfLen: 46,
          angle: r4Init,
          solvedAngle: n4Star,
          coupledTo: [],
          gearGroup: null
        }
      ],
      target: {
        x: targetPos.x,
        y: targetPos.y,
        facingAngle: targetFacing,
        apertureWidth: 28,
        angleToleranceDeg: 5.5
      },
      obstacles: [
        { x: 160, y: 470, w: 150, h: 156, kind: 'platform' },
        { x: 560, y: 535, w: 190, h: 91, kind: 'platform' }
      ],
      drafts: [
        {
          id: 'D1',
          x: 645,
          y: 82,
          w: 94,
          h: 452,
          ventX: 692,
          ventY: 78,
          state: 'SAFE',
          phaseTime: 0
        },
        {
          id: 'D2',
          x: 965,
          y: 82,
          w: 94,
          h: 538,
          ventX: 1012,
          ventY: 78,
          state: 'SAFE',
          phaseTime: 0
        }
      ],
      draftCycle: {
        safeDuration: 7.5,
        warningDuration: 3.5,
        activeDuration: 4.0,
        state: 'SAFE',
        timer: 7.5
      },
      decor: {
        furnaces: [
          { x: 115, y: 548, w: 145, h: 120, intensity: 1.0 },
          { x: 475, y: 548, w: 165, h: 128, intensity: 1.0 },
          { x: 1110, y: 545, w: 155, h: 128, intensity: 0.95 }
        ],
        bellows: [
          { x: 220, y: 446, scale: 0.9, dir: -1 },
          { x: 1005, y: 558, scale: 0.9, dir: 1 }
        ],
        bgGears: [
          { x: 170, y: 125, r: 44, teeth: 16, speed: 0.3 },
          { x: 425, y: 122, r: 36, teeth: 14, speed: -0.38 },
          { x: 850, y: 145, r: 54, teeth: 20, speed: 0.22 },
          { x: 928, y: 535, r: 42, teeth: 16, speed: -0.32 }
        ],
        chains: [
          { x: 235, len: 105 },
          { x: 595, len: 90 },
          { x: 785, len: 125 },
          { x: 1085, len: 95 }
        ],
        charcoalPiles: [
          { x: 350, y: 624, w: 135 },
          { x: 765, y: 624, w: 145 },
          { x: 1020, y: 624, w: 115 }
        ],
        pipes: [
          { x1: 36, y1: 110, x2: 590, y2: 110 },
          { x1: 745, y1: 110, x2: 955, y2: 110 },
          { x1: 310, y1: 585, x2: 560, y2: 585 }
        ]
      }
    };
  }

  function createLevel3() {
    const emitter = { x: 100, y: 180, angle: 0 };
    const r1 = { x: 270, y: 180, r: 55 };  // 22T
    const r2 = { x: 354, y: 292, r: 85 };  // 34T -> dist=hypot(84,112)=140=55+85
    const r3 = { x: 720, y: 210, r: 70 };  // 28T
    const r4 = { x: 795, y: 310, r: 55 };  // 22T -> dist=hypot(75,100)=125=70+55
    const targetPos = { x: 1135, y: 195 };

    const n1Star = computeSolvedNormal(1, 0, r2.x - r1.x, r2.y - r1.y);
    const n2Star = computeSolvedNormal(r2.x - r1.x, r2.y - r1.y, r3.x - r2.x, r3.y - r2.y);
    const n3Star = computeSolvedNormal(r3.x - r2.x, r3.y - r2.y, r4.x - r3.x, r4.y - r3.y);
    const n4Star = computeSolvedNormal(r4.x - r3.x, r4.y - r3.y, targetPos.x - r4.x, targetPos.y - r4.y);
    const targetFacing = Math.atan2(r4.y - targetPos.y, r4.x - targetPos.x);

    const [r1Init, r2Init] = computeCoupledInitialAngles([n1Star, n2Star], [r1.r, r2.r], -24);
    const [r3Init, r4Init] = computeCoupledInitialAngles([n3Star, n4Star], [r3.r, r4.r], 21);

    return {
      id: 3,
      code: 'LEVEL 3',
      name: 'THE TWIN CRUCIBLES',
      objective: 'Balance two coupled gear pairs (≤ 26 px) across staggered drafts',
      bounds: { minX: 36, minY: 74, maxX: 1244, maxY: 626 },
      emitter,
      beamWidth: 72,
      minBeamWidth: 16,
      maxBeamWidth: 80,
      rings: [
        {
          id: 'R1',
          label: 'PAIR A1',
          x: r1.x,
          y: r1.y,
          radius: r1.r,
          teeth: 22,
          bladeHalfLen: 46,
          angle: r1Init,
          solvedAngle: n1Star,
          coupledTo: ['R2'],
          gearGroup: 'TRAIN_A',
          labelPos: 'top'
        },
        {
          id: 'R2',
          label: 'PAIR A2',
          x: r2.x,
          y: r2.y,
          radius: r2.r,
          teeth: 34,
          bladeHalfLen: 48,
          angle: r2Init,
          solvedAngle: n2Star,
          coupledTo: ['R1'],
          gearGroup: 'TRAIN_A'
        },
        {
          id: 'R3',
          label: 'PAIR B1',
          x: r3.x,
          y: r3.y,
          radius: r3.r,
          teeth: 28,
          bladeHalfLen: 48,
          angle: r3Init,
          solvedAngle: n3Star,
          coupledTo: ['R4'],
          gearGroup: 'TRAIN_B',
          labelPos: 'top'
        },
        {
          id: 'R4',
          label: 'PAIR B2',
          x: r4.x,
          y: r4.y,
          radius: r4.r,
          teeth: 22,
          bladeHalfLen: 46,
          angle: r4Init,
          solvedAngle: n4Star,
          coupledTo: ['R3'],
          gearGroup: 'TRAIN_B'
        }
      ],
      target: {
        x: targetPos.x,
        y: targetPos.y,
        facingAngle: targetFacing,
        apertureWidth: 26,
        angleToleranceDeg: 5.2
      },
      obstacles: [
        { x: 488, y: 365, w: 145, h: 261, kind: 'platform' },
        { x: 470, y: 74, w: 160, h: 52, kind: 'pipe_bracket' }
      ],
      drafts: [
        {
          id: 'D1',
          x: 515,
          y: 128,
          w: 88,
          h: 235,
          ventX: 559,
          ventY: 78,
          state: 'SAFE',
          phaseTime: 0,
          timer: 7.0,
          cycle: { safeDuration: 7.0, warningDuration: 3.0, activeDuration: 3.5 }
        },
        {
          id: 'D2',
          x: 925,
          y: 80,
          w: 88,
          h: 350,
          ventX: 969,
          ventY: 78,
          state: 'SAFE',
          phaseTime: 0,
          timer: 11.5,
          cycle: { safeDuration: 7.0, warningDuration: 3.0, activeDuration: 3.5 }
        }
      ],
      draftCycle: null,
      decor: {
        furnaces: [
          { x: 145, y: 545, w: 145, h: 124, intensity: 0.95 },
          { x: 750, y: 545, w: 155, h: 128, intensity: 1.0 },
          { x: 1120, y: 545, w: 145, h: 124, intensity: 0.9 }
        ],
        bellows: [
          { x: 255, y: 558, scale: 0.9, dir: -1 },
          { x: 1005, y: 558, scale: 0.9, dir: 1 }
        ],
        bgGears: [
          { x: 175, y: 118, r: 42, teeth: 16, speed: 0.28 },
          { x: 560, y: 455, r: 50, teeth: 18, speed: -0.22 },
          { x: 1045, y: 375, r: 48, teeth: 18, speed: 0.25 }
        ],
        chains: [
          { x: 425, len: 95 },
          { x: 665, len: 105 },
          { x: 875, len: 98 }
        ],
        charcoalPiles: [
          { x: 355, y: 624, w: 135 },
          { x: 915, y: 624, w: 130 }
        ],
        pipes: [
          { x1: 36, y1: 105, x2: 470, y2: 105 },
          { x1: 630, y1: 105, x2: 910, y2: 105 },
          { x1: 633, y1: 588, x2: 1244, y2: 588 }
        ]
      }
    };
  }

  function createLevel4() {
    const emitter = { x: 95, y: 175, angle: 0 };
    const r1 = { x: 255, y: 175, r: 55 };  // 22T
    const r2 = { x: 339, y: 287, r: 85 };  // 34T -> dist=140=55+85
    const r3 = { x: 459, y: 197, r: 65 };  // 26T -> dist=150=85+65
    const r4 = { x: 543, y: 309, r: 75 };  // 30T -> dist=140=65+75
    const r5 = { x: 865, y: 185, r: 52 };  // Independent precision trim ring
    const targetPos = { x: 1135, y: 470 };

    const n1Star = computeSolvedNormal(1, 0, r2.x - r1.x, r2.y - r1.y);
    const n2Star = computeSolvedNormal(r2.x - r1.x, r2.y - r1.y, r3.x - r2.x, r3.y - r2.y);
    const n3Star = computeSolvedNormal(r3.x - r2.x, r3.y - r2.y, r4.x - r3.x, r4.y - r3.y);
    const n4Star = computeSolvedNormal(r4.x - r3.x, r4.y - r3.y, r5.x - r4.x, r5.y - r4.y);
    const n5Star = computeSolvedNormal(r5.x - r4.x, r5.y - r4.y, targetPos.x - r5.x, targetPos.y - r5.y);
    const targetFacing = Math.atan2(r5.y - targetPos.y, r5.x - targetPos.x);

    const [r1Init, r2Init, r3Init, r4Init] = computeCoupledInitialAngles(
      [n1Star, n2Star, n3Star, n4Star],
      [r1.r, r2.r, r3.r, r4.r],
      -30
    );
    const r5Init = n5Star + 26 * DEG_TO_RAD;

    return {
      id: 4,
      code: 'LEVEL 4',
      name: "THE MASTER'S HEARTH",
      objective: 'Sync 4-gear train + trim ring, narrow ≤ 24 px, dodge dual drafts',
      bounds: { minX: 36, minY: 74, maxX: 1244, maxY: 626 },
      emitter,
      beamWidth: 72,
      minBeamWidth: 16,
      maxBeamWidth: 80,
      rings: [
        {
          id: 'R1',
          label: 'GEAR 1',
          x: r1.x,
          y: r1.y,
          radius: r1.r,
          teeth: 22,
          bladeHalfLen: 46,
          angle: r1Init,
          solvedAngle: n1Star,
          coupledTo: ['R2'],
          gearGroup: 'TRAIN_A',
          labelPos: 'top'
        },
        {
          id: 'R2',
          label: 'GEAR 2',
          x: r2.x,
          y: r2.y,
          radius: r2.r,
          teeth: 34,
          bladeHalfLen: 48,
          angle: r2Init,
          solvedAngle: n2Star,
          coupledTo: ['R1', 'R3'],
          gearGroup: 'TRAIN_A'
        },
        {
          id: 'R3',
          label: 'GEAR 3',
          x: r3.x,
          y: r3.y,
          radius: r3.r,
          teeth: 26,
          bladeHalfLen: 46,
          angle: r3Init,
          solvedAngle: n3Star,
          coupledTo: ['R2', 'R4'],
          gearGroup: 'TRAIN_A',
          labelPos: 'top'
        },
        {
          id: 'R4',
          label: 'GEAR 4',
          x: r4.x,
          y: r4.y,
          radius: r4.r,
          teeth: 30,
          bladeHalfLen: 48,
          angle: r4Init,
          solvedAngle: n4Star,
          coupledTo: ['R3'],
          gearGroup: 'TRAIN_A'
        },
        {
          id: 'R5',
          label: 'RING 5',
          x: r5.x,
          y: r5.y,
          radius: r5.r,
          teeth: 20,
          bladeHalfLen: 44,
          angle: r5Init,
          solvedAngle: n5Star,
          coupledTo: [],
          gearGroup: null,
          labelPos: 'top'
        }
      ],
      target: {
        x: targetPos.x,
        y: targetPos.y,
        facingAngle: targetFacing,
        apertureWidth: 24,
        angleToleranceDeg: 5.0
      },
      obstacles: [
        { x: 645, y: 485, w: 170, h: 141, kind: 'platform' },
        { x: 165, y: 475, w: 140, h: 151, kind: 'platform' }
      ],
      drafts: [
        {
          id: 'D1',
          x: 665,
          y: 80,
          w: 90,
          h: 400,
          ventX: 710,
          ventY: 78,
          state: 'SAFE',
          phaseTime: 0,
          timer: 6.5,
          cycle: { safeDuration: 6.5, warningDuration: 3.2, activeDuration: 3.8 }
        },
        {
          id: 'D2',
          x: 960,
          y: 80,
          w: 90,
          h: 485,
          ventX: 1005,
          ventY: 78,
          state: 'SAFE',
          phaseTime: 0,
          timer: 10.5,
          cycle: { safeDuration: 6.5, warningDuration: 3.2, activeDuration: 3.8 }
        }
      ],
      draftCycle: null,
      decor: {
        furnaces: [
          { x: 105, y: 545, w: 135, h: 120, intensity: 1.0 },
          { x: 470, y: 545, w: 165, h: 128, intensity: 1.0 },
          { x: 925, y: 545, w: 150, h: 124, intensity: 0.95 }
        ],
        bellows: [
          { x: 235, y: 451, scale: 0.9, dir: -1 },
          { x: 730, y: 461, scale: 0.9, dir: 1 }
        ],
        bgGears: [
          { x: 165, y: 120, r: 42, teeth: 16, speed: 0.28 },
          { x: 620, y: 140, r: 44, teeth: 16, speed: -0.32 },
          { x: 1125, y: 155, r: 52, teeth: 20, speed: 0.24 }
        ],
        chains: [
          { x: 375, len: 92 },
          { x: 585, len: 98 },
          { x: 785, len: 105 },
          { x: 1085, len: 90 }
        ],
        charcoalPiles: [
          { x: 365, y: 624, w: 125 },
          { x: 840, y: 624, w: 120 },
          { x: 1150, y: 624, w: 125 }
        ],
        pipes: [
          { x1: 36, y1: 105, x2: 650, y2: 105 },
          { x1: 775, y1: 105, x2: 945, y2: 105 },
          { x1: 305, y1: 585, x2: 645, y2: 585 }
        ]
      }
    };
  }

  function createLevel5() {
    const emitter = { x: 95, y: 175, angle: 0 };
    const r1 = { x: 250, y: 175, r: 55 };  // 22T
    const r2 = { x: 334, y: 287, r: 85 };  // 34T -> dist=140=55+85
    const r3 = { x: 454, y: 197, r: 65 };  // 26T -> dist=150=85+65
    const r4 = { x: 790, y: 435, r: 75 };  // 30T
    const r5 = { x: 898, y: 354, r: 60 };  // 24T -> dist=hypot(108,-81)=135=75+60
    const targetPos = { x: 1140, y: 485 };

    const n1Star = computeSolvedNormal(1, 0, r2.x - r1.x, r2.y - r1.y);
    const n2Star = computeSolvedNormal(r2.x - r1.x, r2.y - r1.y, r3.x - r2.x, r3.y - r2.y);
    const n3Star = computeSolvedNormal(r3.x - r2.x, r3.y - r2.y, r4.x - r3.x, r4.y - r3.y);
    const n4Star = computeSolvedNormal(r4.x - r3.x, r4.y - r3.y, r5.x - r4.x, r5.y - r4.y);
    const n5Star = computeSolvedNormal(r5.x - r4.x, r5.y - r4.y, targetPos.x - r5.x, targetPos.y - r5.y);
    const targetFacing = Math.atan2(r5.y - targetPos.y, r5.x - targetPos.x);

    const [r1Init, r2Init, r3Init] = computeCoupledInitialAngles(
      [n1Star, n2Star, n3Star],
      [r1.r, r2.r, r3.r],
      28
    );
    const [r4Init, r5Init] = computeCoupledInitialAngles(
      [n4Star, n5Star],
      [r4.r, r5.r],
      -24
    );

    return {
      id: 5,
      code: 'LEVEL 5',
      name: 'THE GRAND COLLIMATOR',
      objective: 'Master dual gear trains (≤ 20 px) across sweeping draft wave',
      bounds: { minX: 36, minY: 74, maxX: 1244, maxY: 626 },
      emitter,
      beamWidth: 76,
      minBeamWidth: 16,
      maxBeamWidth: 80,
      rings: [
        {
          id: 'R1',
          label: 'ALPHA 1',
          x: r1.x,
          y: r1.y,
          radius: r1.r,
          teeth: 22,
          bladeHalfLen: 46,
          angle: r1Init,
          solvedAngle: n1Star,
          coupledTo: ['R2'],
          gearGroup: 'TRAIN_A',
          labelPos: 'top'
        },
        {
          id: 'R2',
          label: 'ALPHA 2',
          x: r2.x,
          y: r2.y,
          radius: r2.r,
          teeth: 34,
          bladeHalfLen: 48,
          angle: r2Init,
          solvedAngle: n2Star,
          coupledTo: ['R1', 'R3'],
          gearGroup: 'TRAIN_A'
        },
        {
          id: 'R3',
          label: 'ALPHA 3',
          x: r3.x,
          y: r3.y,
          radius: r3.r,
          teeth: 26,
          bladeHalfLen: 46,
          angle: r3Init,
          solvedAngle: n3Star,
          coupledTo: ['R2'],
          gearGroup: 'TRAIN_A',
          labelPos: 'top'
        },
        {
          id: 'R4',
          label: 'BETA 1',
          x: r4.x,
          y: r4.y,
          radius: r4.r,
          teeth: 30,
          bladeHalfLen: 48,
          angle: r4Init,
          solvedAngle: n4Star,
          coupledTo: ['R5'],
          gearGroup: 'TRAIN_B'
        },
        {
          id: 'R5',
          label: 'BETA 2',
          x: r5.x,
          y: r5.y,
          radius: r5.r,
          teeth: 24,
          bladeHalfLen: 44,
          angle: r5Init,
          solvedAngle: n5Star,
          coupledTo: ['R4'],
          gearGroup: 'TRAIN_B',
          labelPos: 'top'
        }
      ],
      target: {
        x: targetPos.x,
        y: targetPos.y,
        facingAngle: targetFacing,
        apertureWidth: 20,
        angleToleranceDeg: 4.5
      },
      obstacles: [
        { x: 525, y: 495, w: 155, h: 131, kind: 'platform' },
        { x: 530, y: 74, w: 145, h: 72, kind: 'pipe_bracket' }
      ],
      drafts: [
        {
          id: 'D1',
          x: 138,
          y: 80,
          w: 62,
          h: 230,
          ventX: 169,
          ventY: 78,
          state: 'SAFE',
          phaseTime: 0,
          timer: 6.0,
          cycle: { safeDuration: 6.0, warningDuration: 3.0, activeDuration: 3.4 }
        },
        {
          id: 'D2',
          x: 565,
          y: 148,
          w: 84,
          h: 345,
          ventX: 607,
          ventY: 78,
          state: 'SAFE',
          phaseTime: 0,
          timer: 6.8,
          cycle: { safeDuration: 6.0, warningDuration: 3.0, activeDuration: 3.4 }
        },
        {
          id: 'D3',
          x: 970,
          y: 80,
          w: 84,
          h: 490,
          ventX: 1012,
          ventY: 78,
          state: 'SAFE',
          phaseTime: 0,
          timer: 7.6,
          cycle: { safeDuration: 6.0, warningDuration: 3.0, activeDuration: 3.4 }
        }
      ],
      draftCycle: null,
      decor: {
        furnaces: [
          { x: 120, y: 545, w: 145, h: 124, intensity: 1.05 },
          { x: 425, y: 545, w: 160, h: 128, intensity: 1.0 },
          { x: 1030, y: 545, w: 155, h: 128, intensity: 1.05 }
        ],
        bellows: [
          { x: 235, y: 558, scale: 0.92, dir: -1 },
          { x: 915, y: 558, scale: 0.92, dir: 1 }
        ],
        bgGears: [
          { x: 745, y: 155, r: 52, teeth: 20, speed: -0.25 },
          { x: 1125, y: 165, r: 58, teeth: 22, speed: 0.2 },
          { x: 325, y: 470, r: 42, teeth: 16, speed: 0.3 }
        ],
        chains: [
          { x: 370, len: 88 },
          { x: 695, len: 112 },
          { x: 875, len: 94 },
          { x: 1085, len: 102 }
        ],
        charcoalPiles: [
          { x: 310, y: 624, w: 125 },
          { x: 750, y: 624, w: 145 }
        ],
        pipes: [
          { x1: 36, y1: 102, x2: 530, y2: 102 },
          { x1: 675, y1: 102, x2: 960, y2: 102 },
          { x1: 680, y1: 588, x2: 1244, y2: 588 }
        ]
      }
    };
  }

  const LEVEL_META = [
    {
      id: 1,
      title: 'THE FIRST ALIGNMENT',
      desc: 'A single-screen bellows hearth. Master rotating dual collimator rings, narrowing the beam, and locking cleanly into the aperture.',
      nodes: '2 Independent Collimators',
      aperture: '36 px',
      hazards: 'Calm Air (No Drafts)'
    },
    {
      id: 2,
      title: 'THE BELLOWS OF CINDERS',
      desc: 'A furnace vault with a 3-gear coupled collimator train (ω₁R₁ = -ω₂R₂), trim alignment, and periodic dying charcoal drafts.',
      nodes: '3 Coupled Gears + 1 Trim Ring',
      aperture: '28 px',
      hazards: 'Periodic Charcoal Drafts'
    },
    {
      id: 3,
      title: 'THE TWIN CRUCIBLES',
      desc: 'Two paired gear assemblies separated by an iron bulkhead, guarded by staggered alternating charcoal draft corridors.',
      nodes: '2 Coupled Gear Pairs (4 Rings)',
      aperture: '26 px',
      hazards: 'Staggered Dual Drafts'
    },
    {
      id: 4,
      title: "THE MASTER'S HEARTH",
      desc: 'A 4-gear coupled clockwork cascade paired with an independent precision trim ring across rapid dual-vent draft sweeps.',
      nodes: '4 Coupled Gears + 1 Trim Ring',
      aperture: '24 px',
      hazards: 'Rapid Staggered Drafts'
    },
    {
      id: 5,
      title: 'THE GRAND COLLIMATOR',
      desc: 'The ultimate forge trial: dual 3-gear and 2-gear coupled trains feeding a razor-thin 20 px aperture through a 3-vent draft wave.',
      nodes: '3-Gear Alpha + 2-Gear Beta Trains',
      aperture: '20 px',
      hazards: '3-Vent Sweeping Draft Wave'
    }
  ];

  function createLevel(levelId) {
    if (levelId === 2) return createLevel2();
    if (levelId === 3) return createLevel3();
    if (levelId === 4) return createLevel4();
    if (levelId === 5) return createLevel5();
    return createLevel1();
  }

  global.EmberCollimator = global.EmberCollimator || {};
  global.EmberCollimator.Levels = {
    LEVEL_COUNT,
    LEVEL_META,
    createLevel,
    createLevel1,
    createLevel2,
    createLevel3,
    createLevel4,
    createLevel5
  };
})(window);

