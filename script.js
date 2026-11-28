(function () {
  const STORAGE = {
    theme: "jwlow_theme",
    themesSeen: "jwlow_themes_seen",
    muted: "jwlow_sfx_muted",
    best: "jwlow_mini_osu_best_v2",
    achievements: "jwlow_achievements"
  };

  // ---------- Web Audio Hitsounds ----------
  let audioCtx = null;
  let isMuted = localStorage.getItem(STORAGE.muted) === "true";
  const muteBtn = document.getElementById("muteBtn");

  function ensureAudio() {
    if (isMuted) return null;
    if (!audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) audioCtx = new AudioCtx();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(function () {});
    }
    return audioCtx;
  }

  function playHitSound(kind) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind === "300" ? "triangle" : "sine";
    const startFreq = kind === "300" ? 960 : kind === "100" ? 760 : 580;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.055);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);

    // Subtle crisp transient snap
    const bufferSize = Math.floor(ctx.sampleRate * 0.018);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const noiseGain = ctx.createGain();
    noise.buffer = buffer;
    filter.type = "highpass";
    filter.frequency.value = 1800;
    noiseGain.gain.setValueAtTime(0.12, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.02);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
  }

  function playMissSound() {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.14);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  function syncMuteUi() {
    if (!muteBtn) return;
    muteBtn.textContent = isMuted ? "🔇 SFX: OFF" : "🔊 SFX: ON";
    muteBtn.setAttribute("aria-pressed", String(isMuted));
  }

  if (muteBtn) {
    syncMuteUi();
    muteBtn.addEventListener("click", function () {
      isMuted = !isMuted;
      localStorage.setItem(STORAGE.muted, String(isMuted));
      syncMuteUi();
      if (!isMuted) playHitSound("300");
    });
  }

  // ---------- Achievements ----------
  const ACHIEVEMENTS = [
    { id: "combo_25", name: "Circle Clicker", desc: "Hit a 25x combo anywhere" },
    { id: "s_rank", name: "First S Rank", desc: "Get S or SS rank in Mini osu!" },
    { id: "stream_clear", name: "Stream Survivor", desc: "Clear Stream Practice at 85%+ acc" },
    { id: "speedrunner", name: "No Choke", desc: "Finish Insane mode with 0 misses" },
    { id: "theme_hopper", name: "Theme Hopper", desc: "Try all 3 color themes" },
    { id: "night_owl", name: "Night Owl", desc: "Visit between 12am and 5am" }
  ];

  let unlockedSet = new Set(JSON.parse(localStorage.getItem(STORAGE.achievements) || "[]"));
  const achListEl = document.getElementById("achievementsList");
  const achCountEl = document.getElementById("achCount");
  const achToastEl = document.getElementById("achToast");
  let toastTimer = 0;

  function renderAchievements() {
    if (!achListEl) return;
    achListEl.innerHTML = "";
    ACHIEVEMENTS.forEach(function (ach) {
      const card = document.createElement("div");
      card.className = "ach-badge" + (unlockedSet.has(ach.id) ? " unlocked" : "");
      const title = document.createElement("div");
      title.className = "ach-name";
      title.textContent = (unlockedSet.has(ach.id) ? "★ " : "○ ") + ach.name;
      const desc = document.createElement("div");
      desc.className = "ach-desc";
      desc.textContent = ach.desc;
      card.appendChild(title);
      card.appendChild(desc);
      achListEl.appendChild(card);
    });
    if (achCountEl) achCountEl.textContent = String(unlockedSet.size);
  }

  function unlockAchievement(id) {
    if (unlockedSet.has(id)) return;
    const item = ACHIEVEMENTS.find(function (a) { return a.id === id; });
    if (!item) return;
    unlockedSet.add(id);
    localStorage.setItem(STORAGE.achievements, JSON.stringify(Array.from(unlockedSet)));
    renderAchievements();

    if (achToastEl) {
      achToastEl.textContent = "Achievement Unlocked: " + item.name + "!";
      achToastEl.classList.add("show");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        achToastEl.classList.remove("show");
      }, 3000);
    }
  }

  renderAchievements();
  const hour = new Date().getHours();
  if (hour >= 0 && hour < 5) {
    unlockAchievement("night_owl");
  }

  // ---------- Theme Switcher ----------
  const themeButtons = document.querySelectorAll("[data-theme-target]");
  let themesSeen = new Set(JSON.parse(localStorage.getItem(STORAGE.themesSeen) || '["osu"]'));

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(STORAGE.theme, theme);
    themeButtons.forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-theme-target") === theme);
    });
    themesSeen.add(theme);
    localStorage.setItem(STORAGE.themesSeen, JSON.stringify(Array.from(themesSeen)));
    if (themesSeen.size >= 3) {
      unlockAchievement("theme_hopper");
    }
  }

  const savedTheme = localStorage.getItem(STORAGE.theme) || "osu";
  applyTheme(savedTheme);
  themeButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      applyTheme(btn.getAttribute("data-theme-target") || "osu");
    });
  });

  // ---------- Hero Quick-Tap Hit Circle ----------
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
    playHitSound("300");
    if (heroCombo >= 25) unlockAchievement("combo_25");
  }

  if (heroBtn) {
    heroBtn.addEventListener("click", tapHeroCircle);
  }

  // ---------- Mini osu! Playfield ----------
  const playfield = document.getElementById("playfield");
  const trailCanvas = document.getElementById("trailCanvas");
  const overlay = document.getElementById("playfieldOverlay");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlayDesc = document.getElementById("overlayDesc");
  const startBtn = document.getElementById("startGameBtn");
  const scoreEl = document.getElementById("gameScore");
  const timeEl = document.getElementById("gameTime");
  const bestEl = document.getElementById("gameBest");
  const keyZ = document.getElementById("keyZ");
  const keyX = document.getElementById("keyX");
  const modeButtons = document.querySelectorAll("[data-mode]");

  const MODES = {
    easy: { label: "Easy", roundMs: 20000, approachMs: 1450, spawnMs: 820, windowMs: 290, size: 64 },
    normal: { label: "Normal", roundMs: 20000, approachMs: 1100, spawnMs: 620, windowMs: 240, size: 58 },
    insane: { label: "Insane", roundMs: 20000, approachMs: 760, spawnMs: 410, windowMs: 195, size: 52 },
    stream: { label: "Stream Practice", roundMs: 16000, approachMs: 860, spawnMs: 175, windowMs: 225, size: 54 }
  };

  let currentMode = "normal";
  let bestScores = JSON.parse(localStorage.getItem(STORAGE.best) || "{}");
  function updateBestDisplay() {
    if (bestEl) bestEl.textContent = String(bestScores[currentMode] || 0);
  }
  updateBestDisplay();

  if (playfield && overlay && startBtn) {
    const trailCtx = trailCanvas ? trailCanvas.getContext("2d") : null;
    let trailPoints = [];
    let running = false;
    let rafId = 0;
    let roundStart = 0;
    let nextSpawnAt = 0;
    let circleSeq = 1;
    let comboColorAlt = false;
    let activeNodes = [];
    let pointer = { x: -999, y: -999, inside: false };
    let streamState = { x: 160, y: 150, angle: 0 };

    let score = 0;
    let combo = 0;
    let maxCombo = 0;
    let hits = { 300: 0, 100: 0, 50: 0, miss: 0 };

    function resizeTrailCanvas() {
      if (!trailCanvas) return;
      trailCanvas.width = playfield.clientWidth;
      trailCanvas.height = playfield.clientHeight;
    }

    resizeTrailCanvas();
    window.addEventListener("resize", resizeTrailCanvas);

    function drawTrail() {
      if (!trailCtx || !trailCanvas) return;
      trailCtx.clearRect(0, 0, trailCanvas.width, trailCanvas.height);
      if (trailPoints.length < 2) return;

      const styles = getComputedStyle(document.documentElement);
      const pink = styles.getPropertyValue("--pink").trim() || "#ff66aa";
      const cyan = styles.getPropertyValue("--cyan").trim() || "#38e8ff";

      for (let i = 1; i < trailPoints.length; i += 1) {
        const p0 = trailPoints[i - 1];
        const p1 = trailPoints[i];
        trailCtx.beginPath();
        trailCtx.moveTo(p0.x, p0.y);
        trailCtx.lineTo(p1.x, p1.y);
        trailCtx.lineCap = "round";
        trailCtx.lineWidth = Math.max(2, p1.life * 9);
        trailCtx.strokeStyle = i % 2 === 0 ? pink : cyan;
        trailCtx.globalAlpha = Math.max(0, p1.life * 0.72);
        trailCtx.stroke();
      }
      trailCtx.globalAlpha = 1;

      for (let i = trailPoints.length - 1; i >= 0; i -= 1) {
        trailPoints[i].life -= 0.06;
        if (trailPoints[i].life <= 0) trailPoints.splice(i, 1);
      }
    }

    function trailIdleLoop() {
      drawTrail();
      if (!running && trailPoints.length > 0) {
        requestAnimationFrame(trailIdleLoop);
      }
    }

    function getAccuracy() {
      const total = hits[300] + hits[100] + hits[50] + hits.miss;
      if (total === 0) return 100;
      const weighted = hits[300] * 300 + hits[100] * 100 + hits[50] * 50;
      return (weighted / (total * 300)) * 100;
    }

    function updateHud(now) {
      const cfg = MODES[currentMode];
      const acc = getAccuracy().toFixed(2) + "%";
      if (scoreEl) scoreEl.textContent = String(score).padStart(6, "0");
      if (comboEl) comboEl.textContent = combo + "x";
      if (accEl) accEl.textContent = acc;
      if (timeEl) {
        const remaining = Math.max(0, (cfg.roundMs - (now - roundStart)) / 1000);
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
      playMissSound();
      showJudgment(node.x, node.y, "MISS", "jmiss");
      removeNode(node);
    }

    function hitNode(node, now) {
      const delta = Math.abs(now - node.targetTime);
      let points = 50;
      let label = "50";
      let cls = "j50";
      let kind = "50";

      if (delta <= 100) {
        points = 300;
        label = "300";
        cls = "j300";
        kind = "300";
        hits[300] += 1;
      } else if (delta <= 180) {
        points = 100;
        label = "100";
        cls = "j100";
        kind = "100";
        hits[100] += 1;
      } else {
        hits[50] += 1;
      }

      combo += 1;
      if (combo > maxCombo) maxCombo = combo;
      if (combo >= 25) unlockAchievement("combo_25");
      score += points * (1 + Math.floor(combo / 10));
      playHitSound(kind);
      showJudgment(node.x, node.y, label, cls);
      removeNode(node);
      updateHud(now);
    }

    function nextSpawnCoords() {
      const width = playfield.clientWidth;
      const height = playfield.clientHeight;
      const pad = 44;

      if (currentMode !== "stream") {
        return {
          x: pad + Math.random() * Math.max(10, width - pad * 2),
          y: pad + Math.random() * Math.max(10, height - pad * 2)
        };
      }

      // Smooth flowing stream path with wall bounce
      streamState.angle += (Math.random() - 0.5) * 0.7;
      const step = 42;
      let nx = streamState.x + Math.cos(streamState.angle) * step;
      let ny = streamState.y + Math.sin(streamState.angle) * step;
      if (nx < pad || nx > width - pad) {
        streamState.angle = Math.PI - streamState.angle;
        nx = Math.min(width - pad, Math.max(pad, nx));
      }
      if (ny < pad || ny > height - pad) {
        streamState.angle = -streamState.angle;
        ny = Math.min(height - pad, Math.max(pad, ny));
      }
      streamState.x = nx;
      streamState.y = ny;
      return { x: nx, y: ny };
    }

    function spawnCircle(now) {
      const cfg = MODES[currentMode];
      const pos = nextSpawnCoords();

      if (circleSeq > 8) {
        circleSeq = 1;
        comboColorAlt = !comboColorAlt;
      }

      const nodeEl = document.createElement("div");
      nodeEl.className = "game-node" + (comboColorAlt ? " alt" : "");
      nodeEl.style.width = cfg.size + "px";
      nodeEl.style.height = cfg.size + "px";
      nodeEl.style.marginLeft = -(cfg.size / 2) + "px";
      nodeEl.style.marginTop = -(cfg.size / 2) + "px";
      nodeEl.style.left = pos.x + "px";
      nodeEl.style.top = pos.y + "px";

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
        x: pos.x,
        y: pos.y,
        radius: cfg.size / 2 + 6,
        spawnTime: now,
        targetTime: now + cfg.approachMs
      };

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
      for (let i = 0; i < activeNodes.length; i += 1) {
        const node = activeNodes[i];
        const dx = pointer.x - node.x;
        const dy = pointer.y - node.y;
        if (dx * dx + dy * dy <= node.radius * node.radius) {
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
      const grade = getGrade(acc);
      if (score > (bestScores[currentMode] || 0)) {
        bestScores[currentMode] = score;
        localStorage.setItem(STORAGE.best, JSON.stringify(bestScores));
        updateBestDisplay();
      }

      if (grade === "S" || grade === "SS") unlockAchievement("s_rank");
      if (currentMode === "stream" && acc >= 85) unlockAchievement("stream_clear");
      if (currentMode === "insane" && hits.miss === 0 && hits[300] + hits[100] + hits[50] > 0) {
        unlockAchievement("speedrunner");
      }

      if (timeEl) timeEl.textContent = "0.0s";
      overlayTitle.textContent = "RANK " + grade + " • " + score + " PTS";
      overlayDesc.textContent =
        MODES[currentMode].label + " • Max Combo: " + maxCombo + "x • Acc: " + acc.toFixed(2) +
        "% (" + hits[300] + "/" + hits[100] + "/" + hits[50] + "/" + hits.miss + ")";
      startBtn.textContent = "Retry Map";
      overlay.classList.remove("hidden");
    }

    function tick(now) {
      if (!running) return;
      const cfg = MODES[currentMode];

      drawTrail();

      if (now - roundStart >= cfg.roundMs) {
        finishGame();
        return;
      }

      if (now >= nextSpawnAt && now - roundStart < cfg.roundMs - 550) {
        spawnCircle(now);
        nextSpawnAt = now + cfg.spawnMs;
      }

      for (let i = activeNodes.length - 1; i >= 0; i -= 1) {
        const node = activeNodes[i];
        const progress = (now - node.spawnTime) / cfg.approachMs;
        if (now > node.targetTime + cfg.windowMs) {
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
      const cfg = MODES[currentMode];
      resizeTrailCanvas();
      activeNodes.slice().forEach(removeNode);
      score = 0;
      combo = 0;
      maxCombo = 0;
      circleSeq = 1;
      comboColorAlt = false;
      hits = { 300: 0, 100: 0, 50: 0, miss: 0 };
      streamState = {
        x: playfield.clientWidth / 2,
        y: playfield.clientHeight / 2,
        angle: Math.random() * Math.PI * 2
      };

      ensureAudio();
      roundStart = performance.now();
      nextSpawnAt = roundStart + 250;
      running = true;
      overlay.classList.add("hidden");
      updateHud(roundStart);
      rafId = requestAnimationFrame(tick);
    }

    modeButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (running) return;
        currentMode = btn.getAttribute("data-mode") || "normal";
        modeButtons.forEach(function (item) {
          item.classList.toggle("active", item === btn);
        });
        updateBestDisplay();
        const cfg = MODES[currentMode];
        if (timeEl) timeEl.textContent = (cfg.roundMs / 1000).toFixed(1) + "s";
        overlayTitle.textContent = cfg.label.toUpperCase() + " MODE";
        overlayDesc.textContent = (cfg.roundMs / 1000) + "s round • Mouse + Z/X or Tap";
      });
    });

    startBtn.addEventListener("click", startGame);

    playfield.addEventListener("pointermove", function (e) {
      const rect = playfield.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.inside = true;
      const wasEmpty = trailPoints.length === 0;
      trailPoints.push({ x: pointer.x, y: pointer.y, life: 1 });
      if (trailPoints.length > 26) trailPoints.shift();
      if (!running && wasEmpty) requestAnimationFrame(trailIdleLoop);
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
  }

  // ---------- Auto-updating GitHub Projects ----------
  const projectsListEl = document.getElementById("projectsList");

  function renderProjectFallback(message) {
    if (!projectsListEl) return;
    projectsListEl.innerHTML = "";
    const link = document.createElement("a");
    link.className = "project-card";
    link.href = "https://github.com/JWlow0888?tab=repositories";
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    const title = document.createElement("div");
    title.className = "project-name";
    title.textContent = "View Repositories on GitHub";
    const desc = document.createElement("div");
    desc.className = "project-desc";
    desc.textContent = message;

    link.appendChild(title);
    link.appendChild(desc);
    projectsListEl.appendChild(link);
  }

  if (projectsListEl) {
    fetch("https://api.github.com/users/JWlow0888/repos?sort=updated&per_page=6")
      .then(function (res) {
        if (!res.ok) throw new Error("GitHub API status " + res.status);
        return res.json();
      })
      .then(function (repos) {
        if (!Array.isArray(repos) || repos.length === 0) {
          renderProjectFallback("No public repositories found yet.");
          return;
        }
        projectsListEl.innerHTML = "";
        repos.forEach(function (repo) {
          const card = document.createElement("a");
          card.className = "project-card";
          card.href = repo.html_url;
          card.target = "_blank";
          card.rel = "noopener noreferrer";

          const top = document.createElement("div");
          const name = document.createElement("div");
          name.className = "project-name";
          name.textContent = repo.name;
          const desc = document.createElement("div");
          desc.className = "project-desc";
          desc.textContent = repo.description || "Personal or coursework repository.";
          top.appendChild(name);
          top.appendChild(desc);

          const meta = document.createElement("div");
          meta.className = "project-meta";
          const lang = document.createElement("span");
          lang.textContent = repo.language || "HTML / Docs";
          const stars = document.createElement("span");
          stars.textContent = "★ " + (repo.stargazers_count || 0);
          meta.appendChild(lang);
          meta.appendChild(stars);

          card.appendChild(top);
          card.appendChild(meta);
          projectsListEl.appendChild(card);
        });
      })
      .catch(function () {
        renderProjectFallback("Could not reach GitHub right now — click to view all repos directly.");
      });
  }
})();
