/* Follow one verified atlas revision across views, from the local service or Pages. */
window.createAtlasConnection = function createAtlasConnection(edition, onSnapshot, onChange) {
  const pollMs = 15000;
  const published = edition === "public";
  const initialFeed = window.ROADMAP_ACTIVITY;
  const offline = edition === "snapshot" || location.protocol === "file:";
  let current = { feed: initialFeed, checkedAt: null, state: offline ? "snapshot" : "checking", message: "" };
  let running = false;
  let hasEndpoint = !offline;
  let timer = 0;
  let appliedHead = "";
  function update(patch) {
    current = { ...current, ...patch };
    onChange(current);
  }
  function schedule() {
    clearTimeout(timer);
    if (hasEndpoint && !document.hidden) timer = window.setTimeout(refresh, pollMs);
  }
  function snapshotIsUsable(value) {
    if (!/^[0-9a-f]{40,64}$/.test(value?.head) || !Array.isArray(value.events)) return false;
    return ["su2", "planar"].every(theory => {
      const group = value.data?.[theory];
      return Array.isArray(group?.rows) && group.rows.length && group.rows.some(r => r.key === "goal") &&
        group.rows.every(row => typeof row.key === "string" && typeof row.title === "string" &&
          ["proved", "open", "obstructed"].includes(row.status) && Array.isArray(row.links));
    });
  }
  async function publishedJSON(url, signal) {
    const response = await fetch(url, {cache: "no-store", credentials: "omit", signal});
    if (!response.ok) throw Error("Published revision unavailable");
    return response.json();
  }
  async function readPublished(signal) {
    // A new time window avoids a stale Pages/CDN head or a cached missing file
    // during a release. Unchanged tabs fetch only the small head document.
    const check = "?check=" + Math.floor(Date.now() / pollMs);
    const manifest = await publishedJSON("./feed/head.json" + check, signal);
    const sha = manifest?.head;
    const expected = "feed/" + sha + ".json";
    if (!/^[0-9a-f]{40}$/.test(sha) || manifest.snapshot !== expected) throw Error("Invalid published head");
    const running = document.documentElement.dataset.atlasCode;
    const codeUpdate = Boolean(running && typeof manifest.code === "string" && manifest.code !== running);
    let payload = {head: sha, unchanged: true};
    if (appliedHead !== sha) {
      payload = await publishedJSON("./" + expected + check, signal);
      if (payload?.head !== sha || !snapshotIsUsable(payload) ||
          !["su2", "planar"].every(t => Array.isArray(payload.routes?.[t]) &&
            payload.routes[t].every(route => typeof route.id === "string" && typeof route.title === "string" &&
              Array.isArray(route.nodes) && route.nodes.every(n => typeof n.key === "string" && typeof n.title === "string" && typeof n.caption === "string")) &&
            payload.data[t].rows.every(row => typeof row.detail === "string" && typeof row.source === "string" &&
              row.links.every(l => typeof l.url === "string" && typeof l.label === "string")))) {
        throw Error("Published snapshot does not match its revision");
      }
    }
    return {...payload, codeUpdate, connection: {state: "live", lastSuccessAt: new Date().toISOString()}};
  }
  async function readLocal(signal) {
    const endpoint = appliedHead ? "./api/live?since=" + appliedHead : "./api/live";
    const response = await fetch(endpoint, {cache: "no-store", credentials: "same-origin", signal});
    if (response.status === 404 || (response.ok && !response.headers.get("Content-Type")?.includes("application/json"))) {
      hasEndpoint = false;
      update({state: "snapshot", message: "This copy contains a saved activity history."});
      return null;
    }
    if (!response.ok && response.status !== 503) throw Error("Connection unavailable");
    return response.json();
  }
  async function refresh() {
    if (running || offline) return;
    running = true;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    try {
      const payload = published ? await readPublished(controller.signal) : await readLocal(controller.signal);
      if (!payload) return;
      const connection = payload.connection || {};
      const previous = appliedHead && payload.unchanged === true && appliedHead === payload.head;
      if (!previous && !snapshotIsUsable(payload)) {
        update({ state: connection.state === "connecting" ? "checking" : (current.checkedAt ? "stale" : "offline"),
          message: connection.state === "connecting" ? "Loading the repository for the first time." : "Waiting for a verified repository snapshot." });
        return;
      }
      if (payload.head !== appliedHead) {
        onSnapshot(payload.data, payload.routes, payload.head);
        appliedHead = payload.head;
      }
      const feed = previous || (current.feed?.head === payload.head && current.feed !== initialFeed) ? current.feed :
        { head: payload.head, events: payload.events, history: payload.history, committedAt: payload.committedAt,
          agents: payload.agents };
      hasEndpoint = true;
      update({ feed, working: payload.working || null, codeUpdate: Boolean(payload.codeUpdate),
        checkedAt: connection.lastSuccessAt || current.checkedAt,
        state: connection.state === "live" ? "current" : "stale",
        message: connection.state === "live" ? "" : "Showing the last verified revision while GitHub reconnects." });
    } catch {
      update({ state: current.checkedAt ? "stale" : "offline",
        message: published ? "The published update could not be verified. Showing the last available research record."
          : "The live service is unreachable. The last available research record is still shown." });
    } finally {
      clearTimeout(timeout);
      running = false;
      schedule();
    }
  }
  function restart() {
    clearTimeout(timer);
    if (!document.hidden && hasEndpoint) refresh();
  }
  return {
    get value() { return current; },
    refresh,
    start() {
      if (offline) return;
      document.addEventListener("visibilitychange", restart);
      window.addEventListener("online", restart);
      window.addEventListener("pageshow", restart);
      refresh();
    }
  };
};
