/* Meio a Meio com Razão — js/telas/planejar.js  (v3.1.0)
   TelaPlanejar: o que vem pela frente, numa página só — Metas (regra 50/30/20 com a renda real), Contas a pagar
   (com "Paguei") e Recorrentes. Reaproveita os cards que já existiam no Início e em Ajustes; não grava nada sozinha. */
"use strict";

class TelaPlanejar extends Tela {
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
    h += this.app.simples ? new CardRegra(c, fin, p).htmlSimples() : new CardRegra(c, fin, p).html();
    h += this.cardLimite(p);
    return h;
  }
  /** (v3.2.0) "O mês desta carteira começa no dia X" com o período e o atalho para mudar */
  linhaMes(p){
    const dia = this.c.diaInicio || 1, q = this.c.periodo(0, "mes");
    return `<div class="mes-inicio"><span class="ic" aria-hidden="true">${dia}</span><span class="grow"><b>O mês começa no dia ${dia}</b>
      <span class="sub">Mês atual: ${U.shortDate(q.start)} a ${U.shortDate(q.end)}${dia === 1 ? " · use o dia do salário se preferir" : ""}</span></span>
      ${this.pode ? `<button class="link-linha" data-act="irmes">Alterar ›</button>` : ""}</div>`;
  }
  /** Limite mensal total da carteira (Ajustes › Categorias) com a barra de quanto já foi */
  cardLimite(p){
    const meta = this.c.limiteTotal(p); if (!meta) return Card.html({titulo: "Orçamento total do mês", corpo: `<div class="sub">Sem limite definido. Defina em Contas e categorias › Categorias (limite mensal total ou metas por categoria).</div>`});
    const gasto = Financas.soma(Financas.efetivos(Financas.noPeriodo(p, this.fin.despesas()))), pct = gasto / meta * 100;
    return Card.html({titulo: "Orçamento total do mês", direita: Pill.html(U.esc(p.label), "muted"), corpo: `<div class="row" style="align-items:baseline;gap:8px"><span class="big num">${U.money(gasto)}</span><span class="sub">de ${U.money(meta)}</span></div>
      ${Barra.html(Math.min(100, pct), Financas.estadoMeta(gasto, meta))}<div class="sub">${gasto <= meta ? `Restam ${U.money(meta - gasto)}` : `Passou ${U.money(gasto - meta)} do limite`}</div>`});
  }
  acoes(){
    return {planaba: el => { this.S.planAba = el.dataset.v; this.app.render(); },
      irmes: () => { this.S.ajusteAberto = "renda"; location.hash = "ajustes"; setTimeout(() => U.$("#s-start")?.scrollIntoView({block: "center"}), 120); }};
  }
}
