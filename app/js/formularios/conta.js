/* Meio a Meio com Razão — js/formularios/conta.js  (v3.2.0)
   CriadorConta: cadastro rápido de conta bancária, com busca do banco enquanto a pessoa digita.
   Não é uma janela própria: é um "pedaço" que outra tela desenha dentro dela. Assim o Novo lançamento abre o cadastro
   por cima do que já foi digitado (nada se perde) e a página Contas e categorias usa o mesmo cadastro.
   JanelaNovaConta: o mesmo cadastro numa janela sozinha (usada pela página Contas e categorias). */
"use strict";

class CriadorConta {
  static TIPOS = Config.TIPOS_CONTA.filter(t => t[0] !== "dinheiro");
  /** @param {App} app @param {Carteira} c carteira atual (para conta conjunta) */
  constructor(app, c){
    this.app = app; this.c = c;
    Object.assign(this, {busca: "", banco: null, nome: "", nomeEditado: false, tipo: "corrente", saldo: "", dono: "eu", erro: "", salvando: false});
  }
  get S(){ return this.app.S; }

  /* ---------- desenho ---------- */
  html(){
    const sel = this.banco;
    let h = `<div class="cc">`;
    if (!sel){
      h += `<label class="f" for="cc-busca">Banco ou instituição
        <input class="inp" id="cc-busca" autocomplete="off" placeholder="Digite o nome ou o código (ex.: nu, itaú, 260)" value="${U.esc(this.busca)}" autofocus></label>
        <div id="cc-res">${this.htmlResultados()}</div>`;
    } else {
      h += `<div class="cc-escolhido">${CriadorConta.avatar(sel.nome)}<span class="grow"><b>${U.esc(sel.nome)}</b><span class="sub">${sel.compe ? `Banco ${U.esc(sel.compe)}` : sel.livre ? "nome digitado" : "Instituição Pix"}</span></span>
        ${Botao.html({texto: "Trocar", acao: "cctrocar", tam: "sm"})}</div>`;
      h += Campo.texto({rotulo: "Nome da conta (como você quer ver)", id: "cc-nome", valor: this.nome, max: 40, placeholder: "Ex.: Nubank, Itaú salário"});
    }
    h += Campo.rotulo("Tipo", `<div class="chips">${CriadorConta.TIPOS.map(([id, nome]) => `<button type="button" class="chip ${this.tipo === id ? "on" : ""}" data-act="cctipo" data-v="${id}">${U.esc(nome)}</button>`).join("")}</div>`);
    const donos = [["eu", "Só minha"], ...(this.c?.multi ? [["carteira", `Conjunta · ${this.c.nome}`]] : [])];
    h += `<div class="grid2">${Campo.texto({rotulo: "Saldo de hoje (opcional)", id: "cc-saldo", valor: this.saldo, placeholder: "R$ 0,00", modo: "decimal", classe: "num"})}
      ${donos.length > 1 ? Campo.rotulo("De quem é", Seg.html({acao: "ccdono", opcoes: donos, valor: this.dono})) : "<span></span>"}</div>`;
    if (this.erro) h += `<div class="err">${U.esc(this.erro)}</div>`;
    h += Botao.html({texto: this.salvando ? "Criando…" : sel ? `Criar ${sel.nome}` : "Escolha ou digite o banco", acao: "ccsalvar", tom: "primary", desativado: !sel || this.salvando, classe: "cc-criar"});
    h += `<div class="hint" style="text-align:center">Lista oficial de bancos do Banco Central, guardada no app (funciona sem internet).</div>`;
    return h + `</div>`;
  }
  htmlResultados(){
    const lista = Instituicoes.buscar(this.busca, 8), q = this.busca.trim();
    const titulo = q ? `${lista.length} encontrada${lista.length === 1 ? "" : "s"}` : "Mais usados";
    let h = `<div class="cc-titulo">${titulo}</div><div class="cc-lista">`;
    h += lista.map(i => `<button type="button" class="cc-item" data-act="ccbanco" data-v="${U.esc(i.nome)}" data-c="${U.esc(i.compe)}">${CriadorConta.avatar(i.nome)}
      <span class="grow"><b class="ellipsis">${U.esc(i.nome)}</b><span class="sub">${i.compe ? `Banco ${U.esc(i.compe)}` : "Instituição Pix"}</span></span></button>`).join("");
    if (q) h += `<button type="button" class="cc-item cc-livre" data-act="ccnaoachei">+ Não achei: usar “${U.esc(q)}” como nome</button>`;
    return h + `</div>`;
  }
  static avatar(nome){ return `<span class="cc-av" style="background:${Instituicoes.cor(nome)}" aria-hidden="true">${U.esc(Instituicoes.sigla(nome))}</span>`; }

  /* ---------- eventos (a tela que hospeda repassa) ---------- */
  /** @param {() => void} redesenhar  @param {(id:string) => void} aoCriar */
  acoes(redesenhar, aoCriar){
    return {
      ccbanco: el => { this.escolher({nome: el.dataset.v, compe: el.dataset.c || ""}); redesenhar(); },
      ccnaoachei: () => { const n = this.busca.trim(); if (n){ this.escolher({nome: n, compe: "", livre: true}); redesenhar(); } },
      cctrocar: () => { this.banco = null; redesenhar(); setTimeout(() => U.$("#cc-busca")?.focus(), 30); },
      cctipo: el => { this.tipo = el.dataset.v; redesenhar(); },
      ccdono: el => { this.dono = el.dataset.v; redesenhar(); },
      ccsalvar: async () => { this.salvando = true; this.erro = ""; redesenhar(); const id = await this.salvar(); this.salvando = false; if (id) aoCriar(id); else redesenhar(); },
    };
  }
  escolher(b){ this.banco = b; if (!this.nomeEditado) this.nome = b.nome; this.erro = ""; }
  /** Digitação: a busca atualiza só a lista (redesenhar tudo a cada tecla fecharia o teclado no celular) */
  digitou(t){
    if (t.id === "cc-busca"){ this.busca = t.value; const r = U.$("#cc-res"); if (r) r.innerHTML = this.htmlResultados(); return true; }
    if (t.id === "cc-nome"){ this.nome = t.value; this.nomeEditado = true; return true; }
    if (t.id === "cc-saldo"){ this.saldo = t.value; return true; }
    return false;
  }

  /* ---------- gravação ---------- */
  /** Cria a conta no servidor; devolve o id (ou null, com o erro na tela) */
  async salvar(){
    const app = this.app, nome = (this.nome || this.banco?.nome || "").trim();
    if (!this.banco || !nome){ this.erro = "Escolha o banco ou digite o nome da conta."; return null; }
    const saldo = this.saldo.trim() ? U.parseMoney(this.saldo) : 0;
    if (isNaN(saldo)){ this.erro = "Saldo inválido. Use números, como 1.250,00 (negativo com -)."; return null; }
    const doc = {nome, tipo: this.tipo, banco: this.banco.livre ? null : this.banco.nome, compe: this.banco.compe || null, saldoInicial: saldo, criado: Date.now()};
    if (this.dono === "carteira" && this.c?.multi) doc.carteira = this.c.id; else doc.dono = app.repo.uid;
    for (const k of ["banco", "compe"]) if (!doc[k]) delete doc[k];
    const id = U.uid();
    if (!(await app.repo.set(`contas/${id}`, doc))){ this.erro = "Não foi possível criar a conta. Confira a conexão com o servidor."; return null; }
    this.S.contas = [...(this.S.contas || []), {...doc, id}];
    if (!app.consol.perfil().d.contaPadrao && !doc.carteira) await app.salvarPerfil({contaPadrao: id});
    return id;
  }
}

/** O cadastro sozinho numa janela (página Contas e categorias › + Nova conta) */
class JanelaNovaConta {
  constructor(app){ this.app = app; this.cc = new CriadorConta(app, app.S.carteira); }
  html(){ return Janela.cabecalho("Nova conta") + this.cc.html(); }
  acoes(){ return this.cc.acoes(() => this.app.janela.desenhar(), id => { this.app.janela.fechar(); this.app.aviso.mostrar(`Conta ${this.app.consol.nomeConta(id)} criada.`); this.app.render(); }); }
  digitou(t){ this.cc.digitou(t); }
}
