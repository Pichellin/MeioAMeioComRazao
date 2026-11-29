/* Meio a Meio com Razão — js/telas/entrada.js
   TelaEntrada: tela inicial. Sem servidor (link do claude.ai ou modo local) é só apresentação, com os campos desativados.
   Com o servidor do XAMPP vira o login. V14: o login é o E-MAIL, validado por um código de 6 números.
     - "servidor":  o APK ainda não sabe o endereço do servidor (ou ele não respondeu)
     - "admin":     primeiro acesso — nome, e-mail e senha do administrador (chega um código)
     - "validar":   digita o código que chegou para validar o e-mail (administrador do primeiro acesso)
     - "login":     e-mail e senha, com "Esqueci minha senha" e "Tenho um código"
     - "pedir":     informa o e-mail para receber um código (esqueci minha senha / convite perdido)
     - "codigo":    e-mail + código + nova senha (convite ou nova senha) — já entra
     - "conectado": já entrou neste aparelho; ENTRAR só abre o app */
"use strict";

class TelaEntrada {
  /** @param {App} app */
  constructor(app, el){ this.app = app; this.el = el; this.estado = "apresentacao"; this.msg = ""; this.info = ""; this.email = ""; this.ocupado = false; this.resolver = null; }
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
  /** Troca de etapa limpando as mensagens */
  ir(estado, {msg = "", info = ""} = {}){ this.estado = estado; this.msg = msg; this.info = info; this.desenhar(); }

  /* ---------- desenho do formulário ---------- */
  static ICONES = {
    user: `<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>`,
    lock: `<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>`,
    server: `<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>`,
    mail: `<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>`,
    key: `<circle cx="8" cy="15" r="4"/><path d="m10.8 12.2 8.2-8.2M16 7l3 3M14 9l2 2"/>`,
  };
  static campo({id, rotulo, tipo = "text", valor = "", ph = "", icone = "user", desativado = false, extra = "", attrs = ""}){
    return `<label class="sp-field" for="${id}"><span class="sp-lbl">${rotulo}${extra}</span>
      <span class="sp-input"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${TelaEntrada.ICONES[icone] || TelaEntrada.ICONES.user}</svg>
      <input id="${id}" type="${tipo}" value="${U.esc(valor)}" placeholder="${U.esc(ph)}" ${desativado ? "disabled" : ""} autocomplete="off" autocapitalize="off" spellcheck="false" ${attrs}></span></label>`;
  }
  static campoEmail(valor = "", desativado = false, extra = ""){ return TelaEntrada.campo({id: "sp-email", rotulo: "E-mail", tipo: "email", ph: "pessoa001@email.com", icone: "mail", valor, desativado, extra, attrs: 'inputmode="email"'}); }
  static campoCodigo(){ return TelaEntrada.campo({id: "sp-codigo", rotulo: "Código recebido por e-mail", ph: "000000", icone: "key", attrs: 'inputmode="numeric" maxlength="7" autocomplete="one-time-code" class="sp-code"'}); }
  botao(texto){ return `<button class="sp-enter" id="sp-enter" type="submit" ${this.ocupado ? "disabled" : ""}>${this.ocupado ? "AGUARDE…" : texto}</button>`; }
  link(acao, texto){ return `<button class="sp-link" type="button" data-sp="${acao}">${texto}</button>`; }
  links(...l){ return `<div class="sp-links">${l.join("")}</div>`; }
  mensagem(){ return (this.info ? `<p class="sp-info" role="status">${U.esc(this.info)}</p>` : "") + (this.msg ? `<p class="sp-msg" role="alert">${U.esc(this.msg)}</p>` : ""); }

  desenhar(){
    const C = TelaEntrada.campo, E = TelaEntrada.campoEmail, em = `<span class="sp-soon">em breve</span>`, cli = this.repo.servidor;
    const senha = (id, rotulo) => C({id, rotulo, tipo: "password", icone: "lock", attrs: 'autocomplete="new-password"'});
    let h = "";
    if (this.estado === "apresentacao"){
      h = E("", true, em) + C({id: "sp-pass", rotulo: "Senha", tipo: "password", ph: "••••••••", icone: "lock", desativado: true, extra: em})
        + this.botao("ENTRAR") + `<p class="sp-note">${this.repo.nuvem ? "Pelo link do claude.ai o acesso é o da sua conta Claude." : "O login com e-mail e senha funciona quando o app está no servidor (XAMPP)."} Por enquanto, é só entrar.</p>`;
    } else if (this.estado === "servidor"){
      h = `<p class="sp-title2">Conectar ao servidor</p>`
        + C({id: "sp-server", rotulo: "Endereço do servidor", ph: "192.168.0.10/meioameio", valor: cli?.base || U.lsGet("mam-servidor") || "", icone: "server"})
        + `<p class="sp-note">É o endereço do notebook com o XAMPP, na mesma rede Wi-Fi. Ele aparece em Ajustes › Servidor no computador.</p>`
        + this.mensagem() + this.botao("CONECTAR") + this.link("local", "Usar só neste celular, sem servidor");
    } else if (this.estado === "admin"){
      h = `<p class="sp-title2">Primeiro acesso: crie o administrador</p>`
        + C({id: "sp-nome", rotulo: "Seu nome", ph: "pessoa001"}) + E(this.email)
        + senha("sp-pass", "Senha (mínimo 6)") + senha("sp-pass2", "Repita a senha")
        + this.mensagem() + this.botao("CRIAR E ENVIAR CÓDIGO")
        + `<p class="sp-note">Vamos mandar um código de 6 números para o e-mail. O acesso só é liberado depois de confirmar.${this.avisoSimulado()}</p>`;
    } else if (this.estado === "validar"){
      h = `<p class="sp-title2">Confirme seu e-mail</p>` + E(this.email, true) + TelaEntrada.campoCodigo()
        + this.mensagem() + this.botao("CONFIRMAR E ENTRAR")
        + this.links(this.link("reenviar", "Reenviar código"), this.link("voltar", "Voltar"));
    } else if (this.estado === "login"){
      h = E(this.email) + C({id: "sp-pass", rotulo: "Senha", tipo: "password", ph: "••••••••", icone: "lock", attrs: 'autocomplete="current-password"'})
        + this.mensagem() + this.botao("ENTRAR")
        + this.links(this.link("esqueci", "Esqueci minha senha"), this.link("tenho-codigo", "Tenho um código (convite)"))
        + (Nativo.ativo ? this.link("trocar-servidor", `Servidor: ${U.esc(cli?.base || "")} · trocar`) : "");
    } else if (this.estado === "pedir"){
      h = `<p class="sp-title2">Receber um código</p>` + E(this.email)
        + `<p class="sp-note">Serve para criar uma senha nova ou para receber de novo o convite.${this.avisoSimulado()}</p>`
        + this.mensagem() + this.botao("ENVIAR CÓDIGO")
        + this.links(this.link("tenho-codigo", "Já tenho o código"), this.link("voltar", "Voltar"));
    } else if (this.estado === "codigo"){
      h = `<p class="sp-title2">Criar senha com o código</p>` + E(this.email) + TelaEntrada.campoCodigo()
        + senha("sp-pass", "Nova senha (mínimo 6)") + senha("sp-pass2", "Repita a senha")
        + this.mensagem() + this.botao("CRIAR SENHA E ENTRAR")
        + this.links(this.link("reenviar", "Reenviar código"), this.link("voltar", "Voltar"));
    } else {
      const u = cli?.usuario;
      h = `<p class="sp-title2">Olá, ${U.esc(u?.nome || "")}!</p><p class="sp-note">Conectado ao servidor como <b>${U.esc(u?.email || u?.usuario || "")}</b>.</p>`
        + this.botao("ENTRAR") + this.link("sair", "Entrar com outro e-mail");
    }
    // mantém o que a pessoa já digitou quando a tela é redesenhada (ex.: depois de um erro)
    const digitado = {}; this.form.querySelectorAll("input[id]").forEach(i => { if (i.value && !i.disabled) digitado[i.id] = i.value; });
    this.form.innerHTML = h;
    for (const [id, v] of Object.entries(digitado)){ const i = this.form.querySelector("#" + id); if (i && !i.disabled && !i.value) i.value = v; }
    const f = this.form.querySelector("input:not([disabled]):placeholder-shown") || this.form.querySelector("input:not([disabled])");
    if (f && this.visivel) setTimeout(() => f.focus(), 30);
  }
  avisoSimulado(){ return this.repo.estadoServidor?.email === "simulado" ? " (Servidor em modo simulado: o código fica no arquivo api/privado/emails.log do notebook.)" : ""; }

  /* ---------- ações ---------- */
  valor(id){ return (U.$("#" + id)?.value || "").trim(); }
  /** E-mail digitado (ou o da etapa anterior), já conferido */
  emailDigitado(){
    const v = ClienteServidor.email(U.$("#sp-email")?.disabled ? this.email : this.valor("sp-email"));
    if (!v) throw {message: "Informe o e-mail."};
    if (!ClienteServidor.emailValido(v)) throw {message: "E-mail inválido. Confira se está no formato nome@provedor.com."};
    this.email = v; return v;
  }
  codigoDigitado(){ const c = this.valor("sp-codigo").replace(/\D/g, ""); if (c.length !== 6) throw {message: "O código tem 6 números."}; return c; }
  senhasIguais(){ const a = U.$("#sp-pass").value, b = U.$("#sp-pass2").value; if (a.length < 6) throw {message: "A senha precisa ter pelo menos 6 caracteres."}; if (a !== b) throw {message: "As duas senhas não são iguais."}; return a; }
  /** Erros com "motivo" levam para a etapa certa */
  desviar(e){
    if (e.motivo === "validar"){ this.estado = "validar"; this.info = ""; }
    else if (e.motivo === "convite"){ this.estado = "codigo"; this.info = ""; this.info = "Você recebeu um convite: digite o código de 6 números que chegou no seu e-mail e crie a sua senha."; throw {silencioso: true}; }
    else if (e.motivo === "sem_codigo" && this.estado === "codigo"){ this.estado = "pedir"; }
    throw e;
  }
  async enviar(){
    if (this.ocupado) return;
    const cli = this.repo.servidor, tentar = async fn => { this.ocupado = true; this.msg = ""; this.desenharBotao(); try { await fn(); } catch(e){ this.msg = e.silencioso ? "" : (e.message || "Não deu certo. Tente de novo."); } finally { this.ocupado = false; if (this.visivel) this.desenhar(); } };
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
      const nome = this.valor("sp-nome"); if (!nome) throw {message: "Informe o seu nome."};
      const email = this.emailDigitado(), senha = this.senhasIguais();
      const r = await cli.criarAdmin(nome, email, senha);
      if (this.repo.estadoServidor) this.repo.estadoServidor.temUsuarios = true;
      this.estado = "validar"; this.info = r.mensagem || "Enviamos um código para o seu e-mail.";
    });
    if (this.estado === "validar") return tentar(async () => {
      try { await cli.confirmarEmail(this.email, this.codigoDigitado()); } catch(e){ this.desviar(e); }
      this.concluir();
    });
    if (this.estado === "login") return tentar(async () => {
      const email = this.emailDigitado();
      try { await cli.entrar(email, U.$("#sp-pass").value); } catch(e){ this.desviar(e); }
      this.concluir();
    });
    if (this.estado === "pedir") return tentar(async () => {
      const r = await cli.enviarCodigo(this.emailDigitado());
      this.estado = "codigo"; this.info = r.mensagem || "Se o e-mail estiver cadastrado, um código foi enviado.";
    });
    if (this.estado === "codigo") return tentar(async () => {
      const email = this.emailDigitado(), codigo = this.codigoDigitado(), senha = this.senhasIguais();
      try { await cli.definirSenha(email, codigo, senha); } catch(e){ this.desviar(e); }
      this.concluir();
    });
  }
  desenharBotao(){ const b = U.$("#sp-enter"); if (b){ b.disabled = this.ocupado; b.textContent = this.ocupado ? "AGUARDE…" : b.textContent; } }
  /** Guarda o e-mail digitado antes de mudar de etapa */
  lembrarEmail(){ const i = U.$("#sp-email"); if (i && !i.disabled && i.value.trim()) this.email = ClienteServidor.email(i.value); }
  async acao(nome){
    this.lembrarEmail();
    if (nome === "local"){ U.lsSet("mam-somente-local", "1"); this.repo.usarLocal(); this.esconder(); const r = this.resolver; this.resolver = null; if (r) r(); this.app.banner("Os dados ficam só neste celular. Para sincronizar, use Ajustes › Servidor."); }
    else if (nome === "trocar-servidor") this.ir("servidor");
    else if (nome === "esqueci") this.ir("pedir");
    else if (nome === "tenho-codigo") this.ir("codigo");
    else if (nome === "voltar") this.ir("login");
    else if (nome === "reenviar"){
      if (this.ocupado) return;
      this.ocupado = true; this.msg = ""; this.info = "";
      try { this.emailDigitado(); const r = await this.repo.servidor.enviarCodigo(this.email); this.info = r.mensagem || "Código reenviado."; }
      catch(e){ this.msg = e.message || "Não deu certo. Tente de novo."; }
      finally { this.ocupado = false; this.desenhar(); }
    }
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
