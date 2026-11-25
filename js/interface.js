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
  if (k === "aporte"){
    const c = catById(w, e.cat);
    return `<button class="item${pend ? " pending" : ""}" data-act="${e.virtual ? "editrec" : "edit"}" data-id="${esc(e.virtual ? e.recurringId : e.id)}">
      <span class="dot" style="background:var(--inv);width:12px;height:12px"></span>
      <span class="grow"><div class="item-title ellipsis">${esc(e.desc || c.name)}</div>
        <div class="sub ellipsis">Aporte · ${esc(c.path)}${isMulti(w) ? ` · por ${esc(mName(w, e.paidBy))}` : ""}${e.recurringId ? " · repete" : ""}${pend ? ` · <b>previsto ${shortDate(e.date)}</b>` : ""}</div>${e.note ? `<div class="sub ellipsis note">${esc(e.note)}</div>` : ""}</span>
      <span class="item-amt num c-inv">${money(e.amount)}</span></button>`;
  }
  if (k === "income"){
    const c = incCatById(e.cat);
    return `<button class="item${pend ? " pending" : ""}" data-act="${e.virtual ? "editrec" : "edit"}" data-id="${esc(e.virtual ? e.recurringId : e.id)}">
      <span class="dot" style="background:${esc(c.color)};width:12px;height:12px"></span>
      <span class="grow"><div class="item-title ellipsis">${esc(e.desc || c.name)}</div>
        <div class="sub ellipsis">${esc(c.name)}${isMulti(w) ? ` · recebido por ${esc(mName(w, e.receivedBy))}` : ""}${e.recurringId ? " · repete" : ""}${pend ? ` · <b>previsto ${shortDate(e.date)}</b>` : ""}</div>${e.note ? `<div class="sub ellipsis note">${esc(e.note)}</div>` : ""}</span>
      <span class="item-amt num pos">+ ${money(e.amount)}</span></button>`;
  }
  const c = catById(w, e.cat), multi = isMulti(w), proj = e.project ? projById(w, e.project) : null;
  const me = meId(w), myPart = multi && me ? (+e.amount || 0) * ((e.shares || {})[me] || 0) / 100 : null;
  const bits = [esc(c.path)];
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
      <div class="sub ellipsis">${bits.join(" · ")}</div>${e.note ? `<div class="sub ellipsis note">${esc(e.note)}</div>` : ""}${status ? `<div style="margin-top:3px">${status}</div>` : ""}</span>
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

/* Calendário do Início: receita no canto superior direito, despesa no inferior direito, número do dia à esquerda */
function dayCalHTML(w, p){
  const t = today();
  const exp = counted(inPeriod(p, spends())), inc = counted(inPeriod(p, incomes()));
  if (p.unit === "ano"){
    const y = p.start.slice(0, 4), E = {}, I = {};
    exp.forEach(e => { const k = e.date.slice(0, 7); E[k] = (E[k] || 0) + (+e.amount || 0); });
    inc.forEach(e => { const k = e.date.slice(0, 7); I[k] = (I[k] || 0) + (+e.amount || 0); });
    const max = Math.max(1, ...Object.values(E));
    return `<div class="dcal year">${Array.from({length: 12}, (_, i) => { const k = `${y}-${pad(i + 1)}`, e = E[k] || 0, r = I[k] || 0, h = e ? (e / max > .66 ? 3 : e / max > .33 ? 2 : 1) : 0;
      return `<button class="dc ${h ? "h" + h : ""}" data-act="gomonth" data-m="${k}" aria-label="${k}"><span class="dn">${cap(new Date(+y, i, 1).toLocaleDateString("pt-BR", {month: "short"}).replace(".", ""))}</span>${r ? `<span class="ri">${cellVal(r)}</span>` : ""}${e ? `<span class="re">${cellVal(e)}</span>` : `<span class="none">–</span>`}</button>`; }).join("")}</div>`;
  }
  const E = {}, I = {};
  exp.forEach(e => E[e.date] = (E[e.date] || 0) + (+e.amount || 0));
  inc.forEach(e => I[e.date] = (I[e.date] || 0) + (+e.amount || 0));
  const max = Math.max(1, ...Object.values(E));
  let h = `<div class="dcal">${["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"].map(d => `<div class="wd">${d}</div>`).join("")}`;
  h += "<div></div>".repeat(pd(p.start).getDay());
  for (let d = p.start; d <= p.end; d = addDays(d, 1)){
    const e = E[d] || 0, r = I[d] || 0, lvl = e ? (e / max > .66 ? 3 : e / max > .33 ? 2 : 1) : 0;
    h += `<button class="dc ${lvl ? "h" + lvl : ""}${d === t ? " today" : ""}${d > t ? " future" : ""}" data-act="daysheet" data-day="${d}" aria-label="${dayLabel(d)}${r ? ", receitas " + money(r) : ""}${e ? ", despesas " + money(e) : ""}">
      <span class="dn">${pd(d).getDate()}</span>${r ? `<span class="ri">${cellVal(r)}</span>` : ""}${e ? `<span class="re">${cellVal(e)}</span>` : (d <= t ? `<span class="none">–</span>` : "")}</button>`;
  }
  return h + "</div>";
}
function dayStatsHTML(w, p){
  const t = today(), exp = counted(inPeriod(p, spends())), E = {};
  exp.forEach(e => E[e.date] = (E[e.date] || 0) + (+e.amount || 0));
  const last = p.end < t ? p.end : t;
  if (p.start > t) return "";
  const days = daysBetween(p.start, last) + 1, total = sumAmount(exp);
  let semSaida = 0; for (let d = p.start; d <= last; d = addDays(d, 1)) if (!E[d]) semSaida++;
  const top = Object.entries(E).sort((a, b) => b[1] - a[1])[0];
  return `<div class="dstats">
    <div><span class="k">MÉDIA POR DIA</span><span class="v num">${money(total / Math.max(1, days))}</span></div>
    <div><span class="k">MAIOR DIA</span><span class="v num">${top ? `${pad(pd(top[0]).getDate())}/${pad(pd(top[0]).getMonth() + 1)} · ${compact(top[1])}` : "–"}</span></div>
    <div><span class="k">DIAS SEM SAÍDA</span><span class="v num">${semSaida}</span></div></div>`;
}
const infoBtn = txt => `<button class="info" data-act="info" data-txt="${esc(txt)}" aria-label="Sobre este número" title="${esc(txt)}">i</button>`;

function homeHTML(w, p){
  if (!S.loadedExp) return `<div class="card"><div class="empty">Carregando lançamentos…</div></div>`;
  const multi = isMulti(w), word = {dia: "do dia", semana: "da semana", mes: "do mês", ano: "do ano"}[p.unit];
  const exp = counted(inPeriod(p, spends())), inc = counted(inPeriod(p, incomes()));
  const despesas = sumAmount(exp), receitas = sumAmount(inc), resultado = receitas - despesas;
  const apP = sumAmount(counted(inPeriod(p, aportes())));
  const saldo = sumAmount(counted(incomes())) - sumAmount(counted(spends())) - sumAmount(counted(aportes()));
  const renda = rendaTotal(w);
  const me = memberById(w, meId(w));
  let h = `<div class="greet"><h2>${greeting()}, ${esc(me?.name || "tudo certo")}!</h2><p>O que está acontecendo hoje?</p></div>`;
  if (!renda && Store.canWrite){
    h += `<section class="card setup"><div class="card-head"><h2>Configure seu mês financeiro</h2></div>
      <div class="sub">Informe a renda mensal e o dia em que o mês financeiro começa. As metas são percentuais da renda, então sem esse número elas não têm base. Se o salário cai no dia 5, vale ajustar o dia de início do mês.</div>
      <button class="btn primary" data-act="setup" style="align-self:flex-start">Informar renda e início do mês</button></section>`;
  }
  h += `<div class="tiles">
    <div class="tile"><div class="tile-head">Resultado ${word}${infoBtn("Receitas menos despesas efetivadas no período escolhido.")}</div><div class="tile-val num ${resultado < 0 ? "c-bad" : ""}">${money(resultado)}</div>${apP ? `<div class="tile-sub num">aportes ${money(apP)}</div>` : ""}</div>
    <div class="tile"><div class="tile-head">Receitas${infoBtn("Entradas lançadas no período (salário, extras, reembolsos).")}</div><div class="tile-val num c-good">${money(receitas)}</div>${renda && p.unit === "mes" ? `<div class="tile-sub num">renda informada ${money(renda)}</div>` : ""}</div>
    <div class="tile"><div class="tile-head">Despesas${infoBtn("Gastos efetivados no período. Previstos, parcelas futuras e contas não pagas ficam de fora.")}</div><div class="tile-val num c-bad">${money(despesas)}</div>${limTotal(w) && budgetFactor(p) ? `<div class="tile-sub num">meta ${money(limTotal(w) * budgetFactor(p))} · ${Math.round(despesas / (limTotal(w) * budgetFactor(p)) * 100)}%</div>` : ""}</div>
    <div class="tile"><div class="tile-head">Saldo em conta${infoBtn("Tudo que entrou menos tudo que saiu (despesas e aportes), desde o primeiro lançamento até hoje.")}</div><div class="tile-val num ${saldo < 0 ? "c-bad" : ""}">${money(saldo)}</div></div>
  </div>`;
  if (p.unit !== "dia"){
    const dias = exp.length ? new Set(exp.map(e => e.date)).size : 0;
    h += `<section class="card"><div class="card-head"><h2>Saídas por ${p.unit === "ano" ? "mês" : "dia"}</h2></div>
      <div class="sub">${esc(p.label)} · quanto entrou (canto de cima) e saiu (canto de baixo) em cada ${p.unit === "ano" ? "mês" : "dia"}</div>
      <div class="row" style="align-items:baseline"><span class="big num">${money(despesas)}</span><span class="sub">${p.unit === "ano" ? "" : `em ${dias} dia${dias === 1 ? "" : "s"} com saída`}</span></div>
      ${dayCalHTML(w, p)}
      ${p.unit !== "ano" ? dayStatsHTML(w, p) : ""}
      <div class="hint" style="text-align:right">${p.unit === "ano" ? "Toque num mês para abrir a visão mensal" : "Toque num dia para ver as transações"}</div></section>`;
  } else {
    const l = [...inPeriod(p, S.expenses), ...pendingVirtual(w, p)].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    h += `<section class="card"><div class="card-head"><h2>Transações do dia</h2></div><div class="list">${l.length ? l.map(e => itemHTML(w, e)).join("") : `<div class="empty">Nada lançado neste dia.</div>`}</div></section>`;
  }
  h += billsCardHTML(w);
  if (multi){
    const debts = simplify(balances(w));
    h += `<section class="card"><div class="card-head"><h2>Quem deve a quem</h2><span class="pill muted">saldo geral</span></div>
      ${debts.length ? debts.map(d => `<div class="debt">${avatar(memberById(w, d.from))}
        <span class="grow"><b>${esc(mName(w, d.from))}</b> deve <b class="num">${money(d.amount)}</b> a <b>${esc(mName(w, d.to))}</b></span>
        ${Store.canWrite ? `<button class="btn sm" data-act="settle" data-from="${esc(d.from)}" data-to="${esc(d.to)}" data-amount="${d.amount}">Acertar</button>` : ""}
      </div>`).join("") : `<div class="debt"><span class="grow">Tudo acertado. Ninguém deve nada a ninguém.</span></div>`}
    </section>`;
  }
  h += ruleCardHTML(w, p, exp);
  if (multi){
    const rs = ratioShares(w);
    h += `<section class="card"><div class="card-head"><h2>Por pessoa ${word}</h2><span class="pill muted">razão ${esc(ratioLabel(w))}</span></div>
      ${activeMembers(w).map(m => { const paid = sumAmount(exp.filter(e => e.paidBy === m.id)), part = sumConsumption(exp, m.id), ri = sumAmount(inc.filter(e => e.receivedBy === m.id));
        return `<div class="row">${avatar(m)}
          <span class="grow"><div class="item-title">${esc(m.name)}${m.id === meId(w) ? ` <span class="pill muted">você</span>` : ""}</div><div class="sub num">pagou ${money(paid)} · parte ${money(part)}${ri ? ` · recebeu ${money(ri)}` : ""}</div></span>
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
  return h;
}
/* Card da regra 50/30/20: Necessidades e Desejos são limites; Reserva e investimento é alvo a atingir */
function ruleCardHTML(w, p, exp){
  const f = budgetFactor(p), renda = rendaTotal(w), gp = groupPcts(w);
  const ap = counted(inPeriod(p, aportes()));
  const val = {nec: sumAmount(inGroup(w, exp, "nec")), des: sumAmount(inGroup(w, exp, "des")), inv: sumAmount(ap)};
  const base = renda && f ? renda * f : 0, tot = val.nec + val.des + val.inv;
  let h = `<section class="card"><div class="card-head"><h2>Regra ${gp.nec}/${gp.des}/${gp.inv}</h2>${base ? `<span class="pill muted">base: renda ${money(base)}</span>` : `<span class="pill muted">${renda ? "só no mês e no ano" : "sem renda: distribuição"}</span>`}</div>`;
  if (!base && !tot) return h + `<div class="empty">Nenhum gasto ou aporte neste período.</div></section>`;
  for (const g of GROUPS){
    const v = val[g.id], pct = +gp[g.id] || 0;
    let barW, cls = "", right;
    if (base){
      const lim = base * pct / 100; barW = lim ? Math.min(100, v / lim * 100) : 0;
      if (g.id === "inv"){ cls = v >= lim && lim ? "good" : ""; right = v >= lim ? `<span class="pill">meta atingida</span>` : `<span class="sub num">faltam ${money(lim - v)}</span>`; }
      else { cls = budgetState(v, lim); right = cls ? `<span class="pill ${cls}">${cls === "bad" ? "estourou" : "perto"}</span>` : `<span class="sub num">restam ${money(lim - v)}</span>`; }
      h += `<div class="grp"><div class="row"><span class="dot" style="background:${g.color}"></span><span class="grow"><b>${g.name}</b> <span class="sub">${pct}%</span></span><span class="num" style="font-weight:600">${money(v)}</span><span class="sub num">/ ${money(lim)}</span></div>
        <div class="bar ${cls}" style="--bar:${g.color}"><i style="width:${barW}%"></i></div><div class="kv sub"><span>${Math.round(v / base * 100)}% da renda</span>${right}</div>`;
    } else {
      const share = tot ? v / tot * 100 : 0;
      h += `<div class="grp"><div class="row"><span class="dot" style="background:${g.color}"></span><span class="grow"><b>${g.name}</b></span><span class="num" style="font-weight:600">${money(v)}</span></div>
        <div class="bar" style="--bar:${g.color}"><i style="width:${share}%"></i></div><div class="kv sub"><span>${Math.round(share)}% do total</span><span>ideal ${pct}%</span></div>`;
    }
    const list = g.id === "inv" ? ap : inGroup(w, exp, g.id);
    const roots = rootsOfGroup(w, g.id).concat(catRoots(w).filter(c => c.archived && (c.group || DEFAULT_GROUP[c.id]) === g.id))
      .map(c => ({c, v: sumAmount(inCat(w, list, c.id)), lim: limCat(w, c.id) * f})).filter(x => x.v > 0 || x.lim > 0).sort((a, b) => b.v - a.v);
    if (roots.length) h += `<div class="grp-cats">${roots.map(x => { const st = g.id === "inv" ? "" : budgetState(x.v, x.lim);
      return `<button class="kv grp-cat" data-act="catsheet" data-id="${esc(x.c.id)}"><span class="row"><span class="dot" style="background:${esc(x.c.color || g.color)}"></span>${esc(x.c.name)}</span><span class="num">${money(x.v)}${x.lim ? ` <span class="sub">/ ${money(x.lim)}</span>` : ""}${st ? ` <span class="pill ${st}">${st === "bad" ? "estourou" : "perto"}</span>` : ""}</span></button>`; }).join("")}</div>`;
    h += `</div>`;
  }
  return h + `<div class="hint">Toque numa categoria para ver as subcategorias.</div></section>`;
}
/* Detalhe de uma categoria no período: subcategorias e lançamentos */
function catSheetHTML(id){
  const w = W(), p = period(w, S.off), c = catById(w, id);
  const list = counted(inPeriod(p, [...spends(), ...aportes()])), mine = inCat(w, list, id);
  const kids = catChildren(w, id).map(k => ({k, v: sumAmount(inCat(w, list, k.id))})).filter(x => x.v > 0).sort((a, b) => b.v - a.v);
  return `<div class="sheet-head"><h2>${esc(c.path)}</h2><button class="icon-btn" data-act="close" aria-label="Fechar">✕</button></div>
    <div class="card"><div class="sub">${esc(p.label)} · ${groupById(c.group).name}</div><div class="big num">${money(sumAmount(mine))}</div></div>
    ${kids.length ? `<div class="card"><h2>Subcategorias</h2>${kids.map(x => `<button class="kv grp-cat" data-act="catsheet" data-id="${esc(x.k.id)}"><span>${esc(x.k.name)}${catChildren(w, x.k.id).length ? " ›" : ""}</span><span class="num">${money(x.v)}</span></button>`).join("")}</div>` : ""}
    <div class="card" style="padding-top:4px"><div class="list">${mine.length ? mine.sort((a, b) => b.date.localeCompare(a.date)).map(e => itemHTML(w, e)).join("") : `<div class="empty">Nada nesta categoria no período.</div>`}</div></div>`;
}
function daySheetHTML(d){
  const w = W(), l = S.expenses.filter(e => e.date === d).concat(pendingVirtual(w, {start: d, end: d})).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const e = sumAmount(counted(l).filter(x => kindOf(x) === "expense")), r = sumAmount(counted(l).filter(x => kindOf(x) === "income"));
  return `<div class="sheet-head"><h2>${dayLabel(d)}</h2><button class="icon-btn" data-act="close" aria-label="Fechar">✕</button></div>
    <div class="tiles"><div class="tile"><div class="tile-head">Receitas</div><div class="tile-val num c-good">${money(r)}</div></div><div class="tile"><div class="tile-head">Despesas</div><div class="tile-val num c-bad">${money(e)}</div></div></div>
    <div class="card" style="padding-top:4px"><div class="list">${l.length ? l.map(x => itemHTML(w, x)).join("") : `<div class="empty">Nada lançado neste dia.</div>`}</div></div>
    ${Store.canWrite ? `<button class="btn primary" data-act="addon" data-day="${d}">Lançar neste dia</button>` : ""}`;
}
function setupSheetHTML(){
  const w = W(), ms = activeMembers(w);
  return `<div class="sheet-head"><h2>Renda e mês financeiro</h2><button class="icon-btn" data-act="close" aria-label="Fechar">✕</button></div>
    <div class="sub">As metas são percentuais da renda, então sem esse número elas não têm base. Se o salário cai no dia 5, ajuste o dia de início do mês para 5.</div>
    ${ms.map((m, i) => `<label class="f">Renda mensal ${ms.length > 1 ? "de " + esc(m.name) : ""} (R$)<input class="inp num" inputmode="decimal" id="su-${esc(m.id)}" data-suinc="${esc(m.id)}" value="${esc(fmtInput(m.income || ""))}" placeholder="Ex.: 5.000,00" ${i === 0 ? "autofocus" : ""}></label>`).join("")}
    <label class="f">O mês financeiro começa no dia<select class="inp" id="su-start">${Array.from({length: 28}, (_, i) => `<option ${(+w.monthStart || 1) === i + 1 ? "selected" : ""}>${i + 1}</option>`).join("")}</select></label>
    <div class="err" id="su-err"></div>
    <button class="btn primary" data-act="setupsave">Salvar</button>`;
}

function filterOptions(w){
  const o = [["", "Todos os lançamentos"], ["k:expense", "Só despesas"], ["k:income", "Só receitas"], ["k:aporte", "Só aportes"], ["bill", "Contas a pagar (não pagas)"]];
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
  if (q) list = list.filter(e => norm(`${e.desc} ${e.note || ""} ${kindOf(e) === "income" ? incCatById(e.cat).name : catById(w, e.cat).path} ${mName(w, e.paidBy || e.receivedBy || e.from)} ${payName(e.pay)} ${projById(w, e.project)?.name || ""}`).includes(q));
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
    const lead = pd(p.start).getDay(); const t = today();
    let cells = ["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"].map(d => `<div class="wd">${d}</div>`).join("") + "<div></div>".repeat(lead);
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
  const hasAp = counted(inPeriod(p, aportes())).length;
  return `${done.length || hasAp ? `<section class="card"><div class="card-head"><h2>Regra 50/30/20 na prática</h2></div><div class="chart-box"><canvas id="chGrp" aria-label="Distribuição por grupo"></canvas></div></section>` : ""}
    <section class="card"><div class="card-head"><h2>Por categoria</h2><span class="sub num">${money(sumConsumption(done))}</span></div>
      ${done.length ? `<div class="chart-box"><canvas id="chCat" aria-label="Gastos por categoria"></canvas></div>` : `<div class="empty">Sem gastos neste período.</div>`}</section>
    ${hasPay ? `<section class="card"><div class="card-head"><h2>Por forma de pagamento</h2></div><div class="chart-box"><canvas id="chPay" aria-label="Gastos por forma de pagamento"></canvas></div></section>` : ""}
    ${isMulti(w) && done.length ? `<section class="card"><div class="card-head"><h2>Comparação entre pessoas</h2><span class="pill muted">pagou × parte</span></div><div class="chart-box"><canvas id="chMem" aria-label="Comparação entre pessoas"></canvas></div></section>` : ""}
    <section class="card"><div class="card-head"><h2>Tendência (${TREND_N[p.unit]} ${{dia: "dias", semana: "semanas", mes: "meses", ano: "anos"}[p.unit]})</h2>${limTotal(w) && budgetFactor(p) ? `<span class="pill muted">tracejado = meta</span>` : ""}</div><div class="chart-box"><canvas id="chTrend" aria-label="Tendência"></canvas></div></section>`;
}
function drawCharts(w, p){
  if (!window.Chart || !S.loadedExp) return;
  const ink = cssVar("--ink"), muted = cssVar("--muted"), line = cssVar("--line"), surface = cssVar("--surface"), accent = cssVar("--accent");
  Chart.defaults.animation = false; Chart.defaults.font.family = getComputedStyle(document.body).fontFamily; Chart.defaults.color = muted;
  const tt = {backgroundColor: ink, titleColor: surface, bodyColor: surface, callbacks: {label: c => ` ${c.dataset.label ? c.dataset.label + ": " : (c.label ? c.label + ": " : "")}${money(c.parsed.y ?? c.parsed)}`}};
  const done = counted(inPeriod(p, spends()));
  const donut = (el, rows) => S.charts.push(new Chart(el, {type: "doughnut", data: {labels: rows.map(x => x.name), datasets: [{data: rows.map(x => r2(x.v)), backgroundColor: rows.map(x => x.color), borderColor: surface, borderWidth: 2}]},
      options: {maintainAspectRatio: false, cutout: "62%", plugins: {legend: {position: "right", labels: {color: ink, boxWidth: 10, boxHeight: 10, usePointStyle: true}}, tooltip: {...tt, callbacks: {label: c => ` ${c.label}: ${money(c.parsed)}`}}}}}));
  if ($("#chCat")) donut($("#chCat"), catRoots(w).map(c => ({name: c.name, color: c.color || "#5d6b7a", v: sumAmount(inCat(w, done, c.id))})).filter(x => x.v > 0).sort((a, b) => b.v - a.v));
  if ($("#chGrp")){ const ap = counted(inPeriod(p, aportes())); donut($("#chGrp"), GROUPS.map(g => ({name: `${g.name} (ideal ${groupPcts(w)[g.id]}%)`, color: g.color, v: g.id === "inv" ? sumAmount(ap) : sumAmount(inGroup(w, done, g.id))})).filter(x => x.v > 0)); }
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
    if (limTotal(w) && f) sets.push({type: "line", label: "Meta de gastos", data: ps.map(() => limTotal(w) * f), borderColor: cssVar("--warn"), borderDash: [5, 4], pointRadius: 0, borderWidth: 2, stack: "b"});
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
      <label class="f">Tipo<select class="inp" id="s-type" ${ro}>${Object.entries(TYPE_LABEL).map(([k, v]) => `<option value="${k}" ${w.type === k ? "selected" : ""}>${v}</option>`).join("")}</select></label>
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
      ${w.type !== "individual" && Store.canWrite && ms.length < 12 ? `<div class="row"><input class="inp" id="newMember" placeholder="Ex.: ${pnum(ms.length + 1)}" maxlength="24"><button class="btn" data-act="addmember">Adicionar</button></div>` : ""}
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
    <section class="card" id="renda"><h2>Renda e mês financeiro</h2>
      <div class="sub">As metas são percentuais da renda, então sem esse número elas não têm base. Se o salário cai no dia 5, ajuste o dia de início do mês para 5.</div>
      ${ms.map(m => `<label class="f">Renda mensal${ms.length > 1 ? " de " + esc(m.name) : ""} (R$)<input class="inp num" inputmode="decimal" data-minc="${esc(m.id)}" value="${esc(fmtInput(m.income || ""))}" placeholder="Ex.: 5.000,00" ${ro}></label>`).join("")}
      ${ms.length > 1 ? `<div class="kv sub"><span>Renda total da carteira</span><b class="num">${money(rendaTotal(w))}</b></div>` : ""}
      <label class="f">O mês financeiro começa no dia<select class="inp" id="s-start" ${ro}>${Array.from({length: 28}, (_, i) => `<option ${(+w.monthStart || 1) === i + 1 ? "selected" : ""}>${i + 1}</option>`).join("")}</select></label>
    </section>
    ${ruleSettingsHTML(w, ro)}
    ${catTreeSettingsHTML(w, ro)}
    <section class="card"><h2>Recorrentes</h2>
      ${S.recurring.length ? `<div class="list">${S.recurring.map(r => { const inc = r.kind === "income", c = inc ? incCatById(r.cat) : catById(w, r.cat);
        return `<div class="item" style="cursor:default"><span class="dot" style="background:${esc(c.color)}"></span>
        <span class="grow"><div class="item-title ellipsis">${esc(r.desc || c.name)}</div><div class="sub">${inc ? "Receita · " : r.kind === "aporte" ? "Aporte · " : r.bill ? "Conta a pagar · " : ""}${FREQ_LABEL[r.freq] || ""} desde ${shortDate(r.start)}${isMulti(w) ? ` · ${esc(mName(w, inc ? r.receivedBy : r.paidBy))}` : ""}</div></span>
        <span class="item-amt num ${inc ? "pos" : r.kind === "aporte" ? "c-inv" : ""}">${money(r.amount)}</span>${Store.canWrite ? `<button class="btn sm danger" data-act="rmrec" data-id="${esc(r.id)}">Parar</button>` : ""}</div>`; }).join("")}</div>`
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

/* ================= V06: ajustes da regra e da árvore de categorias ================= */
function ruleSettingsHTML(w, ro){
  const gp = groupPcts(w), sum = GROUPS.reduce((a, g) => a + (+gp[g.id] || 0), 0), renda = rendaTotal(w);
  return `<section class="card" id="regra"><div class="card-head"><h2>Regra 50/30/20</h2>${Math.abs(sum - 100) > .01 ? `<span class="pill bad">soma ${r2(sum)}%</span>` : `<span class="pill">soma 100%</span>`}</div>
    <div class="sub">Divide a renda em três partes. O padrão é 50% para Necessidades, 30% para Desejos e 20% para Reserva e investimento; ajuste se quiser.</div>
    ${GROUPS.map(g => `<div class="cat-row" style="grid-template-columns:auto 1fr 80px 110px"><span class="dot" style="background:${g.color}"></span><b>${g.name}</b>
      <input class="inp num" inputmode="decimal" data-gpct="${g.id}" value="${esc(fmtInput(gp[g.id]))}" ${ro} aria-label="% de ${g.name}">
      <span class="sub num" style="text-align:right">${renda ? money(renda * (+gp[g.id] || 0) / 100) : "–"}</span></div>`).join("")}
    ${!renda ? `<div class="err">Informe a renda mensal acima para a regra ter base.</div>` : ""}
    ${Math.abs(sum - 100) > .01 ? `<div class="err">Os três percentuais precisam somar 100%.</div>` : ""}
  </section>`;
}
function catTreeSettingsHTML(w, ro){
  const pct = budgetMode(w) === "percent";
  const metaVal = id => pct ? (w.budgetsPct || {})[id] : (w.budgets || {})[id];
  const row = (c, depth) => {
    const kids = catChildren(w, c.id), isRoot = depth === 0;
    return `<div class="tree-row${c.archived ? " archived" : ""}" style="--lvl:${depth}">
      ${isRoot ? `<input type="color" value="${esc(c.color || "#5d6b7a")}" data-ccolor="${esc(c.id)}" ${ro} aria-label="Cor de ${esc(c.name)}">` : `<span class="tree-tick" aria-hidden="true">└</span>`}
      <input class="inp" value="${esc(c.name)}" data-cname="${esc(c.id)}" ${ro} maxlength="30" aria-label="Nome da categoria">
      <input class="inp num" inputmode="decimal" placeholder="${pct ? "%" : "R$"}" value="${esc(fmtInput(metaVal(c.id) || ""))}" data-${pct ? "cpct" : "cbud"}="${esc(c.id)}" ${ro} aria-label="Meta opcional de ${esc(c.name)}" title="Meta opcional">
      ${Store.canWrite || kids.length ? `<span class="row" style="gap:4px">${kids.length ? `<button class="btn sm" data-act="cattoggle" data-id="${esc(c.id)}" aria-expanded="${S.openCats.has(c.id)}" title="Mostrar subcategorias">${S.openCats.has(c.id) ? "▾" : "▸"} ${catDescIds(w, c.id).size - 1}</button>` : ""}${Store.canWrite ? `${depth < MAX_CAT_DEPTH - 1 && !c.archived ? `<button class="btn sm" data-act="addsub" data-id="${esc(c.id)}" title="Adicionar subcategoria">+ Sub</button>` : ""}<button class="btn sm danger" data-act="rmcat" data-id="${esc(c.id)}" title="${c.archived ? "Reativar" : "Remover ou arquivar"}">${c.archived ? "↺" : "✕"}</button>` : ""}</span>` : ""}
      ${isRoot && Store.canWrite ? `<select class="inp tree-grp" data-cgroup="${esc(c.id)}" aria-label="Grupo de ${esc(c.name)}">${GROUPS.map(g => `<option value="${g.id}" ${(c.group || DEFAULT_GROUP[c.id] || "des") === g.id ? "selected" : ""}>${g.name}</option>`).join("")}</select>` : ""}
    </div>${S.openCats.has(c.id) ? kids.map(k => row(k, depth + 1)).join("") : ""}`;
  };
  return `<section class="card" id="categorias"><div class="card-head"><h2>Categorias e subcategorias</h2></div>
    <div class="sub">Organize em até ${MAX_CAT_DEPTH} níveis, por exemplo Transporte › Carro › Combustível. Toque em <b>▸</b> para abrir as subcategorias e em <b>+ Sub</b> para criar uma nova. Uma categoria com lançamentos é arquivada em vez de apagada.</div>
    <label class="f">Metas opcionais por categoria em<div class="seg"><button class="${pct ? "on" : ""}" data-act="bmode" data-v="percent" ${ro}>% da renda</button><button class="${!pct ? "on" : ""}" data-act="bmode" data-v="valor" ${ro}>Valor (R$)</button></div></label>
    ${!pct ? `<label class="f">Limite mensal total (R$)<input class="inp num" id="s-budget" inputmode="decimal" placeholder="Sem limite" value="${esc(fmtInput(w.budgetTotal || ""))}" ${ro}></label>` : ""}
    ${GROUPS.map(g => `<div class="tree-group"><div class="row"><span class="dot" style="background:${g.color}"></span><b>${g.name}</b><span class="sub">${groupPcts(w)[g.id]}%${g.id === "inv" ? " · usadas no tipo Aporte" : ""}</span></div>
      ${catRoots(w).filter(c => (c.group || DEFAULT_GROUP[c.id] || "des") === g.id).map(c => row(c, 0)).join("") || `<div class="sub">Nenhuma categoria.</div>`}
      ${Store.canWrite ? `<div class="row"><input class="inp" id="newCat-${g.id}" placeholder="Nova categoria em ${g.name}" maxlength="30"><button class="btn" data-act="addcat" data-g="${g.id}">Adicionar</button></div>` : ""}</div>`).join("")}
  </section>`;
}
