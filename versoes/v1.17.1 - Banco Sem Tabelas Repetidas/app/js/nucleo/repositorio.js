/* Meio a Meio com Razão — js/nucleo/repositorio.js
   Camada de dados em POO. Repositorio escolhe o backend:
     - BancoNuvem: banco do claude.ai (claude.use("db")), compartilhado entre as pessoas do link
     - BancoServidor: servidor próprio no XAMPP (PHP + MySQL), com login — ver js/nucleo/servidor.js (V13)
     - BancoLocal: localStorage do navegador ou do celular (sem servidor)
   Para trocar por uma API própria (PHP/MySQL), crie outra classe com a mesma interface:
     ouvir(colecao, aoReceber, aoErrar) → cancelar | gravar(caminho, dados) | atualizar(caminho, dados) | apagar(caminho) */
"use strict";

class BancoLocal {
  constructor(){
    this.docs = {}; this.ouvintes = [];
    try { this.docs = JSON.parse(U.lsGet("mam-local-db") || "{}") || {}; } catch(e) { this.docs = {}; }
  }
  static colecaoDe(caminho){ return caminho.split("/").slice(0, -1).join("/"); }
  persistir(){ U.lsSet("mam-local-db", JSON.stringify(this.docs)); }
  listar(col){ return Object.entries(this.docs).filter(([p]) => BancoLocal.colecaoDe(p) === col).map(([p, d]) => ({...d, id: p.split("/").pop()})); }
  avisar(col){ this.ouvintes.filter(o => o.col === col).forEach(o => o.cb(this.listar(col))); }
  ouvir(col, cb){
    const o = {col, cb}; this.ouvintes.push(o);
    setTimeout(() => cb(this.listar(col)), 0);
    return () => { this.ouvintes = this.ouvintes.filter(x => x !== o); };
  }
  async gravar(caminho, dados){ this.docs[caminho] = dados; this.persistir(); this.avisar(BancoLocal.colecaoDe(caminho)); }
  async atualizar(caminho, dados){ this.docs[caminho] = {...(this.docs[caminho] || {}), ...dados}; this.persistir(); this.avisar(BancoLocal.colecaoDe(caminho)); }
  async apagar(caminho){ delete this.docs[caminho]; this.persistir(); this.avisar(BancoLocal.colecaoDe(caminho)); }
}

class BancoNuvem {
  constructor(db){ this.db = db; }
  ouvir(col, cb, erro){
    return this.db.collection(col).onSnapshot(snap => cb(snap.docs.map(d => ({...d.data(), id: d.id})), snap.metadata), e => erro && erro(e));
  }
  gravar(caminho, dados){ return this.db.doc(caminho).set(dados); }
  atualizar(caminho, dados){ return this.db.doc(caminho).update(dados); }
  apagar(caminho){ return this.db.doc(caminho).delete(); }
}

class Repositorio {
  constructor(){
    this.modo = "carregando"; this.uid = null; this.podeGravar = true; this.banco = null;
    this.servidor = null; this.estadoServidor = null;   // (V13) ClienteServidor e resposta de "estado"
    /* ganchos que o App preenche */
    this.aoPerderPermissao = () => {}; this.aoErrar = () => {}; this.aoSessaoExpirar = () => {}; this.aoMudarConexao = () => {};
  }
  get nuvem(){ return this.modo === "nuvem"; }
  get emServidor(){ return this.modo === "servidor"; }

  async iniciar(){
    let cl = null;
    for (let i = 0; i < 20 && !cl && !Nativo.ativo; i++){ if (window.claude && typeof window.claude.use === "function") cl = window.claude; else await new Promise(r => setTimeout(r, 100)); }
    let db = null;
    if (cl){
      const limite = new Promise(r => setTimeout(() => r(null), 10000));
      try { db = await Promise.race([cl.use("db"), limite]); } catch(e) { db = null; }
      try {
        const user = await Promise.race([cl.use("user"), limite]);
        if (user){
          try { this.uid = await user.id(); } catch(e) {}
          try { if (await user.can("data.write") === false) this.podeGravar = false; } catch(e) {}
        }
      } catch(e) {}
    }
    if (db){ this.modo = "nuvem"; this.banco = new BancoNuvem(db); return; }
    // (V13) Servidor próprio: mesma pasta do XAMPP (navegador) ou endereço salvo (APK)
    const base = Nativo.ativo ? U.lsGet("mam-servidor") : ClienteServidor.baseDaPagina();
    if (base){
      const cli = new ClienteServidor(base);
      try { this.estadoServidor = await cli.estado(); this.modo = "servidor"; this.servidor = cli; return; } catch(e) {}
    }
    if (Nativo.ativo && U.lsGet("mam-somente-local") !== "1"){ this.modo = "servidor"; this.servidor = base ? new ClienteServidor(base) : null; return; }   // o APK pede o endereço do servidor
    this.usarLocal();
  }
  usarLocal(){ this.modo = "local"; this.uid = "local"; this.banco = new BancoLocal(); }
  /** Depois do login: passa a ler e gravar no servidor */
  ativarServidor(){
    this.banco = new BancoServidor(this.servidor); this.uid = this.servidor.usuario.id; this.podeGravar = true;
    this.banco.aoSessaoExpirar = () => this.aoSessaoExpirar();
    this.banco.aoMudarConexao = ok => this.aoMudarConexao(ok);
  }

  /** Remove campos só de tela (id, _base) e qualquer undefined antes de gravar */
  static limpar(d){ const o = {...d}; delete o.id; delete o._base; return JSON.parse(JSON.stringify(o)); }

  /** Executa uma escrita com uma nova tentativa em falha passageira. Retorna true/false, nunca lança. */
  async escrever(fn){
    try { await fn(); return true; }
    catch(e){
      if (e?.code === "unavailable"){ await new Promise(r => setTimeout(r, 400 + Math.random() * 600)); try { await fn(); return true; } catch(e2){ e = e2; } }
      if (this.emServidor){
        if (e?.code === "unauthenticated") this.aoSessaoExpirar();
        else this.aoErrar(e?.message || "Não foi possível salvar no servidor.");
        console.error(e); return false;
      }
      if (e?.code === "invalid_argument"){ this.podeGravar = false; this.aoPerderPermissao(); }
      else if (e?.code === "quota_exceeded") this.aoErrar("O banco de dados atingiu o limite. Exclua lançamentos antigos para continuar.");
      else this.aoErrar("Não foi possível salvar agora. Tente de novo em instantes.");
      console.error(e); return false;
    }
  }
  ouvir(col, cb, erro){ return this.banco.ouvir(col, cb, erro); }
  set(caminho, dados){ const b = Repositorio.limpar(dados); return this.escrever(() => this.banco.gravar(caminho, b)); }
  upd(caminho, dados){ const b = Repositorio.limpar(dados); return this.escrever(() => this.banco.atualizar(caminho, b)); }
  del(caminho){ return this.escrever(() => this.banco.apagar(caminho)); }
}
