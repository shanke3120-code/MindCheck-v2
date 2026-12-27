(function () {
  "use strict";

  const root = document.documentElement;
  const config = window.MINDCHECK_CONFIG;
  const form = document.getElementById("checkin-form");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

  /* ---------- theme ---------- */

  const THEME_KEY = "mindcheck-theme";
  const themeToggle = $("[data-theme-toggle]");
  const themeMeta = $('meta[name="theme-color"]');

  function syncThemeUI(theme) {
    const dark = theme === "dark";
    if (themeToggle) {
      themeToggle.setAttribute("aria-pressed", String(dark));
      themeToggle.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
    }
    if (themeMeta) themeMeta.setAttribute("content", dark ? "#0b1513" : "#f2f5f2");
  }

  function setTheme(theme, persist) {
    root.dataset.theme = theme;
    if (persist) {
      try {
        localStorage.setItem(THEME_KEY, theme);
      } catch (error) {
        /* storage can be blocked in private modes; the toggle still works for the session */
      }
    }
    syncThemeUI(theme);
    window.dispatchEvent(new CustomEvent("mindcheck:theme", { detail: { theme } }));
  }

  syncThemeUI(root.dataset.theme === "dark" ? "dark" : "light");

  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      setTheme(root.dataset.theme === "dark" ? "light" : "dark", true);
    });
  }

  /* ---------- name personas ---------- */

  const PERSONAS = [
    { emoji: "🗡️🛡️", title: "Iron Knight", note: "Armoured, steady, impossible to rush." },
    { emoji: "💀🚬", title: "Cigar Skull", note: "Unbothered. Lets the smoke clear on its own." },
    { emoji: "🥷🌙", title: "Moonlit Ronin", note: "Moves quiet, strikes at dawn." },
    { emoji: "🐉🔥", title: "Ember Dragon", note: "Burns bright under pressure." },
    { emoji: "🦅⚡", title: "Storm Falcon", note: "Reads the whole field before diving." },
    { emoji: "🧙🔮", title: "Arcane Scholar", note: "Turns chaos into footnotes." },
    { emoji: "👑🦁", title: "Crown Lion", note: "Leads first, worries later." },
    { emoji: "🦈🌊", title: "Abyss Shark", note: "Keeps swimming through deep water." },
    { emoji: "🐺🌲", title: "Night Wolf", note: "Loyal pack, sharp instinct." },
    { emoji: "🦉📜", title: "Midnight Owl", note: "Thinks best when the world is quiet." },
    { emoji: "🤖⚡", title: "Neon Android", note: "Calm logic, zero drama." },
    { emoji: "🦂🏜️", title: "Dune Scorpion", note: "Patient, precise, hard to rattle." },
    { emoji: "🐙🖤", title: "Ink Kraken", note: "Eight arms, one deadline at a time." },
    { emoji: "🐻‍❄️🏔️", title: "Frost Bear", note: "Slow to anger, impossible to move." },
  ];

  function personaFor(name) {
    const normalized = String(name || "").trim().toLowerCase();
    if (!normalized) return null;
    let hash = 2166136261;
    for (let index = 0; index < normalized.length; index += 1) {
      hash ^= normalized.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return PERSONAS[(hash >>> 0) % PERSONAS.length];
  }

  /* ---------- scroll reveal ---------- */

  function initReveal() {
    const items = $$("[data-reveal]");
    if (!items.length) return;
    if (reduceMotion || !("IntersectionObserver" in window)) {
      items.forEach((item) => item.classList.add("is-revealed"));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-revealed");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );
    items.forEach((item) => observer.observe(item));
  }

  /* ---------- hero cursor field ---------- */

  function initHeroField() {
    const hero = $(".hero");
    const canvas = $("[data-hero-field]");
    if (!hero || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const SPACING = 30;
    const RANGE = 150;
    const PUSH = 24;
    const EASE = 0.16;

    let width = 0;
    let height = 0;
    let dots = [];
    let pointer = null;
    let frame = 0;
    let palette = readPalette();

    function readPalette() {
      const styles = getComputedStyle(root);
      const dark = root.dataset.theme === "dark";
      return {
        base: styles.getPropertyValue("--hero-dot").trim() || (dark ? "#eaf2ef" : "#12201d"),
        active: styles.getPropertyValue("--brand").trim() || "#14655a",
        baseAlpha: dark ? 0.2 : 0.18,
      };
    }

    function buildDots() {
      dots = [];
      const cols = Math.max(1, Math.ceil(width / SPACING) + 1);
      const rows = Math.max(1, Math.ceil(height / SPACING) + 1);
      const startX = (width - (cols - 1) * SPACING) / 2;
      const startY = (height - (rows - 1) * SPACING) / 2;
      for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
          dots.push({ x: startX + col * SPACING, y: startY + row * SPACING, dx: 0, dy: 0 });
        }
      }
    }

    function draw() {
      ctx.clearRect(0, 0, width, height);
      for (const dot of dots) {
        let near = 0;
        if (pointer) {
          const distance = Math.hypot(pointer.x - dot.x, pointer.y - dot.y);
          if (distance < RANGE) {
            const t = 1 - distance / RANGE;
            near = t * t;
          }
        }
        ctx.beginPath();
        ctx.arc(dot.x + dot.dx, dot.y + dot.dy, 1.1 + near * 2.1, 0, Math.PI * 2);
        if (near > 0.03) {
          ctx.fillStyle = palette.active;
          ctx.globalAlpha = 0.25 + near * 0.75;
        } else {
          ctx.fillStyle = palette.base;
          ctx.globalAlpha = palette.baseAlpha;
        }
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function step() {
      frame = 0;
      let moving = false;
      for (const dot of dots) {
        let targetX = 0;
        let targetY = 0;
        if (pointer) {
          const dx = dot.x - pointer.x;
          const dy = dot.y - pointer.y;
          const distance = Math.hypot(dx, dy);
          if (distance < RANGE && distance > 0.001) {
            const t = 1 - distance / RANGE;
            const force = t * t * PUSH;
            targetX = (dx / distance) * force;
            targetY = (dy / distance) * force;
          }
        }
        dot.dx += (targetX - dot.dx) * EASE;
        dot.dy += (targetY - dot.dy) * EASE;
        if (
          Math.abs(targetX - dot.dx) > 0.05 ||
          Math.abs(targetY - dot.dy) > 0.05 ||
          Math.abs(dot.dx) > 0.05 ||
          Math.abs(dot.dy) > 0.05
        ) {
          moving = true;
        }
      }
      draw();
      if (moving) schedule();
    }

    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(step);
    }

    function resize() {
      const rect = hero.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildDots();
      draw();
    }

    if ("ResizeObserver" in window) {
      new ResizeObserver(resize).observe(hero);
    } else {
      window.addEventListener("resize", resize);
    }
    resize();

    window.addEventListener("mindcheck:theme", () => {
      palette = readPalette();
      draw();
    });

    if (reduceMotion) return;

    hero.addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch") return;
      const rect = canvas.getBoundingClientRect();
      pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      schedule();
    });

    hero.addEventListener("pointerleave", () => {
      pointer = null;
      schedule();
    });
  }

  /* ---------- hero preview tilt ---------- */

  function initHeroTilt() {
    const hero = $(".hero");
    const card = $("[data-tilt]");
    if (!hero || !card || reduceMotion || !finePointer) return;

    let pending = 0;
    let rotateX = 0;
    let rotateY = 0;

    function apply() {
      pending = 0;
      card.style.transform =
        "perspective(1100px) rotateX(" +
        rotateX.toFixed(2) +
        "deg) rotateY(" +
        rotateY.toFixed(2) +
        "deg)";
    }

    hero.addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch") return;
      const rect = hero.getBoundingClientRect();
      const nx = (event.clientX - rect.left) / rect.width - 0.5;
      const ny = (event.clientY - rect.top) / rect.height - 0.5;
      rotateX = Math.max(-1, Math.min(1, ny * -2)) * 4.5;
      rotateY = Math.max(-1, Math.min(1, nx * 2)) * 6;
      if (!pending) pending = window.requestAnimationFrame(apply);
    });

    hero.addEventListener("pointerleave", () => {
      if (pending) {
        window.cancelAnimationFrame(pending);
        pending = 0;
      }
      card.style.transform = "";
    });
  }

  initReveal();
  initHeroField();
  initHeroTilt();

  if (!config || !form) return;

  const TOTAL = config.total;
  const QUESTIONS = config.questions;
  const SECTIONS = config.sections;
  const QUESTION_BY_ID = new Map(QUESTIONS.map((question) => [question.id, question]));
  const BANDS = ["low", "medium", "high"];

  const HISTORY_KEY = "mindcheck-history-v1";
  const HISTORY_LIMIT = 12;

  const answers = new Map();
  let lastResult = null;
  let requestSeq = 0;
  let copyTimer = null;
  let scrollTicking = false;

  let historyEntries = readHistory();
  let activeHistoryId = null;
  let historyNoteTimer = null;
  let clearArmed = false;
  let clearTimer = null;

  const els = {
    progressCount: $("[data-progress-count]"),
    progressFill: $("[data-progress-fill]"),
    progressBar: $(".progress-bar"),
    progressHint: $("[data-progress-hint]"),
    mobileBar: $("[data-mobile-bar]"),
    mobileCount: $("[data-mobile-count]"),
    submitButtons: $$("[data-submit]"),
    sampleButtons: $$("[data-sample]"),
    formError: $("[data-form-error]"),
    resetButton: $("[data-reset]"),
    checkin: $("#checkin"),
    result: $("#result"),
    resultHeading: $("#result-heading"),
    resultEyebrow: $("[data-result-eyebrow]"),
    resultMain: $("[data-result-main]"),
    sharedBanner: $("[data-shared-banner]"),
    sharedTake: $("[data-shared-take]"),
    resultPersona: $("[data-result-persona]"),
    personaEmoji: $("[data-persona-emoji]"),
    personaTitle: $("[data-persona-title]"),
    personaName: $("[data-persona-name]"),
    verdict: $("[data-result-verdict]"),
    confidence: $("[data-result-confidence]"),
    summary: $("[data-result-summary]"),
    chartPlot: $("[data-chart-plot]"),
    chartTag: $("[data-chart-tag]"),
    signalList: $("[data-result-signals]"),
    signalsEmpty: $("[data-signals-empty]"),
    planGrid: $("[data-result-plan]"),
    retake: $("[data-retake]"),
    share: $("[data-share]"),
    copy: $("[data-copy]"),
    copyNote: $("[data-copy-note]"),
    history: $("#history"),
    historyList: $("[data-history-list]"),
    historyClear: $("[data-history-clear]"),
    historyNote: $("[data-history-note]"),
    nameInput: $("[data-name-input]"),
    nameBadge: $("[data-name-badge]"),
    nameEmoji: $("[data-name-emoji]"),
    nameTitle: $("[data-name-title]"),
    nameNote: $("[data-name-note]"),
  };

  /* ---------- formatting ---------- */

  function formatPercent(value) {
    const rounded = Math.round(Number(value) * 10) / 10;
    if (!Number.isFinite(rounded)) return "0%";
    return (Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(1)) + "%";
  }

  function countUp(el, target, format, duration) {
    if (!el) return;
    el.dataset.countToken = String(Number(el.dataset.countToken || 0) + 1);
    const token = el.dataset.countToken;
    if (reduceMotion || duration <= 0) {
      el.textContent = format(target);
      return;
    }
    const start = performance.now();
    function tick(now) {
      if (el.dataset.countToken !== token) return;
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = format(target * eased);
      if (progress < 1) window.requestAnimationFrame(tick);
    }
    window.requestAnimationFrame(tick);
  }

  /* ---------- name & persona ---------- */

  function currentName() {
    return els.nameInput ? els.nameInput.value.trim().slice(0, 24) : "";
  }

  function updateNameBadge() {
    if (!els.nameBadge) return;
    const persona = personaFor(currentName());
    if (!persona) {
      els.nameBadge.hidden = true;
      return;
    }
    els.nameBadge.hidden = false;
    if (els.nameEmoji) els.nameEmoji.textContent = persona.emoji;
    if (els.nameTitle) els.nameTitle.textContent = persona.title;
    if (els.nameNote) els.nameNote.textContent = persona.note;
  }

  function renderIdentity() {
    const name = currentName();
    const persona = personaFor(name);
    const shared = !!(lastResult && lastResult.shared);
    const bandLabel = lastResult && lastResult.label ? lastResult.label.toLowerCase() : "their stress level";

    if (els.resultHeading) {
      if (shared) {
        els.resultHeading.textContent = name
          ? name + " scored " + bandLabel + "."
          : "This shared check-in scored " + bandLabel + ".";
      } else {
        els.resultHeading.textContent = name
          ? name + ", here is how your answers read."
          : "Here is how your answers read.";
      }
    }

    if (els.resultPersona) {
      if (persona) {
        els.resultPersona.hidden = false;
        if (els.personaEmoji) els.personaEmoji.textContent = persona.emoji;
        if (els.personaTitle) els.personaTitle.textContent = persona.title;
        if (els.personaName) els.personaName.textContent = name;
      } else {
        els.resultPersona.hidden = true;
      }
    }
  }

  /* ---------- slider visuals ---------- */

  function sliderFor(id) {
    return document.getElementById("q-" + id);
  }

  function paintSlider(input) {
    const min = Number(input.min);
    const max = Number(input.max);
    const pct = ((Number(input.value) - min) / (max - min)) * 100;
    input.style.setProperty("--pct", pct + "%");
  }

  function showScale(id, step) {
    const question = QUESTION_BY_ID.get(id);
    const input = sliderFor(id);
    if (!question || !input) return;
    const wrapper = input.closest(".question");
    const output = document.getElementById("out-" + id);
    wrapper.classList.add("is-set");
    if (output) output.textContent = question.labels[step];
    input.setAttribute("aria-valuetext", question.labels[step]);
    $$(".tick", wrapper).forEach((tick) => {
      tick.classList.toggle("is-active", Number(tick.dataset.value) === step);
    });
  }

  function clearScale(id) {
    const input = sliderFor(id);
    if (!input) return;
    const wrapper = input.closest(".question");
    const output = document.getElementById("out-" + id);
    wrapper.classList.remove("is-set");
    if (output) output.textContent = "Not set";
    input.setAttribute("aria-valuetext", "Not set");
    $$(".tick", wrapper).forEach((tick) => tick.classList.remove("is-active"));
  }

  function setAnswer(id, step) {
    const question = QUESTION_BY_ID.get(id);
    if (!question) return;
    if (question.kind === "scale") {
      const input = sliderFor(id);
      if (input && Number(input.value) !== step) input.value = String(step);
      if (input) paintSlider(input);
      showScale(id, step);
    } else {
      const radios = $$('input[name="' + id + '"]', form);
      radios.forEach((radio) => {
        radio.checked = Number(radio.value) === step;
      });
      const fieldset = radios[0] ? radios[0].closest(".question") : null;
      if (fieldset) fieldset.classList.add("is-set");
    }
    answers.set(id, step);
  }

  /* ---------- progress ---------- */

  function updateProgress() {
    const answered = answers.size;
    const complete = answered === TOTAL;

    if (els.progressCount) els.progressCount.textContent = String(answered);
    if (els.progressFill) els.progressFill.style.width = (answered / TOTAL) * 100 + "%";
    if (els.progressBar) els.progressBar.setAttribute("aria-valuenow", String(answered));
    if (els.mobileCount) els.mobileCount.textContent = answered + " of " + TOTAL;

    SECTIONS.forEach((section) => {
      const done = section.questionIds.filter((id) => answers.has(id)).length;
      const count = section.questionIds.length;
      const card = form.querySelector('.check-card[data-section="' + section.id + '"]');
      const cardCount = document.querySelector('[data-card-count="' + section.id + '"]');
      const listCount = document.querySelector('[data-list-count="' + section.id + '"]');
      const row = document.querySelector('[data-section-row="' + section.id + '"]');
      if (card) card.classList.toggle("is-complete", done === count);
      if (cardCount) cardCount.textContent = done + "/" + count;
      if (listCount) listCount.textContent = done + "/" + count;
      if (row) row.classList.toggle("is-complete", done === count);
    });

    els.submitButtons.forEach((button) => {
      button.disabled = !complete;
    });

    if (els.progressHint) {
      const left = TOTAL - answered;
      if (left === 0) {
        els.progressHint.textContent =
          "All " + TOTAL + " answered — run the model whenever you are ready.";
      } else if (left === TOTAL) {
        els.progressHint.textContent = "Answer all " + TOTAL + " questions to run the model.";
      } else {
        els.progressHint.textContent =
          left + (left === 1 ? " question" : " questions") + " left before the model can run.";
      }
    }

    updateMobileBar();
  }

  function updateMobileBar() {
    if (!els.mobileBar || !els.checkin) return;
    const rect = els.checkin.getBoundingClientRect();
    const inCheckin = rect.top < window.innerHeight - 80 && rect.bottom > 160;
    const show = inCheckin && els.result.hidden;
    els.mobileBar.hidden = !show;
    document.body.classList.toggle("has-bar", show);
  }

  /* ---------- busy / error states ---------- */

  function setBusy(busy) {
    els.submitButtons.forEach((button) => {
      if (!button.dataset.label) button.dataset.label = button.textContent.trim();
      button.textContent = busy ? button.dataset.busy || "Reading…" : button.dataset.label;
      button.disabled = busy || answers.size < TOTAL;
      button.setAttribute("aria-busy", busy ? "true" : "false");
    });
    els.sampleButtons.forEach((button) => {
      button.disabled = busy;
    });
    form.setAttribute("aria-busy", busy ? "true" : "false");
  }

  function showError(message) {
    if (!els.formError) return;
    els.formError.textContent = message;
    els.formError.hidden = false;
  }

  function hideError() {
    if (!els.formError) return;
    els.formError.hidden = true;
    els.formError.textContent = "";
  }

  /* ---------- answer changes ---------- */

  function handleAnswerChange(id, step) {
    setAnswer(id, step);
    if (!els.result.hidden) {
      els.result.hidden = true;
      lastResult = null;
      activeHistoryId = null;
      clearShareHash();
      renderHistory();
      if (els.copyNote) els.copyNote.textContent = "";
    }
    hideError();
    updateProgress();
  }

  function onFieldEvent(event) {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    const id = target.name;
    const question = QUESTION_BY_ID.get(id);
    if (!question) return;
    if (target.type === "range") {
      if (question.kind !== "scale") return;
      handleAnswerChange(id, Number(target.value));
    } else if (target.type === "radio") {
      if (question.kind !== "choice" || !target.checked) return;
      handleAnswerChange(id, Number(target.value));
    }
  }

  function onTickClick(event) {
    const target = event.target instanceof Element ? event.target.closest(".tick") : null;
    if (!target) return;
    const wrapper = target.closest(".question");
    const input = wrapper ? wrapper.querySelector('input[type="range"]') : null;
    if (!input) return;
    const step = Number(target.dataset.value);
    if (!Number.isFinite(step)) return;
    handleAnswerChange(input.name, step);
  }

  /* ---------- prediction ---------- */

  async function runPrediction(options = {}) {
    if (answers.size !== TOTAL) return;
    const source = options.source === "shared" ? "shared" : "own";
    const seq = ++requestSeq;
    setBusy(true);
    hideError();

    try {
      const response = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: Object.fromEntries(answers) }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data || !data.probabilities) {
        throw new Error(
          (data && data.error) || "The model could not read those answers. Please try again."
        );
      }
      if (seq !== requestSeq) return;

      const record = {
        ...data,
        answersObj: Object.fromEntries(answers),
        subjectName: currentName(),
        sampleLabel: options.sampleLabel || null,
        shared: source === "shared",
      };

      if (source === "shared") {
        activeHistoryId = null;
      } else {
        record.historyId = saveToHistory(record);
        activeHistoryId = record.historyId;
      }

      lastResult = record;
      renderResult(record);
      renderHistory();
    } catch (error) {
      if (seq !== requestSeq) return;
      showError(
        error instanceof Error ? error.message : "Something went wrong. Please try again."
      );
    } finally {
      if (seq === requestSeq) setBusy(false);
    }
  }

  /* ---------- result rendering ---------- */

  function renderResult(data) {
    els.result.hidden = false;
    els.resultMain.dataset.band = data.band;
    if (els.sharedBanner) els.sharedBanner.hidden = !data.shared;
    if (els.resultEyebrow) {
      els.resultEyebrow.textContent = data.shared ? "Shared reading" : "Your reading";
    }
    els.verdict.textContent = data.label;
    els.summary.textContent = data.summary;

    renderIdentity();
    countUp(els.confidence, Number(data.confidence) || 0, formatPercent, 700);
    renderChart(data);
    renderSignals(data.signals || []);
    renderPlan(data.plan || []);
    syncShareHash(data);

    if (els.copyNote) els.copyNote.textContent = "";

    window.requestAnimationFrame(() => {
      els.result.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "start",
      });
      els.resultHeading.focus({ preventScroll: true });
    });
  }

  function chartColumns() {
    return BANDS.map((key) => $('.chart-col[data-bar="' + key + '"]')).filter(Boolean);
  }

  function renderChart(data) {
    const probabilities = data.probabilities || {};
    const values = {};
    BANDS.forEach((key) => {
      values[key] = Math.max(0, Math.min(100, Number(probabilities[key]) || 0));
    });

    const columns = chartColumns();
    columns.forEach((col) => {
      const bar = $(".chart-bar", col);
      const label = $(".chart-value", col);
      col.classList.toggle("is-verdict", col.dataset.bar === data.band);
      if (label) label.textContent = formatPercent(0);
      if (bar) {
        bar.style.transition = "none";
        bar.style.transitionDelay = "0s";
        bar.style.height = "0%";
      }
    });

    if (els.chartTag) els.chartTag.textContent = "Most likely: " + data.label;
    if (els.chartPlot) {
      els.chartPlot.setAttribute(
        "aria-label",
        "Probability breakdown: low " +
          formatPercent(values.low) +
          ", medium " +
          formatPercent(values.medium) +
          ", high " +
          formatPercent(values.high) +
          ". Most likely: " +
          data.label +
          "."
      );
      void els.chartPlot.offsetWidth;
    }

    window.requestAnimationFrame(() => {
      columns.forEach((col, index) => {
        const key = col.dataset.bar;
        const bar = $(".chart-bar", col);
        const label = $(".chart-value", col);
        const value = values[key];
        const delay = index * 90 + 60;
        if (bar) {
          bar.style.transition = "";
          bar.style.transitionDelay = delay + "ms";
          bar.style.height = (value > 0 ? Math.max(value, 2) : 0) + "%";
        }
        if (label) {
          if (reduceMotion) {
            label.textContent = formatPercent(value);
          } else {
            window.setTimeout(() => countUp(label, value, formatPercent, 850), delay);
          }
        }
      });
    });
  }

  function renderSignals(signals) {
    els.signalList.innerHTML = "";
    if (signals.length) {
      els.signalList.hidden = false;
      els.signalsEmpty.hidden = true;
      signals.forEach((signal) => {
        const item = document.createElement("li");
        item.className = "signal signal-" + signal.severity;
        item.textContent = signal.label;
        els.signalList.appendChild(item);
      });
    } else {
      els.signalList.hidden = true;
      els.signalsEmpty.hidden = false;
    }
  }

  const PLAN_ICONS = {
    sleep: '<path d="M20 14.5A8.2 8.2 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/>',
    anxiety:
      '<path d="M3 8h11a2.5 2.5 0 1 0-2.5-2.5"/><path d="M3 12h16a2.5 2.5 0 1 1-2.5 2.5"/><path d="M3 16h9"/>',
    "self-esteem": '<path d="m12 3 2.6 5.4 5.9.8-4.3 4.2 1 5.9L12 16.5 6.8 19.3l1-5.9L3.5 9.2l5.9-.8L12 3Z"/>',
    mood: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3 6.7 6.7M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4"/>',
    study: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z"/><path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20"/>',
    career: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z"/>',
    social:
      '<circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M16 5.2a3.2 3.2 0 0 1 0 5.6"/><path d="M17.5 14.3A6 6 0 0 1 21 20"/>',
    environment: '<path d="m3 11 9-7 9 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5h4v5"/>',
    body: '<path d="M12 20s-7-4.4-7-9.5A4 4 0 0 1 12 8a4 4 0 0 1 7 2.5C19 15.6 12 20 12 20Z"/>',
    steady: '<path d="M3 12h4l2.5-7 4 14 2.5-7H21"/>',
  };

  function createPlanIcon(id) {
    const span = document.createElement("span");
    span.className = "plan-icon";
    span.setAttribute("aria-hidden", "true");
    span.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" focusable="false">' +
      (PLAN_ICONS[id] || PLAN_ICONS.steady) +
      "</svg>";
    return span;
  }

  function renderPlan(plan) {
    els.planGrid.innerHTML = "";
    plan.forEach((item, index) => {
      const card = document.createElement("article");
      card.className = "plan-item";
      card.style.setProperty("--i", String(index));

      const head = document.createElement("div");
      head.className = "plan-item-head";
      head.append(createPlanIcon(item.id));

      const title = document.createElement("h4");
      title.textContent = item.title;
      head.appendChild(title);

      const why = document.createElement("p");
      why.className = "plan-why";
      why.textContent = item.why;

      const list = document.createElement("ul");
      (item.tips || []).forEach((tip) => {
        const li = document.createElement("li");
        li.textContent = tip;
        list.appendChild(li);
      });

      card.append(head, why, list);
      els.planGrid.appendChild(card);
    });
  }

  /* ---------- sample profiles & reset ---------- */

  function loadSample(sampleId) {
    const sample = config.samples.find((item) => item.id === sampleId);
    if (!sample) return;
    resetAll();
    Object.entries(sample.answers).forEach(([id, step]) => {
      setAnswer(id, Number(step));
    });
    updateProgress();
    runPrediction({ sampleLabel: sample.label });
  }

  function resetAll(options = {}) {
    requestSeq += 1;
    answers.clear();
    form.reset();

    QUESTIONS.forEach((question) => {
      if (question.kind === "scale") {
        const input = sliderFor(question.id);
        if (input) {
          paintSlider(input);
          clearScale(question.id);
        }
      } else {
        $$('input[name="' + question.id + '"]', form).forEach((radio) => {
          radio.checked = false;
        });
        const fieldset = form.querySelector('fieldset[data-question="' + question.id + '"]');
        if (fieldset) fieldset.classList.remove("is-set");
      }
    });

    hideError();
    lastResult = null;
    activeHistoryId = null;
    els.result.hidden = true;
    if (!options.keepHash) clearShareHash();
    if (els.copyNote) els.copyNote.textContent = "";
    setBusy(false);
    updateProgress();
    renderHistory();
  }

  /* ---------- copy summary ---------- */

  function showCopyNote(message) {
    if (!els.copyNote) return;
    els.copyNote.textContent = message;
    window.clearTimeout(copyTimer);
    copyTimer = window.setTimeout(() => {
      if (els.copyNote) els.copyNote.textContent = "";
    }, 4000);
  }

  function buildSummaryText(data) {
    const probabilities = data.probabilities;
    const name = currentName();
    const persona = personaFor(name);
    const heading = name
      ? "MindCheck reading for " + name + (persona ? " (" + persona.emoji + " " + persona.title + ")" : "")
      : "MindCheck reading";

    const lines = [
      heading + ": " + data.label + " (" + formatPercent(data.confidence) + " model confidence)",
      "Low " +
        formatPercent(probabilities.low) +
        " · Medium " +
        formatPercent(probabilities.medium) +
        " · High " +
        formatPercent(probabilities.high),
      "",
      data.summary,
      "",
      data.signals && data.signals.length
        ? "Signals: " + data.signals.map((signal) => signal.label).join(", ")
        : "Signals: none flagged",
    ];

    if (data.plan && data.plan.length) {
      lines.push("", "Action plan:");
      data.plan.forEach((item) => {
        lines.push("- " + item.title + ": " + item.tips[0]);
      });
    }

    lines.push("", "MindCheck is for awareness only, not a medical diagnosis.");
    return lines.join("\n");
  }

  /* ---------- share links ---------- */

  function encodeAnswers(map) {
    return QUESTIONS.map((question) => Number(map[question.id]) || 0).join("");
  }

  function shareParams(result) {
    const params = new URLSearchParams();
    params.set("r", encodeAnswers(result.answersObj));
    if (result.subjectName) params.set("n", result.subjectName);
    return params;
  }

  function shareUrlFor(result) {
    const url = new URL(window.location.href);
    url.hash = shareParams(result).toString();
    return url.toString();
  }

  function syncShareHash(result) {
    if (!result || !result.answersObj) return;
    const next = "#" + shareParams(result).toString();
    if (window.location.hash === next) return;
    try {
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search + next
      );
    } catch (error) {
      /* Some embedded origins block replaceState; the share button still builds the full link. */
    }
  }

  function clearShareHash() {
    const raw = window.location.hash.replace(/^#/, "");
    if (!raw) return;
    if (!new URLSearchParams(raw).has("r")) return;
    try {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    } catch (error) {
      /* ignore */
    }
  }

  function readShareHash() {
    const raw = window.location.hash.replace(/^#/, "");
    if (!raw) return null;
    const params = new URLSearchParams(raw);
    const code = params.get("r");
    if (!code || code.length !== QUESTIONS.length || !/^\d+$/.test(code)) return null;

    const parsed = {};
    for (let index = 0; index < QUESTIONS.length; index += 1) {
      const question = QUESTIONS[index];
      const step = Number(code[index]);
      if (!Number.isInteger(step) || step < 0 || step >= question.labels.length) return null;
      parsed[question.id] = step;
    }

    const name = (params.get("n") || "").trim().slice(0, 24);
    return { answers: parsed, name };
  }

  function fillAnswers(map) {
    Object.entries(map).forEach(([questionId, step]) => {
      if (QUESTION_BY_ID.has(questionId)) setAnswer(questionId, Number(step));
    });
    updateProgress();
  }

  async function openSharedLink(share) {
    resetAll({ keepHash: true });
    if (els.nameInput) els.nameInput.value = share.name || "";
    updateNameBadge();
    fillAnswers(share.answers);
    await runPrediction({ source: "shared" });
  }

  /* ---------- local check-in history ---------- */

  function readHistory() {
    try {
      const raw = window.localStorage.getItem(HISTORY_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(isHistoryEntry).slice(0, HISTORY_LIMIT);
    } catch (error) {
      return [];
    }
  }

  function isHistoryEntry(entry) {
    const result = entry && entry.result;
    return Boolean(
      entry &&
        typeof entry.id === "string" &&
        typeof entry.savedAt === "number" &&
        entry.answers &&
        typeof entry.answers === "object" &&
        result &&
        typeof result.band === "string" &&
        result.probabilities &&
        typeof result.probabilities === "object"
    );
  }

  function persistHistory() {
    try {
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(historyEntries));
      return true;
    } catch (error) {
      return false;
    }
  }

  function savedEntry(record) {
    return {
      id: "h" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      savedAt: Date.now(),
      name: record.subjectName || "",
      sampleLabel: record.sampleLabel || null,
      answers: { ...record.answersObj },
      result: {
        band: record.band,
        label: record.label,
        summary: record.summary,
        confidence: record.confidence,
        probabilities: record.probabilities,
        signals: record.signals || [],
        plan: record.plan || [],
      },
    };
  }

  function saveToHistory(record) {
    const entry = savedEntry(record);
    const newest = historyEntries[0];
    const sameRun =
      newest &&
      encodeAnswers(newest.answers) === encodeAnswers(entry.answers) &&
      (newest.name || "") === entry.name &&
      (newest.sampleLabel || null) === entry.sampleLabel;

    if (sameRun) {
      entry.id = newest.id;
      historyEntries = [entry, ...historyEntries.slice(1)];
    } else {
      historyEntries = [entry, ...historyEntries].slice(0, HISTORY_LIMIT);
    }

    persistHistory();
    return entry.id;
  }

  function formatHistoryTime(timestamp) {
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return "";
    const now = new Date();
    const time = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    if (date.toDateString() === now.toDateString()) return "Today \u00b7 " + time;
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (date.toDateString() === yesterday.toDateString()) return "Yesterday \u00b7 " + time;
    return date.toLocaleDateString([], { month: "short", day: "numeric" }) + " \u00b7 " + time;
  }

  function historySubject(entry) {
    if (entry.sampleLabel) return "Sample \u00b7 " + entry.sampleLabel;
    const name = (entry.name || "").trim();
    if (!name) return "No name";
    const persona = personaFor(name);
    return persona ? name + " \u00b7 " + persona.title : name;
  }

  function renderHistory() {
    if (!els.history || !els.historyList) return;
    els.history.hidden = historyEntries.length === 0;
    els.historyList.innerHTML = "";

    historyEntries.forEach((entry) => {
      const result = entry.result || {};
      const band = BANDS.includes(result.band) ? result.band : "low";
      const when = formatHistoryTime(entry.savedAt);
      const subject = historySubject(entry);
      const confidence = formatPercent(result.confidence);

      const item = document.createElement("li");
      item.className = "history-item";
      item.dataset.band = band;

      const button = document.createElement("button");
      button.type = "button";
      button.className = "history-open";
      button.dataset.historyId = entry.id;
      if (entry.id === activeHistoryId) button.classList.add("is-current");
      button.setAttribute(
        "aria-label",
        "Open reading from " +
          when +
          ": " +
          (result.label || "stress reading") +
          ", " +
          confidence +
          " confidence, " +
          subject
      );

      const main = document.createElement("span");
      main.className = "history-main";

      const bandRow = document.createElement("span");
      bandRow.className = "history-band";
      const dot = document.createElement("span");
      dot.className = "history-dot";
      dot.setAttribute("aria-hidden", "true");
      bandRow.append(dot, document.createTextNode(result.label || "Reading"));

      const meta = document.createElement("span");
      meta.className = "history-meta";
      meta.textContent = when + " \u00b7 " + subject;

      main.append(bandRow, meta);

      const viz = document.createElement("span");
      viz.className = "history-viz";
      viz.setAttribute("aria-hidden", "true");
      const bar = document.createElement("span");
      bar.className = "history-bar";
      BANDS.forEach((key) => {
        const seg = document.createElement("span");
        seg.className = "history-seg history-seg-" + key;
        const value = Math.max(
          0,
          Math.min(100, Number(result.probabilities && result.probabilities[key]) || 0)
        );
        seg.style.flex = value + " 0 0";
        bar.appendChild(seg);
      });
      const conf = document.createElement("span");
      conf.className = "history-conf";
      conf.textContent = confidence;
      viz.append(bar, conf);

      const view = document.createElement("span");
      view.className = "history-view";
      view.setAttribute("aria-hidden", "true");
      view.textContent = "View";

      button.append(main, viz, view);
      button.addEventListener("click", () => openHistoryEntry(entry.id));
      item.appendChild(button);
      els.historyList.appendChild(item);
    });
  }

  function openHistoryEntry(id) {
    const entry = historyEntries.find((item) => item.id === id);
    if (!entry) return;
    const result = entry.result || {};

    resetAll();
    if (els.nameInput) els.nameInput.value = entry.name || "";
    updateNameBadge();
    fillAnswers(entry.answers);
    activeHistoryId = entry.id;

    const record = {
      band: result.band,
      label: result.label,
      summary: result.summary,
      confidence: result.confidence,
      probabilities: result.probabilities,
      signals: result.signals || [],
      plan: result.plan || [],
      answersObj: { ...entry.answers },
      subjectName: entry.name || "",
      sampleLabel: entry.sampleLabel || null,
      shared: false,
      historyId: entry.id,
      savedAt: entry.savedAt,
    };

    lastResult = record;
    renderResult(record);
    renderHistory();
  }

  function showHistoryNote(message) {
    if (!els.historyNote) return;
    els.historyNote.textContent = message;
    window.clearTimeout(historyNoteTimer);
    historyNoteTimer = window.setTimeout(() => {
      if (els.historyNote) els.historyNote.textContent = "";
    }, 4000);
  }

  function disarmHistoryClear() {
    clearArmed = false;
    window.clearTimeout(clearTimer);
    if (els.historyClear) els.historyClear.textContent = "Clear history";
  }

  /* ---------- events ---------- */

  form.addEventListener("input", onFieldEvent);
  form.addEventListener("change", onFieldEvent);
  form.addEventListener("click", onTickClick);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (answers.size !== TOTAL) {
      showError("Answer all " + TOTAL + " questions first.");
      return;
    }
    runPrediction();
  });

  if (els.nameInput) {
    els.nameInput.addEventListener("input", () => {
      updateNameBadge();
      if (lastResult) renderIdentity();
    });
  }

  els.sampleButtons.forEach((button) => {
    button.addEventListener("click", () => loadSample(button.dataset.sample));
  });

  if (els.resetButton) {
    els.resetButton.addEventListener("click", () => {
      resetAll();
      const firstSlider = form.querySelector('input[type="range"]');
      if (firstSlider) firstSlider.focus({ preventScroll: true });
    });
  }

  if (els.retake) {
    els.retake.addEventListener("click", () => {
      resetAll();
      els.checkin.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "start",
      });
      const firstSlider = form.querySelector('input[type="range"]');
      if (firstSlider) firstSlider.focus({ preventScroll: true });
    });
  }

  if (els.copy) {
    els.copy.addEventListener("click", async () => {
      if (!lastResult) return;
      try {
        await navigator.clipboard.writeText(buildSummaryText(lastResult));
        showCopyNote("Summary copied to your clipboard.");
      } catch (error) {
        showCopyNote("Clipboard blocked — select the reading and copy it manually.");
      }
    });
  }

  if (els.share) {
    els.share.addEventListener("click", async () => {
      if (!lastResult) return;
      const url = shareUrlFor(lastResult);
      try {
        await navigator.clipboard.writeText(url);
        showCopyNote("Share link copied — anyone who opens it sees this reading.");
      } catch (error) {
        syncShareHash(lastResult);
        showCopyNote("Clipboard blocked — copy the link from your address bar.");
      }
    });
  }

  if (els.sharedTake) {
    els.sharedTake.addEventListener("click", () => {
      if (els.nameInput) els.nameInput.value = "";
      updateNameBadge();
      resetAll();
      els.checkin.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "start",
      });
      const firstSlider = form.querySelector('input[type="range"]');
      if (firstSlider) firstSlider.focus({ preventScroll: true });
    });
  }

  if (els.historyClear) {
    els.historyClear.addEventListener("click", () => {
      if (historyEntries.length === 0) return;
      if (!clearArmed) {
        clearArmed = true;
        els.historyClear.textContent =
          "Click again to clear " +
          historyEntries.length +
          (historyEntries.length === 1 ? " check-in" : " check-ins");
        window.clearTimeout(clearTimer);
        clearTimer = window.setTimeout(disarmHistoryClear, 5000);
        return;
      }
      disarmHistoryClear();
      historyEntries = [];
      persistHistory();
      activeHistoryId = null;
      renderHistory();
      showHistoryNote("History cleared. New check-ins will be saved here again.");
    });
  }

  window.addEventListener("hashchange", () => {
    const shared = readShareHash();
    if (!shared) return;
    if (
      lastResult &&
      encodeAnswers(lastResult.answersObj) === encodeAnswers(shared.answers) &&
      (lastResult.subjectName || "") === shared.name
    ) {
      return;
    }
    openSharedLink(shared);
  });

  window.addEventListener(
    "scroll",
    () => {
      if (scrollTicking) return;
      scrollTicking = true;
      window.requestAnimationFrame(() => {
        scrollTicking = false;
        updateMobileBar();
      });
    },
    { passive: true }
  );
  window.addEventListener("resize", updateMobileBar);

  /* ---------- init ---------- */

  QUESTIONS.forEach((question) => {
    if (question.kind !== "scale") return;
    const input = sliderFor(question.id);
    if (!input) return;
    paintSlider(input);
    input.setAttribute("aria-valuetext", "Not set");
  });

  updateNameBadge();
  updateProgress();
  renderHistory();

  const initialShare = readShareHash();
  if (initialShare) {
    // Reloading your own result keeps it as yours; only links that do not match a saved
    // check-in are presented as someone else's shared reading.
    const localMatch = historyEntries.find(
      (entry) =>
        encodeAnswers(entry.answers) === encodeAnswers(initialShare.answers) &&
        (entry.name || "") === (initialShare.name || "")
    );
    if (localMatch) {
      openHistoryEntry(localMatch.id);
    } else {
      openSharedLink(initialShare);
    }
  }
})();
