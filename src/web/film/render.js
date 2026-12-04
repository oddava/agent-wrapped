// Retained SVG stage. A frame is a list of keyed items { k, svg, tf, op }.
// Each key owns one persistent <g>; its markup is replaced only when the string changes
// (character poses change at 12 fps, numerals only when a digit changes), while per-frame
// motion is carried by the transform/opacity attributes. Order = z-order.
const NS = 'http://www.w3.org/2000/svg';

export function createStage(root) {
  const nodes = new Map();
  let stats = { html: 0, attr: 0 };
  return {
    stats: () => stats,
    commit(items) {
      stats = { html: 0, attr: 0 };
      let prev = null;
      const seen = new Set();
      for (const it of items) {
        let n = nodes.get(it.k);
        if (!n) { n = { el: document.createElementNS(NS, 'g'), svg: null, tf: null, op: null }; nodes.set(it.k, n); }
        if (n.svg !== it.svg) { n.el.innerHTML = it.svg; n.svg = it.svg; stats.html++; }
        const tf = it.tf || '';
        if (n.tf !== tf) { if (tf) n.el.setAttribute('transform', tf); else n.el.removeAttribute('transform'); n.tf = tf; stats.attr++; }
        const op = it.op ?? 1;
        if (n.op !== op) { if (op < 1) n.el.setAttribute('opacity', op.toFixed(3)); else n.el.removeAttribute('opacity'); n.op = op; stats.attr++; }
        const want = prev ? prev.nextSibling : root.firstChild;
        if (n.el !== want) root.insertBefore(n.el, want);
        prev = n.el;
        seen.add(it.k);
      }
      for (const [k, n] of nodes) if (!seen.has(k)) { n.el.remove(); nodes.delete(k); }
    },
  };
}
