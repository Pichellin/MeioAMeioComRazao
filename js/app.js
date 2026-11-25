/* Meio a Meio com Razão — js/app.js
   Ponto de entrada: aplica o tema, conecta aos dados e desenha a primeira tela. Carregar por último. */
"use strict";

/* ================= início ================= */
(async function start(){
  applyTheme();
  const h = location.hash.replace("#", ""); if (["inicio", "lancamentos", "graficos", "ajustes"].includes(h)) S.tab = h;
  await Store.init();
  if (Store.mode === "local") setBanner("Modo local: os dados ficam só neste navegador. Abra pelo link do claude.ai para sincronizar entre pessoas.");
  else if (!Store.canWrite) setBanner("Você pode ver, mas não lançar. Peça ao dono acesso de Colaborador.");
  subscribeWallets();
  getSample().then(sm => { SAMPLE_READY = !!sm; if (F) rerenderSheet(); });
  render();
})();
