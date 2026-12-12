/* Meio a Meio com Razão — js/componentes/item-lancamento.js
   ItemLancamento: uma linha de lançamento (despesa, receita, aporte, acerto ou saque) — usada em todas as listas. */
"use strict";

class ItemLancamento {
  /** @param {Carteira} c @param {object} e lançamento */
  constructor(c, e){ this.c = c; this.e = e; }

  /** clique: abre edição; previsto de recorrente só explica */
  atributos(){ const e = this.e; return e.virtual ? `data-act="editrec" data-id="${U.esc(e.recurringId)}"` : `data-act="edit" data-id="${U.esc(e.id)}"`; }
  nota(){ return this.e.note ? `<div class="sub ellipsis note">${U.esc(this.e.note)}</div>` : ""; }

  html(){
    const t = Financas.tipo(this.e);
    return t === "transfer" ? this.transferencia() : t === "settle" ? this.acerto() : t === "income" ? this.receita() : t === "aporte" ? this.aporte() : this.despesa();
  }
  /** (v2.2.0) Saque (banco → dinheiro em espécie) ou transferência entre contas: só muda onde o dinheiro está */
  transferencia(){
    const e = this.e, k = window.app?.consol, nome = id => (k && k.nomeConta(id)) || "conta";
    // (v3.5.1) o tipo vem do modo gravado (ou das contas, nas transferências antigas)
    const o = k?.conta(e.conta), d = k?.conta(e.contaDestino);
    const modo = e.modo || (!e.contaDestino && e.para ? "alguem" : d?.tipo === "cartao" ? "fatura" : Consolidado.ehDinheiro(d) ? "saque" : Consolidado.ehDinheiro(o) ? "deposito" : "entre");
    const rot = {entre: "Transferência", saque: "Saque", deposito: "Depósito", fatura: "Pagamento de fatura", alguem: "Transferência"}[modo] || "Transferência";
    const para = modo === "alguem" ? (window.app?.S.carteira?.nomeDe(e.para) || "outra pessoa") : nome(e.contaDestino);
    return this.linha({icone: `<span class="avatar" style="background:var(--muted)">⇆</span>`, titulo: U.esc(e.desc || rot),
      sub: `${rot} · ${U.esc(nome(e.conta))} → ${U.esc(para)}${this.previsto()}`, valor: `<span class="sub">${U.money(e.amount)}</span>`});
  }
  linha({icone, titulo, sub, extra = "", valor}){
    return `<button class="item${Financas.pendente(this.e) ? " pending" : ""}" ${this.atributos()}>${icone}
      <span class="grow"><div class="item-title ellipsis">${titulo}</div><div class="sub ellipsis">${sub}</div>${this.nota()}${extra}</span>
      <span class="item-amt num">${valor}</span></button>`;
  }
  previsto(){ return Financas.pendente(this.e) && !this.e.bill ? ` · <b>previsto ${U.shortDate(this.e.date)}</b>` : ""; }

  acerto(){
    const {c, e} = this;
    return this.linha({icone: `<span class="avatar" style="background:var(--muted)">⇄</span>`, titulo: `${U.esc(c.nomeDe(e.from))} pagou ${U.esc(c.nomeDe(e.to))}`,
      sub: `Acerto · ${U.shortDate(e.date)}${e.desc ? " · " + U.esc(e.desc) : ""}`, valor: U.money(e.amount)});
  }
  receita(){
    const {c, e} = this, k = Config.catReceita(e.cat);
    return this.linha({icone: Ponto.html(k.color, 12), titulo: U.esc(e.desc || k.name),
      sub: `${U.esc(k.name)}${c.multi ? ` · recebido por ${U.esc(c.nomeDe(e.receivedBy))}` : ""}${e.recurringId ? " · repete" : ""}${this.previsto()}`, valor: `<span class="pos">+ ${U.money(e.amount)}</span>`});
  }
  aporte(){
    const {c, e} = this, k = c.cat(e.cat);
    return this.linha({icone: `<span class="dot" style="background:var(--inv);width:12px;height:12px"></span>`, titulo: U.esc(e.desc || k.name),
      sub: `Aporte · ${U.esc(k.path)}${c.multi ? ` · por ${U.esc(c.nomeDe(e.paidBy))}` : ""}${e.recurringId ? " · repete" : ""}${this.previsto()}`, valor: `<span class="c-inv">${U.money(e.amount)}</span>`});
  }
  despesa(){
    const {c, e} = this, k = c.cat(e.cat), proj = e.project ? c.projeto(e.project) : null, me = c.meuId();
    const partes = [U.esc(k.path)];
    if (e.pay) partes.push(U.esc(Config.pagamento(e.pay)));
    if (c.multi) partes.push(`pago por ${U.esc(c.nomeDe(e.paidBy))}`);
    if (e.recurringId) partes.push("repete");
    if (proj) partes.push(`<span class="tag" style="--tag:${U.esc(proj.color)}">${U.esc(proj.name)}</span>`);
    let status = "";
    if (e.bill && !e.paid){ const st = Financas.statusConta(e); status = Pill.html(st.txt, st.cls); }
    else if (e.bill && e.paid) status = Pill.html("paga");
    else if (Financas.pendente(e)) status = Pill.html(`previsto ${U.shortDate(e.date)}`, "muted");
    const minha = c.multi && me ? (+e.amount || 0) * ((e.shares || {})[me] || 0) / 100 : null;
    return this.linha({icone: Ponto.html(k.color, 12), titulo: U.esc(e.desc || k.name), sub: partes.join(" · "),
      extra: status ? `<div style="margin-top:3px">${status}</div>` : "", valor: `${U.money(e.amount)}${minha != null ? `<div class="sub">sua parte ${U.money(minha)}</div>` : ""}`});
  }

  /** Lista de lançamentos agrupada por dia, com total do dia */
  static listaPorDia(c, lista){
    const ord = [...lista].sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));
    const grupos = {}; ord.forEach(e => (grupos[e.date] = grupos[e.date] || []).push(e));
    return Object.keys(grupos).map(d => {
      const g = grupos[d], s = Financas.soma(g.filter(e => Financas.tipo(e) === "expense")), r = Financas.soma(g.filter(e => Financas.tipo(e) === "income"));
      return `<div class="day-head"><span>${U.dayLabel(d)}</span><span class="num">${s ? U.money(s) : ""}${r ? ` <span class="pos">+${U.money(r)}</span>` : ""}</span></div>
        <div class="list">${g.map(e => new ItemLancamento(c, e).html()).join("")}</div>`;
    }).join("");
  }
  static lista(c, lista){ return `<div class="list">${lista.map(e => new ItemLancamento(c, e).html()).join("")}</div>`; }
}
