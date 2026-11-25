/* Meio a Meio com Razão — js/interface.js
   Renderização: render() geral, telas Início, Lançamentos, Gráficos e Ajustes. */
"use strict";

/* ================= UI geral ================= */
let toastTimer;
function toast(msg, kind){ const t = $("#toast"); t.textContent = msg; t.className = kind || ""; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.textContent = ""; }, 3600); }
function setBanner(msg){ $("#banner").textContent = msg || ""; }
function applyTheme(){ const t = lsGet("mam-theme") || "auto"; document.documentElement.classList.toggle("force-light", t === "light"); document.documentElement.classList.toggle("force-dark", t === "dark"); }
function cssVar(n){ return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }

function render(){
  const v = $("#view");
  if (S.tab === "ajustes" && v.contains(document.activeElement) && document.activeElement.matches("input,select")){ S.pendingRender = true; return; }
  S.pendingRender = false;
  S.charts.forEach(c => c.destroy()); S.charts = [];
  document.querySelectorAll(".tabs a").forEach(a => a.classList.toggle("on", a.dataset.tab === S.tab));
  document.querySelectorAll("#unitSeg button").forEach(b => b.classList.toggle("on", b.dataset.v === S.unit));
  $("#unitSeg").hidden = S.tab === "ajustes";
  const sync = $("#syncState");
  sync.textContent = Store.mode === "cloud" ? (Store.canWrite ? "sincronizado" : "somente leitura") : Store.mode === "local" ? "modo local" : "carregando…";
  sync.className = "pill " + (Store.mode === "cloud" && Store.canWrite ? "" : "muted");
  const w = W();
  $("#fab").hidden = !w || !Store.canWrite;
  if (!S.loadedShared || !S.loadedPriv){ return; }
  if (!w){
    $("#walletName").textContent = "Meio a Meio"; $("#walletType").textContent = ""; $("#monthLabel").textContent = "";
    v.innerHTML = welcomeHTML(); return;
  }
  $("#walletName").textContent = w.name || "Carteira";
  $("#walletType").textContent = (TYPE_LABEL[w.type] || "Carteira") + (w.private ? " · privada" : "");
  const p = period(w, S.off);
  $("#monthLabel").textContent = p.label;
  if (S.tab === "inicio") v.innerHTML = homeHTML(w, p);
  else if (S.tab === "lancamentos") v.innerHTML = listHTML(w, p);
  else if (S.tab === "graficos"){ v.innerHTML = chartsHTML(w, p); drawCharts(w, p); }
  else v.innerHTML = settingsHTML(w);
}

/* ================= telas ================= */
function welcomeHTML(){
  return `<div class="card welcome">
    <span class="pill">Bem-vindo</span>
    <h2 class="big">Organize as contas sozinho, a dois ou com a república.</h2>
    <p class="sub">Crie uma carteira, convide quem divide as despesas com você e registre cada gasto em segundos. A divisão pode ser meio a meio ou na razão que vocês combinarem, como 60:40.</p>
    ${Store.canWrite ? `<button class="btn primary" data-act="newwallet">Criar minha primeira carteira</button>` : `<p class="sub">Você está só visualizando esta página. Peça ao dono para te dar acesso de Colaborador.</p>`}
  </div>`;
}
const avatar = m => `<span class="avatar" style="background:${esc(m?.color || "#5d6b7a")}">${esc((m?.name || "?").slice(0, 1).toUpperCase())}</span>`;

function itemHTML(w, e){
  const pend = isPendingItem(e);
  const k = kindOf(e);
  if (k === "settle"){
    return `<button class="item${pend ? " pending" : ""}" data-act="edit" data-id="${esc(e.id)}">
      <span class="avatar" style="background:var(--muted)">⇄</span>
      <span class="grow"><div class="item-title ellipsis">${esc(mName(w, e.from))} pagou ${esc(mName(w, e.to))}</div><div class="sub ellipsis">Acerto · ${shortDate(e.date)}${e.desc ? " · " + esc(e.desc) : ""}</div></span>
      <span class="item-amt num">${money(e.amount)}</span></button>`;
  }
  if (k === "income"){
    const c = incCatById(e.cat);
    return `<button class="item${pend ? " pending" : ""}" data-act="${e.virtual ? "editrec" : "edit"}" data-id="${esc(e.virtual ? e.recurringId : e.id)}">
      <span class="dot" style="background:${esc(c.color)};width:12px;height:12px"></span>
      <span class="grow"><div class="item-title ellipsis">${esc(e.desc || c.name)}</div>
        <div class="sub ellipsis">${esc(c.name)}${isMulti(w) ? ` · recebido por ${esc(mName(w, e.receivedBy))}` : ""}${e.recurringId ? " · repete" : ""}${pend ? ` · <b>previsto ${shortDate(e.date)}</b>` : ""}</div></span>
      <span class="item-amt num pos">+ ${money(e.amount)}</span></button>`;
  }
  const c = catById(w, e.cat), multi = isMulti(w), proj = e.project ? projById(w, e.project) : null;
  const me = meId(w), myPart = multi && me ? (+e.amount || 0) * ((e.shares || {})[me] || 0) / 100 : null;
  const bits = [esc(c.name)];
  if (e.pay) bits.push(esc(payName(e.pay)));
  if (multi) bits.push(`pago por ${esc(mName(w, e.paidBy))}`);
  if (e.recurringId) bits.push("repete");
  if (proj) bits.push(`<span class="tag" style="--tag:${esc(proj.color)}">${esc(proj.name)}</span>`);
  let status = "";
  if (e.bill && !e.paid){ const st = billStatus(e); status = `<span class="pill ${st.cls}">${st.txt}</span>`; }
  else if (e.bill && e.paid) status = `<span class="pill">paga</span>`;
  else if (pend) status = `<span class="pill muted">previsto ${shortDate(e.date)}</span>`;
  return `<button class="item${pend ? " pending" : ""}" data-act="${e.virtual ? "editrec" : "edit"}" data-id="${esc(e.virtual ? e.recurringId : e.id)}">
    <span class="dot" style="background:${esc(c.color)};width:12px;height:12px"></span>
    <span class="grow"><div class="item-title ellipsis">${esc(e.desc || c.name)}</div>
      <div class="sub ellipsis">${bits.join(" · ")}</div>${status ? `<div style="margin-top:3px">${status}</div>` : ""}</span>
    <span class="item-amt num">${money(e.amount)}${myPart != null ? `<div class="sub">sua parte ${money(myPart)}</div>` : ""}</span></button>`;
}

function billsCardHTML(w){
  const bills = billsDue(); if (!bills.length) return "";
  const late = bills.filter(b => daysBetween(today(), b.due || b.date) < 0).length;
  return `<section class="card"><div class="card-head"><h2>Contas a pagar</h2>${late ? `<span class="pill bad">${late} atrasada${late > 1 ? "s" : ""}</span>` : `<span class="pill muted">próximos 10 dias</span>`}</div>
    <div class="list">${bills.map(b => { const st = billStatus(b), c = catById(w, b.cat);
      return `<div class="item" style="cursor:default"><span class="dot" style="background:${esc(c.color)};width:12px;height:12px"></span>
        <span class="grow"><div class="item-title ellipsis">${esc(b.desc || c.name)}</div><div style="margin-top:3px"><span class="pill ${st.cls}">${st.txt}</span>${isMulti(w) ? ` <span class="sub">${esc(mName(w, b.paidBy))}</span>` : ""}</div></span>
        <span class="item-amt num">${money(b.amount)}</span>
        ${Store.canWrite ? `<button class="btn sm" data-act="billpaid" data-id="${esc(b.id)}" data-virtual="${b.virtualBill ? 1 : ""}">Paguei</button>` : ""}</div>`; }).join("")}</div></section>`;
}

function homeHTML(w, p){
  if (!S.loadedExp) return `<div class="card"><div class="empty">Carregando lançamentos…</div></div>`;
  const all = inPeriod(p, spends());
  const done = counted(all), sched = [...all.filter(isPendingItem), ...pendingVirtual(w, p).filter(e => kindOf(e) === "expense")];
  const total = sumConsumption(done), prev = sumConsumption(sched);
  const f = budgetFactor(p), lim = (+w.budgetTotal || 0) * f, st = budgetState(total, lim);
  const multi = isMulti(w), word = {dia: "no dia", semana: "na semana", mes: "no mês", ano: "no ano"}[p.unit];
  let h = billsCardHTML(w);
  h += `<section class="card">
    <div class="card-head"><h2>Gasto ${word}</h2>${lim ? `<span class="pill ${st}">${Math.round(total / lim * 100)}% do orçamento</span>` : ""}</div>
    <div class="big num">${money(total)}</div>
    ${lim ? `<div class="bar ${st}"><i style="width:${Math.min(100, total / lim * 100)}%"></i></div>
      <div class="kv sub"><span>Orçamento ${p.unit === "ano" ? "anual (12×)" : ""} ${money(lim)}</span><span class="num">${total <= lim ? `Restam ${money(lim - total)}` : `Passou ${money(total - lim)}`}</span></div>`
      : (f ? `<div class="sub">Defina um orçamento mensal em Ajustes para acompanhar o limite.</div>` : "")}
    ${prev > 0 ? `<div class="kv sub"><span>Previsto / a pagar até o fim do período</span><span class="num">${money(prev)}</span></div>` : ""}
  </section>`;
  // Receitas e sobra
  const inc = counted(inPeriod(p, incomes())), incTot = sumAmount(inc), anyIncome = incomes().length || S.recurring.some(r => r.kind === "income");
  if (anyIncome){
    const sobra = incTot - total;
    h += `<section class="card"><div class="card-head"><h2>Receitas e sobra</h2><span class="pill ${sobra < 0 ? "bad" : ""}">${sobra < 0 ? "no vermelho" : "no azul"}</span></div>
      <div class="kv"><span>Receitas</span><b class="num pos">+ ${money(incTot)}</b></div>
      <div class="kv"><span>Gastos</span><b class="num">− ${money(total)}</b></div>
      <div class="kv" style="border-top:1px solid var(--line);padding-top:8px"><span>Sobrou</span><b class="num ${sobra < 0 ? "neg" : "pos"}">${money(sobra)}</b></div>
      ${multi ? activeMembers(w).map(m => { const ri = sumAmount(inc.filter(e => e.receivedBy === m.id)), pt = sumConsumption(done, m.id);
        return `<div class="kv sub"><span>${esc(m.name)}</span><span class="num">${money(ri)} − ${money(pt)} = <b class="${ri - pt < 0 ? "neg" : "pos"}">${money(ri - pt)}</b></span></div>`; }).join("") : ""}
      ${multi ? `<div class="hint">Por pessoa: receita − sua parte nos gastos.</div>` : ""}
    </section>`;
  } else if (Store.canWrite){
    h += `<section class="card"><div class="card-head"><h2>Receitas e sobra</h2></div><div class="sub">Lance o salário e outras entradas como <b>Receita</b> (botão +) para ver quanto sobra no fim do mês.</div></section>`;
  }
  if (multi){
    const debts = simplify(balances(w));
    h += `<section class="card"><div class="card-head"><h2>Quem deve a quem</h2><span class="pill muted">saldo geral</span></div>
      ${debts.length ? debts.map(d => `<div class="debt">${avatar(memberById(w, d.from))}
        <span class="grow"><b>${esc(mName(w, d.from))}</b> deve <b class="num">${money(d.amount)}</b> a <b>${esc(mName(w, d.to))}</b></span>
        ${Store.canWrite ? `<button class="btn sm" data-act="settle" data-from="${esc(d.from)}" data-to="${esc(d.to)}" data-amount="${d.amount}">Acertar</button>` : ""}
      </div>`).join("") : `<div class="debt"><span class="grow">Tudo acertado. Ninguém deve nada a ninguém.</span></div>`}
    </section>`;
    const rs = ratioShares(w);
    h += `<section class="card"><div class="card-head"><h2>Por pessoa ${word}</h2><span class="pill muted">razão ${esc(ratioLabel(w))}</span></div>
      ${activeMembers(w).map(m => { const paid = sumAmount(done.filter(e => e.paidBy === m.id)); const part = sumConsumption(done, m.id);
        return `<div class="row">${avatar(m)}
          <span class="grow"><div class="item-title">${esc(m.name)}${m.id === meId(w) ? ` <span class="pill muted">você</span>` : ""}</div><div class="sub num">pagou ${money(paid)} · parte ${money(part)}</div></span>
          <span class="sub num">${Math.round(rs[m.id])}%</span></div>`; }).join("")}
    </section>`;
  }
  const projs = activeProjects(w);
  if (projs.length){
    const sp = counted(spends());
    h += `<section class="card"><div class="card-head"><h2>Projetos</h2><span class="pill muted">total geral</span></div>
      <div class="list">${projs.map(pr => { const l = sp.filter(e => e.project === pr.id), inP = inPeriod(p, l);
        return `<button class="item" data-act="project" data-id="${esc(pr.id)}"><span class="dot" style="background:${esc(pr.color)};width:12px;height:12px"></span>
          <span class="grow"><div class="item-title ellipsis">${esc(pr.name)}</div><div class="sub">${l.length} lançamento${l.length === 1 ? "" : "s"} · ${money(sumAmount(inP))} ${word}</div></span>
          <span class="item-amt num">${money(sumAmount(l))}</span></button>`; }).join("")}</div></section>`;
  }
  const bud = w.budgets || {}, catRows = cats(w).map(c => ({c, spent: sumConsumption(done.filter(e => e.cat === c.id)), lim: (+bud[c.id] || 0) * f}))
    .filter(x => x.spent > 0 || x.lim > 0).sort((a, b) => (b.lim ? b.spent / b.lim : 0) - (a.lim ? a.spent / a.lim : 0) || b.spent - a.spent);
  const alerts = catRows.filter(x => budgetState(x.spent, x.lim)).length;
  h += `<section class="card"><div class="card-head"><h2>Categorias</h2>${alerts ? `<span class="pill warn">${alerts} em alerta</span>` : ""}</div>
    ${catRows.length ? catRows.map(x => { const s = budgetState(x.spent, x.lim); return `<div style="display:flex;flex-direction:column;gap:5px">
      <div class="row"><span class="dot" style="background:${esc(x.c.color)}"></span><span class="grow ellipsis">${esc(x.c.name)}</span>
      <span class="num" style="font-weight:600">${money(x.spent)}</span>${x.lim ? `<span class="sub num">/ ${money(x.lim)}</span>` : ""}${s ? `<span class="pill ${s}">${s === "bad" ? "estourou" : "perto"}</span>` : ""}</div>
      ${x.lim ? `<div class="bar ${s}"><i style="width:${Math.min(100, x.spent / x.lim * 100)}%"></i></div>` : ""}</div>`; }).join("") : `<div class="empty">Nenhum gasto neste período ainda.</div>`}
  </section>`;
  const recent = [...counted(inPeriod(p, S.expenses))].sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 5);
  h += `<section class="card"><div class="card-head"><h2>Últimos lançamentos</h2><a href="#lancamentos" class="sub">ver todos</a></div>
    <div class="list">${recent.length ? recent.map(e => itemHTML(w, e)).join("") : `<div class="empty">Toque em + para registrar o primeiro gasto.</div>`}</div></section>`;
  return h;
}

function filterOptions(w){
  const o = [["", "Todos os lançamentos"], ["k:expense", "Só despesas"], ["k:income", "Só receitas"], ["bill", "Contas a pagar (não pagas)"]];
  if (isMulti(w)) o.push(["k:settle", "Só acertos"]);
  PAY.forEach(p => o.push([`pay:${p.id}`, `Pagamento: ${p.name}`]));
  projects(w).forEach(p => o.push([`p:${p.id}`, `Projeto: ${p.name}`]));
  return o;
}
function applyFilter(w, list){
  const f = S.filter;
  if (f.startsWith("k:")) list = list.filter(e => kindOf(e) === f.slice(2));
  else if (f === "bill") list = list.filter(e => e.bill && !e.paid);
  else if (f.startsWith("pay:")) list = list.filter(e => e.pay === f.slice(4));
  else if (f.startsWith("p:")) list = list.filter(e => e.project === f.slice(2));
  const q = norm(S.search.trim());
  if (q) list = list.filter(e => norm(`${e.desc} ${kindOf(e) === "income" ? incCatById(e.cat).name : catById(w, e.cat).name} ${mName(w, e.paidBy || e.receivedBy || e.from)} ${payName(e.pay)} ${projById(w, e.project)?.name || ""}`).includes(q));
  return list;
}
function listHTML(w, p){
  if (!S.loadedExp) return `<div class="card"><div class="empty">Carregando lançamentos…</div></div>`;
  let list = applyFilter(w, [...inPeriod(p, S.expenses), ...pendingVirtual(w, p)]);
  const calOk = p.unit === "mes" || p.unit === "ano";
  const mode = calOk ? S.listMode : "lista";
  let h = calOk ? `<div class="seg" role="tablist"><button class="${mode === "lista" ? "on" : ""}" data-act="mode" data-mode="lista">Lista</button><button class="${mode === "calendario" ? "on" : ""}" data-act="mode" data-mode="calendario">Calendário</button></div>` : "";
  h += `<div class="grid2"><input class="inp" id="search" type="search" placeholder="Buscar" value="${esc(S.search)}" aria-label="Buscar">
    <select class="inp" id="filter" aria-label="Filtrar">${filterOptions(w).map(([k, v]) => `<option value="${esc(k)}" ${S.filter === k ? "selected" : ""}>${esc(v)}</option>`).join("")}</select></div>`;
  const exp = list.filter(e => kindOf(e) === "expense");
  if (mode === "calendario" && p.unit === "mes"){
    const byDay = {}; exp.forEach(e => byDay[e.date] = (byDay[e.date] || 0) + (+e.amount || 0));
    const max = Math.max(1, ...Object.values(byDay));
    const lead = (pd(p.start).getDay() + 6) % 7; const t = today();
    let cells = ["Seg","Ter","Qua","Qui","Sex","Sáb","Dom"].map(d => `<div class="wd">${d}</div>`).join("") + "<div></div>".repeat(lead);
    for (let d = p.start; d <= p.end; d = addDays(d, 1)){
      const v = byDay[d] || 0, heat = v ? (v / max > .66 ? 3 : v / max > .33 ? 2 : 1) : 0;
      cells += `<button class="${d === t ? "today " : ""}${d === S.selDay ? "sel " : ""}${heat ? "heat" + heat : ""}" data-act="day" data-day="${d}" aria-label="${dayLabel(d)}${v ? ", " + money(v) : ""}"><span>${pd(d).getDate()}</span>${v ? `<span class="v num">${v >= 1000 ? (v / 1000).toFixed(1).replace(".", ",") + "k" : Math.round(v)}</span>` : ""}</button>`;
    }
    h += `<section class="card"><div class="cal">${cells}</div></section>`;
    if (S.selDay) list = list.filter(e => e.date === S.selDay);
  } else if (mode === "calendario" && p.unit === "ano"){
    const y = p.start.slice(0, 4), byM = {};
    exp.forEach(e => { const m = e.date.slice(0, 7); byM[m] = (byM[m] || 0) + (+e.amount || 0); });
    const max = Math.max(1, ...Object.values(byM));
    h += `<section class="card"><div class="cal-year">${Array.from({length: 12}, (_, i) => { const k = `${y}-${pad(i + 1)}`, v = byM[k] || 0, heat = v ? (v / max > .66 ? 3 : v / max > .33 ? 2 : 1) : 0;
      return `<button class="${heat ? "heat" + heat : ""}" data-act="gomonth" data-m="${k}"><span>${cap(new Date(+y, i, 1).toLocaleDateString("pt-BR", {month: "short"}).replace(".", ""))}</span><span class="v num">${v ? money(v) : "–"}</span></button>`; }).join("")}</div>
      <div class="hint">Toque num mês para abrir a visão mensal.</div></section>`;
    return h;
  }
  list.sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));
  const groups = {}; list.forEach(e => (groups[e.date] = groups[e.date] || []).push(e));
  const days = Object.keys(groups);
  const dayTotal = arr => { const out = sumAmount(arr.filter(e => kindOf(e) === "expense")), inn = sumAmount(arr.filter(e => kindOf(e) === "income")); return `${out ? money(out) : ""}${inn ? ` <span class="pos">+${money(inn)}</span>` : ""}`; };
  h += `<section class="card" style="padding-top:4px">${mode === "calendario" && S.selDay ? `<div class="card-head" style="padding-top:8px"><h2>${dayLabel(S.selDay)}</h2><button class="btn sm" data-act="day" data-day="">Ver período todo</button></div>` : ""}
    ${days.length ? days.map(d => `<div class="day-head"><span>${dayLabel(d)}</span><span class="num">${dayTotal(groups[d])}</span></div>
      <div class="list">${groups[d].map(e => itemHTML(w, e)).join("")}</div>`).join("") : `<div class="empty">${S.search || S.filter ? "Nada encontrado com essa busca ou filtro." : "Nenhum lançamento neste período."}</div>`}</section>`;
  return h;
}

function chartsHTML(w, p){
  if (!S.loadedExp) return `<div class="card"><div class="empty">Carregando…</div></div>`;
  const done = counted(inPeriod(p, spends()));
  const hasPay = done.some(e => e.pay);
  return `<section class="card"><div class="card-head"><h2>Por categoria</h2><span class="sub num">${money(sumConsumption(done))}</span></div>
      ${done.length ? `<div class="chart-box"><canvas id="chCat" aria-label="Gastos por categoria"></canvas></div>` : `<div class="empty">Sem gastos neste período.</div>`}</section>
    ${hasPay ? `<section class="card"><div class="card-head"><h2>Por forma de pagamento</h2></div><div class="chart-box"><canvas id="chPay" aria-label="Gastos por forma de pagamento"></canvas></div></section>` : ""}
    ${isMulti(w) && done.length ? `<section class="card"><div class="card-head"><h2>Comparação entre pessoas</h2><span class="pill muted">pagou × parte</span></div><div class="chart-box"><canvas id="chMem" aria-label="Comparação entre pessoas"></canvas></div></section>` : ""}
    <section class="card"><div class="card-head"><h2>Tendência (${TREND_N[p.unit]} ${{dia: "dias", semana: "semanas", mes: "meses", ano: "anos"}[p.unit]})</h2>${w.budgetTotal && budgetFactor(p) ? `<span class="pill muted">tracejado = orçamento</span>` : ""}</div><div class="chart-box"><canvas id="chTrend" aria-label="Tendência"></canvas></div></section>`;
}
function drawCharts(w, p){
  if (!window.Chart || !S.loadedExp) return;
  const ink = cssVar("--ink"), muted = cssVar("--muted"), line = cssVar("--line"), surface = cssVar("--surface"), accent = cssVar("--accent");
  Chart.defaults.animation = false; Chart.defaults.font.family = getComputedStyle(document.body).fontFamily; Chart.defaults.color = muted;
  const tt = {backgroundColor: ink, titleColor: surface, bodyColor: surface, callbacks: {label: c => ` ${c.dataset.label ? c.dataset.label + ": " : (c.label ? c.label + ": " : "")}${money(c.parsed.y ?? c.parsed)}`}};
  const done = counted(inPeriod(p, spends()));
  const donut = (el, rows) => S.charts.push(new Chart(el, {type: "doughnut", data: {labels: rows.map(x => x.name), datasets: [{data: rows.map(x => r2(x.v)), backgroundColor: rows.map(x => x.color), borderColor: surface, borderWidth: 2}]},
      options: {maintainAspectRatio: false, cutout: "62%", plugins: {legend: {position: "right", labels: {color: ink, boxWidth: 10, boxHeight: 10, usePointStyle: true}}, tooltip: {...tt, callbacks: {label: c => ` ${c.label}: ${money(c.parsed)}`}}}}}));
  if ($("#chCat")) donut($("#chCat"), cats(w).map(c => ({name: c.name, color: c.color, v: sumConsumption(done.filter(e => e.cat === c.id))})).filter(x => x.v > 0).sort((a, b) => b.v - a.v));
  if ($("#chPay")) donut($("#chPay"), [...PAY, {id: undefined, name: "Não informado"}].map(pm => ({name: pm.name, color: PAY_COLORS[pm.id] || cssVar("--line"), v: sumAmount(done.filter(e => e.pay === pm.id))})).filter(x => x.v > 0).sort((a, b) => b.v - a.v));
  const grid = {color: line}, yTicks = {color: muted, callback: v => "R$ " + Number(v).toLocaleString("pt-BR")};
  const cm = $("#chMem");
  if (cm){
    const ms = activeMembers(w);
    S.charts.push(new Chart(cm, {type: "bar", data: {labels: ms.map(m => m.name), datasets: [
      {label: "Pagou", data: ms.map(m => r2(sumAmount(done.filter(e => e.paidBy === m.id)))), backgroundColor: ms.map(m => m.color), borderRadius: 6},
      {label: "Parte", data: ms.map(m => r2(sumConsumption(done, m.id))), backgroundColor: ms.map(m => m.color + "55"), borderColor: ms.map(m => m.color), borderWidth: 1.5, borderRadius: 6}]},
      options: {maintainAspectRatio: false, plugins: {legend: {labels: {color: ink, boxWidth: 10}}, tooltip: tt}, scales: {x: {grid: {display: false}, ticks: {color: ink}}, y: {grid, ticks: yTicks, beginAtZero: true}}}}));
  }
  const ct = $("#chTrend");
  if (ct){
    const ps = []; for (let k = TREND_N[p.unit] - 1; k >= 0; k--) ps.push(period(w, S.off - k));
    const sp = counted(spends()), inc = counted(incomes());
    let sets;
    if (isMulti(w)) sets = activeMembers(w).map(m => ({label: m.name, data: ps.map(x => r2(sumConsumption(inPeriod(x, sp), m.id))), backgroundColor: m.color, borderRadius: 4, stack: "s"}));
    else sets = [{label: "Gasto", data: ps.map(x => r2(sumConsumption(inPeriod(x, sp)))), backgroundColor: accent, borderRadius: 6, stack: "s"}];
    if (inc.length) sets.push({type: "line", label: "Receitas", data: ps.map(x => r2(sumAmount(inPeriod(x, inc)))), borderColor: cssVar("--good"), backgroundColor: cssVar("--good"), pointRadius: 3, borderWidth: 2, stack: "r"});
    const f = budgetFactor(p);
    if (+w.budgetTotal && f) sets.push({type: "line", label: "Orçamento", data: ps.map(() => +w.budgetTotal * f), borderColor: cssVar("--warn"), borderDash: [5, 4], pointRadius: 0, borderWidth: 2, stack: "b"});
    S.charts.push(new Chart(ct, {type: "bar", data: {labels: ps.map(x => x.short), datasets: sets},
      options: {maintainAspectRatio: false, plugins: {legend: {display: sets.length > 1, labels: {color: ink, boxWidth: 10}}, tooltip: tt}, scales: {x: {stacked: true, grid: {display: false}, ticks: {color: ink}}, y: {stacked: true, grid, ticks: yTicks, beginAtZero: true}}}}));
  }
}

function settingsHTML(w){
  const ro = Store.canWrite ? "" : "disabled";
  const ms = activeMembers(w), rs = ratioShares(w), theme = lsGet("mam-theme") || "auto";
  const bud = w.budgets || {}, sp = counted(spends());
  return `<section class="card"><h2>Carteira</h2>
      <label class="f">Nome<input class="inp" id="s-name" value="${esc(w.name)}" ${ro} maxlength="40"></label>
      <div class="grid2">
        <label class="f">Tipo<select class="inp" id="s-type" ${ro}>${Object.entries(TYPE_LABEL).map(([k, v]) => `<option value="${k}" ${w.type === k ? "selected" : ""}>${v}</option>`).join("")}</select></label>
        <label class="f">O mês começa no dia<select class="inp" id="s-start" ${ro}>${Array.from({length: 28}, (_, i) => `<option ${(+w.monthStart || 1) === i + 1 ? "selected" : ""}>${i + 1}</option>`).join("")}</select><span class="hint">Use o dia do salário, por exemplo.</span></label>
      </div>
      ${w.private ? `<div class="sub">Carteira privada: só você vê.</div>` : `<div class="sub">Carteira compartilhada: todos com acesso a esta página veem e lançam.</div>`}
    </section>
    <section class="card"><div class="card-head"><h2>${w.type === "individual" ? "Titular" : "Pessoas e razão de divisão"}</h2>${ms.length > 1 ? `<span class="pill">razão ${esc(ratioLabel(w))}</span>` : ""}</div>
      ${ms.length > 1 ? `<div class="sub">O peso define a divisão "por razão". Ex.: pesos 60 e 40, ou o salário de cada um.</div>` : ""}
      ${ms.map(m => `<div class="member-row">
        <input type="color" value="${esc(m.color)}" data-mcolor="${esc(m.id)}" ${ro} aria-label="Cor de ${esc(m.name)}">
        <input class="inp" value="${esc(m.name)}" data-mname="${esc(m.id)}" ${ro} maxlength="24" aria-label="Nome">
        ${ms.length > 1 ? `<input class="inp num" type="number" min="0" step="any" value="${esc(m.weight ?? 1)}" data-mweight="${esc(m.id)}" ${ro} aria-label="Peso de ${esc(m.name)}" title="${Math.round(rs[m.id])}%">` : "<span></span>"}
        ${ms.length > 1 && Store.canWrite ? `<button class="btn sm danger" data-act="rmmember" data-id="${esc(m.id)}" aria-label="Remover ${esc(m.name)}">✕</button>` : "<span></span>"}
      </div>`).join("")}
      ${w.type !== "individual" && Store.canWrite && ms.length < 12 ? `<div class="row"><input class="inp" id="newMember" placeholder="Nome da nova pessoa" maxlength="24"><button class="btn" data-act="addmember">Adicionar</button></div>` : ""}
      ${ms.length > 1 ? `<label class="f">Divisão padrão de novos gastos<div class="seg">
        <button class="${w.defaultSplit !== "ratio" ? "on" : ""}" data-act="defsplit" data-v="equal" ${ro}>Igual</button>
        <button class="${w.defaultSplit === "ratio" ? "on" : ""}" data-act="defsplit" data-v="ratio" ${ro}>Por razão (${esc(ratioLabel(w))})</button></div></label>
      <label class="f">Neste aparelho, eu sou<select class="inp" id="s-me">${ms.map(m => `<option value="${esc(m.id)}" ${meId(w) === m.id ? "selected" : ""}>${esc(m.name)}</option>`).join("")}</select></label>` : ""}
    </section>
    <section class="card"><h2>Projetos e etiquetas</h2>
      <div class="sub">Agrupe gastos de uma viagem, reforma ou evento e veja o total separado.</div>
      ${projects(w).map(pr => `<div class="cat-row" style="grid-template-columns:auto 1fr auto auto"><input type="color" value="${esc(pr.color)}" data-pcolor="${esc(pr.id)}" ${ro} aria-label="Cor de ${esc(pr.name)}">
        <input class="inp" value="${esc(pr.name)}" data-pname="${esc(pr.id)}" ${ro} maxlength="30" aria-label="Nome do projeto">
        <span class="sub num">${money(sumAmount(sp.filter(e => e.project === pr.id)))}</span>
        ${Store.canWrite ? `<button class="btn sm" data-act="projarch" data-id="${esc(pr.id)}">${pr.archived ? "Reabrir" : "Concluir"}</button>` : "<span></span>"}</div>`).join("")}
      ${Store.canWrite ? `<div class="row"><input class="inp" id="newProj" placeholder="Ex.: Viagem Bonito, Reforma cozinha" maxlength="30"><button class="btn" data-act="addproj">Adicionar</button></div>` : ""}
      ${projects(w).some(p => p.archived) ? `<div class="hint">Projetos concluídos somem do formulário, mas os lançamentos continuam com a etiqueta.</div>` : ""}
    </section>
    <section class="card"><h2>Orçamentos</h2>
      <label class="f">Limite mensal total (R$)<input class="inp num" id="s-budget" inputmode="decimal" placeholder="Sem limite" value="${esc(fmtInput(w.budgetTotal || ""))}" ${ro}></label>
      <div class="sub">Limites mensais por categoria. Avisamos em 80% e quando estourar. Na visão anual o limite vale 12×.</div>
      ${cats(w).map(c => `<div class="cat-row"><input type="color" value="${esc(c.color)}" data-ccolor="${esc(c.id)}" ${ro} aria-label="Cor de ${esc(c.name)}">
        <input class="inp" value="${esc(c.name)}" data-cname="${esc(c.id)}" ${ro} maxlength="24" aria-label="Nome da categoria">
        <input class="inp num" inputmode="decimal" placeholder="Sem limite" value="${esc(fmtInput(bud[c.id] || ""))}" data-cbud="${esc(c.id)}" ${ro} aria-label="Limite de ${esc(c.name)}"></div>`).join("")}
      ${Store.canWrite ? `<div class="row"><input class="inp" id="newCat" placeholder="Nova categoria" maxlength="24"><button class="btn" data-act="addcat">Adicionar</button></div>` : ""}
    </section>
    <section class="card"><h2>Recorrentes</h2>
      ${S.recurring.length ? `<div class="list">${S.recurring.map(r => { const inc = r.kind === "income", c = inc ? incCatById(r.cat) : catById(w, r.cat);
        return `<div class="item" style="cursor:default"><span class="dot" style="background:${esc(c.color)}"></span>
        <span class="grow"><div class="item-title ellipsis">${esc(r.desc || c.name)}</div><div class="sub">${inc ? "Receita · " : r.bill ? "Conta a pagar · " : ""}${FREQ_LABEL[r.freq] || ""} desde ${shortDate(r.start)}${isMulti(w) ? ` · ${esc(mName(w, inc ? r.receivedBy : r.paidBy))}` : ""}</div></span>
        <span class="item-amt num ${inc ? "pos" : ""}">${money(r.amount)}</span>${Store.canWrite ? `<button class="btn sm danger" data-act="rmrec" data-id="${esc(r.id)}">Parar</button>` : ""}</div>`; }).join("")}</div>`
        : `<div class="sub">Nenhuma. Ao lançar, escolha "Repetir" para aluguel, contas, streaming ou salário.</div>`}
      ${S.recurring.length ? `<div class="hint">Parar não apaga os lançamentos que já foram gerados.</div>` : ""}
    </section>
    <section class="card"><h2>Exportar e aparência</h2>
      <button class="btn" data-act="export">Baixar planilha Excel (.xlsx)</button>
      <label class="f">Tema<div class="seg">${[["auto", "Automático"], ["light", "Claro"], ["dark", "Escuro"]].map(([k, v]) => `<button class="${theme === k ? "on" : ""}" data-act="theme" data-v="${k}">${v}</button>`).join("")}</div></label>
    </section>
    ${Store.canWrite ? `<section class="card"><h2>Carteiras</h2><div class="row" style="flex-wrap:wrap">
      <button class="btn" data-act="newwallet">Nova carteira</button>
      <button class="btn danger" data-act="delwallet">Excluir esta carteira</button></div>
      <div class="hint">Excluir apaga a carteira e todos os lançamentos dela.</div></section>` : ""}`;
}
