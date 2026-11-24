/* Clície · script da página base.html (separado do HTML para a política de segurança não precisar de unsafe-inline) */
(function(){
"use strict";
const root = d3.hierarchy(TREE, d => d.c);
let leaves = 0; root.each(d => { d.id = Math.random().toString(36).slice(2); if (!d.children) leaves++; });
document.querySelector(".lede").insertAdjacentText("beforeend", ` ${leaves} fontes em ${root.children.length} áreas.`);
root.each(d => { if (d.depth >= 1 && d.children){ d._children = d.children; d.children = null; } });

const box = document.getElementById("box");
const svg = d3.select(box).append("svg").attr("class","tree");
const g = svg.append("g");
const gl = g.append("g"), gn = g.append("g");
const dx = 24, dy = 250;
const layout = d3.tree().nodeSize([dx, dy]);
const tip = document.getElementById("tip");
let hits = new Set();

function update(src){
  layout(root);
  let x0 = Infinity, x1 = -Infinity, y1 = 0;
  root.each(d => { x0 = Math.min(x0, d.x); x1 = Math.max(x1, d.x); y1 = Math.max(y1, d.y); });
  const W = y1 + 380, H = x1 - x0 + 60;
  svg.attr("width", Math.max(W, box.clientWidth)).attr("height", Math.max(H, box.clientHeight - 4));
  g.attr("transform", `translate(30,${-x0 + 30 + Math.max(0,(box.clientHeight - 4 - H)/2)})`);
  const t = svg.transition().duration(matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 280);

  const nodes = root.descendants();
  const node = gn.selectAll("g.node").data(nodes, d => d.id);
  const ne = node.enter().append("g")
    .attr("transform", `translate(${src.y0 ?? 0},${src.x0 ?? 0})`)
    .attr("tabindex", 0).attr("role","button")
    .on("click", (e, d) => act(d))
    .on("keydown", (e, d) => { if (e.key === "Enter" || e.key === " "){ e.preventDefault(); act(d); } })
    .on("mousemove", (e, d) => { if (!d.data.d) return; tip.hidden = false; tip.textContent = d.data.d; tip.style.left = (e.clientX + 14) + "px"; tip.style.top = (e.clientY + 12) + "px"; })
    .on("mouseleave", () => tip.hidden = true);
  ne.append("circle").attr("r", 5);
  ne.append("text").attr("dy", "0.32em");
  const nm = ne.merge(node);
  nm.attr("class", d => "node " + (d.depth === 0 ? "root" : (d.children || d._children) ? "cat" : d.data.l ? "leaf internal" : "leaf") + (hits.has(d) ? " hit" : ""))
    .attr("aria-label", d => d.data.n);
  nm.select("circle").attr("fill", d => d._children ? "var(--accent)" : "var(--panel)");
  nm.select("text")
    .attr("x", d => (d.children ? -10 : 10)).attr("text-anchor", d => d.children && d.depth ? "end" : "start")
    .text(d => d.data.n + (d.data.r ? "  (R)" : "") + (d._children ? `  ${d._children.length}` : ""));
  nm.transition(t).attr("transform", d => `translate(${d.y},${d.x})`);
  node.exit().transition(t).remove().attr("transform", `translate(${src.y},${src.x})`).style("opacity", 0);

  const links = root.links();
  const link = gl.selectAll("path.link").data(links, d => d.target.id);
  const diag = d3.linkHorizontal().x(d => d.y).y(d => d.x);
  const le = link.enter().append("path").attr("class","link").attr("d", () => { const o = {x: src.x0 ?? 0, y: src.y0 ?? 0}; return diag({source:o, target:o}); });
  link.merge(le).transition(t).attr("d", diag);
  link.exit().transition(t).remove().attr("d", () => { const o = {x: src.x, y: src.y}; return diag({source:o, target:o}); });
  root.each(d => { d.x0 = d.x; d.y0 = d.y; });
}
function act(d){
  if (d.children){ d._children = d.children; d.children = null; update(d); }
  else if (d._children){ d.children = d._children; d._children = null; update(d); }
  else if (d.data.l){ location.href = d.data.l; }
  else if (d.data.u){ window.open(d.data.u, "_blank", "noopener"); }
}
function walk(n, fn){ fn(n); (n.children || n._children || []).forEach(c => walk(c, fn)); }
function setAll(open){
  walk(root, d => { if (d.depth === 0) return; const kids = d.children || d._children; if (!kids) return;
    if (open){ d.children = kids; d._children = null; } else { d._children = kids; d.children = null; } });
  update(root);
}
document.getElementById("expand").onclick = () => setAll(true);
document.getElementById("collapse").onclick = () => { hits.clear(); document.getElementById("q").value = ""; document.getElementById("hits").textContent = ""; setAll(false); };
document.getElementById("q").addEventListener("input", e => {
  const q = e.target.value.trim().toLowerCase();
  hits.clear();
  walk(root, d => { const kids = d.children || d._children; if (kids && d.depth){ d._children = kids; d.children = null; } });
  if (q.length >= 2){
    walk(root, d => { if ((d.data.n + " " + (d.data.d||"")).toLowerCase().includes(q) && d.depth) hits.add(d); });
    hits.forEach(d => { let p = d.parent; while (p){ if (p._children){ p.children = p._children; p._children = null; } p = p.parent; } });
    document.getElementById("hits").textContent = hits.size ? `${hits.size} resultado${hits.size>1?"s":""}` : "nada encontrado";
  } else document.getElementById("hits").textContent = "";
  update(root);
});
root.x0 = 0; root.y0 = 0;
update(root);
addEventListener("resize", () => update(root));
})();
