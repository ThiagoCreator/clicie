/* Página Sobre: o girassol grande acompanha o Sol (mesma posição usada no ícone do topo). */
(() => {
  const fl = document.getElementById("sb-flower"), cap = document.getElementById("sb-cap-t"), btn = document.getElementById("sb-loc");
  if (!fl) return;
  const dir = az => ["norte", "nordeste", "leste", "sudeste", "sul", "sudoeste", "oeste", "noroeste"][Math.round(az / 45) % 8];
  const dur = m => m == null ? "" : (m >= 60 ? Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0") + " min" : m + " min");
  function paint(s){
    if (!s) return;
    const {p, day, n, tilt, loc} = s;
    fl.style.transform = `rotate(${tilt.toFixed(1)}deg)`;
    fl.style.opacity = day ? 1 : 0.6;
    fl.style.filter = day ? "" : "grayscale(.4) brightness(.8)";
    cap.textContent = day
      ? `Sol agora em ${loc.name}: ${Math.round(p.alt)}° de altura, rumo ${dir(p.az)}.` + (n.set != null ? ` Põe em ${dur(n.set)}.` : "")
      : `É noite em ${loc.name}.` + (n.rise != null ? ` O Sol nasce em ${dur(n.rise)}.` : "");
  }
  if (btn) btn.addEventListener("click", e => { e.stopPropagation(); const f = document.querySelector(".brand .flower"); if (f) f.click(); });
  window.addEventListener("clicie:sol", e => paint(e.detail));
  if (window.__sol) paint(window.__sol);
})();
