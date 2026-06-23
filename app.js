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
  const STORAGE_KEY = "grade-inteligente-v6";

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
    seguranca: { emoji: "🛡️" },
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

  const LOADS = [
    { id: 360, label: "Leve", note: "360h" },
    { id: 480, label: "Normal", note: "480h" },
    { id: 600, label: "Puxado", note: "600h" },
  ];

  /* ============================================================
     State
     ============================================================ */
  const defaultState = {
    status: {}, // id -> 'done' | 'studying' | 'failed'
    basket: [],
    tab: "inicio",
    mapFilter: "all",
    query: "",
    trailFocus: null,
    load: 480,
    theme: "dark",
    touched: false,
  };

  let state = loadState();
  let openSubjectId = null;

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

  /* ============================================================
     Persistence
     ============================================================ */
  function loadState() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!parsed || typeof parsed !== "object") return { ...defaultState };
      return {
        ...defaultState,
        ...parsed,
        status: sanitizeStatus(parsed.status),
        basket: Array.isArray(parsed.basket) ? parsed.basket.filter((id) => byId.has(id)) : [],
      };
    } catch (err) {
      return { ...defaultState };
    }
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

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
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
    const missingPre = subject.prerequisites.filter((id) => !done.has(id));
    if (missingPre.length) return { kind: "blocked", missing: missingPre };

    const planned = new Set([...state.basket, ...idsByStatus("studying")]);
    const missingCo = subject.corequisites.filter((id) => !done.has(id) && !planned.has(id));
    if (missingCo.length) return { kind: "together", missingCo };

    return { kind: "ready" };
  }

  function reasonText(subject, info) {
    const c = info || classify(subject);
    const names = (ids) => ids.map((id) => escapeHtml(nameOf(id))).join(", ");
    if (c.kind === "blocked") return `Falta fazer <b>${names(c.missing)}</b>`;
    if (c.kind === "together") return `Cursar junto com <b>${names(c.missingCo)}</b>`;
    if (c.kind === "ready") return "Pré-requisitos cumpridos. Bora! ⚡";
    if (c.kind === "studying") return "Você está cursando agora 🎯";
    if (c.kind === "failed") return "Marcada pra refazer";
    if (c.kind === "done") {
      const unlocked = directDependents.get(subject.id) || [];
      return unlocked.length ? `Liberou <b>${unlocked.length}</b> matéria(s)` : "Concluída";
    }
    return "";
  }

  /* ============================================================
     Misc helpers
     ============================================================ */
  function nameOf(id) {
    return byId.get(id)?.name || id;
  }
  function sumHours(ids) {
    return ids.reduce((t, id) => t + (byId.get(id)?.hours || 0), 0);
  }
  function clamp(v, min, max) {
    return Math.min(Math.max(v, min), max);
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
    const score = subject.effortScore || 3;
    if (score <= 2) return { cls: "e-1", label: "Leve" };
    if (score === 3) return { cls: "e-2", label: "Média" };
    return { cls: "e-3", label: "Pesada" };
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

  /* ============================================================
     Progress metrics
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
      ready: subjects.filter((s) => ["ready", "together"].includes(classify(s).kind)).length,
    };
  }

  /* ============================================================
     Render router
     ============================================================ */
  function render() {
    renderTabbar();
    renderAppbarProgress();
    if (state.tab === "inicio") renderInicio();
    else if (state.tab === "mapa") renderMapa();
    else if (state.tab === "trilhas") renderTrilhas();
  }

  function renderTabbar() {
    nodes.tabbar.innerHTML = TABS.map(
      (t) => `
      <button class="tab ${state.tab === t.id ? "active" : ""}" data-act="tab" data-tab="${t.id}">
        <span class="tab-emoji">${t.emoji}</span>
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
      .filter((s) => ["ready", "together"].includes(classify(s).kind))
      .sort((a, b) => downstreamCount(b.id) - downstreamCount(a.id) || a.period - b.period);
    const studying = idsByStatus("studying").map((id) => byId.get(id));
    const almost = nextUnlocks();

    let html = heroHTML(p);

    if (studying.length) {
      html += section("🎯 Cursando agora", studying.length, cardGrid(studying));
    }

    html += `
      <section class="section">
        <div class="section-head">
          <h2>⚡ Liberadas pra você</h2>
          <span class="count">${ready.length} disponíveis</span>
        </div>
        <p class="section-sub">Pré-requisitos cumpridos — pode matricular já. As que liberam mais matérias vêm primeiro.</p>
        ${ready.length ? cardGrid(ready.slice(0, 6), { addBtn: true }) : emptyInline("Nenhuma liberada ainda — marque o que já fez pra desbloquear.")}
        ${ready.length > 6 ? `<div class="btn-row" style="margin-top:12px"><button class="btn btn-ghost btn-block" data-act="goto-ready">Ver todas as ${ready.length} no mapa →</button></div>` : ""}
      </section>`;

    if (almost.length) {
      html += `
        <section class="section">
          <div class="section-head"><h2>🔓 Quase lá</h2></div>
          <p class="section-sub">Falta só 1 matéria pra desbloquear estas.</p>
          <div class="card-grid">${almost.map((a) => almostCard(a)).join("")}</div>
        </section>`;
    }

    html += `<section class="section">${basketHTML()}</section>`;

    nodes.screen.innerHTML = html;
  }

  function heroHTML(p) {
    const headline =
      p.pct >= 100 ? "Curso completo! 🎉" :
      p.pct >= 75 ? "Reta final, formando! 🏁" :
      p.pct >= 40 ? "Mandando bem, segue o ritmo 🔥" :
      p.pct > 0 ? "Sua jornada começou 🚀" : "Bora desbloquear seu mapa 🚀";
    const left = Math.max(0, p.total - p.doneCount);
    const hoursLeft = Math.max(0, totalHours - p.hoursDone);
    return `
      <section class="hero">
        <div class="ring">
          ${bigRing(p.pct)}
          <div class="ring-label"><b>${p.pct}%</b><span>rumo ao diploma</span></div>
        </div>
        <div class="hero-body">
          <h1>${headline}</h1>
          <p>Faltam <b>${left}</b> matérias e <b>${hoursLeft.toLocaleString("pt-BR")}h</b> pra concluir.</p>
          <div class="hero-stats">
            <div class="stat-pill"><b>${p.doneCount}/${p.total}</b><span>matérias feitas</span></div>
            <div class="stat-pill"><b>${p.ready}</b><span>liberadas</span></div>
            <div class="stat-pill"><b>${p.studying}</b><span>cursando</span></div>
          </div>
        </div>
      </section>`;
  }

  function onboardHTML() {
    return `
      <section class="onboard">
        <div class="big">🚀</div>
        <div class="lead">Comece em 5 segundos</div>
        <h1>Onde você está no curso?</h1>
        <p>Toque no período que você <b>já terminou</b> — eu marco tudo até ali como feito e desbloqueio o que você pode cursar agora.</p>
        <div class="period-quick">
          ${periods.map((n) => `<button data-act="period-fill" data-period="${n}">${n}º</button>`).join("")}
        </div>
        <div class="hint">Tá começando agora? <button class="btn btn-ghost" style="padding:6px 12px;font-size:13px" data-act="start-fresh">Tô no comecinho 👶</button></div>
      </section>`;
  }

  function nextUnlocks() {
    const done = completedSet();
    const out = [];
    subjects.forEach((s) => {
      if (getStatus(s.id) !== "pending") return;
      const missing = s.prerequisites.filter((id) => !done.has(id));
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
      <button class="subject is-blocked" data-act="open" data-id="${a.subject.id}">
        <div class="s-top">
          <span class="s-emoji">🔓</span>
          <span class="s-name">${escapeHtml(a.subject.name)}</span>
        </div>
        <div class="s-reason">Falta só <b>${escapeHtml(nameOf(a.missingId))}</b></div>
      </button>`;
  }

  /* ============================================================
     MAPA
     ============================================================ */
  function renderMapa() {
    const counts = filterCounts();
    let html = `
      <div class="search">
        <input id="searchInput" type="search" placeholder="Buscar matéria, requisito ou trilha…" value="${escapeHtml(state.query)}" />
      </div>
      <div class="chips">
        ${MAP_FILTERS.map(
          (f) => `<button class="chip ${state.mapFilter === f.id ? "active" : ""}" data-act="filter" data-filter="${f.id}">
            <span>${f.emoji} ${f.label}</span><span class="chip-n">${counts[f.id]}</span>
          </button>`
        ).join("")}
      </div>`;

    const list = subjects.filter((s) => matchesQuery(s) && matchesFilter(s));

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
            <span class="p-num">${period}</span>
            <span class="p-title">${period}º período</span>
            <span class="p-track"><i style="width:${pct}%"></i></span>
            <span class="p-pct">${doneN}/${all.length}</span>
          </div>
          ${cardGrid(inPeriod)}
        </section>`;
    });

    nodes.screen.innerHTML = html;
    afterMapRender();
  }

  function afterMapRender() {
    const input = document.getElementById("searchInput");
    if (input) {
      input.addEventListener("input", (e) => {
        state.query = e.target.value;
        persist();
        renderMapaBody();
      });
    }
  }

  function renderMapaBody() {
    // re-render whole mapa but preserve search focus & caret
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
    const q = normalize(state.query);
    if (!q) return true;
    const reqNames = [...s.prerequisites, ...s.corequisites].map(nameOf).join(" ");
    const trails = (s.trails || []).map(trailLabel).join(" ");
    const hay = normalize(`${s.name} ${(s.aliases || []).join(" ")} ${s.period}o periodo ${reqNames} ${trails} ${(s.skills || []).join(" ")} ${s.description || ""}`);
    return hay.includes(q);
  }

  function matchesFilter(s) {
    if (state.mapFilter === "all") {
      if (state.trailFocus) return (s.trails || []).includes(state.trailFocus);
      return true;
    }
    const k = classify(s).kind;
    if (state.mapFilter === "ready") return k === "ready" || k === "together";
    return k === state.mapFilter;
  }

  function filterCounts() {
    const c = { all: 0, ready: 0, blocked: 0, studying: 0, done: 0 };
    subjects.forEach((s) => {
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
    let html = `
      <section class="section" style="margin-top:6px">
        <div class="section-head"><h2>🧭 Pra onde você quer ir?</h2></div>
        <p class="section-sub">Toque numa carreira pra ver no mapa as matérias que constroem ela. Cada barra é o quanto você já avançou nessa trilha.</p>
        <div class="trail-grid">
          ${trailIds.map((id) => trailCard(id)).join("")}
        </div>
      </section>`;
    nodes.screen.innerHTML = html;
  }

  function trailCard(id) {
    const inTrail = subjects.filter((s) => (s.trails || []).includes(id));
    const total = sumHours(inTrail.map((s) => s.id));
    const doneH = sumHours(inTrail.filter((s) => isDone(s.id)).map((s) => s.id));
    const pct = total ? Math.round((doneH / total) * 100) : 0;
    const doneN = inTrail.filter((s) => isDone(s.id)).length;
    const active = state.trailFocus === id;
    return `
      <button class="trail-card ${active ? "active" : ""}" data-act="trail" data-trail="${id}">
        <div class="trail-top">
          <span class="trail-ico">${trailEmoji(id)}</span>
          <div>
            <b>${escapeHtml(trailLabel(id))}</b><br />
            <span>${inTrail.length} matérias${active ? " · ver no mapa ↗" : ""}</span>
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
    const eff = effortInfo(subject);
    const unlocks = downstreamCount(subject.id);
    const inBasket = state.basket.includes(subject.id);
    const canAdd = opts && opts.addBtn && (info.kind === "ready" || info.kind === "together");

    return `
      <button class="subject ${kind.cls}" data-act="open" data-id="${subject.id}">
        <div class="s-top">
          <span class="s-emoji">${kind.emoji}</span>
          <span class="s-name">${escapeHtml(subject.name)}</span>
        </div>
        <div class="s-meta">
          <span class="badge">${info.kind === "studying" ? '<span class="pulse"></span>' : kind.emoji} ${kind.label}</span>
          <span class="dot"></span><span>${subject.period}º per.</span>
          <span class="dot"></span><span>${subject.hours}h</span>
          <span class="dot"></span><span class="effort ${eff.cls}"><i></i><i></i><i></i></span>
        </div>
        <div class="s-reason">${reasonText(subject, info)}${unlocks >= 6 ? ` · 🔓 abre ${unlocks} no total` : ""}</div>
        ${canAdd ? `<span class="btn ${inBasket ? "btn-ghost" : "btn-primary"}" style="margin-top:2px;padding:9px 14px;font-size:13px" data-act="${inBasket ? "basket-remove" : "basket-add"}" data-id="${subject.id}" data-stop="1">${inBasket ? "✓ no semestre" : "+ semestre"}</span>` : ""}
      </button>`;
  }

  /* ============================================================
     Semester basket
     ============================================================ */
  function basketHTML() {
    const ids = state.basket.filter((id) => byId.has(id));
    const hours = sumHours(ids);
    const pct = clamp(Math.round((hours / state.load) * 100), 0, 100);
    const over = hours > state.load;

    return `
      <div class="basket">
        <div class="basket-head">
          <b>📅 Meu próximo semestre</b>
          ${ids.length ? `<button class="tag" data-act="basket-clear" style="cursor:pointer">limpar</button>` : ""}
        </div>
        <div class="load-presets">
          ${LOADS.map((l) => `<button class="${state.load === l.id ? "active" : ""}" data-act="load" data-load="${l.id}">${l.label}<br /><span style="font-weight:600;opacity:.7">${l.note}</span></button>`).join("")}
        </div>
        <div class="load-meter ${over ? "over" : ""}"><i style="width:${pct}%"></i></div>
        <div class="load-info">
          <span><b>${hours}h</b> de ${state.load}h</span>
          <span class="${over ? "over-txt" : ""}">${over ? "⚠️ semestre pesado" : `${ids.length} matéria(s)`}</span>
        </div>
        ${
          ids.length
            ? `<div class="basket-chips">${ids
                .map(
                  (id) => `<span class="basket-chip">${escapeHtml(nameOf(id))}<button data-act="basket-remove" data-id="${id}">✕</button></span>`
                )
                .join("")}</div>`
            : `<div class="basket-empty">Toque em <b>+ semestre</b> nas matérias liberadas, ou peça uma sugestão automática.</div>`
        }
        <div class="btn-row">
          <button class="btn btn-primary" data-act="basket-suggest">✨ Sugerir matérias</button>
          ${ids.length ? `<button class="btn btn-ghost" data-act="goto-ready">+ adicionar mais</button>` : ""}
        </div>
      </div>`;
  }

  function suggestSemester() {
    const planned = new Set([...state.basket, ...idsByStatus("studying")]);
    const candidates = subjects
      .filter((s) => {
        const k = classify(s).kind;
        return (k === "ready" || k === "together") && !state.basket.includes(s.id);
      })
      .sort((a, b) => downstreamCount(b.id) - downstreamCount(a.id) || a.period - b.period);

    const picked = [...state.basket];
    let hours = sumHours(picked);
    candidates.forEach((s) => {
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
    state.basket = picked;
    persist();
    toast(picked.length ? "Semestre sugerido ✨" : "Nenhuma matéria liberada pra sugerir");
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
    renderSheet();
    nodes.sheetRoot.hidden = false;
    document.body.style.overflow = "hidden";
  }
  function closeSheet() {
    nodes.sheetRoot.hidden = true;
    openSubjectId = null;
    document.body.style.overflow = "";
  }

  function renderSheet() {
    const subject = byId.get(openSubjectId);
    if (!subject) return closeSheet();
    const info = classify(subject);
    const kind = KIND[info.kind];
    const eff = effortInfo(subject);
    const status = getStatus(subject.id);
    const done = completedSet();
    const unlocks = directDependents.get(subject.id) || [];
    const total = downstreamCount(subject.id);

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
          <div class="bl-title">🔒 Pra liberar, precisa de</div>
          <div class="req-list">
            ${subject.prerequisites
              .map((id) => {
                const ok = done.has(id);
                return `<button class="req-item ${ok ? "ok" : "miss"}" data-act="open" data-id="${id}">
                  <span class="ri-emoji">${ok ? "✅" : "⬜"}</span>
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
          <div class="bl-title">🤝 Cursar junto com</div>
          <div class="req-list">
            ${subject.corequisites
              .map(
                (id) => `<button class="req-item" data-act="open" data-id="${id}">
                  <span class="ri-emoji">${isDone(id) ? "✅" : "🔗"}</span>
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
          <div class="bl-title">🔓 Quando você fizer, libera</div>
          <div class="unlock-tags">
            ${unlocks.map((id) => `<button class="unlock-tag" data-act="open" data-id="${id}">${escapeHtml(nameOf(id))}</button>`).join("")}
          </div>
          ${total > unlocks.length ? `<p class="sheet-desc" style="margin-top:8px">No total, destrava <b>${total}</b> matérias na cadeia. 🚀</p>` : ""}
        </div>`;
    }

    // trails
    if ((subject.trails || []).length) {
      blocks += `
        <div class="sheet-block">
          <div class="bl-title">🧭 Trilhas</div>
          <div class="unlock-tags">
            ${subject.trails.map((id) => `<span class="tag">${trailEmoji(id)} ${escapeHtml(trailLabel(id))}</span>`).join("")}
          </div>
        </div>`;
    }

    // deliverable / portfolio
    if (subject.projectLine || (subject.deliverable && !/atividades, exerc/i.test(subject.deliverable))) {
      blocks += `
        <div class="sheet-block">
          <div class="bl-title">🛠️ Você entrega</div>
          <p class="sheet-desc">${escapeHtml(subject.deliverable)}${subject.projectLine ? " <b>· vai pro portfólio</b> 🚀" : ""}</p>
        </div>`;
    }

    // description
    if (subject.description) {
      blocks += `
        <div class="sheet-block">
          <div class="bl-title">📖 O que você aprende</div>
          <p class="sheet-desc">${escapeHtml(subject.description)}</p>
        </div>`;
    }

    const canPlan = info.kind === "ready" || info.kind === "together";
    const inBasket = state.basket.includes(subject.id);

    nodes.sheet.innerHTML = `
      <div class="sheet-grip"></div>
      <h2>${escapeHtml(subject.name)}</h2>
      <div class="sheet-meta">
        <span>📅 ${subject.period}º período</span>
        <span>⏱️ ${subject.hours}h</span>
        <span class="effort ${eff.cls}" title="Carga">${"<i></i>".repeat(3)} ${eff.label}</span>
      </div>
      <div class="sheet-banner" style="background:${bannerColor}">
        <span class="b-emoji">${kind.emoji}</span>
        <span>${kind.label} — ${stripTags(reasonText(subject, info))}</span>
      </div>
      ${blocks}
      <div class="sheet-actions">
        <button class="act ${status === "done" ? "on-done active" : ""}" data-act="status" data-id="${subject.id}" data-status="done">✅ Já fiz</button>
        <button class="act ${status === "studying" ? "on-studying active" : ""}" data-act="status" data-id="${subject.id}" data-status="studying">🎯 Tô cursando</button>
        ${canPlan ? `<button class="act on-add full ${inBasket ? "active" : ""}" data-act="${inBasket ? "basket-remove" : "basket-add"}" data-id="${subject.id}">${inBasket ? "✓ no próximo semestre" : "📅 Add no próximo semestre"}</button>` : ""}
        ${status !== "pending" ? `<button class="act full" data-act="status" data-id="${subject.id}" data-status="pending">↩️ Desmarcar</button>` : ""}
      </div>`;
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
    toast(`Marquei tudo até o ${period}º período ✅`);
    render();
  }

  /* ============================================================
     Theme / menu / data
     ============================================================ */
  function applyTheme() {
    document.documentElement.dataset.theme = state.theme === "light" ? "light" : "dark";
    if (nodes.themeEmoji) nodes.themeEmoji.textContent = state.theme === "light" ? "☀️" : "🌙";
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", state.theme === "light" ? "#eef1fa" : "#0b0b14");
  }

  function toggleMenu(force) {
    const open = force != null ? force : nodes.menuPop.hidden;
    nodes.menuPop.hidden = !open;
    nodes.menuBtn.setAttribute("aria-expanded", String(open));
  }

  function exportProfile() {
    const payload = JSON.stringify({ status: state.status, basket: state.basket, exportedAt: new Date().toISOString() }, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "grade-inteligente.json";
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
    state = { ...defaultState, theme: state.theme };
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
      // close menu when clicking outside
      if (!e.target.closest("#menu")) toggleMenu(false);
      if (!el) return;
      const act = el.dataset.act;
      const id = el.dataset.id;

      // stop nested add buttons from also opening the sheet
      if (el.dataset.stop) e.stopPropagation();

      switch (act) {
        case "tab":
          state.tab = el.dataset.tab;
          if (state.tab !== "mapa") state.trailFocus = null;
          persist();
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
          state.mapFilter = el.dataset.filter;
          state.trailFocus = null;
          persist();
          render();
          break;
        case "trail":
          state.trailFocus = state.trailFocus === el.dataset.trail ? null : el.dataset.trail;
          if (state.trailFocus) {
            state.tab = "mapa";
            state.mapFilter = "all";
            toast(`Trilha ${trailLabel(el.dataset.trail)} no mapa 🧭`);
          }
          persist();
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
          state.tab = "mapa";
          state.mapFilter = "ready";
          state.trailFocus = null;
          persist();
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
        case "menu":
          handleMenu(el.dataset.menu);
          break;
        default:
          break;
      }
    });

    // appbar menu open
    nodes.menuBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleMenu();
    });
    nodes.menuPop.querySelectorAll("[data-menu]").forEach((btn) => {
      btn.addEventListener("click", () => handleMenu(btn.dataset.menu));
    });

    nodes.sheetBackdrop.addEventListener("click", closeSheet);
    nodes.importInput.addEventListener("change", importProfile);

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (!nodes.sheetRoot.hidden) closeSheet();
        toggleMenu(false);
      }
    });
  }

  function handleMenu(action) {
    toggleMenu(false);
    if (action === "theme") {
      state.theme = state.theme === "light" ? "dark" : "light";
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
  function section(title, count, body) {
    return `
      <section class="section">
        <div class="section-head">
          <h2>${title}</h2>
          ${count != null ? `<span class="count">${count}</span>` : ""}
        </div>
        ${body}
      </section>`;
  }

  function emptyInline(text) {
    return `<div class="basket-empty">${escapeHtml(text)}</div>`;
  }

  function emptyState(emoji, title, text) {
    return `<div class="empty"><div class="big">${emoji}</div><h3>${escapeHtml(title)}</h3><p>${escapeHtml(text)}</p></div>`;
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
    return `<svg viewBox="0 0 ${size} ${size}">
      <circle class="ring-track" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${sw}"/>
      <circle class="ring-fill" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${sw}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/>
    </svg>`;
  }

  function injectDefs() {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("width", "0");
    svg.setAttribute("height", "0");
    svg.style.position = "absolute";
    svg.innerHTML = `<defs><linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#6366f1"/>
      <stop offset="0.5" stop-color="#8b5cf6"/>
      <stop offset="1" stop-color="#d946ef"/>
    </linearGradient></defs>`;
    document.body.appendChild(svg);
  }

  let toastTimer = null;
  function toast(message) {
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = message;
    nodes.toastWrap.appendChild(el);
    requestAnimationFrame(() => el.classList.add("show"));
    window.clearTimeout(toastTimer);
    window.setTimeout(() => {
      el.classList.remove("show");
      window.setTimeout(() => el.remove(), 260);
    }, 2400);
  }
})();
