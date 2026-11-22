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

function itemHTML(w, e){
  if (e.kind === "settle"){
    return `<button class="item${e.date > today() ? " pending" : ""}" data-act="edit" data-id="${esc(e.id)}">
      <span class="avatar" style="background:var(--muted)">⇄</span>
      <span class="grow"><div class="item-title ellipsis">${esc(mName(w, e.from))} pagou ${esc(mName(w, e.to))}</div><div class="sub ellipsis">Acerto · ${shortDate(e.date)}</div></span>
      <span class="item-amt num">${money(e.amount)}</span></button>`;
  }
  const c = catById(w, e.cat), multi = isMulti(w);
  const pend = e.virtual || e.date > today();
  const me = meId(w), myPart = multi && me ? (+e.amount || 0) * ((e.shares || {})[me] || 0) / 100 : null;
  return `<button class="item${pend ? " pending" : ""}" data-act="${e.virtual ? "editrec" : "edit"}" data-id="${esc(e.virtual ? e.recurringId : e.id)}">
    <span class="dot" style="background:${esc(c.color)};width:12px;height:12px"></span>
    <span class="grow"><div class="item-title ellipsis">${esc(e.desc || c.name)}</div>
      <div class="sub ellipsis">${esc(c.name)}${multi ? ` · pago por ${esc(mName(w, e.paidBy))}` : ""}${e.recurringId ? " · repete" : ""}${pend ? ` · <b>previsto ${shortDate(e.date)}</b>` : ""}</div></span>
    <span class="item-amt num">${money(e.amount)}${myPart != null ? `<div class="sub">sua parte ${money(myPart)}</div>` : ""}</span></button>`;
}

function homeHTML(w, p){
  if (!S.loadedExp) return `<div class="card"><div class="empty">Carregando lançamentos…</div></div>`;
  const list = inPeriod(p, spends()), t = today();
  const done = list.filter(e => e.date <= t), sched = [...list.filter(e => e.date > t), ...pendingVirtual(w, p)];
  const total = sumConsumption(done), prev = sumConsumption(sched);
  const lim = +w.budgetTotal || 0, st = budgetState(total, lim);
  const multi = isMulti(w);
  let h = `<section class="card">
    <div class="card-head"><h2>Gasto no período</h2>${lim ? `<span class="pill ${st}">${Math.round(total / lim * 100)}% do orçamento</span>` : ""}</div>
    <div class="big num">${money(total)}</div>
    ${lim ? `<div class="bar ${st}"><i style="width:${Math.min(100, total / lim * 100)}%"></i></div>
      <div class="kv sub"><span>Orçamento ${money(lim)}</span><span class="num">${total <= lim ? `Restam ${money(lim - total)}` : `Passou ${money(total - lim)}`}</span></div>` : `<div class="sub">Defina um orçamento mensal em Ajustes para acompanhar o limite.</div>`}
    ${prev > 0 ? `<div class="kv sub"><span>Previsto até o fim do período</span><span class="num">${money(prev)}</span></div>` : ""}
  </section>`;
  if (multi){
    const debts = simplify(balances(w));
    h += `<section class="card"><div class="card-head"><h2>Quem deve a quem</h2><span class="pill muted">saldo geral</span></div>
      ${debts.length ? debts.map(d => `<div class="debt">
        <span class="avatar" style="background:${esc(memberById(w, d.from)?.color)}">${esc(mName(w, d.from).slice(0, 1).toUpperCase())}</span>
        <span class="grow"><b>${esc(mName(w, d.from))}</b> deve <b class="num">${money(d.amount)}</b> a <b>${esc(mName(w, d.to))}</b></span>
        ${Store.canWrite ? `<button class="btn sm" data-act="settle" data-from="${esc(d.from)}" data-to="${esc(d.to)}" data-amount="${d.amount}">Acertar</button>` : ""}
      </div>`).join("") : `<div class="debt"><span class="grow">Tudo acertado. Ninguém deve nada a ninguém.</span></div>`}
    </section>`;
    const rs = ratioShares(w);
    h += `<section class="card"><div class="card-head"><h2>Por pessoa no período</h2><span class="pill muted">razão ${esc(ratioLabel(w))}</span></div>
      ${activeMembers(w).map(m => { const paid = done.filter(e => e.paidBy === m.id).reduce((s, e) => s + (+e.amount || 0), 0); const part = sumConsumption(done, m.id);
        return `<div class="row"><span class="avatar" style="background:${esc(m.color)}">${esc(m.name.slice(0, 1).toUpperCase())}</span>
          <span class="grow"><div class="item-title">${esc(m.name)}${m.id === meId(w) ? ` <span class="pill muted">você</span>` : ""}</div><div class="sub num">pagou ${money(paid)} · parte ${money(part)}</div></span>
          <span class="sub num">${Math.round(rs[m.id])}%</span></div>`; }).join("")}
    </section>`;
  }
  const bud = w.budgets || {}, catRows = cats(w).map(c => ({c, spent: sumConsumption(done.filter(e => e.cat === c.id)), lim: +bud[c.id] || 0}))
    .filter(x => x.spent > 0 || x.lim > 0).sort((a, b) => (b.lim ? b.spent / b.lim : 0) - (a.lim ? a.spent / a.lim : 0) || b.spent - a.spent);
  h += `<section class="card"><div class="card-head"><h2>Categorias</h2>${catRows.filter(x => budgetState(x.spent, x.lim)).length ? `<span class="pill warn">${catRows.filter(x => budgetState(x.spent, x.lim)).length} em alerta</span>` : ""}</div>
    ${catRows.length ? catRows.map(x => { const s = budgetState(x.spent, x.lim); return `<div style="display:flex;flex-direction:column;gap:5px">
      <div class="row"><span class="dot" style="background:${esc(x.c.color)}"></span><span class="grow ellipsis">${esc(x.c.name)}</span>
      <span class="num" style="font-weight:600">${money(x.spent)}</span>${x.lim ? `<span class="sub num">/ ${money(x.lim)}</span>` : ""}${s ? `<span class="pill ${s}">${s === "bad" ? "estourou" : "perto"}</span>` : ""}</div>
      ${x.lim ? `<div class="bar ${s}"><i style="width:${Math.min(100, x.spent / x.lim * 100)}%"></i></div>` : ""}</div>`; }).join("") : `<div class="empty">Nenhum gasto neste período ainda.</div>`}
  </section>`;
  const recent = [...done].sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 5);
  h += `<section class="card"><div class="card-head"><h2>Últimos lançamentos</h2><a href="#lancamentos" class="sub">ver todos</a></div>
    <div class="list">${recent.length ? recent.map(e => itemHTML(w, e)).join("") : `<div class="empty">Toque em + para registrar o primeiro gasto.</div>`}</div></section>`;
  return h;
}

function listHTML(w, p){
  if (!S.loadedExp) return `<div class="card"><div class="empty">Carregando lançamentos…</div></div>`;
  let list = [...inPeriod(p, S.expenses), ...pendingVirtual(w, p)];
  const q = S.search.trim().toLowerCase();
  if (q) list = list.filter(e => `${e.desc} ${catById(w, e.cat).name} ${mName(w, e.paidBy)}`.toLowerCase().includes(q));
  let h = `<div class="seg" role="tablist"><button class="${S.listMode === "lista" ? "on" : ""}" data-act="mode" data-mode="lista">Lista</button><button class="${S.listMode === "calendario" ? "on" : ""}" data-act="mode" data-mode="calendario">Calendário</button></div>`;
  if (S.listMode === "calendario"){
    const byDay = {}; list.filter(e => e.kind !== "settle").forEach(e => byDay[e.date] = (byDay[e.date] || 0) + (+e.amount || 0));
    const max = Math.max(1, ...Object.values(byDay));
    const lead = (pd(p.start).getDay() + 6) % 7; const t = today();
    let cells = ["Seg","Ter","Qua","Qui","Sex","Sáb","Dom"].map(d => `<div class="wd">${d}</div>`).join("") + "<div></div>".repeat(lead);
    for (let d = p.start; d <= p.end; d = addDays(d, 1)){
      const v = byDay[d] || 0, heat = v ? (v / max > .66 ? 3 : v / max > .33 ? 2 : 1) : 0;
      cells += `<button class="${d === t ? "today " : ""}${d === S.selDay ? "sel " : ""}${heat ? "heat" + heat : ""}" data-act="day" data-day="${d}" aria-label="${dayLabel(d)}${v ? ", " + money(v) : ""}"><span>${pd(d).getDate()}</span>${v ? `<span class="v num">${v >= 1000 ? (v / 1000).toFixed(1).replace(".", ",") + "k" : Math.round(v)}</span>` : ""}</button>`;
    }
    h += `<section class="card"><div class="cal">${cells}</div></section>`;
    if (S.selDay) list = list.filter(e => e.date === S.selDay);
  } else {
    h += `<input class="inp" id="search" type="search" placeholder="Buscar por descrição, categoria ou pessoa" value="${esc(S.search)}" aria-label="Buscar">`;
  }
  list.sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));
  const groups = {}; list.forEach(e => (groups[e.date] = groups[e.date] || []).push(e));
  const days = Object.keys(groups);
  h += `<section class="card" style="padding-top:4px">${S.listMode === "calendario" && S.selDay ? `<div class="card-head" style="padding-top:8px"><h2>${dayLabel(S.selDay)}</h2><button class="btn sm" data-act="day" data-day="">Ver período todo</button></div>` : ""}
    ${days.length ? days.map(d => `<div class="day-head"><span>${dayLabel(d)}</span><span class="num">${money(groups[d].filter(e => e.kind !== "settle").reduce((s, e) => s + (+e.amount || 0), 0))}</span></div>
      <div class="list">${groups[d].map(e => itemHTML(w, e)).join("")}</div>`).join("") : `<div class="empty">${q ? "Nada encontrado para essa busca." : "Nenhum lançamento neste período."}</div>`}</section>`;
  return h;
}

function chartsHTML(w, p){
  if (!S.loadedExp) return `<div class="card"><div class="empty">Carregando…</div></div>`;
  const done = inPeriod(p, spends()).filter(e => e.date <= today());
  return `<section class="card"><div class="card-head"><h2>Por categoria</h2><span class="sub num">${money(sumConsumption(done))}</span></div>
      ${done.length ? `<div class="chart-box"><canvas id="chCat" aria-label="Gastos por categoria"></canvas></div>` : `<div class="empty">Sem gastos neste período.</div>`}</section>
    ${isMulti(w) ? `<section class="card"><div class="card-head"><h2>Comparação entre pessoas</h2><span class="pill muted">pagou × parte</span></div><div class="chart-box"><canvas id="chMem" aria-label="Comparação entre pessoas"></canvas></div></section>` : ""}
    <section class="card"><div class="card-head"><h2>Tendência de 6 meses</h2>${w.budgetTotal ? `<span class="pill muted">linha = orçamento</span>` : ""}</div><div class="chart-box"><canvas id="chTrend" aria-label="Tendência de seis meses"></canvas></div></section>`;
}
function drawCharts(w, p){
  if (!window.Chart || !S.loadedExp) return;
  const ink = cssVar("--ink"), muted = cssVar("--muted"), line = cssVar("--line"), surface = cssVar("--surface"), accent = cssVar("--accent");
  Chart.defaults.animation = false; Chart.defaults.font.family = getComputedStyle(document.body).fontFamily; Chart.defaults.color = muted;
  const tt = {backgroundColor: ink, titleColor: surface, bodyColor: surface, callbacks: {label: c => ` ${c.dataset.label ? c.dataset.label + ": " : (c.label ? c.label + ": " : "")}${money(c.parsed.y ?? c.parsed)}`}};
  const done = inPeriod(p, spends()).filter(e => e.date <= today());
  const cc = $("#chCat");
  if (cc){
    const rows = cats(w).map(c => ({c, v: sumConsumption(done.filter(e => e.cat === c.id))})).filter(x => x.v > 0).sort((a, b) => b.v - a.v);
    S.charts.push(new Chart(cc, {type: "doughnut", data: {labels: rows.map(x => x.c.name), datasets: [{data: rows.map(x => r2(x.v)), backgroundColor: rows.map(x => x.c.color), borderColor: surface, borderWidth: 2}]},
      options: {maintainAspectRatio: false, cutout: "62%", plugins: {legend: {position: "right", labels: {color: ink, boxWidth: 10, boxHeight: 10, usePointStyle: true}}, tooltip: {...tt, callbacks: {label: c => ` ${c.label}: ${money(c.parsed)}`}}}}}));
  }
  const grid = {color: line}, yTicks = {color: muted, callback: v => "R$ " + Number(v).toLocaleString("pt-BR")};
  const cm = $("#chMem");
  if (cm){
    const ms = activeMembers(w);
    S.charts.push(new Chart(cm, {type: "bar", data: {labels: ms.map(m => m.name), datasets: [
      {label: "Pagou", data: ms.map(m => r2(done.filter(e => e.paidBy === m.id).reduce((s, e) => s + (+e.amount || 0), 0))), backgroundColor: ms.map(m => m.color), borderRadius: 6},
      {label: "Parte", data: ms.map(m => r2(sumConsumption(done, m.id))), backgroundColor: ms.map(m => m.color + "55"), borderColor: ms.map(m => m.color), borderWidth: 1.5, borderRadius: 6}]},
      options: {maintainAspectRatio: false, plugins: {legend: {labels: {color: ink, boxWidth: 10}}, tooltip: tt}, scales: {x: {grid: {display: false}, ticks: {color: ink}}, y: {grid, ticks: yTicks, beginAtZero: true}}}}));
  }
  const ct = $("#chTrend");
  if (ct){
    const ps = []; for (let k = 5; k >= 0; k--) ps.push(period(w, S.off - k));
    const labels = ps.map(x => pd(x.start).toLocaleDateString("pt-BR", {month: "short"}).replace(".", ""));
    const t = today(); const sp = spends().filter(e => e.date <= t);
    let ds2;
    if (isMulti(w)) ds2 = activeMembers(w).map(m => ({label: m.name, data: ps.map(x => r2(sumConsumption(inPeriod(x, sp), m.id))), backgroundColor: m.color, borderRadius: 4, stack: "s"}));
    else ds2 = [{label: "Gasto", data: ps.map(x => r2(sumConsumption(inPeriod(x, sp)))), backgroundColor: accent, borderRadius: 6}];
    if (+w.budgetTotal) ds2.push({type: "line", label: "Orçamento", data: ps.map(() => +w.budgetTotal), borderColor: cssVar("--warn"), borderDash: [5, 4], pointRadius: 0, borderWidth: 2});
    S.charts.push(new Chart(ct, {type: "bar", data: {labels, datasets: ds2},
      options: {maintainAspectRatio: false, plugins: {legend: {display: ds2.length > 1, labels: {color: ink, boxWidth: 10}}, tooltip: tt}, scales: {x: {stacked: true, grid: {display: false}, ticks: {color: ink}}, y: {stacked: true, grid, ticks: yTicks, beginAtZero: true}}}}));
  }
}

function settingsHTML(w){
  const ro = Store.canWrite ? "" : "disabled";
  const ms = activeMembers(w), rs = ratioShares(w), theme = lsGet("mam-theme") || "auto";
  const bud = w.budgets || {};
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
    <section class="card"><h2>Orçamentos</h2>
      <label class="f">Limite mensal total (R$)<input class="inp num" id="s-budget" inputmode="decimal" placeholder="Sem limite" value="${esc(fmtInput(w.budgetTotal || ""))}" ${ro}></label>
      <div class="sub">Limites por categoria. Avisamos em 80% e quando estourar.</div>
      ${cats(w).map(c => `<div class="cat-row"><input type="color" value="${esc(c.color)}" data-ccolor="${esc(c.id)}" ${ro} aria-label="Cor de ${esc(c.name)}">
        <input class="inp" value="${esc(c.name)}" data-cname="${esc(c.id)}" ${ro} maxlength="24" aria-label="Nome da categoria">
        <input class="inp num" inputmode="decimal" placeholder="Sem limite" value="${esc(fmtInput(bud[c.id] || ""))}" data-cbud="${esc(c.id)}" ${ro} aria-label="Limite de ${esc(c.name)}"></div>`).join("")}
      ${Store.canWrite ? `<div class="row"><input class="inp" id="newCat" placeholder="Nova categoria" maxlength="24"><button class="btn" data-act="addcat">Adicionar</button></div>` : ""}
    </section>
    <section class="card"><h2>Despesas recorrentes</h2>
      ${S.recurring.length ? `<div class="list">${S.recurring.map(r => `<div class="item" style="cursor:default"><span class="dot" style="background:${esc(catById(w, r.cat).color)}"></span>
        <span class="grow"><div class="item-title ellipsis">${esc(r.desc || catById(w, r.cat).name)}</div><div class="sub">${FREQ_LABEL[r.freq] || ""} desde ${shortDate(r.start)}${isMulti(w) ? ` · ${esc(mName(w, r.paidBy))}` : ""}</div></span>
        <span class="item-amt num">${money(r.amount)}</span>${Store.canWrite ? `<button class="btn sm danger" data-act="rmrec" data-id="${esc(r.id)}">Parar</button>` : ""}</div>`).join("")}</div>`
        : `<div class="sub">Nenhuma. Ao lançar um gasto, escolha "Repetir" para aluguel, contas ou streaming.</div>`}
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
