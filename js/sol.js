/* Girassol que acompanha o Sol: usa a posição real do Sol (azimute e altura)
   no lugar escolhido (GPS, cidade ou Goiânia). Tudo calculado no navegador. */
(() => {
  const flower = document.querySelector(".brand .flower");
  if (!flower) return;
  const R = Math.PI / 180, DAY = 864e5, E = R * 23.4397;
  const days = t => t / DAY - 0.5 + 2440588 - 2451545;
  function pos(t, lat, lon){
    const d = days(t), M = R * (357.5291 + 0.98560028 * d);
    const L = M + R * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) + R * 102.9372 + Math.PI;
    const dec = Math.asin(Math.sin(L) * Math.sin(E)), ra = Math.atan2(Math.sin(L) * Math.cos(E), Math.cos(L));
    const H = R * (280.16 + 360.9856235 * d) - R * -lon - ra, phi = R * lat;
    const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi)) + Math.PI;
    const alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
    return {az: (az / R + 360) % 360, alt: alt / R};
  }
  /* próximo nascer/pôr do Sol (altura de -0,83°), varrendo de 2 em 2 minutos */
  function next(t, lat, lon){
    let up = pos(t, lat, lon).alt > -0.833, ev = {};
    for (let m = 2; m <= 36 * 60; m += 2){
      const u = pos(t + m * 6e4, lat, lon).alt > -0.833;
      if (u !== up){ ev[u ? "rise" : "set"] ??= m; up = u; if (ev.rise && ev.set) break; }
    }
    return ev;
  }
  const dur = m => m == null ? "sem nascer/pôr hoje" : (m >= 60 ? Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0") + " min" : m + " min");
  const dir = az => ["norte","nordeste","leste","sudeste","sul","sudoeste","oeste","noroeste"][Math.round(az / 45) % 8];

  let loc = M.store.get("solLoc", null) || {lat:-16.6869, lon:-49.2648, name:"Goiânia", src:"padrão"};
  let cur = null;

  function paint(){
    const p = pos(Date.now(), loc.lat, loc.lon), day = p.alt > -0.833;
    /* de dia segue o Sol do leste (-) ao oeste (+); à noite volta a olhar para o leste */
    const tilt = day ? Math.max(-38, Math.min(38, (p.az - 180) * 0.42)) : -38;
    const lift = day ? Math.max(0, Math.min(1, p.alt / 60)) : 0;
    flower.style.display = "inline-block";
    flower.style.transformOrigin = "50% 85%";
    flower.style.transition = "transform 2.5s ease, opacity 2.5s ease, filter 2.5s ease";
    flower.style.transform = `rotate(${tilt.toFixed(1)}deg) translateY(${(-1.5 * lift).toFixed(1)}px)`;
    flower.style.opacity = day ? 1 : 0.62;
    flower.style.filter = day ? `drop-shadow(0 0 ${3 + 7 * lift}px rgba(242,190,60,${0.25 + 0.5 * lift}))` : "grayscale(.35) brightness(.8)";
    const n = next(Date.now(), loc.lat, loc.lon);
    cur = {p, day, n, tilt};
    window.__sol = {...cur, loc}; window.dispatchEvent(new CustomEvent("clicie:sol", {detail:window.__sol}));
    flower.title = `Sol em ${loc.name}: ${dir(p.az)} (${Math.round(p.az)}°), ${p.alt >= 0 ? "a " + Math.round(p.alt) + "° do horizonte" : "abaixo do horizonte"}. Clique para mudar o lugar.`;
    /* o ícone da aba acompanha */
    const ic = document.querySelector('link[rel="icon"]');
    if (ic) ic.href = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g transform="rotate(${tilt.toFixed(0)} 50 85)" opacity="${day ? 1 : 0.65}"><text x="50" y="82" font-size="80" text-anchor="middle">🌻</text></g></svg>`);
    if (pop && !pop.hidden) info();
  }

  /* ---------- painel de escolha do lugar ---------- */
  let pop = null;
  const info = () => {
    if (!pop || !cur) return;
    const {p, day, n} = cur;
    pop.querySelector(".sol-info").innerHTML =
      `<b>${loc.name}</b> <span>${loc.src}</span><br>` +
      `Sol ${day ? "no céu" : "abaixo do horizonte"}: ${dir(p.az)}, azimute ${Math.round(p.az)}°, altura ${Math.round(p.alt)}°<br>` +
      (day ? `Põe em ${dur(n.set)}` : `Nasce em ${dur(n.rise)}`);
  };
  function build(){
    pop = document.createElement("div"); pop.className = "sol-pop"; pop.hidden = true;
    pop.innerHTML = `<div class="sol-info"></div>
      <div class="sol-row"><button type="button" class="sol-gps">Usar minha localização</button></div>
      <form class="sol-row"><input type="text" placeholder="Ou digite uma cidade" aria-label="Cidade" autocomplete="off"><button type="submit">OK</button></form>
      <div class="sol-msg" aria-live="polite"></div>`;
    document.body.appendChild(pop);
    const msg = t => pop.querySelector(".sol-msg").textContent = t || "";
    const set = (l, text) => { loc = l; M.store.set("solLoc", loc); paint(); msg(text); };
    pop.querySelector(".sol-gps").onclick = () => {
      if (!navigator.geolocation) return msg("Este navegador não oferece localização.");
      msg("Pedindo localização…");
      navigator.geolocation.getCurrentPosition(
        g => set({lat:g.coords.latitude, lon:g.coords.longitude, name:"Sua posição", src:"GPS"}, "Pronto."),
        () => msg("Localização negada. Digite uma cidade."), {timeout:12000, maximumAge:600000});
    };
    pop.querySelector("form").onsubmit = async e => {
      e.preventDefault(); const q = pop.querySelector("input").value.trim(); if (!q) return;
      msg("Buscando…");
      try{ const r = await M.geocode(q); r ? set({lat:r.ll[0], lon:r.ll[1], name:r.name, src:"cidade"}, "Pronto.") : msg("Não achei essa cidade."); }
      catch(err){ msg("Busca indisponível agora."); }
    };
  }
  function place(){ const b = flower.getBoundingClientRect(); pop.style.top = Math.round(b.bottom + 10) + "px"; pop.style.left = Math.max(8, Math.min(Math.round(b.left - 6), innerWidth - 300)) + "px"; }
  flower.style.cursor = "pointer";
  flower.addEventListener("click", e => {
    e.preventDefault(); e.stopPropagation();
    if (!pop) build();
    pop.hidden = !pop.hidden; if (!pop.hidden){ place(); info(); }
  });
  document.addEventListener("click", e => { if (pop && !pop.hidden && !pop.contains(e.target)) pop.hidden = true; });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && pop) pop.hidden = true; });

  /* se o navegador já tem permissão de localização, usa a posição real sem perguntar de novo */
  if (!M.store.get("solLoc", null) && navigator.permissions && navigator.geolocation)
    navigator.permissions.query({name:"geolocation"}).then(s => { if (s.state === "granted") navigator.geolocation.getCurrentPosition(g => { loc = {lat:g.coords.latitude, lon:g.coords.longitude, name:"Sua posição", src:"GPS"}; M.store.set("solLoc", loc); paint(); }); }).catch(() => {});

  paint(); setInterval(paint, 60000);
})();
