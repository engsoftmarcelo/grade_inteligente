(function () {
  "use strict";

  /* ============================================================
     Data + derived structures
     ============================================================ */
  const DATA = window.CURRICULUM_DATA;
  const subjects = DATA.subjects;
  const byId = new Map(subjects.map((s) => [s.id, s]));
  const periods = [...new Set(subjects.map((s) => s.period))].sort((a, b) => a - b);
  const totalHours = DATA.totalHours || subjects.reduce((t, s) => t + (s.hours || 0), 0);
  const trailDefs = DATA.trailDefinitions || {};
  // Chave mantida do nome antigo ("Grade Inteligente") para preservar o progresso salvo.
  const STORAGE_KEY = "grade-inteligente-v7";
  const LEGACY_KEYS = ["grade-inteligente-v6"];

  const directDependents = buildDependents("prerequisites");
  const coreqDependents = buildDependents("corequisites");
  const downstreamCache = new Map();

  const TABS = [
    { id: "inicio", emoji: "🏠", label: "Início" },
    { id: "mapa", emoji: "🗺️", label: "Mapa" },
    { id: "trilhas", emoji: "🧭", label: "Trilhas" },
  ];

  const KIND = {
    done: { emoji: "✅", label: "Feita", cls: "is-done" },
    studying: { emoji: "🎯", label: "Cursando", cls: "is-studying" },
    failed: { emoji: "↩️", label: "Refazer", cls: "is-failed" },
    blocked: { emoji: "🔒", label: "Travada", cls: "is-blocked" },
    together: { emoji: "🤝", label: "Puxa junto", cls: "is-together" },
    ready: { emoji: "⚡", label: "Liberada", cls: "is-ready" },
  };

  const TRAIL_META = {
    frontend: { emoji: "🎨" },
    backend: { emoji: "⚙️" },
    "dados-ia": { emoji: "🤖" },
    "devops-sre": { emoji: "☁️" },
    "produto-ux": { emoji: "🧩" },
    "pesquisa-tcc": { emoji: "🔬" },
    portfolio: { emoji: "🚀" },
  };

  const MAP_FILTERS = [
    { id: "all", emoji: "🎓", label: "Tudo" },
    { id: "ready", emoji: "⚡", label: "Posso fazer" },
    { id: "blocked", emoji: "🔒", label: "Travadas" },
    { id: "studying", emoji: "🎯", label: "Cursando" },
    { id: "done", emoji: "✅", label: "Feitas" },
  ];

  // Cargas calibradas pela matriz real (média de ~565h por período).
  const LOADS = [
    { id: 420, label: "Leve", note: "~420h" },
    { id: 565, label: "Normal", note: "~565h · o da grade" },
    { id: 700, label: "Acelerado", note: "~700h" },
  ];

  /* ============================================================
     State
     ============================================================ */
  const defaultState = {
    status: {}, // id -> 'done' | 'studying' | 'failed'
    basket: [],
    customNames: {}, // id -> nome escolhido (optativas)
    planAhead: false,
    load: 565,
    theme: null, // null = segue o sistema
    touched: false,
  };

  // Estado de UI: vive só na sessão, nunca vai pro localStorage.
  const ui = {
    tab: "inicio",
    mapFilter: "all",
    query: "",
    trailFocus: null,
    chainFocus: null,
    reviewOpen: false,
  };

  let state = loadState();
  let openSubjectId = null;
  let lastFocused = null;

  const nodes = {
    screen: document.getElementById("screen"),
    tabbar: document.getElementById("tabbar"),
    appbarProgress: document.getElementById("appbarProgress"),
    sheetRoot: document.getElementById("sheetRoot"),
    sheet: document.getElementById("sheet"),
    sheetBackdrop: document.getElementById("sheetBackdrop"),
    toastWrap: document.getElementById("toastWrap"),
    menuBtn: document.getElementById("menuBtn"),
    menuPop: document.getElementById("menuPop"),
    themeEmoji: document.getElementById("themeEmoji"),
    importInput: document.getElementById("importInput"),
  };

  /* ============================================================
     Init
     ============================================================ */
  injectDefs();
  applyTheme();
  bindGlobalEvents();
  render();
  registerServiceWorker();

  /* ============================================================
     Persistence
     ============================================================ */
  function loadState() {
    const parsed = readJson(STORAGE_KEY) || migrateLegacy();
    if (!parsed || typeof parsed !== "object") return { ...defaultState };
    return {
      ...defaultState,
      ...pick(parsed, Object.keys(defaultState)),
      status: sanitizeStatus(parsed.status),
      basket: Array.isArray(parsed.basket) ? parsed.basket.filter((id) => byId.has(id)) : [],
      customNames: sanitizeCustomNames(parsed.customNames),
      load: LOADS.some((l) => l.id === parsed.load) ? parsed.load : defaultState.load,
    };
  }

  function migrateLegacy() {
    for (const key of LEGACY_KEYS) {
      const old = readJson(key);
      if (old && typeof old === "object") {
        const loadMap = { 360: 420, 480: 565, 600: 700 };
        old.load = loadMap[old.load] || defaultState.load;
        try {
          localStorage.removeItem(key);
        } catch (err) {
          /* ignore */
        }
        return old;
      }
    }
    return null;
  }

  function readJson(key) {
    try {
      return JSON.parse(localStorage.getItem(key) || "null");
    } catch (err) {
      return null;
    }
  }

  function pick(obj, keys) {
    const out = {};
    keys.forEach((k) => {
      if (obj[k] !== undefined) out[k] = obj[k];
    });
    return out;
  }

  function sanitizeStatus(status) {
    const clean = {};
    if (status && typeof status === "object") {
      Object.entries(status).forEach(([id, value]) => {
        if (byId.has(id) && ["done", "studying", "failed"].includes(value)) clean[id] = value;
      });
    }
    return clean;
  }

  function sanitizeCustomNames(names) {
    const clean = {};
    if (names && typeof names === "object") {
      Object.entries(names).forEach(([id, value]) => {
        if (byId.has(id) && typeof value === "string" && value.trim()) clean[id] = value.trim().slice(0, 80);
      });
    }
    return clean;
  }

  function persist() {
    try {
      const snapshot = {
        status: state.status,
        basket: state.basket,
        customNames: state.customNames,
        planAhead: state.planAhead,
        load: state.load,
        theme: state.theme,
        touched: state.touched,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch (err) {
      /* ignore quota */
    }
  }

  /* ============================================================
     Status helpers + classification
     ============================================================ */
  function getStatus(id) {
    return state.status[id] || "pending";
  }
  function isDone(id) {
    return getStatus(id) === "done";
  }
  function idsByStatus(status) {
    return subjects.filter((s) => getStatus(s.id) === status).map((s) => s.id);
  }
  function completedSet() {
    return new Set(idsByStatus("done"));
  }
  function statusEmpty() {
    return Object.keys(state.status).length === 0;
  }

  function classify(subject) {
    const status = getStatus(subject.id);
    if (status === "done") return { kind: "done" };
    if (status === "studying") return { kind: "studying" };
    if (status === "failed") return { kind: "failed" };

    const done = completedSet();
    const studying = new Set(idsByStatus("studying"));

    const missing = subject.prerequisites.filter((id) => !done.has(id));
    const assumed = state.planAhead ? missing.filter((id) => studying.has(id)) : [];
    const hardMissing = missing.filter((id) => !(state.planAhead && studying.has(id)));
    if (hardMissing.length) return { kind: "blocked", missing: hardMissing };

    const planned = new Set([...state.basket, ...studying]);
    const missingCo = subject.corequisites.filter((id) => !done.has(id) && !planned.has(id));
    if (missingCo.length) return { kind: "together", missingCo, assumed };

    return { kind: "ready", assumed };
  }

  function canEnroll(kind) {
    return kind === "ready" || kind === "together" || kind === "failed";
  }

  function reasonText(subject, info) {
    const c = info || classify(subject);
    const names = (ids) => ids.map((id) => escapeHtml(nameOf(id))).join(", ");
    if (c.kind === "blocked") return `Falta fazer <b>${names(c.missing)}</b>`;
    if (c.kind === "together") return `Cursar junto com <b>${names(c.missingCo)}</b>`;
    if (c.kind === "ready") {
      if (c.assumed && c.assumed.length) return `Libera se você passar em <b>${names(c.assumed)}</b> 🤞`;
      return "Pré-requisitos cumpridos. Bora! ⚡";
    }
    if (c.kind === "studying") return "Você está cursando agora 🎯";
    if (c.kind === "failed") return "Reprovada trava a cadeia — prioriza ela 💪";
    if (c.kind === "done") {
      const unlocked = directDependents.get(subject.id) || [];
      return unlocked.length ? `Liberou <b>${plural(unlocked.length, "matéria", "matérias")}</b>` : "Concluída";
    }
    return "";
  }

  /* ============================================================
     Misc helpers
     ============================================================ */
  function nameOf(id) {
    const s = byId.get(id);
    if (!s) return id;
    const custom = state.customNames[id];
    return custom ? `${s.name}: ${custom}` : s.name;
  }
  function isElective(subject) {
    return /^optativa/.test(subject.id);
  }
  function sumHours(ids) {
    return ids.reduce((t, id) => t + (byId.get(id)?.hours || 0), 0);
  }
  function clamp(v, min, max) {
    return Math.min(Math.max(v, min), max);
  }
  function plural(count, one, many) {
    return `${count} ${count === 1 ? one : many}`;
  }
  function em(emoji) {
    return `<span aria-hidden="true">${emoji}</span>`;
  }
  function normalize(value) {
    return String(value || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  }
  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#039;");
  }
  function trailLabel(id) {
    return trailDefs[id]?.label || id;
  }
  function trailEmoji(id) {
    return TRAIL_META[id]?.emoji || "🧭";
  }
  function effortInfo(subject) {
    const score = clamp(subject.effortScore || 3, 1, 5);
    const label = score <= 2 ? "Leve" : score === 3 ? "Média" : "Pesada";
    const cls = score <= 2 ? "e-low" : score === 3 ? "e-mid" : "e-high";
    return { score, label, cls };
  }
  function effortDots(subject) {
    const eff = effortInfo(subject);
    const dots = Array.from({ length: 5 }, (_, i) => `<i class="${i < eff.score ? "on" : ""}"></i>`).join("");
    return `<span class="effort ${eff.cls}" title="Puxada da matéria: ${eff.label} (${eff.score}/5)">${dots}<span class="effort-label">${eff.label}</span></span>`;
  }
  function buildDependents(key) {
    const map = new Map(subjects.map((s) => [s.id, []]));
    subjects.forEach((s) => {
      (s[key] || []).forEach((reqId) => {
        if (!map.has(reqId)) map.set(reqId, []);
        map.get(reqId).push(s.id);
      });
    });
    return map;
  }
  function downstreamCount(id) {
    if (downstreamCache.has(id)) return downstreamCache.get(id);
    const visited = new Set();
    const stack = [...(directDependents.get(id) || []), ...(coreqDependents.get(id) || [])];
    while (stack.length) {
      const next = stack.pop();
      if (visited.has(next)) continue;
      visited.add(next);
      stack.push(...(directDependents.get(next) || []), ...(coreqDependents.get(next) || []));
    }
    downstreamCache.set(id, visited.size);
    return visited.size;
  }
  function chainSet(id) {
    const set = new Set([id]);
    // ancestrais (pré e correquisitos)
    const up = [id];
    while (up.length) {
      const cur = byId.get(up.pop());
      if (!cur) continue;
      [...cur.prerequisites, ...cur.corequisites].forEach((p) => {
        if (!set.has(p)) {
          set.add(p);
          up.push(p);
        }
      });
    }
    // descendentes
    const down = [id];
    while (down.length) {
      const cur = down.pop();
      [...(directDependents.get(cur) || []), ...(coreqDependents.get(cur) || [])].forEach((d) => {
        if (!set.has(d)) {
          set.add(d);
          down.push(d);
        }
      });
    }
    return set;
  }

  /* ============================================================
     Progress metrics + projeção de formatura
     ============================================================ */
  function progress() {
    const doneIds = idsByStatus("done");
    const hoursDone = sumHours(doneIds);
    const pct = totalHours ? Math.round((hoursDone / totalHours) * 100) : 0;
    return {
      pct: clamp(pct, 0, 100),
      doneCount: doneIds.length,
      total: subjects.length,
      hoursDone,
      studying: idsByStatus("studying").length,
      ready: subjects.filter((s) => canEnroll(classify(s).kind)).length,
    };
  }

  function graduationForecast() {
    const hoursDone = sumHours(idsByStatus("done"));
    const hoursStudying = sumHours(idsByStatus("studying"));
    const hoursLeft = Math.max(0, totalHours - hoursDone);
    if (hoursLeft <= 0) return null;

    let semesters;
    if (hoursStudying > 0) {
      const afterCurrent = Math.max(0, hoursLeft - hoursStudying);
      semesters = 1 + Math.ceil(afterCurrent / state.load);
    } else {
      semesters = Math.ceil(hoursLeft / state.load);
    }

    const now = new Date();
    const half = now.getMonth() < 6 ? 1 : 2; // jan–jun = /1, jul–dez = /2
    const index = now.getFullYear() * 2 + (half - 1) + (semesters - 1);
    return {
      semesters,
      label: `${Math.floor(index / 2)}/${(index % 2) + 1}`,
    };
  }

  /* ============================================================
     Render router
     ============================================================ */
  function render() {
    renderTabbar();
    renderAppbarProgress();
    if (ui.tab === "inicio") renderInicio();
    else if (ui.tab === "mapa") renderMapa();
    else if (ui.tab === "trilhas") renderTrilhas();
  }

  function renderTabbar() {
    nodes.tabbar.innerHTML = TABS.map(
      (t) => `
      <button class="tab ${ui.tab === t.id ? "active" : ""}" data-act="tab" data-tab="${t.id}" aria-current="${ui.tab === t.id ? "page" : "false"}">
        <span class="tab-emoji" aria-hidden="true">${t.emoji}</span>
        <span>${t.label}</span>
      </button>`
    ).join("");
  }

  function renderAppbarProgress() {
    const p = progress();
    nodes.appbarProgress.innerHTML = `${miniRing(p.pct)}<span>${p.pct}% do curso</span>`;
  }

  /* ============================================================
     INÍCIO
     ============================================================ */
  function renderInicio() {
    if (!state.touched && statusEmpty()) {
      nodes.screen.innerHTML = onboardHTML();
      return;
    }

    const p = progress();
    const ready = subjects
      .filter((s) => {
        const k = classify(s).kind;
        return k === "ready" || k === "together";
      })
      .sort((a, b) => downstreamCount(b.id) - downstreamCount(a.id) || a.period - b.period);
    const studying = idsByStatus("studying").map((id) => byId.get(id));
    const failed = idsByStatus("failed").map((id) => byId.get(id));
    const almost = nextUnlocks();

    let html = heroHTML(p);

    if (studying.length) {
      html += cursandoSection(studying);
    }

    if (failed.length) {
      html += `
        <section class="section">
          <div class="section-head">
            <h2>${em("↩️")} Pra refazer</h2>
            <span class="count">${failed.length}</span>
          </div>
          <p class="section-sub">Reprovadas seguram toda a cadeia de matérias que dependem delas. Encaixe primeiro.</p>
          ${cardGrid(failed, { addBtn: true })}
        </section>`;
    }

    html += `
      <section class="section">
        <div class="section-head">
          <h2>${em("⚡")} Liberadas pra você</h2>
          <span class="count">${plural(ready.length, "disponível", "disponíveis")}</span>
        </div>
        <p class="section-sub">Pré-requisitos cumpridos — pode matricular já. As que liberam mais matérias vêm primeiro.</p>
        ${ready.length ? cardGrid(ready.slice(0, 6), { addBtn: true }) : emptyInline("Nenhuma liberada ainda — marque o que você já fez pra desbloquear.")}
        ${ready.length > 6 ? `<div class="btn-row" style="margin-top:12px"><button class="btn btn-ghost btn-block" data-act="goto-ready">Ver todas as ${ready.length} no mapa →</button></div>` : ""}
      </section>`;

    if (almost.length) {
      html += `
        <section class="section">
          <div class="section-head"><h2>${em("🔓")} Quase lá</h2></div>
          <p class="section-sub">Falta só 1 matéria pra desbloquear estas.</p>
          <div class="card-grid">${almost.map((a) => almostCard(a)).join("")}</div>
        </section>`;
    }

    html += `<section class="section">${basketHTML()}</section>`;

    nodes.screen.innerHTML = html;
  }

  function cursandoSection(studying) {
    if (ui.reviewOpen) {
      return `
        <section class="section">
          <div class="section-head">
            <h2>${em("🏁")} Fechando o semestre</h2>
            <button class="count review-cancel" data-act="review-close">cancelar</button>
          </div>
          <p class="section-sub">Como foi em cada uma? Marque e siga o baile.</p>
          <div class="review-list">
            ${studying
              .map(
                (s) => `
              <div class="review-row">
                <span class="rr-name">${escapeHtml(nameOf(s.id))}</span>
                <span class="rr-actions">
                  <button class="rr-pass" data-act="review-pass" data-id="${s.id}">${em("✅")} Passei</button>
                  <button class="rr-fail" data-act="review-fail" data-id="${s.id}">${em("↩️")} Refazer</button>
                </span>
              </div>`
              )
              .join("")}
          </div>
        </section>`;
    }
    return `
      <section class="section">
        <div class="section-head">
          <h2>${em("🎯")} Cursando agora</h2>
          <span class="count">${studying.length}</span>
        </div>
        ${cardGrid(studying)}
        <div class="btn-row" style="margin-top:12px">
          <button class="btn btn-ghost" data-act="review-open">${em("🏁")} Fechar semestre</button>
        </div>
      </section>`;
  }

  function heroHTML(p) {
    const headline =
      p.pct >= 100 ? "Curso completo! 🎉" :
      p.pct >= 75 ? "Reta final, formando! 🏁" :
      p.pct >= 40 ? "Mandando bem, segue o ritmo 🔥" :
      p.pct > 0 ? "Sua jornada começou 🚀" : "Bora desbloquear seu mapa 🚀";
    const left = Math.max(0, p.total - p.doneCount);
    const hoursLeft = Math.max(0, totalHours - p.hoursDone);
    const forecast = graduationForecast();
    const forecastLine = forecast
      ? `<p class="hero-forecast">${em("🎓")} No ritmo <b>${escapeHtml(currentLoadLabel())}</b> (${state.load}h/semestre): mais ${plural(forecast.semesters, "semestre", "semestres")} — formatura por volta de <b>${forecast.label}</b>.</p>`
      : "";
    return `
      <section class="hero">
        <div class="ring">
          ${bigRing(p.pct)}
          <div class="ring-label"><b>${p.pct}%</b><span>rumo ao diploma</span></div>
        </div>
        <div class="hero-body">
          <h1>${headline}</h1>
          <p>Faltam <b>${left}</b> matérias e <b>${hoursLeft.toLocaleString("pt-BR")}h</b> pra concluir.</p>
          ${forecastLine}
          <div class="hero-stats">
            <div class="stat-pill"><b>${p.doneCount}/${p.total}</b><span>matérias feitas</span></div>
            <div class="stat-pill"><b>${p.ready}</b><span>liberadas</span></div>
            <div class="stat-pill"><b>${p.studying}</b><span>cursando</span></div>
          </div>
        </div>
      </section>`;
  }

  function currentLoadLabel() {
    return LOADS.find((l) => l.id === state.load)?.label || `${state.load}h`;
  }

  function onboardHTML() {
    return `
      <section class="onboard">
        <div class="big" aria-hidden="true">🚀</div>
        <div class="lead">Comece em 5 segundos</div>
        <h1>Onde você está no curso?</h1>
        <p>Toque no período que você <b>já terminou</b> — eu marco tudo até ali como feito e desbloqueio o que você pode cursar agora. Reprovou ou adiantou algo? Depois é só ajustar tocando na matéria.</p>
        <div class="period-quick">
          ${periods.map((n) => `<button data-act="period-fill" data-period="${n}" aria-label="Terminei o ${n}º período">${n}º</button>`).join("")}
        </div>
        <div class="hint">Tá começando agora? <button class="btn btn-ghost" style="padding:6px 12px;font-size:13px" data-act="start-fresh">Tô no comecinho 👶</button></div>
      </section>`;
  }

  function nextUnlocks() {
    const done = completedSet();
    const studying = new Set(idsByStatus("studying"));
    const out = [];
    subjects.forEach((s) => {
      if (getStatus(s.id) !== "pending") return;
      const missing = s.prerequisites.filter(
        (id) => !done.has(id) && !(state.planAhead && studying.has(id))
      );
      if (missing.length === 1) {
        out.push({ subject: s, missingId: missing[0] });
      }
    });
    return out
      .sort((a, b) => downstreamCount(b.subject.id) - downstreamCount(a.subject.id))
      .slice(0, 4);
  }

  function almostCard(a) {
    return `
      <div class="subject is-blocked" data-act="open" data-id="${a.subject.id}" role="button" tabindex="0">
        <div class="s-top">
          <span class="s-emoji" aria-hidden="true">🔓</span>
          <span class="s-name">${escapeHtml(nameOf(a.subject.id))}</span>
        </div>
        <div class="s-reason">Falta só <b>${escapeHtml(nameOf(a.missingId))}</b></div>
      </div>`;
  }

  /* ============================================================
     MAPA
     ============================================================ */
  function renderMapa() {
    const scope = mapScope();
    const counts = filterCounts(scope);
    let html = `
      <div class="search">
        <input id="searchInput" type="search" placeholder="Buscar matéria, requisito ou trilha…" aria-label="Buscar matéria, requisito ou trilha" value="${escapeHtml(ui.query)}" />
      </div>
      ${focusBanner()}
      <div class="chips" role="tablist" aria-label="Filtrar por status">
        ${MAP_FILTERS.map(
          (f) => `<button class="chip ${ui.mapFilter === f.id ? "active" : ""}" data-act="filter" data-filter="${f.id}">
            <span>${em(f.emoji)} ${f.label}</span><span class="chip-n">${counts[f.id]}</span>
          </button>`
        ).join("")}
      </div>`;

    const list = scope.filter((s) => matchesQuery(s) && matchesStatusFilter(s));

    if (!list.length) {
      html += emptyState("🔍", "Nada por aqui", "Tente outro filtro ou busca.");
      nodes.screen.innerHTML = html;
      afterMapRender();
      return;
    }

    periods.forEach((period) => {
      const inPeriod = list.filter((s) => s.period === period);
      if (!inPeriod.length) return;
      const all = subjects.filter((s) => s.period === period);
      const doneN = all.filter((s) => isDone(s.id)).length;
      const pct = Math.round((doneN / all.length) * 100);
      html += `
        <section class="period-block">
          <div class="period-bar">
            <span class="p-num" aria-hidden="true">${period}</span>
            <span class="p-title">${period}º período</span>
            <span class="p-track"><i style="width:${pct}%"></i></span>
            <span class="p-pct">${doneN}/${all.length}</span>
          </div>
          ${cardGrid(inPeriod, { addBtn: true })}
        </section>`;
    });

    nodes.screen.innerHTML = html;
    afterMapRender();
  }

  function focusBanner() {
    if (ui.chainFocus) {
      return `
        <div class="map-note">
          <span>${em("🔗")} Cadeia de <b>${escapeHtml(nameOf(ui.chainFocus))}</b> — pré-requisitos e o que ela destrava</span>
          <button data-act="clear-focus">limpar ✕</button>
        </div>`;
    }
    if (ui.trailFocus) {
      return `
        <div class="map-note">
          <span>${em(trailEmoji(ui.trailFocus))} Trilha <b>${escapeHtml(trailLabel(ui.trailFocus))}</b></span>
          <button data-act="clear-focus">limpar ✕</button>
        </div>`;
    }
    return "";
  }

  function mapScope() {
    if (ui.chainFocus) {
      const set = chainSet(ui.chainFocus);
      return subjects.filter((s) => set.has(s.id));
    }
    if (ui.trailFocus) {
      return subjects.filter((s) => (s.trails || []).includes(ui.trailFocus));
    }
    return subjects;
  }

  function afterMapRender() {
    const input = document.getElementById("searchInput");
    if (input) {
      input.addEventListener("input", (e) => {
        ui.query = e.target.value;
        renderMapaBody();
      });
    }
  }

  function renderMapaBody() {
    // re-renderiza o mapa preservando foco e cursor da busca
    const input = document.getElementById("searchInput");
    const caret = input ? input.selectionStart : null;
    renderMapa();
    const newInput = document.getElementById("searchInput");
    if (newInput && document.activeElement !== newInput) {
      newInput.focus();
      if (caret != null) newInput.setSelectionRange(caret, caret);
    }
  }

  function matchesQuery(s) {
    const q = normalize(ui.query);
    if (!q) return true;
    const reqNames = [...s.prerequisites, ...s.corequisites].map(nameOf).join(" ");
    const trails = (s.trails || []).map(trailLabel).join(" ");
    const custom = state.customNames[s.id] || "";
    const hay = normalize(
      `${s.name} ${custom} ${(s.aliases || []).join(" ")} ${s.period}o periodo ${reqNames} ${trails} ${(s.skills || []).join(" ")} ${s.description || ""}`
    );
    return hay.includes(q);
  }

  function matchesStatusFilter(s) {
    if (ui.mapFilter === "all") return true;
    const k = classify(s).kind;
    if (ui.mapFilter === "ready") return k === "ready" || k === "together";
    return k === ui.mapFilter;
  }

  function filterCounts(scope) {
    const c = { all: 0, ready: 0, blocked: 0, studying: 0, done: 0 };
    scope.forEach((s) => {
      if (!matchesQuery(s)) return;
      c.all += 1;
      const k = classify(s).kind;
      if (k === "ready" || k === "together") c.ready += 1;
      else if (c[k] != null) c[k] += 1;
    });
    return c;
  }

  /* ============================================================
     TRILHAS
     ============================================================ */
  function renderTrilhas() {
    const trailIds = Object.keys(trailDefs).filter((id) => subjects.some((s) => (s.trails || []).includes(id)));
    const general = subjects.filter((s) => !(s.trails || []).length);
    const generalDone = general.filter((s) => isDone(s.id)).length;
    let html = `
      <section class="section" style="margin-top:6px">
        <div class="section-head"><h2>${em("🧭")} Pra onde você quer ir?</h2></div>
        <p class="section-sub">Toque numa carreira pra ver no mapa as matérias que constroem ela. Cada barra é o quanto você já avançou nessa trilha.</p>
        <div class="trail-grid">
          ${trailIds.map((id) => trailCard(id)).join("")}
        </div>
      </section>
      <section class="section">
        <div class="section-head"><h2>${em("🎓")} Formação geral</h2></div>
        <p class="section-sub">Filosofia, cultura, cidadania e optativas: contam pro diploma, mas não definem carreira. ${generalDone}/${general.length} feitas.</p>
        <div class="card-grid">${general.map((s) => subjectCard(s)).join("")}</div>
      </section>`;
    nodes.screen.innerHTML = html;
  }

  function trailCard(id) {
    const inTrail = subjects.filter((s) => (s.trails || []).includes(id));
    const total = sumHours(inTrail.map((s) => s.id));
    const doneH = sumHours(inTrail.filter((s) => isDone(s.id)).map((s) => s.id));
    const pct = total ? Math.round((doneH / total) * 100) : 0;
    const doneN = inTrail.filter((s) => isDone(s.id)).length;
    const active = ui.trailFocus === id;
    return `
      <button class="trail-card ${active ? "active" : ""}" data-act="trail" data-trail="${id}">
        <div class="trail-top">
          <span class="trail-ico" aria-hidden="true">${trailEmoji(id)}</span>
          <div>
            <b>${escapeHtml(trailLabel(id))}</b><br />
            <span>${plural(inTrail.length, "matéria", "matérias")}${active ? " · ver no mapa ↗" : ""}</span>
          </div>
        </div>
        <p>${escapeHtml(trailDefs[id]?.description || "")}</p>
        <div class="trail-prog"><i style="width:${pct}%"></i></div>
        <div class="trail-foot"><span><b>${pct}%</b> concluído</span><span>${doneN}/${inTrail.length} feitas</span></div>
      </button>`;
  }

  /* ============================================================
     Shared card builders
     ============================================================ */
  function cardGrid(list, opts) {
    return `<div class="card-grid">${list.map((s) => subjectCard(s, opts)).join("")}</div>`;
  }

  function subjectCard(subject, opts) {
    const info = classify(subject);
    const kind = KIND[info.kind];
    const unlocks = downstreamCount(subject.id);
    const inBasket = state.basket.includes(subject.id);
    const canAdd = opts && opts.addBtn && canEnroll(info.kind);

    return `
      <div class="subject ${kind.cls}" data-act="open" data-id="${subject.id}" role="button" tabindex="0">
        <div class="s-top">
          <span class="s-emoji" aria-hidden="true">${kind.emoji}</span>
          <span class="s-name">${escapeHtml(nameOf(subject.id))}</span>
        </div>
        <div class="s-meta">
          <span class="badge">${info.kind === "studying" ? '<span class="pulse"></span>' : em(kind.emoji)} ${kind.label}</span>
          <span class="dot"></span><span>${subject.period}º per.</span>
          <span class="dot"></span><span>${subject.hours}h</span>
          <span class="dot"></span>${effortDots(subject)}
        </div>
        <div class="s-reason">${reasonText(subject, info)}${unlocks >= 4 ? ` · ${em("🔓")} abre ${unlocks} no total` : ""}</div>
        ${canAdd ? `<button class="btn ${inBasket ? "btn-ghost" : "btn-primary"} s-add" data-act="${inBasket ? "basket-remove" : "basket-add"}" data-id="${subject.id}">${inBasket ? "✓ no semestre" : "+ semestre"}</button>` : ""}
      </div>`;
  }

  /* ============================================================
     Semester basket
     ============================================================ */
  function basketHTML() {
    const ids = state.basket.filter((id) => byId.has(id));
    const hours = sumHours(ids);
    const pct = clamp(Math.round((hours / state.load) * 100), 0, 100);
    const over = hours > state.load;
    const issues = ids.filter((id) => classify(byId.get(id)).kind === "blocked");

    return `
      <div class="basket">
        <div class="basket-head">
          <b>${em("📅")} Meu próximo semestre</b>
          ${ids.length ? `<button class="tag" data-act="basket-clear" style="cursor:pointer">limpar</button>` : ""}
        </div>
        <label class="plan-toggle">
          <input type="checkbox" data-act="plan-ahead" ${state.planAhead ? "checked" : ""} />
          <span class="pt-track" aria-hidden="true"><span class="pt-thumb"></span></span>
          <span class="pt-text"><b>Modo matrícula</b> — considerar que vou passar no que estou cursando</span>
        </label>
        <div class="load-presets">
          ${LOADS.map((l) => `<button class="${state.load === l.id ? "active" : ""}" data-act="load" data-load="${l.id}">${l.label}<br /><span style="font-weight:600;opacity:.7">${l.note}</span></button>`).join("")}
        </div>
        <div class="load-meter ${over ? "over" : ""}"><i style="width:${pct}%"></i></div>
        <div class="load-info">
          <span><b>${hours}h</b> de ${state.load}h</span>
          <span class="${over ? "over-txt" : ""}">${over ? "⚠️ semestre pesado" : plural(ids.length, "matéria", "matérias")}</span>
        </div>
        ${
          issues.length
            ? `<div class="basket-warn">${em("⚠️")} ${issues.length === 1 ? "Uma matéria do plano ficou travada" : `${issues.length} matérias do plano ficaram travadas`} — o pré-requisito foi desmarcado.</div>`
            : ""
        }
        ${
          ids.length
            ? `<div class="basket-chips">${ids
                .map((id) => {
                  const blocked = issues.includes(id);
                  return `<span class="basket-chip ${blocked ? "warn" : ""}">${blocked ? em("⚠️") : ""}${escapeHtml(nameOf(id))}<button data-act="basket-remove" data-id="${id}" aria-label="Remover ${escapeHtml(nameOf(id))} do plano">✕</button></span>`;
                })
                .join("")}</div>`
            : `<div class="basket-empty">Toque em <b>+ semestre</b> nas matérias liberadas, ou peça uma sugestão automática.</div>`
        }
        <div class="btn-row">
          <button class="btn btn-primary" data-act="basket-suggest">${em("✨")} Sugerir matérias</button>
          ${ids.length ? `<button class="btn btn-ghost" data-act="goto-ready">+ adicionar mais</button>` : ""}
        </div>
      </div>`;
  }

  function suggestSemester() {
    const planned = new Set([...state.basket, ...idsByStatus("studying")]);
    const failedFirst = subjects.filter(
      (s) => getStatus(s.id) === "failed" && !state.basket.includes(s.id)
    );
    const enrollable = subjects
      .filter((s) => {
        const k = classify(s).kind;
        return (k === "ready" || k === "together") && !state.basket.includes(s.id);
      })
      .sort((a, b) => downstreamCount(b.id) - downstreamCount(a.id) || a.period - b.period);

    const picked = [...state.basket];
    let hours = sumHours(picked);
    [...failedFirst, ...enrollable].forEach((s) => {
      const bundle = coreqBundle(s.id, planned);
      const add = bundle.filter((id) => !picked.includes(id));
      const addHours = sumHours(add);
      if (hours + addHours <= state.load) {
        add.forEach((id) => {
          picked.push(id);
          planned.add(id);
        });
        hours += addHours;
      }
    });
    const addedNew = picked.length > state.basket.length;
    state.basket = picked;
    persist();
    toast(addedNew ? "Semestre sugerido ✨" : "Nada novo coube no seu ritmo atual 🤷");
    render();
  }

  function coreqBundle(id, planned) {
    const done = completedSet();
    const bundle = new Set([id]);
    const stack = [id];
    while (stack.length) {
      const cur = byId.get(stack.pop());
      if (!cur) continue;
      cur.corequisites.forEach((co) => {
        if (!done.has(co) && !planned.has(co) && !bundle.has(co)) {
          bundle.add(co);
          stack.push(co);
        }
      });
    }
    return [...bundle];
  }

  /* ============================================================
     Detail sheet
     ============================================================ */
  function openSheet(id) {
    openSubjectId = id;
    lastFocused = document.activeElement;
    renderSheet();
    nodes.sheetRoot.hidden = false;
    document.body.style.overflow = "hidden";
    nodes.sheet.focus();
  }
  function closeSheet() {
    nodes.sheetRoot.hidden = true;
    openSubjectId = null;
    document.body.style.overflow = "";
    if (lastFocused && document.contains(lastFocused)) lastFocused.focus();
    lastFocused = null;
  }

  function renderSheet() {
    const subject = byId.get(openSubjectId);
    if (!subject) return closeSheet();
    const info = classify(subject);
    const kind = KIND[info.kind];
    const status = getStatus(subject.id);
    const done = completedSet();
    const unlocks = directDependents.get(subject.id) || [];
    const total = downstreamCount(subject.id);
    const eff = effortInfo(subject);

    const bannerColor = {
      done: "var(--done-bg);color:var(--done)",
      studying: "var(--studying-bg);color:var(--studying)",
      ready: "var(--ready-bg);color:var(--brand-ink)",
      blocked: "var(--blocked-bg);color:var(--muted)",
      together: "var(--together-bg);color:var(--together)",
      failed: "var(--failed-bg);color:var(--failed)",
    }[info.kind];

    let blocks = "";

    // prerequisites
    if (subject.prerequisites.length) {
      blocks += `
        <div class="sheet-block">
          <div class="bl-title">${em("🔒")} Pra liberar, precisa de</div>
          <div class="req-list">
            ${subject.prerequisites
              .map((id) => {
                const ok = done.has(id);
                return `<button class="req-item ${ok ? "ok" : "miss"}" data-act="open" data-id="${id}">
                  <span class="ri-emoji" aria-hidden="true">${ok ? "✅" : "⬜"}</span>
                  <span class="ri-name">${escapeHtml(nameOf(id))}</span>
                  <span class="ri-state">${ok ? "feita" : "falta"}</span>
                </button>`;
              })
              .join("")}
          </div>
        </div>`;
    }

    // corequisites
    if (subject.corequisites.length) {
      blocks += `
        <div class="sheet-block">
          <div class="bl-title">${em("🤝")} Cursar junto com</div>
          <div class="req-list">
            ${subject.corequisites
              .map(
                (id) => `<button class="req-item" data-act="open" data-id="${id}">
                  <span class="ri-emoji" aria-hidden="true">${isDone(id) ? "✅" : "🔗"}</span>
                  <span class="ri-name">${escapeHtml(nameOf(id))}</span>
                </button>`
              )
              .join("")}
          </div>
        </div>`;
    }

    // unlocks
    if (unlocks.length) {
      blocks += `
        <div class="sheet-block">
          <div class="bl-title">${em("🔓")} Quando você fizer, libera</div>
          <div class="unlock-tags">
            ${unlocks.map((id) => `<button class="unlock-tag" data-act="open" data-id="${id}">${escapeHtml(nameOf(id))}</button>`).join("")}
          </div>
          ${total > unlocks.length ? `<p class="sheet-desc" style="margin-top:8px">No total, destrava <b>${plural(total, "matéria", "matérias")}</b> na cadeia. 🚀</p>` : ""}
        </div>`;
    }

    // revisar antes de pegar
    if ((subject.recommendedPrerequisites || []).length) {
      blocks += `
        <div class="sheet-block">
          <div class="bl-title">${em("🎒")} Antes de pegar, revise</div>
          <div class="unlock-tags">
            ${subject.recommendedPrerequisites.map((r) => `<span class="tag">${escapeHtml(r)}</span>`).join("")}
          </div>
        </div>`;
    }

    // trails + skills
    if ((subject.trails || []).length || (subject.skills || []).length) {
      blocks += `
        <div class="sheet-block">
          <div class="bl-title">${em("🧭")} Trilhas e habilidades</div>
          <div class="unlock-tags">
            ${(subject.trails || []).map((id) => `<span class="tag tag-trail">${em(trailEmoji(id))} ${escapeHtml(trailLabel(id))}</span>`).join("")}
            ${(subject.skills || []).map((sk) => `<span class="tag">${escapeHtml(sk)}</span>`).join("")}
          </div>
        </div>`;
    }

    // optativa: qual você escolheu?
    if (isElective(subject)) {
      blocks += `
        <div class="sheet-block">
          <div class="bl-title">${em("✏️")} Qual matéria você escolheu?</div>
          <input id="electiveName" class="elective-input" type="text" maxlength="80" placeholder="Ex.: Desenvolvimento de Jogos" value="${escapeHtml(state.customNames[subject.id] || "")}" />
        </div>`;
    }

    // deliverable / portfolio
    if (subject.deliverable) {
      blocks += `
        <div class="sheet-block">
          <div class="bl-title">${em("🛠️")} Você entrega</div>
          <p class="sheet-desc">${escapeHtml(subject.deliverable)}${subject.projectLine ? " <b>· vai pro portfólio</b> 🚀" : ""}</p>
        </div>`;
    }

    // description
    if (subject.description) {
      blocks += `
        <div class="sheet-block">
          <div class="bl-title">${em("📖")} O que você aprende</div>
          <p class="sheet-desc">${escapeHtml(subject.description)}</p>
        </div>`;
    }

    const canPlan = canEnroll(info.kind);
    const inBasket = state.basket.includes(subject.id);
    const hasChain = subject.prerequisites.length || subject.corequisites.length || unlocks.length;

    nodes.sheet.innerHTML = `
      <div class="sheet-grip" aria-hidden="true"></div>
      <button class="sheet-close" data-act="close-sheet" aria-label="Fechar">✕</button>
      <h2 id="sheetTitle">${escapeHtml(nameOf(subject.id))}</h2>
      <div class="sheet-meta">
        <span>${em("📅")} ${subject.period}º período</span>
        <span>${em("⏱️")} ${subject.hours}h</span>
        ${effortDots(subject)}
      </div>
      <div class="sheet-banner" style="background:${bannerColor}">
        <span class="b-emoji" aria-hidden="true">${kind.emoji}</span>
        <span>${kind.label} — ${stripTags(reasonText(subject, info))}</span>
      </div>
      ${blocks}
      ${hasChain ? `<button class="btn btn-ghost btn-block" data-act="chain" data-id="${subject.id}" style="margin-bottom:14px">${em("🗺️")} Ver a cadeia dela no mapa</button>` : ""}
      <div class="sheet-actions">
        <button class="act ${status === "done" ? "on-done active" : ""}" data-act="status" data-id="${subject.id}" data-status="done">${em("✅")} Já fiz</button>
        <button class="act ${status === "studying" ? "on-studying active" : ""}" data-act="status" data-id="${subject.id}" data-status="studying">${em("🎯")} Tô cursando</button>
        ${status === "studying" || status === "done" ? `<button class="act full ${status === "failed" ? "active" : ""}" data-act="status" data-id="${subject.id}" data-status="failed">${em("↩️")} Reprovei, vou refazer</button>` : status === "failed" ? `<button class="act full active on-failed" data-act="status" data-id="${subject.id}" data-status="failed">${em("↩️")} Marcada pra refazer</button>` : ""}
        ${canPlan ? `<button class="act on-add full ${inBasket ? "active" : ""}" data-act="${inBasket ? "basket-remove" : "basket-add"}" data-id="${subject.id}">${inBasket ? "✓ no próximo semestre" : `${em("📅")} Add no próximo semestre`}</button>` : ""}
        ${status !== "pending" ? `<button class="act full" data-act="status" data-id="${subject.id}" data-status="pending">${em("↩️")} Desmarcar</button>` : ""}
      </div>`;

    const electiveInput = document.getElementById("electiveName");
    if (electiveInput) {
      electiveInput.addEventListener("change", (e) => {
        const value = e.target.value.trim().slice(0, 80);
        if (value) state.customNames[subject.id] = value;
        else delete state.customNames[subject.id];
        persist();
        renderAppbarProgress();
      });
      electiveInput.addEventListener("keydown", (e) => e.stopPropagation());
    }
  }

  function stripTags(html) {
    return String(html).replace(/<[^>]*>/g, "");
  }

  /* ============================================================
     Actions
     ============================================================ */
  function setStatus(id, status) {
    if (status === "pending") delete state.status[id];
    else state.status[id] = status;
    if (status === "done" || status === "studying") {
      state.basket = state.basket.filter((b) => b !== id);
    }
    state.touched = true;
    downstreamCache.clear();
    persist();
  }

  function addToBasket(id) {
    const planned = new Set([...state.basket, ...idsByStatus("studying")]);
    const bundle = coreqBundle(id, planned);
    bundle.forEach((b) => {
      if (!state.basket.includes(b)) state.basket.push(b);
    });
    persist();
    toast(bundle.length > 1 ? "Adicionada com o correquisito 🤝" : "Adicionada ao semestre 📅");
  }

  function removeFromBasket(id) {
    state.basket = state.basket.filter((b) => b !== id);
    persist();
  }

  function fillUntilPeriod(period) {
    subjects.forEach((s) => {
      if (s.period <= period) state.status[s.id] = "done";
    });
    state.touched = true;
    downstreamCache.clear();
    persist();
    toast(`Tudo até o ${period}º marcado ✅ Reprovou algo? Ajusta na matéria.`);
    render();
  }

  function reviewResolve(id, status) {
    setStatus(id, status);
    if (!idsByStatus("studying").length) {
      ui.reviewOpen = false;
      toast("Semestre fechado! 🎉 Bora planejar o próximo.");
    }
    render();
  }

  /* ============================================================
     Theme / menu / data
     ============================================================ */
  function effectiveTheme() {
    if (state.theme === "light" || state.theme === "dark") return state.theme;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  }

  function applyTheme() {
    const theme = effectiveTheme();
    document.documentElement.dataset.theme = theme;
    if (nodes.themeEmoji) nodes.themeEmoji.textContent = theme === "light" ? "☀️" : "🌙";
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "light" ? "#edf2fa" : "#070b14");
  }

  if (window.matchMedia) {
    window.matchMedia("(prefers-color-scheme: light)").addEventListener?.("change", () => {
      if (!state.theme) applyTheme();
    });
  }

  function toggleMenu(force) {
    const open = force != null ? force : nodes.menuPop.hidden;
    nodes.menuPop.hidden = !open;
    nodes.menuBtn.setAttribute("aria-expanded", String(open));
  }

  function exportProfile() {
    const payload = JSON.stringify(
      {
        status: state.status,
        basket: state.basket,
        customNames: state.customNames,
        exportedAt: new Date().toISOString(),
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "rumo-progresso.json";
    a.click();
    URL.revokeObjectURL(url);
    toast("Progresso exportado 📤");
  }

  function importProfile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        state.status = sanitizeStatus(parsed.status);
        state.basket = Array.isArray(parsed.basket) ? parsed.basket.filter((id) => byId.has(id)) : [];
        state.customNames = sanitizeCustomNames(parsed.customNames);
        state.touched = true;
        downstreamCache.clear();
        persist();
        render();
        toast("Progresso importado 📥");
      } catch (err) {
        toast("Arquivo inválido 😕");
      }
    };
    reader.readAsText(file);
    event.target.value = "";
  }

  function resetAll() {
    if (!confirm("Recomeçar do zero? Isso apaga todas as suas marcações.")) return;
    state = { ...defaultState, status: {}, basket: [], customNames: {}, theme: state.theme };
    ui.reviewOpen = false;
    ui.trailFocus = null;
    ui.chainFocus = null;
    downstreamCache.clear();
    persist();
    closeSheet();
    render();
    toast("Tudo limpo. Recomeço! 🧹");
  }

  /* ============================================================
     Global event delegation
     ============================================================ */
  function bindGlobalEvents() {
    document.addEventListener("click", (e) => {
      const el = e.target.closest("[data-act]");
      // fecha o menu ao clicar fora
      if (!e.target.closest("#menu")) toggleMenu(false);
      if (!el) return;
      handleAction(el, e);
    });

    // teclado: cards com role="button" respondem a Enter/Espaço
    document.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target instanceof Element) {
        const el = e.target.closest('[role="button"][data-act]');
        if (el && e.target === el) {
          e.preventDefault();
          handleAction(el, e);
        }
      }
      if (e.key === "Escape") {
        if (!nodes.sheetRoot.hidden) closeSheet();
        toggleMenu(false);
      }
      if (e.key === "Tab" && !nodes.sheetRoot.hidden) trapFocus(e);
    });

    // checkbox do modo matrícula
    document.addEventListener("change", (e) => {
      const el = e.target.closest('[data-act="plan-ahead"]');
      if (el) {
        state.planAhead = el.checked;
        persist();
        render();
        toast(state.planAhead ? "Modo matrícula ligado 🔮 Planejando como se você passasse em tudo." : "Modo matrícula desligado");
      }
    });

    nodes.menuBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleMenu();
    });
    nodes.menuPop.querySelectorAll("[data-menu]").forEach((btn) => {
      btn.addEventListener("click", () => handleMenu(btn.dataset.menu));
    });

    nodes.sheetBackdrop.addEventListener("click", closeSheet);
    nodes.importInput.addEventListener("change", importProfile);
  }

  function trapFocus(e) {
    const focusables = nodes.sheet.querySelectorAll("button, input, [href], [tabindex]:not([tabindex='-1'])");
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function handleAction(el, e) {
    const act = el.dataset.act;
    const id = el.dataset.id;

    switch (act) {
      case "tab":
        ui.tab = el.dataset.tab;
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
        break;
      case "open":
        openSheet(id);
        break;
      case "close-sheet":
        closeSheet();
        break;
      case "filter":
        ui.mapFilter = el.dataset.filter;
        renderMapaBody();
        break;
      case "clear-focus":
        ui.trailFocus = null;
        ui.chainFocus = null;
        renderMapaBody();
        break;
      case "trail":
        ui.trailFocus = ui.trailFocus === el.dataset.trail ? null : el.dataset.trail;
        ui.chainFocus = null;
        if (ui.trailFocus) {
          ui.tab = "mapa";
          ui.mapFilter = "all";
          toast(`Trilha ${trailLabel(el.dataset.trail)} no mapa 🧭`);
        }
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
        break;
      case "chain":
        ui.chainFocus = id;
        ui.trailFocus = null;
        ui.tab = "mapa";
        ui.mapFilter = "all";
        closeSheet();
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
        break;
      case "status":
        setStatus(id, el.dataset.status);
        if (openSubjectId) renderSheet();
        render();
        break;
      case "basket-add":
        addToBasket(id);
        if (openSubjectId) renderSheet();
        render();
        break;
      case "basket-remove":
        removeFromBasket(id);
        if (openSubjectId) renderSheet();
        render();
        break;
      case "basket-clear":
        state.basket = [];
        persist();
        render();
        break;
      case "basket-suggest":
        suggestSemester();
        break;
      case "load":
        state.load = Number(el.dataset.load);
        persist();
        render();
        break;
      case "goto-ready":
        ui.tab = "mapa";
        ui.mapFilter = "ready";
        ui.trailFocus = null;
        ui.chainFocus = null;
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
        break;
      case "period-fill":
        fillUntilPeriod(Number(el.dataset.period));
        break;
      case "start-fresh":
        state.touched = true;
        persist();
        render();
        break;
      case "review-open":
        ui.reviewOpen = true;
        render();
        break;
      case "review-close":
        ui.reviewOpen = false;
        render();
        break;
      case "review-pass":
        reviewResolve(id, "done");
        break;
      case "review-fail":
        reviewResolve(id, "failed");
        break;
      default:
        break;
    }
  }

  function handleMenu(action) {
    toggleMenu(false);
    if (action === "theme") {
      const current = effectiveTheme();
      state.theme = current === "light" ? "dark" : "light";
      applyTheme();
      persist();
    } else if (action === "export") {
      exportProfile();
    } else if (action === "import") {
      nodes.importInput.click();
    } else if (action === "reset") {
      resetAll();
    }
  }

  /* ============================================================
     Small UI builders
     ============================================================ */
  function emptyInline(text) {
    return `<div class="basket-empty">${escapeHtml(text)}</div>`;
  }

  function emptyState(emoji, title, text) {
    return `<div class="empty"><div class="big" aria-hidden="true">${emoji}</div><h3>${escapeHtml(title)}</h3><p>${escapeHtml(text)}</p></div>`;
  }

  function bigRing(pct) {
    return ringSvg(pct, 150, 13);
  }
  function miniRing(pct) {
    return `<span class="mini-ring">${ringSvg(pct, 26, 4)}</span>`;
  }
  function ringSvg(pct, size, sw) {
    const r = (size - sw) / 2;
    const c = 2 * Math.PI * r;
    const off = c * (1 - clamp(pct, 0, 100) / 100);
    return `<svg viewBox="0 0 ${size} ${size}" aria-hidden="true">
      <circle class="ring-track" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${sw}"/>
      <circle class="ring-fill" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${sw}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/>
    </svg>`;
  }

  function injectDefs() {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("width", "0");
    svg.setAttribute("height", "0");
    svg.setAttribute("aria-hidden", "true");
    svg.style.position = "absolute";
    svg.innerHTML = `<defs><linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#2563eb"/>
      <stop offset="0.5" stop-color="#0ea5e9"/>
      <stop offset="1" stop-color="#14b8a6"/>
    </linearGradient></defs>`;
    document.body.appendChild(svg);
  }

  function toast(message) {
    // no máximo 3 toasts na tela
    while (nodes.toastWrap.children.length >= 3) {
      nodes.toastWrap.firstElementChild.remove();
    }
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = message;
    nodes.toastWrap.appendChild(el);
    requestAnimationFrame(() => el.classList.add("show"));
    window.setTimeout(() => {
      el.classList.remove("show");
      window.setTimeout(() => el.remove(), 260);
    }, 2400);
  }

  function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    if (location.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(location.hostname)) return;
    navigator.serviceWorker.register("sw.js").catch(() => {
      /* offline continua funcionando sem SW */
    });
  }
})();
