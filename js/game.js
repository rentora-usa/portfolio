/* =========================================================
   ENGLISH QUEST — game logic (v2, Quarter 2 added)
   Handles: the save file, XP, stage completion, level
   unlocking, and the optional sound effects.

   The three blocks marked CONFIG are the only things you
   normally need to edit.
   ========================================================= */

(function () {
  "use strict";

  /* ---------- CONFIG 1: stages in each quarter ---------------------------
     Every id must match a data-stage="..." value on that quarter's page.
     The XP bar and the level unlocks count these.
  --------------------------------------------------------------------- */

  var QUARTERS = {
    q1: ["q1-formal", "q1-informal", "q1-sharp", "q1-stretch"],
    q2: ["q2-formal", "q2-informal", "q2-sharp", "q2-stretch", "q2-boss"]
  };

  /* ---------- CONFIG 2: which quarters are built --------------------------
     true  = the level is real. It opens once the quarter before it is cleared.
     false = still "in development".
     Flip q3 to true when you finish Quarter 3.
  --------------------------------------------------------------------- */

  var LIVE = { q1: true, q2: true, q3: false, q4: false };

  /* ---------- CONFIG 3: what you have finished ---------------------------
     Every visitor has their own save file, and a new visitor starts with
     nothing cleared. That would show your teacher a locked Level 2.
     Stages listed here as true start cleared for everyone. A visitor's own
     clicks still override them. Flip a stage to true when it is really done,
     then upload the site again.
  --------------------------------------------------------------------- */

  var AUTHOR_CLEARED = {
    "q1-formal": true,
    "q1-informal": true,
    "q1-sharp": true,
    "q1-stretch": true,

    "q2-formal": false,
    "q2-informal": false,
    "q2-sharp": false,
    "q2-stretch": false,
    "q2-boss": false
  };

  /* ---------- save file -------------------------------------------------
     Uses localStorage when the browser allows it. Opening the site straight
     off the hard drive can block storage, so we fall back to memory and the
     page still works. Progress just resets on reload.
  --------------------------------------------------------------------- */

  var KEY = "englishquest.save";
  var memory = {};
  var canStore = (function () {
    try {
      window.localStorage.setItem("__test", "1");
      window.localStorage.removeItem("__test");
      return true;
    } catch (e) {
      return false;
    }
  })();

  function loadSave() {
    if (!canStore) return memory;
    try {
      return JSON.parse(window.localStorage.getItem(KEY)) || {};
    } catch (e) {
      return {};
    }
  }

  function writeSave(data) {
    memory = data;
    if (!canStore) return;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(data));
    } catch (e) {
      /* storage full or blocked: keep going with the in-memory copy */
    }
  }

  var save = loadSave();

  /* ---------- sound -----------------------------------------------------
     Off until the visitor turns it on. Short square-wave blips made with
     the Web Audio API, so there are no audio files to ship.
  --------------------------------------------------------------------- */

  var audio = null;
  var soundOn = save.sound === true;

  function blip(freq, ms) {
    if (!soundOn) return;
    try {
      if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
      var osc = audio.createOscillator();
      var gain = audio.createGain();
      osc.type = "square";
      osc.frequency.value = freq;
      gain.gain.value = 0.04;
      osc.connect(gain).connect(audio.destination);
      osc.start();
      gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + ms / 1000);
      osc.stop(audio.currentTime + ms / 1000);
    } catch (e) {
      /* no audio available: silent is fine */
    }
  }

  var sfx = {
    move: function () { blip(520, 70); },
    select: function () { blip(760, 90); },
    complete: function () { blip(660, 90); setTimeout(function () { blip(990, 160); }, 90); },
    locked: function () { blip(160, 180); }
  };

  /* ---------- stage bookkeeping ----------------------------------------- */

  function isDone(id) {
    if (typeof save[id] === "boolean") return save[id];
    return AUTHOR_CLEARED[id] === true;
  }

  function quarterCleared(q) {
    var list = QUARTERS[q];
    if (!list) return false;
    return list.every(isDone);
  }

  function countDone(q) {
    var list = QUARTERS[q] || [];
    return list.filter(isDone).length;
  }

  /* ---------- HUD -------------------------------------------------------- */

  function paintHud() {
    var total = 0, done = 0;
    Object.keys(QUARTERS).forEach(function (q) {
      if (!LIVE[q]) return;
      total += QUARTERS[q].length;
      done += countDone(q);
    });

    var pct = total ? Math.round((done / total) * 100) : 0;

    var fill = document.querySelector("[data-xp-fill]");
    if (fill) fill.style.width = pct + "%";

    var label = document.querySelector("[data-xp-label]");
    if (label) label.textContent = done + "/" + total;

    var score = document.querySelector("[data-score]");
    if (score) score.textContent = String(done * 1250).padStart(6, "0");
  }

  /* ---------- stages on a quarter page ----------------------------------- */

  var stageViews = [];

  function paintStage(v) {
    var done = isDone(v.id);
    v.el.setAttribute("data-done", done ? "true" : "false");
    if (v.btn) {
      v.btn.setAttribute("aria-pressed", done ? "true" : "false");
      v.btn.textContent = done ? "Cleared" : "Mark cleared";
    }
  }

  function paintGates() {
    var gated = document.querySelectorAll("[data-needs]");
    Array.prototype.forEach.call(gated, function (el) {
      el.hidden = quarterCleared(el.getAttribute("data-needs"));
    });
  }

  function refresh() {
    stageViews.forEach(paintStage);
    paintGates();
    paintHud();
  }

  function wireStages() {
    var stages = document.querySelectorAll("[data-stage]");

    Array.prototype.forEach.call(stages, function (stage) {
      var id = stage.getAttribute("data-stage");
      var btn = stage.querySelector("[data-complete]");
      var view = { el: stage, id: id, btn: btn };
      stageViews.push(view);

      if (btn) {
        btn.addEventListener("click", function () {
          var next = !isDone(id);
          save[id] = next;
          writeSave(save);
          refresh();
          if (next) { sfx.complete(); } else { sfx.move(); }
        });
      }
    });
  }

  /* ---------- level map -------------------------------------------------- */

  function wireMap() {
    var nodes = document.querySelectorAll("[data-level]");

    Array.prototype.forEach.call(nodes, function (node) {
      var level = node.getAttribute("data-level");
      var num = parseInt(level.replace("q", ""), 10);
      var prev = "q" + (num - 1);
      var status = node.querySelector(".node__status");
      var note = document.querySelector("[data-locked-note]");

      var built = LIVE[level] === true;
      var open = built && (num === 1 || quarterCleared(prev));

      if (open) {
        node.classList.add("node--open");
        if (status) {
          var n = countDone(level);
          var t = QUARTERS[level].length;
          status.textContent = quarterCleared(level)
            ? "Cleared — " + n + "/" + t
            : "Open — " + n + "/" + t + " stages";
        }
        node.addEventListener("mouseenter", sfx.move);
        node.addEventListener("click", sfx.select);
        return;
      }

      node.classList.add("node--locked");
      node.setAttribute("aria-disabled", "true");

      if (built) {
        // The level exists, but the quarter before it is not finished.
        if (status) status.textContent = "Locked — clear Level " + (num - 1);
        node.addEventListener("mouseenter", function () {
          if (note) note.textContent = "Clear every stage in Quarter " + (num - 1) + " to unlock Level " + num + ".";
        });
        node.addEventListener("click", function (e) {
          e.preventDefault();
          sfx.locked();
          if (note) note.textContent = "Clear every stage in Quarter " + (num - 1) + " to unlock Level " + num + ".";
        });
      } else {
        if (status) status.textContent = "In development";
        node.addEventListener("mouseenter", function () {
          if (note) note.textContent = "Level " + num + " is in development.";
        });
        node.addEventListener("click", sfx.locked);
      }
    });
  }

  /* ---------- sound toggle ------------------------------------------------ */

  function wireSound() {
    var btn = document.querySelector("[data-sound]");
    if (!btn) return;

    function paint() {
      btn.setAttribute("aria-pressed", soundOn ? "true" : "false");
      btn.textContent = soundOn ? "SFX on" : "SFX off";
    }

    btn.addEventListener("click", function () {
      soundOn = !soundOn;
      save.sound = soundOn;
      writeSave(save);
      paint();
      if (soundOn) sfx.select();
    });

    paint();
  }

  /* ---------- reset save --------------------------------------------------- */

  function wireReset() {
    var btn = document.querySelector("[data-reset]");
    if (!btn) return;
    btn.addEventListener("click", function () {
      if (!window.confirm("Erase your progress and start over?")) return;
      var fresh = { sound: soundOn };
      // Write an explicit false for every stage so the author defaults
      // do not bring cleared stages back.
      Object.keys(QUARTERS).forEach(function (q) {
        QUARTERS[q].forEach(function (id) { fresh[id] = false; });
      });
      save = fresh;
      writeSave(save);
      window.location.reload();
    });
  }

  /* ---------- small public API for the Quarter 2 game ----------------------
     q2-game.js uses this to clear the boss stage, save a high score, and
     play sounds, so the whole site shares one save file.
  --------------------------------------------------------------------- */

  window.EQ = {
    isDone: isDone,
    setDone: function (id, value) {
      save[id] = !!value;
      writeSave(save);
      refresh();
    },
    get: function (key) { return save[key]; },
    set: function (key, value) { save[key] = value; writeSave(save); },
    blip: blip,
    sfx: sfx
  };

  /* ---------- boot --------------------------------------------------------- */

  document.addEventListener("DOMContentLoaded", function () {
    wireStages();
    wireMap();
    wireSound();
    wireReset();
    refresh();
  });
})();
