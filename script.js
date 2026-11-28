(function () {
  // Hero quick-tap hit circle
  const heroBtn = document.getElementById("hitBtn");
  const comboEl = document.getElementById("combo");
  const accEl = document.getElementById("acc");
  const judgeEl = document.getElementById("judgeText");

  const heroJudgments = ["300!", "300!", "MAX 300!", "GEKI!"];
  let heroCombo = 0;
  let heroNum = 1;

  function tapHeroCircle() {
    if (!heroBtn || !comboEl || !judgeEl) return;
    heroCombo += 1;
    heroNum = (heroNum % 4) + 1;
    heroBtn.textContent = String(heroNum);
    comboEl.textContent = heroCombo + "x";
    judgeEl.textContent = heroJudgments[heroCombo % heroJudgments.length];
    heroBtn.classList.remove("hit");
    void heroBtn.offsetWidth;
    heroBtn.classList.add("hit");
  }

  if (heroBtn) {
    heroBtn.addEventListener("click", tapHeroCircle);
  }

  // Mini osu! playfield
  const playfield = document.getElementById("playfield");
  const overlay = document.getElementById("playfieldOverlay");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlayDesc = document.getElementById("overlayDesc");
  const startBtn = document.getElementById("startGameBtn");
  const scoreEl = document.getElementById("gameScore");
  const timeEl = document.getElementById("gameTime");
  const bestEl = document.getElementById("gameBest");
  const keyZ = document.getElementById("keyZ");
  const keyX = document.getElementById("keyX");

  if (!playfield || !overlay || !startBtn) return;

  const ROUND_MS = 20000;
  const APPROACH_MS = 1150;
  const HIT_WINDOW_MS = 240;
  const SPAWN_INTERVAL_MS = 650;
  const CIRCLE_RADIUS = 34;
  const BEST_KEY = "jwlow_mini_osu_best";

  let bestScore = Number(localStorage.getItem(BEST_KEY) || 0);
  if (bestEl) bestEl.textContent = String(bestScore);

  let running = false;
  let rafId = 0;
  let roundStart = 0;
  let nextSpawnAt = 0;
  let circleSeq = 1;
  let comboColorAlt = false;
  let activeNodes = [];
  let pointer = { x: -999, y: -999, inside: false };

  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let hits = { 300: 0, 100: 0, 50: 0, miss: 0 };

  function getAccuracy() {
    const total = hits[300] + hits[100] + hits[50] + hits.miss;
    if (total === 0) return 100;
    const weighted = hits[300] * 300 + hits[100] * 100 + hits[50] * 50;
    return (weighted / (total * 300)) * 100;
  }

  function updateHud(now) {
    const acc = getAccuracy().toFixed(2) + "%";
    if (scoreEl) scoreEl.textContent = String(score).padStart(6, "0");
    if (comboEl) comboEl.textContent = combo + "x";
    if (accEl) accEl.textContent = acc;
    if (timeEl) {
      const remaining = Math.max(0, (ROUND_MS - (now - roundStart)) / 1000);
      timeEl.textContent = remaining.toFixed(1) + "s";
    }
  }

  function showJudgment(x, y, label, cls) {
    const tag = document.createElement("div");
    tag.className = "game-judge " + cls;
    tag.style.left = x + "px";
    tag.style.top = y + "px";
    tag.textContent = label;
    playfield.appendChild(tag);
    setTimeout(function () {
      tag.remove();
    }, 560);
  }

  function removeNode(node) {
    node.el.remove();
    activeNodes = activeNodes.filter(function (item) {
      return item !== node;
    });
  }

  function registerMiss(node) {
    combo = 0;
    hits.miss += 1;
    showJudgment(node.x, node.y, "MISS", "jmiss");
    removeNode(node);
  }

  function hitNode(node, now) {
    const delta = Math.abs(now - node.targetTime);
    let points = 50;
    let label = "50";
    let cls = "j50";

    if (delta <= 95) {
      points = 300;
      label = "300";
      cls = "j300";
      hits[300] += 1;
    } else if (delta <= 175) {
      points = 100;
      label = "100";
      cls = "j100";
      hits[100] += 1;
    } else {
      hits[50] += 1;
    }

    combo += 1;
    if (combo > maxCombo) maxCombo = combo;
    score += points * (1 + Math.floor(combo / 10));
    showJudgment(node.x, node.y, label, cls);
    removeNode(node);
    updateHud(now);
  }

  function spawnCircle(now) {
    const width = playfield.clientWidth;
    const height = playfield.clientHeight;
    const pad = 44;
    const x = pad + Math.random() * Math.max(10, width - pad * 2);
    const y = pad + Math.random() * Math.max(10, height - pad * 2);

    if (circleSeq > 8) {
      circleSeq = 1;
      comboColorAlt = !comboColorAlt;
    }

    const nodeEl = document.createElement("div");
    nodeEl.className = "game-node" + (comboColorAlt ? " alt" : "");
    nodeEl.style.left = x + "px";
    nodeEl.style.top = y + "px";

    const approachEl = document.createElement("div");
    approachEl.className = "game-approach";

    const circleEl = document.createElement("div");
    circleEl.className = "game-circle";
    circleEl.textContent = String(circleSeq);

    nodeEl.appendChild(approachEl);
    nodeEl.appendChild(circleEl);

    const node = {
      el: nodeEl,
      approachEl: approachEl,
      x: x,
      y: y,
      spawnTime: now,
      targetTime: now + APPROACH_MS
    };

    // Direct click / mobile touch support
    nodeEl.addEventListener("pointerdown", function (e) {
      if (!running) return;
      e.stopPropagation();
      hitNode(node, performance.now());
    });

    playfield.appendChild(nodeEl);
    activeNodes.push(node);
    circleSeq += 1;
  }

  function tryKeyboardHit(now) {
    if (!running || !pointer.inside) return;
    // Hit the earliest spawned circle under the cursor
    for (let i = 0; i < activeNodes.length; i += 1) {
      const node = activeNodes[i];
      const dx = pointer.x - node.x;
      const dy = pointer.y - node.y;
      if (dx * dx + dy * dy <= CIRCLE_RADIUS * CIRCLE_RADIUS) {
        hitNode(node, now);
        return;
      }
    }
  }

  function getGrade(acc) {
    if (acc === 100 && hits.miss === 0) return "SS";
    if (acc >= 95) return "S";
    if (acc >= 85) return "A";
    if (acc >= 70) return "B";
    return "C";
  }

  function finishGame() {
    running = false;
    cancelAnimationFrame(rafId);
    activeNodes.slice().forEach(removeNode);

    const acc = getAccuracy();
    if (score > bestScore) {
      bestScore = score;
      localStorage.setItem(BEST_KEY, String(bestScore));
      if (bestEl) bestEl.textContent = String(bestScore);
    }

    if (timeEl) timeEl.textContent = "0.0s";
    overlayTitle.textContent = "RANK " + getGrade(acc) + " • " + score + " PTS";
    overlayDesc.textContent =
      "Max Combo: " + maxCombo + "x • Acc: " + acc.toFixed(2) + "% • " +
      hits[300] + "/" + hits[100] + "/" + hits[50] + "/" + hits.miss;
    startBtn.textContent = "Retry Map";
    overlay.classList.remove("hidden");
  }

  function tick(now) {
    if (!running) return;

    if (now - roundStart >= ROUND_MS) {
      finishGame();
      return;
    }

    if (now >= nextSpawnAt && now - roundStart < ROUND_MS - 650) {
      spawnCircle(now);
      nextSpawnAt = now + SPAWN_INTERVAL_MS;
    }

    for (let i = activeNodes.length - 1; i >= 0; i -= 1) {
      const node = activeNodes[i];
      const progress = (now - node.spawnTime) / APPROACH_MS;
      if (now > node.targetTime + HIT_WINDOW_MS) {
        registerMiss(node);
      } else {
        const scale = Math.max(0.88, 2.05 - progress * 1.05);
        node.approachEl.style.transform = "scale(" + scale.toFixed(3) + ")";
      }
    }

    updateHud(now);
    rafId = requestAnimationFrame(tick);
  }

  function startGame() {
    activeNodes.slice().forEach(removeNode);
    score = 0;
    combo = 0;
    maxCombo = 0;
    circleSeq = 1;
    comboColorAlt = false;
    hits = { 300: 0, 100: 0, 50: 0, miss: 0 };

    roundStart = performance.now();
    nextSpawnAt = roundStart + 250;
    running = true;
    overlay.classList.add("hidden");
    updateHud(roundStart);
    rafId = requestAnimationFrame(tick);
  }

  startBtn.addEventListener("click", startGame);

  playfield.addEventListener("pointermove", function (e) {
    const rect = playfield.getBoundingClientRect();
    pointer.x = e.clientX - rect.left;
    pointer.y = e.clientY - rect.top;
    pointer.inside = true;
  });

  playfield.addEventListener("pointerleave", function () {
    pointer.inside = false;
  });

  function flashKey(el, pressed) {
    if (!el) return;
    el.classList.toggle("active", pressed);
  }

  window.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;

    const key = e.key.toLowerCase();
    if (key !== "z" && key !== "x") return;

    flashKey(key === "z" ? keyZ : keyX, true);
    if (running) {
      tryKeyboardHit(performance.now());
    } else {
      tapHeroCircle();
    }
  });

  window.addEventListener("keyup", function (e) {
    const key = e.key.toLowerCase();
    if (key === "z") flashKey(keyZ, false);
    if (key === "x") flashKey(keyX, false);
  });
})();
