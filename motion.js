/* Stream every route into the continuum target, led by a cited local edit, a published change, or an explicitly labeled tour. */
window.AtlasMotion = (() => {
  "use strict";
  const ns = "http://www.w3.org/2000/svg";
  // Reports travel at one calm speed, so a longer wire takes longer to cross.
  const speed = 26;
  // A handoff that touches several milestones names each in turn.
  const cycle = 6000;
  let savedMode;
  try { savedMode = sessionStorage.getItem("atlas-arrow-motion"); } catch { /* File downloads can disable storage. */ }

  function svg(tag, attrs) {
    const el = document.createElementNS(ns, tag);
    Object.entries(attrs).forEach(([name, value]) => el.setAttribute(name, value));
    return el;
  }
  function element(tag, cls) {
    const el = document.createElement(tag);
    el.className = cls;
    return el;
  }
  function proofPath(link) {
    try {
      const url = new URL(link);
      const match = url.pathname.match(/^\/weili1995\/3dconfinement\/blob\/[^/]+\/(.+)$/);
      if (url.hostname === "github.com" && match) return decodeURIComponent(match[1]);
    } catch { /* Relative PDF links do not identify a research file in the checkout. */ }
    return null;
  }

  function indexRoutes(routes, rows) {
    const byKey = new Map();
    const citations = new Map();
    for (const [index, route] of routes.entries()) {
      for (const node of route.nodes) {
        if (node.key === "goal") continue;
        const targets = byKey.get(node.key) || [];
        targets.push({ index, route, node });
        byKey.set(node.key, targets);
      }
    }
    for (const row of rows) {
      if (!byKey.has(row.key)) continue;
      for (const link of row.links) {
        const path = proofPath(link.url);
        if (!path) continue;
        const keys = citations.get(path) || new Set();
        keys.add(row.key);
        citations.set(path, keys);
      }
    }
    return { byKey, citations };
  }

  function chooseTargets(keys, index) {
    const matched = [...new Set(keys)].filter(key => index.byKey.has(key));
    const weight = new Map();
    for (const key of matched) {
      const options = index.byKey.get(key);
      for (const { route } of options) weight.set(route.id, (weight.get(route.id) || 0) + 1 / options.length);
    }
    // Draw a shared key once on the branch with the most corroborating keys.
    return matched.map(key => index.byKey.get(key).reduce((best, next) =>
      weight.get(next.route.id) > weight.get(best.route.id) ? next : best));
  }

  function selectSignal(model, index) {
    let handoff;
    let handoffTime = 0;
    for (const event of model.feed?.events || []) {
      // Lead with newly added or status-changing milestones when a commit also revises several statements.
      const priority = { status: 0, added: 1, statement: 2, proof: 3, removed: 4 };
      const keys = [...(event.changes?.[model.theory] || [])]
        .sort((a, b) => (priority[a.type] ?? 5) - (priority[b.type] ?? 5)).map(change => change.key);
      keys.push(...(event.keys?.[model.theory] || []));
      const targets = chooseTargets(keys, index);
      if (targets.length) {
        handoffTime = Date.parse(event.when) || 0;
        handoff = { kind: "handoff", label: "Latest mapped handoff", detail: event.title,
          sha: event.sha, id: event.sha, targets };
        break;
      }
    }
    if (model.working?.available) {
      const files = [...model.working.files].sort((a, b) =>
        (Date.parse(b.modifiedAt) || 0) - (Date.parse(a.modifiedAt) || 0));
      for (const file of files) {
        const keys = index.citations.get(file.path);
        if (!keys?.size) continue;
        if (handoff && !(Date.parse(file.modifiedAt) >= handoffTime)) continue;
        const label = model.state === "current" ? "Local edit" : "Last observed edit";
        return { kind: "work", label, detail: file.path, id: file.path + file.modifiedAt,
          targets: chooseTargets(keys, index) };
      }
    }
    if (handoff) return handoff;
    const targets = model.routes.map((route, i) => ({
      index: i, route, node: route.nodes.find(n => n.key !== "goal")
    })).filter(target => target.node);
    return { kind: "preview", label: "Map preview", detail: "Tour of the mapped research routes.", id: "tour", targets };
  }

  // Sample a wire once at even arc length; each frame then interpolates
  // instead of querying the geometry again. Distance 0 is the target.
  function sample(layer, d) {
    const probe = svg("path", { d, fill: "none", stroke: "none" });
    layer.append(probe);
    const length = probe.getTotalLength();
    const count = Math.max(2, Math.ceil(length / 2) + 1);
    const points = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      const p = probe.getPointAtLength(length * i / (count - 1));
      points[2 * i] = p.x;
      points[2 * i + 1] = p.y;
    }
    probe.remove();
    return { length, points, count };
  }
  function pointAt(path, distance) {
    const f = Math.max(0, Math.min(1, distance / path.length)) * (path.count - 1);
    const i = Math.min(path.count - 2, Math.floor(f));
    const u = f - i;
    const p = path.points;
    return [p[2 * i] + (p[2 * i + 2] - p[2 * i]) * u, p[2 * i + 1] + (p[2 * i + 3] - p[2 * i + 1]) * u];
  }
  // Screen-space tests for the HTML cards that sit above a section's spokes.
  function covers(el, round) {
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    return round ? (x, y) => Math.hypot(x - cx, y - cy) <= r.width / 2 :
      (x, y) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }
  // Keep the stretch of a spoke between its card and the target, so short
  // spokes still show a steady stream. Distances stay measured from the target.
  function visible(path, matrix, targetTests, cardTests) {
    const hidden = (i, tests) => {
      const x = path.points[2 * i], y = path.points[2 * i + 1];
      const sx = matrix.a * x + matrix.c * y + matrix.e;
      const sy = matrix.b * x + matrix.d * y + matrix.f;
      return tests.some(test => test(sx, sy));
    };
    let first = 0, last = path.count - 1;
    while (first < last && hidden(first, targetTests)) first++;
    while (last > first && hidden(last, cardTests)) last--;
    // A report slips a few pixels under the target before it disappears.
    first = Math.max(0, first - 3);
    last = Math.min(path.count - 1, last + 2);
    if (last - first < 4) return null;
    return { length: (last - first) * path.length / (path.count - 1),
      points: path.points.slice(2 * first, 2 * last + 2), count: last - first + 1 };
  }

  function mount(container, options) {
    const section = Boolean(options.routeId);
    const selector = section ? ".section-chart" : ".ov-frame";
    const frame = container.matches(selector) ? container : container.querySelector(selector);
    const canvas = frame?.querySelector(section ? ".section-cosmos" : ".ov-canvas");
    if (!canvas) return { update() {}, destroy() {} };
    const model = { ...options };
    const index = indexRoutes(model.routes, model.rows);
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const bar = element("div", "motion-caption");
    const summary = element("div", "motion-summary");
    const kind = element("span", "motion-kind");
    const icon = svg("svg", { viewBox: "0 0 22 16", width: 22, height: 16, "aria-hidden": "true" });
    // Reports converging on the target ring.
    icon.append(
      svg("circle", { cx: 2.6, cy: 8, r: 1.3, fill: "currentColor", opacity: .5 }),
      svg("circle", { cx: 7.4, cy: 8, r: 1.6, fill: "currentColor", opacity: .75 }),
      svg("circle", { cx: 12.2, cy: 8, r: 1.9, fill: "currentColor" }),
      svg("circle", { cx: 18, cy: 8, r: 3.1, fill: "none", stroke: "currentColor", "stroke-width": 1.5 }),
    );
    const category = element("span", "motion-category");
    kind.append(icon, category);
    const destination = element("a", "motion-destination");
    const ref = element("a", "motion-source");
    ref.target = "_blank";
    ref.rel = "noopener noreferrer";
    const toggle = element("button", "motion-toggle");
    toggle.type = "button";
    summary.append(kind, destination, ref);
    bar.append(summary, toggle);
    frame.append(bar);

    let signal;
    let signature = "";
    let slot = 0;
    let dwell = 0;
    let clock = 0;
    let frameId = 0;
    let lastTime = null;
    let routeClass, pointClass, layer, track, hub, origin, targetTests;
    let streams = [];
    let pulses = [];
    let inView = true;
    let paused = savedMode ? savedMode === "paused" : media.matches;
    let destroyed = false;

    function syncButton() {
      toggle.textContent = paused ? "Play flow" : "Pause flow";
      toggle.title = paused ? "Stream the route reports into the continuum target" : "Hold the reports where they are";
    }
    function clearDrawing() {
      routeClass?.classList.remove("motion-route-current");
      pointClass?.classList.remove("motion-point-current");
      layer?.remove();
      track?.remove();
      routeClass = pointClass = layer = track = hub = origin = targetTests = null;
      streams = [];
      pulses = [];
    }
    function addStream(d, color, lead, key) {
      let path = sample(layer, d);
      origin ??= [path.points[0], path.points[1]];
      if (section) {
        const label = canvas.querySelector(`.section-node[data-key="${CSS.escape(key)}"] .section-node-label`);
        path = visible(path, layer.getScreenCTM(), targetTests, label ? [covers(label)] : []);
      }
      if (!path || path.length < 8) return;
      const clamp = (value, low, high) => Math.min(high, Math.max(low, Math.round(value)));
      const count = section ? (lead ? clamp(path.length / 30, 2, 4) : clamp(path.length / 42, 1, 3)) :
        (lead ? clamp(path.length / 70, 3, 6) : clamp(path.length / 96, 2, 4));
      const dots = Array.from({ length: count }, () => {
        const dot = svg("circle", { class: lead ? "motion-dot motion-dot-lead" : "motion-dot", r: lead ? 2.6 : 1.9 });
        if (color) dot.setAttribute("fill", color);
        layer.append(dot);
        return dot;
      });
      streams.push({ path, dots, lead, laps: dots.map(() => null) });
    }

    function draw() {
      clearDrawing();
      const graph = canvas.querySelector(section ? ".section-spokes" : ".ov-graph");
      const wired = graph ? Array.from(graph.querySelectorAll(section ? ".section-spoke" : "[data-motion-route]")) : [];
      if (!wired.length) { bar.hidden = true; delete frame.dataset.motionSignal; return; }
      // Above the wires and below the cards and the hub: reports leave their
      // milestones and disappear into the target, as in a live hub.
      layer = svg("g", { class: "motion-layer", "aria-hidden": "true" });
      if (section) graph.append(layer); else wired[0].parentNode.after(layer);
      if (section) {
        const orb = canvas.querySelector(".section-goal-orb");
        const center = orb ? null : canvas.querySelector(".section-route-center");
        const goalLabel = canvas.querySelector(".section-goal .section-node-label");
        targetTests = [orb && covers(orb, true), center && covers(center), goalLabel && covers(goalLabel)].filter(Boolean);
      }

      const target = signal?.targets[slot];
      let wire = null;
      let group = null;
      if (target) {
        // A resize rebuilds the wires. Read fresh geometry from the laid-out chart.
        wire = section ? wired.find(path => path.dataset.motionKey === target.node.key) :
          wired.find(path => path.dataset.motionRoute === target.route.id) || wired[target.index];
        group = section ? null : graph.querySelectorAll(".ov-route")[target.index];
        if (!section && !group) wire = null;
      }
      if (wire) {
        bar.hidden = false;
        category.textContent = signal.label;
        kind.title = signal.detail;
        destination.textContent = target.route.title + " · " + target.node.title;
        destination.href = "#" + [model.theory, "map", target.route.id, target.node.key].map(encodeURIComponent).join("/");
        destination.title = (model.plain || String)(target.node.caption || target.node.title);
        ref.textContent = signal.kind === "handoff" && signal.sha ? signal.sha.slice(0, 7) :
          signal.kind === "work" ? signal.detail.split("/").pop() : "";
        if (signal.sha && ref.textContent) {
          ref.href = "https://github.com/weili1995/3dconfinement/commit/" + encodeURIComponent(signal.sha);
          ref.setAttribute("aria-label", "Read handoff " + ref.textContent + " on GitHub");
        } else { ref.removeAttribute("href"); ref.removeAttribute("aria-label"); }
        ref.title = signal.detail;
        frame.dataset.motionSignal = signal.kind;
        routeClass = group;
        routeClass?.classList.add("motion-route-current");
        if (section) {
          pointClass = Array.from(canvas.querySelectorAll(".section-node")).find(node => node.dataset.key === target.node.key);
        } else {
          const points = Array.from(group.parentElement.querySelectorAll(".ov-milestone"));
          const indexInRoute = target.route.nodes.filter(node => node.key !== "goal").findIndex(node => node.key === target.node.key);
          pointClass = points.find(point => point.dataset.motionKey === target.node.key) || points[indexInRoute];
        }
        pointClass?.classList.add("motion-point-current");
      } else {
        bar.hidden = true;
        delete frame.dataset.motionSignal;
      }

      for (const path of wired) {
        // The cited milestone gets its own stream below. A no-go spoke stays still.
        if (path === wire || (section && path.dataset.status === "obstructed")) continue;
        addStream(path.getAttribute("d"), getComputedStyle(path).stroke, false, path.dataset.motionKey);
      }
      if (wire) {
        let d = wire.getAttribute("d");
        const hit = section ? null : pointClass?.querySelector(".ov-hit");
        if (hit) {
          // Start at the cited milestone itself, then follow its route's wire.
          const center = wire.getPointAtLength(wire.getTotalLength());
          d += " L " + (center.x + Number(hit.getAttribute("cx"))) + " " + (center.y + Number(hit.getAttribute("cy")));
        }
        track = svg("path", { class: "motion-track", d, fill: "none", "aria-hidden": "true" });
        // Keep the stationary colored line behind the cards and the hub.
        wire.after(track);
        addStream(d, null, true, target.node.key);
      }

      // Every wire begins at the target. Arrivals of the cited stream ripple out from it.
      const goal = section ? canvas.querySelector(".section-goal-orb") : graph.querySelector(".ov-hub");
      const radius = !goal ? 0 : section ? goal.getBoundingClientRect().width / 2 : 36;
      if (origin && radius) hub = { x: origin[0], y: origin[1], radius };
      paint();
    }

    function arrive() {
      if (!hub || !layer) return;
      const ring = svg("circle", { class: "motion-pulse", cx: hub.x, cy: hub.y, r: hub.radius });
      layer.prepend(ring);
      pulses.push({ ring, born: clock });
    }

    function paint() {
      const travel = speed * clock;
      for (const stream of streams) {
        const { path, dots, lead, laps } = stream;
        dots.forEach((dot, k) => {
          // Distance from the outer end, evenly staggered along the wire.
          const run = travel + path.length * k / dots.length;
          const lap = Math.floor(run / path.length);
          const along = run - lap * path.length;
          const [x, y] = pointAt(path, path.length - along);
          dot.setAttribute("cx", x.toFixed(1));
          dot.setAttribute("cy", y.toFixed(1));
          // Fade in as a report leaves its milestone; the target covers its arrival.
          dot.setAttribute("opacity", Math.min(1, along / Math.min(14, path.length / 4), (path.length - along) / 6).toFixed(2));
          if (lead && laps[k] !== null && lap > laps[k]) arrive();
          laps[k] = lap;
        });
      }
      pulses = pulses.filter(pulse => {
        const age = (clock - pulse.born) / 1.2;
        if (age >= 1 || !hub) {
          pulse.ring.remove();
          return false;
        }
        pulse.ring.setAttribute("r", (hub.radius + 13 * age).toFixed(1));
        pulse.ring.setAttribute("opacity", (.55 * (1 - age) * (1 - age)).toFixed(2));
        return true;
      });
    }

    function animate(now) {
      frameId = 0;
      if (paused || !inView || document.hidden || destroyed || !streams.length) return;
      const step = lastTime === null ? 0 : Math.min(now - lastTime, 120);
      lastTime = now;
      clock += step / 1000;
      if (signal?.targets.length > 1) {
        dwell += step;
        if (dwell >= cycle && !summary.matches(":hover, :focus-within")) {
          dwell = 0;
          slot = (slot + 1) % signal.targets.length;
          draw();
        }
      }
      paint();
      frameId = requestAnimationFrame(animate);
    }
    function schedule() {
      cancelAnimationFrame(frameId);
      frameId = 0;
      lastTime = null;
      if (!destroyed && !paused && inView && !document.hidden) frameId = requestAnimationFrame(animate);
    }
    function update(next) {
      Object.assign(model, next);
      const picked = selectSignal(model, index);
      if (section) picked.targets = picked.kind === "preview" ? [] : picked.targets.filter(t => t.route.id === options.routeId);
      const nextSignature = JSON.stringify([picked.kind, picked.label, picked.id, picked.targets.map(t => [t.route.id, t.node.key])]);
      if (nextSignature === signature) return;
      signature = nextSignature;
      signal = picked;
      slot = 0;
      dwell = 0;
      draw();
      schedule();
    }
    function motionPreference() {
      if (!savedMode) {
        paused = media.matches;
        syncButton();
        schedule();
      }
    }
    toggle.addEventListener("click", () => {
      paused = !paused;
      savedMode = paused ? "paused" : "playing";
      try { sessionStorage.setItem("atlas-arrow-motion", savedMode); } catch { /* In-memory preference is sufficient. */ }
      syncButton();
      schedule();
    });
    const redraw = new MutationObserver(records => {
      if (section && !records.some(record => Array.from(record.addedNodes)
        .some(node => node.matches?.(".section-spokes, .section-spoke")))) return;
      draw();
      // A rebuilt chart restarts a loop that stopped for lack of wires.
      if (!frameId) schedule();
    });
    redraw.observe(canvas, { childList: true, subtree: section });
    const visibility = new IntersectionObserver(entries => { inView = entries[0].isIntersecting; schedule(); });
    visibility.observe(canvas);
    media.addEventListener("change", motionPreference);
    document.addEventListener("visibilitychange", schedule);
    syncButton();
    update({});
    return {
      update,
      destroy() {
        destroyed = true;
        cancelAnimationFrame(frameId);
        redraw.disconnect();
        visibility.disconnect();
        media.removeEventListener("change", motionPreference);
        document.removeEventListener("visibilitychange", schedule);
        clearDrawing();
        delete frame.dataset.motionSignal;
        bar.remove();
      }
    };
  }
  return { mount };
})();
