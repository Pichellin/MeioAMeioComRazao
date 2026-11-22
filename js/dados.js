/* Meio a Meio com Razão — js/dados.js
   Camada de dados: objeto Store. Usa o banco do claude.ai (claude.use("db")) quando disponível; senão, modo local com localStorage.
   Para trocar o back-end (ex.: API PHP/MySQL), basta implementar init/sub/set/upd/del aqui. */
"use strict";

/* ================= camada de dados (nuvem via claude.db, ou local) ================= */
const Store = {
  mode: "loading", db: null, uid: null, canWrite: true,
  local: {}, listeners: [],
  async init(){
    let claudeObj = null;
    for (let i = 0; i < 20 && !claudeObj; i++){ if (window.claude && typeof window.claude.use === "function") claudeObj = window.claude; else await new Promise(r => setTimeout(r, 100)); }
    if (claudeObj){
      const timeout = new Promise(r => setTimeout(() => r(null), 10000));
      try { this.db = await Promise.race([claudeObj.use("db"), timeout]); } catch(e) { this.db = null; }
      try {
        const user = await Promise.race([claudeObj.use("user"), timeout]);
        if (user){
          try { this.uid = await user.id(); } catch(e) {}
          try { const c = await user.can("data.write"); if (c === false) this.canWrite = false; } catch(e) {}
        }
      } catch(e) {}
    }
    if (this.db){ this.mode = "cloud"; }
    else {
      this.mode = "local"; this.uid = "local";
      try { this.local = JSON.parse(lsGet("mam-local-db") || "{}") || {}; } catch(e) { this.local = {}; }
    }
  },
  persistLocal(){ lsSet("mam-local-db", JSON.stringify(this.local)); },
  colOf(p){ return p.split("/").slice(0, -1).join("/"); },
  emitLocal(col){ this.listeners.filter(l => l.col === col).forEach(l => l.cb(this.localDocs(col))); },
  localDocs(col){ return Object.entries(this.local).filter(([p]) => this.colOf(p) === col).map(([p, d]) => ({...d, id: p.split("/").pop()})); },
  sub(col, cb, onErr){
    if (this.mode === "cloud"){
      return this.db.collection(col).onSnapshot(
        snap => cb(snap.docs.map(d => ({...d.data(), id: d.id})), snap.metadata),
        e => onErr && onErr(e));
    }
    const l = {col, cb}; this.listeners.push(l);
    setTimeout(() => cb(this.localDocs(col), {fromCache:false}), 0);
    return () => { this.listeners = this.listeners.filter(x => x !== l); };
  },
  clean(data){ const o = {...data}; delete o.id; delete o._base; return JSON.parse(JSON.stringify(o)); },
  async write(fn){
    try { await fn(); return true; }
    catch(e){
      if (e && e.code === "unavailable"){ await new Promise(r => setTimeout(r, 400 + Math.random()*600)); try { await fn(); return true; } catch(e2){ e = e2; } }
      if (e && e.code === "invalid_argument"){ this.canWrite = false; render(); toast("Você não tem permissão para alterar os dados desta página.", "bad"); }
      else if (e && e.code === "quota_exceeded"){ toast("O banco de dados atingiu o limite. Exclua lançamentos antigos para continuar.", "bad"); }
      else toast("Não foi possível salvar agora. Tente de novo em instantes.", "bad");
      console.error(e); return false;
    }
  },
  set(path, data){ const body = this.clean(data);
    if (this.mode === "cloud") return this.write(() => this.db.doc(path).set(body));
    this.local[path] = body; this.persistLocal(); this.emitLocal(this.colOf(path)); return Promise.resolve(true); },
  upd(path, data){ const body = this.clean(data);
    if (this.mode === "cloud") return this.write(() => this.db.doc(path).update(body));
    this.local[path] = {...(this.local[path] || {}), ...body}; this.persistLocal(); this.emitLocal(this.colOf(path)); return Promise.resolve(true); },
  del(path){
    if (this.mode === "cloud") return this.write(() => this.db.doc(path).delete());
    delete this.local[path]; this.persistLocal(); this.emitLocal(this.colOf(path)); return Promise.resolve(true); }
};
