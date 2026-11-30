/* Meio a Meio com Razão — js/formularios/janelas.js
   Janelas menores (todas com html() e acoes()): dia, categoria, projeto, renda, lista de carteiras e nova carteira. */
"use strict";

class JanelaBase {
  constructor(app){ this.app = app; }
  get S(){ return this.app.S; }
  get c(){ return this.S.carteira; }
  get fin(){ return this.S.fin; }
  acoes(){ return {}; }
  digitou(){} mudou(){} enter(){}
}

/** Transações de um dia (aberta pelo calendário do Início) */
class JanelaDia extends JanelaBase {
  constructor(app, dia){ super(app); this.dia = dia; }
  html(){
    const c = this.c, d = this.dia, l = this.S.lancamentos.filter(e => e.date === d).concat(this.fin.previstos({start: d, end: d})).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    const ef = Financas.efetivos(l), desp = Financas.soma(ef.filter(x => Financas.tipo(x) === "expense")), rec = Financas.soma(ef.filter(x => Financas.tipo(x) === "income"));
    return Janela.cabecalho(U.dayLabel(d))
      + `<div class="tiles">${Indicador.html({titulo: "Receitas", valor: U.money(rec), tom: "c-good"})}${Indicador.html({titulo: "Despesas", valor: U.money(desp), tom: "c-bad"})}</div>`
      + Card.html({estilo: "padding-top:4px", corpo: l.length ? ItemLancamento.lista(c, l) : Vazio.html("Nada lançado neste dia.")})
      + (this.app.repo.podeGravar ? Botao.html({texto: "Lançar neste dia", acao: "addon", tom: "primary"}) : "");
  }
  acoes(){ return {addon: () => this.app.novoLancamento("expense", {date: this.dia})}; }
}

/** Uma categoria no período: subcategorias e lançamentos */
class JanelaCategoria extends JanelaBase {
  constructor(app, id){ super(app); this.id = id; }
  html(){
    const c = this.c, fin = this.fin, p = this.S.periodo(), k = c.cat(this.id);
    const lista = Financas.efetivos(Financas.noPeriodo(p, [...fin.despesas(), ...fin.aportes()])), meus = fin.naCategoria(lista, this.id);
    const filhas = c.filhas(this.id).map(f => ({f, v: Financas.soma(fin.naCategoria(lista, f.id))})).filter(x => x.v > 0).sort((a, b) => b.v - a.v);
    return Janela.cabecalho(U.esc(k.path))
      + Card.html({corpo: `<div class="sub">${U.esc(p.label)} · ${Config.grupo(k.group).name}</div><div class="big num">${U.money(Financas.soma(meus))}</div>`})
      + (filhas.length ? Card.html({titulo: "Subcategorias", corpo: filhas.map(x => `<button class="kv grp-cat" data-act="catsheet" data-id="${U.esc(x.f.id)}"><span>${U.esc(x.f.name)}${c.filhas(x.f.id).length ? " ›" : ""}</span><span class="num">${U.money(x.v)}</span></button>`).join("")}) : "")
      + Card.html({estilo: "padding-top:4px", corpo: meus.length ? ItemLancamento.lista(c, meus.sort((a, b) => b.date.localeCompare(a.date))) : Vazio.html("Nada nesta categoria no período.")});
  }
  acoes(){ return {catsheet: el => this.app.janela.abrir(new JanelaCategoria(this.app, el.dataset.id))}; }
}

/** Um projeto: total, por categoria, por pessoa e lançamentos */
class JanelaProjeto extends JanelaBase {
  constructor(app, id){ super(app); this.id = id; }
  html(){
    const c = this.c, fin = this.fin, pr = c.projeto(this.id); if (!pr) return Janela.cabecalho("Projeto") + Vazio.html("Projeto não encontrado.");
    const l = Financas.efetivos(fin.despesas()).filter(e => e.project === this.id).sort((a, b) => b.date.localeCompare(a.date)), tot = Financas.soma(l);
    const porCat = c.raizes().map(r => ({r, v: Financas.soma(fin.naCategoria(l, r.id))})).filter(x => x.v > 0).sort((a, b) => b.v - a.v);
    return Janela.cabecalho(U.esc(pr.name))
      + Card.html({corpo: `<div class="sub">Total do projeto${pr.archived ? " (concluído)" : ""}</div><div class="big num">${U.money(tot)}</div>${l.length ? `<div class="sub">${U.shortDate(l[l.length - 1].date)} a ${U.shortDate(l[0].date)} · ${l.length} lançamento${l.length === 1 ? "" : "s"}</div>` : ""}`})
      + (porCat.length ? Card.html({titulo: "Por categoria", corpo: porCat.map(x => Linha.html(`<span class="row">${Ponto.html(x.r.color || "#5d6b7a")}${U.esc(x.r.name)}</span>`, `${U.money(x.v)} · ${Math.round(x.v / tot * 100)}%`)).join("")}) : "")
      + (c.multi && l.length ? Card.html({titulo: "Por pessoa", corpo: c.ativos().map(m => Linha.html(U.esc(m.name), `<span class="sub">pagou ${U.money(Financas.soma(l.filter(e => e.paidBy === m.id)))} · parte ${U.money(Financas.consumo(l, m.id))}</span>`)).join("")}) : "")
      + Card.html({estilo: "padding-top:4px", corpo: l.length ? ItemLancamento.lista(c, l) : Vazio.html("Nenhum lançamento com este projeto ainda.")});
  }
}

/** Renda mensal por pessoa e dia de início do mês financeiro */
class JanelaRenda extends JanelaBase {
  html(){
    const c = this.c, ms = c.ativos();
    return Janela.cabecalho("Renda e mês financeiro")
      + `<div class="sub">As metas são percentuais da renda, então sem esse número elas não têm base. Se o salário cai no dia 5, ajuste o dia de início do mês para 5.</div>`
      + ms.map((m, i) => {
        // (V15) a minha renda vai para o meu perfil (vale para todas as carteiras); quem já tem renda no perfil não precisa digitar
        const eu = m.id === c.meuLigado() && this.app.repo.uid, pf = m.uid && Carteira.perfis.get(m.uid);
        if (pf && pf.renda() > 0) return Linha.html(`Renda ${ms.length > 1 ? "de " + U.esc(m.name) : ""}`, `<b>${U.money(pf.renda())}</b> <span class="sub">do perfil</span>`);
        return Campo.texto({rotulo: eu ? "Sua renda mensal (R$) — fica no seu perfil e vale para todas as carteiras" : `Renda mensal ${ms.length > 1 ? "de " + U.esc(m.name) : ""} (R$)`, id: `su-${m.id}`, valor: U.fmtInput(m.income || ""), placeholder: "Ex.: 5.000,00", modo: "decimal", classe: "num", attrs: `data-suinc="${U.esc(m.id)}"${eu ? ' data-supf="1"' : ""}${i === 0 ? " autofocus" : ""}`});
      }).join("")
      + Campo.select({rotulo: "O mês financeiro começa no dia", id: "su-start", opcoes: Campo.DIAS_DO_MES, valor: c.diaInicio})
      + `<div class="err" id="su-err"></div>` + Botao.html({texto: "Salvar", acao: "setupsave", tom: "primary"});
  }
  acoes(){
    return {setupsave: async () => {
      const renda = {}; let ruim = false, minha = null;
      U.$$("[data-suinc]").forEach(i => { const n = i.value.trim() ? U.parseMoney(i.value) : 0; if (isNaN(n) || n < 0) ruim = true; if (i.dataset.supf) minha = n || 0; else renda[i.dataset.suinc] = n || 0; });
      if (ruim){ U.$("#su-err").textContent = "Confira os valores: use só números, como 5.000,00."; return; }
      if (minha !== null && !(await this.app.salvarPerfil({salario: minha}))) return;
      const members = this.c.membros().map(m => (m.id in renda ? {...m, income: renda[m.id]} : {...m}));
      if (await this.app.repo.upd(this.c.caminho, {members, monthStart: +U.$("#su-start").value})){ this.app.janela.fechar(); this.app.aviso.mostrar("Renda e início do mês salvos."); }
    }};
  }
}

/** Lista de carteiras para trocar */
class JanelaCarteiras extends JanelaBase {
  html(){
    return Janela.cabecalho("Suas carteiras") + `<div class="list">${this.S.carteiras().map(w => `<button class="item" data-act="pickwallet" data-id="${U.esc(w.id)}">
      <span class="avatar" style="background:${U.esc(w.membros()[0]?.color || "#1f63d6")}">${U.esc(w.nome.slice(0, 1).toUpperCase())}</span>
      <span class="grow"><div class="item-title">${U.esc(w.nome)}</div><div class="sub">${Config.TIPOS[w.tipo] || ""}${w.privada ? " · privada" : ""} · ${w.ativos().map(m => U.esc(m.name)).join(", ")}</div></span>
      ${w.id === this.S.wid ? Pill.html("atual") : ""}</button>`).join("")}</div>`
      + (this.app.repo.podeGravar ? Botao.html({texto: "Nova carteira", acao: "newwallet", tom: "primary"}) : "");
  }
  acoes(){ return {pickwallet: el => { this.S.wid = el.dataset.id; this.S.off = 0; this.S.limparSelecao(); this.app.janela.fechar(); this.app.sync.aposCarteiras(); }}; }
}

/** Criar carteira: individual, casal ou grupo; compartilhada ou privada */
class FormNovaCarteira extends JanelaBase {
  constructor(app){ super(app); this.tipo = "casal"; this.nome = ""; this.nomes = []; this.uids = []; this.privada = false; this.erro = ""; }
  /** (V15) Com servidor: escolher o login de cada pessoa (a primeira é você) */
  loginDe(i){
    const r = this.app.repo, ps = this.S.pessoas || []; if (!r.emServidor || !ps.length) return "";
    if (i === 0) return `<div class="member-link" style="margin-left:4px"><span>Login: você (${U.esc(r.servidor?.usuario?.email || "")})</span></div>`;
    const usados = new Set([r.uid, ...this.uids.filter((u, k) => u && k !== i)]);
    const ops = [["", "— sem login —"], ...ps.filter(p => !usados.has(p.id)).map(p => [p.id, `${p.nome} (${p.email})`])];
    return `<div class="member-link" style="margin-left:4px"><span>Login:</span>${Campo.select({opcoes: ops, valor: this.uids[i] || "", attrs: `data-nwuid="${i}" aria-label="Login da pessoa ${i + 1}"`})}</div>`;
  }
  html(){
    const n = this.tipo === "individual" ? 1 : this.tipo === "casal" ? 2 : Math.max(3, this.nomes.length);
    while (this.nomes.length < n) this.nomes.push(""); this.nomes.length = n;
    const ex = this.tipo === "grupo" ? "Ex.: pessoa001, pessoa002 & pessoa003" : this.tipo === "casal" ? "Ex.: pessoa001 & pessoa002" : "Ex.: Minhas contas";
    return Janela.cabecalho("Nova carteira")
      + Seg.html({acao: "nwtype", opcoes: Object.entries(Config.TIPOS), valor: this.tipo})
      + Campo.texto({rotulo: "Nome da carteira", id: "nw-name", valor: this.nome, placeholder: ex, max: 40, attrs: "autofocus"})
      + Campo.rotulo(this.tipo === "individual" ? "Seu nome" : "Pessoas", this.nomes.map((x, i) => Campo.texto({valor: x, placeholder: i === 0 ? "Ex.: pessoa001 (você)" : "Ex.: " + U.pnum(i + 1), max: 24, attrs: `data-nwname="${i}"`}) + this.loginDe(i)).join(""))
      + (this.tipo === "grupo" && n < 12 ? Botao.html({texto: "+ mais uma pessoa", acao: "nwmore", tam: "sm"}) : "")
      + ((this.app.repo.nuvem || this.app.repo.emServidor) && this.app.repo.uid ? Campo.check({id: "nw-priv", marcado: this.privada, texto: "Privada: só eu vejo esta carteira"}) : "")
      + (this.erro ? `<div class="err">${U.esc(this.erro)}</div>` : "")
      + Botao.html({texto: "Criar carteira", acao: "nwsave", tom: "primary"});
  }
  acoes(){
    const re = () => this.app.janela.desenhar();
    return {
      nwtype: el => { this.tipo = el.dataset.v; this.privada = this.tipo === "individual" && (this.app.repo.nuvem || this.app.repo.emServidor); re(); },
      nwmore: () => { this.nomes.push(""); re(); },
      nwsave: () => this.criar(),
    };
  }
  digitou(t){ if (t.id === "nw-name") this.nome = t.value; else if (t.dataset.nwname != null) this.nomes[+t.dataset.nwname] = t.value; }
  mudou(t){
    if (t.id === "nw-priv") this.privada = t.checked;
    if (t.dataset.nwuid != null){
      const i = +t.dataset.nwuid, p = (this.S.pessoas || []).find(x => x.id === t.value); this.uids[i] = t.value;
      if (p && !(this.nomes[i] || "").trim()) this.nomes[i] = p.nome;
      this.app.janela.desenhar();
    }
  }
  async criar(){
    const app = this.app, nomes = this.nomes.map(s => s.trim()).filter(Boolean);
    if (!this.nome.trim()){ this.erro = "Dê um nome à carteira."; return app.janela.desenhar(); }
    if (!nomes.length || (this.tipo !== "individual" && nomes.length < 2)){ this.erro = this.tipo === "individual" ? "Informe seu nome." : "Informe pelo menos duas pessoas."; return app.janela.desenhar(); }
    const id = U.uid(), base = this.privada && app.repo.uid ? `data/users/${app.repo.uid}` : "wallets", doc = Carteira.nova({nome: this.nome.trim(), tipo: this.tipo, nomes, eu: app.repo.uid});
    // (V15) logins escolhidos para as outras pessoas (a primeira já é você)
    const cheios = this.nomes.map((n, i) => ({n: n.trim(), u: this.uids[i]})).filter(x => x.n);
    cheios.forEach((x, i) => { if (i > 0 && x.u && doc.members[i]) doc.members[i].uid = x.u; });
    if (!(await app.repo.set(`${base}/${id}`, doc))) return;
    app.sync.incluirCarteira({...doc, id}, base);   // aparece na hora, sem esperar o banco
    this.S.wid = id; U.lsSet("mam-wallet", id); U.lsSet(`mam-me-${id}`, doc.members[0].id);
    app.janela.fechar(); this.S.aba = "inicio"; location.hash = "inicio"; app.sync.aposCarteiras(); app.aviso.mostrar("Carteira criada.");
  }
}
