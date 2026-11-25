/* Meio a Meio com Razão — js/componentes/calendario.js
   Componente Calendario (POO). Um único desenho de calendário usado no Início e em Lançamentos,
   para os dois ficarem idênticos. Mexa aqui e a mudança vale nas duas telas.

   Uso:
     const cal = new Calendario({periodo, lancamentos, acao: "daysheet", selecionado: null});
     cal.html()               → grade de dias (mês/semana) ou de meses (ano)
     cal.estatisticasHTML()   → Média por dia · Maior dia · Dias sem saída
     cal.totalDespesas        → soma das despesas do período

   Regras do desenho:
     - número do dia/mês à esquerda, tamanho médio
     - receita no canto superior direito (verde), despesa no canto inferior direito (vermelho)
     - fundo mais vermelho nos dias de maior gasto (3 níveis)
     - lançamentos pendentes (futuros, previstos, contas não pagas) não entram */
"use strict";

class Calendario {
  static DIAS_SEMANA = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];

  /**
   * @param {object} opcoes
   * @param {{start:string,end:string,unit:string,label:string}} opcoes.periodo  período vindo de period()
   * @param {object[]} opcoes.lancamentos  lançamentos já filtrados pelo período (qualquer tipo)
   * @param {string} [opcoes.acao="daysheet"]  data-act do clique no dia ("daysheet" abre a janela do dia; "day" filtra a lista)
   * @param {string|null} [opcoes.selecionado]  dia destacado (AAAA-MM-DD)
   */
  constructor({periodo, lancamentos, acao = "daysheet", selecionado = null}){
    this.periodo = periodo;
    this.acao = acao;
    this.selecionado = selecionado;
    this.hoje = today();
    const efetivos = (lancamentos || []).filter(e => !isPendingItem(e));
    this.despesas = efetivos.filter(e => kindOf(e) === "expense");
    this.receitas = efetivos.filter(e => kindOf(e) === "income");
    this.anual = periodo.unit === "ano";
    const chave = this.anual ? (e => e.date.slice(0, 7)) : (e => e.date);
    this.porDespesa = Calendario.somarPor(this.despesas, chave);
    this.porReceita = Calendario.somarPor(this.receitas, chave);
    this.maior = Math.max(1, ...Object.values(this.porDespesa));
  }

  static somarPor(lista, chave){ const o = {}; for (const e of lista){ const k = chave(e); o[k] = (o[k] || 0) + (+e.amount || 0); } return o; }

  get totalDespesas(){ return sumAmount(this.despesas); }
  get diasComSaida(){ return Object.keys(this.porDespesa).length; }

  /** Intensidade do fundo (0 a 3) conforme o gasto do dia em relação ao maior dia */
  nivel(valor){ if (!valor) return 0; const r = valor / this.maior; return r > .66 ? 3 : r > .33 ? 2 : 1; }

  /** Uma célula (dia ou mês). Atributos de clique conforme a ação configurada. */
  celula({chave, rotulo, attrs, aria, futuro = false}){
    const e = this.porDespesa[chave] || 0, r = this.porReceita[chave] || 0, n = this.nivel(e);
    const classes = ["dc", n ? "h" + n : "", chave === this.hoje ? "today" : "", futuro ? "future" : "", chave === this.selecionado ? "sel" : ""].filter(Boolean).join(" ");
    const desc = `${aria}${r ? ", receitas " + money(r) : ""}${e ? ", despesas " + money(e) : ""}`;
    return `<button class="${classes}" ${attrs} aria-label="${esc(desc)}"><span class="dn">${rotulo}</span>`
      + (r ? `<span class="ri">${cellVal(r)}</span>` : "")
      + (e ? `<span class="re">${cellVal(e)}</span>` : (futuro ? "" : `<span class="none">–</span>`))
      + `</button>`;
  }

  /** Grade de meses (visão Ano) */
  htmlAno(){
    const y = this.periodo.start.slice(0, 4);
    const cels = Array.from({length: 12}, (_, i) => {
      const k = `${y}-${pad(i + 1)}`, nome = cap(new Date(+y, i, 1).toLocaleDateString("pt-BR", {month: "short"}).replace(".", ""));
      return this.celula({chave: k, rotulo: nome, attrs: `data-act="gomonth" data-m="${k}"`, aria: nome, futuro: `${k}-01` > this.hoje});
    });
    return `<div class="dcal year">${cels.join("")}</div>`;
  }

  /** Grade de dias (visão Mês ou Semana), começando no domingo */
  htmlDias(){
    const {start, end} = this.periodo;
    let h = Calendario.DIAS_SEMANA.map(d => `<div class="wd">${d}</div>`).join("") + "<div></div>".repeat(pd(start).getDay());
    for (let d = start; d <= end; d = addDays(d, 1))
      h += this.celula({chave: d, rotulo: pd(d).getDate(), attrs: `data-act="${this.acao}" data-day="${d}"`, aria: dayLabel(d), futuro: d > this.hoje});
    return `<div class="dcal">${h}</div>`;
  }

  html(){ return this.anual ? this.htmlAno() : this.htmlDias(); }

  /** Rodapé com Média por dia, Maior dia e Dias sem saída (só mês/semana) */
  estatisticasHTML(){
    if (this.anual || this.periodo.start > this.hoje) return "";
    const ate = this.periodo.end < this.hoje ? this.periodo.end : this.hoje;
    const dias = daysBetween(this.periodo.start, ate) + 1;
    let semSaida = 0; for (let d = this.periodo.start; d <= ate; d = addDays(d, 1)) if (!this.porDespesa[d]) semSaida++;
    const top = Object.entries(this.porDespesa).sort((a, b) => b[1] - a[1])[0];
    return `<div class="dstats">
      <div><span class="k">MÉDIA POR DIA</span><span class="v num">${money(this.totalDespesas / Math.max(1, dias))}</span></div>
      <div><span class="k">MAIOR DIA</span><span class="v num">${top ? `${pad(pd(top[0]).getDate())}/${pad(pd(top[0]).getMonth() + 1)} · ${compact(top[1])}` : "–"}</span></div>
      <div><span class="k">DIAS SEM SAÍDA</span><span class="v num">${semSaida}</span></div></div>`;
  }

  /** Texto de ajuda do rodapé */
  dica(){ return this.anual ? "Toque num mês para abrir a visão mensal" : this.acao === "day" ? "Toque num dia para filtrar a lista abaixo" : "Toque num dia para ver as transações"; }
}
