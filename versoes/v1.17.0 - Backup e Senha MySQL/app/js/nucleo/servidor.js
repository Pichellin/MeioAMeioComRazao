/* Meio a Meio com Razão — js/nucleo/servidor.js
   Conexão com o servidor próprio (PHP + MySQL no XAMPP).
   ClienteServidor: chamadas à API (login por e-mail + código, usuários e documentos).
   BancoServidor: mesma interface de BancoLocal/BancoNuvem (ouvir, gravar, atualizar, apagar);
   busca as mudanças a cada 4 segundos (15 s com o app em segundo plano) e logo após cada gravação. */
"use strict";

class ClienteServidor {
  /** @param {string} base endereço onde o app está no XAMPP, ex.: http://192.168.0.10/meioameio */
  constructor(base){ this.base = ClienteServidor.normalizar(base); this.token = U.lsGet("mam-token") || ""; this.usuario = null; }
  static normalizar(u){ u = String(u || "").trim(); if (u && !/^https?:\/\//i.test(u)) u = "http://" + u; return u.replace(/\/+$/, "").replace(/\/api(\/index\.php)?$/i, ""); }
  /** Quando o app é aberto pelo próprio XAMPP, a API fica na mesma pasta */
  static baseDaPagina(){ if (!/^https?:$/.test(location.protocol)) return null; return location.href.replace(/[#?].*$/, "").replace(/\/[^/]*$/, ""); }
  get url(){ return this.base + "/api/index.php"; }

  /** Chama a API. Erros viram {code, message}: unavailable (sem conexão), unauthenticated (login), forbidden, invalid_argument */
  async chamar(acao, dados = {}, {tempo = 12000} = {}){
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), tempo);
    let r;
    try {
      r = await fetch(this.url, {method: "POST", signal: ctl.signal, cache: "no-store",
        headers: {"Content-Type": "application/json", ...(this.token ? {"X-Token": this.token} : {})}, body: JSON.stringify({acao, ...dados})});
    } catch(e){ throw {code: "unavailable", message: "Sem conexão com o servidor. Confira o Wi-Fi e se o XAMPP (Apache e MySQL) está ligado."}; }
    finally { clearTimeout(t); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw {code: r.status === 401 ? "unauthenticated" : r.status === 403 ? "forbidden" : (r.status >= 500 && r.status !== 502) ? "unavailable" : "invalid_argument", status: r.status, motivo: j.motivo || "", message: j.erro || `Erro ${r.status} no servidor.`};
    return j;
  }
  estado(){ return this.chamar("estado", {}, {tempo: 4000}); }
  guardar(r){ this.token = r.token; this.usuario = r.usuario; U.lsSet("mam-token", r.token); return r.usuario; }
  esquecer(){ this.token = ""; this.usuario = null; U.lsSet("mam-token", ""); }
  /** Confere o login guardado neste aparelho. null se não houver ou tiver expirado. */
  async eu(){
    if (!this.token) return null;
    try { this.usuario = (await this.chamar("eu")).usuario; return this.usuario; }
    catch(e){ if (e.code === "unauthenticated") this.esquecer(); if (e.code === "unavailable") throw e; return null; }
  }
  /* V14: o login é o e-mail, validado por um código de 6 números que chega por e-mail */
  static email(v){ return String(v || "").trim().toLowerCase(); }
  /** Confere o formato do e-mail antes de chamar o servidor (o servidor confere de novo) */
  static emailValido(v){ return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(String(v || "").trim()); }
  async entrar(email, senha){ return this.guardar(await this.chamar("entrar", {email: ClienteServidor.email(email), senha})); }
  /** Primeiro acesso: cria o admin; o servidor manda o código e responde {pendente, mensagem} (ainda sem login) */
  criarAdmin(nome, email, senha){ return this.chamar("criarAdmin", {nome, email: ClienteServidor.email(email), senha}, {tempo: 30000}); }
  async confirmarEmail(email, codigo){ return this.guardar(await this.chamar("confirmarEmail", {email: ClienteServidor.email(email), codigo})); }
  /** Convite ou "esqueci minha senha": manda um código para o e-mail */
  enviarCodigo(email){ return this.chamar("enviarCodigo", {email: ClienteServidor.email(email)}, {tempo: 30000}); }
  async definirSenha(email, codigo, senha){ return this.guardar(await this.chamar("definirSenha", {email: ClienteServidor.email(email), codigo, senha})); }
  async sair(){ try { await this.chamar("sair"); } catch(e) {} this.esquecer(); }
  trocarSenha(atual, nova){ return this.chamar("trocarSenha", {atual, nova}); }
  async usuarios(){ return (await this.chamar("usuarios")).usuarios; }
  /** (V15) Pessoas com login ativo: [{id, nome, email}] — para ligar cada pessoa da carteira ao seu usuário */
  async pessoas(){ return (await this.chamar("pessoas")).pessoas || []; }
  /** Admin: {nome, email, admin} — a pessoa recebe o convite com o código e cria a própria senha */
  criarUsuario(dados){ return this.chamar("criarUsuario", {...dados, email: ClienteServidor.email(dados.email)}, {tempo: 30000}); }
  /** Admin: reenvia o convite (pendente) ou manda código de nova senha (ativo) */
  reenviarUsuario(id){ return this.chamar("reenviarUsuario", {id}, {tempo: 30000}); }
  /** (v1.17.0) Admin: backups guardados no servidor, fazer um agora e baixar um antigo */
  backups(){ return this.chamar("backups"); }
  backupAgora(){ return this.chamar("backupAgora", {}, {tempo: 60000}); }
  baixarBackup(nome){ return this.chamar("baixarBackup", {nome}, {tempo: 60000}); }
  /** (v1.17.0) Versão do servidor como números comparáveis: "V16" → [1,16,0]; "1.17.0" → [1,16,1] */
  static versao(v){
    const s = String(v || "").trim(), m = s.match(/^V(\d+)$/i);
    if (m) return [1, +m[1], 0];
    const p = s.replace(/^v/i, "").split(/[.-]/).slice(0, 3).map(x => parseInt(x) || 0);
    while (p.length < 3) p.push(0); return p;
  }
  /** a >= b, comparando [major, minor, patch] */
  static versaoMinima(v, minima){ const a = ClienteServidor.versao(v), b = ClienteServidor.versao(minima); for (let i = 0; i < 3; i++){ if (a[i] !== b[i]) return a[i] > b[i]; } return true; }
  /** Admin: remove um cadastro ainda não ativado */
  removerUsuario(id){ return this.chamar("removerUsuario", {id}); }
}

class BancoServidor {
  /** @param {ClienteServidor} cli */
  constructor(cli){
    this.cli = cli; this.colecoes = new Map(); this.timer = null; this.ocupado = false; this.pendente = false; this.falhas = 0;
    this.aoSessaoExpirar = () => {}; this.aoMudarConexao = () => {};
    document.addEventListener("visibilitychange", () => { if (!document.hidden) this.agendar(0); });
  }
  ouvir(col, cb, erro){
    let c = this.colecoes.get(col);
    if (!c){ c = {ouvintes: new Set(), docs: new Map(), desde: 0, ok: false}; this.colecoes.set(col, c); }
    const o = {cb, erro}; c.ouvintes.add(o);
    if (c.ok) setTimeout(() => cb([...c.docs.values()]), 0);
    this.agendar(0);
    return () => { c.ouvintes.delete(o); if (!c.ouvintes.size) this.colecoes.delete(col); };
  }
  /** Marca a próxima busca; se já houver uma marcada para antes, mantém a mais cedo */
  agendar(ms){
    const quando = Date.now() + ms;
    if (this.timer && this.quando <= quando) return;
    clearTimeout(this.timer); this.quando = quando;
    this.timer = setTimeout(() => { this.timer = null; this.sincronizar(); }, ms);
  }
  /** Busca o que mudou em todas as coleções ouvidas, num único pedido */
  async sincronizar(){
    if (this.ocupado){ this.pendente = true; return; }
    if (!this.colecoes.size) return;
    this.ocupado = true; const avisos = [];
    try {
      const pedido = {}; for (const [col, c] of this.colecoes) pedido[col] = c.desde;
      const r = await this.cli.chamar("mudancas", {colecoes: pedido});
      for (const [col, lista] of Object.entries(r.colecoes || {})){
        const c = this.colecoes.get(col); if (!c) continue;
        let mudou = !c.ok;
        for (const d of lista){
          if (d.apagado){ if (c.docs.delete(d.id)) mudou = true; continue; }
          const novo = {...d.dados, id: d.id}, velho = c.docs.get(d.id);
          if (!velho || JSON.stringify(velho) !== JSON.stringify(novo)){ c.docs.set(d.id, novo); mudou = true; }
        }
        c.desde = r.agora; c.ok = true;
        if (mudou) avisos.push([c, [...c.docs.values()]]);
      }
      // (V16) uma coleção recusada pelo servidor não derruba as outras
      for (const [col, msg] of Object.entries(r.erros || {})){ const c = this.colecoes.get(col); if (c && !c.recusada){ c.recusada = true; c.ouvintes.forEach(o => o.erro && o.erro({code: "forbidden", message: msg})); } }
      if (this.falhas){ this.falhas = 0; this.aoMudarConexao(true); }
    } catch(e){
      if (e.code === "unauthenticated"){ this.ocupado = false; return this.aoSessaoExpirar(); }
      this.falhas++; if (this.falhas === 1) this.aoMudarConexao(false);
    } finally { this.ocupado = false; }
    // (V16) avisa a tela fora do try: um erro ao desenhar não pode virar "sem conexão" nem parar a sincronização
    for (const [c, docs] of avisos) c.ouvintes.forEach(o => { try { o.cb(docs); } catch(e){ console.error(e); setTimeout(() => { throw e; }, 0); } });
    this.agendar(this.pendente ? 0 : document.hidden ? 15000 : 4000); this.pendente = false;
  }
  async gravar(p, d){ await this.cli.chamar("gravar", {caminho: p, dados: d}); this.agendar(30); }
  async atualizar(p, d){ await this.cli.chamar("atualizar", {caminho: p, dados: d}); this.agendar(30); }
  async apagar(p){ await this.cli.chamar("apagar", {caminho: p}); this.agendar(30); }
}
