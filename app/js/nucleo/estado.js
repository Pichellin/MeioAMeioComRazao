/* Meio a Meio com Razão — js/nucleo/estado.js
   Estado: o que está na tela agora (carteira escolhida, aba, visão, filtros, seleção do calendário).
   Sincronizador: ouve o banco em tempo real, gera os lançamentos das recorrentes e aplica a migração. */
"use strict";

class Estado {
  constructor(){
    this.compartilhadas = []; this.privadas = [];           // Carteira[]
    this.okCompartilhadas = false; this.okPrivadas = false;
    this.wid = U.lsGet("mam-wallet");
    this.lancamentos = []; this.recorrentes = []; this.okLancamentos = false;
    this.aba = "inicio"; this.modoLista = "lista"; this.off = 0;
    this.unidade = ["dia", "semana", "mes", "ano"].includes(U.lsGet("mam-unit")) ? U.lsGet("mam-unit") : "mes";
    this.busca = ""; this.filtro = "";
    this.diasSel = new Set(); this.ancora = null; this.inicioIntervalo = null; this.modoSel = "avulso";   // seleção no calendário de Lançamentos
    this.catsAbertas = new Set();                                            // árvore de categorias em Ajustes
    this.lancPorCarteira = new Map();   // (V15) lançamentos das minhas outras carteiras (saldo pessoal)
    this.pessoas = null;                // (V15) usuários do servidor para ligar às pessoas da carteira
    this.okPerfis = false;
    this.contas = [];                   // (v2.0.0) contas bancárias que eu enxergo (pessoais e conjuntas)
  }
  get carregado(){ return this.okCompartilhadas && this.okPrivadas; }
  carteiras(){ return [...this.compartilhadas, ...this.privadas].sort((a, b) => a.criadaEm - b.criadaEm); }
  /** @returns {Carteira|null} */
  get carteira(){ return this.carteiras().find(w => w.id === this.wid) || null; }
  /** @returns {Financas|null} */
  get fin(){ const c = this.carteira; return c ? new Financas(c, this.lancamentos, this.recorrentes) : null; }
  periodo(off = this.off, unidade = this.unidade){ return this.carteira.periodo(off, unidade); }
  limparSelecao(){ this.diasSel.clear(); this.ancora = null; this.inicioIntervalo = null; }
}

class Sincronizador {
  /** @param {App} app */
  constructor(app){ this.app = app; this.cancelarCarteiras = []; this.cancelarLanc = []; this.cancelarOutras = []; this.chaveOutras = ""; this.widOuvida = null; this.gerando = false; this.migradas = new Set(); this.timer = null; }
  get S(){ return this.app.S; }
  get repo(){ return this.app.repo; }

  ouvirCarteiras(){
    this.cancelarCarteiras.forEach(u => u()); this.cancelarCarteiras = [];
    Carteira.eu = this.repo.uid; Carteira.euPorAparelho = !this.repo.emServidor;
    this.ouvirPerfis();
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { if (!this.S.okCompartilhadas) this.app.banner("Ainda não foi possível carregar os dados. Verifique a conexão; a página continua tentando."); }, 10000);
    this.cancelarCarteiras.push(this.repo.ouvir("wallets", docs => {
      this.S.compartilhadas = docs.map(d => new Carteira(d, "wallets")); this.S.okCompartilhadas = true; clearTimeout(this.timer); this.aposCarteiras();
    }, () => { this.S.okCompartilhadas = true; this.app.banner("Não foi possível ler as carteiras compartilhadas."); this.aposCarteiras(); }));
    if (this.repo.uid){
      const base = `data/users/${this.repo.uid}`;
      this.cancelarCarteiras.push(this.repo.ouvir(base, docs => {
        this.S.privadas = docs.filter(d => d.members).map(d => new Carteira(d, base)); this.S.okPrivadas = true; this.aposCarteiras();
      }, () => { this.S.okPrivadas = true; this.aposCarteiras(); }));
    } else this.S.okPrivadas = true;
  }
  /** (V15) Perfis (renda de cada pessoa) e, com servidor, a lista de usuários */
  ouvirPerfis(){
    if (!this.repo.uid) return;
    // (V16) servidor antigo (V14 ou antes) não conhece "perfis": avisa em vez de falhar
    if (this.repo.emServidor && !ClienteServidor.versaoMinima(this.repo.estadoServidor?.versao, "1.15.0")){ this.S.okPerfis = true; this.app.banner(`O servidor do XAMPP está numa versão antiga (${this.repo.estadoServidor?.versao || "?"}). Rode o copiar-para-xampp.bat da versão nova para o saldo geral funcionar.`); return; }
    this.cancelarCarteiras.push(this.repo.ouvir("perfis", docs => {
      Carteira.perfis = new Map(docs.map(d => [d.id, new Perfil(d, d.id)])); this.S.okPerfis = true; this.app.render();
    }, () => { this.S.okPerfis = true; }));
    if (this.repo.emServidor) this.atualizarPessoas();
    // (v2.0.0) contas bancárias
    this.cancelarCarteiras.push(this.repo.ouvir("contas", docs => { this.S.contas = docs; this.app.render(); }, () => {}));
  }
  /** (v3.0.0) Se as receitas de uma carteira mudaram (alguém lançou/apagou), recarrega a renda real do servidor */
  notarReceitas(wid, docs){
    this.assinaturas = this.assinaturas || new Map();
    const a = docs.filter(e => Financas.tipo(e) === "income").map(e => `${e.id}:${e.amount}:${e.date}:${e.receivedBy}`).sort().join("|");
    const antes = this.assinaturas.get(wid); this.assinaturas.set(wid, a);
    if (antes !== undefined && antes !== a) clearTimeout(this.tEntradas), this.tEntradas = setTimeout(() => this.app.carregarEntradas?.(), 400);
  }
  atualizarPessoas(){ this.repo.servidor?.pessoas().then(l => { this.S.pessoas = l; this.app.render(); }).catch(() => {}); }
  /** (V15) Ouve os lançamentos das minhas outras carteiras, para o saldo pessoal juntar tudo */
  ouvirOutras(){
    const ids = this.app.consol.minhas().map(x => x.w).filter(w => w.id !== this.S.wid);
    const chave = ids.map(w => w.caminho).sort().join("|");
    if (chave === this.chaveOutras) return;
    this.chaveOutras = chave; this.cancelarOutras.forEach(u => u()); this.cancelarOutras = [];
    const manter = new Set(ids.map(w => w.id));
    for (const k of [...this.S.lancPorCarteira.keys()]) if (!manter.has(k)) this.S.lancPorCarteira.delete(k);
    for (const w of ids) this.cancelarOutras.push(this.repo.ouvir(`${w.caminho}/expenses`, docs => { this.notarReceitas(w.id, docs); this.S.lancPorCarteira.set(w.id, docs); this.app.render(); }, () => {}));
  }
  /** (V16) Liga sozinho a pessoa da carteira que tem o mesmo nome do meu login (ex.: "pessoa001"), se ninguém ainda for "eu" nela */
  ligarPeloNome(){
    const r = this.repo, eu = r.servidor?.usuario; if (!r.emServidor || !r.podeGravar || !eu) return;
    const nomes = [eu.nome, String(eu.email || "").split("@")[0]].filter(Boolean).map(n => n.trim().toLowerCase());
    this.ligadas = this.ligadas || new Set();
    for (const w of this.S.carteiras()){
      if (this.ligadas.has(w.id) || w.meuLigado()) continue;
      this.ligadas.add(w.id);
      const cand = w.ativos().filter(m => !m.uid && nomes.includes(String(m.name || "").trim().toLowerCase()));
      if (cand.length !== 1) continue;
      const members = w.membros().map(m => m.id === cand[0].id ? {...m, uid: r.uid} : {...m});
      r.upd(w.caminho, {members});
    }
  }
  aposCarteiras(){
    this.ligarPeloNome();
    const ws = this.S.carteiras();
    if (ws.length && !ws.some(w => w.id === this.S.wid)) this.S.wid = ws[0].id;
    if (this.S.wid !== this.widOuvida) this.ouvirCarteira();
    this.ouvirOutras();
    this.migrar(this.S.carteira);
    this.app.render();
  }
  /** Ouve lançamentos e recorrentes da carteira escolhida. Se a carteira ainda não chegou do banco, tenta de novo no próximo aviso. */
  ouvirCarteira(){
    this.cancelarLanc.forEach(u => u()); this.cancelarLanc = [];
    this.S.lancamentos = []; this.S.recorrentes = []; this.S.okLancamentos = false; this.S.limparSelecao();
    const w = this.S.carteira;
    if (!w){ this.widOuvida = null; return; }
    this.widOuvida = w.id; U.lsSet("mam-wallet", w.id);
    this.cancelarLanc.push(this.repo.ouvir(`${w.caminho}/expenses`, docs => { this.notarReceitas(w.id, docs); this.S.lancamentos = docs; this.S.okLancamentos = true; this.gerarRecorrentes(); this.app.render(); },
      () => { this.S.okLancamentos = true; this.app.banner("Não foi possível ler os lançamentos desta carteira."); this.app.render(); }));
    this.cancelarLanc.push(this.repo.ouvir(`${w.caminho}/recurring`, docs => { this.S.recorrentes = docs; this.gerarRecorrentes(); this.app.render(); }));
  }
  /** Grava as ocorrências das recorrentes até hoje. Nunca sobrescreve um lançamento que já existe. */
  async gerarRecorrentes(){
    const w = this.S.carteira; if (this.gerando || !this.repo.podeGravar || !w || !this.S.okLancamentos) return;
    this.gerando = true;
    try {
      const {escritas, marcas} = this.S.fin.pendenciasRecorrentes();
      for (const x of escritas) await this.repo.set(`${w.caminho}/expenses/${x.id}`, x.doc);
      for (const rid of marcas) await this.repo.upd(`${w.caminho}/recurring/${rid}`, {generatedUntil: U.today()});
    } finally { this.gerando = false; }
  }
  async migrar(w){
    if (!w || !this.repo.podeGravar || this.migradas.has(w.id)) return; this.migradas.add(w.id);
    const p = w.patchMigracao(); if (p) await this.repo.upd(w.caminho, p);
  }
  /** Mostra um lançamento na hora, sem esperar a volta do banco; o próximo aviso do banco confirma ou corrige */
  aplicarLocal(id, doc){
    const i = this.S.lancamentos.findIndex(e => e.id === id), item = {...doc, id};
    this.S.lancamentos = i >= 0 ? this.S.lancamentos.map((e, k) => k === i ? item : e) : [...this.S.lancamentos, item];
    this.S.okLancamentos = true;
  }
  /** Coloca uma carteira recém-criada na tela antes da volta do banco */
  incluirCarteira(doc, base){
    const w = new Carteira(doc, base), lista = base === "wallets" ? "compartilhadas" : "privadas";
    if (!this.S[lista].some(x => x.id === w.id)) this.S[lista] = [...this.S[lista], w];
  }
}
