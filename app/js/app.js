/* Meio a Meio com Razão — js/app.js
   App: liga tudo. Cria o Repositorio, o Estado, o Sincronizador, as telas e as janelas; desenha a tela atual;
   recebe os cliques (data-act) e encaminha para quem trata: janela aberta → ações gerais → tela atual.
   A tela inicial/login (TelaEntrada) fica em js/telas/entrada.js. Carregar este arquivo por último. */
"use strict";

class App {
  constructor(){
    this.repo = new Repositorio();
    this.S = new Estado();
    this.sync = new Sincronizador(this);
    this.consol = new Consolidado(this);   // (V15) saldo pessoal juntando todas as carteiras
    Carteira.lancDe = w => this.consol.lancDe(w);   // (v3.0.0) renda real de quem não tem login vem das receitas da carteira
    this.aviso = new Aviso(U.$("#toast"));
    // (v3.1.2) tema claro/escuro real; no Automático segue o sistema. Os gráficos (Chart.js) leem as cores ao desenhar: redesenha.
    this.tema = new Tema(() => { if (this.S.carregado && (this.S.aba === "graficos" || this.S.aba === "ajustes")) this.render(); });
    this.janela = new Janela(U.$("#scrim"), U.$("#sheet"));
    this.entrada = new TelaEntrada(this, U.$("#splash"));
    this.telas = {inicio: new TelaInicio(this), lancamentos: new TelaLancamentos(this), graficos: new TelaGraficos(this), ajustes: new TelaAjustes(this), minhas: new TelaMinhas(this), planejar: new TelaPlanejar(this),
      gestao: new TelaGestao(this)};   // (v3.2.0) Contas e categorias
    this.semConta = {total: 0, porCarteira: {}};   // (v3.2.0) lançamentos meus sem conta, contados no servidor
    this.abasModernas = U.$(".tabs-inner")?.innerHTML || "";
    this.armados = {}; this.renderPendente = false;
    this.repo.aoPerderPermissao = () => { this.render(); this.aviso.mostrar("Você não tem permissão para alterar os dados desta página.", "bad"); };
    this.repo.aoErrar = msg => this.aviso.mostrar(msg, "bad");
    this.repo.aoSessaoExpirar = () => { this.aviso.mostrar("Sua sessão expirou. Entre de novo.", "bad"); this.repo.servidor?.esquecer(); setTimeout(() => location.reload(), 1500); };
    this.repo.aoMudarConexao = ok => { this.banner(ok ? "" : "Sem conexão com o servidor. O que você lançar agora não será salvo; confira o Wi-Fi e o XAMPP."); this.render(); };
  }
  static ABAS = ["inicio", "lancamentos", "minhas", "graficos", "ajustes", "planejar", "gestao"];
  /** (v3.2.0) Abas que gravam ao sair do campo (não redesenhar enquanto a pessoa digita) */
  static ABAS_FORM = ["ajustes", "gestao"];
  get tela(){ return this.telas[this.S.aba]; }

  async iniciar(){
    this.aplicarTema(); this.entrada.ligar(); this.ligarEventos(); Nativo.ligarVoltar(this);
    const h = location.hash.replace("#", ""); if (App.ABAS.includes(h)) this.S.aba = h;
    await this.repo.iniciar();
    await this.entrada.autenticar();   // (V13) com servidor: espera o login
    if (this.repo.modo === "local") this.banner(Nativo.ativo ? "Os dados ficam só neste celular por enquanto. A sincronização entre pessoas chega com o servidor próprio." : "Modo local: os dados ficam só neste navegador. Abra pelo link do claude.ai para sincronizar entre pessoas.");
    else if (!this.repo.podeGravar) this.banner("Você pode ver, mas não lançar. Peça ao dono acesso de Colaborador.");
    this.sync.ouvirCarteiras(); this.render();
    // (v3.0.0) renda real: totais das receitas lançadas de cada pessoa (inclusive de carteiras que eu não vejo)
    this.carregarEntradas(); this.carregarSemConta(); setInterval(() => { this.carregarEntradas(); this.carregarSemConta(); }, 60000);
    // (v2.2.0) o que a atualização fez com os lançamentos antigos (aviso uma vez só no Início)
    if (this.repo.emServidor && !U.lsGet("mam-mig220")) this.repo.servidor?.chamar("migracao").then(r => { this.mig220 = r; this.render(); }).catch(() => {});
    LeitorFrase.obterIA(this.repo).then(ia => { LeitorFrase.pronta = !!ia; if (this.janela.atual instanceof FormLancamento) this.janela.desenhar(); });
  }

  /** (v3.0.0) Busca no servidor as receitas lançadas por pessoa e dia (base das metas e da "com Razão %") */
  async carregarEntradas(){
    if (!this.repo.emServidor || !this.repo.servidor?.token) return;
    try {
      const r = await this.repo.servidor.chamar("entradasReais"), m = new Map((r.usuarios || []).map(u => [u, []]));
      for (const x of r.entradas || []) (m.get(x.u) || m.set(x.u, []).get(x.u)).push({d: x.d, v: +x.v || 0});
      const antes = JSON.stringify([...Carteira.entradas]), depois = JSON.stringify([...m]);
      Carteira.entradas = m; if (antes !== depois && this.S.carregado) this.render();
    } catch(e) {}
  }

  /** (v3.2.0) Varredura no banco: quantos lançamentos MEUS estão sem conta (o aviso vermelho só aparece se houver) */
  async carregarSemConta(){
    if (!this.repo.emServidor || !this.repo.servidor?.token) return;
    try {
      const r = await this.repo.servidor.chamar("semConta"), novo = {total: +r.total || 0, porCarteira: r.porCarteira || {}};
      const mudou = JSON.stringify(novo) !== JSON.stringify(this.semConta); this.semConta = novo;
      if (mudou && this.S.carregado && !App.ABAS_FORM.includes(this.S.aba)) this.render();
    } catch(e) {}
  }
  /** (v3.3.0) Aviso do dia da renda (Início e Eu): "Hoje é dia de renda" ou "Faltam N dias". Some quando a receita é lançada. */
  avisoRenda(){
    if (!this.repo.uid || !this.repo.podeGravar) return "";
    const hoje = U.today(), lista = this.consol.rendasParaAvisar(hoje).filter(x => U.lsGet(`mam-renda-adiada-${x.renda.id}-${x.data}`) !== hoje);
    if (!lista.length) return "";
    const x = lista[0], dias = U.daysBetween(hoje, x.data), quando = U.pd(x.data).toLocaleDateString("pt-BR", {day: "2-digit", month: "short", weekday: "short"});
    const valor = x.valor ? U.money(x.valor) : "", dados = {id: x.renda.id, data: x.data};
    if (dias > 0) return `<div class="aviso-renda futuro"><span class="ic" aria-hidden="true">${dias}</span><span class="grow"><b>Falta${dias > 1 ? "m" : ""} ${dias} dia${dias > 1 ? "s" : ""} para a renda</b>
      <span>${U.esc(x.renda.nome)}${valor ? " " + valor : ""} previsto para ${U.esc(quando)}</span></span></div>`;
    return `<div class="aviso-renda"><div class="row" style="gap:12px"><span class="ic" aria-hidden="true">${U.pd(x.data).getDate()}</span><span class="grow"><b>${dias === 0 ? "Hoje é dia de renda" : `A renda estava prevista para ${U.esc(quando)}`}</b>
      <span>${U.esc(x.renda.nome)}${valor ? " " + valor : ""} · ${U.esc(x.renda.texto)}</span></span></div>
      <div class="row" style="gap:8px">${Botao.html({texto: "Caiu · lançar receita", acao: "rendalancar", dados, classe: "grow"})}${Botao.html({texto: "Ainda não caiu", acao: "rendaadiar", dados, classe: "grow"})}</div></div>`;
  }
  /** (v3.3.0) Quanto da renda prevista ainda não caiu no período (aparece separado: não entra na sobra nem nas metas) */
  previstoNo(p){ return this.repo.uid && p?.unit === "mes" ? RendaPrevista.falta(this.consol.rendasPrevistas(p.start, p.end)) : 0; }
  /** Aviso vermelho "N lançamentos sem conta" (Início e Eu). Some quando a varredura não acha nenhum. */
  avisoSemConta(){
    const n = this.semConta.total; if (!n || !this.repo.uid) return "";
    return `<button type="button" class="aviso-semconta" data-act="versemconta"><span class="ic" aria-hidden="true">!</span>
      <span class="grow"><b>${n} lançamento${n > 1 ? "s" : ""} sem conta</b><span>encontrado${n > 1 ? "s" : ""} no banco · só os seus</span></span><b>Revisar ›</b></button>`;
  }

  /* ================= desenho ================= */
  banner(msg){ U.$("#banner").textContent = msg || ""; }
  aplicarTema(){ this.tema.aplicar(); document.body.classList.toggle("simples", this.simples); this.aplicarClassico(); }
  /** (v3.2.0) Modo clássico: a barra de abas antiga (Início · Lançamentos · Minhas finanças · Gráficos · Ajustes) e a paleta azul */
  get classico(){ return U.lsGet("mam-classico") === "1"; }
  mudarClassico(liga){ U.lsSet("mam-classico", liga ? "1" : "0"); this.aplicarTema(); this.render(); this.aviso.mostrar(liga ? "Modo clássico ligado: abas e cores antigas." : "Modo clássico desligado."); }
  aplicarClassico(){
    const c = this.classico, box = U.$(".tabs-inner"); document.documentElement.toggleAttribute("data-classico", c); document.body.classList.toggle("classico", c);
    if (!box) return;
    const ic = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="${d}"/></svg>`;
    const html = c ? [["inicio", "Início", "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"], ["lancamentos", "Lançamentos", "M4 6h16M4 12h16M4 18h10"],
      ["minhas", "Minhas finanças", "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"], ["graficos", "Gráficos", "M5 20V10M12 20V4M19 20v-7"],
      ["ajustes", "Ajustes", "M4 7h10M18 7h2M4 17h4M12 17h8M14 4v6M8 14v6"]].map(([t, n, d]) => `<a href="#${t}" data-tab="${t}">${ic(d)}${n}</a>`).join("") : this.abasModernas;
    if (box.innerHTML !== html) box.innerHTML = html;
  }
  /** (v2.1.0) Modo simples (padrão) mostra só o essencial; o completo mostra tudo. Escolha guardada neste aparelho. */
  get simples(){ return (U.lsGet("mam-modo") || "simples") !== "completo"; }
  mudarModo(modo){ U.lsSet("mam-modo", modo); this.aplicarTema(); this.render(); this.aviso.mostrar(modo === "completo" ? "Modo completo: tudo à mostra." : "Modo simples: só o essencial."); }
  /** (v2.1.1) No modo completo, botão no fim da tela para voltar ao simples (Ajustes já tem a chave no topo) */
  rodapeModo(){
    if (this.simples || this.S.aba === "ajustes") return "";
    return `<div class="row rodape-modo" style="justify-content:center;margin:10px 0 14px">${Botao.html({texto: "Voltar ao modo simples", acao: "modo", tam: "sm", dados: {v: "simples"}})}</div>`;
  }
  render(){
    const S = this.S, v = U.$("#view");
    // não redesenha Ajustes enquanto a pessoa digita num campo (redesenha ao sair dele)
    if (App.ABAS_FORM.includes(S.aba) && v.contains(document.activeElement) && document.activeElement.matches("input,select")){ this.renderPendente = true; return; }
    this.renderPendente = false;
    if (S.aba !== "graficos") this.telas.graficos.limpar();
    // (v3.1.0) "Eu · tudo junto" faz parte do Início; Ajustes abre pela engrenagem
    const aba = this.classico ? (S.aba === "gestao" ? "ajustes" : S.aba === "planejar" ? "graficos" : S.aba) : (S.aba === "minhas" ? "inicio" : S.aba);   // (v3.2.0) clássico
    U.$$(".tabs a").forEach(a => a.classList.toggle("on", a.dataset.tab === aba));
    U.$("#gearBtn")?.classList.toggle("on", S.aba === "ajustes" || S.aba === "gestao");
    this.desenharVisao();
    U.$("#unitSeg").innerHTML = Seg.html({acao: "unit", opcoes: Object.entries(Config.UNIDADES), valor: S.unidade}).replace(/^<div[^>]*>|<\/div>$/g, "");
    U.$("#unitSeg").hidden = S.aba === "ajustes" || S.aba === "minhas" || S.aba === "gestao";
    const sinc = U.$("#syncState"), r = this.repo;
    const offline = r.emServidor && r.banco?.falhas > 0;
    sinc.textContent = r.nuvem ? (r.podeGravar ? "sincronizado" : "somente leitura") : r.emServidor ? (offline ? "sem conexão" : "servidor") : r.modo === "local" ? "modo local" : "carregando…";
    sinc.className = "pill " + ((r.nuvem && r.podeGravar) || (r.emServidor && !offline) ? "" : offline ? "bad" : "muted");
    const c = S.carteira;
    U.$("#fab").hidden = !c || !r.podeGravar;
    if (!S.carregado) return;
    if (!c){
      U.$("#walletName").textContent = "Meio a Meio"; U.$("#walletType").textContent = ""; U.$("#monthLabel").textContent = "";
      v.innerHTML = this.boasVindas(); return;
    }
    U.$("#walletName").textContent = c.nome;
    U.$("#walletType").textContent = (Config.TIPOS[c.tipo] || "Carteira") + (c.privada ? " · privada" : "");
    const p = S.aba === "minhas" ? this.consol.periodoDaTela() : S.periodo(); U.$("#monthLabel").textContent = p.label;
    v.innerHTML = this.tela.html(p) + this.rodapeModo();
    this.tela.depois(p);
  }
  /** (v3.1.0) Seletor no topo: "Eu · tudo junto" (quando a pessoa tem login) e uma pílula para cada carteira */
  desenharVisao(){
    const S = this.S, box = U.$("#visaoChips"); if (!box) return;
    const eu = S.aba === "minhas", itens = [];
    if (this.repo.uid) itens.push(`<button class="chip ${eu ? "on" : ""}" role="tab" aria-selected="${eu}" data-act="visao" data-v="eu">Eu · tudo junto</button>`);
    for (const w of S.carteiras()) itens.push(`<button class="chip ${!eu && w.id === S.wid ? "on" : ""}" role="tab" aria-selected="${!eu && w.id === S.wid}" data-act="visao" data-v="${U.esc(w.id)}">${U.esc(w.nome)}</button>`);
    const html = itens.join(""); if (box.innerHTML !== html) box.innerHTML = html;
  }
  boasVindas(){
    return Card.html({classe: "welcome", corpo: `${Pill.html("Bem-vindo")}<h2 class="big">Organize as contas sozinho, a dois ou em grupo.</h2>
      <p class="sub">Crie uma carteira, convide quem divide as despesas com você e registre cada gasto em segundos. A divisão pode ser meio a meio ou na razão que vocês combinarem, como 60:40.</p>
      ${this.repo.podeGravar ? Botao.html({texto: "Criar minha primeira carteira", acao: "newwallet", tom: "primary"}) : `<p class="sub">Você está só visualizando esta página. Peça ao dono para te dar acesso de Colaborador.</p>`}`});
  }

  /* ================= gravações usadas por várias telas ================= */
  async salvarCarteira(patch){ const c = this.S.carteira; if (!c || !this.repo.podeGravar) return false; return this.repo.upd(c.caminho, patch); }
  patchMembros(fn){ const ms = this.S.carteira.membros().map(m => ({...m})); fn(ms); return this.salvarCarteira({members: ms}); }
  patchCats(fn){ const cs = this.S.carteira.cats().map(x => ({...x})); fn(cs); return this.salvarCarteira({categories: cs}); }
  /** (V15) Grava o meu perfil (renda vale para todas as carteiras). Mostra na hora, sem esperar o banco. */
  async salvarPerfil(patch){
    const uid = this.repo.uid; if (!uid) return false;
    const atual = Carteira.perfis.get(uid)?.d || {}, nome = this.repo.servidor?.usuario?.nome;
    const doc = {...atual, ...patch, ...(nome ? {nome} : {}), atualizado: Date.now()}; delete doc.id;
    const ok = await this.repo.set(Perfil.caminho(uid), doc);
    if (ok){ Carteira.perfis = new Map(Carteira.perfis); Carteira.perfis.set(uid, new Perfil(doc, uid)); this.render(); }
    return ok;
  }
  /** (V15) Liga uma pessoa da carteira atual a um login (uid). "" desliga. Um login só pode estar em uma pessoa da carteira. */
  ligarMembro(mid, uid){
    return this.patchMembros(ms => { for (const m of ms){ if (uid && m.uid === uid && m.id !== mid) delete m.uid; if (m.id === mid){ if (uid) m.uid = uid; else delete m.uid; } } });
  }
  /** Cria projeto e devolve o id */
  async novoProjeto(nome){
    const c = this.S.carteira, id = U.uid(), cor = Config.CORES[(c.projetos().length + 3) % Config.CORES.length];
    await this.salvarCarteira({projects: [...c.projetos().map(p => ({...p})), {id, name: nome, color: cor}]});
    return id;
  }
  /** "Paguei": a data do lançamento vira a data do pagamento e o vencimento fica guardado */
  async pagarConta(id, virtual){
    const c = this.S.carteira;
    if (virtual){
      const b = this.S.fin.contasAVencer().find(x => x.id === id); if (!b) return;
      const doc = {...b, paid: true, date: U.today()}; delete doc.virtualBill;
      if (await this.repo.set(`${c.caminho}/expenses/${id}`, doc)){ this.sync.aplicarLocal(id, doc); this.render(); this.aviso.mostrar("Conta marcada como paga."); }
    } else {
      const e = this.S.lancamentos.find(x => x.id === id); if (!e) return;
      const patch = {paid: true, date: U.today(), due: e.due || e.date};
      if (await this.repo.upd(`${c.caminho}/expenses/${id}`, patch)){ this.sync.aplicarLocal(id, {...e, ...patch}); this.render(); this.aviso.mostrar("Conta marcada como paga."); }
    }
  }
  novoLancamento(tipo, extra){ this.janela.abrir(new FormLancamento(this, tipo, extra)); }
  /** Botão perigoso: o 1º toque arma ("Toque de novo para confirmar"), o 2º executa */
  confirmar(el, chave, fn){
    if (this.armados[chave]){ clearTimeout(this.armados[chave]); delete this.armados[chave]; return fn(); }
    el.dataset.orig = el.textContent; el.classList.add("armed"); el.textContent = "Toque de novo para confirmar";
    this.armados[chave] = setTimeout(() => { delete this.armados[chave]; el.classList.remove("armed"); el.textContent = el.dataset.orig; }, 4000);
  }

  /* ================= ações gerais (cabeçalho, abas, períodos) ================= */
  acoesGerais(){
    const S = this.S, mudarPeriodo = fn => { fn(); S.limparSelecao(); this.render(); };
    return {
      prev: () => mudarPeriodo(() => S.off--),
      next: () => mudarPeriodo(() => S.off++),
      thismonth: () => mudarPeriodo(() => S.off = 0),
      unit: el => mudarPeriodo(() => { S.unidade = el.dataset.v; S.off = 0; U.lsSet("mam-unit", S.unidade); }),
      gomonth: el => mudarPeriodo(() => {
        const [y, m] = el.dataset.m.split("-").map(Number), b = U.pd(S.carteira.periodo(0, "mes").start);
        S.unidade = "mes"; U.lsSet("mam-unit", "mes"); S.off = (y - b.getFullYear()) * 12 + (m - 1 - b.getMonth());
      }),
      wallets: () => this.janela.abrir(S.carteiras().length ? new JanelaCarteiras(this) : new FormNovaCarteira(this)),
      newwallet: () => this.janela.abrir(new FormNovaCarteira(this)),
      close: () => { this.janela.fechar(); if (this.renderPendente) this.render(); },
      add: () => this.novoLancamento("expense"),
      edit: el => { const e = S.lancamentos.find(x => x.id === el.dataset.id); if (e && this.repo.podeGravar) this.janela.abrir(FormLancamento.editar(this, e)); },
      editrec: () => this.aviso.mostrar("Lançamento previsto de uma recorrente. Para parar de repetir, vá em Ajustes."),
      info: el => this.aviso.mostrar(el.dataset.txt),
      minhas: () => { location.hash = "minhas"; },
      visao: el => {   // (v3.1.0)
        if (el.dataset.v === "eu"){ location.hash = "minhas"; return; }
        const trocou = el.dataset.v !== S.wid;
        if (trocou){ S.wid = el.dataset.v; S.off = 0; S.limparSelecao(); this.sync.aposCarteiras(); }
        if (S.aba === "minhas" || S.aba === "ajustes") location.hash = "inicio"; else if (!trocou) this.render();
      },
      modo: el => this.mudarModo(el.dataset.v),
      classico: el => this.mudarClassico(el.dataset.v === "sim"),   // (v3.2.0)
      // (v3.3.0) aviso do dia da renda
      rendalancar: el => { const r = [this.consol.perfil().renda, ...this.consol.perfil().outrasRendas].find(x => x.id === el.dataset.id);
        this.novoLancamento("income", {incCat: "salario", desc: r?.nome || "Salário", amount: r?.valor ? U.fmtInput(r.valor) : "", date: el.dataset.data > U.today() ? U.today() : el.dataset.data}); },
      rendaadiar: el => { U.lsSet(`mam-renda-adiada-${el.dataset.id}-${el.dataset.data}`, U.today()); this.render(); this.aviso.mostrar("Combinado: o aviso volta amanhã. A receita continua prevista até você lançar."); },
      // (v3.2.0) aviso vermelho: abre o Extrato filtrado na carteira que tem lançamentos sem conta
      versemconta: () => {
        const pc = this.semConta.porCarteira || {}, aqui = (pc[S.wid] || 0) > 0, outra = Object.keys(pc).find(w => pc[w] > 0 && S.carteiras().some(x => x.id === w));
        if (!aqui && outra && outra !== S.wid){ S.wid = outra; S.off = 0; S.limparSelecao(); this.sync.aposCarteiras(); }
        S.filtro = "semconta"; S.modoLista = "lista"; location.hash = "lancamentos"; if (S.aba === "lancamentos") this.render();
      },
      vergestao: el => this.telas.gestao.abrir(el.dataset.v || "contas"),
      primeirareceita: () => this.novoLancamento("income", {incCat: "salario"}),   // (v3.0.0)
      meuperfil: () => { this.S.ajusteAberto = "perfil"; location.hash = "ajustes"; this.S.aba = "ajustes"; this.render(); setTimeout(() => U.$("#perfil")?.scrollIntoView({block: "start"}), 60); },
      ligarme: async el => { if (await this.ligarMembro(el.dataset.id, this.repo.uid)) this.aviso.mostrar("Pronto: esta pessoa agora é você em todos os aparelhos."); },
    };
  }

  /* ================= eventos ================= */
  ligarEventos(){
    document.addEventListener("click", ev => this.aoClicar(ev));
    document.addEventListener("input", ev => this.aoDigitar(ev));
    document.addEventListener("change", ev => this.aoMudar(ev));
    document.addEventListener("keydown", ev => this.aoTeclar(ev));
    document.addEventListener("focusout", () => setTimeout(() => { if (this.renderPendente && !U.$("#view").contains(document.activeElement)) this.render(); }, 50));
    window.addEventListener("hashchange", () => { const h = location.hash.replace("#", ""); this.S.aba = App.ABAS.includes(h) ? h : "inicio"; this.render(); });
    this.telas.lancamentos.ligarArrasto(U.$("#view"));
  }
  aoClicar(ev){
    const el = ev.target.closest("[data-act]");
    if (!el){ if (ev.target === U.$("#scrim")) this.acoesGerais().close(); return; }
    const nome = el.dataset.act, naJanela = this.janela.aberta && this.janela.el.contains(el);
    const fontes = [naJanela && this.janela.atual?.acoes?.(), this.acoesGerais(), this.tela.acoes(), ...Object.values(this.telas).map(t => t.acoes())];
    for (const f of fontes) if (f && f[nome]) return f[nome](el, ev);
  }
  aoDigitar(ev){
    const t = ev.target;
    if (this.janela.aberta && this.janela.el.contains(t)) return this.janela.atual?.digitou?.(t);
    if (t.dataset?.dvpct) return this.telas.planejar.editor.digitou(t);   // (v3.4.0) barra da divisão: números ao vivo
    if (t.id === "search"){ this.S.busca = t.value; const pos = t.selectionStart; this.render(); const s = U.$("#search"); if (s){ s.focus(); try { s.setSelectionRange(pos, pos); } catch(e) {} } }
  }
  aoMudar(ev){
    const t = ev.target;
    if (this.janela.aberta && this.janela.el.contains(t)) return this.janela.atual?.mudou?.(t);
    if (t.dataset?.dvpct || t.dataset?.dvnome) return this.telas.planejar.editor.mudou(t);   // (v3.4.0) divisão do orçamento (Planejar e Ajustes)
    if (t.id === "filter"){ this.S.filtro = t.value; return this.render(); }
    if (this.S.carteira && U.$("#view").contains(t) && App.ABAS_FORM.includes(this.S.aba)) this.tela.mudou(t);
  }
  aoTeclar(ev){
    if (ev.key === "Escape" && this.janela.aberta) return this.janela.atual?.voltar?.() || this.acoesGerais().close();   // (v3.2.0) sai da sub-tela primeiro
    if (ev.key === "Enter" && this.janela.aberta && this.janela.el.contains(ev.target) && ev.target.tagName === "INPUT" && ev.target.type !== "checkbox"){
      if (ev.target.dataset.suinc) return;   // na janela de renda o Enter não salva sozinho
      ev.preventDefault(); this.janela.atual?.enter?.(ev.target);
    }
  }
}

const app = new App();
window.app = app;
app.iniciar();
