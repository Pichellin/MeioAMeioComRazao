/* Meio a Meio com Razão — js/componentes/calendario.js
   Calendario: um único desenho de calendário usado no Início e em Lançamentos (mês, semana e ano).
   SelecaoCalendario: seleção de vários dias em Lançamentos — avulsos (toque a toque) ou contínuos (intervalo).

   Uso:
     const cal = new Calendario({periodo, lancamentos, acao: "daysheet"});          // Início: clique abre o dia
     const cal = new Calendario({periodo, lancamentos, acao: "calsel", selecionados}); // Lançamentos: seleção
     cal.html() · cal.estatisticasHTML() · cal.totalDespesas · cal.diasComSaida · cal.dica()

   Desenho: número do dia à esquerda; receita no canto superior direito (verde); despesa no inferior direito (vermelho);
   fundo mais vermelho nos dias de maior gasto. Pendentes (futuros, previstos, contas não pagas) não entram. */
"use strict";

class Calendario {
  static DIAS_SEMANA = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];

  constructor({periodo, lancamentos, acao = "daysheet", selecionados = null}){
    this.periodo = periodo; this.acao = acao; this.sel = selecionados || new Set(); this.hoje = U.today();
    const ef = Financas.efetivos(lancamentos || []);
    this.despesas = ef.filter(e => Financas.tipo(e) === "expense");
    this.receitas = ef.filter(e => Financas.tipo(e) === "income");
    this.anual = periodo.unit === "ano";
    const chave = this.anual ? (e => e.date.slice(0, 7)) : (e => e.date);
    this.porDespesa = Calendario.somarPor(this.despesas, chave);
    this.porReceita = Calendario.somarPor(this.receitas, chave);
    this.maior = Math.max(1, ...Object.values(this.porDespesa));
  }
  static somarPor(lista, chave){ const o = {}; for (const e of lista){ const k = chave(e); o[k] = (o[k] || 0) + (+e.amount || 0); } return o; }
  static valorCelula(v){ return `<span class="vf">${U.compact(v)}</span><span class="vs">${U.compact(v).replace("R$ ", "")}</span>`; }

  get totalDespesas(){ return Financas.soma(this.despesas); }
  get diasComSaida(){ return Object.keys(this.porDespesa).length; }
  nivel(v){ if (!v) return 0; const r = v / this.maior; return r > .66 ? 3 : r > .33 ? 2 : 1; }

  celula({chave, rotulo, attrs, aria, futuro = false}){
    const e = this.porDespesa[chave] || 0, r = this.porReceita[chave] || 0, n = this.nivel(e);
    const cls = ["dc", n ? "h" + n : "", chave === this.hoje ? "today" : "", futuro ? "future" : "", this.sel.has(chave) ? "sel" : ""].filter(Boolean).join(" ");
    const desc = `${aria}${r ? ", receitas " + U.money(r) : ""}${e ? ", despesas " + U.money(e) : ""}${this.sel.has(chave) ? ", selecionado" : ""}`;
    return `<button class="${cls}" ${attrs} aria-label="${U.esc(desc)}"${this.acao === "calsel" ? ` aria-pressed="${this.sel.has(chave)}"` : ""}><span class="dn">${rotulo}</span>`
      + (r ? `<span class="ri">${Calendario.valorCelula(r)}</span>` : "")
      + (e ? `<span class="re">${Calendario.valorCelula(e)}</span>` : (futuro ? "" : `<span class="none">–</span>`)) + `</button>`;
  }
  htmlAno(){
    const y = this.periodo.start.slice(0, 4);
    return `<div class="dcal year">${Array.from({length: 12}, (_, i) => {
      const k = `${y}-${U.pad(i + 1)}`, nome = U.cap(new Date(+y, i, 1).toLocaleDateString("pt-BR", {month: "short"}).replace(".", ""));
      return this.celula({chave: k, rotulo: nome, attrs: `data-act="gomonth" data-m="${k}"`, aria: nome, futuro: `${k}-01` > this.hoje});
    }).join("")}</div>`;
  }
  htmlDias(){
    const {start, end} = this.periodo;
    let h = Calendario.DIAS_SEMANA.map(d => `<div class="wd">${d}</div>`).join("") + "<div></div>".repeat(U.pd(start).getDay());
    for (let d = start; d <= end; d = U.addDays(d, 1))
      h += this.celula({chave: d, rotulo: U.pd(d).getDate(), attrs: `data-act="${this.acao}" data-day="${d}"`, aria: U.dayLabel(d), futuro: d > this.hoje});
    return `<div class="dcal${this.acao === "calsel" ? " selecionavel" : ""}">${h}</div>`;
  }
  html(){ return this.anual ? this.htmlAno() : this.htmlDias(); }

  estatisticasHTML(){
    if (this.anual || this.periodo.start > this.hoje) return "";
    const ate = this.periodo.end < this.hoje ? this.periodo.end : this.hoje, dias = U.daysBetween(this.periodo.start, ate) + 1;
    let semSaida = 0; for (let d = this.periodo.start; d <= ate; d = U.addDays(d, 1)) if (!this.porDespesa[d]) semSaida++;
    const top = Object.entries(this.porDespesa).sort((a, b) => b[1] - a[1])[0];
    return `<div class="dstats">
      <div><span class="k">MÉDIA POR DIA</span><span class="v num">${U.money(this.totalDespesas / Math.max(1, dias))}</span></div>
      <div><span class="k">MAIOR DIA</span><span class="v num">${top ? `${U.pad(U.pd(top[0]).getDate())}/${U.pad(U.pd(top[0]).getMonth() + 1)} · ${U.compact(top[1])}` : "–"}</span></div>
      <div><span class="k">DIAS SEM SAÍDA</span><span class="v num">${semSaida}</span></div></div>`;
  }
  dica(){ return this.anual ? "Toque num mês para abrir a visão mensal" : this.acao === "calsel" ? "" : "Toque num dia para ver as transações"; }
}

/** Seleção de dias no calendário de Lançamentos.
    - Avulsos: cada toque liga/desliga um dia (dias salteados).
    - Intervalo: o 1º toque marca o início, o 2º marca o fim e seleciona todos os dias entre eles.
    - No computador, em qualquer modo: Shift+clique seleciona do último dia tocado até o atual,
      e arrastar o mouse sobre os dias seleciona o trecho contínuo. */
class SelecaoCalendario {
  /** @param {Estado} S */
  constructor(S){ this.S = S; this.arrasto = null; }
  get dias(){ return this.S.diasSel; }
  static entre(a, b){ const [i, f] = a <= b ? [a, b] : [b, a], out = []; for (let d = i; d <= f; d = U.addDays(d, 1)) out.push(d); return out; }

  /** Toque/clique num dia */
  tocar(dia, shift = false){
    const S = this.S;
    if (shift && S.ancora){ SelecaoCalendario.entre(S.ancora, dia).forEach(d => this.dias.add(d)); S.ancora = dia; return; }
    if (S.modoSel === "intervalo"){
      if (S.inicioIntervalo == null){ S.inicioIntervalo = dia; S.ancora = dia; this.dias.add(dia); return; }
      SelecaoCalendario.entre(S.inicioIntervalo, dia).forEach(d => this.dias.add(d)); S.inicioIntervalo = null; S.ancora = dia; return;
    }
    this.dias.has(dia) ? this.dias.delete(dia) : this.dias.add(dia); S.ancora = dia;
  }
  limpar(){ this.S.limparSelecao(); this.S.inicioIntervalo = null; }

  /* ---- arrastar com o mouse: seleção contínua ---- */
  iniciarArrasto(dia){ this.arrasto = {inicio: dia, atual: dia, moveu: false}; }
  moverArrasto(dia, raiz){
    if (!this.arrasto || !dia || dia === this.arrasto.atual) return;
    this.arrasto.atual = dia; this.arrasto.moveu = true;
    const trecho = new Set(SelecaoCalendario.entre(this.arrasto.inicio, dia));
    U.$$(".dc[data-day]", raiz).forEach(b => b.classList.toggle("arrastando", trecho.has(b.dataset.day)));
  }
  /** @returns {boolean} true se houve arrasto (aí o clique normal é ignorado) */
  terminarArrasto(){
    const a = this.arrasto; this.arrasto = null; if (!a || !a.moveu) return false;
    SelecaoCalendario.entre(a.inicio, a.atual).forEach(d => this.dias.add(d)); this.S.ancora = a.atual; return true;
  }

  /** Resumo: "3 dias · 12, 14 e 20/11" */
  static resumo(dias){
    const l = [...dias].sort(); if (!l.length) return "";
    const fmt = d => `${U.pd(d).getDate()}/${U.pad(U.pd(d).getMonth() + 1)}`;
    const contiguo = l.length > 1 && U.daysBetween(l[0], l[l.length - 1]) === l.length - 1;
    const txt = contiguo ? `${fmt(l[0])} a ${fmt(l[l.length - 1])}` : l.length <= 5 ? l.map(fmt).join(", ") : `${l.slice(0, 4).map(fmt).join(", ")} e mais ${l.length - 4}`;
    return `${l.length} dia${l.length > 1 ? "s" : ""} · ${txt}`;
  }
}
