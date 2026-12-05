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
      scope: String.raw`Take the periodic cubic volume to infinity at each cutoff. Then remove the cutoff with $\lambda=2g_3^2$ fixed.`,
      formula: String.raw`\liminf_{b\to\infty}\frac{b^2\sigma_{\rm lat}(b)}{64}>0`,
      pathways: "Seven pathways towards continuum confinement",
      goal: String.raw`show that pulling two charges apart costs energy that grows in proportion to their distance, as if they were joined by a string, and that this stays true as the lattice grid is made infinitely fine. In symbols: $\liminf_{b\to\infty} b^2\sigma_{\rm lat}(b)/64>0$ at fixed $\lambda=2g_3^2$.`,
      succeeds: "any one of the seven branches is finished. The branches are separate strategies, so they do not all need to succeed.",
      fails: "every branch fails. A failed branch, or a no-go inside one, closes only that strategy, and even all seven failing would not refute confinement.",
      branches: ["Seven branches, seven alternative proofs.",
        "A branch is finished once every open estimate (?) on it is proved; its proved milestones (✓) are already done. " +
        "Some milestones are shared by several branches. Open a branch to see what it needs."],
      highlights: [
        { key: "onecube", title: "One finite-volume comparison gives an area law",
          result: String.raw`Conditional. At fixed $b$, if $8\log Z(H^3)-\log Z((2H)^3)\le0.013$ for one even side $H\ge4$ of the periodic cube, every cubic limit state has $\sigma_{\rm lat}\ge3/H^2$. Such an $H\le Kb$ at all fine cutoffs would give $\liminf b^2\sigma_{\rm lat}/64\ge3/(64K^2)$. The inequality is open at weak coupling.`,
          advance: String.raw`Chatterjee (2021) derives confinement from exponential decay of correlations under arbitrary boundary conditions, and Tomboulis–Yaffe (1985) bound the static potential below by the electric-flux free energy, defined through twisted partition functions. Here a single comparison of two ordinary periodic partition functions suffices.`,
          refs: [{ label: "Chatterjee 2021", url: "https://arxiv.org/abs/2006.16229" }, { label: "Tomboulis–Yaffe 1985", url: "https://doi.org/10.1007/BF01206134" }] },
        { key: "maxwell", title: String.raw`String tension at most $C\log^2 b/b^2$`,
          result: String.raw`In periodic cubic thermodynamic limits at large $b$, the Wilson string tension, the odd-flux area exponent and the winding energy per link are all at most $C\log^2(2+b)/b^2$. In physical units, $b^2\sigma_{\rm lat}/64\le C'\log^2(2+b)$.`,
          advance: String.raw`Seiler (1978) proved that the static potential grows at most linearly; reflection positivity gives $\sigma_{\rm lat}\le{-\log\langle W_{1\times1}\rangle}$ (Tomboulis–Yaffe 1985), which is of order $1/b$. The new bound is smaller by a factor $b/\log^2 b$, a squared logarithm above the expected $b^{-2}$ scaling.`,
          refs: [{ label: "Seiler 1978", url: "https://doi.org/10.1103/PhysRevD.18.482" }, { label: "Tomboulis–Yaffe 1985", url: "https://doi.org/10.1007/BF01206134" }] },
        { key: "uvforce", title: "Coulomb law for static charges at short distances",
          result: String.raw`At large $b$ in periodic cubic states, static charges of spin $j$ at lattice separation $r\le b^\eta$, $\eta<1/3$, have potential $bV_j(r)=4j(j+1)\,a_2(r)+O(b^{-c})$, where $a_2$ is the two-dimensional lattice Coulomb kernel. These separations shrink to zero in physical units.`,
          advance: String.raw`Seiler (1978) bounded the static potential above by a linear function. Here matching upper and lower bounds identify its short-distance form as the Casimir-scaled lattice Coulomb law of perturbation theory. The lower bound is Gaussian domination on strips, a method introduced by Fröhlich–Simon–Spencer (1976).`,
          refs: [{ label: "Seiler 1978", url: "https://doi.org/10.1103/PhysRevD.18.482" }, { label: "Fröhlich–Simon–Spencer 1976", url: "https://doi.org/10.1007/BF01608557" }] },
        { key: "cosetfine", title: "Limits of conditional center bounds",
          result: String.raw`On dyadic periodic tori at large $b$, the best area coefficient that conditioning on the SO(3) cosets of the links can certify is $O(b^9e^{-b})$ on the fine lattice, and $o(b^{-2})$ on blocked meshes of side $q\le c_0b^{1/4}$. Physical meshes $q\asymp b$ remain open.`,
          advance: String.raw`Mack–Petkova (1979) bounded the Wilson loops of a modified SU(2) model by coset averages of conditional $\mathbb Z_2$ loops. For the Wilson action such bounds fall short of the expected $b^{-2}$ scaling on the fine lattice and on meshes up to $b^{1/4}$.`,
          refs: [{ label: "Mack–Petkova 1979", url: "https://doi.org/10.1016/0003-4916(79)90346-4" }] },
        { key: "tensorcopy", title: "Direct character blocking stays far from a product tensor",
          result: String.raw`For every block side $\ell\ge2$, SU(2) character tensors blocked directly from the Wilson action, with copied plaquette spins, stay at relative Hilbert–Schmidt distance above $0.26$ from every matching product tensor for $b\ge1024$, and at least $0.304$ as $b\to\infty$.`,
          advance: String.raw`Ebel (2024) proved that an exact three-dimensional tensor RG map contracts a sufficiently small Hilbert–Schmidt neighborhood of its product fixed point. Enlarging the blocks of the standard SU(2) character network (Yosprakob–Okunishi 2024) does not bring it within $0.26$ at weak coupling, so entering such a neighborhood needs a different exact blocking.`,
          refs: [{ label: "Ebel 2024", url: "https://arxiv.org/abs/2401.04229" }, { label: "Yosprakob–Okunishi 2024", url: "https://arxiv.org/abs/2406.16763" }] }
      ],
      diagram: "notes/su2-confinement.pdf#page=2"
    },
    planar: {
      name: "Planar SU(N)", target: "Positive static force on the plane",
      question: "Does separating fundamental charges cost a positive energy per unit distance on the infinite plane?",
      scope: String.raw`Take $N\to\infty$ at each lattice spacing, then $a\to0$ at fixed $\lambda=g_3^2N$. Compare physical separations $R\ge R_0>0$ on the infinite plane.`,
      formula: String.raw`{V_{\rm plane}(R)-V_{\rm plane}(R_0)}\ge{c\lambda^2(R-R_0)},\quad c>0`,
      pathways: "Three pathways towards continuum confinement",
      goal: String.raw`show that, for SU(N) with infinitely many colours, separating two charges on a flat plane costs energy that grows at least in proportion to their distance, as the lattice grid is made infinitely fine. In symbols: $V(R)-V(R_0)\ge c\lambda^2(R-R_0)$ with $c>0$, taking $N\to\infty$ before $a\to0$.`,
      succeeds: "any one of three complete paths is finished: the cylinder path (Spectrum and pressure or Finite winding boxes, then Cylinder to plane), Force on the plane, or Blocking on the plane.",
      fails: "all three paths fail. A failed branch, or a no-go inside one, closes only that strategy, and even all three failing would not refute confinement.",
      branches: ["Five branches, three complete paths.",
        "Spectrum and pressure and Finite winding boxes are two ways to obtain a positive winding rate on cylinders; either " +
        "one needs Cylinder to plane to carry that rate to the infinite plane. Every path must also identify the continuum " +
        "observable. Open a branch to see what it needs."],
      highlights: [
        { key: "slab", title: String.raw`Area law uniform in $N$ through $\beta=2/25$`,
          result: String.raw`For three-dimensional SU($N$) with action $N\beta\sum_p\operatorname{ReTr}U_p$ and $0<\beta\le2/25$, Wilson rectangles obey $\langle W_{R\times T}\rangle\le e^{-\mu(\beta)RT}$ in every limit along even periodic cubes, with $\mu>0$ independent of $N$. The area law therefore survives $N\to\infty$. The coupling is fixed; this is not yet a continuum statement.`,
          advance: String.raw`Cao–Nissim–Sheffield (2025) proved the area law for $\beta<1/16$ with constants depending on $N$. Earlier large-$N$ area laws hold only below small non-explicit couplings: Chatterjee (2019) for SO($N$), and, combined with Jafarov (2016), for SU($N$). Here the rate is uniform in $N$ and the window extends past $1/16$.`,
          refs: [{ label: "Cao–Nissim–Sheffield 2025", url: "https://arxiv.org/abs/2509.04688" }, { label: "Chatterjee 2019", url: "https://arxiv.org/abs/1502.07719" }, { label: "Jafarov 2016", url: "https://arxiv.org/abs/1610.03821" }] },
        { key: "block-theorem", title: "Area law for multi-slice actions",
          result: String.raw`Conditional, uniformly in $N$: a gauge-invariant action whose interactions span at most $r$ time slices, with band Hessian bounds below $1/2$ and horizontal decay, gives Wilson loops an area law with rate divided by $r$. Whether renormalized actions satisfy these bounds is open.`,
          advance: String.raw`Durhuus–Fröhlich (1980) reduced the area law to boundary-uniform decay in slab σ-models, and Cao–Nissim–Sheffield (2025) verified that decay for the Wilson action with $N$-dependent constants. The reduction now covers multi-slice actions, such as truncated renormalization-group effective actions, uniformly in $N$.`,
          refs: [{ label: "Durhuus–Fröhlich 1980", url: "https://doi.org/10.1007/BF01222514" }, { label: "Cao–Nissim–Sheffield 2025", url: "https://arxiv.org/abs/2509.04688" }] },
        { key: "adjacent", title: String.raw`Coulomb law and tension bound, uniformly in $N$`,
          result: String.raw`At large $\beta$, uniformly in $N$, the static potential obeys $\beta V(r)/c_N=a_2(r)+O(\beta^{-\delta})$ for $r\le\beta^\eta$, $\eta<1/3$, with $a_2$ the lattice Coulomb kernel and $c_N=1-N^{-2}$. These separations shrink in physical units. The lattice tension is at most $C\log^2(2+\beta)/\beta^2$.`,
          advance: String.raw`Seiler (1978) proved that the static potential grows at most linearly; reflection positivity gives $\sigma_{\rm lat}\le{-\log\langle W_{1\times1}\rangle}$ (Tomboulis–Yaffe 1985), of order $1/\beta$. The new tension bound is smaller by a factor $\beta/\log^2\beta$, uniformly in rank, and the short-distance Coulomb form is proved.`,
          refs: [{ label: "Seiler 1978", url: "https://doi.org/10.1103/PhysRevD.18.482" }, { label: "Tomboulis–Yaffe 1985", url: "https://doi.org/10.1007/BF01206134" }] },
        { key: "slabwall", title: String.raw`Bakry–Émery slab bounds stop at $\beta=1/16$`,
          result: String.raw`For $\beta\ge1/(8(d-1))$, that is $1/16$ in three dimensions, no Bakry–Émery bound for the Wilson slab with configuration-independent constants holds uniformly in the boundary fields, in global, componentwise or block form, for the product bi-invariant metric.`,
          advance: String.raw`Cao–Nissim–Sheffield (2025), building on Shen–Zhu–Zhu (2023), verified the Durhuus–Fröhlich slab criterion with such a bound exactly for $\beta<1/(8(d-1))$. That window is the limit of the method; a single-site curvature criterion goes beyond it, to $\beta=2/25$ in three dimensions.`,
          refs: [{ label: "Cao–Nissim–Sheffield 2025", url: "https://arxiv.org/abs/2509.04688" }, { label: "Shen–Zhu–Zhu 2023", url: "https://arxiv.org/abs/2204.12737" }, { label: "Durhuus–Fröhlich 1980", url: "https://doi.org/10.1007/BF01222514" }] }
      ],
      diagram: "notes/planar-confinement.pdf#page=5"
    }
  };
  // Collaborators' agents follow the published guide; its source is in the research repository.
  const agentGuide = "https://weili1995.github.io/confinement-atlas/CONNECT_YOUR_AGENT.md";
  const agentGuidePage = "https://github.com/weili1995/confinement-atlas/blob/main/CONNECT_YOUR_AGENT.md";
  const agentPrompt = "Read " + agentGuide + " and follow it.";
  // The marks and lines are easy to misread as "this sub-theorem failed".
  function mapReading(diagram, branch = false) {
    const lines = branch
      ? 'Read from the top: each item follows from what is indented beneath it. “Needs all of” means every item below is ' +
        'required; “any one of” means one suffices. The box beside an open item lists the proved implications that would ' +
        'prove it, each with its condition. Select an open item to see everything that would prove it. '
      : 'Lines show which route a milestone belongs to, not which milestone implies which; open a branch to see its chain. ';
    return '<p class="map-reading"><strong>How to read the map.</strong> ' + lines + 'The ' +
      external(diagram, "annotated proof diagram") + ' gives every implication. ' +
      '<span class="mark proved" aria-hidden="true">✓</span> <b>Proved:</b> a theorem in the scope its entry states, often an ' +
      'implication that still needs its open premise. <span class="mark open" aria-hidden="true">?</span> <b>Open:</b> an estimate ' +
      'a route still needs. <span class="mark obstructed" aria-hidden="true">×</span> <b>No-go:</b> a proved theorem that the named ' +
      'method cannot reach its aim. It rules out that method, not the target.</p>';
  }
  // The count matches each map: seven alternative SU(2) branches, three complete planar paths.
  const caution = theory => '<p class="roadmap-caution" role="note"><svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18">' +
    '<path d="M10 2.6 18.4 17H1.6Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>' +
    '<path d="M10 7.6v4.6m0 2.2v.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>' +
    '<span><strong>' + escapeHTML(theoryInfo[theory].pathways) + '</strong>, suggested by Claude.</span></p>';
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

  function math(tex, display = false) {
    // LaTeX typesetting on screen, MathML for assistive technology, and LaTeX
    // source when a reader copies a formula (vendor/katex-copy-tex.min.js).
    // A displayed formula keeps display style but can still wrap on a phone.
    try { return window.katex.renderToString(display ? "\\displaystyle " + tex : tex, { output: "htmlAndMathml", throwOnError: true, trust: false, strict: "ignore" }); }
    catch { return '<code>' + escapeHTML(tex) + '</code>'; }
  }
  function rich(text) {
    // Punctuation that follows an equation stays on the equation's line.
    return text.split(/(\$[^$]+\$[.,;:)]*)/g).map(part => {
      const formula = /^\$([^$]+)\$([.,;:)]*)$/.exec(part);
      if (!formula) return escapeHTML(part);
      return formula[2] ? '<span class="nobreak">' + math(formula[1]) + escapeHTML(formula[2]) + '</span>' : math(formula[1]);
    }).join("");
  }
  // Tooltips and other plain-text places show a formula in readable Unicode.
  const texWords = { to: "→", infty: "∞", le: "≤", ge: "≥", leq: "≤", geq: "≥", ne: "≠", approx: "≈", asymp: "≍",
    times: "×", cdot: "·", pm: "±", lambda: "λ", sigma: "σ", rho: "ρ", beta: "β", eta: "η", gamma: "γ", delta: "δ",
    epsilon: "ε", mu: "μ", kappa: "κ", pi: "π", Delta: "Δ", Pi: "Π", ell: "ℓ", log: "log", exp: "exp", liminf: "liminf" };
  const raised = { 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹", "+": "⁺", "-": "⁻", n: "ⁿ" };
  const lowered = { 0: "₀", 1: "₁", 2: "₂", 3: "₃", 4: "₄", 5: "₅", 6: "₆", 7: "₇", 8: "₈", 9: "₉", "+": "₊", "-": "₋", ",": "," };
  function plainFormula(tex) {
    const script = (body, table, mark) => [...body].every(ch => table[ch]) ? [...body].map(ch => table[ch]).join("") : mark + body;
    return tex.replace(/\\([A-Za-z]+)/g, (_, word) => texWords[word] ?? word)
      .replace(/\^\{([^{}]*)\}|\^(.)/g, (_, group, single) => script(group ?? single, raised, "^"))
      .replace(/_\{([^{}]*)\}|_(.)/g, (_, group, single) => script(group ?? single, lowered, "_"))
      .replace(/[{}]/g, "").replace(/-/g, "−").replace(/\s*([<>=≤≥→≠≈×])\s*/g, " $1 ").replace(/\s+/g, " ").trim();
  }
  function plain(text) {
    return text.replace(/\$([^$]+)\$/g, (_, tex) => plainFormula(tex));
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
      map: "Proving confinement in three-dimensional Yang–Mills theory."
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
      const assessed = Number.isFinite(reviewed.getTime()) ? "On " + dateFormat.format(reviewed) + ", the register estimated " : "The register estimates ";
      byId("metrics").insertAdjacentHTML("beforeend", '<details class="forecast"><summary title="View the research forecast">' +
        '<span class="metricval">' + forecast.percent + '%</span><span class="metriclabel">Optimism level</span></summary>' +
        '<div class="forecast-note"><strong>Proof deadline · ' + deadline + '</strong><p>' + assessed + 'a ' +
        forecast.percent + '% chance of proving this continuum target by ' + deadline + '.</p>' +
        external("https://github.com/weili1995/3dconfinement#current-roadmaps", "Read the assessment", "source-link") + '</div></details>');
    }
  }
  function overview() {
    const { theory } = state;
    const info = theoryInfo[theory];
    // Each highlight takes its status from the register and states what the
    // result changes relative to the published literature.
    const highlights = info.highlights.map(item => [item, rowMaps[theory].get(item.key)]).filter(([, row]) => row)
      .map(([item, row]) => '<article class="highlight"><a class="highlight-title" href="' + registerLink(row.key) + '">' +
        '<span class="mark ' + row.status + '" aria-hidden="true">' + symbols[row.status] + '</span><span>' + rich(item.title || row.title) +
        '<span class="sr-only"> · ' + labels[row.status] + '</span></span></a><p class="highlight-result">' + rich(item.result) +
        '</p><p class="highlight-advance"><span class="highlight-label">Literature</span>' + rich(item.advance) +
        (item.refs.length ? ' <span class="highlight-refs">' + item.refs.map(ref => external(ref.url, ref.label, "highlight-ref")).join(" · ") + '</span>' : '') +
        '</p></article>').join("");
    const activity = href({view: "activity"});
    workspace.innerHTML = caution(theory) + '<div class="branch-logic"><p class="branch-goal"><strong>Goal:</strong> ' + rich(info.goal) +
      '</p>' + outcomes('<p>' + escapeHTML(info.succeeds) + '</p>', escapeHTML(info.fails), "Succeeds if") +
      '<p><strong>' + escapeHTML(info.branches[0]) + '</strong> ' + escapeHTML(info.branches[1]) +
      '</p></div><section id="route-map" aria-label="Interactive research routes"></section>' +
      mapReading(info.diagram) +
      '<div class="context-grid"><section class="context-target"><div class="kicker">Continuum target</div><h2>' + info.target +
      '</h2><p>' + rich(info.scope) + '</p><div class="target-formula">' + math(info.formula, true) +
      '</div><div class="source-links"><a class="text-link" href="' + registerLink("goal") + '">Read target statement</a>' +
      external(info.diagram, "Annotated proof diagram (PDF)") + '</div></section>' +
      '<section class="context-connect"><div class="kicker">For collaborators</div><h2>How to connect your agent?</h2>' +
      '<p>Give your coding agent this instruction. To push results it needs write access to the research repository, which the owner grants.</p>' +
      '<div class="agent-prompt"><code id="agent-prompt">' + escapeHTML(agentPrompt) + '</code>' +
      '<button type="button" class="copy-prompt">Copy</button></div><ol class="connect-steps">' +
      '<li>It checks <a class="text-link" href="' + activity + '">Activity</a> for the milestones other agents are working on.</li>' +
      '<li>It claims an open milestone <span class="mark open" aria-hidden="true">?</span> that no one holds.</li>' +
      '<li>It tries to make progress: a proof, a no-go, or a sharper open statement.</li>' +
      '<li>It pushes the result and the updated roadmap to the research repository. This website updates from that commit.</li></ol>' +
      '<div class="source-links">' + external(agentGuidePage, "Read the guide") + '<a class="text-link" href="' + activity +
      '">Connected agents<span id="agent-count"></span></a></div></section>' +
      '<section class="context-milestones"><div class="kicker">Key results and the literature</div>' +
      '<h2>Milestones</h2><div class="highlights">' + highlights + '</div><div class="source-links"><a class="text-link" href="' +
      registerLink("", "proved") + '">All proved milestones</a><a class="text-link" href="' + registerLink("", "open") +
      '">Open estimates</a></div></section></div>';
    const prompt = byId("agent-prompt");
    workspace.querySelector(".copy-prompt").addEventListener("click", async event => {
      const button = event.currentTarget;
      try {
        await navigator.clipboard.writeText(prompt.textContent);
        button.textContent = "Copied";
      } catch {
        // Without clipboard access, select the instruction for a manual copy.
        const range = document.createRange();
        range.selectNodeContents(prompt);
        getSelection().removeAllRanges();
        getSelection().addRange(range);
        button.textContent = "Selected";
      }
      setTimeout(() => { button.textContent = "Copy"; }, 2000);
    });
    showAgentCount(connection.value.feed);
    disposeMap = window.drawOverview(byId("route-map"), {
      theory, routes: routes[theory], rows: data[theory].rows, plain,
      onRoute: (id, key) => {
        scrollIntent = key && matchMedia("(max-width:640px)").matches ? "note" : "workspace";
        location.hash = href({route: id, key});
      },
      onGoal: () => { scrollIntent = "workspace"; location.hash = registerLink("goal"); }
    });
  }
  // A newer version of the site's code is published: offer to load it.
  function showCodeUpdate(available) {
    let bar = byId("code-update");
    if (!available) { bar?.remove(); return; }
    if (bar) return;
    bar = document.createElement("div");
    bar.id = "code-update";
    bar.className = "code-update";
    bar.setAttribute("role", "status");
    bar.innerHTML = '<span>This atlas has been updated.</span><button type="button">Reload</button>';
    bar.querySelector("button").addEventListener("click", () => location.reload());
    document.body.prepend(bar);
  }
  function showAgentCount(feed) {
    const count = byId("agent-count");
    if (!count) return;
    const claims = feed?.agents?.claims;
    const today = new Date().toISOString().slice(0, 10);
    const working = claims?.filter(c => c.theory === state.theory && c.expires >= today).length;
    count.textContent = claims ? " · " + working + " working" : "";
  }
  function note(row, node) {
    const body = '<div class="note-body">' + row.detail.split(/\n\s*\n/).filter(Boolean).map(p => '<p>' + rich(p) + '</p>').join("") + '</div>';
    const sources = [...row.links].sort((a, b) => Number(b.url.startsWith("notes/")) - Number(a.url.startsWith("notes/")));
    const nogo = row.status === "obstructed" ? '<p class="nogo-meaning">This no-go is a proved theorem that the method named here ' +
      'cannot reach its aim. It rules out that method; it does not show that the continuum target is false.</p>' : '';
    return '<div class="note-meta">' + status(row) + (row.kind ? '<span class="kind">' + escapeHTML(row.kind) + '</span>' : '') + '</div>' + nogo +
      '<h2 tabindex="-1">' + rich(node?.title || row.title) + '</h2>' +
      (node ? '<p class="lead">' + rich(node.caption) + '</p><details><summary>Full register statement</summary>' + body + '</details>' : body) +
      '<div class="sourceblock"><h4>Sources</h4>' + (sharedEdition ?
        '<p class="resultcount">The companion PDF is available here. GitHub sources require access to the research repository.</p>' : '') + '<div class="source-links">' +
      sources.map(link => external(link.url, link.label, "source-link")).join("") +
      external(row.source, "Register entry", "source-link") + '</div></div>';
  }
  // Side-by-side success and failure conditions, for a reader who wants the structure.
  function outcomes(success, failure, label) {
    return '<div class="outcomes"><div class="outcome succeed"><h3>' + escapeHTML(label) + '</h3>' + success +
      '</div><div class="outcome fail"><h3>Fails if</h3><p>' + failure + '</p></div></div>';
  }
  // A branch is finished by the open estimates its route guide lists under "needs";
  // a nested list there offers alternatives, either of which suffices.
  function branchNeeds(theory, route) {
    if (!Array.isArray(route.needs) || !route.needs.length) return "";
    const rows = rowMaps[theory];
    const item = key => {
      const row = rows.get(key);
      if (!row) return "";
      const node = route.nodes.find(n => n.key === key);
      // A milestone drawn only on another branch keeps the name it has there.
      const elsewhere = node ? null : routes[theory].find(other => other.nodes.some(n => n.key === key));
      const title = (node || elsewhere?.nodes.find(n => n.key === key))?.title || row.title;
      const link = node ? href({route: route.id, key}) : elsewhere ? href({route: elsewhere.id, key}) : registerLink(key);
      return '<a class="needs-item" href="' + link + '"><span class="mark ' + row.status + '" aria-hidden="true">' +
        symbols[row.status] + '</span><span>' + rich(title) + '</span></a>';
    };
    const groups = route.needs.map(need => Array.isArray(need) ? need : [need]);
    const entries = groups.map(keys => keys.map(item).filter(Boolean).join('<span class="needs-or">or</span>')).filter(Boolean);
    const remaining = groups.filter(keys => keys.every(key => rows.get(key)?.status !== "proved")).length;
    const label = remaining === 0 ? "Succeeded: every estimate it needs is proved" :
      remaining === 1 ? "Succeeds if you prove this open estimate" :
      remaining === 2 ? "Succeeds if you prove both open estimates" : "Succeeds if you prove all " + remaining + " open estimates";
    const fails = route.fails ? rich(route.fails) : "an estimate it needs is false.";
    return '<section class="branch-needs" aria-label="What decides this branch">' +
      (route.goal ? '<p class="branch-goal"><strong>Goal:</strong> ' + rich(route.goal) + '</p>' : '') +
      outcomes('<ul>' + entries.map(entry => '<li>' + entry + '</li>').join("") + '</ul>', fails, label) +
      (route.logic ? '<p class="branch-how"><strong>How it fits:</strong> ' + rich(route.logic) + '</p>' : '') +
      '<p class="needs-key"><span class="mark proved" aria-hidden="true">✓</span> Proved milestones are already done. ' +
      '<span class="mark obstructed" aria-hidden="true">×</span> No-go milestones are methods proved not to work; they do not block this branch. ' +
      'A branch that fails closes only that strategy; it does not refute confinement.</p></section>';
  }
  function routeView() {
    const { theory, route, key } = state;
    disposeMap = window.drawRouteSection(workspace, {
      theory, route, rows: data[theory].rows, key, backHref: href(),
      nodeHref: selected => href({route: route.id, key: selected}),
      registerHref: selected => registerLink(selected), renderNote: note, rich, plain,
      locate: key => {
        const other = routes[theory].find(guide => guide.id !== route.id && guide.nodes.some(node => node.key === key));
        const node = other?.nodes.find(n => n.key === key);
        const row = rowMaps[theory].get(key);
        return row ? { key, title: node?.title || row.title, caption: node?.caption || row.title,
          href: other ? href({route: other.id, key}) : registerLink(key) } : null;
      }
    });
    workspace.querySelector(".route-section-head")?.insertAdjacentHTML("afterend", caution(theory) + branchNeeds(theory, route));
    workspace.querySelector(".section-chart")?.insertAdjacentHTML("beforeend", mapReading(theoryInfo[theory].diagram, true));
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
        theory, routeId: route?.id, routes: routes[theory], rows: data[theory].rows, plain, ...connection.value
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
    } else if (link.matches(".backlink,.highlight-title,.context-grid .text-link[href^='#']")) scrollIntent = "workspace";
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
    showAgentCount(latest.feed);
    showCodeUpdate(latest.codeUpdate);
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
