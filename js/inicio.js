/* Meio a Meio com Razão — js/inicio.js
   Tela inicial (apresentação). Hoje o botão ENTRAR só abre o app.
   Futuro login: validar #sp-user / #sp-pass aqui antes de chamar entrar(). */
"use strict";

function entrar(){
  const sp = $("#splash"); if (!sp || sp.hidden) return;
  const fim = () => { sp.hidden = true; sp.classList.remove("leaving"); document.body.classList.remove("splash-on"); $("#walletBtn")?.focus({preventScroll: true}); };
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return fim();
  sp.classList.add("leaving"); setTimeout(fim, 340);
}
$("#sp-form").addEventListener("submit", ev => { ev.preventDefault(); entrar(); });
document.body.classList.add("splash-on");
document.addEventListener("keydown", ev => { if (ev.key === "Enter" && !$("#splash").hidden && !ev.target.closest?.("#sp-form")){ ev.preventDefault(); entrar(); } });
