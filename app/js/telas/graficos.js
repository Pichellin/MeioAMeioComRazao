/* Meio a Meio com Razão — js/telas/graficos.js
   TelaGraficos: regra 50/30/20 na prática, categorias, formas de pagamento, pessoas e tendência (Chart.js). */
"use strict";

class TelaGraficos extends Tela {
  constructor(app){ super(app); this.graficos = []; }
  static cor(n){ return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
  limpar(){ this.graficos.forEach(g => g.destroy()); this.graficos = []; }
  dados(p){
    const fin = this.fin;
    return {desp: Financas.efetivos(Financas.noPeriodo(p, fin.despesas())), ap: Financas.efetivos(Financas.noPeriodo(p, fin.aportes()))};
  }
  caixa(id, aria){ return `<div class="chart-box"><canvas id="${id}" aria-label="${aria}"></canvas></div>`; }

  html(p){
    if (!this.S.okLancamentos) return Tela.carregando();
    const {desp, ap} = this.dados(p), c = this.c, n = Config.TENDENCIA_N[p.unit];
    const nome = {dia: "dias", semana: "semanas", mes: "meses", ano: "anos"}[p.unit];
    if (this.app.simples)   // (v2.1.0) modo simples: só categorias e tendência
      return Card.html({titulo: "Por categoria", direita: `<span class="sub num">${U.money(Financas.soma(desp))}</span>`, corpo: desp.length ? this.caixa("chCat", "Gastos por categoria") : Vazio.html("Sem gastos neste período.")})
        + Card.html({titulo: `Últimos ${n} ${nome}`, corpo: this.caixa("chTrend", "Tendência")});
    return (desp.length || ap.length ? Card.html({titulo: `Regra ${c.rotuloRegra()} na prática`, corpo: this.caixa("chGrp", "Distribuição por grupo")}) : "")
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
    rosca("chGrp", Config.GRUPOS.map(g => ({name: `${g.name} (ideal ${c.percentuais()[g.id]}%)`, color: g.color, v: g.id === "inv" ? Financas.soma(ap) : Financas.soma(fin.noGrupo(desp, g.id))})).filter(x => x.v > 0));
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
