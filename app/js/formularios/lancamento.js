/* Meio a Meio com Razão — js/formularios/lancamento.js
   FormLancamento: janela de Novo/Editar lançamento (Despesa, Receita, Aporte, Acerto), com Preencher por frase,
   categoria em árvore, parcelas, conta a pagar, projeto, quem pagou e divisão. Cor da janela muda com o tipo.
   (v2.2.0) Saque/transferência entre contas e conta obrigatória (exceto cartão de crédito e lançamento de outra pessoa).
   (v3.5.1) Transferir: Entre minhas contas, Saque, Depósito, Pagar fatura do cartão e Para alguém (acerto ou só um Pix),
   com "Sai de" / "Entra em", saldo de hoje e como fica, e ⇅ para inverter.
   (v3.2.0) A conta é escolhida numa lista dentro da própria janela, com "+ Cadastrar conta que está faltando" (nada do que
   foi digitado se perde); divisão por valor exato e "deve tudo"; "Já está pago?" no modo simples. */
"use strict";

class FormLancamento {
  /** @param {App} app @param {string} tipo expense|income|aporte|settle @param {object} extra campos iniciais (ou de um lançamento a editar) */
  constructor(app, tipo, extra = {}){
    this.app = app; const c = app.S.carteira, me = c.meuId();
    Object.assign(this, {kind: tipo, id: null, amount: "", desc: "", note: "", cat: c.catPadrao(tipo), incCat: "salario", date: U.today(), paidBy: me,
      splitMode: c.multi ? (c.d.defaultSplit === "ratio" ? "ratio" : "equal") : "solo", custom: {}, freq: "none",
      pay: app.simples ? "" : (U.lsGet("mam-pay") || ""), project: "", inst: 1, instMode: "total", bill: false, paid: false, newProj: null,
      phrase: "", phraseStatus: "", phraseBusy: false, from: me, to: c.ativos().find(m => m.id !== me)?.id, error: "", conta: FormLancamento.contaPadrao(app, c), mais: false,
      contaDestino: app.consol.contaDinheiro()?.id || "", valores: {}, devedor: "", escolhendo: null, criador: null, modo: "", acertoAlguem: true}, extra);
    if (this.kind === "transfer"){ if (!this.modo) this.modo = this.id ? this.modoDasContas() : "entre"; if (!this.id) this.aplicarModo(); }
  }
  /** (v2.1.0) No modo simples só os campos essenciais aparecem; o resto fica em "Mais opções" */
  get completo(){ return !this.app.simples || this.mais; }
  /** (v2.0.0) Conta padrão do perfil, se ela puder ser usada nesta carteira */
  static contaPadrao(app, c){
    const id = app.consol.perfil().d.contaPadrao, contas = app.consol.contasDisponiveis(c);
    if (id && contas.some(k => k.id === id)) return id;
    // (v2.2.0) sem padrão escolhido: se só existe uma conta bancária (fora dinheiro e cartão), ela já vem marcada
    const banco = contas.filter(k => k.tipo !== "dinheiro" && k.tipo !== "cartao" && !k.carteira);
    return banco.length === 1 ? banco[0].id : "";
  }
  /** Abre um lançamento existente para edição */
  static editar(app, e){
    const t = Financas.tipo(e), c = app.S.carteira, custom = {};
    Object.entries(e.shares || {}).forEach(([k, p]) => custom[k] = String(U.r2(p)).replace(".", ","));
    // (v3.2.0) valor exato: R$ de cada pessoa a partir dos percentuais gravados; "deve tudo": quem ficou com 100%
    const valores = {}; if (e.splitMode === "valor") Object.entries(e.shares || {}).forEach(([k, p]) => valores[k] = U.fmtInput(U.r2((+e.amount || 0) * p / 100)));
    const devedor = e.splitMode === "todo" ? (Object.entries(e.shares || {}).find(([, p]) => p >= 99.99)?.[0] || "") : "";
    return new FormLancamento(app, t, {id: e.id, amount: U.fmtInput(e.amount), desc: e.desc || "", note: e.note || "",
      cat: (t === "expense" || t === "aporte") ? e.cat : c.catPadrao("expense"), incCat: t === "income" ? e.cat : "salario", date: e.date,
      paidBy: t === "income" ? e.receivedBy : e.paidBy, from: e.from, to: e.to, pay: e.pay || "", project: e.project || "", bill: !!e.bill, paid: !!e.paid, due: e.due,
      installment: e.installment, splitMode: e.splitMode === "solo" ? "equal" : (e.splitMode || "equal"), custom, valores, devedor, createdAt: e.createdAt, recurringId: e.recurringId, conta: e.conta || "", contaDestino: e.contaDestino || "", modo: t === "transfer" ? (e.modo || "") : "", ...(t === "transfer" && e.para ? {to: e.para, acertoAlguem: false} : {}),
      // abre "Mais opções" sozinho quando o lançamento usa algum campo avançado
      mais: !!(e.note || e.installment || e.bill || e.project || e.pay || (c.multi && e.splitMode && !["valor", "todo"].includes(e.splitMode) && e.splitMode !== (c.d.defaultSplit === "ratio" ? "ratio" : "equal")))});
  }
  get c(){ return this.app.S.carteira; }
  /* ---------- (v2.2.0) contas ---------- */
  get k(){ return this.app.consol; }
  /** O app usa contas (servidor com contas cadastradas)? Sem isso, nada é obrigatório. */
  get temContas(){ return !!this.app.repo.emServidor && this.k.contasDisponiveis(this.c).length > 0; }
  /** Pessoa de quem é o dinheiro deste lançamento (quem pagou, recebeu ou fez o acerto) */
  get pagador(){ const c = this.c; return !c.multi ? c.ativos()[0]?.id : this.kind === "settle" ? this.from : this.paidBy; }
  get ehMeu(){ return !this.c.multi || this.pagador === this.c.meuId(); }
  get credito(){ return this.kind === "expense" && this.pay === "credito"; }
  /** Conta obrigatória: sempre que o dinheiro é meu, menos no cartão de crédito (terá tela própria) */
  get contaObrigatoria(){ return this.temContas && this.kind !== "transfer" && this.ehMeu && !this.credito; }
  /* ---------- (v3.5.1) Transferir ---------- */
  static MODOS_TRANSF = [["entre", "Entre minhas contas"], ["saque", "Saque"], ["deposito", "Depósito"], ["fatura", "Pagar fatura"], ["alguem", "Para alguém"]];
  /** "Para alguém" só aparece em carteira com mais de uma pessoa (no individual, um Pix para alguém é uma despesa) */
  get modosTransf(){ return FormLancamento.MODOS_TRANSF.filter(([v]) => v !== "alguem" || this.c.ativos().some(m => m.id !== this.c.meuId())); }
  /** Modo de uma transferência antiga (sem "modo" gravado), pelas contas */
  modoDasContas(){
    const o = this.k.conta(this.conta), d = this.k.conta(this.contaDestino);
    return !this.contaDestino ? "alguem" : d?.tipo === "cartao" ? "fatura" : Consolidado.ehDinheiro(d) ? "saque" : Consolidado.ehDinheiro(o) ? "deposito" : "entre";
  }
  /** Fatura em aberto do cartão escolhido (saldo negativo do cartão) */
  faturaAberta(){ const ct = this.k.conta(this.contaDestino); if (ct?.tipo !== "cartao") return 0; const sd = this.k.saldoConta(ct.id); return sd != null && sd < 0 ? U.r2(-sd) : 0; }
  /** Cada modo já escolhe de onde sai e para onde vai (mantém o que já serve) */
  aplicarModo(m = this.modo){
    this.modo = m || "entre"; const k = this.k, todas = k.contasDisponiveis(this.c), din = k.contaDinheiro()?.id || "", me = this.c.meuId();
    const banco = id => { const x = id && k.conta(id); return !!x && x.tipo !== "cartao" && !Consolidado.ehDinheiro(x); };
    const naoCartao = id => { const x = id && k.conta(id); return !!x && x.tipo !== "cartao"; };
    const pad = FormLancamento.contaPadrao(this.app, this.c);
    const primeiroBanco = exceto => (banco(pad) && pad !== exceto ? pad : todas.find(x => banco(x.id) && x.id !== exceto)?.id) || "";
    if (this.modo === "saque"){ if (din) this.contaDestino = din; if (!banco(this.conta)) this.conta = primeiroBanco(); }
    else if (this.modo === "deposito"){ if (din) this.conta = din; if (!banco(this.contaDestino)) this.contaDestino = primeiroBanco(); }
    else if (this.modo === "fatura"){
      if (!naoCartao(this.conta)) this.conta = primeiroBanco();
      if (k.conta(this.contaDestino)?.tipo !== "cartao") this.contaDestino = todas.find(x => x.tipo === "cartao")?.id || "";
      if (!U.parseMoney(this.amount) && this.faturaAberta()) this.amount = U.fmtInput(this.faturaAberta());
    } else if (this.modo === "alguem"){
      if (!naoCartao(this.conta)) this.conta = primeiroBanco(); this.contaDestino = ""; this.from = me;
      if (!this.to || this.to === me) this.to = this.c.ativos().find(x => x.id !== me)?.id;
    } else {
      if (!naoCartao(this.conta)) this.conta = primeiroBanco();
      // entre contas: o destino padrão é outra conta de banco (o Dinheiro em mãos fica para o Saque)
      if (!banco(this.contaDestino) || this.contaDestino === this.conta) this.contaDestino = primeiroBanco(this.conta) || todas.find(x => x.tipo !== "cartao" && x.id !== this.conta)?.id || "";
    }
  }
  /** (v2.2.0) mantido para quem ainda chama pelo nome antigo */
  ajustarContasSaque(){ this.aplicarModo(this.modo || "saque"); }
  /** Gasto em dinheiro sai do Dinheiro em mãos; escolher o Dinheiro em mãos marca a forma "Dinheiro" */
  sincronizarPagamento(origem){
    if (this.kind !== "expense") return;
    const din = this.k.contaDinheiro(), naConta = Consolidado.ehDinheiro(this.k.conta(this.conta));
    if (origem === "conta"){ if (naConta) this.pay = "dinheiro"; else if (this.pay === "dinheiro") this.pay = ""; }
    else if (this.pay === "dinheiro"){ if (din && this.ehMeu) this.conta = din.id; }
    else if (naConta){ const pad = FormLancamento.contaPadrao(this.app, this.c); this.conta = pad && !Consolidado.ehDinheiro(this.k.conta(pad)) ? pad : ""; }
  }
  get editando(){ return !!this.id; }
  classe(){ return "k-" + this.kind; }

  /* ================= cálculos do formulário ================= */
  static parcelas(total, n){ const cents = Math.round(total * 100), base = Math.floor(cents / n), resto = cents - base * n; return Array.from({length: n}, (_, i) => (base + (i === 0 ? resto : 0)) / 100); }
  partes(){
    const c = this.c, a = c.ativos();
    if (!c.multi) return {[a[0].id]: 100};
    if (this.splitMode === "equal") return c.partesIguais();
    if (this.splitMode === "ratio") return c.partesRazao(this.date);   // (v3.0.0) receitas reais do mês anterior à data do gasto
    if (this.splitMode === "todo"){ const o = {}; a.forEach(m => o[m.id] = m.id === this.devedor ? 100 : 0); return o; }   // (v3.2.0)
    if (this.splitMode === "valor"){   // (v3.2.0) R$ de cada um → percentual do total
      const amt = U.parseMoney(this.amount), o = {};
      a.forEach(m => { const v = U.parseMoney(this.valores[m.id] || "0"); o[m.id] = amt > 0 && v > 0 ? Math.round(v / amt * 1e6) / 1e4 : 0; });
      const soma = a.reduce((t, m) => t + o[m.id], 0), ult = [...a].reverse().find(m => o[m.id] > 0);
      if (ult && Math.abs(soma - 100) < .01) o[ult.id] = Math.round((o[ult.id] + 100 - soma) * 1e4) / 1e4;   // fecha 100% sem sobra de arredondamento
      return o;
    }
    const o = {}; a.forEach(m => o[m.id] = parseFloat(String(this.custom[m.id] ?? 0).replace(",", ".")) || 0); return o;
  }

  /* ================= desenho ================= */
  html(){
    if (this.criador) return this.htmlNovaConta();     // (v3.2.0) cadastro de conta por cima do lançamento
    if (this.escolhendo) return this.htmlEscolhaConta();
    const c = this.c, k = this.kind, ed = this.editando;
    let h = Janela.cabecalho(ed ? "Editar lançamento" : "Novo lançamento");
    if (!ed){
      const tipos = [["expense", "Despesa"], ["income", "Receita"], ["aporte", "Aporte"]];
      if (this.app.repo.emServidor || k === "transfer") tipos.push(["transfer", "Transferir"]);   // (v2.2.0, v3.5.1)
      if (c.multi) tipos.push(["settle", "Acerto"]);
      h += Seg.html({acao: "fkind", opcoes: tipos, valor: k}) + (this.completo ? this.htmlFrase() : "");
    }
    if (this.installment) h += `<div style="align-self:flex-start">${Pill.html(`Parcela ${this.installment.n} de ${this.installment.of}`, "muted")}</div>`;
    h += `<input class="inp amount num" id="f-amount" inputmode="decimal" placeholder="R$ 0,00" value="${U.esc(this.amount)}" ${ed ? "" : "autofocus"} aria-label="Valor">`;
    h += k === "transfer" ? this.htmlTransferir() : k === "settle" ? this.htmlAcerto() : k === "aporte" ? this.htmlAporte() : k === "income" ? this.htmlReceita() : this.htmlDespesa();
    if (k !== "transfer") h += this.htmlConta();
    if (k === "expense" && !this.completo && !ed && this.inst <= 1) h += this.htmlJaPago();   // (v3.2.0)
    if (this.app.simples && k !== "settle" && k !== "transfer") h += `<button class="link-linha" data-act="fmais" style="align-self:flex-start">${this.mais ? "Menos opções ▴" : "Mais opções ▾ <span class=\"sub\">(observação, repetir, parcelas, forma de pagamento, divisão…)</span>"}</button>`;
    if (this.error) h += `<div class="err">${U.esc(this.error)}</div>`;
    const apagar = ed ? `<div class="row" style="flex-wrap:wrap">${Botao.html({texto: this.installment ? "Excluir esta parcela" : "Excluir", acao: "fdelete", tom: "danger"})}${this.installment ? Botao.html({texto: "Excluir todas", acao: "fdelall", tom: "danger"}) : ""}</div>` : "<span></span>";
    return h + `<div class="row" style="justify-content:space-between;flex-wrap:wrap">${apagar}${Botao.html({texto: ed ? "Salvar alterações" : "Salvar", acao: "fsave", tom: "primary"})}</div>`;
  }
  /* ---------- (v3.2.0) escolha da conta numa lista, dentro da mesma janela ---------- */
  /** Contas que podem ser escolhidas em cada campo (no Saque, sem cartão e sem a conta do outro campo) */
  opcoesConta(alvo){
    const todas = this.k.contasDisponiveis(this.c);
    if (this.kind !== "transfer") return todas;
    const outra = alvo === "conta" ? this.contaDestino : this.conta, l = todas.filter(x => x.id !== outra);
    if (alvo === "contaDestino" && this.modo === "fatura") return l.filter(x => x.tipo === "cartao");   // (v3.5.1) só cartões
    return l.filter(x => x.tipo !== "cartao");
  }
  /** Texto da escolha "sem conta" (cartão, dinheiro de outra pessoa) ou null quando ela não vale */
  get textoSemConta(){
    if (this.kind === "transfer") return null;
    return this.credito ? "Cartão de crédito (sem conta)" : !this.ehMeu ? `Conta de ${this.c.nomeDe(this.pagador)}` : this.contaObrigatoria ? null : "Sem conta";
  }
  static avatarConta(ct){
    if (!ct) return `<span class="cc-av vazio" aria-hidden="true">?</span>`;
    if (Consolidado.ehDinheiro(ct)) return `<span class="cc-av din" aria-hidden="true">R$</span>`;
    const ref = ct.banco || ct.nome || Config.tipoConta(ct.tipo);
    return `<span class="cc-av" style="background:${Instituicoes.cor(ref)}" aria-hidden="true">${U.esc(Instituicoes.sigla(ref))}</span>`;
  }
  descConta(ct){
    const w = ct.carteira ? this.app.S.carteiras().find(x => x.id === ct.carteira) : null;
    return [Config.tipoConta(ct.tipo), ct.banco && ct.banco !== ct.nome ? ct.banco : "", w ? `conjunta · ${w.nome}` : ct.carteira ? "conjunta" : ""].filter(Boolean).map(U.esc).join(" · ");
  }
  /** Botão que mostra a conta escolhida e abre a lista */
  campoConta(rotulo, alvo, obrig){
    const id = this[alvo], ct = id ? this.k.conta(id) : null, sd = ct ? this.k.saldoConta(ct.id) : null;
    const vazio = alvo === "conta" ? this.textoSemConta : null;
    const nome = ct ? U.esc(ct.nome || Config.tipoConta(ct.tipo)) : id ? U.esc(this.k.nomeConta(id) || "conta arquivada") : vazio ? U.esc(vazio) : "Escolha a conta";
    return `<div class="f"><span>${rotulo}${obrig ? " *" : ""}</span><button type="button" class="conta-pick${!id && !vazio ? " falta" : ""}" id="${alvo === "conta" ? "f-conta" : "f-destino"}" data-act="fcontaabrir" data-alvo="${alvo}">
      ${FormLancamento.avatarConta(ct)}<span class="grow"><b class="ellipsis">${nome}</b>${ct ? `<span class="sub">${this.descConta(ct)}</span>` : ""}</span>
      ${sd !== null && ct ? `<span class="num sub ${sd < 0 ? "neg" : ""}">${U.money(sd)}</span>` : ""}<span aria-hidden="true">›</span></button></div>`;
  }
  /** (v2.0.0) De qual conta bancária saiu (ou em qual entrou) o dinheiro */
  htmlConta(){
    const contas = this.k.contasDisponiveis(this.c);
    if (!contas.length && !this.conta){
      if (!this.app.repo.uid || !this.app.repo.emServidor) return "";
      return `<div class="f"><span>${this.kind === "income" ? "Entrou na conta" : "Saiu da conta"}</span><button type="button" class="conta-pick falta" id="f-conta" data-act="fcontanova" data-alvo="conta">
        <span class="cc-av vazio" aria-hidden="true">+</span><span class="grow"><b>Cadastrar minha primeira conta</b><span class="sub">O que você já digitou fica guardado</span></span></button></div>`;
    }
    const rot = this.kind === "income" ? "Entrou na conta" : this.kind === "settle" ? "Pago com a conta" : "Saiu da conta";
    let h = this.campoConta(rot, "conta", this.contaObrigatoria);
    const cta = this.k.conta(this.conta);
    if (Consolidado.ehDinheiro(cta)){ const sd = this.k.saldoConta(cta.id); if (sd !== null && sd <= 0 && this.kind === "expense") h += `<div class="hint">Saldo em ${U.esc(cta.nome || "dinheiro")}: <b class="neg">${U.money(sd)}</b> · lance um saque para abastecer</div>`; }
    return h;
  }
  /** Lista de contas (sub-tela da janela). O lançamento continua guardado em memória. */
  htmlEscolhaConta(){
    const alvo = this.escolhendo, lista = this.opcoesConta(alvo), atual = this[alvo];
    const titulo = this.kind === "transfer" ? (alvo === "conta" ? "Sai de" : this.modo === "fatura" ? "Paga a fatura de" : "Entra em") : this.kind === "income" ? "Entrou na conta" : "Saiu da conta";
    const sd = new Map(this.k.saldosContas().map(x => [x.conta.id, x.saldo]));
    const item = (id, av, nome, sub, dir) => `<button type="button" class="cc-item${id === (atual || "") ? " on" : ""}" role="radio" aria-checked="${id === (atual || "")}" data-act="fcontaesc" data-v="${U.esc(id)}">${av}
      <span class="grow"><b class="ellipsis">${nome}</b>${sub ? `<span class="sub">${sub}</span>` : ""}</span>${dir}</button>`;
    let h = `<div class="sheet-head"><button type="button" class="btn sm" data-act="fcontavoltar">‹ Voltar</button><h2>${U.esc(titulo)}</h2>${Botao.icone({icone: "✕", acao: "close", aria: "Fechar"})}</div>`;
    h += `<div class="hint">O lançamento de ${this.amount ? `<b>R$ ${U.esc(this.amount)}</b>` : "agora"} continua guardado: escolha a conta e você volta para ele.</div>`;
    h += `<div class="cc-lista" role="radiogroup">`;
    if (this.textoSemConta && alvo === "conta") h += item("", `<span class="cc-av vazio" aria-hidden="true">–</span>`, U.esc(this.textoSemConta), "", "");
    h += lista.map(ct => { const v = sd.get(ct.id); return item(ct.id, FormLancamento.avatarConta(ct), U.esc(ct.nome || Config.tipoConta(ct.tipo)), this.descConta(ct),
      v != null ? `<span class="num sub ${v < 0 ? "neg" : ""}">${U.money(v)}</span>` : ""); }).join("");
    if (!lista.length) h += `<div class="sub" style="padding:8px 2px">Nenhuma conta para escolher aqui ainda.</div>`;
    h += `</div><button type="button" class="cc-item cc-livre" data-act="fcontanova" data-alvo="${alvo}">+ Cadastrar conta que está faltando</button>`;
    return h;
  }
  /** Cadastro da conta por cima do lançamento */
  htmlNovaConta(){
    return `<div class="sheet-head"><button type="button" class="btn sm" data-act="fcontavoltar">‹ Voltar</button><h2>Nova conta</h2>${Botao.icone({icone: "✕", acao: "close", aria: "Fechar"})}</div>`
      + `<div class="hint">Depois de criar, a conta já volta escolhida no lançamento.</div>` + this.criador.html();
  }
  /** Volta um passo (cadastro → lista → lançamento). Devolve true se voltou (o Esc e o voltar do Android usam). */
  voltar(){
    if (this.criador){ this.criador = null; if (!this.k.contasDisponiveis(this.c).length) this.escolhendo = null; }
    else if (this.escolhendo) this.escolhendo = null;
    else return false;
    this.app.janela.desenhar(); return true;
  }
  /** Escolheu uma conta (na lista ou recém-criada) para "conta" ou "contaDestino" */
  escolherConta(alvo, id){
    this[alvo] = id;
    if (this.kind === "transfer"){ if (alvo === "conta" && this.conta === this.contaDestino) this.contaDestino = ""; if (alvo === "contaDestino" && this.conta === this.contaDestino) this.conta = "";
      if (this.modo === "fatura" && alvo === "contaDestino" && !U.parseMoney(this.amount) && this.faturaAberta()) this.amount = U.fmtInput(this.faturaAberta()); }
    else this.sincronizarPagamento("conta");
    this.escolhendo = null; this.criador = null; this.error = "";
  }
  /** (v3.2.0) "Já está pago?" no modo simples: Não vira conta a pagar (o vencimento é a data) */
  htmlJaPago(){
    return Campo.rotulo("Já está pago?", Seg.html({acao: "fjapago", opcoes: [["sim", "Sim, já paguei"], ["nao", "Não, vou pagar"]], valor: this.bill ? "nao" : "sim", id: "f-japago"}))
      + (this.bill ? `<div class="hint">Fica em <b>Contas a pagar</b> com vencimento na data acima. Quando pagar, toque em "Paguei".</div>` : "");
  }
  /** (v3.5.1) Transferir: não é gasto nem receita, só muda onde o dinheiro está (ou paga a fatura / vai para alguém) */
  htmlTransferir(){
    const k = this.k, c = this.c, me = c.meuId(), m = this.modo || "entre";
    if (!k.contasDisponiveis(c).filter(x => x.tipo !== "cartao").length)
      return `<div class="hint">Cadastre suas contas para lançar transferências, saques e o pagamento da fatura.</div>` + Botao.html({texto: "+ Cadastrar conta", acao: "fcontanova", dados: {alvo: "conta"}, classe: "self-start"});
    let h = `<div class="chips tf-modos" role="radiogroup" aria-label="Tipo de transferência">${this.modosTransf.map(([v, n]) => `<button type="button" class="chip ${m === v ? "on" : ""}" role="radio" aria-checked="${m === v}" data-act="ftmodo" data-v="${v}">${n}</button>`).join("")}</div>`;
    const amt = U.parseMoney(this.amount) || 0, alguem = m === "alguem";
    h += `<div class="tf-card">${this.linhaTf("conta", "Sai de", -amt)}`
      + (alguem ? "" : `<div class="tf-meio"><button type="button" class="tf-inv" data-act="ftinv" aria-label="Inverter origem e destino" title="Inverter">⇅</button></div>${this.linhaTf("contaDestino", m === "fatura" ? "Paga a fatura de" : "Entra em", amt)}`) + `</div>`;
    if (m === "fatura"){
      const cartoes = k.contasDisponiveis(c).filter(x => x.tipo === "cartao"), f = this.faturaAberta(), ct = k.conta(this.contaDestino);
      if (!cartoes.length) h += `<div class="hint">Cadastre o seu cartão de crédito como conta (tipo Cartão de crédito) para pagar a fatura.</div>` + Botao.html({texto: "+ Cadastrar cartão", acao: "fcontanova", dados: {alvo: "contaDestino"}, classe: "self-start"});
      else h += `<div class="tf-fatura"><span class="grow">${f ? `Fatura em aberto no ${U.esc(ct?.nome || "cartão")}: <b>${U.money(f)}</b>` : `Nenhum gasto lançado neste cartão está em aberto. Digite o valor da fatura.`}<br>Os gastos no crédito já contaram quando foram lançados: pagar a fatura <b>não conta de novo</b> como despesa.</span>${f ? Botao.html({texto: "Valor total", acao: "ftfatura", tam: "sm"}) : ""}</div>`;
    }
    if (alguem){
      h += Campo.rotulo("Vai para", Iniciais.escolha({acao: "fto", itens: c.ativos().filter(x => x.id !== me), selecionado: this.to}));
      h += Campo.rotulo(`Conta como acerto na carteira ${U.esc(c.nome)}?`, Seg.html({acao: "ftacerto", opcoes: [["sim", "Sim · abate na carteira"], ["nao", "Não · só um Pix"]], valor: this.acertoAlguem ? "sim" : "nao", id: "f-acerto"}));
    }
    const ex = {entre: "Ex.: Pix para a poupança", saque: "Ex.: Saque no caixa eletrônico", deposito: "Ex.: Depósito no banco", fatura: "Ex.: Fatura de dezembro", alguem: `Ex.: Pix para ${c.nomeDe(this.to) || "a outra pessoa"}`}[m];
    h += `<div class="grid2">${this.campoItem(ex)}${this.campoData()}</div>`;
    const quem = c.nomeDe(this.to) || "a outra pessoa";
    const dica = {entre: "Transferência entre as suas contas não é gasto nem receita: só muda onde o dinheiro está.",
      saque: "Saque não é gasto: o dinheiro sai do banco e fica no seu Dinheiro em mãos. Os gastos pagos em dinheiro baixam esse saldo.",
      deposito: "Depósito não é receita: o dinheiro em espécie volta para a conta do banco.",
      fatura: "Sai do saldo da conta e baixa a dívida do cartão. Os gastos do cartão já contam nos potes desde que foram lançados.",
      alguem: this.acertoAlguem ? `Sai do seu saldo e abate o que você deve a ${U.esc(quem)} nesta carteira (vira um Acerto).` : `Sai do seu saldo como transferência para ${U.esc(quem)}. Não mexe nos acertos da carteira.`}[m];
    return h + `<div class="hint">${dica}</div>`;
  }
  /** Linha "Sai de" / "Entra em" com o saldo de hoje e como fica depois */
  linhaTf(alvo, rot, delta){
    const id = this[alvo], ct = id ? this.k.conta(id) : null, sd = ct ? this.k.saldoConta(ct.id) : null;
    const nome = ct ? U.esc(ct.nome || Config.tipoConta(ct.tipo)) : id ? U.esc(this.k.nomeConta(id) || "conta arquivada") : "Escolha a conta";
    return `<button type="button" class="tf-lin${!id ? " falta" : ""}" id="${alvo === "conta" ? "f-conta" : "f-destino"}" data-act="fcontaabrir" data-alvo="${alvo}">${FormLancamento.avatarConta(ct)}
      <span class="grow"><span class="sub">${rot}</span><b class="ellipsis">${nome}</b></span>
      ${sd !== null ? `<span class="tf-sd num"><span class="sub">hoje ${U.money(sd)}</span>${delta ? `<b class="${delta < 0 ? "c-bad" : "c-good"}">fica ${U.money(U.r2(sd + delta))}</b>` : ""}</span>` : ""}<span aria-hidden="true">›</span></button>`;
  }
  htmlFrase(){
    const k = this.kind, multi = this.c.multi;
    const ex = k === "transfer" ? "Ex.: transferi 300 do Itaú pro Nubank · paguei a fatura" : k === "income" ? "Ex.: salário 5.000 pessoa001 dia 5" : k === "aporte" ? "Ex.: guardei 500 na reserva de emergência" : k === "settle" ? "Ex.: acerto 150 pessoa002 pagou pessoa001" : multi ? "Ex.: mercado 230 pix pessoa002 pagou 60:40" : "Ex.: tv 2.500 em 10x no crédito";
    const oque = {income: "a receita", settle: "o acerto", aporte: "o aporte", transfer: "a transferência"}[k] || "a despesa";
    return `<div class="phrase"><label class="f" for="f-phrase">Descreva ${oque} do seu jeito e toque em Preencher</label>
      <div class="row">${Campo.texto({id: "f-phrase", valor: this.phrase, placeholder: ex, max: 200})}
      ${Botao.html({texto: this.phraseBusy ? "Lendo…" : LeitorFrase.pronta ? "Preencher com IA" : "Preencher", acao: "phrase", desativado: this.phraseBusy})}</div>
      ${this.phraseStatus ? `<div class="hint">${U.esc(this.phraseStatus)}</div>` : ""}</div>`;
  }
  campoData(rotulo = "Data"){ return Campo.data({rotulo, id: "f-date", valor: this.date}); }
  campoRepetir(desativado){ return this.editando ? "<span></span>" : Campo.select({rotulo: "Repetir", id: "f-freq", opcoes: Object.entries(Config.FREQ), valor: this.freq, desativado}); }
  campoItem(ex){ return Campo.texto({rotulo: "Item - Produto", id: "f-desc", valor: this.desc, placeholder: ex}); }
  campoNota(ex){ return Campo.area({rotulo: "Descritivo", id: "f-note", valor: this.note, placeholder: ex}); }
  /** (v3.1.0) Quem pagou / recebeu: cartões com as iniciais coloridas de cada pessoa */
  pessoas(rotulo, acao, sel){ return Campo.rotulo(rotulo, Iniciais.escolha({acao, itens: this.c.ativos(), selecionado: sel})); }

  htmlAcerto(){
    return this.pessoas("Quem pagou", "ffrom", this.from) + this.pessoas("Para quem", "fto", this.to)
      + `<div class="grid2">${this.campoData()}${Campo.texto({rotulo: "Observação", id: "f-desc", valor: this.desc, placeholder: "Pix, dinheiro…"})}</div>`;
  }
  htmlAporte(){
    if (!this.completo) return this.campoItem("Ex.: Reserva do mês, CDB 110%")
      + `<div class="f"><span>Destino</span>${new SeletorCategoria(this.c, this.cat).html(this.c.potesGuardar())}</div>` + this.campoData()
      + (this.c.multi ? this.pessoas("Quem aportou", "fpaid", this.paidBy) : "");
    return this.campoItem("Ex.: Reserva do mês, CDB 110%") + this.campoNota("Ex.: Aplicado no banco X, resgate em 2027")
      + `<div class="f"><span>Destino (${U.esc(this.c.potes().filter(x => x.guardar).map(x => `${x.pct}% ${x.name}`).join(" · "))})</span>${new SeletorCategoria(this.c, this.cat).html(this.c.potesGuardar())}</div>`
      + `<div class="grid2">${this.campoData()}${this.campoRepetir()}</div>`
      + (this.c.multi ? this.pessoas("Quem aportou", "fpaid", this.paidBy) : "")
      + `<div class="hint">Aporte é dinheiro guardado ou investido: conta para a meta do pote (${U.esc(this.c.potes().filter(x => x.guardar).map(x => x.name).join(" ou "))}), sai do saldo em conta e não entra como despesa.</div>`;
  }
  /** (v3.3.0) Data sugerida: o dia previsto da renda (ainda não lançada) ou hoje */
  sugestaoData(){
    if (this.editando || !this.app.repo.uid) return "";
    const x = this.app.consol.rendasPrevistas(U.addDays(U.today(), -10), U.addDays(U.today(), 5)).find(r => !r.recebida); if (!x) return "";
    const chip = (d, txt) => `<button type="button" class="chip ${this.date === d ? "on" : ""}" data-act="fdataprev" data-v="${d}" data-r="${U.esc(x.renda.id)}">${txt}</button>`;
    return `<div class="chips sugestao-data">${chip(x.data, `${U.esc(U.shortDate(x.data))} · dia previsto (${U.esc(x.renda.nome)})`)}${x.data !== U.today() ? chip(U.today(), "Hoje") : ""}</div>`;
  }
  htmlReceita(){
    if (!this.completo) return this.campoItem("Ex.: Salário, Freela, Reembolso")
      + Campo.rotulo("Tipo de receita", Chips.html({acao: "fincat", itens: Config.CATS_RECEITA, selecionado: this.incCat})) + this.campoData() + this.sugestaoData()
      + (this.c.multi ? this.pessoas("Recebido por", "fpaid", this.paidBy) : "");
    return this.campoItem("Ex.: Salário, Freela, Reembolso") + this.campoNota("Ex.: Salário de novembro, já com descontos")
      + Campo.rotulo("Tipo de receita", Chips.html({acao: "fincat", itens: Config.CATS_RECEITA, selecionado: this.incCat}))
      + `<div class="grid2">${this.campoData()}${this.campoRepetir()}</div>` + this.sugestaoData()
      + (this.c.multi ? this.pessoas("Recebido por", "fpaid", this.paidBy) : "");
  }
  htmlDespesa(){
    const c = this.c, amt = U.parseMoney(this.amount), podeParcelar = !this.editando && this.freq === "none" && !this.bill;
    if (!this.completo) return this.campoItem("Ex.: Arroz 5 kg, Conta de luz")
      + `<div class="f"><span>Categoria</span>${new SeletorCategoria(c, this.cat).html(c.potesGasto())}</div>` + this.campoData()
      + (c.multi ? this.pessoas("Pago por", "fpaid", this.paidBy) + this.htmlDivisao(amt) : "");
    let h = this.campoItem("Ex.: Arroz 5 kg, Conta de luz") + this.campoNota("Ex.: Compra do mês no atacado, dividida com pessoa002")
      + `<div class="f"><span>Categoria</span>${new SeletorCategoria(c, this.cat).html(c.potesGasto())}</div>`
      + `<div class="grid2">${this.campoData(this.bill && !this.paid ? "Vencimento" : podeParcelar && this.inst > 1 ? "1ª parcela em" : "Data")}${this.campoRepetir(this.inst > 1)}</div>`
      + Campo.rotulo("Forma de pagamento", Chips.html({acao: "fpay", itens: Config.PAGAMENTOS.map(p => ({...p, color: Config.CORES_PAGAMENTO[p.id]})), selecionado: this.pay}));
    if (podeParcelar){
      h += `<div class="grid2">${Campo.select({rotulo: "Parcelas", id: "f-inst", opcoes: Array.from({length: 48}, (_, i) => [i + 1, i === 0 ? "À vista" : (i + 1) + "×"]), valor: this.inst})}
        ${this.inst > 1 ? Campo.rotulo("O valor digitado é", Seg.html({acao: "finstmode", opcoes: [["total", "Total"], ["parcela", "Parcela"]], valor: this.instMode})) : "<span></span>"}</div>`;
      if (this.inst > 1) h += `<div class="sub num" id="f-instprev">${this.textoParcelas(amt)}</div>`;
    }
    if (!this.installment && this.inst <= 1)
      h += this.editando && this.bill ? Campo.check({id: "f-paidchk", marcado: this.paid, texto: "Conta já foi paga"}) : !this.editando ? Campo.check({id: "f-bill", marcado: this.bill, texto: "É uma conta a pagar (ainda não paga)"}) : "";
    h += this.htmlProjeto();
    if (c.multi){
      h += this.pessoas("Pago por", "fpaid", this.paidBy)
        + Campo.rotulo("Divisão", Seg.html({acao: "fsplit", opcoes: ["equal", "ratio", "custom", "valor", "todo"].map(x => [x, Config.DIVISOES[x]]), valor: this.splitMode, classe: "seg-divisao"}))
        + (this.splitMode === "ratio" ? `<div class="hint">${c.textoRazao(this.date)}</div>` : "")
        + this.htmlDivisao(amt);
    }
    return h;
  }
  textoParcelas(amt){
    if (!(amt > 0)) return "";
    const total = this.instMode === "total" ? amt : U.r2(amt * this.inst), p = FormLancamento.parcelas(total, this.inst);
    return `${this.inst}× de ${U.money(p[this.inst - 1])}${p[0] !== p[this.inst - 1] ? ` (1ª ${U.money(p[0])})` : ""} · total ${U.money(total)} · última em ${U.shortDate(U.addMonths(this.date, this.inst - 1))}`;
  }
  htmlProjeto(){
    const c = this.c, lista = c.projetosAtivos().concat(this.project && !c.projetosAtivos().some(p => p.id === this.project) && c.projeto(this.project) ? [c.projeto(this.project)] : []);
    const novo = this.app.repo.podeGravar && this.newProj === null ? `<button class="chip" data-act="fprojnew">+ Novo</button>` : "";
    return Campo.rotulo("Projeto", Chips.html({acao: "fproj", itens: [{id: "", name: "Nenhum"}, ...lista], selecionado: this.project, extra: novo})
      + (this.newProj !== null ? `<div class="row">${Campo.texto({id: "f-newproj", valor: this.newProj, placeholder: "Nome do projeto", max: 30})}${Botao.html({texto: "Criar", acao: "fprojadd", tam: "sm"})}</div>` : ""));
  }
  /** Divisão e prévia de quanto cada pessoa paga (por parcela, se parcelado) */
  htmlDivisao(amt){
    const c = this.c, ms = c.ativos(), sh = this.partes();
    const base = this.inst > 1 && amt > 0 ? FormLancamento.parcelas(this.instMode === "total" ? amt : amt * this.inst, this.inst)[this.inst - 1] : amt;
    if (this.splitMode === "valor"){   // (v3.2.0) cada pessoa com o seu valor em R$
      const soma = ms.reduce((t, m) => t + (U.parseMoney(this.valores[m.id] || "0") || 0), 0), falta = U.r2((amt || 0) - soma);
      return `<div class="list">${ms.map(m => `<div class="row" style="padding:4px 0">${Ponto.html(m.color)}<span class="grow">${U.esc(m.name)}</span><span class="sub">R$</span>
        <input class="inp num" style="width:110px;padding:6px 8px" inputmode="decimal" data-fvalor="${U.esc(m.id)}" value="${U.esc(this.valores[m.id] ?? "")}" placeholder="0,00" aria-label="Valor de ${U.esc(m.name)}"></div>`).join("")}</div>
        <div class="sub" id="f-sum">${ms.length === 2 ? "Digite o valor de um e o outro fica com o resto. " : ""}${!(amt > 0) ? "Informe o valor total primeiro." : Math.abs(falta) < .01 ? `<b>Fechou ${U.money(amt)}.</b>` : falta > 0 ? `Falta dividir <b class="err">${U.money(falta)}</b>` : `Passou <b class="err">${U.money(-falta)}</b> do total`}</div>`;
    }
    if (this.splitMode === "todo"){   // (v3.2.0) uma pessoa deve o valor inteiro para quem pagou
      const outros = ms.filter(m => m.id !== this.paidBy), dev = c.membro(this.devedor);
      return (outros.length > 1 ? Campo.rotulo("Quem deve tudo", Iniciais.escolha({acao: "fdevedor", itens: outros, selecionado: this.devedor})) : "")
        + `<div class="sub num" id="f-preview">${dev ? `${U.esc(dev.name)} deve ${amt > 0 ? U.money(base) : "o valor todo"} para ${U.esc(c.nomeDe(this.paidBy))}${this.inst > 1 ? " (por parcela)" : ""}.` : "Escolha quem deve o valor todo."}</div>`;
    }
    if (this.splitMode === "custom"){
      const soma = Object.values(sh).reduce((a, b) => a + b, 0);
      return `<div class="list">${ms.map(m => `<div class="row" style="padding:4px 0">${Ponto.html(m.color)}<span class="grow">${U.esc(m.name)}</span>
        <input class="inp num" style="width:84px;padding:6px 8px" inputmode="decimal" data-fcustom="${U.esc(m.id)}" value="${U.esc(this.custom[m.id] ?? "")}" placeholder="0" aria-label="% de ${U.esc(m.name)}"><span class="sub">%</span>
        <span class="sub num" style="width:86px;text-align:right" data-prev="${U.esc(m.id)}">${base > 0 ? U.money(base * (sh[m.id] || 0) / 100) : ""}</span></div>`).join("")}</div>
        <div class="sub" id="f-sum">${ms.length === 2 ? "Mude um percentual e o outro se ajusta sozinho. " : ""}Soma: <b class="${Math.abs(soma - 100) < .01 ? "" : "err"}">${String(U.r2(soma)).replace(".", ",")}%</b> (precisa dar 100%)</div>`;
    }
    return `<div class="sub num" id="f-preview">${base > 0 ? `${this.inst > 1 ? "Por parcela: " : ""}${ms.map(m => `${U.esc(m.name)} ${U.money(base * (sh[m.id] || 0) / 100)}`).join(" · ")}` : ""}</div>`;
  }
  /** Atualiza só as prévias, sem redesenhar a janela (redesenhar a cada tecla fechava o teclado no celular) */
  atualizarPrevias(raiz){
    if (this.kind !== "expense") return;
    const tmp = document.createElement("div"); tmp.innerHTML = this.html();
    for (const q of ["#f-instprev", "#f-preview", "#f-sum", "[data-prev]"]){
      const velhos = raiz.querySelectorAll(q), novos = tmp.querySelectorAll(q);
      if (velhos.length === novos.length) velhos.forEach((o, i) => { if (o.innerHTML !== novos[i].innerHTML) o.innerHTML = novos[i].innerHTML; });
    }
  }

  /* ================= ações ================= */
  /** Aplica o que o LeitorFrase entendeu, validando cada id contra a carteira */
  aplicar(r){
    const c = this.c, ok = id => c.ativos().some(m => m.id === id);
    if (!r || typeof r !== "object") return;
    if (r.kind === "transfer" && this.temContas){   // (v2.2.0) "saquei 200"; (v3.5.1) "transferi 300 do itaú pro nubank", "paguei a fatura"
      this.kind = "transfer"; this.aplicarModo(FormLancamento.MODOS_TRANSF.some(([v]) => v === r.modo) ? r.modo : "entre");
      const txt = " " + U.norm(this.phrase || "") + " ", achadas = this.k.contasDisponiveis(c).map(x => ({x, i: [x.nome, x.banco].filter(Boolean).map(n => txt.indexOf(" " + U.norm(n))).filter(i => i >= 0).sort((a, b) => a - b)[0] ?? -1})).filter(o => o.i >= 0).sort((a, b) => a.i - b.i).map(o => o.x);
      if (this.modo === "entre" && achadas.length >= 2){ this.conta = achadas[0].id; this.contaDestino = achadas[1].id; }
      else if (this.modo === "fatura"){ const ct = achadas.find(x => x.tipo === "cartao"), sai = achadas.find(x => x.tipo !== "cartao"); if (ct) this.contaDestino = ct.id; if (sai) this.conta = sai.id; }
    }
    else if (["expense", "income", "settle", "aporte"].includes(r.kind) && (r.kind !== "settle" || c.multi)){ if (r.kind !== this.kind) this.cat = c.catPadrao(r.kind); this.kind = r.kind; }
    if (+r.amount > 0) this.amount = U.fmtInput(+r.amount);
    if (typeof r.desc === "string" && r.desc.trim()) this.desc = r.desc.trim().slice(0, 60);
    if (typeof r.note === "string" && r.note.trim() && !this.note) this.note = r.note.trim().slice(0, 300);
    if (this.kind === "income"){ if (Config.CATS_RECEITA.some(x => x.id === r.cat)) this.incCat = r.cat; }
    else if (c.catBruta(r.cat) && c.ehGuardar(r.cat) === (this.kind === "aporte")) this.cat = r.cat;
    if (/^\d{4}-\d{2}-\d{2}$/.test(r.date || "") && !isNaN(U.pd(r.date))) this.date = r.date;
    if (ok(r.paidBy)) this.paidBy = r.paidBy;
    if (["equal", "ratio"].includes(r.split)) this.splitMode = r.split;
    if (r.split === "custom" && r.custom && typeof r.custom === "object"){ const x = {}; for (const [k, v] of Object.entries(r.custom)) if (ok(k) && isFinite(+v)) x[k] = String(U.r2(+v)).replace(".", ","); if (Object.keys(x).length){ this.custom = x; this.splitMode = "custom"; } }
    if (Config.PAGAMENTOS.some(p => p.id === r.pay)){ this.pay = r.pay; this.sincronizarPagamento("pay"); }
    const n = parseInt(r.installments, 10); if (n >= 2 && n <= 48){ this.inst = n; this.freq = "none"; this.bill = false; this.instMode = r.amountIsInstallment ? "parcela" : "total"; }
    if (c.projetosAtivos().some(p => p.id === r.project)) this.project = r.project;
    if (r.bill === true && this.kind === "expense" && this.inst <= 1) this.bill = true;
    if (ok(r.from)) this.from = r.from; if (ok(r.to)) this.to = r.to;
  }
  async preencher(){
    const app = this.app, txt = (this.phrase || "").trim();
    if (!txt){ this.phraseStatus = "Escreva algo como: mercado 230 pix"; return app.janela.desenhar(); }
    this.phraseBusy = true; this.phraseStatus = ""; this.error = ""; app.janela.desenhar();
    const {dados, viaIA} = await new LeitorFrase(this.c).ler(txt, this.kind, app.repo);
    if (app.janela.atual !== this) return;   // janela fechada durante a leitura
    this.aplicar(dados); this.phraseBusy = false;
    this.phraseStatus = viaIA ? "Preenchido pela IA. Confira os campos e toque em Salvar." : "Preenchido automaticamente. Confira os campos e toque em Salvar.";
    app.janela.desenhar();
  }
  falha(msg){ this.error = msg; this.app.janela.desenhar(); }

  /** Monta o documento a gravar; devolve null (e mostra o erro) se algo estiver faltando */
  documento(){
    const c = this.c, amt = U.parseMoney(this.amount), agora = Date.now(), quem = c.multi ? this.paidBy : c.ativos()[0].id;
    if (!(amt > 0)) return this.falha("Informe um valor maior que zero."), null;
    if (!this.date) return this.falha("Escolha a data."), null;
    let doc;
    if (this.kind === "transfer"){   // (v2.2.0, v3.5.1)
      const m = this.modo || "entre", me = c.meuId();
      if (m === "alguem"){
        if (!this.conta) return this.falha("Escolha de qual conta o dinheiro saiu."), null;
        if (!this.to || this.to === me) return this.falha("Escolha para quem foi o dinheiro."), null;
        doc = this.acertoAlguem
          ? {kind: "settle", from: me, to: this.to, amount: amt, date: this.date, desc: this.desc.trim(), conta: this.conta, modo: "alguem", createdAt: this.createdAt || agora}
          : {kind: "transfer", desc: this.desc.trim(), amount: amt, date: this.date, conta: this.conta, para: this.to, modo: "alguem", paidBy: me, createdAt: this.createdAt || agora};
        if (this.note.trim()) doc.note = this.note.trim();
        return doc;
      }
      if (!this.conta || !this.contaDestino) return this.falha(m === "fatura" ? "Escolha a conta que paga e o cartão da fatura." : "Escolha de qual conta o dinheiro saiu e para onde foi."), null;
      if (this.conta === this.contaDestino) return this.falha("A conta de origem e a de destino precisam ser diferentes."), null;
      if (m === "fatura" && this.k.conta(this.contaDestino)?.tipo !== "cartao") return this.falha("Escolha o cartão de crédito da fatura."), null;
      doc = {kind: "transfer", desc: this.desc.trim(), amount: amt, date: this.date, conta: this.conta, contaDestino: this.contaDestino, modo: m, paidBy: me, createdAt: this.createdAt || agora};
      if (this.note.trim()) doc.note = this.note.trim();
      return doc;
    }
    if (this.kind === "settle"){
      if (!this.from || !this.to || this.from === this.to) return this.falha("Escolha duas pessoas diferentes."), null;
      doc = {kind: "settle", from: this.from, to: this.to, amount: amt, date: this.date, desc: this.desc.trim(), createdAt: this.createdAt || agora};
    } else if (this.kind === "aporte") doc = {kind: "aporte", desc: this.desc.trim(), amount: amt, cat: this.cat, date: this.date, paidBy: quem, createdAt: this.createdAt || agora};
    else if (this.kind === "income") doc = {kind: "income", desc: this.desc.trim(), amount: amt, cat: this.incCat, date: this.date, receivedBy: quem, createdAt: this.createdAt || agora};
    else {
      const partes = this.partes(), soma = Object.values(partes).reduce((a, b) => a + b, 0);
      if (this.splitMode === "valor" && c.multi){
        const t = c.ativos().reduce((s2, m) => s2 + (U.parseMoney(this.valores[m.id] || "0") || 0), 0);
        if (Math.abs(t - amt) > .01) return this.falha(`Os valores de cada pessoa precisam somar ${U.money(amt)} (agora somam ${U.money(t)}).`), null;
      }
      if (this.splitMode === "todo" && c.multi && (!this.devedor || this.devedor === this.paidBy || !c.ativos().some(m => m.id === this.devedor)))
        return this.falha("Escolha quem deve o valor todo (precisa ser outra pessoa, não quem pagou)."), null;
      if (Math.abs(soma - 100) > .01) return this.falha(this.splitMode === "valor" ? "Os valores de cada pessoa precisam fechar o total." : "A divisão personalizada precisa somar 100%."), null;
      doc = {kind: "expense", desc: this.desc.trim(), amount: amt, cat: this.cat, date: this.date, paidBy: quem, splitMode: c.multi ? this.splitMode : "solo", shares: partes, createdAt: this.createdAt || agora};
      if (this.pay) doc.pay = this.pay;
      if (this.project) doc.project = this.project;
      if (this.installment) doc.installment = this.installment;
      if (this.bill){ doc.bill = true; doc.paid = !!this.paid; doc.due = this.due || this.date; }
    }
    if (this.recurringId && this.kind !== "settle") doc.recurringId = this.recurringId;
    // (v2.2.0) pago em dinheiro sai do Dinheiro em mãos; conta obrigatória (menos cartão de crédito e dinheiro de outra pessoa)
    if (this.kind === "expense" && this.pay === "dinheiro" && this.ehMeu && this.k.contaDinheiro()) this.conta = this.k.contaDinheiro().id;
    if (this.contaObrigatoria && !this.conta) return this.falha(this.kind === "income" ? "Escolha em qual conta o dinheiro entrou." : "Escolha de qual conta saiu o dinheiro (se foi em espécie, escolha o Dinheiro em mãos)."), null;
    if (this.conta) doc.conta = this.conta;   // (v2.0.0)
    if (this.kind === "expense" && Consolidado.ehDinheiro(this.k.conta(this.conta))) doc.pay = "dinheiro";
    if (this.kind !== "settle" && this.note.trim()) doc.note = this.note.trim();
    return doc;
  }
  async salvar(){
    const app = this.app, c = this.c, repo = app.repo;
    if (this.newProj !== null && this.newProj.trim()){ this.project = await app.novoProjeto(this.newProj.trim()); this.newProj = null; }
    const doc = this.documento(); if (!doc) return;
    if (this.pay) U.lsSet("mam-pay", this.pay);
    const recorrente = !this.id && this.kind !== "settle" && this.freq !== "none";
    const nParc = this.kind === "expense" && !this.id && !recorrente && !this.bill ? this.inst : 1;
    let ok;
    if (recorrente) ok = await repo.set(`${c.caminho}/recurring/${U.uid()}`, {...doc, freq: this.freq, start: this.date, generatedUntil: null});
    else if (nParc > 1){
      const total = this.instMode === "total" ? doc.amount : U.r2(doc.amount * nParc), partes = FormLancamento.parcelas(total, nParc), gid = U.uid(), nome = doc.desc || c.cat(doc.cat).name;
      ok = true;
      for (let i = 0; i < nParc && ok; i++){
        const p = {...doc, amount: partes[i], date: U.addMonths(this.date, i), desc: `${nome} (${i + 1}/${nParc})`, installment: {group: gid, n: i + 1, of: nParc}, createdAt: doc.createdAt + i};
        ok = await repo.set(`${c.caminho}/expenses/${gid}-${i + 1}`, p); if (ok) app.sync.aplicarLocal(`${gid}-${i + 1}`, p);
      }
    } else { const id = this.id || U.uid(); ok = await repo.set(`${c.caminho}/expenses/${id}`, doc); if (ok) app.sync.aplicarLocal(id, doc); }
    if (!ok) return this.falha("Não foi possível salvar agora. Confira a conexão e toque em Salvar de novo; nada do que você digitou foi perdido.");
    app.janela.fechar(); app.render();
    if (doc.kind === "income") app.carregarEntradas?.();   // (v3.0.0) a renda real mudou
    const freq = (Config.FREQ[this.freq] || "repete").toLowerCase();
    // (v2.2.0) dinheiro em espécie negativo: avisa e deixa salvar (provavelmente faltou lançar um saque)
    const neg = this.avisoDinheiroNegativo(doc);
    const av = (m, tom = "") => app.aviso.mostrar(neg ? `${m} ${neg}` : m, neg ? "bad" : tom);
    if (doc.kind === "transfer"){ const d = this.k.conta(doc.contaDestino), o = this.k.conta(doc.conta), nm = x => x?.nome || Config.tipoConta(x?.tipo);   // (v3.5.1)
      if (doc.modo === "alguem") return av(`Transferência de ${U.money(doc.amount)} para ${c.nomeDe(doc.para)} registrada (sem mexer nos acertos).`);
      if (doc.modo === "fatura") return av(`Fatura paga: ${U.money(doc.amount)} saiu de ${nm(o)} para o ${nm(d)}.`);
      return av(Consolidado.ehDinheiro(d) ? `Saque registrado: ${U.money(doc.amount)} foi para ${d.nome || "Dinheiro em mãos"} (saldo ${U.money(this.k.saldoConta(d.id) ?? 0)}).`
        : `${Consolidado.ehDinheiro(o) ? "Depósito" : "Transferência"} registrad${Consolidado.ehDinheiro(o) ? "o" : "a"}: ${U.money(doc.amount)} de ${nm(o)} para ${nm(d)}.`); }
    if (doc.kind === "settle") return av(doc.modo === "alguem" ? `Acerto registrado: ${U.money(doc.amount)} para ${c.nomeDe(doc.to)}, pago com ${this.k.nomeConta(doc.conta) || "a conta"}.` : "Acerto registrado.");
    let pessoal = !recorrente && nParc === 1 && !this.id ? app.consol.avisoLancamento(doc, c) : null;   // (V15) quanto saiu do saldo pessoal
    if (neg) pessoal = {txt: (pessoal ? pessoal.txt + " " : "") + neg, tom: "bad"};
    if (doc.kind === "aporte") return app.aviso.mostrar((recorrente ? `Aporte recorrente criado (${freq}).` : "Aporte registrado.") + (pessoal ? " " + pessoal.txt : ""), pessoal?.tom === "bad" ? "bad" : pessoal?.tom || "");
    if (doc.kind === "income") return av(recorrente ? `Receita recorrente criada (${freq}).` : "Receita registrada.");
    if (nParc > 1) return av(`${nParc} parcelas lançadas.`);
    if (doc.bill && !doc.paid) return av(recorrente ? `Conta recorrente criada (${freq}). Aparece em Contas a pagar.` : "Conta a pagar registrada.");
    setTimeout(() => this.avisarMetas(doc, recorrente ? `Recorrente criada (${freq}).` : "Lançamento salvo.", pessoal), 350);
  }
  /** (v2.2.0) Texto de aviso se o dinheiro em espécie ficou negativo depois deste lançamento */
  avisoDinheiroNegativo(doc){
    const id = doc.conta; if (!id || Financas.pendente(doc)) return "";
    const cta = this.k.conta(id); if (!Consolidado.ehDinheiro(cta)) return "";
    const sd = this.k.saldoConta(id); if (sd === null || sd >= 0) return "";
    return `Atenção: ${cta.nome || "Dinheiro em mãos"} ficou negativo (${U.money(sd)}). Faltou lançar um saque?`;
  }
  /** Depois de salvar uma despesa do mês: avisa se o grupo, a categoria ou o total passou ou chegou perto da meta */
  avisarMetas(doc, padrao, pessoal){
    const app = this.app, c = app.S.carteira, fin = app.S.fin, p = c.periodo(0, "mes");
    // (V15) junta o aviso do saldo pessoal ("tira R$ X do seu saldo; sobram R$ Y") ao aviso de metas
    const av = {mostrar: (m, tom = "") => app.aviso.mostrar(pessoal ? `${m} ${pessoal.txt}` : m, tom === "bad" || pessoal?.tom === "bad" ? "bad" : tom || pessoal?.tom || "")};
    if (doc.date < p.start || doc.date > p.end || doc.date > U.today()) return av.mostrar(padrao);
    const feitos = Financas.efetivos(Financas.noPeriodo(p, fin.despesas()));
    const g = c.grupoDe(doc.cat), gl = c.limiteGrupo(g, p), gs = Financas.soma(fin.noGrupo(feitos, g)), gn = c.pote(g).name;
    const raiz = c.cat(doc.cat).rootId, lim = c.limiteCat(raiz, p), sp = Financas.soma(fin.naCategoria(feitos, raiz)), rn = c.cat(raiz).name;
    const tl = c.limiteTotal(p), tot = Financas.soma(feitos);
    if (gl && gs >= gl) return av.mostrar(`Atenção: ${gn} passou da meta (${U.money(gs)} de ${U.money(gl)}).`, "bad");
    if (lim && sp >= lim) return av.mostrar(`Atenção: ${rn} estourou o limite (${U.money(sp)} de ${U.money(lim)}).`, "bad");
    if (tl && tot >= tl) return av.mostrar(`Atenção: o orçamento do mês estourou (${U.money(tot)} de ${U.money(tl)}).`, "bad");
    if (gl && gs >= gl * .8) return av.mostrar(`${gn} já usou ${Math.round(gs / gl * 100)}% da meta do mês.`, "warn");
    if (lim && sp >= lim * .8) return av.mostrar(`${rn} já usou ${Math.round(sp / lim * 100)}% do limite.`, "warn");
    if (tl && tot >= tl * .8) return av.mostrar(`Já foram ${Math.round(tot / tl * 100)}% do orçamento do mês.`, "warn");
    av.mostrar(padrao);
  }

  /** Ações de clique da janela (data-act) */
  acoes(){
    const app = this.app, re = () => app.janela.desenhar();
    return {
      fkind: el => { const v = el.dataset.v, era = this.kind; if (v !== "transfer" && this.c.ehGuardar(this.cat) !== (v === "aporte")) this.cat = this.c.catPadrao(v); this.kind = v; this.error = "";
        if (v === "transfer"){ if (!this.modo) this.modo = "entre"; this.aplicarModo(); }
        else if (era === "transfer"){ this.conta = FormLancamento.contaPadrao(app, this.c); this.sincronizarPagamento("pay"); }
        re(); },
      fcat: el => { this.cat = el.dataset.v; re(); },
      // (v3.5.1) Transferir
      ftmodo: el => { this.aplicarModo(el.dataset.v); this.error = ""; re(); },
      ftinv: () => { [this.conta, this.contaDestino] = [this.contaDestino, this.conta]; this.modo = this.modoDasContas(); this.error = ""; re(); },
      ftfatura: () => { const f = this.faturaAberta(); if (f) this.amount = U.fmtInput(f); re(); },
      ftacerto: el => { this.acertoAlguem = el.dataset.v === "sim"; re(); },
      fincat: el => { this.incCat = el.dataset.v; re(); },
      // (v2.2.0) dinheiro de outra pessoa não sai da minha conta pessoal (só de uma conjunta)
      fpaid: el => { this.paidBy = el.dataset.v; if (this.splitMode === "todo") { this.devedor = ""; this.prepararDivisao(); } if (!this.ehMeu && this.conta && !this.k.conta(this.conta)?.carteira) this.conta = ""; else if (this.ehMeu && !this.conta){ this.conta = FormLancamento.contaPadrao(app, this.c); this.sincronizarPagamento("pay"); } re(); },
      fmais: () => { this.mais = !this.mais; re(); },
      ffrom: el => { this.from = el.dataset.v; re(); },
      fto: el => { this.to = el.dataset.v; re(); },
      fpay: el => { this.pay = this.pay === el.dataset.v ? "" : el.dataset.v; this.sincronizarPagamento("pay"); re(); },
      fproj: el => { this.project = el.dataset.v; re(); },
      fprojnew: () => { this.newProj = ""; re(); setTimeout(() => U.$("#f-newproj")?.focus(), 20); },
      fprojadd: async () => { const n = (this.newProj || "").trim(); if (n){ this.project = await app.novoProjeto(n); this.newProj = null; } re(); },
      finstmode: el => { this.instMode = el.dataset.v; re(); },
      fsplit: el => { this.splitMode = el.dataset.v; this.prepararDivisao(); if (this.splitMode === "custom" && !Object.keys(this.custom).length){ const r = this.c.partesRazao(this.date); this.c.ativos().forEach(m => this.custom[m.id] = String(U.r2(r[m.id])).replace(".", ",")); } re(); },
      fdataprev: el => {   // (v3.3.0) dia previsto da renda: também preenche nome e valor se estiverem vazios
        this.date = el.dataset.v; const pf = app.consol.perfil(), r = [pf.renda, ...pf.outrasRendas].find(x => x.id === el.dataset.r);
        if (r){ if (!this.amount && r.valor) this.amount = U.fmtInput(r.valor); if (!this.desc) this.desc = r.nome; }
        re(); },
      fdevedor: el => { this.devedor = el.dataset.v; re(); },
      fjapago: el => { this.bill = el.dataset.v === "nao"; this.paid = false; re(); },
      // (v3.2.0) escolha e cadastro de conta dentro da janela (o lançamento fica guardado)
      fcontaabrir: el => { this.escolhendo = el.dataset.alvo || "conta"; re(); },
      fcontaesc: el => { this.escolherConta(this.escolhendo || "conta", el.dataset.v); re(); },
      fcontavoltar: () => this.voltar(),
      fcontanova: el => { this.escolhendo = el.dataset.alvo || this.escolhendo || "conta"; this.criador = new CriadorConta(app, this.c); re(); setTimeout(() => U.$("#cc-busca")?.focus(), 30); },
      ...(this.criador ? this.criador.acoes(re, id => { const alvo = this.escolhendo || "conta"; this.escolherConta(alvo, id); re(); app.aviso.mostrar(`Conta ${this.k.nomeConta(id)} criada e escolhida.`); }) : {}),
      phrase: () => this.preencher(),
      fsave: async el => { el.disabled = true; await this.salvar(); if (el.isConnected) el.disabled = false; },
      fdelete: el => app.confirmar(el, "fdel", async () => {
        const caminho = `${this.c.caminho}/expenses/${this.id}`, antes = app.S.lancamentos.find(x => x.id === this.id), kind = this.kind;
        if (await app.repo.del(caminho)){
          app.janela.fechar(); if (kind === "income") app.carregarEntradas?.();
          // (v3.1.0) apagou sem querer? DESFAZER grava o mesmo lançamento de volta (mesmo id)
          if (!antes) return app.aviso.mostrar("Lançamento excluído.");
          const doc = {...antes}; delete doc.id;
          app.aviso.desfazer(`${antes.desc || "Lançamento"} excluído.`, async () => {
            if (await app.repo.set(caminho, doc)){ app.sync.aplicarLocal?.(antes.id, doc); app.render(); app.aviso.mostrar("Lançamento de volta."); if (kind === "income") app.carregarEntradas?.(); }
          });
        }
      }),
      fdelall: el => app.confirmar(el, "fdelall", async () => {
        const g = this.installment?.group; if (!g) return; const lista = app.S.lancamentos.filter(x => x.installment?.group === g);
        for (const x of lista) await app.repo.del(`${this.c.caminho}/expenses/${x.id}`);
        app.janela.fechar(); app.aviso.mostrar(`${lista.length} parcelas excluídas.`);
      }),
    };
  }
  /** Digitação nos campos da janela */
  digitou(t){
    if (t.id === "f-amount"){ this.amount = t.value; this.atualizarPrevias(this.app.janela.el); }
    else if (t.id === "f-desc") this.desc = t.value;
    else if (t.id === "f-note") this.note = t.value;
    else if (t.id === "f-date") this.date = t.value;
    else if (t.id === "f-phrase") this.phrase = t.value;
    else if (t.id === "f-newproj") this.newProj = t.value;
    else if (t.dataset.fcustom) this.ajustarPersonalizado(t);
    else if (t.dataset.fvalor) this.ajustarValor(t);
    else if (this.criador) this.criador.digitou(t);
  }
  /** (V10) Personalizado: com duas pessoas, mudar uma ajusta a outra para fechar 100%.
      Com três ou mais, o campo nunca deixa a soma passar de 100%. */
  ajustarPersonalizado(t){
    const ms = this.c.ativos(), id = t.dataset.fcustom, txt = String(t.value).trim();
    const num = s => { const n = parseFloat(String(s ?? "").replace(",", ".")); return isFinite(n) ? n : 0; };
    const fmt = n => String(U.r2(n)).replace(".", ",");
    if (txt === "" || /[.,]$/.test(txt)){ this.custom[id] = txt; }   // deixa terminar de digitar "60," ou apagar
    else {
      const outros = ms.filter(m => m.id !== id).reduce((s, m) => s + num(this.custom[m.id]), 0);
      let v = Math.min(100, Math.max(0, num(txt)));
      if (ms.length > 2) v = Math.min(v, 100 - outros);
      this.custom[id] = fmt(v); if (fmt(v) !== txt) t.value = fmt(v);
    }
    if (ms.length === 2){
      const outro = ms.find(m => m.id !== id), resto = fmt(100 - Math.min(100, Math.max(0, num(this.custom[id]))));
      this.custom[outro.id] = resto;
      const campo = this.app.janela.el.querySelector(`[data-fcustom="${CSS.escape(outro.id)}"]`); if (campo) campo.value = resto;
    }
    this.atualizarPrevias(this.app.janela.el);
  }
  /** (v3.2.0) Valor exato: com duas pessoas, o outro fica com o que falta para o total */
  ajustarValor(t){
    const ms = this.c.ativos(), id = t.dataset.fvalor; this.valores[id] = t.value;
    const amt = U.parseMoney(this.amount), v = U.parseMoney(t.value);
    if (ms.length === 2 && amt > 0 && isFinite(v) && !/[.,]$/.test(t.value.trim())){
      const outro = ms.find(m => m.id !== id), resto = U.fmtInput(Math.max(0, U.r2(amt - v)));
      this.valores[outro.id] = resto; const campo = this.app.janela.el.querySelector(`[data-fvalor="${CSS.escape(outro.id)}"]`); if (campo) campo.value = resto;
    }
    this.atualizarPrevias(this.app.janela.el);
  }
  /** Mudanças em selects e caixas de marcar */
  mudou(t){
    const re = () => this.app.janela.desenhar();
    if (t.id === "f-freq"){ this.freq = t.value; re(); }
    else if (t.id === "f-inst"){ this.inst = +t.value; if (this.inst > 1){ this.freq = "none"; this.bill = false; } re(); }
    else if (t.id === "f-bill"){ this.bill = t.checked; re(); }
    else if (t.id === "f-paidchk"){ this.paid = t.checked; re(); }
    else if (t.id === "f-conta"){ this.conta = t.value; if (this.kind === "transfer" && this.conta === this.contaDestino) this.contaDestino = ""; this.sincronizarPagamento("conta"); re(); }
    else if (t.id === "f-destino"){ this.contaDestino = t.value; if (this.conta === this.contaDestino) this.conta = ""; re(); }
  }
  /** (v3.2.0) Ao trocar a divisão: "deve tudo" já vem com a outra pessoa; "valor exato" parte da divisão atual */
  prepararDivisao(){
    const c = this.c, ms = c.ativos();
    if (this.splitMode === "todo" && (!this.devedor || this.devedor === this.paidBy)) this.devedor = ms.find(m => m.id !== this.paidBy)?.id || "";
    if (this.splitMode === "valor" && !Object.values(this.valores).some(v => String(v).trim())){
      const amt = U.parseMoney(this.amount); if (amt > 0){ const r = c.partesIguais(); ms.forEach(m => this.valores[m.id] = U.fmtInput(U.r2(amt * (r[m.id] || 0) / 100))); }
    }
  }
  /** Enter: na frase preenche; no novo projeto cria; nos demais campos salva */
  enter(t){
    if (this.criador){ if (t.id === "cc-busca") U.$("#sheet .cc-item[data-act=ccbanco]")?.click(); return; }   // (v3.2.0) Enter na busca pega o 1º banco
    if (t.id === "f-phrase") return this.preencher();
    if (t.id === "f-newproj") return this.acoes().fprojadd();
    if (t.matches("input:not([type=date]):not([type=checkbox])")) U.$("#sheet [data-act=fsave]")?.click();
  }
}

/** Seletor de categoria em árvore: raízes por grupo e, abaixo, as subcategorias do item escolhido, nível a nível */
class SeletorCategoria {
  constructor(c, atual){ this.c = c; this.atual = atual; }
  html(grupos){
    const c = this.c, cadeia = c.cadeia(this.atual).map(x => x.id);
    const chip = (x, on) => `<button class="chip ${on ? "on" : ""}" data-act="fcat" data-v="${U.esc(x.id)}">${x.parent ? "" : Ponto.html(x.color || "#5d6b7a")}${U.esc(x.name)}</button>`;
    let h = grupos.map(g => { const rs = c.raizesDoGrupo(g); if (!rs.length) return "";
      return `${grupos.length > 1 ? `<div class="pick-grp">${U.esc(c.pote(g).name)} · ${c.pote(g).pct}%</div>` : ""}<div class="chips">${rs.map(x => chip(x, cadeia[0] === x.id)).join("")}</div>`; }).join("");
    for (let i = 0; i < cadeia.length; i++){
      const filhas = c.filhas(cadeia[i]).filter(x => !x.archived); if (!filhas.length) break;
      h += `<div class="subpick" style="--lvl:${i + 1}"><span class="sub">${U.esc(c.catBruta(cadeia[i]).name)} ›</span><div class="chips">${filhas.map(x => chip(x, cadeia[i + 1] === x.id)).join("")}</div></div>`;
    }
    return `<div class="picker">${h}</div>`;
  }
}
