"use strict";
const assert = require("node:assert");
const { CONFIG, multiplierFor, dronePoints, difficultyAt, rankFor, insertScore } = require("../game.js");

// multiplier ladder
assert.strictEqual(multiplierFor(0), 1);
assert.strictEqual(multiplierFor(5), 1);
assert.strictEqual(multiplierFor(6), 2);
assert.strictEqual(multiplierFor(24), 5);
assert.strictEqual(multiplierFor(999), CONFIG.maxMultiplier);

// faster pop = more points; streak multiplies
assert.strictEqual(dronePoints(0, 1000, 0), 150);
assert.strictEqual(dronePoints(1000, 1000, 0), 50);
assert.ok(dronePoints(100, 1000, 0) > dronePoints(900, 1000, 0));
assert.strictEqual(dronePoints(0, 1000, 6), 300);
assert.strictEqual(dronePoints(5000, 1000, 0), 50); // clamped, never negative

// difficulty ramp is monotonic and bounded
const early = difficultyAt(0), late = difficultyAt(1);
assert.ok(late.spawnMs < early.spawnMs);
assert.ok(late.ttlMs < early.ttlMs);
assert.ok(late.stormRate > early.stormRate);
assert.ok(late.maxAlive > early.maxAlive);
assert.deepStrictEqual(difficultyAt(-1), difficultyAt(0));
assert.deepStrictEqual(difficultyAt(2), difficultyAt(1));

// ranks
assert.strictEqual(rankFor(0), "GROUND CREW");
assert.strictEqual(rankFor(9500), "SKY ACE");

// leaderboard insert: sorted desc, capped at 10, input untouched
const board = Array.from({ length: 10 }, (_, i) => ({ name: "P" + i, score: 1000 - i * 100 }));
const next = insertScore(board, { name: "NEW", score: 550 });
assert.strictEqual(next.length, 10);
assert.strictEqual(next[5].name, "NEW");
assert.strictEqual(board.length, 10);
assert.ok(!next.some((e) => e.score === 100)); // lowest pushed out

console.log("All Cloudbreak Reflex logic tests passed.");
