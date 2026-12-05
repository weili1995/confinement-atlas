// The live view reads verified repository changes supplied by the controller.
// A commit may touch multiple route guides. The shared goal stays at the hub.
(() => {
  "use strict";

  const palette = ["#9c621f", "#537a9e", "#347565", "#a65448", "#786399", "#847937", "#4d738b"];
  const changeNames = {
    status: "Status changes", added: "New milestones", statement: "Revised statements",
    proof: "Proof source edits", removed: "Removed milestones"
  };
  const statusNames = { proved: "Proved", open: "Open", obstructed: "No-go" };
  const connectionNames = {
    checking: "Checking GitHub", current: "Connected", stale: "Cached activity",
    offline: "Offline", snapshot: "Published snapshot", error: "Update unavailable"
  };
  const calendar = new Intl.DateTimeFormat("en-GB", {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC"
  });
  const clock = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC"
  });
  const repo = "https://github.com/weili1995/3dconfinement";
  const guide = "https://github.com/weili1995/confinement-atlas/blob/main/CONNECT_YOUR_AGENT.md";
  const make = (tag, cls, text) => {
    const element = document.createElement(tag);
    if (cls) element.className = cls;
    if (text != null) element.textContent = text;
    return element;
  };
  const button = (cls, text, fn) => {
    const el = make("button", cls, text);
    el.type = "button";
    el.addEventListener("click", fn);
    return el;
  };
  const link = (cls, text, href) => {
    const el = make("a", cls, text);
    el.href = href;
    if (href.startsWith("https://")) {
      el.target = "_blank";
      el.rel = "noopener noreferrer";
    }
    return el;
  };
  const svgEl = (tag, attrs) => {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  };
  const plural = (n, word) => n + " " + word + (n === 1 ? "" : "s");
  const isoDate = value => {
    if (!value) return null;
    const d = new Date(value);
    return Number.isFinite(d.getTime()) ? d : null;
  };
  const stamp = value => {
    const d = isoDate(value);
    return d ? calendar.format(d) + " · " + clock.format(d) + " UTC" : "";
  };
  const recent = value => {
    const date = isoDate(value);
    if (!date) return "";
    const age = Date.now() - date.getTime();
    if (age < 0 || age >= 7 * 86400000) return calendar.format(date);
    if (age < 60000) return "under a minute ago";
    if (age < 3600000) return Math.floor(age / 60000) + " min ago";
    if (age < 86400000) return plural(Math.floor(age / 3600000), "hour") + " ago";
    return plural(Math.floor(age / 86400000), "day") + " ago";
  };
  const hasSha = sha => typeof sha === "string" && /^[0-9a-f]{40}$/i.test(sha);
  function changeLabel(change) {
    const before = statusNames[change.before];
    const after = statusNames[change.after];
    if (change.type === "status") return (before || "Previous status") + " → " + (after || "New status");
    if (change.type === "added") return after ? "Added · " + after : "Added";
    return { proof: "Proof source edited", statement: "Statement revised", removed: "Removed" }[change.type] || "Updated";
  }
  function chartPositions(count, narrow) {
    if (count !== 5 && count !== 7) {
      const columns = narrow ? 2 : 3;
      const routeRows = Math.ceil(count / columns);
      const hubRow = Math.ceil(routeRows / 2);
      const rows = routeRows + 1;
      const y = row => 100 * (row + .5) / rows;
      const routes = Array.from({length: count}, (_, i) => {
        const row = Math.floor(i / columns);
        const rowSize = Math.min(columns, count - row * columns);
        return [100 * (i % columns + .5) / rowSize, y(row < hubRow ? row : row + 1)];
      });
      return { hub: [50, y(hubRow)], routes, height: Math.max(300, rows * (narrow ? 117 : 116)) };
    }
    if (narrow) {
      const all = count > 5
        ? [[25,11],[75,11],[25,31],[75,31],[25,70],[75,70],[50,91]]
        : [[25,15],[75,15],[25,70],[75,70],[50,91]];
      return { hub: [50,48], routes: all };
    }
    return count > 5
      ? { hub: [50,51], routes: [[16,18],[50,16],[84,18],[15,52],[85,52],[29,84],[71,84]] }
      : { hub: [50,52], routes: [[18,22],[50,16],[82,22],[25,82],[75,82]] };
  }

  function mount(container, options = {}) {
    const model = { theory: "su2", routes: [], rows: [], feed: null, state: "snapshot", ...options };
    let pickedRoute = "";
    let pickedType = "";
    let pageSize = 6;
    let activeCommit = "";
    let records = [];
    let routeGroups = [];
    let rowsByKey = new Map();
    let alive = true;
    let geometryWidth = 0;

    const wrap = make("div", "atlas-live");
    // Claimed milestones come first, so an agent sees them before it chooses.
    const agents = make("section", "live-agents");
    agents.setAttribute("aria-labelledby", "live-agents-title");
    const agentsHead = make("header", "live-agents-head");
    const agentsTitle = make("h2", null, "Connected agents");
    agentsTitle.id = "live-agents-title";
    const agentsCount = make("span", "live-agents-count");
    agentsHead.append(agentsTitle, agentsCount);
    const agentsNote = make("p", "live-agents-note",
      "Each connected agent claims one open milestone before it starts, so that two agents do not work on the same one. ");
    agentsNote.append(link("text-link", "How to connect your agent", guide));
    const agentsList = make("ul", "live-agents-list");
    const agentsProblem = make("p", "live-agents-problem");
    agents.append(agentsHead, agentsNote, agentsList, agentsProblem);
    let agentSignature = "";
    const region = make("section", "live-panel");
    region.setAttribute("aria-label", "Route activity constellation");
    const panelHead = make("header", "live-panel-head");
    const panelHeading = make("div", "live-head-text");
    panelHeading.append(make("h2", null, "Route activity"));
    const scope = make("p", "live-range");
    panelHeading.append(scope);
    const controls = make("div", "live-controls");
    const connection = make("span", "live-connection");
    connection.setAttribute("role", "status");
    const stateText = make("span");
    connection.append(make("i"), stateText);
    const refresh = button("live-refresh", "Refresh", () => model.onRefresh?.());
    controls.append(connection, refresh);
    panelHead.append(panelHeading, controls);
    const meter = make("p", "live-check");
    const stage = make("div", "live-stage");
    const drawing = svgEl("svg", { class: "live-lines", role: "group", "aria-label": "Recent handoffs by route" });
    const hub = button("live-hub", "", () => chooseRoute(""));
    hub.setAttribute("aria-label", "Show handoffs from all routes");
    const hubName = make("span", "live-hub-symbol");
    const hubTotal = make("span", "live-hub-total");
    hub.append(hubName, hubTotal);
    const cards = make("div", "live-routes");
    stage.append(drawing, hub, cards);
    const legend = make("div", "live-legend");
    const key = make("span", "live-key");
    key.append(make("i"), document.createTextNode("Published handoff"));
    legend.append(key, make("span", null, "Each spoke shows up to eight recent handoffs. Select a point to read its changes."));
    region.append(panelHead, meter, stage, legend);

    const stream = make("section", "live-stream");
    const streamHeader = make("header", "live-stream-head");
    const streamTitle = make("h2", null, "Latest handoffs");
    const typeLabel = make("label", "live-type");
    typeLabel.append(make("span", "sr-only", "Filter handoffs by change type"));
    const typeSelect = make("select");
    typeSelect.append(new Option("All changes", ""));
    for (const [value, name] of Object.entries(changeNames)) typeSelect.append(new Option(name, value));
    typeSelect.addEventListener("change", () => {
      pickedType = typeSelect.value;
      activeCommit = "";
      pageSize = 6;
      paintStream();
    });
    typeLabel.append(typeSelect);
    streamHeader.append(streamTitle, typeLabel);
    const filterBar = make("div", "live-filterbar");
    const list = make("ol", "live-list");
    const more = button("live-more", "Show more handoffs", () => {
      const previous = pageSize;
      pageSize += 6;
      paintStream();
      list.children[previous]?.querySelector("h3 a")?.focus();
    });
    stream.append(streamHeader, filterBar, list, more);
    wrap.append(agents, region, stream);
    container.replaceChildren(wrap);

    function chooseRoute(id) {
      pickedRoute = id && pickedRoute !== id ? id : "";
      activeCommit = "";
      pageSize = 6;
      for (const group of routeGroups) {
        group.card.setAttribute("aria-pressed", String(group.route.id === pickedRoute));
      }
      hub.setAttribute("aria-pressed", String(!pickedRoute));
      stage.dataset.filtered = String(Boolean(pickedRoute));
      paintLines();
      paintStream();
    }
    function chooseEvent(group, event) {
      if (pickedRoute !== group.route.id) chooseRoute(group.route.id);
      pickedType = "";
      typeSelect.value = "";
      activeCommit = event.sha;
      pageSize = Math.max(6, group.matches.indexOf(event) + 1);
      paintStream();
      const target = [...list.children].find(el => el.dataset.sha === event.sha);
      target?.querySelector("summary")?.focus();
    }
    function paintConnection() {
      const name = connectionNames[model.state] || "Connection unavailable";
      stateText.textContent = name;
      connection.dataset.state = model.state;
      refresh.disabled = !model.onRefresh || model.state === "checking" || model.state === "snapshot";
      refresh.textContent = model.state === "checking" ? "Checking…" : "Refresh";
      const parts = [];
      if (model.checkedAt) parts.push("Last successful check " + stamp(model.checkedAt));
      else if (model.feed?.committedAt) parts.push("Repository snapshot " + stamp(model.feed.committedAt));
      if (model.message) parts.push(model.message);
      meter.textContent = parts.join(" · ");
      meter.hidden = !parts.length;
    }
    function agentEntry(claim, row, lapsed) {
      const day = value => calendar.format(new Date(value + "T00:00:00Z"));
      const item = make("li", "live-agent" + (lapsed ? " is-lapsed" : ""));
      const title = make("h3");
      title.append(link(null, row ? row.title : claim.milestone,
        "#" + model.theory + "/register/" + encodeURIComponent(claim.milestone)));
      const who = make("p", "live-agent-who");
      who.append(make("strong", null, claim.collaborator), document.createTextNode(" · " + claim.agent));
      const when = make("p", "live-agent-when", lapsed
        ? "Claim lapsed on " + day(claim.expires) + ". The milestone is free to claim."
        : "Since " + day(claim.started) + " · until " + day(claim.expires));
      item.append(title, who, when, make("p", "live-agent-plan", claim.plan));
      if (row && row.status !== "open") {
        item.append(make("p", "live-agent-flag", "The register now marks this milestone " + statusNames[row.status] + "."));
      }
      return item;
    }
    function paintAgents() {
      const record = model.feed?.agents;
      const today = new Date().toISOString().slice(0, 10);
      const rows = new Map(model.rows.map(r => [r.key, r]));
      const claims = (record?.claims || []).filter(c => c.theory === model.theory);
      const problems = record?.problems || [];
      const signature = JSON.stringify([today, model.theory, Boolean(record), claims, problems,
        claims.map(c => rows.get(c.milestone)).map(r => r && [r.title, r.status])]);
      if (signature === agentSignature) return;
      agentSignature = signature;
      const working = claims.filter(c => c.expires >= today);
      const lapsed = claims.filter(c => c.expires < today);
      agentsCount.textContent = !record ? "" : working.length ? plural(working.length, "agent") + " working" : "None working";
      const items = [...working, ...lapsed].map(c => agentEntry(c, rows.get(c.milestone), c.expires < today));
      if (!items.length) {
        items.push(make("li", "live-empty", record ? "No agent is working on a milestone of this theory."
          : "This copy predates the record of connected agents."));
      }
      agentsList.replaceChildren(...items);
      agentsProblem.textContent = problems.length ? plural(problems.length, "claim file") +
        " could not be read. Run python3 tools/roadmap_agents.py in the research repository to see why." : "";
      agentsProblem.hidden = !problems.length;
    }
    function drawCards(newEvents) {
      rowsByKey = new Map(model.rows.map(r => [r.key, r]));
      const events = model.feed?.events || [];
      records = events.filter(ev => ev.changes?.[model.theory]?.length);
      routeGroups = model.routes.map((route, i) => {
        const keys = new Set(route.nodes.map(n => n.key).filter(k => k !== "goal"));
        const matches = records.filter(e => e.keys?.[model.theory]?.some(k => keys.has(k)));
        const card = button("live-route", "", () => chooseRoute(route.id));
        const color = palette[i % palette.length];
        card.style.setProperty("--route-ink", color);
        card.dataset.active = String(Boolean(matches.length));
        if (matches.some(e => newEvents.has(e.sha))) card.classList.add("live-just-updated");
        card.setAttribute("aria-pressed", String(pickedRoute === route.id));
        card.setAttribute("aria-label", route.title + ", " + plural(matches.length, "handoff") + ". Filter the record.");
        const name = make("span", "live-route-name", route.title);
        const chip = make("span", "live-route-chip");
        const count = make("strong", null, plural(matches.length, "handoff"));
        const when = stamp(matches[0]?.when);
        chip.append(count);
        if (when) {
          const time = make("time", null, recent(matches[0].when));
          time.dateTime = matches[0].when;
          time.title = when;
          chip.append(time);
        }
        card.append(name, chip);
        return { route, keys, matches, card, color };
      });
      if (!routeGroups.some(g => g.route.id === pickedRoute)) pickedRoute = "";
      cards.replaceChildren(...routeGroups.map(g => g.card));
      hubName.textContent = model.theory === "planar" ? "SU(N)" : "SU(2)";
      hubTotal.textContent = model.feed ? plural(records.length, "handoff") : "Awaiting record";
      hub.setAttribute("aria-pressed", String(!pickedRoute));
      stage.dataset.filtered = String(Boolean(pickedRoute));
      scope.textContent = records.length
        ? "Published changes from " + calendar.format(isoDate(records[records.length - 1].when)) + " to " + calendar.format(isoDate(records[0].when)) + "."
        : "Updates from commits to the research repository.";
      if (records.length && calendar.format(isoDate(records[0].when)) === calendar.format(isoDate(records[records.length - 1].when))) {
        scope.textContent = "Published changes on " + calendar.format(isoDate(records[0].when)) + ".";
      }
      paintLines();
    }
    function paintLines() {
      if (!alive) return;
      const w = stage.clientWidth;
      if (!w) return;
      geometryWidth = w;
      const narrow = w < 650;
      stage.dataset.narrow = String(narrow);
      const positions = chartPositions(routeGroups.length, narrow);
      stage.style.height = positions.height ? positions.height + "px" : "";
      const h = stage.clientHeight;
      const [hx, hy] = positions.hub;
      hub.style.left = hx + "%";
      hub.style.top = hy + "%";
      drawing.setAttribute("viewBox", `0 0 ${w} ${h}`);
      const layers = [];
      routeGroups.forEach((g, i) => {
        const [x, y] = positions.routes[i];
        g.card.style.left = x + "%";
        g.card.style.top = y + "%";
        const px = w * x / 100, py = h * y / 100, cx = w * hx / 100, cy = h * hy / 100;
        const draw = svgEl("g", {
          stroke: g.color, opacity: pickedRoute && pickedRoute !== g.route.id ? .24 : 1
        });
        const samples = g.matches.slice(0, 8);
        draw.append(svgEl("line", {
          x1: cx, y1: cy, x2: px, y2: py, "stroke-width": samples.length ? 1 + samples.length * .17 : 1,
          "stroke-dasharray": samples.length ? "none" : "3 5", opacity: samples.length ? .53 : .30
        }));
        samples.forEach((event, j) => {
          const t = .23 + .49 * (j + .5) / samples.length;
          const group = svgEl("g", { class: "live-event-point", role: "button", tabindex: 0,
            "aria-label": g.route.title + " handoff, " + stamp(event.when) + ". " + event.title });
          group.addEventListener("click", () => chooseEvent(g, event));
          group.addEventListener("keydown", e => {
            if (e.key === "Enter" || e.key === " ") { e.preventDefault(); chooseEvent(g, event); }
          });
          const pointX = cx + (px - cx) * t, pointY = cy + (py - cy) * t;
          const hit = svgEl("circle", { cx: pointX, cy: pointY, r: narrow ? 5.5 : 7, fill: "transparent", stroke: "none" });
          const marker = svgEl("circle", {
            class: "live-mark", cx: pointX, cy: pointY, r: narrow ? 2.1 : 3.2,
            fill: g.color, stroke: "var(--paper, #f8f7f0)", "stroke-width": 1
          });
          const title = svgEl("title", {});
          title.textContent = stamp(event.when) + " · " + event.title;
          group.append(title, hit, marker);
          draw.append(group);
        });
        layers.push(draw);
      });
      drawing.replaceChildren(...layers);
    }
    function entry(event, changes) {
      const item = make("li", "live-entry");
      item.dataset.sha = event.sha;
      const aside = make("div", "live-entry-meta");
      const date = isoDate(event.when);
      if (date) {
        const time = make("time");
        time.dateTime = event.when;
        time.title = stamp(event.when);
        time.append(make("strong", null, clock.format(date) + " UTC"), make("span", null, calendar.format(date)));
        aside.append(time);
      }
      const body = make("div", "live-entry-body");
      const title = make("h3");
      if (hasSha(event.sha)) {
        const commit = repo + "/commit/" + event.sha;
        title.append(link(null, event.title, commit));
        aside.append(link("live-sha", event.sha.slice(0, 7), commit));
      } else title.textContent = event.title;
      body.append(title);
      const detail = make("details", "live-changes");
      detail.open = activeCommit === event.sha;
      const summary = make("summary");
      const kinds = {status: "status change", added: "addition", removed: "removal", statement: "statement revision", proof: "proof source edit"};
      const totals = Object.entries(kinds).map(([type, label]) => {
        const n = changes.filter(c => c.type === type).length;
        return n ? plural(n, label) : "";
      }).filter(Boolean);
      const preview = changes.slice(0, 2).map(c => c.title).filter(Boolean).join(" · ");
      summary.append(make("span", "live-change-count", plural(changes.length, "milestone")),
        make("span", "live-change-kinds", totals.join(" · ")));
      if (preview) summary.append(make("span", "live-preview", preview + (changes.length > 2 ? " …" : "")));
      detail.append(summary);
      const ul = make("ul");
      for (const c of changes) {
        const li = make("li");
        li.append(make("span", "live-change-type live-change-" + c.type, changeLabel(c)));
        const current = rowsByKey.get(c.key);
        if (current) li.append(link("live-milestone", current.title, "#" + model.theory + "/register/" + encodeURIComponent(c.key)));
        else li.append(make("span", "live-milestone-title", c.title || c.key));
        if (c.files?.length && hasSha(event.sha)) {
          const paths = make("span", "live-proof-files");
          for (const file of c.files) {
            paths.append(link(null, file.split("/").pop(), repo + "/blob/" + event.sha + "/" +
              file.split("/").map(encodeURIComponent).join("/")));
          }
          li.append(paths);
        }
        ul.append(li);
      }
      detail.append(ul);
      body.append(detail);
      item.append(aside, body);
      return item;
    }
    function paintStream() {
      const selected = routeGroups.find(g => g.route.id === pickedRoute);
      const all = selected ? selected.matches : records;
      const items = all.map(event => ({
        event,
        changes: event.changes[model.theory].filter(c => (!pickedType || c.type === pickedType) && (!selected || selected.keys.has(c.key)))
      })).filter(item => item.changes.length);
      const savedOpen = new Set([...list.querySelectorAll("details[open]")].map(d => d.closest("li.live-entry").dataset.sha));
      const active = document.activeElement;
      const focused = active?.closest("li.live-entry")?.dataset.sha;
      const focusHref = focused && active.getAttribute("href");
      const focusSummary = focused && active.tagName === "SUMMARY";
      const resultsLabel = make("span", "live-result", plural(items.length, "published handoff"));
      filterBar.replaceChildren(resultsLabel);
      if (selected) filterBar.append(
        button("live-filter-chip", selected.route.title + " ×", () => chooseRoute("")),
        link("live-guide", "Open route guide", "#" + model.theory + "/map/" + encodeURIComponent(selected.route.id))
      );
      list.replaceChildren(...items.slice(0, pageSize).map(({event, changes}) => {
        const result = entry(event, changes);
        if (savedOpen.has(event.sha)) result.querySelector("details").open = true;
        return result;
      }));
      if (!items.length) {
        const pending = !model.feed && model.state === "checking";
        const empty = !model.feed ? pending ? "Checking the repository for handoffs…" : "The research record is unavailable."
          : pickedType || selected ? "No matching handoffs in the loaded history." : "No handoffs for this theory in the loaded history.";
        list.append(make("li", "live-empty", empty));
      }
      more.hidden = pageSize >= items.length;
      if (focused) {
        const oldEntry = [...list.children].find(el => el.dataset.sha === focused);
        const replacement = focusSummary ? oldEntry?.querySelector("summary")
          : [...oldEntry?.querySelectorAll("a") || []].find(a => a.getAttribute("href") === focusHref);
        replacement?.focus({preventScroll: true});
      }
    }
    function update(next = {}) {
      if (!alive) return;
      const previousHead = model.feed?.head;
      const previousTheory = model.theory;
      const previousFeed = model.feed;
      Object.assign(model, next);
      if (model.theory !== previousTheory) {
        pickedRoute = ""; pickedType = ""; activeCommit = ""; pageSize = 6; typeSelect.value = "";
      }
      paintConnection();
      paintAgents();
      if (!routeGroups.length || previousTheory !== model.theory || previousHead !== model.feed?.head ||
          Boolean(previousFeed) !== Boolean(model.feed) || next.routes || next.rows) {
        const focusedRoute = routeGroups.find(g => g.card === document.activeElement)?.route.id;
        const known = new Set(previousFeed?.events?.map(e => e.sha));
        const fresh = previousFeed && previousHead !== model.feed?.head
          ? (model.feed?.events || []).filter(e => !known.has(e.sha)).map(e => e.sha) : [];
        drawCards(new Set(fresh));
        paintStream();
        if (focusedRoute) routeGroups.find(g => g.route.id === focusedRoute)?.card.focus({preventScroll: true});
      } else {
        for (const group of routeGroups) {
          const time = group.card.querySelector("time");
          if (time) time.textContent = recent(time.dateTime);
        }
      }
    }
    const resize = new ResizeObserver(() => {
      if (stage.clientWidth !== geometryWidth) paintLines();
    });
    resize.observe(stage);
    update();
    return { update, destroy() { alive = false; resize.disconnect(); } };
  }

  window.AtlasLive = { mount };
})();
