/* Meio a Meio com Razão — js/formularios.js
   Folhas (modais): novo lançamento/acerto, carteiras, nova carteira; gravação dos ajustes e exportação Excel. */
"use strict";

/* ================= folhas (modais) ================= */
function openSheet(html){ $("#sheet").innerHTML = html; $("#scrim").hidden = false; const f = $("#sheet").querySelector("[autofocus]"); if (f) setTimeout(() => f.focus(), 30); }
function closeSheet(){ $("#scrim").hidden = true; $("#sheet").innerHTML = ""; F = null; if (S.pendingRender) render(); }

let F = null; // formulário em edição
function newForm(kind, extra){
  const w = W(), me = meId(w);
  return Object.assign({kind, id: null, amount: "", desc: "", cat: cats(w)[0].id, date: today(), paidBy: me,
    splitMode: isMulti(w) ? (w.defaultSplit === "ratio" ? "ratio" : "equal") : "solo", custom: {}, freq: "none",
    from: me, to: activeMembers(w).find(m => m.id !== me)?.id, error: ""}, extra || {});
}
function formShares(w){
  const act = activeMembers(w);
  if (!isMulti(w)) return {[act[0].id]: 100};
  if (F.splitMode === "equal") return equalShares(w);
  if (F.splitMode === "ratio") return ratioShares(w);
  const o = {}; act.forEach(m => o[m.id] = parseFloat(String(F.custom[m.id] ?? 0).replace(",", ".")) || 0); return o;
}
function expenseSheetHTML(){
  const w = W(), ms = activeMembers(w), multi = isMulti(w);
  const amt = parseMoney(F.amount);
  let h = `<div class="sheet-head"><h2>${F.id ? "Editar lançamento" : "Novo lançamento"}</h2><button class="icon-btn" data-act="close" aria-label="Fechar">✕</button></div>`;
  if (multi && !F.id) h += `<div class="seg"><button class="${F.kind === "expense" ? "on" : ""}" data-act="fkind" data-v="expense">Despesa</button><button class="${F.kind === "settle" ? "on" : ""}" data-act="fkind" data-v="settle">Acerto entre pessoas</button></div>`;
  h += `<input class="inp amount num" id="f-amount" inputmode="decimal" placeholder="R$ 0,00" value="${esc(F.amount)}" autofocus aria-label="Valor">`;
  if (F.kind === "settle"){
    h += `<label class="f">Quem pagou<div class="chips">${ms.map(m => `<button class="chip ${F.from === m.id ? "on" : ""}" data-act="ffrom" data-v="${esc(m.id)}"><span class="dot" style="background:${esc(m.color)}"></span>${esc(m.name)}</button>`).join("")}</div></label>
      <label class="f">Para quem<div class="chips">${ms.map(m => `<button class="chip ${F.to === m.id ? "on" : ""}" data-act="fto" data-v="${esc(m.id)}"><span class="dot" style="background:${esc(m.color)}"></span>${esc(m.name)}</button>`).join("")}</div></label>
      <div class="grid2"><label class="f">Data<input class="inp" type="date" id="f-date" value="${esc(F.date)}"></label><label class="f">Observação<input class="inp" id="f-desc" value="${esc(F.desc)}" placeholder="Pix, dinheiro…" maxlength="60"></label></div>`;
  } else {
    h += `<label class="f">Descrição<input class="inp" id="f-desc" value="${esc(F.desc)}" placeholder="Ex.: Feira do sábado" maxlength="60"></label>
      <label class="f">Categoria<div class="chips">${cats(w).map(c => `<button class="chip ${F.cat === c.id ? "on" : ""}" data-act="fcat" data-v="${esc(c.id)}"><span class="dot" style="background:${esc(c.color)}"></span>${esc(c.name)}</button>`).join("")}</div></label>
      <div class="grid2"><label class="f">Data<input class="inp" type="date" id="f-date" value="${esc(F.date)}"></label>
      ${!F.id || F.freq !== "none" ? `<label class="f">Repetir<select class="inp" id="f-freq" ${F.id ? "disabled" : ""}>${Object.entries(FREQ_LABEL).map(([k, v]) => `<option value="${k}" ${F.freq === k ? "selected" : ""}>${v}</option>`).join("")}</select></label>` : `<span></span>`}</div>`;
    if (multi){
      h += `<label class="f">Pago por<div class="chips">${ms.map(m => `<button class="chip ${F.paidBy === m.id ? "on" : ""}" data-act="fpaid" data-v="${esc(m.id)}"><span class="dot" style="background:${esc(m.color)}"></span>${esc(m.name)}</button>`).join("")}</div></label>
        <label class="f">Divisão<div class="seg"><button class="${F.splitMode === "equal" ? "on" : ""}" data-act="fsplit" data-v="equal">Igual</button><button class="${F.splitMode === "ratio" ? "on" : ""}" data-act="fsplit" data-v="ratio">Razão ${esc(ratioLabel(w))}</button><button class="${F.splitMode === "custom" ? "on" : ""}" data-act="fsplit" data-v="custom">Personalizada</button></div></label>`;
      const sh = formShares(w);
      if (F.splitMode === "custom"){
        const sum = Object.values(sh).reduce((a, b) => a + b, 0);
        h += `<div class="list">${ms.map(m => `<div class="row" style="padding:4px 0"><span class="dot" style="background:${esc(m.color)}"></span><span class="grow">${esc(m.name)}</span>
          <input class="inp num" style="width:84px;padding:6px 8px" inputmode="decimal" data-fcustom="${esc(m.id)}" value="${esc(F.custom[m.id] ?? "")}" placeholder="0" aria-label="% de ${esc(m.name)}"><span class="sub">%</span>
          <span class="sub num" style="width:86px;text-align:right" data-prev="${esc(m.id)}">${amt > 0 ? money(amt * (sh[m.id] || 0) / 100) : ""}</span></div>`).join("")}</div>
          <div class="sub" id="f-sum">Soma: <b class="${Math.abs(sum - 100) < .01 ? "" : "err"}">${r2(sum).toString().replace(".", ",")}%</b> (precisa dar 100%)</div>`;
      } else if (amt > 0){
        h += `<div class="sub num" id="f-preview">${ms.map(m => `${esc(m.name)} ${money(amt * (sh[m.id] || 0) / 100)}`).join(" · ")}</div>`;
      }
    }
  }
  if (F.error) h += `<div class="err">${esc(F.error)}</div>`;
  h += `<div class="row" style="justify-content:space-between">${F.id ? `<button class="btn danger" data-act="fdelete">Excluir</button>` : "<span></span>"}<button class="btn primary" data-act="fsave">${F.id ? "Salvar alterações" : "Salvar"}</button></div>`;
  return h;
}
function rerenderSheet(){ if (!F) return; const a = document.activeElement?.id; $("#sheet").innerHTML = expenseSheetHTML(); if (a && $("#" + a)) { const el = $("#" + a); el.focus(); if (el.setSelectionRange && el.type !== "date") try { el.setSelectionRange(el.value.length, el.value.length); } catch(e) {} } }
function updatePreview(){
  const w = W(); if (!F || F.kind !== "expense" || !isMulti(w)) return;
  const amt = parseMoney(F.amount), sh = formShares(w), ms = activeMembers(w);
  const pv = $("#f-preview");
  if (F.splitMode !== "custom"){ if (pv) pv.innerHTML = amt > 0 ? ms.map(m => `${esc(m.name)} ${money(amt * (sh[m.id] || 0) / 100)}`).join(" · ") : ""; else if (amt > 0) rerenderSheet(); return; }
  ms.forEach(m => { const el = document.querySelector(`[data-prev="${CSS.escape(m.id)}"]`); if (el) el.textContent = amt > 0 ? money(amt * (sh[m.id] || 0) / 100) : ""; });
  const sum = Object.values(sh).reduce((a, b) => a + b, 0), s = $("#f-sum");
  if (s) s.innerHTML = `Soma: <b class="${Math.abs(sum - 100) < .01 ? "" : "err"}">${r2(sum).toString().replace(".", ",")}%</b> (precisa dar 100%)`;
}
async function saveForm(){
  const w = W(), base = wpath(w), amt = parseMoney(F.amount);
  if (!(amt > 0)){ F.error = "Informe um valor maior que zero."; return rerenderSheet(); }
  if (!F.date){ F.error = "Escolha a data."; return rerenderSheet(); }
  let doc;
  if (F.kind === "settle"){
    if (!F.from || !F.to || F.from === F.to){ F.error = "Escolha duas pessoas diferentes."; return rerenderSheet(); }
    doc = {kind: "settle", from: F.from, to: F.to, amount: amt, date: F.date, desc: F.desc.trim(), createdAt: F.createdAt || Date.now()};
  } else {
    const shares = formShares(w), sum = Object.values(shares).reduce((a, b) => a + b, 0);
    if (Math.abs(sum - 100) > .01){ F.error = "A divisão personalizada precisa somar 100%."; return rerenderSheet(); }
    doc = {kind: "expense", desc: F.desc.trim(), amount: amt, cat: F.cat, date: F.date, paidBy: isMulti(w) ? F.paidBy : activeMembers(w)[0].id,
      splitMode: isMulti(w) ? F.splitMode : "solo", shares, createdAt: F.createdAt || Date.now()};
    if (F.recurringId) doc.recurringId = F.recurringId;
  }
  const isNewRec = doc.kind === "expense" && !F.id && F.freq !== "none";
  const ok = isNewRec ? await Store.set(`${base}/recurring/${uid()}`, {...doc, freq: F.freq, start: F.date, generatedUntil: null})
    : await Store.set(`${base}/expenses/${F.id || uid()}`, doc);
  if (!ok) return;
  const cat = doc.cat, freqUsed = F.freq; closeSheet();
  if (doc.kind === "expense"){
    setTimeout(() => {
      const p = period(w, 0); if (doc.date < p.start || doc.date > p.end || doc.date > today()) return toast(isNewRec ? `Recorrente criada (${(FREQ_LABEL[freqUsed] || "repete").toLowerCase()}).` : "Lançamento salvo.");
      const done = inPeriod(p, spends()).filter(e => e.date <= today());
      const lim = +(w.budgets || {})[cat] || 0, sp = sumConsumption(done.filter(e => e.cat === cat));
      const tl = +w.budgetTotal || 0, tot = sumConsumption(done);
      if (lim && sp >= lim) toast(`Atenção: ${catById(w, cat).name} estourou o limite (${money(sp)} de ${money(lim)}).`, "bad");
      else if (tl && tot >= tl) toast(`Atenção: o orçamento do mês estourou (${money(tot)} de ${money(tl)}).`, "bad");
      else if (lim && sp >= lim * .8) toast(`${catById(w, cat).name} já usou ${Math.round(sp / lim * 100)}% do limite.`, "warn");
      else if (tl && tot >= tl * .8) toast(`Vocês já usaram ${Math.round(tot / tl * 100)}% do orçamento do mês.`, "warn");
      else toast("Lançamento salvo.");
    }, 350);
  } else toast("Acerto registrado.");
}

function walletsSheetHTML(){
  return `<div class="sheet-head"><h2>Suas carteiras</h2><button class="icon-btn" data-act="close" aria-label="Fechar">✕</button></div>
    <div class="list">${wallets().map(w => `<button class="item" data-act="pickwallet" data-id="${esc(w.id)}">
      <span class="avatar" style="background:${esc(w.members?.[0]?.color || "#0e7c66")}">${esc((w.name || "?").slice(0, 1).toUpperCase())}</span>
      <span class="grow"><div class="item-title">${esc(w.name)}</div><div class="sub">${TYPE_LABEL[w.type] || ""}${w.private ? " · privada" : ""} · ${activeMembers(w).map(m => esc(m.name)).join(", ")}</div></span>
      ${w.id === S.wid ? `<span class="pill">atual</span>` : ""}</button>`).join("")}</div>
    ${Store.canWrite ? `<button class="btn primary" data-act="newwallet">Nova carteira</button>` : ""}`;
}
let NW = null;
function newWalletSheetHTML(){
  const n = NW.type === "individual" ? 1 : NW.type === "casal" ? 2 : Math.max(3, NW.names.length);
  while (NW.names.length < n) NW.names.push(""); NW.names.length = n;
  return `<div class="sheet-head"><h2>Nova carteira</h2><button class="icon-btn" data-act="close" aria-label="Fechar">✕</button></div>
    <div class="seg">${Object.entries(TYPE_LABEL).map(([k, v]) => `<button class="${NW.type === k ? "on" : ""}" data-act="nwtype" data-v="${k}">${v}</button>`).join("")}</div>
    <label class="f">Nome da carteira<input class="inp" id="nw-name" value="${esc(NW.name)}" maxlength="40" placeholder="${NW.type === "grupo" ? "Ex.: República da Rua 7" : NW.type === "casal" ? "Ex.: Casa Célio & Ana" : "Ex.: Minhas contas"}" autofocus></label>
    <label class="f">${NW.type === "individual" ? "Seu nome" : "Pessoas"}${NW.names.map((x, i) => `<input class="inp" data-nwname="${i}" value="${esc(x)}" maxlength="24" placeholder="${i === 0 ? "Você" : "Pessoa " + (i + 1)}">`).join("")}</label>
    ${NW.type === "grupo" && n < 12 ? `<button class="btn sm" data-act="nwmore">+ mais uma pessoa</button>` : ""}
    ${Store.mode === "cloud" && Store.uid ? `<label class="row" style="font-size:14px"><input type="checkbox" id="nw-priv" ${NW.priv ? "checked" : ""}> <span>Privada: só eu vejo esta carteira</span></label>` : ""}
    ${NW.error ? `<div class="err">${esc(NW.error)}</div>` : ""}
    <button class="btn primary" data-act="nwsave">Criar carteira</button>`;
}
async function createWallet(){
  const names = NW.names.map(s => s.trim()).filter(Boolean);
  if (!NW.name.trim()){ NW.error = "Dê um nome à carteira."; return openSheet(newWalletSheetHTML()); }
  if (!names.length || (NW.type !== "individual" && names.length < 2)){ NW.error = NW.type === "individual" ? "Informe seu nome." : "Informe pelo menos duas pessoas."; return openSheet(newWalletSheetHTML()); }
  const id = uid(), base = NW.priv && Store.uid ? `data/users/${Store.uid}` : "wallets";
  const w = {name: NW.name.trim(), type: NW.type, monthStart: 1, defaultSplit: "equal", budgetTotal: 0, budgets: {},
    members: names.map((n, i) => ({id: uid(), name: n, color: MEMBER_COLORS[i % MEMBER_COLORS.length], weight: 1})),
    categories: DEFAULT_CATS, createdAt: Date.now()};
  if (!(await Store.set(`${base}/${id}`, w))) return;
  S.wid = id; lsSet("mam-wallet", id); lsSet(`mam-me-${id}`, w.members[0].id);
  closeSheet(); S.tab = "inicio"; location.hash = "inicio"; afterWallets(); toast("Carteira criada.");
}

/* ================= ajustes: gravação ================= */
async function saveWallet(patch){ const w = W(); if (!w || !Store.canWrite) return; await Store.upd(wpath(w), patch); }
function membersPatch(fn){ const w = W(); const members = (w.members || []).map(m => ({...m})); fn(members); return saveWallet({members}); }
function catsPatch(fn){ const w = W(); const categories = cats(w).map(c => ({...c})); fn(categories); return saveWallet({categories}); }

async function exportXlsx(){
  const w = W(); if (!window.XLSX) return toast("A biblioteca de planilhas não carregou. Recarregue a página.", "bad");
  const ms = w.members || [];
  const rows = [...S.expenses].sort((a, b) => a.date.localeCompare(b.date)).map(e => {
    if (e.kind === "settle") return {"Data": e.date, "Tipo": "Acerto", "Descrição": e.desc || `${mName(w, e.from)} pagou ${mName(w, e.to)}`, "Categoria": "", "Valor": +e.amount, "Pago por": mName(w, e.from), "Recebido por": mName(w, e.to), "Divisão": ""};
    const r = {"Data": e.date, "Tipo": e.date > today() ? "Agendada" : "Despesa", "Descrição": e.desc || catById(w, e.cat).name, "Categoria": catById(w, e.cat).name, "Valor": +e.amount, "Pago por": mName(w, e.paidBy), "Recebido por": "",
      "Divisão": {equal: "Igual", ratio: "Por razão", custom: "Personalizada", solo: "Individual"}[e.splitMode] || ""};
    ms.forEach(m => r[`Parte ${m.name}`] = r2((+e.amount || 0) * ((e.shares || {})[m.id] || 0) / 100));
    return r;
  });
  const wb = XLSX.utils.book_new();
  const ws1 = XLSX.utils.json_to_sheet(rows.length ? rows : [{"Data": "", "Descrição": "Sem lançamentos"}]);
  ws1["!cols"] = Object.keys(rows[0] || {a: 1}).map(k => ({wch: Math.max(10, k.length + 2)}));
  XLSX.utils.book_append_sheet(wb, ws1, "Lançamentos");
  const net = balances(w);
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(ms.map(m => ({"Pessoa": m.name, "Peso": +m.weight || 1, "Saldo (+ recebe / − deve)": r2(net[m.id])}))), "Saldos");
  const ps = []; for (let k = 11; k >= 0; k--) ps.push(period(w, -k));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(ps.map(p => { const l = inPeriod(p, spends()); const o = {"Período": p.label, "Início": p.start, "Fim": p.end, "Total": r2(sumConsumption(l))}; ms.forEach(m => o[m.name] = r2(sumConsumption(l, m.id))); return o; })), "Resumo mensal");
  const buf = XLSX.write(wb, {type: "array", bookType: "xlsx"});
  const filename = `meio-a-meio-${(w.name || "carteira").normalize("NFD").replace(/[^\w]+/g, "-").toLowerCase()}-${today()}.xlsx`;
  let dl = null; try { if (window.claude?.use) dl = await claude.use("downloads"); } catch(e) {}
  if (dl){
    try { await dl.save({filename, data: new Uint8Array(buf)}); toast("Planilha baixada."); }
    catch(e){ if (e?.code !== "declined") toast("Não foi possível baixar a planilha aqui.", "bad"); }
  } else {
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([buf], {type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"})); a.download = filename; a.click();
  }
}
