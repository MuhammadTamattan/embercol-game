/* ==========================================================================
   EMBER COLLIMATOR (G1582) — Geometric Optics & Coupled Gear Physics Engine
   Implements parallel-ray tracing, angle/distance/width validation,
   charcoal draft beam scattering, and coupled gear kinematics (w1*R1 = -w2*R2).
   ========================================================================== */
(function (global) {
  'use strict';

  const RAD_TO_DEG = 180 / Math.PI;
  const DEG_TO_RAD = Math.PI / 180;
  const EPS = 1e-6;

  function normalizeAngle(rad) {
    let a = rad % (Math.PI * 2);
    if (a > Math.PI) a -= Math.PI * 2;
    if (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function angleDiff(a, b) {
    return normalizeAngle(a - b);
  }

  /**
   * Ray (ox, oy) + t * (dx, dy) [t >= 0] vs Segment (ax, ay) -> (bx, by)
   * Returns { t, u, x, y } or null if no intersection.
   */
  function intersectRaySegment(ox, oy, dx, dy, ax, ay, bx, by) {
    const sx = bx - ax;
    const sy = by - ay;
    const denom = dx * sy - dy * sx;
    if (Math.abs(denom) < EPS) return null;

    const qpx = ax - ox;
    const qpy = ay - oy;
    const t = (qpx * sy - qpy * sx) / denom;
    const u = (qpx * dy - qpy * dx) / denom;

    if (t > 0.01 && u >= 0 && u <= 1) {
      return {
        t,
        u,
        x: ox + t * dx,
        y: oy + t * dy
      };
    }
    return null;
  }

  /**
   * Ray vs Axis-Aligned Rectangle { x, y, w, h }
   * Returns closest positive hit { t, x, y, nx, ny } or null.
   */
  function intersectRayRect(ox, oy, dx, dy, rect) {
    const x1 = rect.x;
    const y1 = rect.y;
    const x2 = rect.x + rect.w;
    const y2 = rect.y + rect.h;

    let tMin = 0.01;
    let tMax = Infinity;
    let hitNx = 0;
    let hitNy = 0;

    if (Math.abs(dx) < EPS) {
      if (ox < x1 || ox > x2) return null;
    } else {
      const invD = 1 / dx;
      let t1 = (x1 - ox) * invD;
      let t2 = (x2 - ox) * invD;
      let nx = -1;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
        nx = 1;
      }
      if (t1 > tMin) {
        tMin = t1;
        hitNx = nx;
        hitNy = 0;
      }
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) return null;
    }

    if (Math.abs(dy) < EPS) {
      if (oy < y1 || oy > y2) return null;
    } else {
      const invD = 1 / dy;
      let t1 = (y1 - oy) * invD;
      let t2 = (y2 - oy) * invD;
      let ny = -1;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
        ny = 1;
      }
      if (t1 > tMin) {
        tMin = t1;
        hitNx = 0;
        hitNy = ny;
      }
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) return null;
    }

    if (tMin <= 0.01 || !isFinite(tMin)) return null;
    return {
      t: tMin,
      x: ox + tMin * dx,
      y: oy + tMin * dy,
      nx: hitNx,
      ny: hitNy
    };
  }

  /**
   * Ray vs Chamber Bounds [minX, minY, maxX, maxY]
   */
  function intersectRayBounds(ox, oy, dx, dy, bounds) {
    let bestT = Infinity;
    let nx = 0;
    let ny = 0;

    if (dx > EPS) {
      const t = (bounds.maxX - ox) / dx;
      if (t > 0.01 && t < bestT) { bestT = t; nx = -1; ny = 0; }
    } else if (dx < -EPS) {
      const t = (bounds.minX - ox) / dx;
      if (t > 0.01 && t < bestT) { bestT = t; nx = 1; ny = 0; }
    }

    if (dy > EPS) {
      const t = (bounds.maxY - oy) / dy;
      if (t > 0.01 && t < bestT) { bestT = t; nx = 0; ny = -1; }
    } else if (dy < -EPS) {
      const t = (bounds.minY - oy) / dy;
      if (t > 0.01 && t < bestT) { bestT = t; nx = 0; ny = 1; }
    }

    if (!isFinite(bestT)) return null;
    return {
      t: bestT,
      x: ox + bestT * dx,
      y: oy + bestT * dy,
      nx,
      ny
    };
  }

  /**
   * Coupled Gear Network Propagation:
   * Enforces exact physical gear meshing law: w1 * R1 = -w2 * R2
   * => deltaAngle2 = -deltaAngle1 * (R1 / R2)
   */
  function propagateGearRotation(rings, sourceRingId, deltaRad) {
    const ringMap = new Map();
    for (let i = 0; i < rings.length; i++) {
      ringMap.set(rings[i].id, rings[i]);
    }

    const startRing = ringMap.get(sourceRingId);
    if (!startRing) return [];

    const visited = new Set([sourceRingId]);
    const queue = [{ ring: startRing, delta: deltaRad }];
    const updates = [];

    while (queue.length > 0) {
      const current = queue.shift();
      current.ring.angle = normalizeAngle(current.ring.angle + current.delta);
      updates.push({ ring: current.ring, delta: current.delta });

      const neighbors = current.ring.coupledTo || [];
      for (let i = 0; i < neighbors.length; i++) {
        const neighborId = neighbors[i];
        if (visited.has(neighborId)) continue;
        const neighborRing = ringMap.get(neighborId);
        if (!neighborRing) continue;

        visited.add(neighborId);
        // External gear meshing: inverse radius ratio & opposite direction
        const ratio = current.ring.radius / neighborRing.radius;
        const neighborDelta = -current.delta * ratio;
        queue.push({ ring: neighborRing, delta: neighborDelta });
      }
    }

    return updates;
  }

  /**
   * Return Set of all ring IDs belonging to the same coupled gear train as ringId.
   */
  function getCoupledGroupIds(rings, ringId) {
    const result = new Set();
    if (!rings || !ringId) return result;
    const map = new Map(rings.map((r) => [r.id, r]));
    if (!map.has(ringId)) return result;

    const queue = [ringId];
    result.add(ringId);
    while (queue.length > 0) {
      const id = queue.shift();
      const ring = map.get(id);
      const neighbors = (ring && ring.coupledTo) || [];
      for (let i = 0; i < neighbors.length; i++) {
        const nid = neighbors[i];
        if (!result.has(nid) && map.has(nid)) {
          result.add(nid);
          queue.push(nid);
        }
      }
    }
    result.delete(ringId);
    return result;
  }

  /**
   * Compute deflector blade endpoints and jaw collar stops for a ring.
   */
  function getRingGeometry(ring) {
    const nx = Math.cos(ring.angle);
    const ny = Math.sin(ring.angle);
    const tx = -ny;
    const ty = nx;
    const halfBlade = ring.bladeHalfLen;
    const jawLen = 11;

    return {
      nx,
      ny,
      tx,
      ty,
      bladeA: { x: ring.x - tx * halfBlade, y: ring.y - ty * halfBlade },
      bladeB: { x: ring.x + tx * halfBlade, y: ring.y + ty * halfBlade },
      jawTopA: { x: ring.x + tx * halfBlade, y: ring.y + ty * halfBlade },
      jawTopB: { x: ring.x + tx * (halfBlade + jawLen), y: ring.y + ty * (halfBlade + jawLen) },
      jawBotA: { x: ring.x - tx * halfBlade, y: ring.y - ty * halfBlade },
      jawBotB: { x: ring.x - tx * (halfBlade + jawLen), y: ring.y - ty * (halfBlade + jawLen) }
    };
  }

  /**
   * Compute target aperture mouth segment and armored outer jaws.
   */
  function getTargetGeometry(target) {
    const fx = Math.cos(target.facingAngle);
    const fy = Math.sin(target.facingAngle);
    const tx = -fy;
    const ty = fx;
    const halfMouth = target.apertureWidth * 0.5 + 0.25;
    const jawSpan = 26;

    return {
      fx,
      fy,
      tx,
      ty,
      mouthA: { x: target.x - tx * halfMouth, y: target.y - ty * halfMouth },
      mouthB: { x: target.x + tx * halfMouth, y: target.y + ty * halfMouth },
      jaw1A: { x: target.x - tx * halfMouth, y: target.y - ty * halfMouth },
      jaw1B: { x: target.x - tx * (halfMouth + jawSpan), y: target.y - ty * (halfMouth + jawSpan) },
      jaw2A: { x: target.x + tx * halfMouth, y: target.y + ty * halfMouth },
      jaw2B: { x: target.x + tx * (halfMouth + jawSpan), y: target.y + ty * (halfMouth + jawSpan) }
    };
  }

  /**
   * Trace parallel particle rays through collimator blades, obstacles,
   * active charcoal draft zones, and target aperture.
   */
  function traceBeam(levelState, elapsedTime) {
    const { emitter, rings, target, obstacles, bounds, drafts } = levelState;
    const minW = levelState.minBeamWidth || 16;
    const maxW = levelState.maxBeamWidth || 80;
    const beamWidth = Math.max(minW, Math.min(maxW, levelState.beamWidth));

    const ex = Math.cos(emitter.angle);
    const ey = Math.sin(emitter.angle);
    // Lateral perpendicular axis for parallel beam width offsets
    const px = -ey;
    const py = ex;

    const halfW = beamWidth * 0.5;
    // 3 primary parallel rays: upper (-W/2), center (0), lower (+W/2)
    const rayOffsets = [-halfW, 0, halfW];
    const targetGeom = getTargetGeometry(target);
    const ringGeoms = rings.map((r) => ({ ring: r, geom: getRingGeometry(r) }));

    const activeDraftRects = [];
    if (drafts && drafts.length) {
      for (let i = 0; i < drafts.length; i++) {
        const d = drafts[i];
        if (d.state === 'ACTIVE') {
          // Draft blasts across the corridor immediately on activation and reaches full floor height in 0.25s
          const progress = Math.min(1, 0.75 + (d.phaseTime / 0.25) * 0.25);
          const curH = d.h * progress;
          activeDraftRects.push({
            id: d.id,
            x: d.x,
            y: d.y,
            w: d.w,
            h: curH,
            phaseTime: d.phaseTime
          });
        }
      }
    }

    const tracedRays = [];
    const maxBounces = 7;

    for (let rIdx = 0; rIdx < rayOffsets.length; rIdx++) {
      const lateral = rayOffsets[rIdx];
      let ox = emitter.x + ex * 26 + px * lateral;
      let oy = emitter.y + ey * 26 + py * lateral;
      let dx = ex;
      let dy = ey;

      let ignoreRingId = null;
      let ignoreDraftId = null;
      const segments = [];

      let hitTargetMouth = false;
      let hitTargetJaw = false;
      let targetAngleErrDeg = 180;
      let signedAngleErrDeg = 0;
      let targetOffsetPx = Infinity;
      let draftAffected = false;
      let endReason = 'bounds';
      const hitRingIds = [];

      for (let bounce = 0; bounce < maxBounces; bounce++) {
        let bestHit = null;

        // 1. Check Collimator Ring blades & collar jaws
        for (let i = 0; i < ringGeoms.length; i++) {
          const { ring, geom } = ringGeoms[i];
          if (ring.id === ignoreRingId) continue;

          const bladeHit = intersectRaySegment(
            ox, oy, dx, dy,
            geom.bladeA.x, geom.bladeA.y,
            geom.bladeB.x, geom.bladeB.y
          );
          if (bladeHit && (!bestHit || bladeHit.t < bestHit.t)) {
            bestHit = {
              type: 'blade',
              t: bladeHit.t,
              x: bladeHit.x,
              y: bladeHit.y,
              ring,
              geom
            };
          }

          const jaw1 = intersectRaySegment(
            ox, oy, dx, dy,
            geom.jawTopA.x, geom.jawTopA.y,
            geom.jawTopB.x, geom.jawTopB.y
          );
          if (jaw1 && (!bestHit || jaw1.t < bestHit.t)) {
            bestHit = { type: 'collar', t: jaw1.t, x: jaw1.x, y: jaw1.y };
          }

          const jaw2 = intersectRaySegment(
            ox, oy, dx, dy,
            geom.jawBotA.x, geom.jawBotA.y,
            geom.jawBotB.x, geom.jawBotB.y
          );
          if (jaw2 && (!bestHit || jaw2.t < bestHit.t)) {
            bestHit = { type: 'collar', t: jaw2.t, x: jaw2.x, y: jaw2.y };
          }
        }

        // 2. Check Target Aperture Mouth & Armored Jaws
        const mouthHit = intersectRaySegment(
          ox, oy, dx, dy,
          targetGeom.mouthA.x, targetGeom.mouthA.y,
          targetGeom.mouthB.x, targetGeom.mouthB.y
        );
        if (mouthHit && (!bestHit || mouthHit.t < bestHit.t)) {
          bestHit = {
            type: 'target_mouth',
            t: mouthHit.t,
            x: mouthHit.x,
            y: mouthHit.y,
            u: mouthHit.u
          };
        }

        const tJaw1 = intersectRaySegment(
          ox, oy, dx, dy,
          targetGeom.jaw1A.x, targetGeom.jaw1A.y,
          targetGeom.jaw1B.x, targetGeom.jaw1B.y
        );
        if (tJaw1 && (!bestHit || tJaw1.t < bestHit.t)) {
          bestHit = { type: 'target_jaw', t: tJaw1.t, x: tJaw1.x, y: tJaw1.y };
        }

        const tJaw2 = intersectRaySegment(
          ox, oy, dx, dy,
          targetGeom.jaw2A.x, targetGeom.jaw2A.y,
          targetGeom.jaw2B.x, targetGeom.jaw2B.y
        );
        if (tJaw2 && (!bestHit || tJaw2.t < bestHit.t)) {
          bestHit = { type: 'target_jaw', t: tJaw2.t, x: tJaw2.x, y: tJaw2.y };
        }

        // 3. Check Obstacles
        if (obstacles) {
          for (let i = 0; i < obstacles.length; i++) {
            const obsHit = intersectRayRect(ox, oy, dx, dy, obstacles[i]);
            if (obsHit && (!bestHit || obsHit.t < bestHit.t)) {
              bestHit = { type: 'obstacle', t: obsHit.t, x: obsHit.x, y: obsHit.y };
            }
          }
        }

        // 4. Check Active Charcoal Draft Zones
        for (let i = 0; i < activeDraftRects.length; i++) {
          const dr = activeDraftRects[i];
          if (dr.id === ignoreDraftId) continue;
          const draftHit = intersectRayRect(ox, oy, dx, dy, dr);
          if (draftHit && (!bestHit || draftHit.t < bestHit.t)) {
            bestHit = {
              type: 'draft',
              t: draftHit.t,
              x: draftHit.x,
              y: draftHit.y,
              draft: dr
            };
          }
        }

        // 5. Check Chamber Bounds
        const boundHit = intersectRayBounds(ox, oy, dx, dy, bounds);
        if (boundHit && (!bestHit || boundHit.t < bestHit.t)) {
          bestHit = { type: 'bounds', t: boundHit.t, x: boundHit.x, y: boundHit.y };
        }

        if (!bestHit) break;

        segments.push({
          x1: ox,
          y1: oy,
          x2: bestHit.x,
          y2: bestHit.y,
          dx,
          dy,
          scattered: draftAffected
        });

        if (bestHit.type === 'blade') {
          hitRingIds.push(bestHit.ring.id);
          // Reflect across double-sided cinder-hearth mirror normal
          let nx = bestHit.geom.nx;
          let ny = bestHit.geom.ny;
          let dot = dx * nx + dy * ny;
          if (dot > 0) {
            nx = -nx;
            ny = -ny;
            dot = -dot;
          }
          const rx = dx - 2 * dot * nx;
          const ry = dy - 2 * dot * ny;
          const len = Math.hypot(rx, ry) || 1;
          dx = rx / len;
          dy = ry / len;
          ox = bestHit.x;
          oy = bestHit.y;
          ignoreRingId = bestHit.ring.id;
          ignoreDraftId = null;
          continue;
        }

        if (bestHit.type === 'draft') {
          // Charcoal draft temporarily scatters & deflects the ray unpredictably in real time
          draftAffected = true;
          const swirl =
            Math.sin(elapsedTime * 7.5 + rIdx * 2.1 + bestHit.draft.x * 0.03) * 0.28 +
            Math.cos(elapsedTime * 4.2 + rIdx * 1.3) * 0.12;
          const cos = Math.cos(swirl);
          const sin = Math.sin(swirl);
          const ndx = dx * cos - dy * sin;
          const ndy = dx * sin + dy * cos;
          const nlen = Math.hypot(ndx, ndy) || 1;
          dx = ndx / nlen;
          dy = ndy / nlen;
          ox = bestHit.x;
          oy = bestHit.y;
          ignoreDraftId = bestHit.draft.id;
          ignoreRingId = null;
          continue;
        }

        if (bestHit.type === 'target_mouth') {
          // Validate entry direction against target aperture facing angle
          const enterDirAngle = Math.atan2(dy, dx);
          const expectedEntryAngle = normalizeAngle(target.facingAngle + Math.PI);
          const signedDiff = angleDiff(enterDirAngle, expectedEntryAngle) * RAD_TO_DEG;
          signedAngleErrDeg = signedDiff;
          targetAngleErrDeg = Math.abs(signedDiff);
          targetOffsetPx = Math.abs(bestHit.u - 0.5) * target.apertureWidth;

          // Must enter from the front side (< 85 deg from aperture normal)
          if (targetAngleErrDeg < 85) {
            hitTargetMouth = true;
            endReason = 'target_mouth';
          } else {
            endReason = 'target_back';
          }
          break;
        }

        if (bestHit.type === 'target_jaw') {
          hitTargetJaw = true;
          endReason = 'target_jaw';
          break;
        }

        endReason = bestHit.type;
        break;
      }

      tracedRays.push({
        index: rIdx,
        lateral,
        isCenter: lateral === 0,
        segments,
        hitRingIds,
        hitTargetMouth,
        hitTargetJaw,
        targetAngleErrDeg,
        signedAngleErrDeg,
        targetOffsetPx,
        draftAffected,
        endReason
      });
    }

    return evaluateAlignment(tracedRays, levelState, beamWidth);
  }

  /**
   * Evaluate geometric alignment, ray parallelism, distance/offset,
   * beam width constraint, and draft stability.
   */
  function evaluateAlignment(tracedRays, levelState, clampedBeamWidth) {
    const { target } = levelState;
    const beamWidth = clampedBeamWidth != null ? clampedBeamWidth : levelState.beamWidth;
    const centerRay = tracedRays.find((r) => r.isCenter) || tracedRays[0];

    let raysReached = 0;
    let jawHits = 0;
    let maxAngleErrDeg = 0;
    let draftAffected = false;

    for (let i = 0; i < tracedRays.length; i++) {
      const r = tracedRays[i];
      if (r.hitTargetMouth) {
        raysReached++;
        if (r.targetAngleErrDeg > maxAngleErrDeg) {
          maxAngleErrDeg = r.targetAngleErrDeg;
        }
      }
      if (r.hitTargetJaw) jawHits++;
      if (r.draftAffected) draftAffected = true;
    }

    const allRaysReached = raysReached === tracedRays.length;
    const widthValid = beamWidth <= target.apertureWidth + 0.5;
    const angleValid = allRaysReached && maxAngleErrDeg <= target.angleToleranceDeg;
    const draftClear = !draftAffected;

    const isAligned = allRaysReached && widthValid && angleValid && draftClear;

    let statusCode = 'MISALIGNED';
    let feedback = 'ALIGNMENT FAILED – ADJUST THE COLLIMATOR';
    let tone = 'error';

    if (isAligned) {
      statusCode = 'ALIGNED';
      feedback = 'PERFECT ALIGNMENT!';
      tone = 'success';
    } else if (!draftClear) {
      statusCode = 'DRAFT_DISRUPTED';
      feedback = 'CHARCOAL DRAFT SCATTERING BEAM – WAIT FOR CLEAR AIR';
      tone = 'draft';
    } else if (centerRay.hitTargetMouth && !widthValid) {
      statusCode = 'TOO_WIDE';
      feedback = 'BEAM WIDTH EXCEEDS APERTURE';
      tone = 'error';
    } else if (allRaysReached && !angleValid) {
      statusCode = 'ANGLE_MISMATCH';
      feedback = 'ALIGNMENT FAILED – REFINE RING ANGLE';
      tone = 'error';
    } else if (raysReached > 0 && !allRaysReached) {
      statusCode = 'PARTIAL_CLIP';
      feedback = widthValid
        ? 'ALIGNMENT FAILED – CENTER RAYS IN APERTURE'
        : 'BEAM WIDTH EXCEEDS APERTURE';
      tone = 'error';
    }

    return {
      rays: tracedRays,
      raysReached,
      totalRays: tracedRays.length,
      allRaysReached,
      widthValid,
      widthOverflowPx: Math.max(0, Math.round(beamWidth - target.apertureWidth)),
      angleValid,
      draftClear,
      isAligned,
      beamWidth,
      apertureWidth: target.apertureWidth,
      maxAngleErrDeg: raysReached > 0 ? maxAngleErrDeg : null,
      centerSignedAngleErrDeg: centerRay.hitTargetMouth ? centerRay.signedAngleErrDeg : null,
      centerOffsetPx: centerRay.hitTargetMouth ? centerRay.targetOffsetPx : null,
      hitRingIds: centerRay.hitRingIds || [],
      statusCode,
      feedback,
      tone
    };
  }

  /**
   * Compute unified draft hazard summary across shared or staggered vent timers.
   */
  function getDraftSummary(levelState) {
    if (!levelState || !levelState.drafts || !levelState.drafts.length) {
      return { hasDrafts: false, state: 'CALM', timer: 0, anyActive: false, anyWarning: false };
    }

    let anyActive = false;
    let anyWarning = false;
    let minActiveRem = Infinity;
    let minWarnRem = Infinity;
    let minSafeRem = Infinity;

    for (let i = 0; i < levelState.drafts.length; i++) {
      const d = levelState.drafts[i];
      const rem = d.timer != null ? d.timer : (levelState.draftCycle ? levelState.draftCycle.timer : 0);
      if (d.state === 'ACTIVE') {
        anyActive = true;
        if (rem < minActiveRem) minActiveRem = rem;
      } else if (d.state === 'WARNING') {
        anyWarning = true;
        if (rem < minWarnRem) minWarnRem = rem;
      } else {
        if (rem < minSafeRem) minSafeRem = rem;
      }
    }

    if (anyActive) {
      return { hasDrafts: true, state: 'ACTIVE', timer: minActiveRem, anyActive, anyWarning };
    }
    if (anyWarning) {
      return { hasDrafts: true, state: 'WARNING', timer: minWarnRem, anyActive, anyWarning };
    }
    return { hasDrafts: true, state: 'SAFE', timer: minSafeRem, anyActive, anyWarning };
  }

  global.EmberCollimator = global.EmberCollimator || {};
  global.EmberCollimator.Physics = {
    RAD_TO_DEG,
    DEG_TO_RAD,
    normalizeAngle,
    angleDiff,
    propagateGearRotation,
    getCoupledGroupIds,
    getRingGeometry,
    getTargetGeometry,
    getDraftSummary,
    traceBeam
  };
})(window);

