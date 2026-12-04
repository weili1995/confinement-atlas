/* Direct the map pointer to a cited local edit, a published change, or an explicitly labeled tour. */
window.AtlasMotion = (() => {
  "use strict";
  const ns = "http://www.w3.org/2000/svg";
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
    icon.append(svg("path", { d: "M1 8h12V3l8 5-8 5V9H1z", fill: "currentColor" }));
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
    let phase = .29;
    let frameId = 0;
    let lastTime = null;
    let routeClass, pointClass, layer, track, trail, arrow, ring;
    let length = 0, start = 0, finish = 0;
    let inView = true;
    let paused = savedMode ? savedMode === "paused" : media.matches;
    let destroyed = false;
    const cycle = 4900;

    function syncButton() {
      toggle.textContent = paused ? "Play arrow" : "Pause arrow";
      toggle.title = paused ? "Animate the route pointer" : "Stop the route pointer at its current position";
    }
    function clearDrawing() {
      routeClass?.classList.remove("motion-route-current");
      pointClass?.classList.remove("motion-point-current");
      layer?.remove();
      track?.remove();
      routeClass = pointClass = layer = track = null;
      arrow = trail = ring = null;
    }
    function draw() {
      clearDrawing();
      const graph = canvas.querySelector(section ? ".section-spokes" : ".ov-graph");
      const target = signal?.targets[slot];
      if (!graph || !target) { bar.hidden = true; delete frame.dataset.motionSignal; return; }
      // A resize rebuilds the wires. Read fresh geometry from the laid-out chart.
      const wired = Array.from(graph.querySelectorAll(section ? ".section-spoke" : "[data-motion-route]"));
      const wire = section ? wired.find(path => path.dataset.motionKey === target.node.key) :
        wired.find(path => path.dataset.motionRoute === target.route.id) ||
          graph.querySelector("g[aria-hidden='true']")?.children[target.index];
      const group = section ? null : graph.querySelectorAll(".ov-route")[target.index];
      if (!wire?.getTotalLength || (!section && !group)) { bar.hidden = true; return; }
      bar.hidden = false;
      category.textContent = signal.label;
      kind.title = signal.detail;
      destination.textContent = target.route.title + " · " + target.node.title;
      destination.href = "#" + [model.theory, "map", target.route.id, target.node.key].map(encodeURIComponent).join("/");
      destination.title = target.node.caption || target.node.title;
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
      const center = wire.getPointAtLength(wire.getTotalLength());
      const hit = section ? null : pointClass?.querySelector(".ov-hit");
      const endX = center.x + (hit ? Number(hit.getAttribute("cx")) : 0);
      const endY = center.y + (hit ? Number(hit.getAttribute("cy")) : 0);
      const d = wire.getAttribute("d") + (hit ? " L " + endX + " " + endY : "");
      track = svg("path", { class: "motion-track", d, fill: "none", "aria-hidden": "true" });
      // Keep the stationary colored line behind the cards and the hub.
      wire.after(track);
      layer = svg("g", { class: "motion-layer", "aria-hidden": "true" });
      trail = svg("path", { class: "motion-trail", d, fill: "none" });
      ring = svg("circle", { class: "motion-arrival", cx: endX, cy: endY, r: 8, fill: "none" });
      arrow = svg("g", { class: "motion-arrow" });
      // The point is the local origin, so it lands exactly on the cited milestone.
      arrow.append(svg("path", { class: "motion-arrow-shape", d:
        "M0 0 -12 -7.5 -10.2 -2.8 -24 -2.8 -24 2.8 -10.2 2.8 -12 7.5 Z" }));
      layer.append(trail, ring, arrow);
      graph.append(layer);
      length = track.getTotalLength();
      start = Math.min(42, length * .29);
      finish = length;
      if (section && pointClass) {
        // Section milestones are HTML cards centered on SVG endpoints. Land at
        // the visible card edge, and leave the hub after clearing its label.
        const ctm = track.getScreenCTM();
        const edge = (card, fromHub) => {
          const rect = card.getBoundingClientRect();
          let lo = 0, hi = length;
          for (let i = 0; i < 11; i++) {
            const mid = (lo + hi) / 2;
            const p = track.getPointAtLength(mid).matrixTransform(ctm);
            const inside = p.x >= rect.left && p.x <= rect.right && p.y >= rect.top && p.y <= rect.bottom;
            if (inside === fromHub) lo = mid; else hi = mid;
          }
          return (lo + hi) / 2;
        };
        const hub = canvas.querySelector(".section-goal, .section-route-center");
        finish = Math.max(0, edge(pointClass, false) - 3);
        start = Math.min(finish * .85, hub ? edge(hub, true) + 2 : start);
        const end = track.getPointAtLength(finish);
        ring.setAttribute("cx", end.x);
        ring.setAttribute("cy", end.y);
      }
      paint();
    }

    function paint() {
      if (!arrow || length < 1) return;
      const travel = Math.min(phase / .80, 1);
      const eased = travel * travel * (3 - 2 * travel);
      const at = start + (finish - start) * eased;
      const p = track.getPointAtLength(at);
      const prev = track.getPointAtLength(Math.max(0, at - 1));
      arrow.setAttribute("transform", "translate(" + p.x + " " + p.y + ") rotate(" +
        (Math.atan2(p.y - prev.y, p.x - prev.x) * 180 / Math.PI) + ")");
      const tail = Math.min(36, at - start);
      // One short illuminated segment trails the arrow; the full wire stays readable.
      trail.setAttribute("stroke-dasharray", "0 " + Math.max(0, at - tail) + " " + tail + " " + (length + 3));
      const fade = phase > .93 ? Math.max(.15, (1 - phase) / .07) : 1;
      arrow.style.opacity = String(fade);
      trail.style.opacity = String(fade * .78);
      const arriving = phase >= .74;
      ring.style.opacity = arriving ? String(Math.min(1, (phase - .74) * 9) * fade) : ".30";
      ring.setAttribute("r", String(arriving ? 8 + Math.min(1, (phase - .74) * 6) * 3 : 8));
    }

    function animate(now) {
      frameId = 0;
      if (paused || !inView || document.hidden || destroyed || !signal?.targets.length) return;
      if (lastTime !== null) phase += Math.min(now - lastTime, 120) / cycle;
      lastTime = now;
      if (phase >= 1) {
        phase %= 1;
        if (signal.targets.length > 1 && !summary.matches(":hover, :focus-within")) {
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
      phase = paused ? .48 : .29;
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
      if (!section || records.some(record => Array.from(record.addedNodes)
        .some(node => node.matches?.(".section-spokes, .section-spoke")))) draw();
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
