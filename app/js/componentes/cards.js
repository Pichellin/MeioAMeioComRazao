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

/** (v2.1.0) Regra 50/30/20 resumida: só as três barras */
CardRegra.prototype.htmlSimples = function(){
  const {c, fin, p} = this, f = Carteira.fatorMeta(p), renda = c.renda(), gp = c.percentuais(), base = renda && f ? renda * f : 0;
  const desp = Financas.efetivos(Financas.noPeriodo(p, fin.despesas())), ap = Financas.efetivos(Financas.noPeriodo(p, fin.aportes()));
  const val = {nec: Financas.soma(fin.noGrupo(desp, "nec")), des: Financas.soma(fin.noGrupo(desp, "des")), inv: Financas.soma(ap)}, tot = val.nec + val.des + val.inv;
  if (!base && !tot) return "";
  const linhas = Config.GRUPOS.map(g => {
    const v = val[g.id], lim = base * (+gp[g.id] || 0) / 100, pct = lim ? v / lim * 100 : (tot ? v / tot * 100 : 0);
    const tom = g.id === "inv" ? (lim && v >= lim ? "good" : "") : Financas.estadoMeta(v, lim);
    return `<div class="meta-l"><span>${Ponto.html(g.color)} ${g.short || g.name}</span><span class="num">${U.money(v)}${lim ? ` <span class="sub">/ ${U.money(lim)}</span>` : ""}</span></div>${Barra.html(pct, tom, g.color)}`;
  }).join("");
  return Card.html({titulo: `Metas ${gp.nec}/${gp.des}/${gp.inv}`, corpo: linhas});
};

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

/** (V15) Meu saldo geral: renda do perfil e o que cada carteira consumiu dela no mês pessoal */
class CardSaldoGeral {
  /** @param {App} app */
  constructor(app){ this.app = app; this.k = app.consol; }
  /** Botões "Sou eu" para ligar uma pessoa da carteira atual ao meu login */
  static ligar(c){
    const livres = c.ativos().filter(m => !m.uid); if (!livres.length) return "";
    return `<div class="row" style="flex-wrap:wrap;gap:6px">${livres.map(m => Botao.html({texto: `Sou ${m.name}`, acao: "ligarme", tam: "sm", dados: {id: m.id}})).join("")}</div>`;
  }
  html(p){
    const app = this.app, r = app.repo, c = app.S.carteira; if (!r.uid || !c) return "";
    const minhas = this.k.minhas(), aqui = c.meuLigado();
    if (!minhas.length) return r.podeGravar ? Card.html({titulo: "Meu saldo geral", classe: "saldo-geral", corpo:
      `<div class="sub">Para juntar o seu salário com o que você gasta em cada carteira (individual, casal, grupo), diga quem é você nesta carteira:</div>${CardSaldoGeral.ligar(c)}`}) : "";
    const s = this.k.resumo(p), tom = s.alerta, pctTxt = s.entradas ? `${Math.round(s.pct)}% da renda usada` : "";
    const linhas = s.linhas.map(l => {
      const v = l.despesas + l.aportes, nome = U.esc(l.w.nome), quem = l.w.multi ? " (sua parte)" : "";
      return `<div class="kv"><span>${l.w.id === c.id ? "<b>" + nome + "</b>" : nome}${quem}${!l.ok ? ` <span class="sub">carregando…</span>` : ""}${l.aportes ? ` <span class="sub">· aportes ${U.money(l.aportes)}</span>` : ""}</span><span class="num c-bad">− ${U.money(v)}</span></div>`;
    }).join("");
    const entrada = s.renda > 0
      ? `<div class="kv"><span>Renda do perfil${s.salarioLancado ? ` <span class="sub">(salário lançado ${U.money(s.salarioLancado)} já está aqui)</span>` : ""}</span><span class="num c-good">${U.money(s.renda)}</span></div>`
      : `<div class="kv"><span>Renda <span class="sub">${s.salarioLancado ? "salário lançado nas carteiras" : "não informada"}</span></span><span class="num c-good">${U.money(s.salarioLancado)}</span></div>`;
    const extras = s.extras ? `<div class="kv"><span>Outras receitas suas</span><span class="num c-good">+ ${U.money(s.extras)}</span></div>` : "";
    const acerto = Math.abs(s.aReceber) >= .01 ? `<div class="kv sub"><span>${s.aReceber > 0 ? "A receber nos acertos" : "A pagar nos acertos"} <span class="sub">(pagou a mais / a menos que a sua parte)</span></span><span class="num">${U.money(Math.abs(s.aReceber))}</span></div>` : "";
    const aviso = tom === "bad" ? `<div class="err">Seu saldo pessoal está negativo: as carteiras juntas gastaram mais do que a sua renda neste mês.</div>`
      : tom === "warn" ? `<div class="warn-box">Atenção: você já usou ${Math.round(s.pct)}% da sua renda (alerta em ${s.pf.alertaPct}%).</div>` : "";
    const semRenda = !s.renda && r.podeGravar ? `<div class="row">${Botao.html({texto: "Informar minha renda no perfil", acao: "meuperfil", tom: "primary", tam: "sm"})}</div>` : "";
    const naoLigado = !aqui && r.podeGravar ? `<div class="hint">Você ainda não está ligado(a) a nenhuma pessoa desta carteira, então ela não entra no seu saldo.</div>${CardSaldoGeral.ligar(c)}` : "";
    return Card.html({titulo: "Meu saldo geral", classe: "saldo-geral" + (tom ? " " + tom : ""), direita: Pill.html(`pessoal · ${U.esc(s.p.label)}`, "muted"), corpo:
      `<div class="row" style="align-items:baseline;justify-content:space-between"><span class="sub">${!s.entradas ? "Seus gastos no mês (sem renda informada)" : s.sobra >= 0 ? "Sobra no mês" : "Falta no mês"}</span><span class="big num ${s.sobra < 0 && s.entradas ? "c-bad" : ""}">${U.money(s.entradas ? s.sobra : s.saidas)}</span></div>
       ${s.entradas ? Barra.html(Math.min(100, s.pct), tom) : ""}${pctTxt ? `<div class="sub" style="text-align:right">${pctTxt}</div>` : ""}
       ${entrada}${extras}${linhas}${acerto}${aviso}${semRenda}${naoLigado}
       <div class="hint">Junta todas as suas carteiras: um gasto no casal também diminui o que sobra para você.</div>
       <div class="row">${Botao.html({texto: "Ver minhas finanças", acao: "minhas", tam: "sm"})}</div>`});
  }
}
