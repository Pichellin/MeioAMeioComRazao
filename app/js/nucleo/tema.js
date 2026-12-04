/* Meio a Meio com Razão — js/nucleo/tema.js  (v3.1.2)
   Tema: escolha da pessoa (Automático, Claro ou Escuro) e o tema que vale de fato.
   - A escolha fica neste aparelho (localStorage "mam-theme": "auto" | "light" | "dark", mesmos valores de antes).
   - O tema aplicado é sempre "claro" ou "escuro", gravado em <html data-tema="…">; as cores estão em css/tema.css.
   - No Automático, segue o sistema operacional (prefers-color-scheme) e troca sozinho quando o sistema muda.
   - Também acerta a cor da barra do navegador/celular (meta theme-color) e avisa quem precisa redesenhar (gráficos). */
"use strict";

class Tema {
  static CHAVE = "mam-theme";
  static ESCOLHAS = [["auto", "Automático"], ["light", "Claro"], ["dark", "Escuro"]];

  /** @param {(tema:string) => void} aoMudar chamado quando o tema aplicado muda (ex.: redesenhar gráficos) */
  constructor(aoMudar = () => {}){
    this.aoMudar = aoMudar;
    this.sistema = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
    const ouvir = () => { if (this.escolha === "auto") this.aplicar(true); };
    this.sistema?.addEventListener ? this.sistema.addEventListener("change", ouvir) : this.sistema?.addListener?.(ouvir);
  }
  /** O que a pessoa escolheu */
  get escolha(){ const v = U.lsGet(Tema.CHAVE); return ["light", "dark"].includes(v) ? v : "auto"; }
  set escolha(v){ U.lsSet(Tema.CHAVE, ["light", "dark"].includes(v) ? v : "auto"); this.aplicar(true); }
  /** O sistema operacional está no escuro? */
  get sistemaEscuro(){ return !!this.sistema?.matches; }
  /** Tema que vale agora: "claro" ou "escuro" */
  get atual(){ const e = this.escolha; return e === "dark" || (e === "auto" && this.sistemaEscuro) ? "escuro" : "claro"; }
  /** Texto para Ajustes: "Automático (escuro, como o sistema)" */
  get descricao(){ return this.escolha === "auto" ? `segue o sistema · agora ${this.atual}` : `sempre ${this.atual}`; }

  /** Aplica no documento. Com suave=true, as cores trocam com uma transição curta. */
  aplicar(suave = false){
    const html = document.documentElement, antes = html.getAttribute("data-tema"), tema = this.atual;
    if (suave && antes && antes !== tema){ html.classList.add("tema-trocando"); clearTimeout(this.t); this.t = setTimeout(() => html.classList.remove("tema-trocando"), 300); }
    html.setAttribute("data-tema", tema);
    html.classList.remove("force-light", "force-dark");   // classes da versão antiga, se ficaram
    const cor = getComputedStyle(html).getPropertyValue("--bg").trim();
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta){ meta = document.createElement("meta"); meta.name = "theme-color"; document.head.appendChild(meta); }
    if (cor) meta.content = cor;
    if (antes !== tema) this.aoMudar(tema);
    return tema;
  }
}
