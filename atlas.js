(() => {
  "use strict";

  const edition = document.documentElement.dataset.atlasEdition;
  const publicHome = document.documentElement.dataset.atlasHome;
  const sharedEdition = edition === "public" || Boolean(publicHome);
  let publicViewLink;
  if (edition !== "public" || location.protocol === "file:") {
    publicViewLink = document.createElement("a");
    publicViewLink.textContent = "Public link to this view";
    publicViewLink.target = "_blank";
    publicViewLink.rel = "noopener noreferrer";
    document.querySelector(".footerrow div").prepend(publicViewLink);
  }
  let data = window.ROADMAP_DATA;
  let rowMaps;
  let routes;
  let guideSource = window.ROADMAP_ROUTES;
  const labels = { proved: "Proved", open: "Open", obstructed: "No-go" };
  const symbols = { proved: "✓", open: "?", obstructed: "×" };
  const theoryInfo = {
    su2: {
      name: "Fixed SU(2)", target: "Positive physical string tension",
      question: "Does the fundamental string tension stay positive as the lattice cutoff is removed?",
      scope: "Take the periodic cubic volume to infinity at each cutoff. Then remove the cutoff with λ = 2g₃² fixed.",
      formula: String.raw`\liminf_{b\to\infty}\frac{b^2\sigma_{\rm lat}(b)}{64}>0`,
      chosen: ["fluxrate", "tail", "thermal"],
      diagram: "notes/su2-confinement.pdf#page=2"
    },
    planar: {
      name: "Planar SU(N)", target: "Positive static force on the plane",
      question: "Does separating fundamental charges cost a positive energy per unit distance on the infinite plane?",
      scope: "Take N → ∞ at each lattice spacing, then a → 0 at fixed λ = g₃²N. Compare physical separations R ≥ R₀ > 0 on the infinite plane.",
      formula: String.raw`V_{\rm plane}(R)-V_{\rm plane}(R_0)\ge c\lambda^2(R-R_0),\quad c>0`,
      chosen: ["margin", "loss", "force"],
      diagram: "notes/planar-confinement.pdf#page=5"
    }
  };
  const workspace = document.getElementById("workspace");
  const byId = id => document.getElementById(id);
  const escapeHTML = value => String(value).replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[ch]);
  function setRegisters(next) {
    data = next;
    rowMaps = Object.fromEntries(Object.entries(data).map(([name, entry]) => [name, new Map(entry.rows.map(row => [row.key, row]))]));
    routes = {};
    for (const [theory, guides] of Object.entries(guideSource)) {
      routes[theory] = guides.map(guide => ({
        ...guide, nodes: guide.nodes.filter(node => rowMaps[theory].has(node.key))
      })).filter(guide => guide.nodes.some(node => node.key !== "goal"));
    }
  }
  setRegisters(data);
  const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
  let state;
  let verifiedHead = "";
  let disposeMap;
  let motion;
  let liveView;
  let scrollIntent = null;

  function math(tex) {
    try { return window.katex.renderToString(tex, { output: "mathml", throwOnError: true, trust: false, strict: "ignore" }); }
    catch { return '<code>' + escapeHTML(tex) + '</code>'; }
  }
  function rich(text) {
    return text.split(/(\$[^$]+\$)/g).map(part => part.startsWith("$") && part.endsWith("$") ? math(part.slice(1, -1)) : escapeHTML(part)).join("");
  }
  function status(row) {
    return '<span class="status ' + row.status + '"><span aria-hidden="true" class="mark">' + symbols[row.status] + '</span>' + labels[row.status] + '</span>';
  }
  function external(url, label, css = "text-link") {
    if (verifiedHead && /^notes\/(su2|planar)-confinement\.pdf(?:[?#]|$)/.test(url)) {
      const [resource, destination] = url.split("#");
      const [file, search] = resource.split("?");
      const params = new URLSearchParams(search);
      params.set("rev", verifiedHead);
      url = file + "?" + params + (destination ? "#" + destination : "");
    }
    return '<a class="' + css + '" href="' + escapeHTML(url) + '" target="_blank" rel="noopener noreferrer">' + escapeHTML(label) + '</a>';
  }
  function href({theory = state.theory, view = "map", route = "", key = "", status = "", q = ""} = {}) {
    const parts = [theory, view, route, key].filter(Boolean).map(encodeURIComponent);
    const params = new URLSearchParams();
    if (view === "register" && status) params.set("status", status);
    if (view === "register" && q) params.set("q", q);
    return "#" + parts.join("/") + (params.size ? "?" + params : "");
  }
  function parseLocation() {
    const [path, query] = location.hash.slice(1).split("?");
    const [theoryPart, viewPart, first, second] = path.split("/");
    const theory = Object.hasOwn(data, theoryPart) ? theoryPart : "su2";
    const view = ["map", "register", "activity"].includes(viewPart) ? viewPart : "map";
    // Bookmarks from the first live edition open the original map with live updates.
    if (viewPart === "live") history.replaceState(history.state, "", href({theory, view: "map"}));
    const route = routes[theory].find(r => r.id === first);
    const key = view === "map" ? second : first;
    const params = new URLSearchParams(query);
    return {
      theory, view, route: view === "map" ? route : undefined,
      key: rowMaps[theory].has(key) ? key : "",
      status: Object.hasOwn(labels, params.get("status")) ? params.get("status") : "",
      q: params.get("q") || ""
    };
  }
  function registerLink(key, status = "", q = "") { return href({ view: "register", key, status, q }); }
  function topChrome() {
    const { theory, view } = state;
    if (publicViewLink) {
      const hash = href({theory, view, route: state.route?.id || "", key: state.key, status: state.status, q: state.q});
      publicViewLink.href = new URL(hash, publicHome || "https://weili1995.github.io/confinement-atlas/").href;
    }
    const rows = data[theory].rows;
    const info = theoryInfo[theory];
    const title = { activity: "Research activity", register: "Proof register", map: "Confinement roadmaps" }[view];
    document.querySelector(".intro").hidden = !!state.route;
    byId("page-title").textContent = title;
    byId("standfirst").textContent = {
      activity: "Follow the routes touched by recent research commits." + (sharedEdition ? " Commit links require access to the GitHub research repository." : ""),
      register: "Every milestone, with its scope, evidence and outstanding hypotheses.",
      map: "Proofs and open estimates in three-dimensional Yang–Mills theory."
    }[view];
    byId("question").textContent = info.question;
    const reviewed = new Date(data[theory].lastReviewed + "T00:00:00Z");
    byId("review-date").hidden = !Number.isFinite(reviewed.getTime());
    byId("review-date").textContent = Number.isFinite(reviewed.getTime()) ? "Reviewed " + dateFormat.format(reviewed) : "";
    document.title = (state.route ? state.route.title : title) + " · " + info.name + " · Confinement Atlas";
    for (const v of ["map", "register", "activity"]) {
      const link = byId(v + "-nav");
      link.href = href({ view: v });
      if (view === v) link.setAttribute("aria-current", "page"); else link.removeAttribute("aria-current");
    }
    for (const t of Object.keys(data)) {
      const link = byId(t + "-tab");
      link.href = href({ theory: t, view });
      link.setAttribute("aria-current", String(theory === t));
    }
    byId("metrics").innerHTML = [
      ["", "Milestones", rows.length], ...Object.keys(labels).map(s => [s, labels[s], rows.filter(r => r.status === s).length])
    ].map(([s, name, count]) => '<a class="' + s + '" aria-current="' + (view === "register" && s === state.status) +
      '" aria-label="Show ' + count + ' ' + (s ? name.toLowerCase() + ' milestones' : 'milestones') + '" href="' + registerLink("", s) +
      '"><span class="metricval">' + count + '</span><span class="metriclabel">' + name + '</span></a>').join("");
    const forecast = data[theory].forecast;
    if (forecast && Number.isFinite(forecast.percent) && Number.isFinite(Date.parse(forecast.deadline))) {
      const due = new Date(forecast.deadline + "T00:00:00Z");
      const deadline = dateFormat.format(due);
      const monthYear = new Intl.DateTimeFormat("en-GB", {month:"short", year:"numeric", timeZone:"UTC"}).format(due);
      const assessed = Number.isFinite(reviewed.getTime()) ? "On " + dateFormat.format(reviewed) + ", the register estimated " : "The register estimates ";
      byId("metrics").insertAdjacentHTML("beforeend", '<details class="forecast"><summary title="View the research forecast">' +
        '<span class="metricval">' + forecast.percent + '%</span><span class="metriclabel">Proof by ' + monthYear + '</span></summary>' +
        '<div class="forecast-note"><strong>Proof deadline · ' + deadline + '</strong><p>' + assessed + 'a ' +
        forecast.percent + '% chance of proving this continuum target by ' + deadline + '.</p>' +
        external("https://github.com/weili1995/3dconfinement#current-roadmaps", "Read the assessment", "source-link") + '</div></details>');
    }
  }
  function overview() {
    const { theory } = state;
    const info = theoryInfo[theory];
    const selected = info.chosen.map(key => rowMaps[theory].get(key)).filter(row => row?.status === "open");
    workspace.innerHTML = '<section id="route-map" aria-label="Interactive research routes"></section>' +
      '<div class="context-grid"><section><div class="kicker">Continuum target</div><h2>' + info.target +
      '</h2><p>' + escapeHTML(info.scope) + '</p><div class="target-formula">' + math(info.formula) +
      '</div><div class="source-links"><a class="text-link" href="' + registerLink("goal") + '">Read target statement</a>' +
      external(info.diagram, "Annotated proof diagram (PDF)") + '</div></section><section><div class="kicker">From the proof register</div>' +
      '<h2>Selected open estimates</h2><div class="obligations">' +
      selected.map(row => '<a class="obligation" href="' + registerLink(row.key) + '"><span class="mark open" aria-hidden="true">?</span>' + rich(row.title) + '</a>').join("") +
      '</div></section></div>';
    disposeMap = window.drawOverview(byId("route-map"), {
      theory, routes: routes[theory], rows: data[theory].rows,
      onRoute: (id, key) => {
        scrollIntent = key && matchMedia("(max-width:640px)").matches ? "note" : "workspace";
        location.hash = href({route: id, key});
      },
      onGoal: () => { scrollIntent = "workspace"; location.hash = registerLink("goal"); }
    });
  }
  function note(row, node) {
    const body = '<div class="note-body">' + row.detail.split(/\n\s*\n/).filter(Boolean).map(p => '<p>' + rich(p) + '</p>').join("") + '</div>';
    const sources = [...row.links].sort((a, b) => Number(b.url.startsWith("notes/")) - Number(a.url.startsWith("notes/")));
    return '<div class="note-meta">' + status(row) + (row.kind ? '<span class="kind">' + escapeHTML(row.kind) + '</span>' : '') + '</div>' +
      '<h2 tabindex="-1">' + rich(node?.title || row.title) + '</h2>' +
      (node ? '<p class="lead">' + rich(node.caption) + '</p><details><summary>Full register statement</summary>' + body + '</details>' : body) +
      '<div class="sourceblock"><h4>Sources</h4>' + (sharedEdition ?
        '<p class="resultcount">The companion PDF is available here. GitHub sources require access to the research repository.</p>' : '') + '<div class="source-links">' +
      sources.map(link => external(link.url, link.label, "source-link")).join("") +
      external(row.source, "Register entry", "source-link") + '</div></div>';
  }
  function routeView() {
    const { theory, route, key } = state;
    disposeMap = window.drawRouteSection(workspace, {
      theory, route, rows: data[theory].rows, key, backHref: href(),
      nodeHref: selected => href({route: route.id, key: selected}),
      registerHref: selected => registerLink(selected), renderNote: note, rich
    });
  }
  function filteredRows() {
    const needle = state.q.trim().toLowerCase();
    return data[state.theory].rows.filter(row => (!state.status || row.status === state.status) &&
      (!needle || [row.key,row.title,row.kind,row.detail,...row.links.map(p => p.label)].join(" ").toLowerCase().includes(needle)));
  }
  function registerResults() {
    const rows = filteredRows();
    const row = rows.find(r => r.key === state.key) || rows[0];
    const visibleKey = row?.key || "";
    byId("result-count").textContent = rows.length + (rows.length === 1 ? " milestone" : " milestones");
    byId("reg-results").innerHTML = rows.map(r => '<a class="regitem" aria-current="' + (r.key === visibleKey) + '" href="' +
      escapeHTML(registerLink(r.key, state.status, state.q)) + '"><span>' + rich(r.title) + '</span><small>' + status(r) + '</small></a>').join("");
    byId("milestone").innerHTML = row ? note(row) : '<div class="empty">No milestones match these filters. <a href="' + registerLink("") + '">Clear filters</a></div>';
  }
  function register() {
    workspace.innerHTML = '<div class="surface"><header class="registerhead"><div class="sectionlabel">' + theoryInfo[state.theory].name +
      '</div><div class="regfilters"><label class="search"><svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7">' +
      '<circle cx="8" cy="8" r="5.5"/><path d="m12.5 12.5 4.5 4.5"/></svg><span class="sr-only">Search milestones</span>' +
      '<input id="search" type="search" placeholder="Search milestones, hypotheses or sources" autocomplete="off"></label>' +
      '<label><span class="sr-only">Milestone status</span><select id="status-filter"><option value="">All statuses</option>' +
      Object.entries(labels).map(([key,text]) => '<option value="' + key + '">' + text + '</option>').join("") + '</select></label></div></header>' +
      '<div class="regbody"><div class="reglist"><p class="resultcount" id="result-count" aria-live="polite"></p>' +
      '<nav id="reg-results" aria-label="Matching milestones"></nav></div><article class="notes" id="milestone" aria-label="Selected milestone"></article></div></div><div class="pagegap"></div>';
    byId("search").value = state.q;
    byId("status-filter").value = state.status;
    function updateFilters() {
      state.q = byId("search").value; state.status = byId("status-filter").value; state.key = "";
      history.replaceState(null, "", registerLink("", state.status, state.q));
      topChrome(); registerResults();
      byId("reg-results").scrollTop = 0;
    }
    byId("search").addEventListener("input", updateFilters);
    byId("status-filter").addEventListener("change", updateFilters);
    registerResults();
    const list = byId("reg-results");
    const current = list.querySelector('[aria-current="true"]');
    if (current) list.scrollTop = Math.max(0, current.getBoundingClientRect().top - list.getBoundingClientRect().top - list.clientHeight / 3);
  }
  function showWorkingTree(value) {
    const section = byId("working-activity");
    if (!section) return;
    if (!value?.available) {
      section.hidden = true;
      delete section.dataset.signature;
      return;
    }
    section.hidden = false;
    const files = value.files.filter(file => !file.theories.length || file.theories.includes(state.theory));
    const signature = JSON.stringify(files);
    if (section.dataset.signature === signature) return;
    const wasOpen = section.querySelector("details")?.open || false;
    section.dataset.signature = signature;
    const entries = files.map(file => {
      const modified = file.modifiedAt && new Date(file.modifiedAt);
      const stamp = modified && Number.isFinite(modified.getTime()) ? modified.toLocaleString(undefined, {day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}) : "";
      return '<li><code>' + escapeHTML(file.path) + '</code><span>' + escapeHTML(file.kind) + (stamp ? ' · ' + escapeHTML(stamp) : '') + '</span></li>';
    }).join("");
    section.innerHTML = '<details' + (wasOpen ? ' open' : '') + '><summary>Local working tree <span>' +
      files.length + (files.length === 1 ? ' unpublished research file' : ' unpublished research files') +
      '</span></summary><p>These are edits in the research checkout on this Mac. Proof statuses follow the published registers.</p>' +
      (entries ? '<ul>' + entries + '</ul>' : '') + '</details>';
  }
  function render() {
    motion?.destroy();
    motion = undefined;
    disposeMap?.();
    disposeMap = undefined;
    liveView?.destroy();
    liveView = undefined;
    const prev = state;
    state = parseLocation();
    topChrome();
    if (state.view === "activity") {
      const { theory } = state;
      workspace.innerHTML = '<div id="live-root"></div><section id="working-activity" hidden></section>';
      liveView = window.AtlasLive.mount(byId("live-root"), {
        theory, routes: routes[theory], rows: data[theory].rows,
        onRefresh: edition === "snapshot" || location.protocol === "file:" ? null : () => connection.refresh(),
        ...connection.value
      });
      liveView.update(connection.value);
      showWorkingTree(connection.value.working);
      if (!sharedEdition && (edition === "snapshot" || location.protocol === "file:")) {
        const localLink = document.createElement("a");
        localLink.className = "text-link local-live-link";
        localLink.href = "http://127.0.0.1:8765/#" + theory + "/activity";
        localLink.textContent = "Open the live server on this Mac";
        workspace.appendChild(localLink);
      }
    } else if (state.view === "register") register();
    else {
      const {theory, route} = state;
      if (route) routeView(); else overview();
      motion = window.AtlasMotion.mount(workspace, {
        theory, routeId: route?.id, routes: routes[theory], rows: data[theory].rows, ...connection.value
      });
    }

    const returning = prev?.route && prev.theory === state.theory && state.view === "map" && !state.route;
    const entering = state.route && prev?.route?.id !== state.route.id;
    const target = scrollIntent === "note" && matchMedia("(max-width:640px)").matches ? byId("milestone") :
      (scrollIntent === "workspace" || entering || returning) ? workspace : null;
    if (target) {
      target.scrollIntoView({ block: "start" });
      const branch = returning && Array.from(workspace.querySelectorAll(".ov-route")).find(el => el.dataset.routeId === prev.route.id);
      const focus = branch || target.querySelector("h1, h2");
      if (focus) { if (!branch) focus.tabIndex = -1; focus.focus({preventScroll:true}); }
    } else if (prev && (prev.view !== state.view || prev.theory !== state.theory)) window.scrollTo(0, 0);
    scrollIntent = null;
  }
  document.addEventListener("click", e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const link = e.target.closest("a");
    if (!link) return;
    if (link.classList.contains("skip")) {
      e.preventDefault();
      byId("content").focus();
      return;
    }
    if (link.matches(".regitem,.node-link")) {
      scrollIntent = "note";
      if (link.hash === location.hash) { scrollIntent = null; if (matchMedia("(max-width:640px)").matches) byId("milestone").scrollIntoView(); }
    } else if (link.matches(".backlink,.obligation,.context-grid .text-link[href^='#']")) scrollIntent = "workspace";
  });
  let serializedRegisters = JSON.stringify([data, guideSource]);
  const connection = window.createAtlasConnection(edition, (next, nextGuides, head) => {
    verifiedHead = head;
    const proposed = nextGuides && ["su2","planar"].every(theory => Array.isArray(nextGuides[theory])) ? nextGuides : guideSource;
    const serialized = JSON.stringify([next, proposed]);
    if (serialized === serializedRegisters) return;
    serializedRegisters = serialized;
    guideSource = proposed;
    setRegisters(next);
    if (state.view === "activity") {
      topChrome();
      liveView?.update({ rows: data[state.theory].rows, routes: routes[state.theory] });
      return;
    }
    // Keep an open search or proof at the reader's position on a new revision.
    const active = document.activeElement;
    const field = active?.id;
    const cursor = field === "search" ? [active.selectionStart, active.selectionEnd] : null;
    const y = window.scrollY;
    const listTop = byId("reg-results")?.scrollTop;
    const expanded = byId("milestone")?.querySelector("details")?.open;
    render();
    if (expanded && byId("milestone")?.querySelector("details")) byId("milestone").querySelector("details").open = true;
    if (listTop !== undefined && byId("reg-results")) byId("reg-results").scrollTop = listTop;
    if (field) byId(field)?.focus({preventScroll:true});
    if (cursor && byId("search")) byId("search").setSelectionRange(...cursor);
    window.scrollTo(0, y);
  }, latest => {
    byId("activity-nav").dataset.connection = latest.state;
    motion?.update(latest);
    liveView?.update(latest);
    showWorkingTree(latest.working);
  });
  if (sharedEdition) {
    for (const link of document.querySelectorAll(".repo-button, footer a")) {
      if (!link.href.startsWith("https://github.com/weili1995/3dconfinement")) continue;
      link.title = "Requires access to the GitHub research repository";
      link.setAttribute("aria-label", "GitHub research repository. Access required.");
      if (link.classList.contains("repo-button") && link.lastChild?.nodeType === Node.TEXT_NODE) link.lastChild.textContent = "Private GitHub";
      else link.textContent = "Research repository (access required)";
    }
  }
  window.addEventListener("hashchange", render);
  render();
  connection.start();
})();
