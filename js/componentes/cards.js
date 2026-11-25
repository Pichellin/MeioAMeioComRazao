/* Meio a Meio com Razão — js/componentes/cards.js
   Cards de painel reutilizáveis. Cada um recebe a carteira (Carteira) e as finanças (Financas) e devolve HTML. */
"use strict";

/** Contas a pagar dos próximos 10 dias, com botão "Paguei" */
class CardContas {
  constructor(c, fin, podeGravar){ this.c = c; this.fin = fin; this.pode = podeGravar; }
  html(){
    const contas = this.fin.contasAVencer(); if (!contas.length) return "";
    const atrasadas = contas.filter(b => U.daysBetween(U.today(), b.due || b.date) < 0).length;
    const linhas = contas.map(b => {
      const st = Financas.statusConta(b), k = this.c.cat(b.cat);
      return `<div class="item" style="cursor:default">${Ponto.html(k.color, 12)}
        <span class="grow"><div class="item-title ellipsis">${U.esc(b.desc || k.name)}</div><div style="margin-top:3px">${Pill.html(st.txt, st.cls)}${this.c.multi ? ` <span class="sub">${U.esc(this.c.nomeDe(b.paidBy))}</span>` : ""}</div></span>
        <span class="item-amt num">${U.money(b.amount)}</span>
        ${this.pode ? Botao.html({texto: "Paguei", acao: "billpaid", tam: "sm", dados: {id: b.id, virtual: b.virtualBill ? 1 : ""}}) : ""}</div>`;
    }).join("");
    return Card.html({titulo: "Contas a pagar", direita: atrasadas ? Pill.html(`${atrasadas} atrasada${atrasadas > 1 ? "s" : ""}`, "bad") : Pill.html("próximos 10 dias", "muted"), corpo: `<div class="list">${linhas}</div>`});
  }
}

/** Quem deve a quem (saldo geral da carteira) */
class CardDividas {
  constructor(c, fin, podeGravar){ this.c = c; this.fin = fin; this.pode = podeGravar; }
  html(){
    if (!this.c.multi) return "";
    const dividas = Financas.simplificar(this.fin.saldos());
    const corpo = dividas.length ? dividas.map(d => `<div class="debt">${Avatar.html(this.c.membro(d.from))}
        <span class="grow"><b>${U.esc(this.c.nomeDe(d.from))}</b> deve <b class="num">${U.money(d.amount)}</b> a <b>${U.esc(this.c.nomeDe(d.to))}</b></span>
        ${this.pode ? Botao.html({texto: "Acertar", acao: "settle", tam: "sm", dados: {from: d.from, to: d.to, amount: d.amount}}) : ""}</div>`).join("")
      : `<div class="debt"><span class="grow">Tudo acertado. Ninguém deve nada a ninguém.</span></div>`;
    return Card.html({titulo: "Quem deve a quem", direita: Pill.html("saldo geral", "muted"), corpo});
  }
}

/** Regra 50/30/20: Necessidades e Desejos são limites; Reserva e investimento é alvo a atingir */
class CardRegra {
  constructor(c, fin, p){ this.c = c; this.fin = fin; this.p = p; }
  html(){
    const {c, fin, p} = this, f = Carteira.fatorMeta(p), renda = c.renda(), gp = c.percentuais();
    const desp = Financas.efetivos(Financas.noPeriodo(p, fin.despesas())), ap = Financas.efetivos(Financas.noPeriodo(p, fin.aportes()));
    const val = {nec: Financas.soma(fin.noGrupo(desp, "nec")), des: Financas.soma(fin.noGrupo(desp, "des")), inv: Financas.soma(ap)};
    const base = renda && f ? renda * f : 0, tot = val.nec + val.des + val.inv;
    const direita = base ? Pill.html(`base: renda ${U.money(base)}`, "muted") : Pill.html(renda ? "só no mês e no ano" : "sem renda: distribuição", "muted");
    const titulo = `Regra ${gp.nec}/${gp.des}/${gp.inv}`;
    if (!base && !tot) return Card.html({titulo, direita, corpo: Vazio.html("Nenhum gasto ou aporte neste período.")});
    const blocos = Config.GRUPOS.map(g => {
      const v = val[g.id], pct = +gp[g.id] || 0;
      let topo, barra, rodape;
      if (base){
        const lim = base * pct / 100;
        let tom, dir;
        if (g.id === "inv"){ tom = v >= lim && lim ? "good" : ""; dir = v >= lim ? Pill.html("meta atingida") : `<span class="sub num">faltam ${U.money(lim - v)}</span>`; }
        else { tom = Financas.estadoMeta(v, lim); dir = tom ? Pill.html(tom === "bad" ? "estourou" : "perto", tom) : `<span class="sub num">restam ${U.money(lim - v)}</span>`; }
        topo = `<div class="row">${Ponto.html(g.color)}<span class="grow"><b>${g.name}</b> <span class="sub">${pct}%</span></span><span class="num" style="font-weight:600">${U.money(v)}</span><span class="sub num">/ ${U.money(lim)}</span></div>`;
        barra = Barra.html(lim ? v / lim * 100 : 0, tom, g.color);
        rodape = `<div class="kv sub"><span>${Math.round(v / base * 100)}% da renda</span>${dir}</div>`;
      } else {
        const share = tot ? v / tot * 100 : 0;
        topo = `<div class="row">${Ponto.html(g.color)}<span class="grow"><b>${g.name}</b></span><span class="num" style="font-weight:600">${U.money(v)}</span></div>`;
        barra = Barra.html(share, "", g.color); rodape = Linha.html(`${Math.round(share)}% do total`, `ideal ${pct}%`, "sub");
      }
      const lista = g.id === "inv" ? ap : fin.noGrupo(desp, g.id);
      const raizes = c.raizes().filter(r => Carteira.grupoDaRaiz(r) === g.id)
        .map(r => ({r, v: Financas.soma(fin.naCategoria(lista, r.id)), lim: c.limiteCat(r.id) * f})).filter(x => x.v > 0 || x.lim > 0).sort((a, b) => b.v - a.v);
      const cats = raizes.length ? `<div class="grp-cats">${raizes.map(x => { const st = g.id === "inv" ? "" : Financas.estadoMeta(x.v, x.lim);
        return `<button class="kv grp-cat" data-act="catsheet" data-id="${U.esc(x.r.id)}"><span class="row">${Ponto.html(x.r.color || g.color)}${U.esc(x.r.name)}</span><span class="num">${U.money(x.v)}${x.lim ? ` <span class="sub">/ ${U.money(x.lim)}</span>` : ""}${st ? " " + Pill.html(st === "bad" ? "estourou" : "perto", st) : ""}</span></button>`; }).join("")}</div>` : "";
      return `<div class="grp">${topo}${barra}${rodape}${cats}</div>`;
    }).join("");
    return Card.html({titulo, direita, corpo: blocos + `<div class="hint">Toque numa categoria para ver as subcategorias.</div>`});
  }
}

/** Por pessoa: pagou, parte e recebeu no período */
class CardPessoas {
  constructor(c, fin, p, palavra){ this.c = c; this.fin = fin; this.p = p; this.palavra = palavra; }
  html(){
    const {c, fin, p} = this; if (!c.multi) return "";
    const desp = Financas.efetivos(Financas.noPeriodo(p, fin.despesas())), rec = Financas.efetivos(Financas.noPeriodo(p, fin.receitas())), rs = c.partesRazao();
    const corpo = c.ativos().map(m => {
      const pagou = Financas.soma(desp.filter(e => e.paidBy === m.id)), parte = Financas.consumo(desp, m.id), recebeu = Financas.soma(rec.filter(e => e.receivedBy === m.id));
      return `<div class="row">${Avatar.html(m)}<span class="grow"><div class="item-title">${U.esc(m.name)}${m.id === c.meuId() ? " " + Pill.html("você", "muted") : ""}</div>
        <div class="sub num">pagou ${U.money(pagou)} · parte ${U.money(parte)}${recebeu ? ` · recebeu ${U.money(recebeu)}` : ""}</div></span><span class="sub num">${Math.round(rs[m.id])}%</span></div>`;
    }).join("");
    return Card.html({titulo: `Por pessoa ${this.palavra}`, direita: Pill.html(`razão ${U.esc(c.rotuloRazao)}`, "muted"), corpo});
  }
}

/** Projetos ativos com total geral e do período */
class CardProjetos {
  constructor(c, fin, p, palavra){ this.c = c; this.fin = fin; this.p = p; this.palavra = palavra; }
  html(){
    const pjs = this.c.projetosAtivos(); if (!pjs.length) return "";
    const desp = Financas.efetivos(this.fin.despesas());
    const corpo = `<div class="list">${pjs.map(pr => { const l = desp.filter(e => e.project === pr.id), noP = Financas.noPeriodo(this.p, l);
      return `<button class="item" data-act="project" data-id="${U.esc(pr.id)}">${Ponto.html(pr.color, 12)}
        <span class="grow"><div class="item-title ellipsis">${U.esc(pr.name)}</div><div class="sub">${l.length} lançamento${l.length === 1 ? "" : "s"} · ${U.money(Financas.soma(noP))} ${this.palavra}</div></span>
        <span class="item-amt num">${U.money(Financas.soma(l))}</span></button>`; }).join("")}</div>`;
    return Card.html({titulo: "Projetos", direita: Pill.html("total geral", "muted"), corpo});
  }
}
