/**
 * Round 5: The Polygon of Despair — Rule Evaluation & Computational Geometry Engine
 * Uses exact integer arithmetic for orientation, intersection, and Shoelace area.
 */

(function (global) {
  'use strict';

  /**
   * Parse a single-line space-separated string of numbers into coordinate pairs up to k.
   * Accepts comma or space separation gently, though space is primary.
   */
  function parseParticipantInput(rawText, k) {
    const trimmed = (rawText || '').trim();
    if (!trimmed) {
      return {
        tokens: [],
        pairs: [],
        hasMalformed: false,
        hasOddToken: false,
        hasExtraPoints: false
      };
    }

    // Split on whitespace (also allow accidental commas cleanly by stripping trailing commas? Better: split whitespace/comma)
    const rawTokens = trimmed.split(/[\s,]+/).filter(Boolean);
    const tokens = [];
    let hasMalformed = false;

    for (let i = 0; i < rawTokens.length; i++) {
      const tok = rawTokens[i];
      const num = Number(tok);
      const isValidInt = /^-?\d+$/.test(tok) && Number.isSafeInteger(num);
      tokens.push({
        raw: tok,
        value: isValidInt ? num : null,
        valid: isValidInt
      });
      if (!isValidInt) {
        hasMalformed = true;
      }
    }

    const pairs = [];
    let hasOddToken = false;
    let hasExtraPoints = false;

    for (let i = 0; i < tokens.length; i += 2) {
      const tX = tokens[i];
      const tY = i + 1 < tokens.length ? tokens[i + 1] : null;
      const pointIndex = Math.floor(i / 2);

      if (!tY) {
        hasOddToken = true;
      }
      if (pointIndex >= k) {
        hasExtraPoints = true;
      }

      pairs.push({
        index: pointIndex,
        x: tX.valid ? tX.value : null,
        y: tY && tY.valid ? tY.value : null,
        rawX: tX.raw,
        rawY: tY ? tY.raw : '?',
        xValidInt: tX.valid,
        yValidInt: Boolean(tY && tY.valid),
        missingY: !tY,
        overLimit: pointIndex >= k
      });
    }

    return {
      tokens,
      pairs,
      hasMalformed,
      hasOddToken,
      hasExtraPoints
    };
  }

  /**
   * Compute 2D cross product (B - A) x (C - A) using exact integer math.
   */
  function cross(a, b, c) {
    return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  }

  /**
   * Dot product (A - V) . (B - V)
   */
  function dotFromVertex(a, v, b) {
    return (a.x - v.x) * (b.x - v.x) + (a.y - v.y) * (b.y - v.y);
  }

  /**
   * Check if collinear point Q lies on segment PR (inclusive).
   */
  function onSegment(p, q, r) {
    return (
      q.x >= Math.min(p.x, r.x) &&
      q.x <= Math.max(p.x, r.x) &&
      q.y >= Math.min(p.y, r.y) &&
      q.y <= Math.max(p.y, r.y)
    );
  }

  /**
   * Find exact intersection point of two non-parallel lines AB and CD.
   */
  function lineIntersectionPoint(a, b, c, d) {
    const a1 = b.y - a.y;
    const b1 = a.x - b.x;
    const c1 = a1 * a.x + b1 * a.y;

    const a2 = d.y - c.y;
    const b2 = c.x - d.x;
    const c2 = a2 * c.x + b2 * c.y;

    const det = a1 * b2 - a2 * b1;
    if (det === 0) return null;

    return {
      x: (b2 * c1 - b1 * c2) / det,
      y: (a1 * c2 - a2 * c1) / det
    };
  }

  /**
   * Check whether edge i (a -> b) and edge j (c -> d) intersect illegally.
   * Adjacent edges sharing a polygon vertex may touch ONLY at that vertex;
   * they fail if they fold back / overlap collinearly.
   * Non-adjacent edges fail on any crossing, endpoint touch, or collinear overlap.
   */
  function checkEdgePairIntersection(edges, i, j) {
    const m = edges.length;
    const e1 = edges[i];
    const e2 = edges[j];
    const a = e1.from;
    const b = e1.to;
    const c = e2.from;
    const d = e2.to;

    const isNextAdjacent = j === i + 1;
    const isWrapAdjacent = i === 0 && j === m - 1;

    if (isNextAdjacent || isWrapAdjacent) {
      // Shared vertex V
      let prevPt, sharedPt, nextPt;
      if (isNextAdjacent) {
        // e1 = a -> b, e2 = b -> d (shared = b)
        prevPt = a;
        sharedPt = b;
        nextPt = d;
      } else {
        // e1 = a -> b (i=0), e2 = c -> a (j=m-1) (shared = a)
        prevPt = c;
        sharedPt = a;
        nextPt = b;
      }

      if (cross(prevPt, sharedPt, nextPt) === 0 && dotFromVertex(prevPt, sharedPt, nextPt) > 0) {
        // Overlap along the same ray from sharedPt
        const overlapEnd =
          Math.hypot(prevPt.x - sharedPt.x, prevPt.y - sharedPt.y) <=
          Math.hypot(nextPt.x - sharedPt.x, nextPt.y - sharedPt.y)
            ? prevPt
            : nextPt;
        return {
          intersects: true,
          type: 'overlap',
          point: {
            x: (sharedPt.x + overlapEnd.x) / 2,
            y: (sharedPt.y + overlapEnd.y) / 2
          },
          reason: `Edges ${i + 1} and ${j + 1} overlap collinearly`
        };
      }
      return { intersects: false };
    }

    // Non-adjacent edges: test proper crossing, endpoint-on-segment, or collinear overlap
    const d1 = cross(c, d, a);
    const d2 = cross(c, d, b);
    const d3 = cross(a, b, c);
    const d4 = cross(a, b, d);

    // Proper strict intersection
    if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) {
      return {
        intersects: true,
        type: 'cross',
        point: lineIntersectionPoint(a, b, c, d),
        reason: `Edge ${i + 1} crosses Edge ${j + 1}`
      };
    }

    // Collinear or endpoint touch cases
    if (d1 === 0 && onSegment(c, a, d)) {
      return {
        intersects: true,
        type: 'touch',
        point: { x: a.x, y: a.y },
        reason: `Edge ${i + 1} touches/overlaps Edge ${j + 1}`
      };
    }
    if (d2 === 0 && onSegment(c, b, d)) {
      return {
        intersects: true,
        type: 'touch',
        point: { x: b.x, y: b.y },
        reason: `Edge ${i + 1} touches/overlaps Edge ${j + 1}`
      };
    }
    if (d3 === 0 && onSegment(a, c, b)) {
      return {
        intersects: true,
        type: 'touch',
        point: { x: c.x, y: c.y },
        reason: `Edge ${i + 1} touches/overlaps Edge ${j + 1}`
      };
    }
    if (d4 === 0 && onSegment(a, d, b)) {
      return {
        intersects: true,
        type: 'touch',
        point: { x: d.x, y: d.y },
        reason: `Edge ${i + 1} touches/overlaps Edge ${j + 1}`
      };
    }

    return { intersects: false };
  }

  /**
   * Evaluate geometry (edges, first detected intersection, Shoelace area, verdict).
   */
  function evaluatePolygonGeometry(points) {
    const m = points.length;
    if (m < 3) {
      const edges = [];
      if (m === 2) {
        edges.push({ index: 0, from: points[0], to: points[1] });
      }
      return {
        edges,
        intersection: null,
        twiceArea: 0,
        area: 0,
        status: 'ELIMINATED',
        verdictCode: 'FEW_POINTS',
        verdictText: `Eliminated (< 3 points left: ${m})`
      };
    }

    const edges = [];
    for (let i = 0; i < m; i++) {
      edges.push({
        index: i,
        from: points[i],
        to: points[(i + 1) % m]
      });
    }

    // Check edges in drawing order so animation stops on the earliest crossing edge
    let firstIntersection = null;
    for (let curr = 1; curr < m && !firstIntersection; curr++) {
      for (let prev = 0; prev < curr; prev++) {
        const res = checkEdgePairIntersection(edges, prev, curr);
        if (res.intersects) {
          firstIntersection = {
            prevEdgeIndex: prev,
            currEdgeIndex: curr,
            point: res.point,
            type: res.type,
            reason: res.reason
          };
          break;
        }
      }
    }

    // Shoelace formula (exact 2 * Area)
    let sum = 0;
    for (let i = 0; i < m; i++) {
      const p1 = points[i];
      const p2 = points[(i + 1) % m];
      sum += p1.x * p2.y - p2.x * p1.y;
    }
    const twiceArea = Math.abs(sum);
    const area = twiceArea / 2;

    if (firstIntersection) {
      return {
        edges,
        intersection: firstIntersection,
        twiceArea: 0,
        area: 0,
        status: 'ELIMINATED',
        verdictCode: 'CROSSOVER',
        verdictText: `Eliminated (Crossover: ${firstIntersection.reason})`
      };
    }

    if (twiceArea === 0) {
      return {
        edges,
        intersection: null,
        twiceArea: 0,
        area: 0,
        status: 'ELIMINATED',
        verdictCode: 'COLLINEAR',
        verdictText: 'Eliminated (Collinear / Area = 0)'
      };
    }

    return {
      edges,
      intersection: null,
      twiceArea,
      area,
      status: 'SURVIVED',
      verdictCode: 'VALID',
      verdictText: 'Survived'
    };
  }

  /**
   * Format area cleanly (integer or .5).
   */
  function formatArea(area) {
    if (Number.isInteger(area)) return String(area);
    return area.toFixed(1);
  }

  /**
   * Full 4-step round evaluation across all participants.
   * config: { k, minVal, maxVal, uniqueMode }
   *   uniqueMode: 'rook' (default, Option B: distinct X's & distinct Y's)
   *             | 'global' (distinct across all X and Y)
   *             | 'points' (only identical (x, y) pairs banned internally)
   */
  function evaluateRound(entries, config) {
    const k = config.k;
    const minVal = config.minVal;
    const maxVal = config.maxVal;
    const uniqueMode = config.uniqueMode || 'rook';

    // Step 1: Parse & Self-Nullification (duplicates & range check)
    const participants = entries.map((entry, idx) => {
      const parsed = parseParticipantInput(entry.input, k);
      const seenX = new Set();
      const seenY = new Set();
      const seenGlobal = new Set();
      const seenPairs = new Set();

      const annotatedPoints = parsed.pairs.map((pair, pIdx) => {
        let xRed = false;
        let yRed = false;
        const reasons = [];

        if (pair.overLimit) {
          xRed = true;
          yRed = true;
          reasons.push(`exceeds k=${k}`);
        }
        if (!pair.xValidInt) {
          xRed = true;
          reasons.push('invalid X');
        }
        if (pair.missingY || !pair.yValidInt) {
          yRed = true;
          reasons.push(pair.missingY ? 'missing Y' : 'invalid Y');
        }

        if (pair.xValidInt && (pair.x < minVal || pair.x > maxVal)) {
          xRed = true;
          reasons.push(`X outside [${minVal},${maxVal}]`);
        }
        if (pair.yValidInt && (pair.y < minVal || pair.y > maxVal)) {
          yRed = true;
          reasons.push(`Y outside [${minVal},${maxVal}]`);
        }

        if (uniqueMode === 'rook') {
          if (pair.xValidInt) {
            if (seenX.has(pair.x)) {
              xRed = true;
              reasons.push(`duplicate X=${pair.x}`);
            }
            seenX.add(pair.x);
          }
          if (pair.yValidInt) {
            if (seenY.has(pair.y)) {
              yRed = true;
              reasons.push(`duplicate Y=${pair.y}`);
            }
            seenY.add(pair.y);
          }
        } else if (uniqueMode === 'global') {
          if (pair.xValidInt) {
            if (seenGlobal.has(pair.x)) {
              xRed = true;
              reasons.push(`duplicate ${pair.x}`);
            }
            seenGlobal.add(pair.x);
          }
          if (pair.yValidInt) {
            if (seenGlobal.has(pair.y)) {
              yRed = true;
              reasons.push(`duplicate ${pair.y}`);
            }
            seenGlobal.add(pair.y);
          }
        } else if (uniqueMode === 'points') {
          if (pair.xValidInt && pair.yValidInt) {
            const key = `${pair.x},${pair.y}`;
            if (seenPairs.has(key)) {
              xRed = true;
              yRed = true;
              reasons.push(`duplicate point (${key})`);
            }
            seenPairs.add(key);
          }
        }

        const selfRemoved = xRed || yRed;
        return {
          origIndex: pIdx,
          x: pair.x,
          y: pair.y,
          rawX: pair.rawX,
          rawY: pair.rawY,
          xRed,
          yRed,
          selfRemoved,
          selfReasons: reasons,
          collided: false,
          collisionCount: 0,
          coordKey: pair.xValidInt && pair.yValidInt ? `${pair.x},${pair.y}` : null
        };
      });

      const afterSelf = annotatedPoints.filter((pt) => !pt.selfRemoved);

      return {
        rowIndex: idx,
        id: String(entry.participantNo || idx + 1).trim() || String(idx + 1),
        rawInput: entry.input || '',
        points: annotatedPoints,
        afterSelf,
        afterCollision: [],
        geometry: null
      };
    });

    // Step 2: Multiplayer Collision Detection on surviving points
    const coordOwners = new Map(); // key -> array of participant ids
    participants.forEach((p) => {
      p.afterSelf.forEach((pt) => {
        if (!coordOwners.has(pt.coordKey)) {
          coordOwners.set(pt.coordKey, []);
        }
        coordOwners.get(pt.coordKey).push(p.id);
      });
    });

    const collisions = [];
    coordOwners.forEach((owners, key) => {
      if (owners.length >= 2) {
        const [xStr, yStr] = key.split(',');
        collisions.push({
          key,
          x: Number(xStr),
          y: Number(yStr),
          owners
        });
      }
    });

    participants.forEach((p) => {
      p.afterSelf.forEach((pt) => {
        const owners = coordOwners.get(pt.coordKey) || [];
        if (owners.length >= 2) {
          pt.collided = true;
          pt.collisionOwners = owners;
        }
      });
      p.afterCollision = p.afterSelf.filter((pt) => !pt.collided);
      // Step 3 & 4: Geometry & Area
      p.geometry = evaluatePolygonGeometry(p.afterCollision);
    });

    // Build Standings
    const standings = participants.slice().sort((a, b) => {
      const aSurv = a.geometry.status === 'SURVIVED' ? 1 : 0;
      const bSurv = b.geometry.status === 'SURVIVED' ? 1 : 0;
      if (aSurv !== bSurv) return bSurv - aSurv;
      if (b.geometry.twiceArea !== a.geometry.twiceArea) {
        return b.geometry.twiceArea - a.geometry.twiceArea;
      }
      // Tie-break secondary: more surviving vertices, then original entry order
      if (b.afterCollision.length !== a.afterCollision.length) {
        return b.afterCollision.length - a.afterCollision.length;
      }
      return a.rowIndex - b.rowIndex;
    });

    // Assign competition rank (1, 2, 2, 4...) for survivors, '-' for eliminated
    let lastTwiceArea = null;
    let currentRank = 0;
    let survivorCount = 0;
    standings.forEach((p) => {
      if (p.geometry.status === 'SURVIVED') {
        survivorCount++;
        if (lastTwiceArea === null || p.geometry.twiceArea < lastTwiceArea) {
          currentRank = survivorCount;
          lastTwiceArea = p.geometry.twiceArea;
        }
        p.rank = currentRank;
      } else {
        p.rank = null;
      }
    });

    return {
      config: { k, minVal, maxVal, uniqueMode, roundName: config.roundName || 'Round' },
      participants,
      collisions,
      standings
    };
  }

  global.PolygonEngine = {
    parseParticipantInput,
    evaluatePolygonGeometry,
    evaluateRound,
    formatArea
  };
})(window);
