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
    if (this.app.simples) return this.htmlSimples(p);   // (v2.1.0)
    const {c, fin} = this, palavra = Tela.palavra(p);
    const desp = Financas.efetivos(Financas.noPeriodo(p, fin.despesas())), rec = Financas.efetivos(Financas.noPeriodo(p, fin.receitas()));
    const despesas = Financas.soma(desp), receitas = Financas.soma(rec), resultado = receitas - despesas;
    const apP = Financas.soma(Financas.efetivos(Financas.noPeriodo(p, fin.aportes())));
    const saldo = Financas.soma(Financas.efetivos(fin.receitas())) - Financas.soma(Financas.efetivos(fin.despesas())) - Financas.soma(Financas.efetivos(fin.aportes()));
    const renda = Carteira.temMeta(p) ? c.renda(p) : 0, meta = c.limiteTotal(p);   // (v3.0.0) renda = receitas lançadas no período
    let h = `<div class="greet"><h2>${U.greeting()}, ${U.esc(c.membro(c.meuId())?.name || "tudo certo")}!</h2><p>O que está acontecendo hoje?</p></div>`;
    h += this.app.avisoSemConta() + this.app.avisoRenda() + this.avisoMigracao() + this.linhaDinheiro(true);   // (v2.2.0) (v3.2.0) aviso vermelho
    h += new CardSaldoGeral(this.app).html(this.app.consol.periodoDaTela());   // (V15)
    h += this.pedidoReceita(true);   // (v3.0.0) primeira receita do mês
    h += `<div class="tiles">
      ${Indicador.html({titulo: `Resultado ${palavra}`, valor: U.money(resultado), tom: resultado < 0 ? "c-bad" : "", info: "Receitas menos despesas efetivadas no período escolhido.", sub: apP ? `aportes ${U.money(apP)}` : ""})}
      ${Indicador.html({titulo: "Receitas", valor: U.money(receitas), tom: "c-good", info: "Entradas lançadas no período (salário, extras, reembolsos).", sub: ""})}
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
    h += new CardBalanca(c, fin, p, this.pode).html();   // (v3.1.0)
    h += new CardContas(c, fin, this.pode).html();
    h += new CardDividas(c, fin, this.pode).html();
    h += new CardRegra(c, fin, p).html();
    h += new CardPessoas(c, fin, p, palavra).html();
    h += new CardProjetos(c, fin, p, palavra).html();
    return h;
  }
  /** (v2.1.0) Início no modo simples: saldo do mês, calendário e metas dos potes */
  htmlSimples(p){
    const {c, fin} = this, app = this.app, k = app.consol;
    const desp = Financas.efetivos(Financas.noPeriodo(p, fin.despesas())), rec = Financas.efetivos(Financas.noPeriodo(p, fin.receitas()));
    const ap = Financas.efetivos(Financas.noPeriodo(p, fin.aportes()));
    let h = `<div class="greet"><h2>${U.greeting()}, ${U.esc(c.membro(c.meuId())?.name || "tudo certo")}!</h2></div>` + app.avisoSemConta() + app.avisoRenda() + this.avisoMigracao();   // (v2.2.0) (v3.2.0) (v3.3.0)
    // saldo: o pessoal (todas as carteiras) quando der; senão, o desta carteira
    const pessoal = app.repo.uid && k.minhas().length && p.unit === "mes" ? k.resumo(k.periodoDaTela()) : null;
    let titulo, valor, entra, sai, barra = "";
    if (pessoal && pessoal.entradas){
      titulo = pessoal.sobra >= 0 ? "Sobra no mês" : "Falta no mês"; valor = pessoal.sobra; entra = pessoal.entradas; sai = pessoal.saidas;
      barra = Barra.html(Math.min(100, pessoal.pct), pessoal.alerta) + `<div class="sub" style="text-align:right">${Math.round(pessoal.pct)}% da renda</div>`;
    } else {
      entra = Financas.soma(rec); sai = Financas.soma(desp) + Financas.soma(ap); valor = entra - sai; titulo = `Resultado ${Tela.palavra(p)}`;
    }
    const linhas = [];
    const contas = fin.contasAVencer(), atrasadas = contas.filter(b => U.daysBetween(U.today(), b.due || b.date) < 0).length;
    if (contas.length) linhas.push(`<button class="link-linha" data-act="vercontas">${atrasadas ? `⚠ ${atrasadas} conta${atrasadas > 1 ? "s" : ""} atrasada${atrasadas > 1 ? "s" : ""}` : `${contas.length} conta${contas.length > 1 ? "s" : ""} a pagar nos próximos dias`} ›</button>`);
    // (v3.1.0) quem deve a quem agora fica na Balança da carteira, logo abaixo
    const pr = this.pedidoReceita(false); if (pr) linhas.push(pr);   // (v3.0.0)
    const din = this.linhaDinheiro(false); if (din) linhas.unshift(din);   // (v2.2.0) primeiro da lista, longe do botão +
    // (v3.2.0) os sem conta viraram o aviso vermelho no topo (varredura no banco); aqui fica o atalho para as contas
    const nCt = app.repo.uid && app.repo.emServidor ? k.minhasContas().filter(x => !x.arquivada).length : 0;
    if (nCt) linhas.push(`<span class="sub">${nCt} conta${nCt === 1 ? "" : "s"} cadastrada${nCt === 1 ? "" : "s"}</span> <button class="link-linha" data-act="vergestao" data-v="contas">Ver contas ›</button>`);
    // (v3.1.0) Balança Entrou × Saiu e como o mês anterior fechou
    const veio = pessoal ? this.veioDe() : "";
    h += Card.html({classe: "saldo-simples", corpo: `<div class="sub">${titulo}</div><div class="big num ${valor < 0 ? "c-bad" : ""}">${U.money(valor)}</div>${veio}${barra}
      ${Balanca.entradasSaidas(entra, sai, pessoal && this.S.off === 0 ? app.previstoNo(k.periodoDaTela()) : 0)}
      ${linhas.map(l => `<div class="row" style="justify-content:space-between;gap:8px">${l}</div>`).join("")}`});
    h += new CardBalanca(c, fin, p, this.pode).html();
    if (p.unit !== "dia"){
      const cal = new Calendario({periodo: p, lancamentos: Financas.noPeriodo(p, this.S.lancamentos), acao: "daysheet"});
      h += Card.html({titulo: U.esc(p.label), corpo: cal.html()});
    } else {
      const l = [...Financas.noPeriodo(p, this.S.lancamentos), ...fin.previstos(p)].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      h += Card.html({titulo: "Hoje", corpo: l.length ? ItemLancamento.lista(c, l) : Vazio.html("Nada lançado neste dia.")});
    }
    h += new CardRegra(c, fin, p).htmlSimples();
    h += `<div class="row" style="justify-content:center;margin:6px 0 10px">${Botao.html({texto: "Mostrar tudo (modo completo)", acao: "modo", tam: "sm", dados: {v: "completo"}})}</div>`;
    return h;
  }
  /** (v3.1.0) "Novembro fechou com + R$ 310,00": a sobra (ou falta) pessoal do mês anterior ao que está na tela */
  veioDe(){
    const k = this.app.consol; if (!this.app.repo.uid || !k.minhas().length) return "";
    const pf = k.perfil(), off = this.S.aba === "minhas" || this.S.unidade === "mes" ? this.S.off : 0;
    const ant = pf.periodo(off - 1), r = k.resumo(ant); if (!r.entradas && !r.saidas) return "";
    const nome = (ant.mes || ant.label || "Mês anterior").replace(/^./, x => x.toUpperCase());
    return `<div class="veio-de">${U.esc(nome)} fechou com <b class="num ${r.sobra < 0 ? "c-bad" : "c-good"}">${r.sobra < 0 ? "− " : "+ "}${U.money(Math.abs(r.sobra))}</b></div>`;
  }
  /* ---------- (v2.2.0) dinheiro em espécie, lançamentos sem conta e aviso da atualização ---------- */
  /** "Dinheiro em mãos: R$ X" com botão de saque (no modo completo vira um card) */
  linhaDinheiro(card){
    const k = this.app.consol, din = this.app.repo.emServidor ? k.contaDinheiro() : null; if (!din) return "";
    const sd = k.saldoConta(din.id) ?? 0, btn = this.pode ? Botao.html({texto: "Lançar saque", acao: "saque", tam: "sm"}) : "";
    const txt = `<span>${U.esc(din.nome || "Dinheiro em mãos")}: <b class="num ${sd < 0 ? "c-bad" : ""}">${U.money(sd)}</b></span>`;
    return card ? Card.html({corpo: `<div class="row" style="justify-content:space-between;gap:8px">${txt}${btn}</div>`}) : `${txt} ${btn}`;
  }
  qtdSemConta(){ return this.app.repo.emServidor && this.app.consol.contasDisponiveis(this.c).length ? this.S.lancamentos.filter(e => TelaLancamentos.semConta(e, this.c)).length : 0; }
  /** Uma vez só por aparelho: o que a atualização fez com os lançamentos antigos desta pessoa */
  avisoMigracao(){
    const m = this.app.mig220, meu = m?.meu; if (!meu || U.lsGet("mam-mig220")) return "";
    const total = meu.dinheiro + meu.padrao + meu.credito + meu.semConta; if (!total){ U.lsSet("mam-mig220", "1"); return ""; }
    const lin = [[meu.dinheiro, "pago em dinheiro foi ligado", "pagos em dinheiro foram ligados", "ao Dinheiro em mãos"], [meu.padrao, "foi ligado", "foram ligados", "à sua conta padrão"],
      [meu.credito, "no cartão de crédito ficou", "no cartão de crédito ficaram", "sem conta (a tela de cartões vem depois)"],
      [meu.semConta, "ficou", "ficaram", "sem conta porque você ainda não tinha conta bancária — revise"]]
      .filter(([n]) => n).map(([n, um, varios, fim]) => `<li><b>${n}</b> ${n > 1 ? "lançamentos " + varios : "lançamento " + um} ${fim}</li>`).join("");
    return Card.html({titulo: "Atualização 2.2.0: contas nos lançamentos", classe: "setup", corpo: `<p class="sub">Agora todo lançamento fica ligado a uma conta. Nos seus lançamentos antigos:</p><ul class="sub" style="margin:6px 0 10px;padding-left:18px">${lin}</ul>
      <div class="row" style="gap:8px;flex-wrap:wrap">${meu.semConta && this.app.semConta.total > 0 ? Botao.html({texto: "Revisar os sem conta", acao: "versemconta", tam: "sm", tom: "danger"}) : ""}${Botao.html({texto: "Entendi", acao: "mig220ok", tam: "sm", tom: "primary"})}</div>`});
  }
  /** (v3.0.0) Todo mês: enquanto não houver receita lançada no mês, pede a primeira entrada (metas e saldo usam só valores reais) */
  pedidoReceita(card){
    if (!this.pode) return "";
    const k = this.app.consol, pessoal = this.app.repo.uid && k.minhas().length;
    const p = pessoal ? k.perfil().periodo(0) : this.c.periodo(0, "mes");
    const tem = pessoal ? k.resumo(p).entradas > 0 : this.c.renda(p) > 0; if (tem) return "";
    const txt = `Ainda não há receita lançada em ${U.esc(p.mes || p.label)}. Lance a primeira entrada (salário, extra…): as metas e o saldo usam só o que foi lançado.`;
    const btn = Botao.html({texto: "Lançar receita", acao: "primeirareceita", tom: card ? "primary" : "", tam: card ? "" : "sm"});
    return card ? Card.html({titulo: "Primeira receita do mês", classe: "setup", corpo: `<div class="sub">${txt}</div><div class="row">${btn}</div>`})
      : `<span class="sub">Nenhuma receita lançada no mês</span> ${btn}`;
  }
  acoes(){
    return {
      primeirareceita: () => this.app.novoLancamento("income", {incCat: "salario"}),
      saque: () => this.app.novoLancamento("transfer", {modo: "saque"}),
      mig220ok: () => { U.lsSet("mam-mig220", "1"); this.app.render(); },
      vercontas: () => { this.S.filtro = "bill"; location.hash = "lancamentos"; },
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
