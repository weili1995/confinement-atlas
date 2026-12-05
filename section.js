// Expanded route atlas. Spokes group milestones around the continuum target;
// the register supplies each statement, its scope, and its proof status.
(() => {
  "use strict";

  const labels = { proved: "Proved", open: "Open", obstructed: "No-go" };
  const marks = { proved: "✓", open: "?", obstructed: "×" };
  const keyboardTarget = new WeakMap();
  const element = (name, cls, text) => {
    const el = document.createElement(name);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  };
  const anchor = (cls, text, href) => {
    const el = element("a", cls, text);
    el.href = href;
    return el;
  };
  const svg = (name, attrs) => {
    const el = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    return el;
  };

  function positions(n, compact) {
    const desktop = {
      3: [[50, 13], [76, 79], [24, 79]],
      4: [[25, 20], [75, 20], [75, 80], [25, 80]],
      5: [[24, 17], [76, 17], [81, 57], [50, 85], [19, 57]],
      6: [[25, 15], [75, 15], [82, 48], [76, 83], [24, 83], [18, 48]]
    };
    const mobile = {
      3: [[50, 12], [75, 82], [25, 82]],
      4: [[25, 15], [75, 15], [75, 82], [25, 82]],
      5: [[25, 12], [75, 12], [75, 68], [50, 90], [25, 68]],
      6: [[25, 11], [75, 11], [75, 31], [75, 80], [25, 80], [25, 31]]
    };
    const points = (compact ? mobile : desktop)[n];
    if (points) {
      return { points, center: [50, compact ? (n === 6 ? 52 : n === 5 ? 36 : 40) : 43],
        height: compact ? (n >= 5 ? 530 : 397) : 430 };
    }
    // Keep new and unusually large guides navigable without fixed node slots.
    const columns = compact ? 2 : 3;
    const rows = Math.ceil(n / columns);
    const hubRow = Math.ceil(rows / 2);
    const y = i => 100 * (i + .5) / (rows + 1);
    return {
      points: Array.from({length: n}, (_, i) => {
        const row = Math.floor(i / columns);
        const size = Math.min(columns, n - row * columns);
        return [100 * (i % columns + .5) / size, y(row < hubRow ? row : row + 1)];
      }),
      center: [50, y(hubRow)], height: Math.max(300, (rows + 1) * 160)
    };
  }

  window.drawRouteSection = (container, {
    theory, route, rows, key, backHref, nodeHref, registerHref, renderNote, rich, plain = String, locate = () => null
  }) => {
    const register = new Map(rows.map(row => [row.key, row]));
    const nodes = route.nodes.filter(node => register.has(node.key));
    const selected = nodes.find(node => node.key === key) || nodes[0];
    if (!selected) return () => {};
    const selectedRow = register.get(selected.key);
    const target = nodes.find(node => node.key === "goal");
    const milestones = nodes.filter(node => node !== target);
    const index = nodes.indexOf(selected);
    const theoryName = theory === "planar" ? "Planar SU(N)" : "Fixed SU(2)";
    const shell = element("section", "route-section");
    shell.setAttribute("aria-labelledby", "route-heading");
    const header = element("header", "route-section-head");
    const crumbs = element("nav", "route-crumbs");
    crumbs.setAttribute("aria-label", "Route location");
    const back = anchor("backlink section-back", "All routes", backHref);
    const backIcon = svg("svg", {viewBox:"0 0 20 20", fill:"none", "aria-hidden":"true"});
    backIcon.append(svg("path", {d:"m5 5 10 3-7 8Zm0 0 3 11", stroke:"currentColor", "stroke-width":"1.2"}));
    [[5,5],[15,8],[8,16]].forEach(([cx,cy]) => backIcon.append(svg("circle", {cx,cy,r:2,fill:"var(--paper)",stroke:"currentColor"})));
    back.prepend(backIcon);
    crumbs.append(back, element("span", "section-theory", theoryName));
    const heading = element("h1", "section-title");
    heading.id = "route-heading";
    heading.tabIndex = -1;
    heading.innerHTML = rich(route.title);
    const caption = element("p", "section-intro");
    caption.innerHTML = rich(route.caption);
    header.append(crumbs, heading, caption);

    const layout = element("div", "section-layout");
    const chart = element("nav", "section-chart");
    chart.setAttribute("aria-label", "Milestones in " + route.title);
    const bar = element("div", "section-chart-bar");
    bar.append(element("h2", null, "Milestone map"),
      element("span", null, nodes.length + (nodes.length === 1 ? " milestone" : " milestones")));
    const stage = element("div", "section-cosmos");
    const wires = svg("svg", { "aria-hidden":"true", class:"section-spokes" });
    stage.append(wires);
    const positionsByKey = new Map();
    const cardLinks = new Map();
    const useForKeyboard = link => {
      link.addEventListener("click", event => {
        if (!event.detail && !(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) {
          keyboardTarget.set(container, link.hash);
        }
      });
    };
    function makePoint(node, central, kind) {
      const row = register.get(node.key);
      const active = selected.key === node.key;
      const card = anchor("node-link section-node" + (central ? " section-goal" : "") + (kind ? " ladder-feeder" : ""), "",
        node.href || nodeHref(node.key));
      if (kind) card.dataset.kind = kind;
      if (node.href) card.dataset.external = "true";
      card.dataset.status = row.status;
      card.dataset.key = node.key;
      card.setAttribute("aria-current", active ? "step" : "false");
      card.setAttribute("aria-label", (central ? "Continuum target, " : "") + node.title + ". " + labels[row.status] + ".");
      card.title = plain(node.caption);
      if (central) {
        const symbol = element("span", "section-goal-orb", theory === "planar" ? "SU(N)" : "SU(2)");
        symbol.setAttribute("aria-hidden", "true");
        card.append(symbol);
      }
      const label = element("span", "section-node-label");
      const title = element("span", "section-node-title");
      if (central) title.textContent = theory === "planar" ? "Static force" : "String tension";
      else title.innerHTML = rich(node.title);
      const status = element("span", "section-node-status");
      const mark = element("span", "section-node-mark", marks[row.status]);
      mark.setAttribute("aria-hidden", "true");
      status.append(mark, document.createTextNode(labels[row.status]));
      label.append(title, status);
      card.append(label);
      useForKeyboard(card);
      cardLinks.set(node.key, card);
      return card;
    }
    // A branch with a recorded structure is drawn as its dependency chain: the goal on top,
    // each step below the step it gives, and beside each step what feeds it.
    const structure = route.structure && Array.isArray(route.structure.chain) ? route.structure : null;
    const steps = [];
    if (structure) {
      stage.classList.add("section-ladder");
      const known = new Map(nodes.map(node => [node.key, node]));
      const nodeFor = key => known.get(key) || (register.has(key) ? locate(key) : null);
      const kindLabels = { forms: "Same quantity, measured another way", ways: "Ways in: any one suffices",
        partial: "Proved partial results", pieces: "Open parts of this step", ruledout: "Ruled out" };
      const goalRow = element("div", "ladder-goal");
      if (target) goalRow.append(makePoint(target, true));
      stage.append(goalRow);
      for (const step of structure.chain) {
        const join = typeof step === "string" ? "" : step.any ? "any" : "all";
        const keys = typeof step === "string" ? [step] : (step.any || step.all || []);
        const row = element("div", "ladder-row");
        const main = element("div", "ladder-step");
        if (join) main.dataset.join = join;
        const cards = new Map();
        for (const stepKey of keys) {
          const node = nodeFor(stepKey);
          if (!node) continue;
          if (cards.size && join) main.append(element("span", "ladder-join", join === "any" ? "or" : "and"));
          const card = makePoint(node, false);
          cards.set(stepKey, card);
          main.append(card);
        }
        if (!cards.size) continue;
        row.append(main);
        const feeds = element("div", "ladder-feeders");
        const feeders = [];
        for (const stepKey of cards.keys()) {
          const groups = structure.feeders?.[stepKey] || {};
          for (const kind of Object.keys(kindLabels)) {
            const members = (groups[kind] || []).map(nodeFor).filter(Boolean);
            if (!members.length) continue;
            const group = element("div", "ladder-group");
            group.dataset.kind = kind;
            const into = cards.size > 1 ? " · " + (nodeFor(stepKey)?.title || stepKey) : "";
            group.append(element("p", "ladder-group-label", kindLabels[kind] + into));
            const chips = element("div", "ladder-chips");
            for (const member of members) {
              const card = makePoint(member, false, kind);
              chips.append(card);
              feeders.push({ card, into: stepKey, kind });
            }
            group.append(chips);
            feeds.append(group);
          }
        }
        if (feeders.length) row.append(feeds);
        else row.classList.add("is-bare");
        stage.append(row);
        steps.push({ cards, feeds: feeders.length ? feeds : null, feeders });
      }
    } else {
      for (const node of nodes) stage.append(makePoint(node, node === target));
    }
    let center = target && cardLinks.get(target.key);
    if (!structure && !center) {
      center = element("span", "section-route-center", route.title);
      stage.append(center);
    }
    chart.append(bar, stage);

    const reader = element("article", "section-reader notes");
    reader.id = "milestone";
    reader.setAttribute("aria-label", "Selected milestone");
    const stepper = element("nav", "section-stepper");
    stepper.setAttribute("aria-label", "Milestones in guide order");
    stepper.append(element("span", "section-where", "Milestone " + (index + 1) + " of " + nodes.length));
    const turns = element("div", "section-turns");
    for (const [offset, text] of [[-1, "Previous"], [1, "Next"]]) {
      const other = nodes[index + offset];
      const turn = other ? anchor("node-link section-turn", text, nodeHref(other.key)) : element("span", "section-turn-disabled", text);
      if (other) {
        turn.setAttribute("aria-label", text + " milestone, " + other.title);
        turn.title = other.title;
        useForKeyboard(turn);
      } else turn.setAttribute("aria-hidden", "true");
      turns.append(turn);
    }
    stepper.append(turns);
    const content = element("div", "section-note");
    content.innerHTML = renderNote(selectedRow, selected);
    const statement = content.querySelector("details");
    const sourceLinks = content.querySelector(".source-links");
    if (sourceLinks) sourceLinks.append(anchor("source-link section-register", "Read in atlas register", registerHref(selected.key)));
    if (statement) {
      content.append(statement);
      if (selectedRow.detail.length < 420) statement.open = true;
    }
    reader.append(stepper, content);
    layout.append(chart, reader);
    shell.append(header, layout);
    container.replaceChildren(shell);

    const at = (el, [x,y]) => {
      el.style.left = x + "%";
      el.style.top = y + "%";
    };
    let lastWidth = -1;
    let lastHeight = -1;
    const edgesByKey = new Map();
    // Lines follow the dependency chain. Each milestone also gets a hidden path from the goal
    // through the chain to its card, along which the flow animation carries its reports.
    function redrawLadder() {
      const width = stage.clientWidth;
      const height = stage.scrollHeight;
      if (!width || (width === lastWidth && height === lastHeight)) return;
      lastWidth = width;
      lastHeight = height;
      const compact = width < 560;
      stage.dataset.compact = String(compact);
      const box = stage.getBoundingClientRect();
      const rectOf = el => {
        const r = el.getBoundingClientRect();
        return { x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height };
      };
      const centerOf = el => { const r = rectOf(el); return [r.x + r.w / 2, r.y + r.h / 2]; };
      wires.setAttribute("viewBox", `0 0 ${width} ${stage.scrollHeight}`);
      wires.style.height = stage.scrollHeight + "px";
      const orb = stage.querySelector(".section-goal-orb");
      const goal = orb ? centerOf(orb) : [width / 2, 24];
      const line = points => "M " + points.map(([x, y]) => x.toFixed(1) + " " + y.toFixed(1)).join(" L ");
      const gutter = 13;
      const edges = [];
      const paths = [];
      edgesByKey.clear();
      const edge = (d, key, status, cls) => {
        const path = svg("path", { d, class: "ladder-edge" + (cls ? " " + cls : ""), "vector-effect": "non-scaling-stroke" });
        path.dataset.status = status;
        path.dataset.selected = String(key === selected.key);
        edges.push(path);
        if (!edgesByKey.has(key)) edgesByKey.set(key, []);
        edgesByKey.get(key).push(path);
      };
      const routed = points => compact ? points.flatMap((point, i) => i ? [[gutter, points[i - 1][1]], [gutter, point[1]], point] : [point]) : points;
      const report = (points, key, status) => {
        const path = svg("path", { d: line(routed(points)), class: "section-spoke", pathLength: 1, "vector-effect": "non-scaling-stroke" });
        path.dataset.status = status;
        path.dataset.motionKey = key;
        path.dataset.selected = String(key === selected.key);
        paths.push(path);
        positionsByKey.set(key, path);
      };
      // Between consecutive steps: straight lines on wide screens, a left gutter on phones.
      const join = (from, to) => compact
        ? line([[from[0], from[1]], [gutter, from[1]], [gutter, to[1]], [to[0], to[1]]])
        : line([from, to]);
      let trail = [goal];
      steps.forEach((step, i) => {
        const above = i ? [...steps[i - 1].cards.values()].map(card => compact ? leftOf(card) : centerOf(card)) : [compact ? [gutter, goal[1]] : goal];
        for (const [stepKey, card] of step.cards) {
          const point = compact ? leftOf(card) : centerOf(card);
          for (const from of above) edge(join(from, point), stepKey, card.dataset.status, "ladder-chain");
          report([...trail, centerOf(card)], stepKey, card.dataset.status);
        }
        const anchors = [...step.cards.values()].map(centerOf);
        const middle = [anchors.reduce((s, p) => s + p[0], 0) / anchors.length, anchors.reduce((s, p) => s + p[1], 0) / anchors.length];
        if (step.feeds) {
          const panel = rectOf(step.feeds);
          const owner = [...step.cards.values()].map(rectOf);
          const from = compact ? [owner[0].x + 18, owner[0].y + owner[0].h] : [owner[owner.length - 1].x + owner[owner.length - 1].w, middle[1]];
          const to = compact ? [from[0], panel.y] : [panel.x, Math.min(Math.max(middle[1], panel.y + 12), panel.y + panel.h - 12)];
          edge(line([from, to]), "", "proved", "ladder-feed");
          for (const { card, into, kind } of step.feeders) {
            const status = card.dataset.status;
            const via = centerOf(step.cards.get(into));
            if (kind === "ruledout") report([via, centerOf(card)], card.dataset.key, status);
            else report([...trail, via, centerOf(card)], card.dataset.key, status);
          }
        }
        trail = [...trail, middle];
      });
      wires.replaceChildren(...edges, ...paths);
      function leftOf(card) { const r = rectOf(card); return [r.x, r.y + r.h / 2]; }
    }
    function redraw() {
      if (structure) return redrawLadder();
      const width = stage.clientWidth;
      if (!width || width === lastWidth) return;
      lastWidth = width;
      const compact = width < 490;
      const geometry = positions(milestones.length, compact);
      stage.dataset.compact = String(compact);
      stage.style.height = geometry.height + "px";
      at(center, geometry.center);
      wires.setAttribute("viewBox", `0 0 ${width} ${geometry.height}`);
      const coords = ([x,y]) => [x * width / 100, y * geometry.height / 100];
      const [cx, cy] = coords(geometry.center);
      const strokes = [];
      for (const [i, node] of milestones.entries()) {
        const position = geometry.points[i];
        at(cardLinks.get(node.key), position);
        const [x, y] = coords(position);
        const mx = (cx + x) / 2 + (cy - y) * .045;
        const my = (cy + y) / 2 + (x - cx) * .045;
        const path = svg("path", {d:`M ${cx} ${cy} Q ${mx} ${my} ${x} ${y}`,
          "vector-effect":"non-scaling-stroke", pathLength:1, class:"section-spoke"});
        path.dataset.status = register.get(node.key).status;
        path.dataset.motionKey = node.key;
        path.dataset.selected = String(node.key === selected.key);
        strokes.push(path);
        positionsByKey.set(node.key, path);
      }
      wires.replaceChildren(...strokes);
    }
    for (const [key, card] of cardLinks) {
      const highlight = () => {
        const on = card.matches(":hover,:focus-visible");
        positionsByKey.get(key)?.classList.toggle("is-previewed", on);
        for (const path of edgesByKey.get(key) || []) path.classList.toggle("is-previewed", on);
      };
      for (const event of ["pointerenter", "pointerleave", "focus", "blur"]) card.addEventListener(event, highlight);
    }
    redraw();
    const resize = new ResizeObserver(redraw);
    resize.observe(stage);
    const restore = keyboardTarget.get(container);
    keyboardTarget.delete(container);
    if (restore === location.hash) {
      content.querySelector("h2")?.focus({preventScroll: true});
    }
    return () => resize.disconnect();
  };
})();
