/* Meio a Meio com Razão — js/nucleo/nativo.js
   Nativo: recursos do celular quando o app roda como APK (Capacitor). No navegador, Nativo.ativo é false e nada muda. */
"use strict";

class Nativo {
  static get cap(){ return window.Capacitor; }
  static get ativo(){ return !!(Nativo.cap?.isNativePlatform?.()); }
  static plugin(nome){ return Nativo.cap?.Plugins?.[nome]; }

  /** Botão "voltar" do Android: fecha a janela aberta, depois volta ao Início, depois sai do app */
  static ligarVoltar(app){
    const A = Nativo.plugin("App"); if (!Nativo.ativo || !A) return;
    A.addListener("backButton", () => {
      if (app.janela.aberta) return app.janela.atual?.voltar?.() || app.acoesGerais().close();   // (v3.2.0) sub-tela da janela primeiro
      if (app.S.aba === "gestao"){ location.hash = "ajustes"; return; }
      if (app.entrada.visivel) return A.exitApp();
      if (app.S.aba !== "inicio"){ location.hash = "inicio"; return; }
      A.exitApp();
    });
  }

  /** (v1.17.0) Baixa um arquivo: no APK abre "Compartilhar"; no navegador, download normal */
  static async baixar(nome, conteudo, tipo, aviso){
    const buf = typeof conteudo === "string" ? new TextEncoder().encode(conteudo).buffer : conteudo;
    if (Nativo.ativo) return Nativo.compartilharArquivo(nome, buf, aviso);
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([buf], {type: tipo})); a.download = nome;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  /** Grava o arquivo no cache do app e abre a tela "Compartilhar" (WhatsApp, Drive, e-mail…) */
  static async compartilharArquivo(nome, buffer, aviso){
    const FS = Nativo.plugin("Filesystem"), Sh = Nativo.plugin("Share");
    if (!FS || !Sh) return aviso.mostrar("Não foi possível exportar neste aparelho.", "bad");
    try {
      const bytes = new Uint8Array(buffer); let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      const r = await FS.writeFile({path: nome, data: btoa(bin), directory: "CACHE"});
      await Sh.share({title: nome, files: [r.uri], dialogTitle: "Enviar arquivo"});
    } catch(e){ if (!String(e?.message || e).toLowerCase().includes("cancel")) aviso.mostrar("Não foi possível exportar o arquivo.", "bad"); }
  }
}
