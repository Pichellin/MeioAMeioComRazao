/* Meio a Meio com Razão — js/formularios.js
   Folhas (modais): lançamento (despesa, receita, acerto, parcelado, conta a pagar, projeto), lançar por frase,
   carteiras, projeto; gravação dos ajustes e exportação Excel. */
"use strict";

/* ================= folhas (modais) ================= */
function openSheet(html){ $("#sheet").className = "sheet" + (F && html.includes('id="f-amount"') ? " k-" + F.kind : ""); $("#sheet").innerHTML = html; $("#scrim").hidden = false; const f = $("#sheet").querySelector("[autofocus]"); if (f) setTimeout(() => f.focus(), 30); }
function closeSheet(){ $("#scrim").hidden = true; $("#sheet").innerHTML = ""; $("#sheet").className = "sheet"; F = null; NW = null; if (S.pendingRender) render(); }

let F = null; // formulário em edição
function newForm(kind, extra){
  const w = W(), me = meId(w);
  return Object.assign({kind, id: null, amount: "", desc: "", note: "", cat: defaultCatFor(w, kind), incCat: "salario", date: today(), paidBy: me,
    splitMode: isMulti(w) ? (w.defaultSplit === "ratio" ? "ratio" : "equal") : "solo", custom: {}, freq: "none",
    pay: lsGet("mam-pay") || "", project: "", inst: 1, instMode: "total", bill: false, paid: false, newProj: null,
    phrase: "", phraseStatus: "", phraseBusy: false,
    from: me, to: activeMembers(w).find(m => m.id !== me)?.id, error: ""}, extra || {});
}
function formShares(w){
  const act = activeMembers(w);
  if (!isMulti(w)) return {[act[0].id]: 100};
  if (F.splitMode === "equal") return equalShares(w);
  if (F.splitMode === "ratio") return ratioShares(w);
  const o = {}; act.forEach(m => o[m.id] = parseFloat(String(F.custom[m.id] ?? 0).replace(",", ".")) || 0); return o;
}
/* Valores das parcelas: centavos que sobram vão para a primeira */
function installmentAmounts(total, n){
  const cents = Math.round(total * 100), base = Math.floor(cents / n), rest = cents - base * n;
  return Array.from({length: n}, (_, i) => (base + (i === 0 ? rest : 0)) / 100);
}
const chipsHTML = (act, items, sel) => `<div class="chips">${items.map(x => `<button class="chip ${sel === x.id ? "on" : ""}" data-act="${act}" data-v="${esc(x.id)}">${x.color ? `<span class="dot" style="background:${esc(x.color)}"></span>` : ""}${esc(x.name)}</button>`).join("")}</div>`;

/* Seletor em árvore: linha das categorias raiz (por grupo) e, abaixo, as subcategorias do item escolhido, nível a nível */
function catPickerHTML(w, groups){
  const chain = catChain(w, F.cat).map(c => c.id);
  const chip = (c, on) => `<button class="chip ${on ? "on" : ""}" data-act="fcat" data-v="${esc(c.id)}">${c.parent ? "" : `<span class="dot" style="background:${esc(c.color || "#5d6b7a")}"></span>`}${esc(c.name)}</button>`;
  let h = groups.map(g => { const roots = rootsOfGroup(w, g); if (!roots.length) return "";
    return `${groups.length > 1 ? `<div class="pick-grp">${groupById(g).name} · ${groupPcts(w)[g]}%</div>` : ""}<div class="chips">${roots.map(c => chip(c, chain[0] === c.id)).join("")}</div>`; }).join("");
  for (let i = 0; i < chain.length; i++){
    const kids = catChildren(w, chain[i]).filter(c => !c.archived); if (!kids.length) break;
    h += `<div class="subpick" style="--lvl:${i + 1}"><span class="sub">${esc(catRaw(w, chain[i]).name)} ›</span><div class="chips">${kids.map(c => chip(c, chain[i + 1] === c.id)).join("")}</div></div>`;
  }
  return `<div class="picker">${h}</div>`;
}
function expenseSheetHTML(){
  const w = W(), ms = activeMembers(w), multi = isMulti(w);
  const amt = parseMoney(F.amount), editing = !!F.id, k = F.kind;
  let h = `<div class="sheet-head"><h2>${editing ? "Editar lançamento" : "Novo lançamento"}</h2><button class="icon-btn" data-act="close" aria-label="Fechar">✕</button></div>`;
  if (!editing){
    h += `<div class="seg"><button class="${k === "expense" ? "on" : ""}" data-act="fkind" data-v="expense">Despesa</button><button class="${k === "income" ? "on" : ""}" data-act="fkind" data-v="income">Receita</button><button class="${k === "aporte" ? "on" : ""}" data-act="fkind" data-v="aporte">Aporte</button>${multi ? `<button class="${k === "settle" ? "on" : ""}" data-act="fkind" data-v="settle">Acerto</button>` : ""}</div>`;
    const ph = k === "income" ? "Ex.: salário 5.000 Pessoa 01 dia 5" : k === "aporte" ? "Ex.: guardei 500 na reserva de emergência" : k === "settle" ? "Ex.: acerto 150 Pessoa 02 pagou Pessoa 01" : multi ? "Ex.: mercado 230 pix Pessoa 02 pagou 60:40" : "Ex.: tv 2.500 em 10x no crédito";
    h += `<div class="phrase"><label class="f" for="f-phrase">Descreva ${k === "income" ? "a receita" : k === "settle" ? "o acerto" : k === "aporte" ? "o aporte" : "a despesa"} do seu jeito e toque em Preencher</label>
      <div class="row"><input class="inp" id="f-phrase" value="${esc(F.phrase)}" placeholder="${ph}" maxlength="200">
      <button class="btn" data-act="phrase" ${F.phraseBusy ? "disabled" : ""}>${F.phraseBusy ? "Lendo…" : SAMPLE_READY ? "Preencher com IA" : "Preencher"}</button></div>
      ${F.phraseStatus ? `<div class="hint">${esc(F.phraseStatus)}</div>` : ""}</div>`;
  }
  if (F.installment) h += `<div class="pill muted" style="align-self:flex-start">Parcela ${F.installment.n} de ${F.installment.of}</div>`;
  h += `<input class="inp amount num" id="f-amount" inputmode="decimal" placeholder="R$ 0,00" value="${esc(F.amount)}" ${editing ? "" : "autofocus"} aria-label="Valor">`;
  if (k === "settle"){
    h += `<label class="f">Quem pagou${chipsHTML("ffrom", ms, F.from)}</label><label class="f">Para quem${chipsHTML("fto", ms, F.to)}</label>
      <div class="grid2"><label class="f">Data<input class="inp" type="date" id="f-date" value="${esc(F.date)}"></label><label class="f">Observação<input class="inp" id="f-desc" value="${esc(F.desc)}" placeholder="Pix, dinheiro…" maxlength="60"></label></div>`;
  } else if (k === "aporte"){
    h += `<label class="f">Item - Produto<input class="inp" id="f-desc" value="${esc(F.desc)}" placeholder="Ex.: Reserva do mês, CDB 110%" maxlength="60"></label>
      <label class="f">Descritivo<textarea class="inp" id="f-note" rows="2" maxlength="300" placeholder="Ex.: Aplicado no banco X, resgate em 2027">${esc(F.note)}</textarea></label>
      <div class="f"><span>Destino (20% Reserva e investimento)</span>${catPickerHTML(w, ["inv"])}</div>
      <div class="grid2"><label class="f">Data<input class="inp" type="date" id="f-date" value="${esc(F.date)}"></label>
      ${!editing ? `<label class="f">Repetir<select class="inp" id="f-freq">${Object.entries(FREQ_LABEL).map(([kk, v]) => `<option value="${kk}" ${F.freq === kk ? "selected" : ""}>${v}</option>`).join("")}</select></label>` : "<span></span>"}</div>
      ${multi ? `<label class="f">Quem aportou${chipsHTML("fpaid", ms, F.paidBy)}</label>` : ""}
      <div class="hint">Aporte é dinheiro guardado ou investido: conta para a meta de 20%, sai do saldo em conta e não entra como despesa.</div>`;
  } else if (k === "income"){
    h += `<label class="f">Item - Produto<input class="inp" id="f-desc" value="${esc(F.desc)}" placeholder="Ex.: Salário, Freela, Reembolso" maxlength="60"></label>
      <label class="f">Descritivo<textarea class="inp" id="f-note" rows="2" maxlength="300" placeholder="${k === "income" ? "Ex.: Salário de novembro, já com descontos" : "Ex.: Compra do mês no atacado, dividida com Pessoa 02"}">${esc(F.note)}</textarea></label>
      <label class="f">Tipo de receita${chipsHTML("fincat", INCOME_CATS, F.incCat)}</label>
      <div class="grid2"><label class="f">Data<input class="inp" type="date" id="f-date" value="${esc(F.date)}"></label>
      ${!editing ? `<label class="f">Repetir<select class="inp" id="f-freq">${Object.entries(FREQ_LABEL).map(([kk, v]) => `<option value="${kk}" ${F.freq === kk ? "selected" : ""}>${v}</option>`).join("")}</select></label>` : "<span></span>"}</div>
      ${multi ? `<label class="f">Recebido por${chipsHTML("fpaid", ms, F.paidBy)}</label>` : ""}`;
  } else {
    const canInst = !editing && F.freq === "none" && !F.bill;
    h += `<label class="f">Item - Produto<input class="inp" id="f-desc" value="${esc(F.desc)}" placeholder="Ex.: Arroz 5 kg, Conta de luz" maxlength="60"></label>
      <label class="f">Descritivo<textarea class="inp" id="f-note" rows="2" maxlength="300" placeholder="${k === "income" ? "Ex.: Salário de novembro, já com descontos" : "Ex.: Compra do mês no atacado, dividida com Pessoa 02"}">${esc(F.note)}</textarea></label>
      <div class="f"><span>Categoria</span>${catPickerHTML(w, ["nec", "des"])}</div>
      <div class="grid2"><label class="f">${F.bill && !F.paid ? "Vencimento" : canInst && F.inst > 1 ? "1ª parcela em" : "Data"}<input class="inp" type="date" id="f-date" value="${esc(F.date)}"></label>
      ${!editing ? `<label class="f">Repetir<select class="inp" id="f-freq" ${F.inst > 1 ? "disabled" : ""}>${Object.entries(FREQ_LABEL).map(([kk, v]) => `<option value="${kk}" ${F.freq === kk ? "selected" : ""}>${v}</option>`).join("")}</select></label>` : "<span></span>"}</div>
      <label class="f">Forma de pagamento${chipsHTML("fpay", PAY.map(p => ({...p, color: PAY_COLORS[p.id]})), F.pay)}</label>`;
    if (canInst){
      h += `<div class="grid2"><label class="f">Parcelas<select class="inp" id="f-inst">${Array.from({length: 48}, (_, i) => `<option value="${i + 1}" ${F.inst === i + 1 ? "selected" : ""}>${i === 0 ? "À vista" : (i + 1) + "×"}</option>`).join("")}</select></label>
        ${F.inst > 1 ? `<label class="f">O valor digitado é<div class="seg"><button class="${F.instMode === "total" ? "on" : ""}" data-act="finstmode" data-v="total">Total</button><button class="${F.instMode === "parcela" ? "on" : ""}" data-act="finstmode" data-v="parcela">Parcela</button></div></label>` : "<span></span>"}</div>`;
      if (F.inst > 1){
        // (V08) a prévia sempre existe (vazia sem valor) para ser atualizada no lugar, sem redesenhar a janela
        const total = F.instMode === "total" ? amt : r2(amt * F.inst), parts = amt > 0 ? installmentAmounts(total, F.inst) : [];
        h += `<div class="sub num" id="f-instprev">${amt > 0 ? `${F.inst}× de ${money(parts[F.inst - 1])}${parts[0] !== parts[F.inst - 1] ? ` (1ª ${money(parts[0])})` : ""} · total ${money(total)} · última em ${shortDate(addMonthsClamp(F.date, F.inst - 1))}` : ""}</div>`;
      }
    }
    if (!F.installment && F.inst <= 1){
      h += editing && F.bill ? `<label class="row check"><input type="checkbox" id="f-paidchk" ${F.paid ? "checked" : ""}> <span>Conta já foi paga</span></label>`
        : !editing ? `<label class="row check"><input type="checkbox" id="f-bill" ${F.bill ? "checked" : ""}> <span>É uma conta a pagar (ainda não paga)</span></label>` : "";
    }
    const projs = activeProjects(w).concat(F.project && !activeProjects(w).some(p => p.id === F.project) && projById(w, F.project) ? [projById(w, F.project)] : []);
    h += `<label class="f">Projeto<div class="chips"><button class="chip ${!F.project ? "on" : ""}" data-act="fproj" data-v="">Nenhum</button>
      ${projs.map(p => `<button class="chip ${F.project === p.id ? "on" : ""}" data-act="fproj" data-v="${esc(p.id)}"><span class="dot" style="background:${esc(p.color)}"></span>${esc(p.name)}</button>`).join("")}
      ${Store.canWrite ? (F.newProj === null ? `<button class="chip" data-act="fprojnew">+ Novo</button>` : "") : ""}</div>
      ${F.newProj !== null ? `<div class="row"><input class="inp" id="f-newproj" value="${esc(F.newProj)}" placeholder="Nome do projeto" maxlength="30"><button class="btn sm" data-act="fprojadd">Criar</button></div>` : ""}</label>`;
    if (multi){
      h += `<label class="f">Pago por${chipsHTML("fpaid", ms, F.paidBy)}</label>
        <label class="f">Divisão<div class="seg"><button class="${F.splitMode === "equal" ? "on" : ""}" data-act="fsplit" data-v="equal">Igual</button><button class="${F.splitMode === "ratio" ? "on" : ""}" data-act="fsplit" data-v="ratio">Razão ${esc(ratioLabel(w))}</button><button class="${F.splitMode === "custom" ? "on" : ""}" data-act="fsplit" data-v="custom">Personalizada</button></div></label>`;
      const sh = formShares(w), base = F.inst > 1 && amt > 0 ? installmentAmounts(F.instMode === "total" ? amt : amt * F.inst, F.inst)[F.inst - 1] : amt;
      if (F.splitMode === "custom"){
        const sum = Object.values(sh).reduce((a, b) => a + b, 0);
        h += `<div class="list">${ms.map(m => `<div class="row" style="padding:4px 0"><span class="dot" style="background:${esc(m.color)}"></span><span class="grow">${esc(m.name)}</span>
          <input class="inp num" style="width:84px;padding:6px 8px" inputmode="decimal" data-fcustom="${esc(m.id)}" value="${esc(F.custom[m.id] ?? "")}" placeholder="0" aria-label="% de ${esc(m.name)}"><span class="sub">%</span>
          <span class="sub num" style="width:86px;text-align:right" data-prev="${esc(m.id)}">${base > 0 ? money(base * (sh[m.id] || 0) / 100) : ""}</span></div>`).join("")}</div>
          <div class="sub" id="f-sum">Soma: <b class="${Math.abs(sum - 100) < .01 ? "" : "err"}">${r2(sum).toString().replace(".", ",")}%</b> (precisa dar 100%)</div>`;
      } else {
        h += `<div class="sub num" id="f-preview">${base > 0 ? `${F.inst > 1 ? "Por parcela: " : ""}${ms.map(m => `${esc(m.name)} ${money(base * (sh[m.id] || 0) / 100)}`).join(" · ")}` : ""}</div>`;
      }
    }
  }
  if (F.error) h += `<div class="err">${esc(F.error)}</div>`;
  h += `<div class="row" style="justify-content:space-between;flex-wrap:wrap">${editing ? `<div class="row" style="flex-wrap:wrap"><button class="btn danger" data-act="fdelete">${F.installment ? "Excluir esta parcela" : "Excluir"}</button>${F.installment ? `<button class="btn danger" data-act="fdelall">Excluir todas</button>` : ""}</div>` : "<span></span>"}<button class="btn primary" data-act="fsave">${editing ? "Salvar alterações" : "Salvar"}</button></div>`;
  return h;
}
function rerenderSheet(){ if (!F) return; const a = document.activeElement?.id; $("#sheet").className = "sheet k-" + F.kind; $("#sheet").innerHTML = expenseSheetHTML(); if (a && $("#" + a)) { const el = $("#" + a); el.focus(); if (el.setSelectionRange && el.type !== "date") try { el.setSelectionRange(el.value.length, el.value.length); } catch(e) {} } }
/* (V07) Atualiza só as prévias (parcelas, divisão) sem redesenhar a janela: redesenhar a cada tecla
   fechava o teclado no celular e podia perder o que foi digitado. */
function updatePreview(){
  if (!F || F.kind !== "expense") return;
  const tmp = document.createElement("div"); tmp.innerHTML = expenseSheetHTML();
  const sel = ["#f-instprev", "#f-preview", "#f-sum", "[data-prev]"];
  for (const q of sel){
    const olds = $("#sheet").querySelectorAll(q), news = tmp.querySelectorAll(q);
    if (olds.length === news.length) olds.forEach((o, i) => { if (o.innerHTML !== news[i].innerHTML) o.innerHTML = news[i].innerHTML; });
  }
}
/* (V07) Mostra o lançamento na hora, sem esperar a volta do banco; o snapshot seguinte confirma ou corrige */
function upsertLocal(id, doc){
  const i = S.expenses.findIndex(e => e.id === id), item = {...doc, id};
  S.expenses = i >= 0 ? S.expenses.map((e, k) => k === i ? item : e) : [...S.expenses, item];
}

async function saveForm(){
  const w = W(), base = wpath(w), amt = parseMoney(F.amount);
  if (!(amt > 0)){ F.error = "Informe um valor maior que zero."; return rerenderSheet(); }
  if (!F.date){ F.error = "Escolha a data."; return rerenderSheet(); }
  if (F.newProj !== null && F.newProj.trim()) await addProjectFromForm();
  const now = Date.now();
  let doc;
  if (F.kind === "settle"){
    if (!F.from || !F.to || F.from === F.to){ F.error = "Escolha duas pessoas diferentes."; return rerenderSheet(); }
    doc = {kind: "settle", from: F.from, to: F.to, amount: amt, date: F.date, desc: F.desc.trim(), createdAt: F.createdAt || now};
  } else if (F.kind === "aporte"){
    doc = {kind: "aporte", desc: F.desc.trim(), amount: amt, cat: F.cat, date: F.date, paidBy: isMulti(w) ? F.paidBy : activeMembers(w)[0].id, createdAt: F.createdAt || now};
    if (F.recurringId) doc.recurringId = F.recurringId;
  } else if (F.kind === "income"){
    doc = {kind: "income", desc: F.desc.trim(), amount: amt, cat: F.incCat, date: F.date, receivedBy: isMulti(w) ? F.paidBy : activeMembers(w)[0].id, createdAt: F.createdAt || now};
    if (F.recurringId) doc.recurringId = F.recurringId;
  } else {
    const shares = formShares(w), sum = Object.values(shares).reduce((a, b) => a + b, 0);
    if (Math.abs(sum - 100) > .01){ F.error = "A divisão personalizada precisa somar 100%."; return rerenderSheet(); }
    doc = {kind: "expense", desc: F.desc.trim(), amount: amt, cat: F.cat, date: F.date, paidBy: isMulti(w) ? F.paidBy : activeMembers(w)[0].id,
      splitMode: isMulti(w) ? F.splitMode : "solo", shares, createdAt: F.createdAt || now};
    if (F.pay) doc.pay = F.pay;
    if (F.project) doc.project = F.project;
    if (F.recurringId) doc.recurringId = F.recurringId;
    if (F.installment) doc.installment = F.installment;
    if (F.bill){ doc.bill = true; doc.paid = !!F.paid; doc.due = F.due || F.date; }
  }
  if (doc.kind !== "settle" && F.note.trim()) doc.note = F.note.trim();
  if (F.pay) lsSet("mam-pay", F.pay);
  const isNewRec = !F.id && F.kind !== "settle" && F.freq !== "none";
  const nInst = F.kind === "expense" && !F.id && !isNewRec && !F.bill ? F.inst : 1;
  let ok;
  if (isNewRec) ok = await Store.set(`${base}/recurring/${uid()}`, {...doc, freq: F.freq, start: F.date, generatedUntil: null});
  else if (nInst > 1){
    const total = F.instMode === "total" ? amt : r2(amt * nInst), parts = installmentAmounts(total, nInst), gid = uid(), d0 = doc.desc || catById(w, doc.cat).name;
    ok = true;
    for (let i = 0; i < nInst && ok; i++){
      const pdoc = {...doc, amount: parts[i], date: addMonthsClamp(F.date, i), desc: `${d0} (${i + 1}/${nInst})`, installment: {group: gid, n: i + 1, of: nInst}, createdAt: now + i};
      ok = await Store.set(`${base}/expenses/${gid}-${i + 1}`, pdoc); if (ok) upsertLocal(`${gid}-${i + 1}`, pdoc);
    }
  }
  else { const id = F.id || uid(); ok = await Store.set(`${base}/expenses/${id}`, doc); if (ok) upsertLocal(id, doc); }
  if (!ok){ F.error = "Não foi possível salvar agora. Confira a conexão e toque em Salvar de novo; nada do que você digitou foi perdido."; return rerenderSheet(); }
  S.loadedExp = true; render();
  const freqUsed = F.freq; closeSheet();
  if (doc.kind === "settle") return toast("Acerto registrado.");
  if (doc.kind === "aporte") return toast(isNewRec ? `Aporte recorrente criado (${FREQ_LABEL[freqUsed].toLowerCase()}).` : "Aporte registrado.");
  if (doc.kind === "income") return toast(isNewRec ? `Receita recorrente criada (${FREQ_LABEL[freqUsed].toLowerCase()}).` : "Receita registrada.");
  if (nInst > 1) return toast(`${nInst} parcelas lançadas.`);
  if (doc.bill && !doc.paid) return toast(isNewRec ? `Conta recorrente criada (${FREQ_LABEL[freqUsed].toLowerCase()}). Aparece em Contas a pagar.` : "Conta a pagar registrada.");
  const cat = doc.cat;
  setTimeout(() => {
    const p = period(w, 0, "mes"); if (doc.date < p.start || doc.date > p.end || doc.date > today()) return toast(isNewRec ? `Recorrente criada (${(FREQ_LABEL[freqUsed] || "repete").toLowerCase()}).` : "Lançamento salvo.");
    const done = counted(inPeriod(p, spends()));
    const g = catGroup(w, cat), gl = limGroup(w, g), gs = sumAmount(inGroup(w, done, g));
    if (gl && gs >= gl) return toast(`Atenção: ${groupById(g).name} passou da meta (${money(gs)} de ${money(gl)}).`, "bad");
    const rootId = catById(w, cat).rootId, lim = limCat(w, rootId), sp = sumAmount(inCat(w, done, rootId));
    const tl = limTotal(w), tot = sumConsumption(done);
    if (lim && sp >= lim) toast(`Atenção: ${catById(w, rootId).name} estourou o limite (${money(sp)} de ${money(lim)}).`, "bad");
    else if (tl && tot >= tl) toast(`Atenção: o orçamento do mês estourou (${money(tot)} de ${money(tl)}).`, "bad");
    else if (gl && gs >= gl * .8) toast(`${groupById(g).name} já usou ${Math.round(gs / gl * 100)}% da meta do mês.`, "warn");
    else if (lim && sp >= lim * .8) toast(`${catById(w, rootId).name} já usou ${Math.round(sp / lim * 100)}% do limite.`, "warn");
    else if (tl && tot >= tl * .8) toast(`Já foram ${Math.round(tot / tl * 100)}% do orçamento do mês.`, "warn");
    else toast(isNewRec ? `Recorrente criada (${(FREQ_LABEL[freqUsed] || "repete").toLowerCase()}).` : "Lançamento salvo.");
  }, 350);
}
async function addProjectFromForm(){
  const n = (F.newProj || "").trim(); if (!n) return;
  const id = uid(), color = MEMBER_COLORS[(projects(W()).length + 3) % MEMBER_COLORS.length];
  await saveWallet({projects: [...projects(W()).map(p => ({...p})), {id, name: n, color}]});
  F.project = id; F.newProj = null;
}
/* Conta paga direto do card do Início: a data do lançamento vira a data do pagamento */
async function markBillPaid(id, isVirtual){
  const w = W(), base = wpath(w);
  if (isVirtual){
    const b = billsDue().find(x => x.id === id); if (!b) return;
    const doc = {...b, paid: true, date: today()}; delete doc.virtualBill;
    if (await Store.set(`${base}/expenses/${id}`, doc)) toast("Conta marcada como paga.");
  } else {
    const e = S.expenses.find(x => x.id === id); if (!e) return;
    if (await Store.upd(`${base}/expenses/${id}`, {paid: true, date: today(), due: e.due || e.date})) toast("Conta marcada como paga.");
  }
}
function projectSheetHTML(id){
  const w = W(), pr = projById(w, id); if (!pr) return "";
  const l = counted(spends()).filter(e => e.project === id).sort((a, b) => b.date.localeCompare(a.date));
  const byCat = catRoots(w).map(c => ({c, v: sumAmount(inCat(w, l, c.id))})).filter(x => x.v > 0).sort((a, b) => b.v - a.v);
  const tot = sumAmount(l);
  return `<div class="sheet-head"><h2>${esc(pr.name)}</h2><button class="icon-btn" data-act="close" aria-label="Fechar">✕</button></div>
    <div class="card"><div class="sub">Total do projeto${pr.archived ? " (concluído)" : ""}</div><div class="big num">${money(tot)}</div>
      ${l.length ? `<div class="sub">${shortDate(l[l.length - 1].date)} a ${shortDate(l[0].date)} · ${l.length} lançamento${l.length === 1 ? "" : "s"}</div>` : ""}</div>
    ${byCat.length ? `<div class="card"><h2>Por categoria</h2>${byCat.map(x => `<div class="kv"><span class="row"><span class="dot" style="background:${esc(x.c.color)}"></span>${esc(x.c.name)}</span><span class="num">${money(x.v)} · ${Math.round(x.v / tot * 100)}%</span></div>`).join("")}</div>` : ""}
    ${isMulti(w) && l.length ? `<div class="card"><h2>Por pessoa</h2>${activeMembers(w).map(m => `<div class="kv"><span>${esc(m.name)}</span><span class="num sub">pagou ${money(sumAmount(l.filter(e => e.paidBy === m.id)))} · parte ${money(sumConsumption(l, m.id))}</span></div>`).join("")}</div>` : ""}
    <div class="card" style="padding-top:4px"><div class="list">${l.length ? l.map(e => itemHTML(w, e)).join("") : `<div class="empty">Nenhum lançamento com este projeto ainda.</div>`}</div></div>`;
}

/* ================= lançar por frase ================= */
let SAMPLE_READY = false, SAMPLE_OFF = false, samplePromise = null;
function getSample(){
  if (SAMPLE_OFF || Store.mode !== "cloud" || !(window.claude && typeof claude.use === "function")) return Promise.resolve(null);
  if (!samplePromise) samplePromise = Promise.race([claude.use("sample").catch(() => null), new Promise(r => setTimeout(() => r(null), 10000))]);
  return samplePromise;
}
function phrasePrompt(text){
  const w = W(), t = today();
  const ctx = {
    hoje: `${t} (${pd(t).toLocaleDateString("pt-BR", {weekday: "long"})})`,
    eu: mName(w, meId(w)),
    pessoas: activeMembers(w).map(m => ({id: m.id, nome: m.name})),
    categorias_despesa: cats(w).filter(c => !c.archived && catGroup(w, c.id) !== "inv").map(c => ({id: c.id, caminho: catById(w, c.id).path})),
    categorias_aporte: cats(w).filter(c => !c.archived && catGroup(w, c.id) === "inv").map(c => ({id: c.id, caminho: catById(w, c.id).path})),
    categorias_receita: INCOME_CATS.map(c => ({id: c.id, nome: c.name})),
    formas_pagamento: PAY.map(p => ({id: p.id, nome: p.name})),
    projetos: activeProjects(w).map(p => ({id: p.id, nome: p.name})),
    razao_padrao: isMulti(w) ? ratioLabel(w) : null
  };
  return `Você preenche um formulário de app brasileiro de despesas compartilhadas a partir de uma frase curta do usuário.
Contexto (use SOMENTE estes ids): ${JSON.stringify(ctx)}

Tipo escolhido na tela (use se a frase não disser outro): ${F.kind}
Frase do usuário: """${text.slice(0, 200)}"""

Responda só com um objeto JSON com estas chaves (use null quando a frase não disser):
{"kind":"expense"|"income"|"aporte"|"settle" (aporte = dinheiro guardado/investido),"amount":número (valor em reais; se for parcelado, o valor como dito),"desc":nome curto do item/produto em português sem valor nem nomes,"note":descritivo opcional com detalhes que a frase trouxer (loja, motivo) ou null,"cat":id da categoria MAIS ESPECÍFICA que couber (despesa, aporte ou receita conforme kind),"date":"AAAA-MM-DD","paidBy":id da pessoa que pagou (ou recebeu, se receita; "eu"/"paguei" = ${JSON.stringify(mName(w, meId(w)))}),"split":"equal"|"ratio"|"custom"|null,"custom":{id_pessoa: percentual}|null,"pay":id|null,"installments":inteiro|null,"amountIsInstallment":true se o valor dito é o de cada parcela,"project":id|null,"bill":true se for conta a pagar ainda não paga (ex.: "vence dia 10"),"from":id (acerto: quem pagou),"to":id (acerto: quem recebeu)}
Exemplo: {"kind":"expense","amount":230,"desc":"Mercado","note":null,"cat":"mercado","date":"${t}","paidBy":"...","split":"ratio","custom":null,"pay":"pix","installments":null,"amountIsInstallment":false,"project":null,"bill":false,"from":null,"to":null}`;
}
/* Leitor local (sem IA): números, "10x", "60:40", datas simples, nomes, formas de pagamento e palavras-chave de categoria */
/* (V06) palavras-chave das categorias agora ficam em DEFAULT_TREE (js/utils.js) */
function localParse(text){
  const w = W(), r = {}; let s = " " + norm(text) + " ";
  const take = re => { const m = s.match(re); if (m) s = s.replace(m[0], " "); return m; };
  let m;
  if ((m = take(/\b(\d{1,2})\s*(x|vezes)\b/))) r.installments = +m[1];
  if ((m = take(/\b(\d{1,3})\s*[:/]\s*(\d{1,3})(?:\s*[:/]\s*(\d{1,3}))?\b(?!\s*\/\d)/))){
    const parts = [m[1], m[2], m[3]].filter(Boolean).map(Number), ms = activeMembers(w);
    if (parts.length === ms.length){ const tot = parts.reduce((a, b) => a + b, 0); r.split = parts.map(x => Math.round(x)).join(":") === ratioLabel(w) ? "ratio" : "custom"; r.custom = Object.fromEntries(ms.map((x, i) => [x.id, parts[i] / tot * 100])); }
  }
  if (/meio a meio|metade|dividido igual|\bigual\b/.test(s)) r.split = "equal";
  if ((m = take(/\b(anteontem|ontem|hoje|amanha)\b/))) r.date = addDays(today(), {anteontem: -2, ontem: -1, hoje: 0, amanha: 1}[m[1]]);
  else if ((m = take(/\b(?:dia\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/))){ const y = m[3] ? (m[3].length === 2 ? "20" + m[3] : m[3]) : today().slice(0, 4); r.date = `${y}-${pad(m[2])}-${pad(m[1])}`; }
  else if ((m = take(/\b(?:vence|vencimento|venc)\s*(?:dia|em|no dia)?\s*(\d{1,2})\b/))){ const t = pd(today()); let d = new Date(t.getFullYear(), t.getMonth(), +m[1]); if (ds(d) < today()) d = new Date(t.getFullYear(), t.getMonth() + 1, +m[1]); r.date = ds(d); r.bill = true; }
  if (/\b(vence|vencimento|a pagar|boleto para pagar)\b/.test(s)) r.bill = true;
  if ((m = take(/(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?:\s*(reais|conto|pila))?/))) r.amount = parseMoney(m[1]);
  if (r.installments && /\b(cada|parcela de|de cada)\b/.test(s)) r.amountIsInstallment = true;
  for (const p of PAY){ const words = {pix: ["pix"], debito: ["debito"], credito: ["credito", "cartao"], dinheiro: ["dinheiro", "especie"], boleto: ["boleto"], outro: []}[p.id];
    const hit = words.find(x => s.includes(" " + x)); if (hit){ r.pay = p.id; s = s.replace(hit, " "); break; } }
  if (/\b(recebi|salario|receita|renda|freela|reembolso)\b/.test(s) || F.kind === "income"){ if (F.kind !== "settle") r.kind = r.kind || (/\b(recebi|salario|receita|renda|freela|reembolso)\b/.test(s) ? "income" : F.kind); if (r.kind === "income") r.cat = /reembolso/.test(s) ? "reembolso" : /salario/.test(s) ? "salario" : /freela|extra/.test(s) ? "extra" : "outras"; }
  if (/\bacerto\b|\bdevolvi\b/.test(s)) r.kind = "settle";
  const ms = activeMembers(w);
  for (const x of ms){ const n = norm(x.name);
    if (new RegExp(`\\b${n}\\s+(pagou|paga|recebeu|pago)`).test(s) || new RegExp(`(pago|pagou|paga) (por|pela|pelo) ${n}\\b`).test(s)){ r.paidBy = x.id; }
    if (r.kind === "settle"){ if (new RegExp(`\\b${n}\\b.*(pagou|deu|devolveu)`).test(s)) r.from = x.id; else if (s.includes(" " + n)) r.to = x.id; }
    s = s.replace(new RegExp(`\\b${n}\\b`, "g"), " "); }
  if (!r.paidBy && /\b(eu paguei|paguei|eu recebi|recebi)\b/.test(s)) r.paidBy = meId(w);
  if (/\b(guardei|aporte|aportei|investi|apliquei|reserva|poupanca)\b/.test(s) && F.kind !== "settle") r.kind = "aporte";
  const kindNow = r.kind || F.kind;
  if (kindNow !== "income"){
    const want = kindNow === "aporte" ? ["inv"] : ["nec", "des"], full = " " + norm(text) + " ";
    let best = null, bestScore = 0;
    for (const c of cats(w)){
      if (c.archived || !want.includes(catGroup(w, c.id))) continue;
      let score = 0;
      for (const anc of catChain(w, c.id)){
        const words = [norm(anc.name), ...(DEFAULT_KW[anc.id] || [])].filter(x => x.length > 1);
        const hit = words.filter(x => full.includes(" " + x)).sort((a, b) => b.length - a.length)[0];
        if (hit) score += hit.length + (anc.id === c.id ? 3 : 0);
      }
      if (score > bestScore || (score === bestScore && score && catChain(w, c.id).length < catChain(w, best.id).length)){ best = c; bestScore = score; }
    }
    if (best) r.cat = best.id;
  }
  const pj = activeProjects(w).find(p => norm(text).includes(norm(p.name))); if (pj) r.project = pj.id;
  r.desc = cap(String(text).replace(/(r\$\s*)?\d[\d.,]*\s*(x|vezes|reais)?/gi, " ").replace(new RegExp(`(?<![\\p{L}\\d])(${["pix", "débito", "debito", "crédito", "credito", "cartão", "cartao", "dinheiro", "boleto", "pagou", "paguei", "recebeu", "recebi", "no", "na", "em", "de", "por", "pelo", "pela", "hoje", "ontem", "anteontem", "amanhã", "amanha", "meio a meio", "vence", "dia", "cada", "parcela", "eu", "x", "vezes", "cartão", "o", "a", ...ms.map(x => x.name)].join("|")})(?![\\p{L}\\d])`, "giu"), " ").replace(/[:/]+/g, " ").replace(/\s+/g, " ").trim()).slice(0, 40);
  return r;
}
function applyParsed(r){
  const w = W(), ms = activeMembers(w), isM = id => ms.some(m => m.id === id);
  if (!r || typeof r !== "object") return false;
  if (["expense", "income", "settle", "aporte"].includes(r.kind) && (r.kind !== "settle" || isMulti(w))){ if (r.kind !== F.kind) F.cat = defaultCatFor(w, r.kind); F.kind = r.kind; }
  if (+r.amount > 0) F.amount = fmtInput(+r.amount);
  if (typeof r.desc === "string" && r.desc.trim()) F.desc = r.desc.trim().slice(0, 60);
  if (typeof r.note === "string" && r.note.trim() && !F.note) F.note = r.note.trim().slice(0, 300);
  if (F.kind === "income"){ if (INCOME_CATS.some(c => c.id === r.cat)) F.incCat = r.cat; }
  else if (catRaw(w, r.cat) && (catGroup(w, r.cat) === "inv") === (F.kind === "aporte")) F.cat = r.cat;
  if (/^\d{4}-\d{2}-\d{2}$/.test(r.date || "") && !isNaN(pd(r.date))) F.date = r.date;
  if (isM(r.paidBy)) F.paidBy = r.paidBy;
  if (["equal", "ratio"].includes(r.split)) F.splitMode = r.split;
  if (r.split === "custom" && r.custom && typeof r.custom === "object"){ const c = {}; for (const [k, v] of Object.entries(r.custom)) if (isM(k) && isFinite(+v)) c[k] = String(r2(+v)).replace(".", ","); if (Object.keys(c).length){ F.custom = c; F.splitMode = "custom"; } }
  if (PAY.some(p => p.id === r.pay)) F.pay = r.pay;
  const n = parseInt(r.installments, 10); if (n >= 2 && n <= 48){ F.inst = n; F.freq = "none"; F.bill = false; F.instMode = r.amountIsInstallment ? "parcela" : "total"; }
  if (activeProjects(w).some(p => p.id === r.project)) F.project = r.project;
  if (r.bill === true && F.kind === "expense" && F.inst <= 1) F.bill = true;
  if (isM(r.from)) F.from = r.from; if (isM(r.to)) F.to = r.to;
  return true;
}
async function fillFromPhrase(){
  const text = (F.phrase || "").trim(); if (!text) { F.phraseStatus = "Escreva algo como: mercado 230 pix"; return rerenderSheet(); }
  F.phraseBusy = true; F.phraseStatus = ""; F.error = ""; rerenderSheet();
  let r = null, viaIA = false;
  const sample = await getSample();
  if (sample){
    try { r = await sample.json(phrasePrompt(text), {modelTier: "quick"}); viaIA = true; }
    catch(e){
      if (["not_granted", "sampling_disabled", "not_declared", "capability_disabled", "capability_removed"].includes(e?.code)){ SAMPLE_OFF = true; SAMPLE_READY = false; }
      r = null;
    }
  }
  if (!F) return; // folha fechada durante a leitura
  if (!r) r = localParse(text);
  applyParsed(r);
  F.phraseBusy = false;
  F.phraseStatus = viaIA ? "Preenchido pela IA. Confira os campos e toque em Salvar." : "Preenchido automaticamente. Confira os campos e toque em Salvar.";
  rerenderSheet();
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
    <label class="f">Nome da carteira<input class="inp" id="nw-name" value="${esc(NW.name)}" maxlength="40" placeholder="${NW.type === "grupo" ? "Ex.: Pessoa 01, Pessoa 02 & Pessoa 03" : NW.type === "casal" ? "Ex.: Pessoa 01 & Pessoa 02" : "Ex.: Minhas contas"}" autofocus></label>
    <label class="f">${NW.type === "individual" ? "Seu nome" : "Pessoas"}${NW.names.map((x, i) => `<input class="inp" data-nwname="${i}" value="${esc(x)}" maxlength="24" placeholder="${i === 0 ? "Ex.: Pessoa 01 (você)" : "Ex.: " + pnum(i + 1)}">`).join("")}</label>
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
  const w = {name: NW.name.trim(), type: NW.type, monthStart: 1, defaultSplit: "equal", budgetMode: "percent", budgetTotal: 0, budgets: {}, budgetTotalPct: 0, budgetsPct: {},
    members: names.map((n, i) => ({id: uid(), name: n, color: MEMBER_COLORS[i % MEMBER_COLORS.length], weight: 1})),
    categories: flattenTree(DEFAULT_TREE), catVersion: 6, groups: {nec: 50, des: 30, inv: 20}, createdAt: Date.now()};
  if (!(await Store.set(`${base}/${id}`, w))) return;
  // (V07) coloca a carteira nova na tela na hora, sem esperar a volta do banco
  const entry = {...w, id, _base: base, ...(base === "wallets" ? {} : {private: true})};
  if (base === "wallets"){ if (!S.shared.some(x => x.id === id)) S.shared = [...S.shared, entry]; } else if (!S.priv.some(x => x.id === id)) S.priv = [...S.priv, entry];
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
    const k = kindOf(e);
    const base = {"Data": e.date, "Tipo": "", "Item - Produto": "", "Descritivo": e.note || "", "Categoria": "", "Subcategoria": "", "Grupo": "", "Valor": +e.amount, "Pago/recebido por": "", "Para": "", "Forma de pagamento": payName(e.pay), "Projeto": projById(w, e.project)?.name || "",
      "Parcela": e.installment ? `${e.installment.n}/${e.installment.of}` : "", "Conta": e.bill ? (e.paid ? "Paga" : "Pendente") : "", "Vencimento": e.bill ? (e.due || e.date) : "", "Divisão": ""};
    if (k === "settle") return {...base, "Tipo": "Acerto", "Item - Produto": e.desc || `${mName(w, e.from)} pagou ${mName(w, e.to)}`, "Pago/recebido por": mName(w, e.from), "Para": mName(w, e.to)};
    if (k === "aporte") return {...base, "Tipo": "Aporte", "Item - Produto": e.desc || catById(w, e.cat).name, "Categoria": catById(w, e.cat).rootName, "Subcategoria": catById(w, e.cat).path.split(" › ").slice(1).join(" › "), "Grupo": groupById("inv").name, "Pago/recebido por": mName(w, e.paidBy)};
    if (k === "income") return {...base, "Tipo": "Receita", "Item - Produto": e.desc || incCatById(e.cat).name, "Categoria": incCatById(e.cat).name, "Pago/recebido por": mName(w, e.receivedBy)};
    const r = {...base, "Tipo": isPendingItem(e) ? "Despesa (pendente)" : "Despesa", "Item - Produto": e.desc || catById(w, e.cat).name, "Categoria": catById(w, e.cat).rootName, "Subcategoria": catById(w, e.cat).path.split(" › ").slice(1).join(" › "), "Grupo": groupById(catById(w, e.cat).group).name, "Pago/recebido por": mName(w, e.paidBy),
      "Divisão": {equal: "Igual", ratio: "Por razão", custom: "Personalizada", solo: "Individual"}[e.splitMode] || ""};
    ms.forEach(m => r[`Parte ${m.name}`] = r2((+e.amount || 0) * ((e.shares || {})[m.id] || 0) / 100));
    return r;
  });
  const wb = XLSX.utils.book_new();
  const ws1 = XLSX.utils.json_to_sheet(rows.length ? rows : [{"Data": "", "Item - Produto": "Sem lançamentos"}]);
  ws1["!cols"] = Object.keys(rows[0] || {a: 1}).map(k => ({wch: Math.max(10, k.length + 2)}));
  XLSX.utils.book_append_sheet(wb, ws1, "Lançamentos");
  const net = balances(w);
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(ms.map(m => ({"Pessoa": m.name, "Peso": +m.weight || 1, "Saldo (+ recebe / − deve)": r2(net[m.id])}))), "Saldos");
  const ps = []; for (let k = 11; k >= 0; k--) ps.push(period(w, -k, "mes"));
  const sp = counted(spends()), inc = counted(incomes());
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(ps.map(p => { const l = inPeriod(p, sp), ri = sumAmount(inPeriod(p, inc)), g = sumConsumption(l);
    const ap = sumAmount(inPeriod(p, counted(aportes()))); const o = {"Período": p.label, "Início": p.start, "Fim": p.end, "Receitas": r2(ri), "Gastos": r2(g), "Aportes": r2(ap), "Sobra": r2(ri - g - ap)}; ms.forEach(m => o[m.name] = r2(sumConsumption(l, m.id))); return o; })), "Resumo mensal");
  if (projects(w).length) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(projects(w).map(p => { const l = sp.filter(e => e.project === p.id); return {"Projeto": p.name, "Situação": p.archived ? "Concluído" : "Ativo", "Lançamentos": l.length, "Total": r2(sumAmount(l))}; })), "Projetos");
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
