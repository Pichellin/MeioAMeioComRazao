/* Meio a Meio com Razão — js/telas/entrada.js
   TelaEntrada: tela inicial. Sem servidor (link do claude.ai ou modo local) é só apresentação, com os campos desativados.
   Com o servidor do XAMPP (V13) vira o login:
     - "servidor": o APK ainda não sabe o endereço do servidor (ou ele não respondeu)
     - "admin":    primeiro acesso — cria o usuário administrador
     - "login":    usuário e senha
     - "conectado": já entrou neste aparelho; ENTRAR só abre o app */
"use strict";

class TelaEntrada {
  /** @param {App} app */
  constructor(app, el){ this.app = app; this.el = el; this.estado = "apresentacao"; this.msg = ""; this.ocupado = false; this.resolver = null; }
  get visivel(){ return this.el && !this.el.hidden; }
  get repo(){ return this.app.repo; }
  get form(){ return U.$("#sp-form"); }

  ligar(){
    document.body.classList.add("splash-on");
    this.form.addEventListener("submit", ev => { ev.preventDefault(); this.enviar(); });
    this.form.addEventListener("click", ev => { const b = ev.target.closest("[data-sp]"); if (b){ ev.preventDefault(); this.acao(b.dataset.sp); } });
    document.addEventListener("keydown", ev => { if (ev.key === "Enter" && this.visivel && !ev.target.closest?.("#sp-form")){ ev.preventDefault(); this.enviar(); } });
  }

  /** Decide o que mostrar. Resolve quando o app pode começar a carregar os dados. */
  async autenticar(){
    if (!this.repo.emServidor){ this.estado = "apresentacao"; this.desenhar(); return; }
    const cli = this.repo.servidor;
    if (!cli || !this.repo.estadoServidor) this.estado = "servidor";
    else if (!this.repo.estadoServidor.temUsuarios) this.estado = "admin";
    else {
      let u = null; try { u = await cli.eu(); } catch(e) { this.msg = e.message; }
      if (u){ this.estado = "conectado"; this.repo.ativarServidor(); this.desenhar(); return; }
      this.estado = "login";
    }
    this.desenhar();
    return new Promise(r => { this.resolver = r; });
  }
  /** Login concluído: liga o servidor, some a tela e deixa o app carregar */
  concluir(){ this.repo.ativarServidor(); this.esconder(); const r = this.resolver; this.resolver = null; if (r) r(); }

  /* ---------- desenho do formulário ---------- */
  static campo({id, rotulo, tipo = "text", valor = "", ph = "", icone = "user", desativado = false, extra = ""}){
    const ic = icone === "lock" ? `<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>` : icone === "server" ? `<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>` : `<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>`;
    return `<label class="sp-field" for="${id}"><span class="sp-lbl">${rotulo}${extra}</span>
      <span class="sp-input"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${ic}</svg>
      <input id="${id}" type="${tipo}" value="${U.esc(valor)}" placeholder="${U.esc(ph)}" ${desativado ? "disabled" : ""} autocomplete="off" autocapitalize="off" spellcheck="false"></span></label>`;
  }
  botao(texto){ return `<button class="sp-enter" id="sp-enter" type="submit" ${this.ocupado ? "disabled" : ""}>${this.ocupado ? "AGUARDE…" : texto}</button>`; }
  link(acao, texto){ return `<button class="sp-link" type="button" data-sp="${acao}">${texto}</button>`; }
  mensagem(){ return this.msg ? `<p class="sp-msg" role="alert">${U.esc(this.msg)}</p>` : ""; }

  desenhar(){
    const C = TelaEntrada.campo, em = `<span class="sp-soon">em breve</span>`, cli = this.repo.servidor;
    let h = "";
    if (this.estado === "apresentacao"){
      h = C({id: "sp-user", rotulo: "Usuário", ph: "pessoa001", desativado: true, extra: em}) + C({id: "sp-pass", rotulo: "Senha", tipo: "password", ph: "••••••••", icone: "lock", desativado: true, extra: em})
        + this.botao("ENTRAR") + `<p class="sp-note">${this.repo.nuvem ? "Pelo link do claude.ai o acesso é o da sua conta Claude." : "O login com usuário e senha funciona quando o app está no servidor (XAMPP)."} Por enquanto, é só entrar.</p>`;
    } else if (this.estado === "servidor"){
      h = `<p class="sp-title2">Conectar ao servidor</p>`
        + C({id: "sp-server", rotulo: "Endereço do servidor", ph: "192.168.0.10/meioameio", valor: cli?.base || U.lsGet("mam-servidor") || "", icone: "server"})
        + `<p class="sp-note">É o endereço do notebook com o XAMPP, na mesma rede Wi-Fi. Ele aparece em Ajustes › Servidor no computador.</p>`
        + this.mensagem() + this.botao("CONECTAR") + this.link("local", "Usar só neste celular, sem servidor");
    } else if (this.estado === "admin"){
      h = `<p class="sp-title2">Primeiro acesso: crie o administrador</p>`
        + C({id: "sp-nome", rotulo: "Seu nome", ph: "pessoa001"}) + C({id: "sp-user", rotulo: "Usuário", ph: "pessoa001"})
        + C({id: "sp-pass", rotulo: "Senha (mínimo 6)", tipo: "password", icone: "lock"}) + C({id: "sp-pass2", rotulo: "Repita a senha", tipo: "password", icone: "lock"})
        + this.mensagem() + this.botao("CRIAR E ENTRAR") + `<p class="sp-note">O administrador cria os usuários das outras pessoas em Ajustes.</p>`;
    } else if (this.estado === "login"){
      h = C({id: "sp-user", rotulo: "Usuário", ph: "pessoa001"}) + C({id: "sp-pass", rotulo: "Senha", tipo: "password", ph: "••••••••", icone: "lock"})
        + this.mensagem() + this.botao("ENTRAR") + (Nativo.ativo ? this.link("trocar-servidor", `Servidor: ${U.esc(cli?.base || "")} · trocar`) : "");
    } else {
      const u = cli?.usuario;
      h = `<p class="sp-title2">Olá, ${U.esc(u?.nome || "")}!</p><p class="sp-note">Conectado ao servidor como <b>${U.esc(u?.usuario || "")}</b>.</p>`
        + this.botao("ENTRAR") + this.link("sair", "Entrar com outro usuário");
    }
    // mantém o que a pessoa já digitou quando a tela é redesenhada (ex.: depois de um erro)
    const digitado = {}; this.form.querySelectorAll("input[id]").forEach(i => { if (i.value) digitado[i.id] = i.value; });
    this.form.innerHTML = h;
    for (const [id, v] of Object.entries(digitado)){ const i = this.form.querySelector("#" + id); if (i && !i.disabled && !i.value) i.value = v; }
    const f = this.form.querySelector("input:not([disabled])"); if (f && this.visivel) setTimeout(() => f.focus(), 30);
  }

  /* ---------- ações ---------- */
  valor(id){ return (U.$("#" + id)?.value || "").trim(); }
  async enviar(){
    if (this.ocupado) return;
    const cli = this.repo.servidor, tentar = async fn => { this.ocupado = true; this.msg = ""; this.desenharBotao(); try { await fn(); } catch(e){ this.msg = e.message || "Não deu certo. Tente de novo."; } finally { this.ocupado = false; if (this.visivel) this.desenhar(); } };
    if (this.estado === "apresentacao" || this.estado === "conectado") return this.esconder();
    if (this.estado === "servidor") return tentar(async () => {
      const base = ClienteServidor.normalizar(this.valor("sp-server")); if (!base) throw {message: "Informe o endereço do servidor."};
      const novo = new ClienteServidor(base), est = await novo.estado();
      U.lsSet("mam-servidor", novo.base); U.lsSet("mam-somente-local", "0");
      this.repo.servidor = novo; this.repo.estadoServidor = est;
      this.estado = est.temUsuarios ? ((await novo.eu()) ? "conectado" : "login") : "admin";
      if (this.estado === "conectado"){ this.repo.ativarServidor(); const r = this.resolver; this.resolver = null; if (r) r(); }
    });
    if (this.estado === "admin") return tentar(async () => {
      if (this.valor("sp-pass") !== this.valor("sp-pass2")) throw {message: "As duas senhas não são iguais."};
      await cli.criarAdmin(this.valor("sp-nome"), this.valor("sp-user").toLowerCase(), this.valor("sp-pass"));
      this.concluir();
    });
    if (this.estado === "login") return tentar(async () => { await cli.entrar(this.valor("sp-user").toLowerCase(), U.$("#sp-pass").value); this.concluir(); });
  }
  desenharBotao(){ const b = U.$("#sp-enter"); if (b){ b.disabled = this.ocupado; b.textContent = this.ocupado ? "AGUARDE…" : b.textContent; } }
  async acao(nome){
    if (nome === "local"){ U.lsSet("mam-somente-local", "1"); this.repo.usarLocal(); this.esconder(); const r = this.resolver; this.resolver = null; if (r) r(); this.app.banner("Os dados ficam só neste celular. Para sincronizar, use Ajustes › Servidor."); }
    else if (nome === "trocar-servidor"){ this.estado = "servidor"; this.msg = ""; this.desenhar(); }
    else if (nome === "sair"){ await this.repo.servidor?.sair(); location.reload(); }
  }
  esconder(){
    if (!this.visivel) return;
    const fim = () => { this.el.hidden = true; this.el.classList.remove("leaving"); document.body.classList.remove("splash-on"); U.$("#walletBtn")?.focus({preventScroll: true}); };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return fim();
    this.el.classList.add("leaving"); setTimeout(fim, 340);
  }
  /** compatibilidade com quem chamava entrar() */
  entrar(){ return this.esconder(); }
}
