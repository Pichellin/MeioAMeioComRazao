/* Meio a Meio com Razão — js/telas/inicio.js
   Tela (classe base de todas as telas) e TelaInicio (painel). */
"use strict";

class Tela {
  /** @param {App} app */
  constructor(app){ this.app = app; }
  get S(){ return this.app.S; }
  get c(){ return this.S.carteira; }
  get fin(){ return this.S.fin; }
  get pode(){ return this.app.repo.podeGravar; }
  /** HTML da tela para o período p */
  html(p){ return ""; }
  /** Executa depois de desenhar (ex.: gráficos) */
  depois(p){}
  /** Ações de clique desta tela: {nomeDoDataAct: (elemento, evento) => …} */
  acoes(){ return {}; }
  static palavra(p){ return {dia: "do dia", semana: "da semana", mes: "do mês", ano: "do ano"}[p.unit]; }
  static carregando(){ return Card.html({corpo: Vazio.html("Carregando lançamentos…")}); }
}

class TelaInicio extends Tela {
  html(p){
    if (!this.S.okLancamentos) return Tela.carregando();
    const {c, fin} = this, palavra = Tela.palavra(p);
    const desp = Financas.efetivos(Financas.noPeriodo(p, fin.despesas())), rec = Financas.efetivos(Financas.noPeriodo(p, fin.receitas()));
    const despesas = Financas.soma(desp), receitas = Financas.soma(rec), resultado = receitas - despesas;
    const apP = Financas.soma(Financas.efetivos(Financas.noPeriodo(p, fin.aportes())));
    const saldo = Financas.soma(Financas.efetivos(fin.receitas())) - Financas.soma(Financas.efetivos(fin.despesas())) - Financas.soma(Financas.efetivos(fin.aportes()));
    const renda = c.renda(), f = Carteira.fatorMeta(p), meta = c.limiteTotal() * f;
    let h = `<div class="greet"><h2>${U.greeting()}, ${U.esc(c.membro(c.meuId())?.name || "tudo certo")}!</h2><p>O que está acontecendo hoje?</p></div>`;
    h += new CardSaldoGeral(this.app).html(this.app.consol.periodoDaTela());   // (V15)
    if (!renda && this.pode) h += Card.html({titulo: "Configure seu mês financeiro", classe: "setup", corpo:
      `<div class="sub">Informe a renda mensal e o dia em que o mês financeiro começa. As metas são percentuais da renda, então sem esse número elas não têm base. Se o salário cai no dia 5, vale ajustar o dia de início do mês.</div>
       ${Botao.html({texto: "Informar renda e início do mês", acao: "setup", tom: "primary", classe: "self-start"})}`});
    h += `<div class="tiles">
      ${Indicador.html({titulo: `Resultado ${palavra}`, valor: U.money(resultado), tom: resultado < 0 ? "c-bad" : "", info: "Receitas menos despesas efetivadas no período escolhido.", sub: apP ? `aportes ${U.money(apP)}` : ""})}
      ${Indicador.html({titulo: "Receitas", valor: U.money(receitas), tom: "c-good", info: "Entradas lançadas no período (salário, extras, reembolsos).", sub: renda && p.unit === "mes" ? `renda informada ${U.money(renda)}` : ""})}
      ${Indicador.html({titulo: "Despesas", valor: U.money(despesas), tom: "c-bad", info: "Gastos efetivados no período. Previstos, parcelas futuras e contas não pagas ficam de fora.", sub: meta ? `meta ${U.money(meta)} · ${Math.round(despesas / meta * 100)}%` : ""})}
      ${Indicador.html({titulo: "Saldo em conta", valor: U.money(saldo), tom: saldo < 0 ? "c-bad" : "", info: "Tudo que entrou menos tudo que saiu (despesas e aportes), desde o primeiro lançamento até hoje."})}
    </div>`;
    if (p.unit !== "dia"){
      const cal = new Calendario({periodo: p, lancamentos: Financas.noPeriodo(p, this.S.lancamentos), acao: "daysheet"});
      h += Card.html({titulo: `Saídas por ${cal.anual ? "mês" : "dia"}`, corpo:
        `<div class="sub">${U.esc(p.label)} · quanto entrou (canto de cima) e saiu (canto de baixo) em cada ${cal.anual ? "mês" : "dia"}</div>
         <div class="row" style="align-items:baseline"><span class="big num">${U.money(cal.totalDespesas)}</span><span class="sub">${cal.anual ? "" : `em ${cal.diasComSaida} dia${cal.diasComSaida === 1 ? "" : "s"} com saída`}</span></div>
         ${cal.html()}${cal.estatisticasHTML()}<div class="hint" style="text-align:right">${cal.dica()}</div>`});
    } else {
      const l = [...Financas.noPeriodo(p, this.S.lancamentos), ...fin.previstos(p)].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      h += Card.html({titulo: "Transações do dia", corpo: l.length ? ItemLancamento.lista(c, l) : Vazio.html("Nada lançado neste dia.")});
    }
    h += new CardContas(c, fin, this.pode).html();
    h += new CardDividas(c, fin, this.pode).html();
    h += new CardRegra(c, fin, p).html();
    h += new CardPessoas(c, fin, p, palavra).html();
    h += new CardProjetos(c, fin, p, palavra).html();
    return h;
  }
  acoes(){
    return {
      daysheet: el => this.app.janela.abrir(new JanelaDia(this.app, el.dataset.day)),
      catsheet: el => this.app.janela.abrir(new JanelaCategoria(this.app, el.dataset.id)),
      project: el => this.app.janela.abrir(new JanelaProjeto(this.app, el.dataset.id)),
      setup: () => this.app.janela.abrir(new JanelaRenda(this.app)),
      billpaid: async el => { el.disabled = true; await this.app.pagarConta(el.dataset.id, !!el.dataset.virtual); },
      settle: el => this.app.novoLancamento("settle", {from: el.dataset.from, to: el.dataset.to, amount: U.fmtInput(el.dataset.amount)}),
      info: el => this.app.aviso.mostrar(el.dataset.txt),
    };
  }
}
