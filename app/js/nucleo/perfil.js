/* Meio a Meio com Razão — js/nucleo/perfil.js  (V15; v3.0.0: só valores reais)
   Perfil: preferências da PESSOA em "perfis/<id do usuário>": dia em que o mês pessoal começa, limite do alerta e conta padrão.
   (v3.0.0) Não existe mais renda digitada: renda é só o que foi lançado como Receita. Valores antigos de salário/outras
   continuam guardados no banco, mas não entram em conta nenhuma.
   Consolidado: junta todas as carteiras em que a pessoa está (individual, casal, grupo) e calcula o saldo pessoal:
     entradas (receitas lançadas para ela)  −  a parte dela nas despesas  −  os aportes dela  =  quanto sobra.
   O que um pagou pelo outro no casal aparece separado, como "a receber / a pagar", até o acerto. */
"use strict";

class Perfil {
  /** @param {object} doc documento de perfis/<uid> @param {string} uid */
  constructor(doc, uid){ this.d = doc || {}; this.uid = uid; }
  static caminho(uid){ return `perfis/${uid}`; }
  /* (v3.0.0) A renda digitada no perfil foi aposentada: só o que é lançado conta. (v3.3.0) "renda" agora é a regra de quando ela cai. */
  get diaPagto(){ return Math.min(28, Math.max(1, +this.d.diaPagto || 1)); }
  get alertaPct(){ return Math.min(100, Math.max(50, +this.d.alertaPct || 90)); }
  get existe(){ return Object.keys(this.d).length > 0; }
  /* ---------- (v3.3.0) renda e mês ---------- */
  /** Regras de dia útil escolhidas pela pessoa */
  get diasUteis(){ return this._du || (this._du = new DiasUteis(this.d.diasUteis || {})); }
  /** Renda principal (dia fixo, Nº dia útil ou sem dia certo) */
  get renda(){ return new RegraRenda({...(this.d.renda || {}), id: "principal"}); }
  /** Outras rendas com dia certo (ex.: aluguel recebido, pensão) */
  get outrasRendas(){ return (Array.isArray(this.d.rendasExtras) ? this.d.rendasExtras : []).map(x => new RegraRenda(x)).filter(x => x.temDia); }
  /** Todas as rendas com dia certo */
  get rendasComDia(){ return [this.renda, ...this.outrasRendas].filter(x => x.temDia); }
  /** Como o mês começa: "um", "dia" (diaPagto) ou "renda". Sem escolha feita vale o dia já gravado (como até a v3.2.0). */
  get tipoInicio(){ const t = this.d.mesInicio; return ["um", "dia", "renda"].includes(t) ? t : (this.diaPagto === 1 ? "um" : "dia"); }
  get inicioMes(){ return new InicioMes({tipo: this.tipoInicio, dia: this.diaPagto, renda: this.renda, du: this.diasUteis}); }
  /** Mês pessoal: off = meses a partir do atual. */
  periodo(off = 0){ return this.inicioMes.periodo(off); }
  /** Quando cada renda com dia certo cai no mês (y, m): [{renda, data:"AAAA-MM-DD"}] */
  rendasNoMes(y, m){ return this.rendasComDia.map(r => ({renda: r, data: U.ds(r.data(y, m, this.diasUteis))})); }
  /** Próximas datas de cada renda a partir de hoje (inclusive), olhando o mês passado, o atual e o próximo */
  previstas(hoje = U.today()){
    const t = U.pd(hoje), out = [];
    for (const k of [-1, 0, 1]){ const r = new Date(t.getFullYear(), t.getMonth() + k, 1); out.push(...this.rendasNoMes(r.getFullYear(), r.getMonth())); }
    return out;
  }
}

class Consolidado {
  /** @param {App} app */
  constructor(app){ this.app = app; }
  get S(){ return this.app.S; }
  get eu(){ return this.app.repo.uid; }
  /** Meu perfil (vazio se ainda não existe) */
  perfil(){ return Carteira.perfis.get(this.eu) || new Perfil({}, this.eu); }
  /** (v3.3.0) Minhas rendas previstas entre ini e fim (com a marca de já recebida) */
  rendasPrevistas(ini, fim){ return RendaPrevista.de(this.perfil(), ini, fim, Carteira.entradas.get(this.eu) || []); }
  /** (v3.3.0) Rendas para o aviso do Início: de 10 dias atrás até 3 dias à frente, ainda não lançadas */
  rendasParaAvisar(hoje = U.today()){ return this.rendasPrevistas(U.addDays(hoje, -10), U.addDays(hoje, 3)).filter(x => !x.recebida); }
  /** Carteiras em que eu sou uma das pessoas: [{w, mid}] */
  minhas(){ return this.S.carteiras().map(w => ({w, mid: w.meuLigado()})).filter(x => x.mid); }
  /** Lançamentos de uma carteira: a atual vem da tela (sempre em dia); as outras, da escuta em segundo plano */
  lancDe(w){ return w.id === this.S.wid ? this.S.lancamentos : (this.S.lancPorCarteira.get(w.id) || []); }
  carregada(w){ return w.id === this.S.wid ? this.S.okLancamentos : this.S.lancPorCarteira.has(w.id); }

  /* ---------- quanto de cada lançamento é meu ---------- */
  /** Despesa: a minha parte pela divisão (100% na carteira individual) */
  static parteDespesa(e, w, mid){
    const a = +e.amount || 0; if (!w.multi) return a;
    const sh = e.shares || {}; if (mid in sh) return a * (+sh[mid] || 0) / 100;
    return !Object.keys(sh).length && e.paidBy === mid ? a : 0;
  }
  /** Aporte e receita são de quem aportou / recebeu */
  static minhaAporte(e, w, mid){ return !w.multi || e.paidBy === mid ? (+e.amount || 0) : 0; }
  static minhaReceita(e, w, mid){ return !w.multi || e.receivedBy === mid ? (+e.amount || 0) : 0; }
  /** Parte pessoal de um lançamento qualquer (usado no aviso ao salvar) */
  static parte(e, w, mid){
    const t = Financas.tipo(e);
    return t === "expense" ? Consolidado.parteDespesa(e, w, mid) : t === "aporte" ? Consolidado.minhaAporte(e, w, mid) : 0;
  }

  /** Resumo do mês pessoal p: por carteira e total */
  resumo(p){
    const pf = this.perfil(), linhas = [];
    for (const {w, mid} of this.minhas()){
      const todos = this.lancDe(w), ef = Financas.efetivos(Financas.noPeriodo(p, todos));
      let despesas = 0, aportes = 0, salario = 0, receitas = 0, pago = 0;
      for (const e of ef){
        const t = Financas.tipo(e);
        if (t === "expense"){ despesas += Consolidado.parteDespesa(e, w, mid); if (!w.multi || e.paidBy === mid) pago += +e.amount || 0; }
        else if (t === "aporte") aportes += Consolidado.minhaAporte(e, w, mid);
        else if (t === "income"){ const v = Consolidado.minhaReceita(e, w, mid); if (e.cat === "salario") salario += v; else receitas += v; }
      }
      const aReceber = w.multi ? (new Financas(w, todos, []).saldos()[mid] || 0) : 0;
      linhas.push({w, mid, despesas, aportes, salario, receitas, pago, aReceber, ok: this.carregada(w)});
    }
    const soma = k => linhas.reduce((s, l) => s + l[k], 0);
    const salarioLancado = soma("salario"), extras = soma("receitas");
    // (v3.0.0) só valores reais: entradas = receitas lançadas (salário e as outras)
    const entradas = salarioLancado + extras, renda = entradas;
    const despesas = soma("despesas"), aportes = soma("aportes"), saidas = despesas + aportes, sobra = entradas - saidas;
    const pct = entradas > 0 ? saidas / entradas * 100 : (saidas > 0 ? 100 : 0);
    const alerta = !entradas ? "" : sobra < 0 ? "bad" : pct >= pf.alertaPct ? "warn" : "";   // sem receita lançada não há como dizer que faltou
    return {p, pf, renda, salarioLancado, extras, entradas, despesas, aportes, saidas, sobra, pct, alerta, linhas, aReceber: soma("aReceber"), carregando: linhas.some(l => !l.ok)};
  }
  /** Período pessoal que acompanha a navegação da tela (mês; nas outras visões, o mês atual) */
  periodoDaTela(){ return this.perfil().periodo(this.S.aba === "minhas" || this.S.unidade === "mes" ? this.S.off : 0); }

  /** Minha parte das despesas por categoria (pela categoria-raiz de cada carteira) */
  porCategoria(p){
    const mapa = new Map();
    for (const {w, mid} of this.minhas()) for (const e of Financas.efetivos(Financas.noPeriodo(p, this.lancDe(w)))){
      if (Financas.tipo(e) !== "expense") continue;
      const v = Consolidado.parteDespesa(e, w, mid); if (!v) continue;
      const k = w.cat(e.cat), chave = k.rootName.toLowerCase(), x = mapa.get(chave) || {nome: k.rootName, cor: k.color, grupo: k.group, valor: 0, carteiras: new Set()};
      x.valor += v; x.carteiras.add(w.nome); mapa.set(chave, x);
    }
    return [...mapa.values()].sort((a, b) => b.valor - a.valor);
  }
  /** (v3.1.1) % da regra na visão "Eu": os da minha carteira individual; sem individual, os da carteira atual; senão 50/30/20 */
  percentuais(){ return this.referencia()?.percentuais() || {nec: 50, des: 30, inv: 20}; }
  /** (v3.4.0) Carteira que dá a divisão da visão "Eu" (a individual; sem ela, a atual) */
  referencia(){ return this.minhas().find(x => x.w.tipo === "individual")?.w || this.S.carteira || null; }
  /** (v3.4.0) Potes da visão "Eu" (os da carteira de referência) */
  potes(){ return this.referencia()?.potes() || Config.GRUPOS.map(x => ({...x, pct: x.def, guardar: x.id === "inv"})); }
  /** Regra pessoal: Necessidades e Desejos (minha parte das despesas) e Reserva (meus aportes) */
  porGrupo(p){
    // (v3.4.0) cada lançamento vai para o pote da carteira de referência que corresponde à categoria (mesmo vindo de outra carteira)
    const ref = this.referencia(), potes = this.potes(), g = Object.fromEntries(potes.map(x => [x.id, 0]));
    const gasto1 = potes.find(x => !x.guardar)?.id, guarda1 = potes.find(x => x.guardar)?.id;
    const poteDe = (w, e) => { const raiz = w.catBruta(w.cat(e.cat).rootId) || {id: e.cat}; return ref ? ref.poteDaRaiz(raiz) : w.grupoDe(e.cat); };
    for (const {w, mid} of this.minhas()) for (const e of Financas.efetivos(Financas.noPeriodo(p, this.lancDe(w)))){
      const t = Financas.tipo(e);
      if (t === "expense"){ const k = poteDe(w, e); g[k in g ? k : gasto1] += Consolidado.parteDespesa(e, w, mid); }
      else if (t === "aporte"){ let k = poteDe(w, e); if (!potes.find(x => x.id === k)?.guardar) k = guarda1 || gasto1; g[k] += Consolidado.minhaAporte(e, w, mid); }
    }
    return g;
  }
  /** Últimos n meses pessoais até o mês da tela */
  historico(n = 6){
    const base = this.S.aba === "minhas" || this.S.unidade === "mes" ? this.S.off : 0, out = [];
    // não mostra meses antes do primeiro lançamento (a renda sozinha daria uma "sobra" que não existiu)
    const datas = this.minhas().flatMap(({w}) => this.lancDe(w).map(e => e.date)).filter(Boolean).sort(), primeiro = datas[0] || U.today();
    for (let k = n - 1; k >= 0; k--){ const pp = this.perfil().periodo(base - k); if (pp.end < primeiro && k > 0) continue; const r = this.resumo(pp); out.push({rotulo: r.p.short, entradas: r.entradas, saidas: r.saidas, sobra: r.sobra}); }
    return out;
  }

  /* ---------- (v2.0.0) contas bancárias ---------- */
  /** Contas que posso usar nesta carteira: as minhas pessoais + as conjuntas desta carteira */
  contasDisponiveis(w){ return (this.S.contas || []).filter(k => !k.arquivada && (k.dono === this.eu || (w && k.carteira === w.id))); }
  /** Todas as contas que eu vejo: minhas pessoais + conjuntas das minhas carteiras */
  minhasContas(){ const ids = new Set(this.S.carteiras().map(w => w.id)); return (this.S.contas || []).filter(k => k.dono === this.eu || (k.carteira && ids.has(k.carteira))); }
  nomeConta(id){ const k = (this.S.contas || []).find(x => x.id === id); return k ? k.nome || Config.tipoConta(k.tipo) : ""; }
  /** Efeito de um lançamento na conta: entrada soma; saída, aporte e acerto diminuem (pendente não conta).
      (v2.2.0) Saque/transferência: sai da conta de origem (e.conta) e entra na de destino (e.contaDestino). */
  static efeitoConta(e, id = e.conta){
    if (Financas.pendente(e)) return 0; const v = +e.amount || 0;
    if (Financas.tipo(e) === "transfer") return (id === e.contaDestino ? v : 0) - (id === e.conta ? v : 0);
    return id === e.conta ? (Financas.tipo(e) === "income" ? v : -v) : 0;
  }
  /** (v2.2.0) Minha conta de dinheiro em espécie ("Dinheiro em mãos", bolso, bolsa…) */
  contaDinheiro(){ return (this.S.contas || []).find(k => k.dono === this.eu && k.tipo === "dinheiro" && !k.arquivada) || null; }
  static ehDinheiro(k){ return !!k && k.tipo === "dinheiro"; }
  conta(id){ return (this.S.contas || []).find(k => k.id === id) || null; }
  /** Saldo atual de uma conta (ou null se eu não a vejo) */
  saldoConta(id){ return this.saldosContas().find(x => x.conta.id === id)?.saldo ?? null; }
  /** Saldo de cada conta: saldo inicial + lançamentos de todas as carteiras que eu acompanho */
  saldosContas(){
    const contas = this.minhasContas(), mapa = new Map(contas.map(k => [k.id, {conta: k, saldo: +k.saldoInicial || 0, mov: 0}]));
    const vistas = new Set(), carteiras = [...this.minhas().map(x => x.w), ...this.S.carteiras().filter(w => w.id === this.S.wid)];
    for (const w of carteiras){ if (vistas.has(w.id)) continue; vistas.add(w.id);
      for (const e of this.lancDe(w)) for (const id of [e.conta, Financas.tipo(e) === "transfer" ? e.contaDestino : null]){
        const x = id && mapa.get(id); if (!x) continue; const ef = Consolidado.efeitoConta(e, id); if (ef){ x.saldo += ef; x.mov++; } } }
    return [...mapa.values()].sort((a, b) => (a.conta.arquivada ? 1 : 0) - (b.conta.arquivada ? 1 : 0) || String(a.conta.nome).localeCompare(String(b.conta.nome)));
  }

  /** Texto do aviso depois de salvar uma despesa ou aporte: quanto saiu do meu saldo e quanto sobra */
  avisoLancamento(doc, w){
    const mid = w?.meuLigado();
    // (V16) carteira em que eu ainda não sou ninguém: o gasto não entra no saldo geral — avisa como resolver
    if (!mid && this.eu && w && ["expense", "aporte"].includes(Financas.tipo(doc))) return {txt: `Esta carteira ainda não entra no seu saldo geral: no Início, toque em "Sou …" para dizer quem é você aqui.`, tom: "warn"};
    if (!mid || Financas.pendente(doc)) return null;
    const p = this.perfil().periodo(0); if (doc.date < p.start || doc.date > p.end) return null;
    const parte = Consolidado.parte(doc, w, mid); if (!parte) return null;
    const r = this.resumo(p), onde = this.minhas().length > 1 ? ` na carteira ${w.nome}` : "";
    const oque = Financas.tipo(doc) === "aporte" ? "Este aporte" : `Este gasto${onde}`;
    if (!r.entradas) return {txt: `${oque} tira ${U.money(parte)} do seu saldo pessoal (${U.money(r.saidas)} no mês). Lance a receita do mês (salário) para ver quanto sobra.`, tom: ""};
    let txt = `${oque} tira ${U.money(parte)} do seu saldo pessoal; ${r.sobra >= 0 ? `sobram ${U.money(r.sobra)}` : `faltam ${U.money(-r.sobra)}`} em ${p.mes || p.label}.`;
    if (r.alerta === "bad") txt += " Seu saldo pessoal ficou negativo.";
    else if (r.alerta === "warn") txt += ` Você já usou ${Math.round(r.pct)}% das suas entradas do mês.`;
    return {txt, tom: r.alerta};
  }
}
