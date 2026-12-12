/* Meio a Meio com Razão — js/telas/gestao.js  (v3.2.0)
   TelaGestao: página "Contas e categorias" (#gestao), aberta pelos Ajustes e pelo "Ver contas" do Início/Eu.
   Aba Contas bancárias: total, contas pessoais, conjuntas e arquivadas; toque numa conta para editar; + Nova conta.
   Aba Categorias: um pote por vez (6 potes ou do meu jeito) com as subcategorias em árvore.
   Os campos gravam ao sair deles (mesmo jeito dos Ajustes); as linhas de categoria e as ações vêm de TelaAjustes. */
"use strict";

class TelaGestao extends Tela {
  constructor(app){ super(app); this.aba = "contas"; this.grupo = ""; this.aberta = null; }
  get ajustes(){ return this.app.telas.ajustes; }
  /** Abre a página já na aba pedida (contas ou categorias) */
  abrir(aba = "contas"){ this.aba = aba; this.aberta = null; if (location.hash === "#gestao"){ this.S.aba = "gestao"; this.app.render(); } else location.hash = "gestao"; window.scrollTo({top: 0}); }

  html(){
    const abas = this.app.repo.uid ? [["contas", "Contas bancárias"], ["categorias", "Categorias"]] : [["categorias", "Categorias"]];
    if (!this.app.repo.uid) this.aba = "categorias";
    let h = `<div class="gestao-topo"><button type="button" class="icon-btn" data-act="gvoltar" aria-label="Voltar para Ajustes">‹</button><h2>Contas e categorias</h2></div>`;
    h += Seg.html({acao: "gaba", opcoes: abas, valor: this.aba, classe: "gestao-abas"});
    return h + (this.aba === "contas" ? this.htmlContas() : this.htmlCategorias());
  }

  /* ---------- contas bancárias ---------- */
  htmlContas(){
    const k = this.app.consol, todas = k.minhasContas(), saldos = new Map(k.saldosContas().map(x => [x.conta.id, x]));
    const ativas = todas.filter(x => !x.arquivada), arq = todas.filter(x => x.arquivada);
    const total = ativas.reduce((t, x) => t + (saldos.get(x.id)?.saldo || 0), 0);
    let h = `<section class="card gestao-total"><div><div class="sub">Total nas suas contas</div><div class="big num">${U.money(total)}</div></div>
      <div class="sub" style="text-align:right">${ativas.length} ativa${ativas.length === 1 ? "" : "s"}${arq.length ? `<br>${arq.length} arquivada${arq.length === 1 ? "" : "s"}` : ""}</div></section>`;
    const grupos = [["Pessoais (só você vê)", ativas.filter(x => !x.carteira)]];
    for (const w of this.S.carteiras()){ const l = ativas.filter(x => x.carteira === w.id); if (l.length) grupos.push([`Conjuntas · ${w.nome}`, l]); }
    if (arq.length) grupos.push(["Arquivadas", arq]);
    h += grupos.filter(([, l]) => l.length).map(([t, l]) => `<div class="gestao-grupo"><span class="gestao-rot">${U.esc(t)}</span><section class="card gestao-lista">${l.map(ct => this.linhaConta(ct, saldos.get(ct.id))).join("")}</section></div>`).join("");
    if (!todas.length) h += Card.html({corpo: Vazio.html("Nenhuma conta ainda. Cadastre de onde o dinheiro sai e para onde entra.")});
    h += `<button type="button" class="btn-tracejado" data-act="gnovaconta">+ Nova conta</button>`;
    h += `<div class="hint">Saldo = saldo inicial + entradas − saídas da conta em todas as carteiras. Conta com lançamentos é arquivada, nunca apagada.</div>`;
    return h;
  }
  linhaConta(ct, x){
    const k = this.app.consol, padrao = k.perfil().d.contaPadrao === ct.id, aberta = this.aberta === ct.id, sd = x?.saldo || 0, din = Consolidado.ehDinheiro(ct);
    const sub = [Config.tipoConta(ct.tipo), ct.banco && ct.banco !== ct.nome ? ct.banco : "", ct.compe ? `banco ${ct.compe}` : "", `${x?.mov || 0} lançamento${x?.mov === 1 ? "" : "s"}`].filter(Boolean).map(U.esc).join(" · ");
    let h = `<button type="button" class="gestao-conta${aberta ? " on" : ""}" data-act="gconta" data-id="${U.esc(ct.id)}" aria-expanded="${aberta}">${FormLancamento.avatarConta(ct)}
      <span class="grow"><span class="nm"><b class="ellipsis">${U.esc(ct.nome || Config.tipoConta(ct.tipo))}</b>${padrao ? Pill.html("padrão") : ""}</span><span class="sub">${sub}</span></span>
      <b class="num ${sd < 0 ? "c-bad" : ""}">${U.money(sd)}</b></button>`;
    if (!aberta) return h;
    const id = U.esc(ct.id), dono = ct.carteira ? `conjunta · ${U.esc(this.S.carteiras().find(w => w.id === ct.carteira)?.nome || "carteira")}` : "pessoal";
    h += `<div class="gestao-edita">
      ${Campo.texto({rotulo: "Nome", valor: ct.nome || "", max: 40, attrs: `data-ctnome="${id}"`})}
      ${din ? "" : Campo.rotulo("Tipo", `<div class="chips">${Config.TIPOS_CONTA.filter(t => t[0] !== "dinheiro").map(([t, n]) => `<button type="button" class="chip ${ct.tipo === t ? "on" : ""}" data-act="gctipo" data-id="${id}" data-v="${t}">${U.esc(n)}</button>`).join("")}</div>`)}
      <div class="grid2">${din ? "<span></span>" : Campo.texto({rotulo: "Banco", valor: ct.banco || "", max: 40, attrs: `data-ctbanco="${id}"`})}${Campo.texto({rotulo: "Saldo inicial", valor: U.fmtInput(ct.saldoInicial || 0), modo: "decimal", classe: "num", attrs: `data-ctini="${id}"`})}</div>
      <div class="sub">${dono} · ${x?.mov || 0} lançamento${x?.mov === 1 ? "" : "s"} usam esta conta</div>
      <div class="row" style="gap:8px;flex-wrap:wrap">${ct.arquivada ? "" : Botao.html({texto: ct.tipo === "cartao" ? "⇆ Pagar fatura" : "⇆ Transferir", acao: "cttransf", tam: "sm", tom: "primary", dados: {id: ct.id}, titulo: "Abre o lançamento de transferência com esta conta"})}
        ${ct.arquivada || padrao || din ? "" : Botao.html({texto: "Tornar padrão", acao: "ctpadrao", tam: "sm", dados: {id: ct.id}, titulo: "Vem escolhida nos lançamentos novos"})}
        ${din ? "" : Botao.html({texto: ct.arquivada ? "Reativar" : "Arquivar", acao: "ctarq", tam: "sm", dados: {id: ct.id}})}
        ${Botao.html({texto: "Fechar", acao: "gconta", tam: "sm", tom: "primary", dados: {id: ct.id}})}</div></div>`;
    return h;
  }

  /* ---------- categorias ---------- */
  htmlCategorias(){
    const c = this.c, aj = this.ajustes, pct = c.percentuais();
    const potes = c.potes(); if (!potes.some(x => x.id === this.grupo)) this.grupo = potes[0].id;   // (v3.4.0) um botão por pote do modelo da carteira
    let h = `<div class="gestao-grupos${potes.length > 3 ? " muitos" : ""}">${potes.map(g => `<button type="button" class="${this.grupo === g.id ? "on" : ""}" data-act="gcatg" data-v="${U.esc(g.id)}" style="--g:${g.color}">
      <b>${U.esc(g.short || g.name)}</b><span>${pct[g.id]}%</span></button>`).join("")}</div>`;
    const g = c.pote(this.grupo), raizes = c.raizes().filter(r => c.poteDaRaiz(r) === g.id);
    const pctMeta = c.modoMeta() === "percent";
    h += Card.html({corpo: Campo.rotulo("Metas opcionais por categoria em", Seg.html({acao: "bmode", opcoes: [["percent", "% da renda"], ["valor", "Valor (R$)"]], valor: c.modoMeta(), desativado: !this.pode}))
      + (pctMeta ? "" : Campo.texto({rotulo: "Limite mensal total (R$)", id: "s-budget", valor: U.fmtInput(c.d.budgetTotal || ""), placeholder: "Sem limite", modo: "decimal", classe: "num", desativado: !this.pode}))});
    h += Card.html({titulo: `${U.esc(g.name)} · ${raizes.filter(r => !r.archived).length} categoria${raizes.length === 1 ? "" : "s"}`, corpo:
      `<div class="sub">Até ${Config.MAX_NIVEL_CAT} níveis, por exemplo Transporte › Carro › Combustível. <b>▸</b> abre as subcategorias, <b>+ Sub</b> cria uma nova. Categoria com lançamentos é arquivada, não apagada.${g.guardar ? " Pote de guardar: as categorias dele aparecem no tipo Aporte." : ""}</div>
      ${raizes.map(r => aj.linhaCat(c, r, 0)).join("") || `<div class="sub">Nenhuma categoria neste grupo.</div>`}
      ${this.pode ? `<div class="row">${Campo.texto({id: `newCat-${g.id}`, placeholder: `Nova categoria em ${g.name}`, max: 30})}${Botao.html({texto: "Adicionar", acao: "addcat", dados: {g: g.id}})}</div>` : ""}`});
    h += `<div class="hint">As categorias valem para a carteira <b>${U.esc(c.nome)}</b>. O campo ao lado do nome é a meta opcional da categoria.</div>`;
    return h;
  }

  acoes(){
    const app = this.app;
    return {
      gaba: el => { this.aba = el.dataset.v; this.aberta = null; app.render(); },
      gcatg: el => { this.grupo = el.dataset.v; app.render(); },
      // (v3.5.1) Transferir a partir da conta: cartão abre "Pagar fatura"; dinheiro abre "Depósito"; banco sai dela
      cttransf: el => { const ct = app.consol.conta(el.dataset.id); if (!ct) return;
        if (!app.S.carteira) return app.aviso.mostrar("Abra uma carteira para lançar a transferência.", "warn");
        const x = ct.tipo === "cartao" ? {modo: "fatura", contaDestino: ct.id, conta: ""} : Consolidado.ehDinheiro(ct) ? {modo: "deposito"} : {modo: "entre", conta: ct.id, contaDestino: ""};
        app.novoLancamento("transfer", x); },
      gconta: el => { this.aberta = this.aberta === el.dataset.id ? null : el.dataset.id; app.render(); },
      gctipo: async el => { const id = el.dataset.id, t = el.dataset.v;
        if (await app.repo.upd(`contas/${id}`, {tipo: t})){ this.S.contas = (this.S.contas || []).map(x => x.id === id ? {...x, tipo: t} : x); app.render(); } },
      gnovaconta: () => app.janela.abrir(new JanelaNovaConta(app)),
      gvoltar: () => { location.hash = "ajustes"; },
      irgestao: el => this.abrir(el.dataset.v || "contas"),
    };
  }
  /** Campos que gravam ao sair: banco e saldo inicial aqui; o resto (nome da conta, categorias) é dos Ajustes */
  mudou(t){
    const app = this.app, d = t.dataset, v = t.value;
    const local = (id, patch) => { this.S.contas = (this.S.contas || []).map(x => x.id === id ? {...x, ...patch} : x); };
    if (d.ctbanco){ const achou = v.trim() ? Instituicoes.porNome(v.trim()) : null, patch = {banco: achou?.nome || v.trim() || null, compe: achou?.compe || null};   /* o código COMPE acompanha o banco */ return app.repo.upd(`contas/${d.ctbanco}`, patch).then(ok => { if (ok){ local(d.ctbanco, patch); app.render(); } }); }
    if (d.ctini){ const n = v.trim() ? U.parseMoney(v) : 0; if (isNaN(n)){ app.aviso.mostrar("Saldo inválido. Use números, como 1.250,00 (negativo com -).", "bad"); return true; }
      return app.repo.upd(`contas/${d.ctini}`, {saldoInicial: n}).then(ok => { if (ok){ local(d.ctini, {saldoInicial: n}); app.render(); app.aviso.mostrar("Saldo inicial atualizado."); } }); }
    if (d.ctnome != null && v.trim()){ local(d.ctnome, {nome: v.trim()}); }
    return this.ajustes.mudou(t);
  }
}
