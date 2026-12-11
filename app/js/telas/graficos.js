/* Meio a Meio com Razão — js/telas/graficos.js
   TelaGraficos: divisão do orçamento na prática (plano × real e potes mês a mês), categorias, formas de pagamento, pessoas e tendência (Chart.js). */
"use strict";

class TelaGraficos extends Tela {
  constructor(app){ super(app); this.graficos = []; }
  static cor(n){ return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
  limpar(){ this.graficos.forEach(g => g.destroy()); this.graficos = []; }
  dados(p){
    const fin = this.fin;
    return {desp: Financas.efetivos(Financas.noPeriodo(p, fin.despesas())), ap: Financas.efetivos(Financas.noPeriodo(p, fin.aportes()))};
  }
  /** (v3.4.0) Plano × real: % planejado de cada pote (tracinho) e o que foi de fato (barra), com destaques */
  planoReal(p){
    if (p.unit !== "mes") return "";
    const c = this.c, fin = this.fin, {desp, ap} = this.dados(p), base = c.renda(p), val = fin.porPote(desp, ap), potes = c.potes();
    const tot = Object.values(val).reduce((a, b) => a + b, 0); if (!base && !tot) return "";
    const escala = Math.max(40, ...potes.map(x => x.pct), ...(base ? potes.map(x => (val[x.id] || 0) / base * 100) : [0])) * 1.1;
    const destaques = [];
    const linhas = potes.map(x => {
      const v = val[x.id] || 0, lim = base * x.pct / 100, real = base ? U.r2(v / base * 100) : 0, passou = !x.guardar && base && v > lim + .005;
      if (passou) destaques.push(["bad", `${x.name} passou`, `${U.money(v - lim)} acima do pote`]);
      else if (x.guardar && base && v < lim) destaques.push(["warn", `${x.name}: ${Math.round(lim ? v / lim * 100 : 0)}% do plano`, `faltam ${U.money(lim - v)} para guardar`]);
      const nota = !base ? `${U.money(v)} · sem receita no mês` : x.guardar ? (v >= lim ? `guardou ${U.money(v)}: meta do mês batida` : `guardou ${U.money(v)} de ${U.money(lim)}`) : passou ? `passou ${U.money(v - lim)} do pote (${U.money(lim)})` : `sobram ${U.money(lim - v)} no pote`;
      return `<div class="pr-linha"><div class="row" style="gap:8px">${Ponto.html(x.color)}<b class="grow">${U.esc(x.name)}</b><span class="sub num">${x.pct}% →</span> <b class="num ${passou ? "c-bad" : ""}">${base ? String(real).replace(".", ",") + "%" : "–"}</b></div>
        <div class="pr-trilho"><i style="width:${Math.min(100, real / escala * 100)}%;background:${passou ? "var(--bad)" : U.esc(x.color)}"></i><span class="pr-plano" style="left:${Math.min(100, x.pct / escala * 100)}%" aria-hidden="true"></span></div>
        <span class="sub">${nota}</span></div>`;
    }).join("");
    const ok = potes.filter(x => !x.guardar && base && (val[x.id] || 0) <= base * x.pct / 100).sort((a, b) => b.pct - a.pct)[0];
    if (ok && destaques.length < 3) destaques.push(["good", `${ok.name} ok`, `${Math.round((val[ok.id] || 0) / (base * ok.pct / 100) * 100)}% usado`]);
    const usado = base ? Math.round(tot / base * 100) : 0;
    return Card.html({titulo: "Plano × real", direita: Pill.html(`${U.esc(c.tituloDivisao())}${base ? ` · base ${U.money(base)}` : ""}`, "muted"), corpo:
      `${base ? `<div class="pr-topo"><div><span class="sub">Usado da renda</span><b class="big num">${usado}%</b></div><div class="pr-destaques">${destaques.slice(0, 3).map(([t, a, b]) => `<div class="pr-d ${t}"><b>${U.esc(a)}</b><span>${U.esc(b)}</span></div>`).join("")}</div></div>` : ""}
      <div class="pr-leg sub"><span><i class="pr-leg-plano"></i>plano</span><span><i class="pr-leg-real"></i>real</span></div>${linhas}
      <button class="link-linha" data-act="irdivisao" style="align-self:flex-start">Ajustar a divisão em Planejar ›</button>`});
  }
  acoes(){ return {irdivisao: () => { this.S.planAba = "metas"; location.hash = "planejar"; }}; }
  caixa(id, aria){ return `<div class="chart-box"><canvas id="${id}" aria-label="${aria}"></canvas></div>`; }

  html(p){
    if (!this.S.okLancamentos) return Tela.carregando();
    const {desp, ap} = this.dados(p), c = this.c, n = Config.TENDENCIA_N[p.unit];
    const nome = {dia: "dias", semana: "semanas", mes: "meses", ano: "anos"}[p.unit];
    if (this.app.simples)   // (v2.1.0) modo simples: só categorias e tendência (v3.4.0) e o plano × real dos potes
      return this.planoReal(p) + Card.html({titulo: "Por categoria", direita: `<span class="sub num">${U.money(Financas.soma(desp))}</span>`, corpo: desp.length ? this.caixa("chCat", "Gastos por categoria") : Vazio.html("Sem gastos neste período.")})
        + Card.html({titulo: `Últimos ${n} ${nome}`, corpo: this.caixa("chTrend", "Tendência")});
    return this.planoReal(p)
      + (p.unit === "mes" || p.unit === "ano" ? Card.html({titulo: "Potes mês a mês", direita: Pill.html("% da renda de cada mês", "muted"), corpo: this.caixa("chPotes", "Quanto da renda foi para cada pote, por mês")}) : "")
      + Card.html({titulo: "Por categoria", direita: `<span class="sub num">${U.money(Financas.soma(desp))}</span>`, corpo: desp.length ? this.caixa("chCat", "Gastos por categoria") : Vazio.html("Sem gastos neste período.")})
      + (desp.some(e => e.pay) ? Card.html({titulo: "Por forma de pagamento", corpo: this.caixa("chPay", "Gastos por forma de pagamento")}) : "")
      + (c.multi && desp.length ? Card.html({titulo: "Comparação entre pessoas", direita: Pill.html("pagou × parte", "muted"), corpo: this.caixa("chMem", "Comparação entre pessoas")}) : "")
      + Card.html({titulo: `Tendência (${n} ${nome})`, direita: Carteira.temMeta(p) ? Pill.html("tracejado = meta (renda real)", "muted") : "", corpo: this.caixa("chTrend", "Tendência")});
  }
  depois(p){
    this.limpar();
    if (!window.Chart || !this.S.okLancamentos) return;
    const c = this.c, fin = this.fin, {desp, ap} = this.dados(p), cor = TelaGraficos.cor;
    const ink = cor("--ink"), muted = cor("--muted"), line = cor("--line"), surface = cor("--surface");
    Chart.defaults.animation = false; Chart.defaults.font.family = getComputedStyle(document.body).fontFamily; Chart.defaults.color = muted;
    const tt = {backgroundColor: ink, titleColor: surface, bodyColor: surface, callbacks: {label: x => ` ${x.dataset.label ? x.dataset.label + ": " : (x.label ? x.label + ": " : "")}${U.money(x.parsed.y ?? x.parsed)}`}};
    const rosca = (id, linhas) => { const el = U.$("#" + id); if (!el || !linhas.length) return;
      this.graficos.push(new Chart(el, {type: "doughnut", data: {labels: linhas.map(x => x.name), datasets: [{data: linhas.map(x => U.r2(x.v)), backgroundColor: linhas.map(x => x.color), borderColor: surface, borderWidth: 2}]},
        options: {maintainAspectRatio: false, cutout: "62%", plugins: {legend: {position: "right", labels: {color: ink, boxWidth: 10, boxHeight: 10, usePointStyle: true}}, tooltip: {...tt, callbacks: {label: x => ` ${x.label}: ${U.money(x.parsed)}`}}}}})); };
    // (v3.4.0) potes mês a mês: % da renda de cada mês que foi para cada pote (empilhado); o que falta para 100% sobrou
    const cp = U.$("#chPotes");
    if (cp){
      const ps = []; for (let k = 5; k >= 0; k--) ps.push(this.S.periodo((p.unit === "mes" ? this.S.off : 0) - k, "mes"));
      const potes = c.potes(), dd = Financas.efetivos(fin.despesas()), aa = Financas.efetivos(fin.aportes());
      const porMes = ps.map(x => { const r = c.renda(x), v = fin.porPote(Financas.noPeriodo(x, dd), Financas.noPeriodo(x, aa)); return {r, v}; });
      this.graficos.push(new Chart(cp, {type: "bar", data: {labels: ps.map(x => x.short), datasets: potes.map(g => ({label: g.name, backgroundColor: g.color, borderRadius: 3, stack: "p",
        data: porMes.map(m => m.r ? U.r2((m.v[g.id] || 0) / m.r * 100) : 0)}))},
        options: {maintainAspectRatio: false, plugins: {legend: {labels: {color: ink, boxWidth: 10}}, tooltip: {...tt, callbacks: {label: x => ` ${x.dataset.label}: ${String(x.parsed.y).replace(".", ",")}% da renda`}}},
          scales: {x: {stacked: true, grid: {display: false}, ticks: {color: ink}}, y: {stacked: true, max: 100, grid: {color: line}, ticks: {color: muted, callback: v => v + "%"}}}}}));
    }
    rosca("chCat", c.raizes().map(r => ({name: r.name, color: r.color || "#5d6b7a", v: Financas.soma(fin.naCategoria(desp, r.id))})).filter(x => x.v > 0).sort((a, b) => b.v - a.v));
    rosca("chPay", [...Config.PAGAMENTOS, {id: undefined, name: "Não informado"}].map(pm => ({name: pm.name, color: Config.CORES_PAGAMENTO[pm.id] || line, v: Financas.soma(desp.filter(e => e.pay === pm.id))})).filter(x => x.v > 0).sort((a, b) => b.v - a.v));
    const grade = {color: line}, eixoY = {color: muted, callback: v => "R$ " + Number(v).toLocaleString("pt-BR")};
    const mem = U.$("#chMem");
    if (mem){
      const ms = c.ativos();
      this.graficos.push(new Chart(mem, {type: "bar", data: {labels: ms.map(m => m.name), datasets: [
        {label: "Pagou", data: ms.map(m => U.r2(Financas.soma(desp.filter(e => e.paidBy === m.id)))), backgroundColor: ms.map(m => m.color), borderRadius: 6},
        {label: "Parte", data: ms.map(m => U.r2(Financas.consumo(desp, m.id))), backgroundColor: ms.map(m => m.color + "55"), borderColor: ms.map(m => m.color), borderWidth: 1.5, borderRadius: 6}]},
        options: {maintainAspectRatio: false, plugins: {legend: {labels: {color: ink, boxWidth: 10}}, tooltip: tt}, scales: {x: {grid: {display: false}, ticks: {color: ink}}, y: {grid: grade, ticks: eixoY, beginAtZero: true}}}}));
    }
    const tr = U.$("#chTrend");
    if (tr){
      const ps = []; for (let k = Config.TENDENCIA_N[p.unit] - 1; k >= 0; k--) ps.push(this.S.periodo(this.S.off - k));
      const sp = Financas.efetivos(fin.despesas()), rc = Financas.efetivos(fin.receitas());
      const sets = c.multi ? c.ativos().map(m => ({label: m.name, data: ps.map(x => U.r2(Financas.consumo(Financas.noPeriodo(x, sp), m.id))), backgroundColor: m.color, borderRadius: 4, stack: "s"}))
        : [{label: "Gasto", data: ps.map(x => U.r2(Financas.soma(Financas.noPeriodo(x, sp)))), backgroundColor: cor("--accent"), borderRadius: 6, stack: "s"}];
      if (rc.length) sets.push({type: "line", label: "Receitas", data: ps.map(x => U.r2(Financas.soma(Financas.noPeriodo(x, rc)))), borderColor: cor("--good"), backgroundColor: cor("--good"), pointRadius: 3, borderWidth: 2, stack: "r"});
      // (v3.0.0) meta de cada período = % das receitas lançadas naquele período
      const metas = ps.map(x => U.r2(c.limiteTotal(x)));
      if (metas.some(v => v > 0)) sets.push({type: "line", label: "Meta de gastos", data: metas, borderColor: cor("--warn"), borderDash: [5, 4], pointRadius: 0, borderWidth: 2, stack: "b"});
      this.graficos.push(new Chart(tr, {type: "bar", data: {labels: ps.map(x => x.short), datasets: sets},
        options: {maintainAspectRatio: false, plugins: {legend: {display: sets.length > 1, labels: {color: ink, boxWidth: 10}}, tooltip: tt}, scales: {x: {stacked: true, grid: {display: false}, ticks: {color: ink}}, y: {stacked: true, grid: grade, ticks: eixoY, beginAtZero: true}}}}));
    }
  }
}
