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
    // A branch with a recorded structure is drawn as its requirement tree: the goal on top and,
    // under each item, what proves it ("follows from", "needs all of", "needs any one of").
    // Beside an item, a box lists the implications that would prove it, each with its condition.
    const structure = route.structure && route.structure.top ? route.structure : null;
    const trail = new Map();
    const kindLabels = { ways: "Proved if any one of these applies", forms: "Or prove the same quantity as one of these",
      pieces: "Open parts it needs", partial: "Proved so far, not enough alone", ruledout: "Ruled out as ways to prove it" };
    const known = new Map(nodes.map(node => [node.key, node]));
    const nodeFor = key => known.get(key) || (register.has(key) ? locate(key) : null);
    if (structure) {
      stage.classList.add("section-tree");
      const relationText = { follows: "follows from", all: "needs all of", any: "needs any one of", allof: "all of", anyof: "any one of" };
      const relation = (req, nested) => typeof req === "string" ? "follows" : req.all ? (nested ? "allof" : "all") : (nested ? "anyof" : "any");
      const goalRow = element("div", "tree-goal");
      const goalCard = target ? makePoint(target, true) : null;
      if (goalCard) goalRow.append(goalCard);
      stage.append(goalRow);
      const feedersOf = (key, chain) => {
        const groups = structure.feeders?.[key];
        if (!groups) return null;
        const box = element("div", "tree-feeders");
        for (const kind of Object.keys(kindLabels)) {
          const members = (groups[kind] || []).map(k => [k, nodeFor(k)]).filter(([, node]) => node);
          if (!members.length) continue;
          const group = element("div", "tree-feed-group");
          group.dataset.kind = kind;
          group.append(element("p", "tree-feed-label", kindLabels[kind]));
          const list = element("div", kind === "ways" ? "tree-ways" : "tree-chips");
          for (const [memberKey, member] of members) {
            const card = makePoint(member, false, kind);
            trail.set(card, chain);
            const condition = kind === "ways" && structure.if?.[memberKey];
            if (condition) {
              const way = element("div", "tree-way");
              const text = element("p", "tree-condition");
              text.innerHTML = '<span class="tree-if">if</span> ' + rich(condition);
              way.append(card, text);
              list.append(way);
            } else list.append(card);
          }
          group.append(list);
          box.append(group);
        }
        return box.childElementCount ? box : null;
      };
      const branchOf = (req, chain, nested) => {
        const box = element("div", "tree-children");
        const kind = relation(req, nested);
        box.dataset.relation = kind;
        box.append(element("p", "tree-relation", relationText[kind]));
        for (const member of typeof req === "string" ? [req] : (req.all || req.any)) box.append(itemOf(member, chain));
        return box;
      };
      const itemOf = (req, chain) => {
        const wrap = element("div", "tree-item");
        if (typeof req !== "string") {
          wrap.classList.add("tree-group");
          wrap.append(branchOf(req, chain, true));
          return wrap;
        }
        const node = nodeFor(req);
        if (!node) return wrap;
        const row = element("div", "tree-row");
        const card = makePoint(node, false);
        trail.set(card, chain);
        row.append(card);
        const feeds = feedersOf(req, [...chain, card]);
        if (feeds) row.append(feeds);
        wrap.append(row);
        const below = structure.below?.[req];
        if (below) wrap.append(branchOf(below, [...chain, card], false));
        return wrap;
      };
      stage.append(branchOf(structure.top, goalCard ? [goalCard] : [], false));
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
    const proof = structure && provedIf(selected.key);
    if (proof) (content.querySelector(".lead") || content.querySelector("h2"))?.after(proof);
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

    // For an open milestone: every way it can be proved, what it is needed with, and what it gives.
    function provedIf(key) {
      const row = register.get(key);
      if (!row || row.status !== "open" || key === "goal") return null;
      const parent = new Map();
      const groups = new Map();
      const walk = (req, owner, enclosing) => {
        if (typeof req === "string") {
          parent.set(req, owner);
          groups.set(req, enclosing);
          if (structure.below?.[req]) walk(structure.below[req], req, []);
          return;
        }
        const members = req.all || req.any;
        for (const member of members) walk(member, owner, [...enclosing, { all: Boolean(req.all), others: members.filter(m => m !== member) }]);
      };
      walk(structure.top, "goal", []);
      const name = k => k === "goal" ? (target?.title || "the continuum target") : (nodeFor(k)?.title || k);
      // A list whose items are themselves "either A or B" takes a comma before its last item.
      const listing = (items, word) => items.length < 2 ? items.join("") :
        items.slice(0, -1).join(", ") + (items.length > 2 || items.some(item => / or | and /.test(item)) ? ", " : " ") +
        word + " " + items[items.length - 1];
      const describe = req => typeof req === "string" ? "“" + name(req) + "”" :
        (req.all ? "all of " : "either ") + listing((req.all || req.any).map(describe), req.all ? "and" : "or");
      const block = element("section", "proved-if");
      block.append(element("h3", null, "This is proved if"));
      const list = element("ul");
      const add = (html, cls) => { const li = element("li", cls); li.innerHTML = html; list.append(li); };
      const text = value => value.replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
      const below = structure.below?.[key];
      if (below) add('<strong>' + text(describe(below)) + '</strong> ' + (typeof below !== "string" && below.all ? "are all proved." : "is proved."));
      const feeds = structure.feeders?.[key] || {};
      for (const way of feeds.ways || []) {
        const condition = structure.if?.[way];
        add(condition ? rich(condition) + ' <span class="proved-via">(then ✓ “' + text(name(way)) + '” applies)</span>' :
          '✓ “' + text(name(way)) + '” applies.');
      }
      if (feeds.forms?.length) add('the same quantity is proved in one of its other forms: ' +
        feeds.forms.map(f => "“" + text(name(f)) + "”").join(", ") + '.');
      if (!list.childElementCount) add("No sufficient condition is recorded yet: it has to be proved directly.", "proved-direct");
      block.append(list);
      const notes = [];
      if (feeds.pieces?.length) notes.push("It also needs " + listing(feeds.pieces.map(k => "“" + name(k) + "”"), "and") + ".");
      const enclosing = groups.get(key) || [];
      const alternatives = enclosing.length && !enclosing[enclosing.length - 1].all ? enclosing[enclosing.length - 1].others : [];
      const partners = enclosing.filter(context => context.all).flatMap(context => context.others);
      if (alternatives.length) notes.push("Proving " + listing(alternatives.map(describe), "or") + " instead would serve equally.");
      if (partners.length) notes.push("It is needed together with " + listing(partners.map(describe), "and") + ".");
      const owner = parent.get(key);
      const result = owner === "goal" ? "the continuum target" : "“" + name(owner) + "”";
      if (owner) notes.push((partners.length ? "Together with those, it gives " : "Once proved, it gives ") + result + ".");
      for (const note of notes) block.append(element("p", "proved-note", note));
      return block;
    }
    const at = (el, [x,y]) => {
      el.style.left = x + "%";
      el.style.top = y + "%";
    };
    let lastWidth = -1;
    let lastHeight = -1;
    // Hidden paths for the flow animation run from the goal down the tree lines to each card.
    function redrawTree() {
      const width = stage.clientWidth;
      const height = stage.scrollHeight;
      if (!width || (width === lastWidth && height === lastHeight)) return;
      lastWidth = width;
      lastHeight = height;
      stage.dataset.compact = String(width < 560);
      const box = stage.getBoundingClientRect();
      const rectOf = el => {
        const r = el.getBoundingClientRect();
        return { x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height };
      };
      wires.setAttribute("viewBox", `0 0 ${width} ${height}`);
      wires.style.height = height + "px";
      const orb = stage.querySelector(".section-goal-orb");
      const o = orb ? rectOf(orb) : { x: 10, y: 10, w: 40, h: 40 };
      const line = points => "M " + points.map(([x, y]) => x.toFixed(1) + " " + y.toFixed(1)).join(" L ");
      const tick = card => { const r = rectOf(card); return [r.x, r.y + Math.min(r.h / 2, 22)]; };
      const paths = [];
      for (const [card, chain] of trail) {
        const steps = [...chain.slice(1), card];
        let points = [[o.x + o.w / 2, o.y + o.h / 2]];
        for (const step of steps) {
          const previous = points[points.length - 1];
          if (step.classList.contains("ladder-feeder")) {
            const r = rectOf(step);
            points.push([r.x, r.y + r.h / 2]);
            continue;
          }
          const guide = step.closest(".tree-children");
          const g = guide ? rectOf(guide).x + 1 : previous[0];
          const [x, y] = tick(step);
          points.push([g, previous[1]], [g, y], [x, y]);
        }
        if (card.dataset.kind === "ruledout") points = points.slice(-2);
        const path = svg("path", { d: line(points), class: "section-spoke", pathLength: 1, "vector-effect": "non-scaling-stroke" });
        path.dataset.status = card.dataset.status;
        path.dataset.motionKey = card.dataset.key;
        path.dataset.selected = String(card.dataset.key === selected.key);
        paths.push(path);
        positionsByKey.set(card.dataset.key, path);
      }
      wires.replaceChildren(...paths);
    }
    function redraw() {
      if (structure) return redrawTree();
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
