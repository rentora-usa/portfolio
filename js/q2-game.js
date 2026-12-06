/* =========================================================
   SYNTAX INVADERS — the Quarter 2 boss fight
   A small arcade shooter drawn on a canvas. Each round shows a
   question; four word-blocks drift down; shoot the right one.

   Questions live in js/q2-questions.js.
   Needs js/game.js loaded first (shared save file and sound).
   ========================================================= */

(function () {
  "use strict";

  var canvas = document.getElementById("g-canvas");
  if (!canvas || !canvas.getContext) return;

  var ctx = canvas.getContext("2d");
  var W = canvas.width;
  var H = canvas.height;

  /* ---------- settings and data ------------------------------------------ */

  var CFG = window.Q2_CONFIG || {};
  var BANK = (window.Q2_QUESTIONS || []).filter(function (q) {
    return q && q.q && q.right && q.wrong && q.wrong.length > 0;
  });
  var TOTAL = Math.min(CFG.rounds || 10, BANK.length);
  var MAX_LIVES = CFG.lives || 5;
  var BOSS_ID = "q2-boss";

  var EQ = window.EQ || {
    isDone: function () { return false; },
    setDone: function () {},
    get: function () { return undefined; },
    set: function () {},
    blip: function () {}
  };

  function $(id) { return document.getElementById(id); }
  var elPrompt = $("g-prompt");
  var elFeedback = $("g-feedback");
  var elOverlay = $("g-overlay");
  var elTitle = $("g-ov-title");
  var elText = $("g-ov-text");
  var elList = $("g-ov-list");
  var elStart = $("g-start");
  var elStatus = $("g-status");
  var elLive = $("g-live");

  var reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  var C = {
    night: "#0e0b28", cyan: "#47e0d4", pink: "#ff4f8b", gold: "#ffcb3d",
    leaf: "#5ede6c", paper: "#f2f0ff", muted: "#a79ddb", stone: "#3b2f6e",
    ink: "#16123a", heartOff: "#2b2160"
  };
  var ALIEN_COLORS = [C.cyan, C.gold, C.leaf, "#b78cff", "#ff9f5a"];

  var HUD_H = 44;
  var START_Y = 58;
  var DANGER = H - 108;
  var UI_FONT = '"Press Start 2P", monospace';
  var WORD_FONT = 'VT323, "Courier New", monospace';

  /* ---------- pixel sprites ---------------------------------------------- */

  var SHIP = [
    "....#....",
    "...###...",
    "...###...",
    ".#######.",
    "#########",
    "#########",
    "##.#.#.##"
  ];

  var HEART = [
    ".##.##.",
    "#######",
    "#######",
    ".#####.",
    "..###..",
    "...#..."
  ];

  function drawSprite(rows, x, y, s, color) {
    ctx.fillStyle = color;
    for (var r = 0; r < rows.length; r++) {
      for (var c = 0; c < rows[r].length; c++) {
        if (rows[r].charAt(c) === "#") ctx.fillRect(x + c * s, y + r * s, s, s);
      }
    }
  }

  /* ---------- helpers ----------------------------------------------------- */

  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function pad6(n) { return String(n).padStart(6, "0"); }

  function shuffle(list) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function overlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function tone(freq, ms) { EQ.blip(freq, ms); }

  var fx = {
    shoot: function () { tone(900, 40); },
    boom: function () { tone(220, 110); },
    good: function () { tone(660, 90); setTimeout(function () { tone(990, 170); }, 90); },
    bad: function () { tone(150, 220); },
    hurt: function () { tone(110, 280); },
    win: function () {
      [523, 659, 784, 1046].forEach(function (f, i) {
        setTimeout(function () { tone(f, 150); }, i * 130);
      });
    }
  };

  /* ---------- text layout for the word-blocks ----------------------------- */

  function wrapLines(text, maxW) {
    var words = text.split(" ");
    var lines = [];
    var cur = "";
    words.forEach(function (w) {
      var test = cur ? cur + " " + w : w;
      if (!cur || ctx.measureText(test).width <= maxW) {
        cur = test;
      } else {
        lines.push(cur);
        cur = w;
      }
    });
    if (cur) lines.push(cur);
    return lines;
  }

  // Try big type first and shrink until the text fits in two lines
  // and no single line is wider than the block.
  function layoutText(text, maxW) {
    var sizes = [22, 19, 16, 14, 12];
    var lines;
    for (var i = 0; i < sizes.length; i++) {
      ctx.font = sizes[i] + "px " + WORD_FONT;
      lines = wrapLines(text, maxW);
      var widest = 0;
      for (var j = 0; j < lines.length; j++) {
        widest = Math.max(widest, ctx.measureText(lines[j]).width);
      }
      if ((lines.length <= 2 && widest <= maxW) || i === sizes.length - 1) {
        return { size: sizes[i], lines: lines };
      }
    }
  }

  /* ---------- game state --------------------------------------------------- */

  var state = "title";          // title, ready, playing, between, paused, over, won
  var resumeTo = "playing";
  var deck = [];
  var item = null;
  var roundNo = 0;
  var isBoss = false;
  var lives = MAX_LIVES;
  var score = 0;
  var hi = Number(EQ.get("q2hi")) || 0;
  var missed = [];

  var aliens = [];
  var ox = 0, odir = 1, slack = 0, gy = START_Y;
  var pBullets = [], eBullets = [], parts = [];
  var ship = { x: W / 2 - 18, y: H - 60, w: 36, h: 28, inv: 0 };
  var shootCd = 0, eShootT = 2, readyT = 0, endT = 0, tAnim = 0;
  var keys = { left: false, right: false, fire: false };
  var tapFire = false;   // remembers a quick tap that ends before the next frame

  var stars = [];
  for (var s = 0; s < 46; s++) {
    stars.push({ x: Math.random() * W, y: Math.random() * H, s: Math.random() < 0.2 ? 3 : 2, sp: rand(8, 34) });
  }

  /* ---------- page text ----------------------------------------------------- */

  function announce(msg) { if (elLive) elLive.textContent = msg; }

  function setFeedback(kind, msg) {
    if (!elFeedback) return;
    elFeedback.setAttribute("data-kind", kind || "");
    elFeedback.textContent = msg || "";
    if (msg) announce(msg);
  }

  function paintStatus() {
    if (!elStatus) return;
    elStatus.textContent = EQ.isDone(BOSS_ID) ? "Cleared" : "Not cleared yet";
  }

  function showOverlay(title, text, items, label) {
    elTitle.textContent = title;
    elText.textContent = text;
    elList.innerHTML = "";
    if (items && items.length) {
      items.forEach(function (q) {
        var li = document.createElement("li");
        var b = document.createElement("b");
        b.textContent = q.right;
        li.appendChild(b);
        li.appendChild(document.createTextNode(" — " + q.q));
        elList.appendChild(li);
      });
      elList.hidden = false;
    } else {
      elList.hidden = true;
    }
    elStart.textContent = label;
    elOverlay.hidden = false;
  }

  function hideOverlay() { elOverlay.hidden = true; }

  /* ---------- run flow ------------------------------------------------------- */

  function startGame() {
    if (!TOTAL) return;
    deck = shuffle(BANK).slice(0, TOTAL);
    roundNo = 0;
    lives = MAX_LIVES;
    score = 0;
    missed = [];
    aliens = [];
    pBullets = []; eBullets = []; parts = [];
    ship.x = W / 2 - ship.w / 2;
    ship.inv = 0;
    hideOverlay();

    // Bring the prompt and the screen into view together, so the
    // question is never hidden behind the sticky header while playing.
    var arcade = $("arcade");
    if (arcade && arcade.scrollIntoView) arcade.scrollIntoView({ block: "start" });

    try { canvas.focus({ preventScroll: true }); } catch (e) { canvas.focus(); }
    nextRound();
  }

  function nextRound() {
    if (roundNo >= deck.length) { win(); return; }

    item = deck[roundNo];
    roundNo++;
    isBoss = deck.length > 1 && roundNo === deck.length;

    var opts = [{ text: item.right, ok: true }].concat(
      item.wrong.slice(0, 4).map(function (t) { return { text: t, ok: false }; })
    );
    opts = shuffle(opts);

    var n = opts.length;
    var gap = 10;
    var bw = Math.min(96, Math.floor((W - 28 - (n - 1) * gap) / n));
    var total = n * bw + (n - 1) * gap;
    var left = (W - total) / 2;
    var colors = shuffle(ALIEN_COLORS);

    aliens = opts.map(function (o, i) {
      var lay = layoutText(o.text, bw - 14);
      return {
        x: left + i * (bw + gap), w: bw, h: 52,
        text: o.text, ok: o.ok, alive: true,
        color: colors[i % colors.length],
        size: lay.size, lines: lay.lines
      };
    });

    slack = Math.max(0, left - 8);
    ox = 0; odir = 1; gy = START_Y;
    pBullets = []; eBullets = [];
    shootCd = 0.2; eShootT = 2;

    elPrompt.textContent = item.q;
    setFeedback("", "");
    announce("Round " + roundNo + " of " + deck.length + (isBoss ? ", boss round" : "") + ". " + item.q);

    state = "ready";
    readyT = 1.3;
  }

  function explodeAll() {
    aliens.forEach(function (o) {
      if (o.alive) {
        o.alive = false;
        boom(o.x + ox + o.w / 2, gy + o.h / 2, o.color, 8);
      }
    });
    eBullets = []; pBullets = [];
  }

  function noteMissed() {
    if (missed.indexOf(item) < 0) missed.push(item);
  }

  function correct(a) {
    var frac = clamp(1 - (gy - START_Y) / (DANGER - a.h - START_Y), 0, 1);
    var pts = 100 + Math.round(frac * 100);
    score += pts;
    explodeAll();
    setFeedback("good", "Correct: " + item.right + ". " + (item.why || "") + " +" + pts);
    fx.good();
    state = "between";
    endT = 2.4;
  }

  function wrong(a) {
    lives--;
    noteMissed();
    fx.bad();
    setFeedback("bad", "Not quite: “" + a.text + "” isn’t it. Keep looking.");
    if (lives <= 0) gameOver();
  }

  function tooSlow() {
    lives--;
    noteMissed();
    fx.hurt();
    explodeAll();
    setFeedback("bad", "Too slow. The answer was “" + item.right + ".” " + (item.why || ""));
    if (lives <= 0) { gameOver(); return; }
    state = "between";
    endT = 2.8;
  }

  function hurtPlayer() {
    lives--;
    ship.inv = 1.5;
    boom(ship.x + ship.w / 2, ship.y + ship.h / 2, C.pink, 14);
    fx.hurt();
    if (lives <= 0) gameOver();
  }

  function saveHi() {
    if (score > hi) { hi = score; EQ.set("q2hi", hi); }
  }

  function gameOver() {
    state = "over";
    saveHi();
    showOverlay(
      "Game over",
      "You reached round " + roundNo + " of " + deck.length + ". Score " + pad6(score) + ". Study these, then try again:",
      missed, "Try again"
    );
    announce("Game over. Score " + score + ".");
    elStart.focus();
  }

  function win() {
    state = "won";
    saveHi();
    EQ.setDone(BOSS_ID, true);
    paintStatus();
    elPrompt.textContent = "Boss cleared.";
    setFeedback("good", "");
    showOverlay(
      "Boss cleared",
      "Score " + pad6(score) + ". " + (missed.length ? "These are worth another look:" : "Perfect run, no misses."),
      missed, "Play again"
    );
    announce("Boss cleared. Score " + score + ".");
    fx.win();
    elStart.focus();
  }

  function pause() {
    if (state !== "playing" && state !== "ready" && state !== "between") return;
    resumeTo = state;
    state = "paused";
    keys.left = keys.right = keys.fire = false;
    showOverlay("Paused", "Press P or Escape to keep going.", null, "Resume");
    elStart.focus();
  }

  function resume() {
    if (state !== "paused") return;
    hideOverlay();
    state = resumeTo;
    try { canvas.focus({ preventScroll: true }); } catch (e) { canvas.focus(); }
  }

  /* ---------- particles ----------------------------------------------------- */

  function boom(x, y, color, n) {
    if (reduced) n = Math.ceil(n / 3);
    fx.boom();
    for (var i = 0; i < n; i++) {
      parts.push({ x: x, y: y, vx: rand(-110, 110), vy: rand(-140, 20), t: rand(0.35, 0.7), c: color });
    }
  }

  /* ---------- update --------------------------------------------------------- */

  function moveShip(dt) {
    if (keys.left) ship.x -= 260 * dt;
    if (keys.right) ship.x += 260 * dt;
    ship.x = clamp(ship.x, 6, W - ship.w - 6);
  }

  function update(dt) {
    tAnim += dt;
    var i, j;

    if (!reduced) {
      for (i = 0; i < stars.length; i++) {
        stars[i].y += stars[i].sp * dt;
        if (stars[i].y > H) { stars[i].y = 0; stars[i].x = Math.random() * W; }
      }
    }

    for (i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.t -= dt;
      if (p.t <= 0) parts.splice(i, 1);
    }

    if (state !== "ready" && state !== "playing" && state !== "between") return;

    moveShip(dt);
    if (ship.inv > 0) ship.inv -= dt;
    shootCd -= dt;

    if (state === "ready") {
      readyT -= dt;
      if (readyT <= 0) state = "playing";
      return;
    }

    if (state === "between") {
      endT -= dt;
      if (endT <= 0) nextRound();
      return;
    }

    /* ----- playing ----- */

    if ((keys.fire || tapFire) && shootCd <= 0 && pBullets.length < 3) {
      pBullets.push({ x: ship.x + ship.w / 2 - 2, y: ship.y - 10, w: 4, h: 12 });
      shootCd = 0.28;
      fx.shoot();
    }
    tapFire = false;

    var spd = (22 + (roundNo - 1) * 2.4) * (isBoss ? 1.2 : 1);
    gy += spd * dt;
    ox += odir * 34 * dt;
    if (ox > slack) { ox = slack; odir = -1; }
    else if (ox < -slack) { ox = -slack; odir = 1; }

    // player bullets
    for (i = pBullets.length - 1; i >= 0; i--) {
      var b = pBullets[i];
      b.y -= 520 * dt;
      if (b.y + b.h < HUD_H) { pBullets.splice(i, 1); continue; }

      var hit = null;
      for (j = 0; j < aliens.length; j++) {
        var a = aliens[j];
        if (!a.alive) continue;
        if (overlap(b, { x: a.x + ox, y: gy, w: a.w, h: a.h })) { hit = a; break; }
      }
      if (hit) {
        pBullets.splice(i, 1);
        hit.alive = false;
        boom(hit.x + ox + hit.w / 2, gy + hit.h / 2, hit.color, 14);
        if (hit.ok) correct(hit); else wrong(hit);
        if (state !== "playing") return;
      }
    }

    // enemy fire
    eShootT -= dt;
    if (eShootT <= 0) {
      var shooters = aliens.filter(function (o) { return o.alive; });
      if (shooters.length) {
        var sh = shooters[Math.floor(Math.random() * shooters.length)];
        eBullets.push({ x: sh.x + ox + sh.w / 2 - 2, y: gy + sh.h + 8, w: 4, h: 12 });
      }
      eShootT = rand(1.1, 2.2) * (isBoss ? 0.7 : 1) * Math.max(0.55, 1 - roundNo * 0.04);
    }

    for (i = eBullets.length - 1; i >= 0; i--) {
      var e = eBullets[i];
      e.y += (150 + roundNo * 5) * dt;
      if (e.y > H) { eBullets.splice(i, 1); continue; }
      if (ship.inv <= 0 && overlap(e, ship)) {
        eBullets.splice(i, 1);
        hurtPlayer();
        if (state !== "playing") return;
      }
    }

    // the right answer reached the danger line
    for (j = 0; j < aliens.length; j++) {
      if (aliens[j].ok && aliens[j].alive && gy + aliens[j].h >= DANGER) {
        tooSlow();
        return;
      }
    }
  }

  /* ---------- draw ------------------------------------------------------------ */

  function drawAlien(a) {
    var x = Math.round(a.x + ox);
    var y = Math.round(gy);
    var legShift = Math.floor(tAnim * 2) % 2 ? 4 : 0;

    ctx.fillStyle = a.color;
    ctx.fillRect(x + 4, y, a.w - 8, a.h);
    ctx.fillRect(x, y + 4, a.w, a.h - 8);
    ctx.fillRect(x + 14, y - 8, 4, 8);
    ctx.fillRect(x + a.w - 18, y - 8, 4, 8);
    ctx.fillRect(x + 10 + legShift, y + a.h, 6, 6);
    ctx.fillRect(x + a.w - 16 - legShift, y + a.h, 6, 6);

    ctx.fillStyle = "rgba(0,0,0,.22)";
    ctx.fillRect(x + 4, y + a.h - 4, a.w - 8, 4);

    ctx.fillStyle = C.ink;
    ctx.font = a.size + "px " + WORD_FONT;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    var lh = a.size + 2;
    var y0 = y + a.h / 2 - ((a.lines.length - 1) * lh) / 2;
    for (var i = 0; i < a.lines.length; i++) {
      ctx.fillText(a.lines[i], x + a.w / 2, y0 + i * lh);
    }
  }

  function drawHud() {
    ctx.fillStyle = C.night;
    ctx.fillRect(0, 0, W, HUD_H);
    ctx.fillStyle = C.stone;
    ctx.fillRect(0, HUD_H - 4, W, 4);

    for (var i = 0; i < MAX_LIVES; i++) {
      drawSprite(HEART, 8 + i * 24, 10, 3, i < lives ? C.pink : C.heartOff);
    }

    ctx.textBaseline = "top";
    ctx.textAlign = "center";
    ctx.fillStyle = C.paper;
    ctx.font = "10px " + UI_FONT;
    ctx.fillText("ROUND " + roundNo + "/" + (deck.length || TOTAL), W / 2 + 20, 12);

    ctx.textAlign = "right";
    ctx.fillStyle = C.gold;
    ctx.fillText(pad6(score), W - 10, 8);
    ctx.fillStyle = C.muted;
    ctx.font = "8px " + UI_FONT;
    ctx.fillText("HI " + pad6(hi), W - 10, 25);
  }

  function draw() {
    var i;
    ctx.fillStyle = C.night;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = C.muted;
    for (i = 0; i < stars.length; i++) {
      ctx.globalAlpha = stars[i].s === 3 ? 0.9 : 0.45;
      ctx.fillRect(Math.round(stars[i].x), Math.round(stars[i].y), stars[i].s, stars[i].s);
    }
    ctx.globalAlpha = 1;

    // danger line
    ctx.fillStyle = C.pink;
    for (i = 0; i < W; i += 24) ctx.fillRect(i, DANGER, 12, 3);

    for (i = 0; i < aliens.length; i++) if (aliens[i].alive) drawAlien(aliens[i]);

    ctx.fillStyle = C.gold;
    for (i = 0; i < pBullets.length; i++) ctx.fillRect(Math.round(pBullets[i].x), Math.round(pBullets[i].y), 4, 12);
    ctx.fillStyle = C.pink;
    for (i = 0; i < eBullets.length; i++) ctx.fillRect(Math.round(eBullets[i].x), Math.round(eBullets[i].y), 4, 12);

    var blink = ship.inv > 0 && Math.floor(tAnim * 14) % 2 === 0;
    if (!blink) drawSprite(SHIP, Math.round(ship.x), Math.round(ship.y), 4, C.cyan);

    for (i = 0; i < parts.length; i++) {
      ctx.fillStyle = parts[i].c;
      ctx.fillRect(Math.round(parts[i].x), Math.round(parts[i].y), 4, 4);
    }

    drawHud();

    if (state === "ready") {
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (reduced || Math.floor(tAnim * 6) % 2 === 0) {
        ctx.fillStyle = C.gold;
        ctx.font = "18px " + UI_FONT;
        ctx.fillText(isBoss ? "BOSS ROUND" : "ROUND " + roundNo, W / 2, 300);
      }
      ctx.fillStyle = C.paper;
      ctx.font = "10px " + UI_FONT;
      ctx.fillText("Shoot the right word", W / 2, 336);
    }
  }

  /* ---------- loop --------------------------------------------------------------- */

  var last = 0;
  function frame(ts) {
    var dt = Math.min(0.05, (ts - last) / 1000 || 0);
    last = ts;
    update(dt);
    draw();
    window.requestAnimationFrame(frame);
  }

  /* ---------- input --------------------------------------------------------------- */

  var KEYMAP = {
    ArrowLeft: "left", KeyA: "left",
    ArrowRight: "right", KeyD: "right",
    Space: "fire", ArrowUp: "fire", KeyW: "fire"
  };

  function isLive() { return state === "playing" || state === "ready" || state === "between"; }

  document.addEventListener("keydown", function (e) {
    if (e.code === "KeyP" || e.code === "Escape") {
      if (isLive()) { pause(); }
      else if (state === "paused") { resume(); }
      return;
    }
    var k = KEYMAP[e.code];
    if (k && isLive()) {
      e.preventDefault();
      keys[k] = true;
      if (k === "fire" && !e.repeat && state === "playing") tapFire = true;
    }
  });

  document.addEventListener("keyup", function (e) {
    var k = KEYMAP[e.code];
    if (k) keys[k] = false;
  });

  window.addEventListener("blur", function () {
    keys.left = keys.right = keys.fire = false;
    if (isLive()) pause();
  });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden && isLive()) pause();
  });

  Array.prototype.forEach.call(document.querySelectorAll("[data-pad]"), function (btn) {
    var name = btn.getAttribute("data-pad");
    function down(e) {
      e.preventDefault();
      if (isLive()) keys[name] = true;
      if (name === "fire" && state === "playing") tapFire = true;
      try { btn.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ }
    }
    function up() { keys[name] = false; }
    btn.addEventListener("pointerdown", down);
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointercancel", up);
    btn.addEventListener("lostpointercapture", up);
    btn.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  });

  elStart.addEventListener("click", function () {
    if (state === "paused") resume(); else startGame();
  });

  /* ---------- boot ----------------------------------------------------------------- */

  if (document.fonts && document.fonts.load) {
    document.fonts.load("10px " + UI_FONT);
    document.fonts.load("20px VT323");
  }

  paintStatus();

  if (!TOTAL) {
    elText.textContent = "No questions loaded yet. Add some in js/q2-questions.js.";
    elStart.disabled = true;
  }

  window.requestAnimationFrame(frame);
})();
