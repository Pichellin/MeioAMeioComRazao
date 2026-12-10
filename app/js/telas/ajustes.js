/* Meio a Meio com Razão — js/telas/ajustes.js
   TelaAjustes: carteira, pessoas e razão, renda e mês financeiro, regra 50/30/20, categorias em árvore,
   projetos, recorrentes, exportação, tema e carteiras. Os campos gravam ao sair deles (evento change). */
"use strict";

class TelaAjustes extends Tela {
  get ro(){ return this.pode ? "" : "disabled"; }
  /** (v3.3.0) Renda e mês (quando a renda cai, quando o mês começa, dias úteis) */
  get rendaMes(){ return this._rm || (this._rm = new SecaoRendaMes(this.app)); }

  html(){
    const c = this.c;
    const secoes = [["perfil", "Meu perfil", () => this.secPerfil(c)], ["rendames", "Renda e mês", () => this.rendaMes.html()], ["contas", "Minhas contas", () => this.secContas(c)],
      ["pessoas", c.tipo === "individual" ? "Titular" : "Pessoas e divisão", () => this.secPessoas(c)], ["renda", "Receitas e mês financeiro", () => this.secRenda(c)],
      ["regra", `Regra ${c.rotuloRegra()}`, () => this.secRegra(c)], ["categorias", "Categorias", () => this.secCategorias(c)],
      ["recorrentes", "Recorrentes", () => this.secRecorrentes(c)], ["projetos", "Projetos", () => this.secProjetos(c)],
      ["carteira", "Carteira", () => this.secCarteira(c) + this.secCarteiras()], ["servidor", "Servidor e usuários", () => this.secServidor()],
      ["aparencia", "Exportar e tema", () => this.secAparencia()]];
    if (!this.app.simples) return this.secModo() + this.secGestao() + secoes.filter(([id]) => id !== "contas").map(([, , fn]) => fn()).join("");
    // (v2.1.0) modo simples: uma lista de seções; só a escolhida fica aberta
    const aberta = this.S.ajusteAberto;
    return this.secModo() + secoes.map(([id, titulo, fn]) => {
      if (id === aberta){ const h = fn(); if (h) return `<button class="ajs-fechar" data-act="ajsec" data-id="">▴ ${U.esc(titulo)}</button>${h}`; }
      if (id === "servidor" && !this.app.repo.emServidor && !Nativo.ativo) return "";
      if ((id === "perfil" || id === "contas" || id === "rendames") && !this.app.repo.uid) return "";
      // (v3.2.0) contas e categorias abrem a página própria (Contas e categorias)
      if (id === "contas" || id === "categorias") return `<button class="ajs-item" data-act="vergestao" data-v="${id}"><span>${id === "contas" ? "Contas bancárias" : "Categorias e subcategorias"}</span><span aria-hidden="true">›</span></button>`;
      return id === aberta ? "" : `<button class="ajs-item" data-act="ajsec" data-id="${id}"><span>${U.esc(titulo)}</span><span aria-hidden="true">›</span></button>`;
    }).join("");
  }
  /** (v3.2.0) Atalho para a página Contas e categorias (modo completo) */
  secGestao(){
    const k = this.app.consol, n = this.app.repo.uid ? k.minhasContas().filter(x => !x.arquivada).length : 0;
    return Card.html({titulo: "Contas e categorias", corpo: `<div class="sub">${this.app.repo.uid ? `${n} conta${n === 1 ? "" : "s"} ativa${n === 1 ? "" : "s"} · ` : ""}${this.c.raizes().filter(r => !r.archived).length} categorias nesta carteira. Cadastre, renomeie e arquive numa página só.</div>
      <div class="row" style="gap:8px;flex-wrap:wrap">${this.app.repo.uid ? Botao.html({texto: "Contas bancárias ›", acao: "vergestao", dados: {v: "contas"}, tam: "sm"}) : ""}${Botao.html({texto: "Categorias ›", acao: "vergestao", dados: {v: "categorias"}, tam: "sm"})}</div>`});
  }
  /** (v2.1.0) Modo simples ou completo (guardado neste aparelho) */
  secModo(){
    return Card.html({titulo: "Modo de exibição", corpo: Seg.html({acao: "modo", opcoes: [["simples", "Simples"], ["completo", "Completo"]], valor: this.app.simples ? "simples" : "completo"})
      + `<div class="hint">Simples mostra só o essencial em cada tela. Completo mostra todos os detalhes, metas e explicações.</div>`});
  }
  /** (V13) Servidor do XAMPP: endereço, usuário conectado, senha e (para o administrador) os usuários.
      V14: usuários identificados pelo e-mail; o admin cadastra nome + e-mail e a pessoa recebe um convite com código. */
  secServidor(){
    const r = this.app.repo;
    if (!r.emServidor){
      if (!Nativo.ativo) return "";
      return Card.html({titulo: "Servidor", corpo: `<div class="sub">Os dados estão só neste celular. Conecte ao servidor do XAMPP para sincronizar com as outras pessoas.</div>${Botao.html({texto: "Conectar a um servidor", acao: "srvconectar", tom: "primary", classe: "self-start"})}`});
    }
    const cli = r.servidor, u = cli.usuario || {}, local = /localhost|127\.0\.0\.1/.test(cli.base);
    let corpo = Linha.html("Endereço", `<b>${U.esc(cli.base)}</b>`)
      + (local ? `<div class="hint">No celular use o IP do notebook no lugar de "localhost" (no Prompt de Comando: <b>ipconfig</b>, linha "Endereço IPv4"), por exemplo http://192.168.0.10/meioameio</div>` : "")
      + Linha.html("Conectado como", `<b>${U.esc(u.nome || "")}</b> <span class="sub">(${U.esc(u.email || u.usuario || "")})</span>${u.admin ? " " + Pill.html("administrador") : ""}`)
      + Botao.html({texto: "Sair deste aparelho", acao: "srvsair", tam: "sm", classe: "self-start"})
      + `<div class="tree-group"><b>Trocar minha senha</b><div class="grid2">${Campo.texto({rotulo: "Senha atual", id: "srv-atual", attrs: 'type="password"'})}${Campo.texto({rotulo: "Nova senha (mínimo 6)", id: "srv-nova", attrs: 'type="password"'})}</div>${Botao.html({texto: "Trocar senha", acao: "srvsenha", tam: "sm", classe: "self-start"})}</div>`;
    if (u.admin){
      if (!this.usuarios && !this.carregandoUsuarios){ this.carregandoUsuarios = true; cli.usuarios().then(l => { this.usuarios = l; }).catch(e => this.app.aviso.mostrar(e.message, "bad")).finally(() => { this.carregandoUsuarios = false; this.app.render(); }); }
      const simulado = r.estadoServidor?.email === "simulado";
      corpo += this.blocoBackup();
      corpo += `<div class="tree-group"><b>Usuários do servidor</b>
        <div class="hint">E-mail: ${simulado ? `<b>modo simulado</b> — nenhum e-mail sai; os códigos ficam em api/privado/emails.log no notebook. Para enviar de verdade, preencha o Gmail em api/config-email.php.` : `<b>Gmail</b> — os códigos são enviados por e-mail.`}</div>
        ${(this.usuarios || []).map(x => `<div class="cat-row" style="grid-template-columns:1fr auto auto">
          <span><b>${U.esc(x.nome)}</b> <span class="sub">${U.esc(x.email || x.usuario)}</span>${x.admin ? " " + Pill.html("admin", "muted") : ""} ${x.pendente ? Pill.html("aguardando código", "bad") : Pill.html("ativo")}</span>
          ${Botao.html({texto: x.pendente ? "Reenviar convite" : "Enviar código de senha", acao: "srvreenviar", tam: "sm", dados: {id: x.id}})}
          ${x.pendente && x.id !== u.id ? Botao.html({texto: "Remover", acao: "srvremover", tam: "sm", tom: "danger", dados: {id: x.id}}) : "<span></span>"}</div>`).join("") || `<div class="sub">Carregando…</div>`}
        <div class="sub">Novo usuário: informe o nome e o e-mail. A pessoa recebe um convite com um código de 6 números, toca em "Tenho um código" na tela de entrada e cria a própria senha.</div>
        <div class="grid2">${Campo.texto({rotulo: "Nome", id: "srv-nome", placeholder: "pessoa002"})}${Campo.texto({rotulo: "E-mail (obrigatório)", id: "srv-email", placeholder: "pessoa002@email.com", attrs: 'type="email" inputmode="email" autocapitalize="off"'})}</div>
        ${Campo.check({id: "srv-admin", marcado: false, texto: "Também é administrador"})}
        ${Botao.html({texto: "Cadastrar e enviar convite", acao: "srvnovo", tom: "primary", tam: "sm", classe: "self-start"})}</div>`;
    }
    return Card.html({titulo: "Servidor e usuários", id: "servidor", direita: Pill.html(r.banco?.falhas ? "sem conexão" : "conectado", r.banco?.falhas ? "bad" : ""), corpo});
  }
  /** (v1.17.0) Backup do banco e usuário do MySQL (só o administrador vê) */
  blocoBackup(){
    const cli = this.app.repo.servidor;
    if (!this.bk && !this.carregandoBk){ this.carregandoBk = true; cli.backups().then(r => { this.bk = r; }).catch(() => { this.bk = {backups: [], erro: true}; }).finally(() => { this.carregandoBk = false; this.app.render(); }); }
    const bk = this.bk, lista = bk?.backups || [], ult = lista[0];
    const kb = n => n >= 1048576 ? `${(n / 1048576).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
    const quando = t => new Date(t).toLocaleString("pt-BR", {day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit"});
    let h = `<div class="tree-group"><b>Backup do banco</b>`;
    if (!bk) return h + `<div class="sub">Carregando…</div></div>`;
    if (bk.erro) return h + `<div class="sub">O servidor ainda não tem backup automático. Rode o copiar-para-xampp.bat da versão nova.</div></div>`;
    h += `<div class="sub">O servidor faz sozinho um backup por dia, no primeiro acesso, e guarda os últimos ${bk.dias}. Os arquivos ficam em <b>api\\privado\\backups</b> no notebook. Para restaurar: phpMyAdmin › banco meioameio › Importar.</div>`;
    h += ult ? Linha.html("Último backup", `<b>${quando(ult.data)}</b> <span class="sub">· ${kb(ult.bytes)} · ${lista.length} guardado${lista.length > 1 ? "s" : ""}</span>`) : `<div class="sub">Nenhum backup ainda.</div>`;
    h += `<div class="row" style="flex-wrap:wrap;gap:6px">${Botao.html({texto: "Fazer e baixar backup agora", acao: "bkagora", tom: "primary", tam: "sm"})}${lista.length > 1 ? Campo.select({opcoes: lista.map(b => [b.nome, `${quando(b.data)} · ${kb(b.bytes)}`]), valor: ult.nome, attrs: 'id="bk-sel" aria-label="Backup guardado"'}) + Botao.html({texto: "Baixar este", acao: "bkbaixar", tam: "sm"}) : ""}</div>`;
    h += bk.usuarioBanco === "root" ? `<div class="warn-box">O app ainda entra no MySQL como <b>root sem senha</b>. Rode o <b>criar-usuario-mysql.bat</b> da pasta da versão para usar um usuário próprio com senha.</div>`
      : Linha.html("Banco", `usuário <b>${U.esc(bk.usuarioBanco)}</b> ${Pill.html("com senha")}`, "sub");
    return h + `</div>`;
  }
  /** (V15) Meu perfil: a renda é da pessoa e vale para todas as carteiras dela */
  secPerfil(c){
    const r = this.app.repo; if (!r.uid) return "";
    const k = this.app.consol, pf = k.perfil(), minhas = k.minhas(), aqui = c.meuLigado(), m = aqui && c.membro(aqui);
    const pcts = [50, 60, 70, 75, 80, 85, 90, 95, 100].map(n => [n, `${n}% da renda`]);
    // (v3.0.0) sem renda digitada: só preferências. A renda é o que foi lançado como Receita.
    const pp = pf.periodo(0), rr = k.resumo(pp);
    let corpo = `<div class="sub">O app trabalha só com <b>valores reais</b>: a sua renda é o que você lança como <b>Receita</b> (salário, extras…), em qualquer carteira. Ela é a base das metas ${c.rotuloRegra()}, do alerta e da divisão "com Razão %".</div>
      ${Linha.html(`Receitas lançadas em ${U.esc(pp.mes || pp.label)}`, `<b class="num">${U.money(rr.entradas)}</b>`)}
      ${!rr.entradas && this.pode ? `<div class="row">${Botao.html({texto: "Lançar receita", acao: "primeirareceita", tam: "sm"})}</div>` : ""}
      <div class="grid2">${Campo.select({rotulo: "Avisar quando os gastos passarem de", id: "pf-alerta", opcoes: pcts.map(([n]) => [n, `${n}% das entradas`]), valor: pf.alertaPct})}
        ${Campo.rotulo("Renda e mês", `<button type="button" class="btn sm" data-act="ajsec" data-id="rendames">${U.esc(pf.renda.texto)} · ${U.esc(pf.periodo(0).label)} ›</button>`)}</div>`;   // (v3.3.0) dia do mês foi para Renda e mês
    corpo += minhas.length ? `<div class="sub">Você está em: ${minhas.map(x => `<b>${U.esc(x.w.nome)}</b> (como ${U.esc(x.w.nomeDe(x.mid))})`).join(", ")}.</div>`
      : `<div class="sub">Você ainda não está ligado(a) a nenhuma pessoa das carteiras. Faça isso em <b>Pessoas</b>, logo abaixo.</div>`;
    if (!r.emServidor) corpo += `<div class="hint">Sem servidor, o perfil fica só neste aparelho. Com o servidor do XAMPP ele sincroniza entre o computador e o celular.</div>`;
    return Card.html({titulo: "Meu perfil", id: "perfil", direita: Pill.html("vale para todas as carteiras", "muted"), corpo}) + this.zonaPerigo();
  }
  /** (v2.3.0) Zona de perigo: excluir a própria conta (só com servidor, onde existe conta de login) */
  zonaPerigo(){
    const r = this.app.repo; if (!r.emServidor || !r.uid) return "";
    return Card.html({titulo: "Zona de perigo", classe: "zona-perigo", corpo: `<div class="sub">Excluir a sua conta apaga o seu login, as suas carteiras individuais, as suas contas bancárias e o seu perfil. <b>Não tem volta.</b> Antes, você pode baixar uma cópia em Excel.</div>
      <button class="btn ex-gigante" data-act="excluirconta">Excluir minha conta</button>`});
  }
  /** (v2.0.0) Minhas contas bancárias: pessoais (só eu vejo) e conjuntas da carteira (todos da carteira veem) */
  secContas(c){
    const r = this.app.repo, k = this.app.consol; if (!r.uid) return "";
    const saldos = new Map(k.saldosContas().map(x => [x.conta.id, x])), padrao = k.perfil().d.contaPadrao, lista = k.minhasContas();
    let corpo = `<div class="sub">Cadastre de onde o dinheiro sai e para onde entra. Ao lançar, escolha a conta: o saldo de cada uma é calculado com os lançamentos de <b>todas</b> as suas carteiras. Conta <b>pessoal</b> é só sua; <b>conjunta</b> é da carteira (todos dela veem).</div>`;
    corpo += lista.length ? `<div class="list">${lista.map(ct => { const x = saldos.get(ct.id), dono = ct.carteira ? `conjunta · ${U.esc(this.S.carteiras().find(w => w.id === ct.carteira)?.nome || "carteira")}` : "pessoal";
      return `<div class="conta-row${ct.arquivada ? " arq" : ""}">
        <div class="conta-l1">${Campo.texto({valor: ct.nome || "", max: 40, attrs: `data-ctnome="${U.esc(ct.id)}" aria-label="Nome da conta"`})}
          <span class="num conta-saldo ${(x?.saldo || 0) < 0 ? "c-bad" : ""}">${U.money(x?.saldo || 0)}</span></div>
        <div class="conta-l2"><span class="sub">${U.esc(Config.tipoConta(ct.tipo))}${ct.banco ? " · " + U.esc(ct.banco) : ""} · ${dono}${ct.arquivada ? " · arquivada" : ""} · inicial ${U.money(ct.saldoInicial || 0)}</span>
          <span class="row" style="gap:6px">${ct.arquivada ? "" : ct.id === padrao ? Pill.html("padrão") : Botao.html({texto: "Padrão", acao: "ctpadrao", tam: "sm", dados: {id: ct.id}, titulo: "Vem escolhida nos lançamentos novos"})}
          ${Botao.html({texto: ct.arquivada ? "Reativar" : "Arquivar", acao: "ctarq", tam: "sm", dados: {id: ct.id}})}</span></div></div>`; }).join("")}</div>` : `<div class="sub">Nenhuma conta ainda.</div>`;
    const donos = [["eu", "Minha (pessoal)"], ...(c.multi ? [["carteira", `Conjunta: ${c.nome}`]] : [])];
    corpo += `<div class="tree-group"><b>Nova conta</b>
      <div class="grid2">${Campo.texto({rotulo: "Nome", id: "ct-nome", placeholder: "Ex.: Nubank, Carteira, Itaú CC", max: 40})}${Campo.select({rotulo: "Tipo", id: "ct-tipo", opcoes: Config.TIPOS_CONTA, valor: "corrente"})}</div>
      <div class="grid2">${Campo.texto({rotulo: "Banco (opcional)", id: "ct-banco", max: 40})}${Campo.texto({rotulo: "Saldo de hoje (R$)", id: "ct-saldo", placeholder: "0,00", modo: "decimal", classe: "num"})}</div>
      ${Campo.select({rotulo: "De quem é", id: "ct-dono", opcoes: donos, valor: "eu"})}
      ${Botao.html({texto: "Adicionar conta", acao: "ctnova", tom: "primary", tam: "sm", classe: "self-start"})}</div>
      <div class="hint">O saldo de hoje vira o saldo inicial: a partir daí entram os lançamentos feitos com a conta. Todo lançamento novo precisa de uma conta (menos os pagos no cartão de crédito).</div>`;
    // (v2.2.0) dinheiro em espécie
    const din = k.contaDinheiro();
    if (din) corpo = `<div class="hint" style="margin-bottom:8px"><b>${U.esc(din.nome || "Dinheiro em mãos")}</b> é o seu dinheiro em espécie (bolso, bolsa). Ele aumenta quando você lança um <b>Saque</b> e diminui nos gastos pagos em dinheiro. Toque no nome para renomear.</div>` + corpo;
    return Card.html({titulo: "Minhas contas", id: "contas", direita: Pill.html(`${lista.filter(x => !x.arquivada).length} ativa${lista.filter(x => !x.arquivada).length === 1 ? "" : "s"}`, "muted"), corpo});
  }
  /** (V15) Ligação de uma pessoa da carteira com um login do servidor */
  ligacao(c, m){
    const r = this.app.repo;
    if (!r.emServidor) return "";
    const pessoas = this.S.pessoas || [], usado = new Set(c.ativos().filter(x => x.uid && x.id !== m.id).map(x => x.uid));
    const ops = [["", "— sem login —"], ...pessoas.filter(p => !usado.has(p.id) || p.id === m.uid).map(p => [p.id, `${p.nome} (${p.email})${p.id === r.uid ? " · você" : ""}`])];
    if (m.uid && !pessoas.some(p => p.id === m.uid)) ops.push([m.uid, "login ligado"]);
    return `<div class="member-link"><span>Login:</span>${Campo.select({opcoes: ops, valor: m.uid || "", attrs: `data-muid="${U.esc(m.id)}" aria-label="Login de ${U.esc(m.name)}"`, desativado: !this.pode})}${m.uid === r.uid ? Pill.html("você") : ""}</div>`;
  }
  secCarteira(c){
    return Card.html({titulo: "Carteira", corpo:
      Campo.texto({rotulo: "Nome", id: "s-name", valor: c.d.name, max: 40, desativado: !this.pode})
      + Campo.select({rotulo: "Tipo", id: "s-type", opcoes: Object.entries(Config.TIPOS), valor: c.tipo, desativado: !this.pode})
      + `<div class="sub">${c.privada ? "Carteira privada: só você vê." : "Carteira compartilhada: todos com acesso a esta página veem e lançam."}</div>`});
  }
  secPessoas(c){
    const ms = c.ativos(), rs = c.partesRazao(), multi = ms.length > 1, ro = this.ro;
    // (v3.0.0) "com Razão %" pelas receitas lançadas no mês anterior fechado; sem receita de todos, meio a meio
    let corpo = multi ? `<div class="sub">A divisão <b>com Razão %</b> é proporcional às <b>receitas lançadas</b> de cada pessoa no mês anterior fechado. ${c.textoRazao()}</div>` : "";
    corpo += ms.map(m => `<div class="member-row">
      <input type="color" value="${U.esc(m.color)}" data-mcolor="${U.esc(m.id)}" ${ro} aria-label="Cor de ${U.esc(m.name)}">
      ${Campo.texto({valor: m.name, max: 24, attrs: `data-mname="${U.esc(m.id)}" aria-label="Nome"`, desativado: !this.pode})}
      ${multi ? `<span class="sub num" title="parte na Razão %">${Math.round(rs[m.id])}%</span>` : "<span></span>"}
      ${multi && this.pode ? Botao.html({texto: "✕", acao: "rmmember", tom: "danger", tam: "sm", dados: {id: m.id}, aria: `Remover ${m.name}`}) : "<span></span>"}</div>${this.ligacao(c, m)}`).join("");
    if (this.app.repo.emServidor) corpo += `<div class="hint">Ligue cada pessoa ao login dela: assim as receitas que ela lança (em qualquer carteira) contam como renda dela e os gastos desta carteira entram no saldo geral de cada pessoa, no computador e no celular.</div>`;
    if (c.tipo !== "individual" && this.pode && ms.length < 12) corpo += `<div class="row">${Campo.texto({id: "newMember", placeholder: `Ex.: ${U.pnum(ms.length + 1)}`, max: 24})}${Botao.html({texto: "Adicionar", acao: "addmember"})}</div>`;
    if (multi){
      corpo += Campo.rotulo("Divisão padrão de novos gastos", Seg.html({acao: "defsplit", opcoes: [["equal", Config.DIVISOES.equal], ["ratio", `${Config.DIVISOES.ratio} (${U.esc(c.rotuloRazao)})`]], valor: c.d.defaultSplit === "ratio" ? "ratio" : "equal", desativado: !this.pode}));
      if (!c.meuLigado() || !this.app.repo.emServidor) corpo += Campo.select({rotulo: this.app.repo.emServidor ? "Neste aparelho, eu sou" : "Eu sou (neste aparelho)", id: "s-me", opcoes: ms.map(m => [m.id, m.name]), valor: c.meuId()});
    }
    return Card.html({titulo: c.tipo === "individual" ? "Titular" : "Pessoas e razão de divisão", direita: multi ? Pill.html(`razão ${U.esc(c.rotuloRazao)}`) : "", corpo});
  }
  secProjetos(c){
    const desp = Financas.efetivos(this.fin.despesas()), ro = this.ro;
    let corpo = `<div class="sub">Agrupe gastos de uma viagem, reforma ou evento e veja o total separado.</div>`;
    corpo += c.projetos().map(pr => `<div class="cat-row" style="grid-template-columns:auto 1fr auto auto"><input type="color" value="${U.esc(pr.color)}" data-pcolor="${U.esc(pr.id)}" ${ro} aria-label="Cor de ${U.esc(pr.name)}">
      ${Campo.texto({valor: pr.name, max: 30, attrs: `data-pname="${U.esc(pr.id)}" aria-label="Nome do projeto"`, desativado: !this.pode})}
      <span class="sub num">${U.money(Financas.soma(desp.filter(e => e.project === pr.id)))}</span>
      ${this.pode ? Botao.html({texto: pr.archived ? "Reabrir" : "Concluir", acao: "projarch", tam: "sm", dados: {id: pr.id}}) : "<span></span>"}</div>`).join("");
    if (this.pode) corpo += `<div class="row">${Campo.texto({id: "newProj", placeholder: "Ex.: Viagem Bonito, Reforma cozinha", max: 30})}${Botao.html({texto: "Adicionar", acao: "addproj"})}</div>`;
    if (c.projetos().some(p => p.archived)) corpo += `<div class="hint">Projetos concluídos somem do formulário, mas os lançamentos continuam com a etiqueta.</div>`;
    return Card.html({titulo: "Projetos e etiquetas", corpo});
  }
  /** (v3.0.0) Mês financeiro e receitas REAIS de cada pessoa (nada é digitado aqui: vem dos lançamentos) */
  secRenda(c){
    const ms = c.ativos(), p = c.periodo(0, "mes"), pa = c.periodo(-1, "mes");
    let corpo = `<div class="sub">A renda é o que foi <b>lançado como Receita</b>. Para uma pessoa com login, contam as receitas dela em todas as carteiras. As metas ${c.rotuloRegra()} usam as receitas do próprio mês; a divisão "com Razão %" usa as do mês anterior fechado.</div>`;
    corpo += `<div class="kv sub"><span></span><span class="num">${U.esc(pa.short)} · ${U.esc(p.short)}</span></div>`
      + ms.map(m => Linha.html(U.esc(m.name) + (m.uid ? "" : ` <span class="sub">${this.app.repo.emServidor ? "(sem login: só desta carteira)" : ""}</span>`), `<span class="num">${U.money(c.rendaMembroNo(m, pa))} · <b>${U.money(c.rendaMembroNo(m, p))}</b></span>`)).join("");
    if (ms.length > 1) corpo += Linha.html("Total da carteira", `<span class="num">${U.money(c.renda(pa))} · <b>${U.money(c.renda(p))}</b></span>`, "sub");
    if (this.pode) corpo += `<div class="row">${Botao.html({texto: "Lançar receita", acao: "primeirareceita", tam: "sm"})}</div>`;
    // (v3.3.0) o mês da carteira pode começar no dia em que cai a renda de uma pessoa com login (dia fixo ou Nº dia útil)
    const segue = ms.filter(m => m.uid && Carteira.perfis.get(m.uid)?.renda.temDia).map(m => [`r:${m.uid}`, `No dia da renda de ${m.name} (${Carteira.perfis.get(m.uid).renda.texto})`]);
    corpo += Campo.select({rotulo: "O mês financeiro começa", id: "s-start", opcoes: [...Campo.DIAS_DO_MES.map(([v]) => [v, `No dia ${v}`]), ...segue], valor: c.regraRenda ? `r:${c.d.monthStartRenda}` : c.diaInicio, desativado: !this.pode});
    if (c.regraRenda) corpo += `<div class="hint">Mês atual: ${U.esc(p.label)}. Muda a cada mês junto com a renda.</div>`;
    else if (!segue.length && this.app.repo.uid) corpo += `<div class="hint">Para o mês começar no dia da sua renda (ex.: 5º dia útil), defina a renda em <b>Renda e mês</b>.</div>`;
    return Card.html({titulo: "Receitas e mês financeiro", id: "renda", corpo});
  }
  secRegra(c){
    const gp = c.percentuais(), soma = Config.GRUPOS.reduce((a, g) => a + (+gp[g.id] || 0), 0), renda = c.renda(), ok = Math.abs(soma - 100) <= .01;
    let corpo = `<div class="sub">Divide as receitas lançadas no mês (renda real de todas as pessoas da carteira) em três partes. O padrão é 50% para Necessidades, 30% para Desejos e 20% para Reserva e investimento; ajuste se quiser.</div>`;
    corpo += Config.GRUPOS.map(g => `<div class="cat-row" style="grid-template-columns:auto 1fr 80px 110px">${Ponto.html(g.color)}<b>${g.name}</b>
      ${Campo.texto({valor: U.fmtInput(gp[g.id]), modo: "decimal", classe: "num", attrs: `data-gpct="${g.id}" aria-label="% de ${g.name}"`, desativado: !this.pode})}
      <span class="sub num" style="text-align:right">${renda ? U.money(renda * (+gp[g.id] || 0) / 100) : "–"}</span></div>`).join("");
    if (!renda) corpo += `<div class="hint">Ainda não há receita lançada neste mês: as metas aparecem assim que a primeira entrar.</div>`;
    if (!ok) corpo += `<div class="err">Os três percentuais precisam somar 100%.</div>`;
    return Card.html({titulo: `Regra ${Carteira.rotuloRegra(gp)}`, id: "regra", direita: ok ? Pill.html("soma 100%") : Pill.html(`soma ${U.r2(soma)}%`, "bad"), corpo});
  }
  /** Árvore de categorias: cada raiz pode abrir (▸) e mostrar as filhas; + Sub cria subcategoria; ✕ remove ou arquiva */
  linhaCat(c, cat, nivel){
    const filhas = c.filhas(cat.id), raiz = nivel === 0, pct = c.modoMeta() === "percent", aberta = this.S.catsAbertas.has(cat.id), ro = this.ro;
    const botoes = [];
    if (filhas.length) botoes.push(`<button class="btn sm" data-act="cattoggle" data-id="${U.esc(cat.id)}" aria-expanded="${aberta}" title="Mostrar subcategorias">${aberta ? "▾" : "▸"} ${c.descendentes(cat.id).size - 1}</button>`);
    if (this.pode){
      if (nivel < Config.MAX_NIVEL_CAT - 1 && !cat.archived) botoes.push(Botao.html({texto: "+ Sub", acao: "addsub", tam: "sm", dados: {id: cat.id}, titulo: "Adicionar subcategoria"}));
      botoes.push(Botao.html({texto: cat.archived ? "↺" : "✕", acao: "rmcat", tam: "sm", tom: "danger", dados: {id: cat.id}, titulo: cat.archived ? "Reativar" : "Remover ou arquivar"}));
    }
    return `<div class="tree-row${cat.archived ? " archived" : ""}" style="--lvl:${nivel}">
      ${raiz ? `<input type="color" value="${U.esc(cat.color || "#5d6b7a")}" data-ccolor="${U.esc(cat.id)}" ${ro} aria-label="Cor de ${U.esc(cat.name)}">` : `<span class="tree-tick" aria-hidden="true">└</span>`}
      ${Campo.texto({valor: cat.name, max: 30, attrs: `data-cname="${U.esc(cat.id)}" aria-label="Nome da categoria"`, desativado: !this.pode})}
      ${Campo.texto({valor: U.fmtInput(c.metaCat(cat.id) || ""), placeholder: pct ? "%" : "R$", modo: "decimal", classe: "num", attrs: `data-${pct ? "cpct" : "cbud"}="${U.esc(cat.id)}" aria-label="Meta opcional de ${U.esc(cat.name)}" title="Meta opcional"`, desativado: !this.pode})}
      ${botoes.length ? `<span class="row" style="gap:4px">${botoes.join("")}</span>` : "<span></span>"}
      ${raiz && this.pode ? Campo.select({opcoes: Config.GRUPOS.map(g => [g.id, g.name]), valor: Carteira.grupoDaRaiz(cat), attrs: `class="inp tree-grp" data-cgroup="${U.esc(cat.id)}" aria-label="Grupo de ${U.esc(cat.name)}"`}) : ""}
    </div>${aberta ? filhas.map(f => this.linhaCat(c, f, nivel + 1)).join("") : ""}`;
  }
  secCategorias(c){
    const pct = c.modoMeta() === "percent";
    let corpo = `<div class="sub">Organize em até ${Config.MAX_NIVEL_CAT} níveis, por exemplo Transporte › Carro › Combustível. Toque em <b>▸</b> para abrir as subcategorias e em <b>+ Sub</b> para criar uma nova. Uma categoria com lançamentos é arquivada em vez de apagada.</div>`;
    corpo += Campo.rotulo("Metas opcionais por categoria em", Seg.html({acao: "bmode", opcoes: [["percent", "% da renda"], ["valor", "Valor (R$)"]], valor: c.modoMeta(), desativado: !this.pode}));
    if (!pct) corpo += Campo.texto({rotulo: "Limite mensal total (R$)", id: "s-budget", valor: U.fmtInput(c.d.budgetTotal || ""), placeholder: "Sem limite", modo: "decimal", classe: "num", desativado: !this.pode});
    corpo += Config.GRUPOS.map(g => `<div class="tree-group"><div class="row">${Ponto.html(g.color)}<b>${g.name}</b><span class="sub">${c.percentuais()[g.id]}%${g.id === "inv" ? " · usadas no tipo Aporte" : ""}</span></div>
      ${c.raizes().filter(r => Carteira.grupoDaRaiz(r) === g.id).map(r => this.linhaCat(c, r, 0)).join("") || `<div class="sub">Nenhuma categoria.</div>`}
      ${this.pode ? `<div class="row">${Campo.texto({id: `newCat-${g.id}`, placeholder: `Nova categoria em ${g.name}`, max: 30})}${Botao.html({texto: "Adicionar", acao: "addcat", dados: {g: g.id}})}</div>` : ""}</div>`).join("");
    return Card.html({titulo: "Categorias e subcategorias", id: "categorias", corpo});
  }
  secRecorrentes(c){
    const rec = this.S.recorrentes;
    const corpo = rec.length ? `<div class="list">${rec.map(r => { const t = r.kind || "expense", k = t === "income" ? Config.catReceita(r.cat) : c.cat(r.cat);
      return `<div class="item" style="cursor:default">${Ponto.html(k.color)}
        <span class="grow"><div class="item-title ellipsis">${U.esc(r.desc || k.name)}</div><div class="sub">${t === "income" ? "Receita · " : t === "aporte" ? "Aporte · " : r.bill ? "Conta a pagar · " : ""}${Config.FREQ[r.freq] || ""} desde ${U.shortDate(r.start)}${c.multi ? ` · ${U.esc(c.nomeDe(t === "income" ? r.receivedBy : r.paidBy))}` : ""}</div></span>
        <span class="item-amt num ${t === "income" ? "pos" : t === "aporte" ? "c-inv" : ""}">${U.money(r.amount)}</span>${this.pode ? Botao.html({texto: "Parar", acao: "rmrec", tam: "sm", tom: "danger", dados: {id: r.id}}) : ""}</div>`; }).join("")}</div>
      <div class="hint">Parar não apaga os lançamentos que já foram gerados.</div>`
      : `<div class="sub">Nenhuma. Ao lançar, escolha "Repetir" para aluguel, contas, streaming ou salário.</div>`;
    return Card.html({titulo: "Recorrentes", corpo});
  }
  secAparencia(){
    return Card.html({titulo: "Exportar e aparência", corpo: Botao.html({texto: "Baixar planilha Excel (.xlsx)", acao: "export"})
      + Campo.rotulo("Tema", Seg.html({acao: "theme", opcoes: Tema.ESCOLHAS, valor: this.app.tema.escolha}))
      + `<div class="sub">${U.esc(this.app.tema.descricao)}</div>`
      // (v3.2.0) modo clássico: abas e cores das versões antigas, para quem preferir
      + Campo.rotulo("Modo clássico", Seg.html({acao: "classico", opcoes: [["nao", "Desligado"], ["sim", "Ligado"]], valor: this.app.classico ? "sim" : "nao"}))
      + `<div class="sub">Volta a barra de abas antiga (Início · Lançamentos · Minhas finanças · Gráficos · Ajustes) e as cores azuis. Fica guardado neste aparelho.</div>`});
  }
  secCarteiras(){
    if (!this.pode) return "";
    return Card.html({titulo: "Carteiras", corpo: `<div class="row" style="flex-wrap:wrap">${Botao.html({texto: "Nova carteira", acao: "newwallet"})}${Botao.html({texto: "Excluir esta carteira", acao: "delwallet", tom: "danger"})}</div>
      <div class="hint">Excluir apaga a carteira e todos os lançamentos dela.</div>`});
  }

  acoes(){
    const app = this.app;
    return {
      ...this.rendaMes.acoes(),   // (v3.3.0)
      ajsec: el => { this.S.ajusteAberto = el.dataset.id || null; app.render(); if (el.dataset.id) setTimeout(() => window.scrollTo({top: Math.max(0, (U.$(`[data-act=ajsec][data-id=""]`)?.getBoundingClientRect().top || 0) + window.scrollY - 90)}), 30); },
      defsplit: el => app.salvarCarteira({defaultSplit: el.dataset.v}),
      ctnova: async () => {
        const nome = U.$("#ct-nome").value.trim(), saldoTxt = U.$("#ct-saldo").value.trim(), saldo = saldoTxt ? U.parseMoney(saldoTxt) : 0, dono = U.$("#ct-dono").value;
        if (!nome) return app.aviso.mostrar("Dê um nome à conta.", "bad");
        if (isNaN(saldo)) return app.aviso.mostrar("Saldo inválido. Use números, como 1.250,00 (negativo com -).", "bad");
        const doc = {nome, tipo: U.$("#ct-tipo").value, banco: U.$("#ct-banco").value.trim() || null, saldoInicial: saldo, dono: dono === "eu" ? app.repo.uid : null, carteira: dono === "carteira" ? this.c.id : null, criado: Date.now()};
        if (!doc.banco) delete doc.banco; if (!doc.dono) delete doc.dono; if (!doc.carteira) delete doc.carteira;
        const id = U.uid();
        if (await app.repo.set(`contas/${id}`, doc)){
          this.S.contas = [...(this.S.contas || []), {...doc, id}];
          if (!app.consol.perfil().d.contaPadrao) await app.salvarPerfil({contaPadrao: id});
          app.aviso.mostrar("Conta adicionada."); app.render();
        }
      },
      ctpadrao: async el => { if (await app.salvarPerfil({contaPadrao: el.dataset.id})) app.aviso.mostrar("Conta padrão: vem escolhida nos lançamentos novos."); },
      ctarq: async el => { const k = (this.S.contas || []).find(x => x.id === el.dataset.id); if (!k) return;
        if (await app.repo.upd(`contas/${k.id}`, {arquivada: !k.arquivada})){ this.S.contas = this.S.contas.map(x => x.id === k.id ? {...x, arquivada: !k.arquivada} : x); app.render(); } },
      pfmigrar: async () => { const m = this.c.membro(this.c.meuLigado()); if (m && await app.salvarPerfil({salario: +m.income || 0})) app.aviso.mostrar("Renda copiada para o seu perfil. Agora ela vale para todas as carteiras."); },
      bmode: el => app.salvarCarteira({budgetMode: el.dataset.v}),
      addmember: async () => {
        const i = U.$("#newMember"), n = i.value.trim(); if (!n) return; i.blur();
        const c = this.c, usadas = new Set(c.membros().map(m => m.color));
        await app.patchMembros(ms => ms.push({id: U.uid(), name: n, color: Config.CORES.find(x => !usadas.has(x)) || Config.CORES[ms.length % 12], weight: 1}));
        if (c.tipo === "casal" && c.ativos().length >= 2) await app.salvarCarteira({type: "grupo"});
      },
      rmmember: el => app.confirmar(el, "rm" + el.dataset.id, async () => {
        const net = this.fin.saldos()[el.dataset.id] || 0;
        if (Math.abs(net) >= .01) return app.aviso.mostrar(`Antes de remover, acerte o saldo de ${this.c.nomeDe(el.dataset.id)} (${U.money(net)}).`, "warn");
        await app.patchMembros(ms => { const m = ms.find(x => x.id === el.dataset.id); if (m) m.archived = true; });
      }),
      addcat: async el => {
        const g = el.dataset.g || "des", i = U.$("#newCat-" + g), n = i.value.trim(); if (!n) return; i.blur();
        await app.patchCats(cs => cs.push({id: U.uid(), name: n, color: Config.CORES[cs.filter(x => !x.parent).length % 12], group: g, parent: null}));
      },
      addsub: async el => {
        const id = U.uid(); this.S.catsAbertas.add(el.dataset.id);
        await app.patchCats(cs => cs.push({id, name: "Nova subcategoria", parent: el.dataset.id}));
        setTimeout(() => { const i = document.querySelector(`[data-cname="${CSS.escape(id)}"]`); if (i){ i.focus(); i.select(); } }, 60);
      },
      rmcat: async el => {
        const c = this.c, id = el.dataset.id, cat = c.catBruta(id); if (!cat) return;
        if (cat.archived){ await app.patchCats(cs => { const x = cs.find(y => y.id === id); if (x) delete x.archived; }); return app.aviso.mostrar("Categoria reativada."); }
        const ids = c.descendentes(id), usada = this.S.lancamentos.some(e => ids.has(e.cat)) || this.S.recorrentes.some(r => ids.has(r.cat));
        app.confirmar(el, "rmcat" + id, async () => {
          if (usada){ await app.patchCats(cs => { const x = cs.find(y => y.id === id); if (x) x.archived = true; }); app.aviso.mostrar("Categoria arquivada: ela tem lançamentos, então continua nos relatórios."); }
          else { await app.patchCats(cs => { for (let i = cs.length - 1; i >= 0; i--) if (ids.has(cs[i].id)) cs.splice(i, 1); }); app.aviso.mostrar(ids.size > 1 ? `Categoria e ${ids.size - 1} subcategoria(s) removidas.` : "Categoria removida."); }
        });
      },
      cattoggle: el => { const id = el.dataset.id, a = this.S.catsAbertas; a.has(id) ? a.delete(id) : a.add(id); app.render(); },
      addproj: async () => { const i = U.$("#newProj"), n = i.value.trim(); if (!n) return; i.blur(); await app.novoProjeto(n); },
      projarch: el => app.salvarCarteira({projects: this.c.projetos().map(p => p.id === el.dataset.id ? {...p, archived: !p.archived} : {...p})}),
      rmrec: el => app.confirmar(el, "rec" + el.dataset.id, async () => { if (await app.repo.del(`${this.c.caminho}/recurring/${el.dataset.id}`)) app.aviso.mostrar("Recorrência encerrada."); }),
      export: () => new ExportadorExcel(app).baixar(),
      excluirconta: () => app.janela.abrir(new JanelaExcluirConta(app)),   // (v2.3.0)
      srvconectar: () => { U.lsSet("mam-somente-local", "0"); location.reload(); },
      srvsair: el => app.confirmar(el, "srvsair", async () => { await app.repo.servidor.sair(); location.reload(); }),
      srvsenha: async () => {
        try { await app.repo.servidor.trocarSenha(U.$("#srv-atual").value, U.$("#srv-nova").value); U.$("#srv-atual").value = U.$("#srv-nova").value = ""; app.aviso.mostrar("Senha trocada."); }
        catch(e){ app.aviso.mostrar(e.message, "bad"); }
      },
      srvnovo: async el => {
        const dados = {nome: U.$("#srv-nome").value.trim(), email: ClienteServidor.email(U.$("#srv-email").value), admin: U.$("#srv-admin").checked};
        if (!dados.nome) return app.aviso.mostrar("Informe o nome.", "bad");
        if (!ClienteServidor.emailValido(dados.email)) return app.aviso.mostrar("E-mail inválido. Confira se está no formato nome@provedor.com.", "bad");
        el.disabled = true;
        try { const r = await app.repo.servidor.criarUsuario(dados); this.usuarios = null; U.$("#srv-nome").value = U.$("#srv-email").value = ""; app.aviso.mostrar(`Convite enviado. ${r.mensagem || ""}`); U.$("#srv-nome").blur(); app.render(); }
        catch(e){ app.aviso.mostrar(e.message, "bad"); }
        finally { el.disabled = false; }
      },
      bkagora: async el => {
        el.disabled = true; app.aviso.mostrar("Gerando o backup…");
        try { const r = await app.repo.servidor.backupAgora(); await Nativo.baixar(r.nome, r.sql, "application/sql", app.aviso); this.bk = null; app.aviso.mostrar(`Backup ${r.nome} gerado e baixado.`); app.render(); }
        catch(e){ app.aviso.mostrar(e.message || "Não foi possível gerar o backup.", "bad"); }
        finally { el.disabled = false; }
      },
      bkbaixar: async el => {
        const nome = U.$("#bk-sel")?.value; if (!nome) return; el.disabled = true;
        try { const r = await app.repo.servidor.baixarBackup(nome); await Nativo.baixar(r.nome, r.sql, "application/sql", app.aviso); }
        catch(e){ app.aviso.mostrar(e.message || "Não foi possível baixar.", "bad"); }
        finally { el.disabled = false; }
      },
      srvreenviar: async el => {
        el.disabled = true;
        try { const r = await app.repo.servidor.reenviarUsuario(el.dataset.id); app.aviso.mostrar(r.mensagem || "Código enviado."); }
        catch(e){ app.aviso.mostrar(e.message, "bad"); }
        finally { el.disabled = false; }
      },
      srvremover: el => app.confirmar(el, "srvrm" + el.dataset.id, async () => {
        try { await app.repo.servidor.removerUsuario(el.dataset.id); this.usuarios = null; app.aviso.mostrar("Cadastro removido."); app.render(); }
        catch(e){ app.aviso.mostrar(e.message, "bad"); }
      }),
      theme: el => { app.tema.escolha = el.dataset.v; app.render(); },   // (v3.1.2)
      delwallet: el => app.confirmar(el, "delw", async () => {
        const c = this.c;
        for (const e of this.S.lancamentos) await app.repo.del(`${c.caminho}/expenses/${e.id}`);
        for (const r of this.S.recorrentes) await app.repo.del(`${c.caminho}/recurring/${r.id}`);
        await app.repo.del(c.caminho); this.S.wid = null; app.aviso.mostrar("Carteira excluída.");
      }),
    };
  }

  /** Campos de Ajustes gravam quando a pessoa sai deles. Retorna true se tratou o campo. */
  mudou(t){
    const app = this.app, c = this.c, v = t.value, d = t.dataset;
    if (t.id === "s-me"){
      U.lsSet(`mam-me-${c.id}`, v);
      if (!app.repo.emServidor && this.pode && c.membros().some(m => m.uid)) return app.ligarMembro(v, app.repo.uid);   // sem servidor, "eu" fica gravado na carteira
      app.sync.ouvirOutras(); app.render(); return true;
    }
    { const rm = this.rendaMes.mudou(t); if (rm !== false) return rm; }   // (v3.3.0) Renda e mês
    // (V15) meu perfil: grava mesmo sem permissão de escrita na carteira
    if (d.pf){ const n = v.trim() ? U.parseMoney(v) : 0; if (isNaN(n) || n < 0){ app.aviso.mostrar("Valor inválido. Use números, como 3.000,00.", "bad"); return true; } return app.salvarPerfil({[d.pf]: n}).then(ok => ok && app.aviso.mostrar("Perfil salvo: vale para todas as suas carteiras.")); }
    if (t.id === "pf-dia") return app.salvarPerfil({diaPagto: +v, mesInicio: +v === 1 ? "um" : "dia"});
    // (v2.0.0) contas: nome e saldo editáveis na própria lista
    if (d.ctnome != null){ if (!v.trim()) return true; return app.repo.upd(`contas/${d.ctnome}`, {nome: v.trim()}); }
    if (t.id === "pf-alerta") return app.salvarPerfil({alertaPct: +v});
    if (!this.pode) return false;
    const num = () => { const n = U.parseMoney(v); return n > 0 ? n : 0; };
    const editaLista = (chave, id, fn) => app.salvarCarteira({[chave]: (c.d[chave] || []).map(x => x.id === id ? fn({...x}) : {...x})});
    if (t.id === "s-name" && v.trim()) return app.salvarCarteira({name: v.trim()});
    if (t.id === "s-type") return app.salvarCarteira({type: v});
    if (t.id === "s-start") return v.startsWith("r:") ? app.salvarCarteira({monthStartRenda: v.slice(2)}) : app.salvarCarteira({monthStart: +v, monthStartRenda: null});
    if (t.id === "s-budget") return app.salvarCarteira({budgetTotal: num()});
    if (d.minc){ const n = v.trim() ? U.parseMoney(v) : 0; if (isNaN(n) || n < 0){ app.aviso.mostrar("Renda inválida. Use números, como 5.000,00.", "bad"); return true; } return app.patchMembros(ms => { const m = ms.find(x => x.id === d.minc); if (m) m.income = n; }); }
    if (d.muid != null){
      if (v && c.ativos().some(m => m.uid === v && m.id !== d.muid)){ app.aviso.mostrar("Esse login já está ligado a outra pessoa desta carteira.", "bad"); app.render(); return true; }
      return app.ligarMembro(d.muid, v).then(ok => ok && app.aviso.mostrar(v ? "Pessoa ligada ao login." : "Ligação removida."));
    }
    if (d.mname && v.trim()) return app.patchMembros(ms => { const m = ms.find(x => x.id === d.mname); if (m) m.name = v.trim(); });
    if (d.mcolor) return app.patchMembros(ms => { const m = ms.find(x => x.id === d.mcolor); if (m) m.color = v; });
    if (d.mweight){ const n = parseFloat(String(v).replace(",", ".")); return app.patchMembros(ms => { const m = ms.find(x => x.id === d.mweight); if (m) m.weight = n > 0 ? n : 1; }); }
    if (d.cname && v.trim()) return app.patchCats(cs => { const x = cs.find(y => y.id === d.cname); if (x) x.name = v.trim(); });
    if (d.ccolor) return app.patchCats(cs => { const x = cs.find(y => y.id === d.ccolor); if (x) x.color = v; });
    if (d.cgroup) return app.patchCats(cs => { const x = cs.find(y => y.id === d.cgroup); if (x) x.group = v; });
    if (d.gpct){ const n = U.parseMoney(v); return app.salvarCarteira({groups: {...c.percentuais(), [d.gpct]: n >= 0 ? n : 0}}); }
    if (d.cpct){ const b = {...(c.d.budgetsPct || {})}, n = num(); if (n) b[d.cpct] = n; else delete b[d.cpct]; return app.salvarCarteira({budgetsPct: b}); }
    if (d.cbud){ const b = {...(c.d.budgets || {})}, n = num(); if (n) b[d.cbud] = n; else delete b[d.cbud]; return app.salvarCarteira({budgets: b}); }
    if (d.pname && v.trim()) return editaLista("projects", d.pname, p => ({...p, name: v.trim()}));
    if (d.pcolor) return editaLista("projects", d.pcolor, p => ({...p, color: v}));
    return false;
  }
}
