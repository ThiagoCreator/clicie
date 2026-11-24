/* Clície · script da página kit.html (separado do HTML para a política de segurança não precisar de unsafe-inline) */
/* índice das seções: a página é longa, principalmente no celular */
(function(){ const nav = document.getElementById("kit-idx"); if (!nav) return;
  const fold = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  nav.innerHTML = [...document.querySelectorAll("main .sec > h2")].map(h => { const s = h.parentElement; if (!s.id) s.id = fold(h.textContent); return `<a href="#${s.id}">${h.textContent}</a>`; }).join("");
  if (location.hash){ const t = document.getElementById(location.hash.slice(1)); if (t) setTimeout(() => t.scrollIntoView(), 50); }
})();
