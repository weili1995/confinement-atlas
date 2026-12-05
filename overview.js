// A route shares its target with the other routes. Peripheral points are the
// milestones in that route, in reading order clockwise from its top left.
(() => {
  const namespace = "http://www.w3.org/2000/svg";
  const mounted = new WeakMap();
  let nextId = 0;
  const colors = [
    ["#788dba", "#486591"], ["#d4a46e", "#8c6036"], ["#92a781", "#557252"],
    ["#c28d98", "#8b596e"], ["#7ca7ab", "#436e79"], ["#ad99c3", "#79638f"],
    ["#baab74", "#817443"],
  ];
  const statusLabels = { proved: "Proved", open: "Open", obstructed: "No-go" };

  function svgElement(tag, attributes = {}, value) {
    const el = document.createElementNS(namespace, tag);
    for (const [name, content] of Object.entries(attributes)) el.setAttribute(name, content);
    if (value !== undefined) el.textContent = value;
    return el;
  }

  function element(tag, className) {
    const el = document.createElement(tag);
    el.className = className;
    return el;
  }

  function layout(width, planar, expanded, count) {
    const narrow = width < 600;
    if (count !== (planar ? 5 : 7)) {
      const columns = narrow ? 2 : Math.max(2, Math.floor(width / 220));
      const rowCount = Math.ceil(count / columns);
      const height = 190 + rowCount * 143;
      const hub = [width / 2, 60];
      const positions = Array.from({length:count}, (_, index) => {
        const row = Math.floor(index / columns);
        const items = Math.min(columns, count - row * columns);
        return [width * ((index % columns) + 0.5) / items, 170 + row * 143];
      });
      return { width, height, positions, hub, narrow };
    }
    const height = narrow ? (planar ? 635 : 740) :
      Math.max(450, Math.min(expanded ? window.innerHeight - 100 : 535, width * 0.48));
    const desktop = planar
      ? [[.28, .22], [.705, .21], [.81, .58], [.50, .77], [.185, .61]]
      : [[.255, .245], [.50, .132], [.752, .245], [.825, .555], [.665, .765], [.335, .765], [.175, .555]];
    const mobile = planar
      ? [[.25, .15], [.735, .22], [.755, .60], [.49, .82], [.24, .60]]
      : [[.245, .11], [.745, .17], [.245, .30], [.755, .35], [.755, .645], [.50, .835], [.24, .655]];
    const positions = (narrow ? mobile : desktop).map(([x, y]) => [x * width, y * height]);
    const hub = [width * .5, height * (narrow ? .475 : .457)];
    return { width, height, positions, hub, narrow };
  }

  function labelLines(text, narrow) {
    if (text.length <= (narrow ? 17 : 25)) return [text];
    const words = text.split(" ");
    let split = 1;
    let best = Infinity;
    for (let i = 1; i < words.length; i++) {
      const difference = Math.abs(words.slice(0, i).join(" ").length - words.slice(i).join(" ").length);
      if (difference < best) {
        split = i;
        best = difference;
      }
    }
    return [words.slice(0, split).join(" "), words.slice(split).join(" ")];
  }

  function interactiveGroup(label, description, action, className) {
    const group = svgElement("g", { role: "button", tabindex: 0, "aria-label": label, class: className });
    group.append(svgElement("title", {}, description));
    group.addEventListener("click", action);
    group.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        action();
      }
    });
    return group;
  }

  function pointSymbol(group, x, y, status, color) {
    if (status === "obstructed") {
      group.append(svgElement("path", {
        d: `M ${x-2.7} ${y-2.7} l 5.4 5.4 M ${x+2.7} ${y-2.7} l -5.4 5.4`,
        stroke: color, "stroke-width": 1.8, "stroke-linecap": "round",
      }));
    } else {
      group.append(svgElement("circle", {
        cx: x, cy: y, r: status === "open" ? 3.75 : 3.1,
        fill: status === "open" ? "var(--ov-paper)" : color, stroke: color,
        "stroke-width": status === "open" ? 1.55 : 1,
      }));
    }
  }

  function routeCluster(route, index, positions, rows, narrow, id, activate) {
    const points = route.nodes.filter(node => node.key !== "goal");
    const open = points.filter(node => rows.get(node.key)?.status === "open");
    const featured = open.find(node => node.key !== "continuum" && node.key !== "margin") || open[0];
    const [x, y] = positions[index];
    const [soft, ink] = colors[index % colors.length];
    const group = interactiveGroup(`${route.title}, ${points.length} route milestones. ${route.caption}`,
      route.caption, () => activate(route.id), "ov-route");
    group.dataset.routeId = route.id;
    const cluster = svgElement("g", { transform: `translate(${x} ${y})` });
    cluster.append(group);
    const titleLines = labelLines(route.title, narrow);
    const halfWidth = narrow ? 70 : 100;
    group.append(svgElement("rect", { x: -halfWidth, y: -39, width: halfWidth * 2, height: 112,
      fill: "transparent", rx: 12, class: "ov-touch-area" }));
    group.append(svgElement("ellipse", { cx: 0, cy: -1, rx: narrow ? 71 : 101, ry: narrow ? 44 : 59,
      fill: `url(#${id}-wash-${index})`, class: "ov-wash" }));

    // Connect the milestone marks to the family node. The links describe
    // membership in a route; proof dependencies live in its detailed guide.
    const leafGroup = svgElement("g", { class: "ov-points" });
    const coords = points.map((node, j) => {
      const angle = (-145 + 360 * j / points.length + (index % 3) * 8) * Math.PI / 180;
      const radiusX = (narrow ? 31 : 43) + ((j + index) % 3) * 3;
      const radiusY = (narrow ? 16 : 20) + ((j + index) % 2) * 3;
      return [Math.cos(angle) * radiusX, Math.sin(angle) * radiusY];
    });
    coords.forEach(([px, py]) => leafGroup.append(svgElement("line", {
      x1: 0, y1: 0, x2: px, y2: py, stroke: ink, "stroke-width": .95, opacity: .62,
    })));
    coords.forEach(([px, py], j) => {
      const milestone = points[j];
      const status = rows.get(milestone.key).status;
      const label = `${milestone.title} · ${statusLabels[status]}`;
      const point = interactiveGroup(label, label, () => activate(route.id, milestone.key), "ov-milestone");
      point.dataset.motionKey = milestone.key;
      point.append(svgElement("circle", { cx: px, cy: py, r: 12, fill: "transparent", class: "ov-hit" }));
      pointSymbol(point, px, py, status, ink);
      cluster.append(point);
    });
    leafGroup.append(
      svgElement("circle", { r: 11.5, fill: soft, opacity: .28 }),
      svgElement("circle", { r: 6.7, fill: soft, stroke: ink, "stroke-width": 1.15 }),
      svgElement("circle", { r: 2.2, fill: ink }),
    );
    group.append(leafGroup);
    group.append(svgElement("rect", { class: "ov-label-card", x: -70, y: 26, width: 140,
      height: 40 + (titleLines.length - 1) * 16, rx: 4 }));
    const title = svgElement("text", { class: "ov-title", y: 44, "text-anchor": "middle" });
    for (const [line, content] of titleLines.entries()) {
      title.append(svgElement("tspan", { x: 0, dy: line ? 16 : 0 }, content));
    }
    group.append(title);
    // The compact caption remains legible on small touch screens. The shape
    // legend and each point's title expose its status at either size.
    const shortPreview = `${points.length} milestones`;
    const preview = narrow || !featured ? shortPreview : `Open · ${featured.title}`;
    group.append(svgElement("text", { class: "ov-count", "data-short": shortPreview, x: 0,
      y: 59 + (titleLines.length - 1) * 16,
      "text-anchor": "middle" }, preview));
    return cluster;
  }

  function sizeCards(svg, width) {
    for (const route of svg.querySelectorAll(".ov-route")) {
      const title = route.querySelector(".ov-title");
      const caption = route.querySelector(".ov-count");
      const card = route.querySelector(".ov-label-card");
      const center = route.parentElement.transform.baseVal.getItem(0).matrix.e;
      const maxWidth = Math.min(width * (width < 600 ? .48 : .37), 2 * Math.min(center, width-center) - 10);
      if (caption.getBBox().width > maxWidth - 18) caption.textContent = caption.dataset.short;
      const cardWidth = Math.max(title.getBBox().width, caption.getBBox().width) + 20;
      card.setAttribute("x", -cardWidth / 2);
      card.setAttribute("width", cardWidth);
    }
  }

  function graph(width, routes, rows, planar, expanded, id, onRoute, onGoal) {
    const { height, positions, hub, narrow } = layout(width, planar, expanded, routes.length);
    const svg = svgElement("svg", { class: "ov-graph", viewBox: `0 0 ${width} ${height}`,
      width, height, role: "group", "aria-label": `${planar ? "Planar SU(N)" : "SU(2)"} route map` });
    const defs = svgElement("defs");
    routes.forEach((route, i) => {
      const gradient = svgElement("radialGradient", { id: `${id}-wash-${i}` });
      const color = colors[i % colors.length][0];
      [[0, .67], [.4, .43], [.72, .19], [1, 0]].forEach(([offset, opacity]) => {
        gradient.append(svgElement("stop", { offset, "stop-color": color, "stop-opacity": opacity }));
      });
      defs.append(gradient);
    });
    svg.append(defs);
    const [cx, cy] = hub;
    const wires = svgElement("g", { fill: "none", "aria-hidden": "true" });
    positions.forEach(([x, y], i) => {
      const midX = (x + cx) / 2;
      const midY = (y + cy) / 2;
      const bend = i % 2 ? 1 : -1;
      const d = `M ${cx},${cy} Q ${midX + bend * (cy - y) * .063},${midY + bend * (x - cx) * .063} ${x},${y}`;
      wires.append(svgElement("path", { d, "data-motion-route": routes[i].id, stroke: colors[i % colors.length][1], "stroke-opacity": .67, "stroke-width": 1.4 }));
    });
    svg.append(wires);
    routes.forEach((route, index) => {
      const cluster = routeCluster(route, index, positions, rows, narrow, id, onRoute);
      const wire = wires.children[index];
      function highlight() {
        wire.classList.toggle("ov-highlight", cluster.matches(":hover, :focus-within"));
      }
      for (const event of ["pointerenter", "pointerleave", "focusin", "focusout"]) {
        cluster.addEventListener(event, () => requestAnimationFrame(highlight));
      }
      svg.append(cluster);
    });
    const goal = rows.get("goal");
    const goalTitle = planar ? "Static force" : "String tension";
    const hubGroup = interactiveGroup(`Open continuum target: ${goal?.title || goalTitle}`,
      goal?.title || goalTitle, () => onGoal("goal"), "ov-hub");
    hubGroup.setAttribute("transform", `translate(${cx} ${cy})`);
    hubGroup.append(
      svgElement("rect", { x: -66, y: -40, width: 132, height: 109, rx: 12, fill: "transparent", class: "ov-touch-area" }),
      svgElement("circle", { r: 36, fill: "var(--ov-paper)", stroke: "#b8b5a3", "stroke-width": .85, "stroke-dasharray": "1.5 4" }),
      svgElement("circle", { r: 30.2, fill: "none", stroke: "#b8b5a3", "stroke-width": .9 }),
      svgElement("circle", { r: 25, fill: "#30382f" }),
      svgElement("text", { class: "ov-hub-symbol", y: 5, "text-anchor": "middle" }, planar ? "SU(N)" : "SU(2)"),
      svgElement("text", { class: "ov-title ov-goal-title", y: 52, "text-anchor": "middle" }, goalTitle),
      svgElement("text", { class: "ov-count", y: 68, "text-anchor": "middle" }, "Continuum target"),
    );
    svg.append(hubGroup);
    return svg;
  }

  window.drawOverview = (container, { theory, routes, rows, onRoute, onGoal, plain = String }) => {
    // SVG labels and tooltips show any formula in a route caption as plain text.
    routes = routes.map(route => ({ ...route, caption: plain(route.caption) }));
    mounted.get(container)?.();
    const id = `roadmap-overview-${++nextId}`;
    const byKey = new Map(rows.map(row => [row.key, row]));
    const frame = element("div", "ov-frame");
    const hint = element("div", "ov-hint");
    hint.textContent = "Select a route or milestone";
    const canvas = element("div", "ov-canvas");
    const expand = element("button", "ov-expand");
    expand.type = "button";
    expand.setAttribute("aria-expanded", "false");
    const icon = svgElement("svg", { viewBox: "0 0 16 16", width: 14, height: 14,
      fill: "none", stroke: "currentColor", "stroke-width": 1.25, "aria-hidden": "true" });
    const iconPath = svgElement("path");
    icon.append(iconPath);
    const buttonLabel = element("span", "ov-expand-label");
    expand.append(icon, buttonLabel);
    const legend = element("div", "ov-key");
    legend.setAttribute("aria-label", "Milestone status legend");
    for (const status of Object.keys(statusLabels)) {
      const label = element("span", "ov-key-item");
      const mark = svgElement("svg", { viewBox: "-6 -6 12 12", width: 11, height: 11, "aria-hidden": "true" });
      pointSymbol(mark, 0, 0, status, "currentColor");
      label.append(mark, statusLabels[status]);
      legend.append(label);
    }
    frame.append(hint, expand, canvas, legend);
    container.replaceChildren(frame);
    let expanded = false;
    let previousWidth = 0;
    let previousHeight = 0;
    const planar = theory === "planar";

    function render(force = false) {
      const width = Math.max(1, Math.floor(canvas.getBoundingClientRect().width));
      if (width < 2 || (!force && width === previousWidth && (!expanded || window.innerHeight === previousHeight))) return;
      previousWidth = width;
      previousHeight = window.innerHeight;
      const svg = graph(width, routes, byKey, planar, expanded, id, activateRoute, activateGoal);
      canvas.replaceChildren(svg);
      sizeCards(svg, width);
    }
    function expandControl() {
      buttonLabel.textContent = expanded ? "Close map" : "Expand map";
      iconPath.setAttribute("d", expanded ? "M3 3l10 10M13 3L3 13" : "M2 6V2h4m4 0h4v4m0 4v4h-4m-4 0H2v-4");
      expand.setAttribute("aria-expanded", String(expanded));
    }
    function closeExpansion() {
      if (!expanded) return;
      document.removeEventListener("fullscreenchange", fullscreenChange);
      window.removeEventListener("resize", resize);
      if (document.fullscreenElement === frame) document.exitFullscreen().catch(() => {});
      expanded = false;
      frame.classList.remove("ov-expanded");
      frame.removeAttribute("role");
      frame.removeAttribute("aria-modal");
      frame.removeAttribute("aria-label");
      expandControl();
      render(true);
      expand.focus({ preventScroll: true });
    }
    function activateRoute(route, milestone) {
      closeExpansion();
      onRoute(route, milestone);
    }
    function activateGoal(key) {
      closeExpansion();
      onGoal(key);
    }
    async function toggle() {
      if (expanded) return closeExpansion();
      expanded = true;
      frame.classList.add("ov-expanded");
      frame.setAttribute("role", "dialog");
      frame.setAttribute("aria-modal", "true");
      frame.setAttribute("aria-label", "Expanded route map");
      document.addEventListener("fullscreenchange", fullscreenChange);
      window.addEventListener("resize", resize);
      expandControl();
      render(true);
      expand.focus({ preventScroll: true });
      if (frame.requestFullscreen && document.fullscreenEnabled) {
        try { await frame.requestFullscreen(); } catch { /* The fixed-position view supports restricted embeds. */ }
      }
    }
    function handleKey(event) {
      if (!expanded) return;
      if (event.key === "Escape") {
        event.preventDefault();
        closeExpansion();
      } else if (event.key === "Tab") {
        const items = frame.querySelectorAll("button, [tabindex='0']");
        const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === expand) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          expand.focus();
        }
      }
    }
    function fullscreenChange() {
      if (!document.fullscreenElement && expanded) closeExpansion();
    }
    expand.addEventListener("click", toggle);
    frame.addEventListener("keydown", handleKey);
    const observer = new ResizeObserver(() => render());
    observer.observe(canvas);
    const resize = () => render();
    expandControl();
    render(true);
    document.fonts?.ready.then(() => {
      if (canvas.isConnected && canvas.firstElementChild) sizeCards(canvas.firstElementChild, previousWidth);
    });
    const dispose = () => {
      closeExpansion();
      observer.disconnect();
      document.removeEventListener("fullscreenchange", fullscreenChange);
      window.removeEventListener("resize", resize);
      mounted.delete(container);
    };
    mounted.set(container, dispose);
    return dispose;
  };
})();
