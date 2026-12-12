/* Meio a Meio com Razão — js/telas/planejar.js  (v3.1.0)
   TelaPlanejar: o que vem pela frente, numa página só — Metas (divisão em potes com a renda real), Contas a pagar
   (com "Paguei") e Recorrentes. Reaproveita os cards que já existiam no Início e em Ajustes; não grava nada sozinha. */
"use strict";

class TelaPlanejar extends Tela {
  /** (v3.4.0) Divisão do orçamento (também usada em Ajustes › Regra) */
  get editor(){ return this._ed || (this._ed = new EditorDivisao(this.app)); }
  static ABAS = [["metas", "Metas"], ["contas", "Contas a pagar"], ["recorrentes", "Recorrentes"]];
  get aba(){ return this.S.planAba || "metas"; }

  html(p){
    if (!this.S.okLancamentos) return Tela.carregando();
    const {c, fin} = this;
    let h = Seg.html({acao: "planaba", opcoes: TelaPlanejar.ABAS, valor: this.aba, classe: "plan-seg"});
    if (this.aba === "contas"){
      const contas = new CardContas(c, fin, this.pode).html();
      h += contas || Card.html({titulo: "Contas a pagar", corpo: Vazio.html("Nenhuma conta a pagar nos próximos 10 dias.")});
      h += `<div class="hint" style="margin:0 4px">Conta a pagar não mexe no saldo até você tocar em <b>Paguei</b>. Para criar uma, lance a despesa e marque "É uma conta a pagar".</div>`;
      h += new CardDividas(c, fin, this.pode).html();
      return h;
    }
    if (this.aba === "recorrentes") return h + this.app.telas.ajustes.secRecorrentes(c);
    // Metas
    h += this.linhaMes(p);   // (v3.2.0) dia em que o mês começa, à vista
    h += this.cardReceitas(p);   // (v3.3.0) lançado × previsto
    // (v3.4.0) divisão do orçamento editável (modelo, potes, % e uso) no lugar do card fixo do antigo 50/30/20
    h += p.unit === "mes" ? this.editor.html(c, p) : (this.app.simples ? new CardRegra(c, fin, p).htmlSimples() : new CardRegra(c, fin, p).html());
    h += this.cardLimite(p);
    return h;
  }
  /** (v3.2.0) "O mês desta carteira começa no dia X" com o período e o atalho para mudar */
  linhaMes(p){
    const c = this.c, q = c.periodo(0, "mes"), rg = c.regraRenda, dia = rg ? U.pd(q.start).getDate() : c.diaInicio || 1;
    const titulo = rg ? `O mês começa no dia da renda de ${U.esc(c.membros().find(m => m.uid === c.d.monthStartRenda)?.name || "uma pessoa")}` : `O mês começa no dia ${dia}`;
    return `<div class="mes-inicio"><span class="ic" aria-hidden="true">${dia}</span><span class="grow"><b>${titulo}</b>
      <span class="sub">Mês atual: ${U.shortDate(q.start)} a ${U.shortDate(q.end)}${rg ? ` · ${U.esc(rg.renda.texto)}` : dia === 1 ? " · pode começar no dia da renda (ex.: 5º dia útil)" : ""}</span></span>
      ${this.pode ? `<button class="link-linha" data-act="irmes">Alterar ›</button>` : ""}</div>`;
  }
  /** (v3.3.0) Receitas do mês da carteira: o que já foi lançado e o que está previsto (renda com dia certo de quem tem login) */
  cardReceitas(p){
    if (p.unit !== "mes") return "";
    const c = this.c, lanc = c.renda(p), prev = [];
    for (const m of c.ativos()){ const pf = m.uid && Carteira.perfis.get(m.uid); if (!pf) continue;
      for (const x of RendaPrevista.de(pf, p.start, p.end, Carteira.entradas.get(m.uid) || [])) if (!x.recebida && x.valor) prev.push({...x, quem: m.name}); }
    if (!prev.length) return "";
    const falta = prev.reduce((t, x) => t + x.valor, 0), total = lanc + falta;
    return Card.html({titulo: "Receitas do mês", direita: Pill.html(U.esc(p.label), "muted"), corpo:
      Linha.html("Lançado", `<b>${U.money(lanc)}</b>`)
      + prev.map(x => Linha.html(`<span class="c-good">Previsto · ${U.esc(x.renda.nome)}${c.multi ? ` de ${U.esc(x.quem)}` : ""} (${U.shortDate(x.data)})</span>`, `<b class="c-good">${U.money(x.valor)}</b>`)).join("")
      + `<div class="barra-prevista"><i style="width:${total ? lanc / total * 100 : 0}%"></i></div>
      <div class="hint">As metas dos potes passam a contar a renda quando ela for lançada. Até lá, a previsão mostra quanto vai entrar: ${U.money(total)} no mês.</div>`});
  }
  /** Limite mensal total da carteira (Ajustes › Categorias) com a barra de quanto já foi */
  cardLimite(p){
    const meta = this.c.limiteTotal(p); if (!meta) return Card.html({titulo: "Orçamento total do mês", corpo: `<div class="sub">Sem limite definido. Defina em Contas e categorias › Categorias (limite mensal total ou metas por categoria).</div>`});
    const gasto = Financas.soma(Financas.efetivos(Financas.noPeriodo(p, this.fin.despesas()))), pct = gasto / meta * 100;
    return Card.html({titulo: "Orçamento total do mês", direita: Pill.html(U.esc(p.label), "muted"), corpo: `<div class="row" style="align-items:baseline;gap:8px"><span class="big num">${U.money(gasto)}</span><span class="sub">de ${U.money(meta)}</span></div>
      ${Barra.html(Math.min(100, pct), Financas.estadoMeta(gasto, meta))}<div class="sub">${gasto <= meta ? `Restam ${U.money(meta - gasto)}` : `Passou ${U.money(gasto - meta)} do limite`}</div>`});
  }
  acoes(){
    return {...this.editor.acoes(),   // (v3.4.0)
      planaba: el => { this.S.planAba = el.dataset.v; this.app.render(); },
      irmes: () => { this.S.ajusteAberto = "renda"; location.hash = "ajustes"; setTimeout(() => U.$("#s-start")?.scrollIntoView({block: "center"}), 120); }};
  }
}
