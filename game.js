"use strict";
/* Cloudbreak Reflex — 75-second booth mini game.
   Pure scoring/difficulty logic is exported for Node tests;
   the canvas game only boots in a browser. */

const CONFIG = {
  durationMs: 75000,
  goldBonusMs: 2000,
  goldPoints: 150,
  stormPenalty: 75,
  basePoints: 50,          // slowest pop
  speedBonusMax: 100,      // extra for an instant pop
  maxMultiplier: 5,
  streakPerMultiplier: 6,  // every 6-streak raises the multiplier
};

/** Multiplier for a given current streak (before this hit). */
function multiplierFor(streak) {
  return Math.min(CONFIG.maxMultiplier, 1 + Math.floor(streak / CONFIG.streakPerMultiplier));
}

/** Points for popping a drone that lived `ageMs` of its `ttlMs` lifetime. */
function dronePoints(ageMs, ttlMs, streak) {
  const freshness = Math.max(0, Math.min(1, 1 - ageMs / ttlMs));
  const raw = CONFIG.basePoints + Math.round(CONFIG.speedBonusMax * freshness);
  return raw * multiplierFor(streak);
}

/** Difficulty ramp: elapsed fraction 0..1 -> spawn interval, ttl, decoy rate. */
function difficultyAt(frac) {
  const f = Math.max(0, Math.min(1, frac));
  return {
    spawnMs: Math.round(900 - 520 * f),        // 900ms -> 380ms
    ttlMs: Math.round(1900 - 900 * f),         // 1900ms -> 1000ms
    stormRate: 0.08 + 0.17 * f,                // 8% -> 25% decoys
    goldRate: 0.045,                           // steady golden stars
    maxAlive: 3 + Math.round(4 * f),           // 3 -> 7 targets
  };
}

/** Rank label for a final score. */
function rankFor(score) {
  if (score >= 9000) return "SKY ACE";
  if (score >= 6500) return "STORM RIDER";
  if (score >= 4500) return "CLOUD CHASER";
  if (score >= 2500) return "ROOKIE PILOT";
  return "GROUND CREW";
}

/** Insert an entry into a leaderboard array (desc, top 10). Pure. */
function insertScore(board, entry) {
  return [...board, entry].sort((a, b) => b.score - a.score).slice(0, 10);
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { CONFIG, multiplierFor, dronePoints, difficultyAt, rankFor, insertScore };
}

/* ---------------- browser game ---------------- */
if (typeof document !== "undefined") {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;
  const $ = (id) => document.getElementById(id);
  const els = {
    score: $("hud-score"), time: $("hud-time"), combo: $("hud-combo"),
    best: $("hud-best"), bar: $("timebar-fill"),
    panel: $("panel"), results: $("panel-results"), overlay: $("overlay"),
    board: $("leaderboard"),
  };

  const store = {
    load() { try { return JSON.parse(localStorage.getItem("cloudbreak-board") || "[]"); } catch { return []; } },
    save(b) { try { localStorage.setItem("cloudbreak-board", JSON.stringify(b)); } catch { /* private mode */ } },
    best() { try { return Number(localStorage.getItem("cloudbreak-best") || 0); } catch { return 0; } },
    saveBest(v) { try { localStorage.setItem("cloudbreak-best", String(v)); } catch { /* ignore */ } },
  };

  let state = null;
  let raf = null;
  let lastSavedId = null;

  function renderBoard() {
    const board = store.load();
    els.board.innerHTML = board.length
      ? board.map((e, i) =>
          `<li class="${e.id === lastSavedId ? "me" : ""}"><span>${i + 1}. ${e.name}</span><span>${e.score.toLocaleString()}</span></li>`).join("")
      : "<li><span>No runs yet — be the first!</span><span></span></li>";
    els.best.textContent = Math.max(store.best(), board[0]?.score || 0).toLocaleString();
  }

  function newGame(now) {
    return {
      startedAt: now, endsAt: now + CONFIG.durationMs, lastSpawn: 0,
      score: 0, streak: 0, bestStreak: 0, hits: 0, misses: 0, storms: 0, golds: 0,
      targets: [], particles: [], floaters: [], shakeUntil: 0, over: false,
    };
  }

  function spawn(now) {
    const frac = 1 - (state.endsAt - now) / CONFIG.durationMs;
    const d = difficultyAt(frac);
    if (now - state.lastSpawn < d.spawnMs || state.targets.length >= d.maxAlive) return;
    state.lastSpawn = now;
    const roll = Math.random();
    const kind = roll < d.goldRate ? "gold" : roll < d.goldRate + d.stormRate ? "storm" : "drone";
    const r = kind === "gold" ? 26 : 30 + Math.random() * 14;
    state.targets.push({
      kind, r,
      x: r + 16 + Math.random() * (W - 2 * r - 32),
      y: r + 16 + Math.random() * (H - 2 * r - 32),
      born: now, ttl: kind === "gold" ? 1100 : d.ttlMs,
      vx: (Math.random() - 0.5) * (kind === "drone" ? 0.09 : 0.04),
      vy: (Math.random() - 0.5) * 0.06,
    });
  }

  function burst(x, y, color, n = 16) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 0.6 + Math.random() * 2.6;
      state.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.6, life: 1, color });
    }
  }
  function floater(x, y, text, color) {
    state.floaters.push({ x, y, text, color, born: performance.now() });
  }

  function drawTarget(t, now) {
    const age = now - t.born;
    const lifeFrac = 1 - age / t.ttl;
    const pop = Math.min(1, age / 140);
    const r = t.r * (0.4 + 0.6 * pop);
    ctx.save();
    ctx.globalAlpha = Math.min(1, lifeFrac * 3);
    if (t.kind === "storm") {
      ctx.fillStyle = "#42536b";
      for (const [dx, dy, rr] of [[-0.5, 0.1, 0.62], [0, -0.22, 0.78], [0.52, 0.12, 0.6], [0, 0.28, 0.7]]) {
        ctx.beginPath(); ctx.arc(t.x + dx * r, t.y + dy * r, rr * r, 0, 7); ctx.fill();
      }
      ctx.fillStyle = "#ffd23e";
      ctx.beginPath();
      ctx.moveTo(t.x + 2, t.y + r * 0.25); ctx.lineTo(t.x - r * 0.28, t.y + r * 0.85);
      ctx.lineTo(t.x + r * 0.05, t.y + r * 0.85); ctx.lineTo(t.x - r * 0.12, t.y + r * 1.25);
      ctx.lineTo(t.x + r * 0.34, t.y + r * 0.62); ctx.lineTo(t.x + r * 0.06, t.y + r * 0.62);
      ctx.closePath(); ctx.fill();
    } else if (t.kind === "gold") {
      ctx.fillStyle = "#ffd23e"; ctx.shadowColor = "#ffd23e"; ctx.shadowBlur = 24;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const ang = -Math.PI / 2 + (i * Math.PI) / 5;
        const rad = i % 2 ? r * 0.45 : r;
        ctx[i ? "lineTo" : "moveTo"](t.x + Math.cos(ang) * rad, t.y + Math.sin(ang) * rad);
      }
      ctx.closePath(); ctx.fill();
    } else {
      // pulsing halo + spinning rotors so drones read instantly at booth distance
      const pulse = 1 + 0.08 * Math.sin(now / 90 + t.x);
      ctx.strokeStyle = "rgba(56,200,255,.55)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(t.x, t.y, (r + 13) * pulse, 0, 7); ctx.stroke();
      ctx.strokeStyle = "rgba(234,246,255,.9)"; ctx.lineWidth = 4; ctx.lineCap = "round";
      for (const sgn of [-1, 1]) {
        const rx = t.x + sgn * r * 1.15, ry = t.y - r * 0.72;
        const a = now / 28 + (sgn > 0 ? 1.6 : 0);
        ctx.beginPath();
        ctx.moveTo(rx - Math.cos(a) * r * 0.55, ry - Math.sin(a) * r * 0.16);
        ctx.lineTo(rx + Math.cos(a) * r * 0.55, ry + Math.sin(a) * r * 0.16);
        ctx.stroke();
        ctx.beginPath(); ctx.moveTo(t.x + sgn * r * 0.55, t.y - r * 0.4); ctx.lineTo(rx, ry); ctx.stroke();
      }
      ctx.fillStyle = "#38c8ff"; ctx.shadowColor = "#38c8ff"; ctx.shadowBlur = 22;
      ctx.beginPath(); ctx.arc(t.x, t.y, r, 0, 7); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#eaf6ff";
      ctx.beginPath(); ctx.arc(t.x, t.y, r * 0.62, 0, 7); ctx.fill();
      ctx.fillStyle = "#0b5f8a";
      ctx.beginPath(); ctx.arc(t.x, t.y, r * 0.3, 0, 7); ctx.fill();
      // shrinking lifetime ring: pop before it closes
      ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(t.x, t.y, r + 6, -Math.PI / 2, -Math.PI / 2 + lifeFrac * Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  // fixed starfield + two cloud layers drifting at different speeds
  const stars = Array.from({ length: 90 }, (_, i) => ({
    x: (i * 173) % W, y: (i * 97) % (H * 0.75), r: 0.8 + (i % 3) * 0.7, tw: i * 1.7,
  }));
  const clouds = Array.from({ length: 9 }, (_, i) => ({
    x: (i * 211) % (W + 320), y: 36 + ((i * 83) % (H - 110)),
    s: 0.55 + (i % 4) * 0.28, v: 0.012 + (i % 3) * 0.009, a: 0.05 + (i % 3) * 0.035,
  }));
  function drawSky(now) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#0e3a68"); g.addColorStop(0.6, "#082544"); g.addColorStop(1, "#051a33");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    for (const st of stars) {
      ctx.globalAlpha = 0.35 + 0.3 * Math.sin(now / 700 + st.tw);
      ctx.fillStyle = "#cfeaff";
      ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const c of clouds) {
      const x = ((c.x + now * c.v) % (W + 340)) - 170;
      ctx.fillStyle = `rgba(190,225,255,${c.a})`;
      for (const [dx, dy, rr] of [[-70, 8, 42], [-28, -12, 54], [26, -16, 60], [74, 6, 44], [0, 14, 58]]) {
        ctx.beginPath(); ctx.arc(x + dx * c.s, c.y + dy * c.s, rr * c.s, 0, 7); ctx.fill();
      }
    }
    // distant skyline silhouette along the bottom
    ctx.fillStyle = "rgba(3,14,28,.55)";
    for (let i = 0; i < 14; i++) {
      const bw = 46 + (i % 4) * 18, bh = 34 + ((i * 53) % 74);
      ctx.fillRect(i * 74 - 10, H - bh, bw, bh);
    }
  }

  function draw(now) {
    drawSky(now);
    if (!state) return;
    ctx.save();
    if (now < state.shakeUntil) ctx.translate((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);
    for (const t of state.targets) drawTarget(t, now);
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, 3.2, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.font = "800 24px system-ui, sans-serif"; ctx.textAlign = "center";
    for (const f of state.floaters) {
      const age = now - f.born;
      ctx.globalAlpha = Math.max(0, 1 - age / 800);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y - age * 0.05);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function updateHud(now) {
    const remain = Math.max(0, state.endsAt - now);
    els.score.textContent = state.score.toLocaleString();
    els.time.textContent = Math.ceil(remain / 1000);
    const mult = multiplierFor(state.streak);
    els.combo.textContent = "×" + mult;
    els.combo.classList.toggle("hot", mult >= 3);
    els.bar.style.width = (remain / CONFIG.durationMs * 100) + "%";
    els.bar.classList.toggle("low", remain < 10000);
  }

  function tick(now) {
    if (!state || state.over) return;
    spawn(now);
    state.targets = state.targets.filter((t) => {
      t.x += t.vx * 16; t.y += t.vy * 16;
      if (t.x < t.r || t.x > W - t.r) t.vx *= -1;
      if (t.y < t.r || t.y > H - t.r) t.vy *= -1;
      if (now - t.born >= t.ttl) {
        if (t.kind === "drone") { state.misses++; state.streak = 0; floater(t.x, t.y, "MISS", "#9fc3e0"); }
        return false;
      }
      return true;
    });
    state.particles = state.particles.filter((p) => {
      p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.life -= 0.03; return p.life > 0;
    });
    state.floaters = state.floaters.filter((f) => now - f.born < 800);
    draw(now);
    updateHud(now);
    if (now >= state.endsAt) return endGame();
    raf = requestAnimationFrame(tick);
  }

  function hit(x, y) {
    if (!state || state.over) return;
    const now = performance.now();
    // topmost target first
    for (let i = state.targets.length - 1; i >= 0; i--) {
      const t = state.targets[i];
      if (Math.hypot(x - t.x, y - t.y) <= t.r + 8) {
        state.targets.splice(i, 1);
        if (t.kind === "storm") {
          state.score = Math.max(0, state.score - CONFIG.stormPenalty);
          state.streak = 0; state.storms++; state.shakeUntil = now + 220;
          burst(t.x, t.y, "#8fa5bf"); floater(t.x, t.y, "−" + CONFIG.stormPenalty, "#ff8fa3");
        } else if (t.kind === "gold") {
          const pts = CONFIG.goldPoints * multiplierFor(state.streak);
          state.score += pts; state.golds++; state.endsAt += CONFIG.goldBonusMs;
          state.streak++; state.bestStreak = Math.max(state.bestStreak, state.streak);
          burst(t.x, t.y, "#ffd23e", 26); floater(t.x, t.y, "+" + pts + "  +2s", "#ffd23e");
        } else {
          const pts = dronePoints(now - t.born, t.ttl, state.streak);
          state.score += pts; state.hits++;
          state.streak++; state.bestStreak = Math.max(state.bestStreak, state.streak);
          burst(t.x, t.y, "#38c8ff"); floater(t.x, t.y, "+" + pts, "#bdeaff");
        }
        updateHud(now);
        return;
      }
    }
    // empty-sky click: small combo break, no score penalty (booth friendly)
    if (state.streak > 0) { state.streak = 0; floater(x, y, "COMBO LOST", "#9fc3e0"); }
  }

  function canvasPos(ev) {
    const rect = canvas.getBoundingClientRect();
    const src = ev.touches ? ev.touches[0] : ev;
    return {
      x: (src.clientX - rect.left) * (W / rect.width),
      y: (src.clientY - rect.top) * (H / rect.height),
    };
  }
  canvas.addEventListener("pointerdown", (ev) => { const p = canvasPos(ev); hit(p.x, p.y); });

  function startGame() {
    cancelAnimationFrame(raf);
    state = newGame(performance.now());
    els.overlay.hidden = true;
    els.panel.hidden = true;
    els.results.hidden = true;
    $("initials-form").hidden = false;
    updateHud(performance.now());
    raf = requestAnimationFrame(tick);
  }

  function endGame() {
    state.over = true;
    draw(performance.now());
    if (state.score > store.best()) store.saveBest(state.score);
    $("result-score").textContent = state.score.toLocaleString();
    $("result-stats").textContent =
      `${state.hits} drones popped · best streak ${state.bestStreak} · ` +
      `${state.golds} golden stars · ${state.storms} storm hits · ${state.misses} missed`;
    $("result-rank").textContent = "Rank: " + rankFor(state.score);
    els.results.hidden = false;
    els.panel.hidden = true;
    els.overlay.hidden = false;
    renderBoard();
    $("initials").focus();
    raf = requestAnimationFrame(ambient);
  }

  $("start-btn").addEventListener("click", startGame);
  $("again-btn").addEventListener("click", startGame);
  $("initials-form").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const name = ($("initials").value.trim().toUpperCase() || "ACE").slice(0, 3);
    const entry = { id: Date.now(), name, score: state.score };
    lastSavedId = entry.id;
    store.save(insertScore(store.load(), entry));
    $("initials-form").hidden = true;
    renderBoard();
  });

  // animated sky behind the menu / results overlay
  function ambient(now) {
    if (state && !state.over) return;
    drawSky(now);
    raf = requestAnimationFrame(ambient);
  }

  renderBoard();
  raf = requestAnimationFrame(ambient);
}
