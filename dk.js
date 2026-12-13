// diagram-kit (dk) v2, explain-visually skill. Spec in, Apple-grade SVG out.
// Layout: ELK layered (no hand coordinates). Text measured before layout.
// Colours come only from the host's theme variables, so light and dark both work.
// Usage: await DK.render(el, spec)  or  await DK.frames(el, spec, frames)
(function (g) {
  const CDN = g.DK_CDN || {
    elk: "https://cdn.jsdelivr.net/npm/elkjs@0.9.3/lib/elk.bundled.js",
    icon: (n) => `https://cdn.jsdelivr.net/npm/lucide-static@0.468.0/icons/${n}.svg`,
    font: "https://cdn.jsdelivr.net/npm/@fontsource-variable/inter@5.1.0/index.css",
  };
  const FONT = '"Inter Variable", Inter, -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", system-ui, sans-serif';
  const T = { title: 13, sub: 12, edge: 11, group: 11, lh: 17, subLh: 16 };
  const N = { padX: 16, padY: 12, chip: 28, chipGap: 10, minW: 128, maxText: 168, radius: 12 };
  const ACC = "var(--dk-accent, var(--text-accent, #0a84ff))";
  const WARN = "var(--dk-warn, var(--text-danger, #ff453a))";
  const INK = "var(--text-primary, #1d1d1f)";
  const INK2 = "var(--text-secondary, #6e6e73)";
  const INK3 = "var(--text-muted, #8e8e93)";
  const LINE = "var(--border, rgba(0,0,0,.09))";
  const EDGE_LINE = `color-mix(in oklch, var(--text-primary, #1d1d1f) 13%, transparent)`;
  const SURF = "var(--surface-1, #fff)";
  const mix = (c, p, base = "transparent") => `color-mix(in oklch, ${c} ${p}%, ${base})`;

  let elkP, fontP; const iconCache = {};
  function loadScript(src) { return new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  function elk() { return elkP ||= (g.ELK ? Promise.resolve() : loadScript(CDN.elk)).then(() => new g.ELK()); }
  function fonts() {
    return fontP ||= new Promise((ok) => {
      if (!CDN.font) return ok();
      const l = document.createElement("link"); l.rel = "stylesheet"; l.href = CDN.font;
      l.onload = () => Promise.all(["400", "500", "600"].map((w) => document.fonts.load(`${w} 13px "Inter Variable"`))).then(ok, ok);
      l.onerror = ok; document.head.appendChild(l); setTimeout(ok, 2500);
    });
  }
  async function icon(name) {
    if (!name) return null;
    if (!(name in iconCache)) iconCache[name] = fetch(CDN.icon(name)).then((r) => (r.ok ? r.text() : null)).catch(() => null)
      .then((t) => t && t.replace(/<svg[^>]*>/, "").replace("</svg>", "").replace(/<!--.*?-->/gs, ""));
    return iconCache[name];
  }
  const ctx = document.createElement("canvas").getContext("2d");
  function width(text, size, weight) { ctx.font = `${weight} ${size}px ${FONT}`; ctx.letterSpacing = size >= 13 ? "-0.08px" : "0px"; return ctx.measureText(text).width; }
  function wrap(text, size, weight, max) {
    const out = []; let line = "";
    for (const w of String(text).split(/\s+/)) {
      const t = line ? line + " " + w : w;
      if (width(t, size, weight) <= max || !line) line = t; else { out.push(line); line = w; }
    }
    if (line) out.push(line); return out;
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const snap = (v) => Math.ceil(v / 4) * 4;

  function measureNode(n) {
    const hasIcon = !!n.icon, textMax = N.maxText;
    const tl = wrap(n.title, T.title, 600, textMax), sl = n.sub ? wrap(n.sub, T.sub, 400, textMax) : [];
    const tw = Math.max(...tl.map((l) => width(l, T.title, 600)), ...sl.map((l) => width(l, T.sub, 400)), 0);
    const w = Math.max(N.minW, snap(N.padX * 2 + (hasIcon ? N.chip + N.chipGap : 0) + tw));
    const textH = tl.length * T.lh + sl.length * T.subLh + (sl.length ? 2 : 0);
    const h = snap(Math.max(N.padY * 2 + textH, N.padY * 2 + (hasIcon ? N.chip : 0), 48));
    return { w, h, tl, sl };
  }

  // back edges (the return of a loop): marked back:true, or found by DFS in spec order.
  // They are left out of the layout, so the forward row stays straight, and drawn as a U underneath.
  function backEdges(spec) {
    const out = new Set(), state = {}, adj = {};
    (spec.edges || []).forEach((e, i) => { if (e.back) out.add(i); else (adj[e.from] ||= []).push(i); });
    const dfs = (v) => { state[v] = 1; for (const i of adj[v] || []) { const w = spec.edges[i].to; if (state[w] === 1) out.add(i); else if (!state[w]) dfs(w); } state[v] = 2; };
    spec.nodes.forEach((n) => { if (!state[n.id]) dfs(n.id); });
    return out;
  }

  async function layout(spec, dir) {
    const m = {}; spec.nodes.forEach((n) => (m[n.id] = measureNode(n)));
    const back = backEdges(spec), inl = dir === "RIGHT", labelled = inl && (spec.edges || []).some((e, i) => e.label && !back.has(i));
    const opts = {
      "elk.algorithm": "layered", "elk.direction": dir, "elk.edgeRouting": "ORTHOGONAL",
      // inline labels already widen their layer gap, so the base gap shrinks when labels exist
      "elk.spacing.nodeNode": "32", "elk.layered.spacing.nodeNodeBetweenLayers": labelled ? "36" : inl ? "56" : "60",
      "elk.spacing.edgeNode": "24", "elk.layered.spacing.edgeNodeBetweenLayers": "24",
      "elk.spacing.edgeEdge": "14", "elk.layered.spacing.edgeEdgeBetweenLayers": "14",
      "elk.spacing.edgeLabel": "6", "elk.edgeLabels.inline": "true",
      "elk.layered.nodePlacement.strategy": "NETWORK_SIMPLEX", "elk.layered.nodePlacement.favorStraightEdges": "false", "elk.layered.mergeEdges": "true",
      "elk.layered.considerModelOrder.strategy": "NODES_AND_EDGES", "elk.layered.thoroughness": "30",
      "elk.hierarchyHandling": "INCLUDE_CHILDREN", "elk.padding": "[top=8,left=8,bottom=8,right=8]",
      "elk.json.edgeCoords": "ROOT",
    };
    // optional side hints: edge {toSide:"WEST"} enters its target from that side (keeps a side input off the main bus)
    const ins = {}; (spec.edges || []).forEach((e) => (ins[e.to] = (ins[e.to] || 0) + 1));
    const ports = {}; (spec.edges || []).forEach((e, i) => { if (back.has(i)) return;
      if (ins[e.to] < 2) e = { ...e, toSide: null };
      if (false && e.toSide) (ports[e.to] ||= []).push({ id: `p${i}t`, layoutOptions: { "elk.port.side": e.toSide } });
      if (false && e.fromSide) (ports[e.from] ||= []).push({ id: `p${i}f`, layoutOptions: { "elk.port.side": e.fromSide } }); });
    // a node with a side hint gets one shared in-port and one shared out-port for its other edges, so they still merge into one arrowhead
    const inSide = { RIGHT: "WEST", DOWN: "NORTH" }[dir], outSide = { RIGHT: "EAST", DOWN: "SOUTH" }[dir];
    Object.keys(ports).forEach((id) => ports[id].push({ id: `${id}~in`, layoutOptions: { "elk.port.side": inSide } }, { id: `${id}~out`, layoutOptions: { "elk.port.side": outSide } }));
    const node = (n) => ({ id: n.id, width: m[n.id].w, height: m[n.id].h, ...(ports[n.id] ? { ports: ports[n.id], layoutOptions: { "elk.portConstraints": "FIXED_SIDE" } } : {}) });
    const src = (e) => e.from, tgt = (e) => e.to; // side hints are drawn after layout (ELK ports reorder siblings)
    const tagBottom = (gr) => dir === "DOWN" && !(spec.edges || []).some((e) => (spec.nodes.find((n) => n.id === e.from) || {}).group === gr.id && (spec.nodes.find((n) => n.id === e.to) || {}).group !== gr.id);
    const groups = (spec.groups || []).map((gr) => ({ id: gr.id, layoutOptions: { "elk.direction": dir, "elk.spacing.edgeNode": "16", "elk.spacing.edgeLabel": "6", "elk.padding": tagBottom(gr) ? "[top=16,left=16,bottom=44,right=16]" : "[top=44,left=16,bottom=16,right=16]", "elk.spacing.nodeNode": "20", "elk.layered.spacing.nodeNodeBetweenLayers": "40" }, children: spec.nodes.filter((n) => n.group === gr.id).map(node) }));
    // satellites: a lone source whose only edge carries a side hint (e.g. "You" asking Claude).
    // Kept out of the layout and parked level with its target, so its edge is one short straight line.
    const E = spec.edges || [], sat = {};
    spec.nodes.forEach((n) => { const mine = E.filter((e) => e.from === n.id || e.to === n.id);
      if (!n.group && mine.length === 1 && mine[0].from === n.id && mine[0].toSide && ins[mine[0].to] > 1) sat[n.id] = mine[0]; });
    const graph = { id: "root", layoutOptions: opts,
      children: [...groups, ...spec.nodes.filter((n) => !n.group && !sat[n.id]).map(node)],
      edges: (spec.edges || []).map((e, i) => {
        if (back.has(i) || sat[e.from]) return null;
        const lab = e.label && inl ? [{ id: `l${i}`, text: e.label, width: snap(width(e.label, T.edge, 500) + 16), height: 20 }] : [];
        return { id: `e${i}`, sources: [src(e, i)], targets: [tgt(ins[e.to] < 2 ? { ...e, toSide: null } : e, i)], labels: lab };
      }).filter(Boolean) };
    const out = await (await elk()).layout(graph);
    for (const id in sat) {
      const e = sat[id], t = flat(out)[e.to], w = m[id].w, h = m[id].h;
      const gap = (e.label ? snap(width(e.label, T.edge, 500) + 16) : 0) + 56, left = e.toSide !== "EAST";
      const box = { id, width: w, height: h, x: left ? t.x - gap - w : t.x + t.width + gap, y: t.y + (t.height - h) / 2 };
      const others = Object.values(flat(out)).filter((b) => b.id !== e.to);
      const clash = (b) => others.some((o) => b.x < o.x + o.width + 16 && b.x + b.width + 16 > o.x && b.y < o.y + o.height + 16 && b.y + b.height + 16 > o.y);
      if (clash(box)) box.x = left ? t.x + t.width + gap : t.x - gap - w; // try the other side
      out.children.push(box);
    }
    // index ELK edges by spec position again (back edges were dropped)
    const byIdx = {}; (out.edges || []).forEach((e) => (byIdx[+e.id.slice(1)] = e));
    return { out, m, dir, back, byIdx, tagBottom: new Set((spec.groups || []).filter(tagBottom).map((gr) => gr.id)) };
  }

  function roundedPath(pts, r = 8, sharp = () => false) {
    let d = `M${pts[0].x},${pts[0].y}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const a = pts[i - 1], b = pts[i], c = pts[i + 1];
      const l1 = Math.hypot(b.x - a.x, b.y - a.y), l2 = Math.hypot(c.x - b.x, c.y - b.y);
      const rr = sharp(b) ? 0 : Math.min(r, l1 / 2, l2 / 2);
      if (!rr) { d += ` L${b.x},${b.y}`; continue; }
      const p1 = { x: b.x - ((b.x - a.x) / l1) * rr, y: b.y - ((b.y - a.y) / l1) * rr };
      const p2 = { x: b.x + ((c.x - b.x) / l2) * rr, y: b.y + ((c.y - b.y) / l2) * rr };
      d += ` L${p1.x},${p1.y} Q${b.x},${b.y} ${p2.x},${p2.y}`;
    }
    const z = pts[pts.length - 1]; return d + ` L${z.x},${z.y}`;
  }

  function flat(out) { // absolute boxes (ELK gives children relative to their parent)
    const all = {}; (function walk(n, ox, oy) { (n.children || []).forEach((c) => { const b = { ...c, x: c.x + ox, y: c.y + oy }; all[c.id] = b; walk(c, b.x, b.y); }); })(out, 0, 0); return all; }

  async function draw(spec, L, view) {
    // view: {show:Set|null, focus:Set, dim:Set, final:bool} for frames; null = show all
    const { m, back, byIdx } = L, all = flat(L.out), uid = "dk" + Math.random().toString(36).slice(2, 7);
    const shown = (id) => !view || !view.show || view.show.has(id);
    const focus = (n) => (view ? !view.final && view.focus.has(n.id) : !!n.focus);
    const dim = (id) => view && view.dim && view.dim.has(id);
    const horiz = L.dir === "RIGHT";
    const shownNodes = spec.nodes.filter((n) => shown(n.id));
    const gRects = (spec.groups || []).filter((gr) => all[gr.id] && spec.nodes.some((n) => n.group === gr.id && shown(n.id))).map((gr) => all[gr.id]);

    // 1. routes: forward edges from ELK, back edges as a U under the row (or right of the column)
    const routes = []; let uCount = 0;
    const maxBottom = Math.max(...shownNodes.map((n) => all[n.id].y + all[n.id].height), ...gRects.map((b) => b.y + b.height));
    const maxRight = Math.max(...shownNodes.map((n) => all[n.id].x + all[n.id].width), ...gRects.map((b) => b.x + b.width));
    (spec.edges || []).forEach((se, i) => {
      if (!shown(se.from) || !shown(se.to)) return;
      if (back.has(i)) {
        const a = all[se.from], b = all[se.to], off = 30 + 16 * uCount++;
        const pts = horiz
          ? [{ x: a.x + a.width / 2, y: a.y + a.height }, { x: a.x + a.width / 2, y: maxBottom + off }, { x: b.x + b.width / 2, y: maxBottom + off }, { x: b.x + b.width / 2, y: b.y + b.height }]
          : [{ x: a.x + a.width, y: a.y + a.height / 2 }, { x: maxRight + off, y: a.y + a.height / 2 }, { x: maxRight + off, y: b.y + b.height / 2 }, { x: b.x + b.width, y: b.y + b.height / 2 }];
        routes.push({ i, se, pts, back: true, labels: se.label ? [{ text: se.label, width: snap(width(se.label, T.edge, 500) + 16), height: 20 }] : [] });
        return;
      }
      const e = byIdx[i]; if (!e && !se.toSide) return;
      const nIn = (spec.edges || []).filter((x) => x.to === se.to && shown(x.from)).length;
      if (se.toSide && nIn > 1 && Math.abs(all[se.from].y + all[se.from].height / 2 - all[se.to].y - all[se.to].height / 2) < 1) {
        const a = all[se.from], b = all[se.to], cy = b.y + b.height / 2, lft = a.x < b.x;
        routes.push({ i, se, pts: [{ x: lft ? a.x + a.width : a.x, y: cy }, { x: lft ? b.x : b.x + b.width, y: cy }], labels: se.label ? [{ text: se.label, width: snap(width(se.label, T.edge, 500) + 16), height: 20 }] : [] });
        return;
      }
      if (se.toSide && nIn > 1) { // side input: straight run out of the source, one turn, into the target's near side
        const a = all[se.from], b = all[se.to], ty = b.y + b.height / 2, fromLeft = a.x + a.width / 2 < b.x + b.width / 2, sx = a.x + a.width / 2;
        const pts = horiz ? [{ x: a.x + a.width, y: a.y + a.height / 2 }, { x: b.x + b.width / 2, y: a.y + a.height / 2 }, { x: b.x + b.width / 2, y: a.y < b.y ? b.y : b.y + b.height }]
          : [{ x: sx, y: a.y + a.height }, { x: sx, y: ty }, { x: fromLeft ? b.x : b.x + b.width, y: ty }];
        routes.push({ i, se, pts, labels: se.label ? [{ text: se.label, width: snap(width(se.label, T.edge, 500) + 16), height: 20 }] : [] });
        return;
      }
      const c = e.container && all[e.container] ? all[e.container] : { x: 0, y: 0 }, sec = e.sections[0];
      const pts = [sec.startPoint, ...(sec.bendPoints || []), sec.endPoint].map((p) => ({ x: p.x + c.x, y: p.y + c.y }));
      const labs = (e.labels || []).length ? e.labels : se.label ? [{ text: se.label, width: snap(width(se.label, T.edge, 500) + 16), height: 20 }] : [];
      routes.push({ i, se, pts: clean(pts), labels: labs });
    });

    // 2. crop to what this view shows, at 1:1 scale; room for shadows (dy 4, blur 6) below
    let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;
    const grow = (x, y, w = 0, h = 0) => { bx0 = Math.min(bx0, x); by0 = Math.min(by0, y); bx1 = Math.max(bx1, x + w); by1 = Math.max(by1, y + h); };
    shownNodes.forEach((n) => { const b = all[n.id]; grow(b.x, b.y, b.width, b.height); });
    gRects.forEach((b) => grow(b.x, b.y, b.width, b.height));
    routes.forEach((r) => r.pts.forEach((p) => grow(p.x - 12, p.y - 12, 24, 24)));
    bx0 -= 14; by0 -= 14; bx1 += 14; by1 += 18;
    const W = Math.ceil(bx1 - bx0), H = Math.ceil(by1 - by0);
    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${bx0} ${by0} ${W} ${H}" width="100%" style="max-width:${W}px;display:block;overflow:visible;font-family:${esc(FONT)};font-feature-settings:normal" role="img"><title>${esc(spec.title || "Diagram")}</title>`;
    s += `<defs><marker id="${uid}a" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto"><path d="M1,1.2 L8.6,5 L1,8.8 Q2.6,5 1,1.2 Z" fill="context-stroke"/></marker><filter id="${uid}s" x="-15%" y="-25%" width="130%" height="180%"><feDropShadow dx="0" dy="1" stdDeviation="1" flood-opacity=".05"/><feDropShadow dx="0" dy="4" stdDeviation="6" flood-opacity=".05"/></filter></defs>`;

    const segs = []; routes.forEach((r) => { for (let k = 1; k < r.pts.length; k++) segs.push([r.pts[k - 1], r.pts[k]]); });
    const hits = ([a, b2], x, y, w, h) => { const minx = Math.min(a.x, b2.x), maxx = Math.max(a.x, b2.x), miny = Math.min(a.y, b2.y), maxy = Math.max(a.y, b2.y); return maxx >= x && minx <= x + w && maxy >= y && miny <= y + h; };
    const overlap = (p, q) => p.x < q.x + q.width && p.x + p.width > q.x && p.y < q.y + q.height && p.y + p.height > q.y;
    const inside = (p, q) => p.x >= q.x && p.y >= q.y && p.x + p.width <= q.x + q.width && p.y + p.height <= q.y + q.height;
    const grow8 = (p, k = 8) => ({ x: p.x - k, y: p.y - k, width: p.width + 2 * k, height: p.height + 2 * k });

    // 3. groups (tags drawn last so a crossing edge passes behind)
    const tags = [];
    for (const gr of spec.groups || []) {
      const b = all[gr.id]; if (!b || !gRects.includes(b)) continue;
      s += `<rect x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" rx="14" fill="${mix(INK, 4)}" stroke="${mix(INK, 6)}"/>`;
      const txt = String(gr.label).toUpperCase(), tw = width(txt, T.group, 600) + txt.length * 0.66;
      // pinned to a corner in the band ELK left free for it; the other left corner if an edge runs through
      const top = [b.x + 12, b.y + 12], bot = [b.x + 12, b.y + b.height - 32], first = L.tagBottom && L.tagBottom.has(gr.id) ? [bot, top] : [top, bot];
      const pick = first.find((sp) => !segs.some((q) => hits(q, sp[0] - 8, sp[1] - 4, tw + 32, 28))) || first[0];
      tags.push(`<rect x="${pick[0]}" y="${pick[1]}" width="${tw + 16}" height="20" rx="10" fill="${SURF}" stroke="${LINE}"/><text x="${pick[0] + 8}" y="${pick[1] + 14}" font-size="${T.group}" font-weight="600" letter-spacing="0.66" fill="${INK2}">${esc(txt)}</text>`);
    }

    // 4. edges
    const pills = [];
    const isHot = (se) => (view ? (view.final ? true : view.focus.has(se.to) || view.focus.has(se.from)) : se.focus || !!(spec.nodes.find((n) => n.id === se.to) || {}).focus);
    routes.sort((a, b) => isHot(a.se) - isHot(b.se));
    const kc = {}; routes.forEach((r) => r.pts.slice(1, -1).forEach((p) => { const k = Math.round(p.x) + "," + Math.round(p.y); kc[k] = (kc[k] || 0) + 1; }));
    // a bend that is shared, or that sits on another edge's line, is a T-join: draw it square, not rounded
    const onSeg = (p, [a, b]) => (Math.abs(a.y - b.y) < 0.5 && Math.abs(p.y - a.y) < 0.5 && p.x > Math.min(a.x, b.x) - 0.5 && p.x < Math.max(a.x, b.x) + 0.5) || (Math.abs(a.x - b.x) < 0.5 && Math.abs(p.x - a.x) < 0.5 && p.y > Math.min(a.y, b.y) - 0.5 && p.y < Math.max(a.y, b.y) + 0.5);
    const junction = (p, me) => kc[Math.round(p.x) + "," + Math.round(p.y)] > 1 || routes.some((r) => r !== me && r.pts.some((q, k) => k && onSeg(p, [r.pts[k - 1], q])));
    for (const r of routes) {
      const se = r.se, pts = r.pts.slice();
      const z = pts[pts.length - 1], y = pts[pts.length - 2], len = Math.hypot(z.x - y.x, z.y - y.y) || 1;
      pts[pts.length - 1] = { x: z.x - ((z.x - y.x) / len) * 2, y: z.y - ((z.y - y.y) / len) * 2 };
      const toWarn = (spec.nodes.find((n) => n.id === se.to) || {}).tone === "warn";
      const hot = view ? (view.final ? true : view.focus.has(se.to) || view.focus.has(se.from)) : se.focus || !!(spec.nodes.find((n) => n.id === se.to) || {}).focus;
      const col = se.warn || (toWarn && hot) ? WARN : hot ? ACC : INK3, o = !hot && (dim(se.from) || dim(se.to)) ? 0.5 : 1;
      s += `<path d="${roundedPath(pts, r.back ? 12 : 8, (p) => junction(p, r))}" fill="none" stroke="${col}" stroke-width="${hot ? 2 : 1.5}" stroke-linecap="round" stroke-linejoin="round"${se.dashed ? ' stroke-dasharray="4 4"' : ""} marker-end="url(#${uid}a)" opacity="${o}"/>`;
      // label pill on the longest straight run, slid along it until clear of group borders and boxes
      let best = 0, A = pts[0], B = pts[1];
      for (let k = 1; k < pts.length; k++) { const L2 = Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y); if (L2 > best) { best = L2; A = pts[k - 1]; B = pts[k]; } }
      for (const l0 of r.labels) {
        let lb = null;
        for (const t of [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82]) {
          const cx = A.x + (B.x - A.x) * t, cy = A.y + (B.y - A.y) * t, c = { x: cx - l0.width / 2, y: cy - l0.height / 2, width: l0.width, height: l0.height };
          const g8 = grow8(c), bad = gRects.some((gb) => overlap(g8, gb) && !inside(g8, gb)) || shownNodes.some((n) => overlap(grow8(c, 4), all[n.id]));
          if (!bad) { lb = c; break; } if (!lb && t === 0.5) lb = c;
        }
        pills.push(`<rect x="${lb.x}" y="${lb.y}" width="${lb.width}" height="${lb.height}" rx="10" fill="${SURF}" stroke="${LINE}"/><text x="${lb.x + lb.width / 2}" y="${lb.y + 14}" text-anchor="middle" font-size="${T.edge}" font-weight="500" style="font-variant-numeric:tabular-nums" fill="${hot ? mix(ACC, 72, INK) : INK2}">${esc(l0.text)}</text>`);
      }
    }
    s += pills.join("");

    // 5. nodes. Dimmed = context: no shadow, quiet border, secondary ink at full opacity (keeps 4.5:1)
    for (const n of shownNodes) {
      const b = all[n.id], mm = m[n.id], f = focus(n), warn = n.tone === "warn", tone = warn ? WARN : ACC, dm = dim(n.id);
      const fill = f ? mix(tone, 9, SURF) : SURF, stroke = f ? mix(tone, 70) : dm ? LINE : EDGE_LINE;
      s += `<g><rect x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" rx="${N.radius}" fill="${fill}" stroke="${stroke}" stroke-width="${f ? 1.5 : 1}"${dm ? "" : ` filter="url(#${uid}s)"`}/>`;
      let tx = b.x + N.padX;
      if (n.icon) {
        const cy = b.y + b.height / 2 - N.chip / 2, ic = await icon(n.icon);
        s += `<rect x="${tx}" y="${cy}" width="${N.chip}" height="${N.chip}" rx="8" fill="${f ? mix(tone, 16) : mix(INK, dm ? 4 : 6)}"/>`;
        if (ic) s += `<svg x="${tx + 6}" y="${cy + 6}" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="${f || warn ? tone : INK2}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ic}</svg>`;
        tx += N.chip + N.chipGap;
      }
      const textH = mm.tl.length * T.lh + mm.sl.length * T.subLh + (mm.sl.length ? 2 : 0);
      let ty = b.y + (b.height - textH) / 2 + 13;
      for (const l of mm.tl) { s += `<text x="${tx}" y="${ty}" font-size="${T.title}" font-weight="600" letter-spacing="-0.08" fill="${dm ? mix(INK, 55, INK2) : INK}">${esc(l)}</text>`; ty += T.lh; }
      ty += mm.sl.length ? 2 : 0;
      for (const l of mm.sl) { s += `<text x="${tx}" y="${ty - 1}" font-size="${T.sub}" font-weight="400" fill="${f ? mix(INK2, 80, INK) : INK2}">${esc(l)}</text>`; ty += T.subLh; }
      s += `</g>`;
    }
    return s + tags.join("") + `</svg>`;
  }

  // remove ELK's tiny jogs (a few px sideways step where a branch leaves a trunk)
  function clean(p) {
    p = p.map((q) => ({ ...q }));
    for (let k = 1; k < p.length - 2; k++) {
      const a = p[k], b = p[k + 1];
      if (Math.abs(a.y - b.y) < 0.5 && Math.abs(a.x - b.x) < 10) { // short horizontal jog between verticals
        const x = k === 1 ? a.x : b.x; a.x = x; b.x = x; if (k === 1) p[0].x = x; else p[k - 1].x = x;
      } else if (Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 10) {
        const y = k === 1 ? a.y : b.y; a.y = y; b.y = y; if (k === 1) p[0].y = y; else p[k - 1].y = y;
      }
    }
    return p.filter((q, k) => k === 0 || Math.hypot(q.x - p[k - 1].x, q.y - p[k - 1].y) > 0.5)
      .filter((q, k, arr) => k === 0 || k === arr.length - 1 || !((Math.abs(arr[k - 1].x - q.x) < 0.5 && Math.abs(arr[k + 1].x - q.x) < 0.5) || (Math.abs(arr[k - 1].y - q.y) < 0.5 && Math.abs(arr[k + 1].y - q.y) < 0.5)));
  }

  async function prepare(el, spec) {
    await fonts();
    const avail = (el.clientWidth || 680) - 2;
    let L = await layout(spec, spec.direction || "RIGHT");
    if (!spec.direction && L.out.width > avail / 0.85) L = await layout(spec, "DOWN");
    return L;
  }
  async function render(el, spec) { const L = await prepare(el, spec); el.innerHTML = await draw(spec, L, null); return L; }
  // frames: [{title, text, show:[ids] (cumulative if omitted add), focus:[ids]}]; same layout every frame, earlier parts dimmed
  async function frames(el, spec, fr) {
    const L = await prepare(el, spec); let seen = new Set(), html = "";
    for (let i = 0; i < fr.length; i++) {
      const f = fr[i], add = new Set(f.add || []), now = new Set([...seen, ...add, ...(f.show || [])]);
      const focus = new Set(f.focus || [...add]);
      // a step shows what's new plus its direct neighbours as dimmed context; the final frame shows everything
      const view = new Set(focus);
      (spec.edges || []).forEach((e) => { if (focus.has(e.from) && now.has(e.to)) view.add(e.to); if (focus.has(e.to) && now.has(e.from)) view.add(e.from); });
      (f.show || []).forEach((id) => view.add(id));
      const showSet = f.final ? new Set(spec.nodes.map((n) => n.id)) : view; // final = the whole thing, even if earlier frames skipped parts
      const dimSet = f.final ? new Set() : new Set([...showSet].filter((id) => !focus.has(id)));
      const sub = { ...spec, nodes: spec.nodes.filter((n) => showSet.has(n.id)), edges: (spec.edges || []).filter((e) => showSet.has(e.from) && showSet.has(e.to)) };
      sub.groups = (spec.groups || []).filter((gr) => sub.nodes.some((n) => n.group === gr.id));
      const Lf = f.final ? L : await layout(sub, L.dir);
      const svg = await draw(f.final ? spec : sub, Lf, { show: showSet, focus, dim: dimSet, final: !!f.final });
      html += `<section style="padding:22px 0 26px;border-top:${i ? "1px solid var(--border)" : "none"};font-family:${esc(FONT)}">`
        + `<div style="font-size:11px;font-weight:600;letter-spacing:.66px;color:${INK2};margin-bottom:4px">STEP ${i + 1} OF ${fr.length}</div>`
        + `<div style="font-size:17px;font-weight:600;letter-spacing:-0.43px;color:${INK};margin-bottom:6px">${esc(f.title)}</div>`
        + `<div style="font-size:14px;line-height:1.55;color:${INK2};max-width:620px;margin-bottom:16px">${f.text}</div>`
        + `<div style="display:flex;justify-content:center">${svg}</div></section>`;
      seen = now;
    }
    el.innerHTML = html; return L;
  }
  g.DK = { render, frames, measureNode, version: 2 };
})(window);
