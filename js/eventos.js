/* Meio a Meio com Razão — js/eventos.js
   Eventos: cliques (data-act), digitação, mudanças nos ajustes, teclado e rotas (#inicio, #lancamentos, #graficos, #ajustes). */
"use strict";

/* ================= eventos ================= */
const armed = {};
function arm(el, key, fn){ if (armed[key]){ clearTimeout(armed[key]); delete armed[key]; return fn(); } armed[key] = setTimeout(() => { delete armed[key]; el.classList.remove("armed"); el.textContent = el.dataset.orig; }, 4000); el.dataset.orig = el.textContent; el.classList.add("armed"); el.textContent = "Toque de novo para confirmar"; }

document.addEventListener("click", async ev => {
  const el = ev.target.closest("[data-act]"); if (!el) { if (ev.target === $("#scrim")) closeSheet(); return; }
  const act = el.dataset.act, v = el.dataset.v, w = W();
  switch (act){
    case "prev": S.off--; S.selDay = null; render(); break;
    case "next": S.off++; S.selDay = null; render(); break;
    case "thismonth": S.off = 0; S.selDay = null; render(); break;
    case "wallets": if (wallets().length) openSheet(walletsSheetHTML()); else if (Store.canWrite) { NW = {type: "casal", name: "", names: [], priv: false}; openSheet(newWalletSheetHTML()); } break;
    case "pickwallet": S.wid = el.dataset.id; S.off = 0; S.selDay = null; closeSheet(); afterWallets(); break;
    case "newwallet": NW = {type: "casal", name: "", names: [], priv: false}; openSheet(newWalletSheetHTML()); break;
    case "nwtype": NW.type = v; NW.priv = v === "individual" && Store.mode === "cloud"; openSheet(newWalletSheetHTML()); break;
    case "nwmore": NW.names.push(""); openSheet(newWalletSheetHTML()); break;
    case "nwsave": await createWallet(); break;
    case "close": closeSheet(); break;
    case "add": F = newForm("expense"); openSheet(expenseSheetHTML()); break;
    case "settle": F = newForm("settle", {from: el.dataset.from, to: el.dataset.to, amount: fmtInput(el.dataset.amount)}); openSheet(expenseSheetHTML()); break;
    case "edit": {
      const e = S.expenses.find(x => x.id === el.dataset.id); if (!e) break;
      if (!Store.canWrite) break;
      const custom = {}; Object.entries(e.shares || {}).forEach(([k, p]) => custom[k] = String(r2(p)).replace(".", ","));
      const k = kindOf(e);
      F = newForm(k, {id: e.id, amount: fmtInput(e.amount), desc: e.desc || "", note: e.note || "", cat: k === "expense" ? e.cat : cats(w)[0].id, incCat: k === "income" ? e.cat : "salario", date: e.date,
        paidBy: k === "income" ? e.receivedBy : e.paidBy, from: e.from, to: e.to, pay: e.pay || "", project: e.project || "", bill: !!e.bill, paid: !!e.paid, due: e.due, installment: e.installment,
        splitMode: e.splitMode === "solo" ? "equal" : (e.splitMode || "equal"), custom, createdAt: e.createdAt, recurringId: e.recurringId});
      openSheet(expenseSheetHTML()); break; }
    case "info": toast(el.dataset.txt); break;
    case "daysheet": openSheet(daySheetHTML(el.dataset.day)); break;
    case "addon": { const d = el.dataset.day; closeSheet(); F = newForm("expense", {date: d}); openSheet(expenseSheetHTML()); break; }
    case "setup": openSheet(setupSheetHTML()); break;
    case "setupsave": {
      const inc = {}; let bad = false;
      document.querySelectorAll("[data-suinc]").forEach(i => { const n = i.value.trim() ? parseMoney(i.value) : 0; if (isNaN(n) || n < 0) bad = true; inc[i.dataset.suinc] = n || 0; });
      if (bad){ $("#su-err").textContent = "Confira os valores: use só números, como 5.000,00."; break; }
      const members = (w.members || []).map(m => (m.id in inc ? {...m, income: inc[m.id]} : {...m}));
      if (await Store.upd(wpath(w), {members, monthStart: +$("#su-start").value})){ closeSheet(); toast("Renda e início do mês salvos."); }
      break; }
    case "bmode": await saveWallet({budgetMode: v}); break;
    case "fincat": F.incCat = v; rerenderSheet(); break;
    case "fpay": F.pay = F.pay === v ? "" : v; rerenderSheet(); break;
    case "fproj": F.project = v; rerenderSheet(); break;
    case "fprojnew": F.newProj = ""; rerenderSheet(); setTimeout(() => $("#f-newproj")?.focus(), 20); break;
    case "fprojadd": await addProjectFromForm(); rerenderSheet(); break;
    case "finstmode": F.instMode = v; rerenderSheet(); break;
    case "phrase": await fillFromPhrase(); break;
    case "fdelall": arm(el, "fdelall", async () => {
      const g = F.installment?.group; if (!g) return; const list = S.expenses.filter(x => x.installment?.group === g);
      for (const x of list) await Store.del(`${wpath(w)}/expenses/${x.id}`);
      closeSheet(); toast(`${list.length} parcelas excluídas.`); }); break;
    case "billpaid": el.disabled = true; await markBillPaid(el.dataset.id, !!el.dataset.virtual); break;
    case "project": openSheet(projectSheetHTML(el.dataset.id)); break;
    case "addproj": { const i = $("#newProj"); const n = i.value.trim(); if (!n) break; i.blur(); await saveWallet({projects: [...projects(w).map(p => ({...p})), {id: uid(), name: n, color: MEMBER_COLORS[(projects(w).length + 3) % MEMBER_COLORS.length]}]}); break; }
    case "projarch": await saveWallet({projects: projects(w).map(p => p.id === el.dataset.id ? {...p, archived: !p.archived} : {...p})}); break;
    case "unit": S.unit = v; S.off = 0; S.selDay = null; lsSet("mam-unit", v); render(); break;
    case "gomonth": { const [y, m] = el.dataset.m.split("-").map(Number), b = pd(period(w, 0, "mes").start); S.unit = "mes"; lsSet("mam-unit", "mes"); S.off = (y - b.getFullYear()) * 12 + (m - 1 - b.getMonth()); S.listMode = "calendario"; render(); break; }
    case "editrec": toast("Lançamento previsto de uma recorrente. Para parar de repetir, vá em Ajustes."); break;
    case "fkind": F.kind = v; F.error = ""; rerenderSheet(); break;
    case "fcat": F.cat = v; rerenderSheet(); break;
    case "fpaid": F.paidBy = v; rerenderSheet(); break;
    case "ffrom": F.from = v; rerenderSheet(); break;
    case "fto": F.to = v; rerenderSheet(); break;
    case "fsplit": F.splitMode = v; if (v === "custom" && !Object.keys(F.custom).length){ const r = ratioShares(w); activeMembers(w).forEach(m => F.custom[m.id] = String(r2(r[m.id])).replace(".", ",")); } rerenderSheet(); break;
    case "fsave": el.disabled = true; await saveForm(); if (el.isConnected) el.disabled = false; break;
    case "fdelete": arm(el, "fdel", async () => { if (await Store.del(`${wpath(w)}/expenses/${F.id}`)){ closeSheet(); toast("Lançamento excluído."); } }); break;
    case "mode": S.listMode = el.dataset.mode; S.selDay = null; render(); break;
    case "day": S.selDay = el.dataset.day || null; render(); break;
    case "defsplit": await saveWallet({defaultSplit: v}); break;
    case "addmember": { const i = $("#newMember"); const n = i.value.trim(); if (!n) break; i.blur(); const used = new Set((w.members || []).map(m => m.color));
      await membersPatch(ms => ms.push({id: uid(), name: n, color: MEMBER_COLORS.find(c => !used.has(c)) || MEMBER_COLORS[ms.length % 12], weight: 1}));
      if (w.type === "casal" && activeMembers(w).length >= 2) await saveWallet({type: "grupo"}); break; }
    case "rmmember": arm(el, "rm" + el.dataset.id, async () => {
      const net = balances(w)[el.dataset.id] || 0;
      if (Math.abs(net) >= .01) return toast(`Antes de remover, acerte o saldo de ${mName(w, el.dataset.id)} (${money(net)}).`, "warn");
      await membersPatch(ms => { const m = ms.find(x => x.id === el.dataset.id); if (m) m.archived = true; }); }); break;
    case "addcat": { const i = $("#newCat"); const n = i.value.trim(); if (!n) break; i.blur(); await catsPatch(cs => cs.push({id: uid(), name: n, color: MEMBER_COLORS[cs.length % 12]})); break; }
    case "rmrec": arm(el, "rec" + el.dataset.id, async () => { if (await Store.del(`${wpath(w)}/recurring/${el.dataset.id}`)) toast("Recorrência encerrada."); }); break;
    case "export": await exportXlsx(); break;
    case "theme": lsSet("mam-theme", v); applyTheme(); render(); break;
    case "delwallet": arm(el, "delw", async () => {
      const base = wpath(w);
      for (const e of S.expenses) await Store.del(`${base}/expenses/${e.id}`);
      for (const r of S.recurring) await Store.del(`${base}/recurring/${r.id}`);
      await Store.del(base); S.wid = null; toast("Carteira excluída."); }); break;
  }
});
document.addEventListener("input", ev => {
  const t = ev.target;
  if (t.id === "search"){ S.search = t.value; const pos = t.selectionStart; render(); const s = $("#search"); if (s){ s.focus(); try { s.setSelectionRange(pos, pos); } catch(e) {} } return; }
  if (F){
    if (t.id === "f-amount"){ F.amount = t.value; updatePreview(); }
    else if (t.id === "f-desc") F.desc = t.value;
    else if (t.id === "f-date") F.date = t.value;
    else if (t.dataset.fcustom){ F.custom[t.dataset.fcustom] = t.value; updatePreview(); }
    else if (t.id === "f-phrase") F.phrase = t.value;
    else if (t.id === "f-note") F.note = t.value;
    else if (t.id === "f-newproj") F.newProj = t.value;
  }
  if (NW){ if (t.id === "nw-name") NW.name = t.value; else if (t.dataset.nwname != null) NW.names[+t.dataset.nwname] = t.value; }
});
document.addEventListener("change", async ev => {
  const t = ev.target, w = W();
  if (F && t.id === "f-freq"){ F.freq = t.value; return rerenderSheet(); }
  if (F && t.id === "f-inst"){ F.inst = +t.value; if (F.inst > 1){ F.freq = "none"; F.bill = false; } return rerenderSheet(); }
  if (F && t.id === "f-bill"){ F.bill = t.checked; return rerenderSheet(); }
  if (F && t.id === "f-paidchk"){ F.paid = t.checked; return rerenderSheet(); }
  if (t.id === "filter"){ S.filter = t.value; return render(); }
  if (NW && t.id === "nw-priv"){ NW.priv = t.checked; return; }
  if (!w || !$("#view").contains(t)) return;
  if (t.id === "s-me"){ lsSet(meKey(), t.value); return render(); }
  if (!Store.canWrite) return;
  if (t.id === "s-name" && t.value.trim()) return saveWallet({name: t.value.trim()});
  if (t.id === "s-type") return saveWallet({type: t.value});
  if (t.id === "s-start") return saveWallet({monthStart: +t.value});
  if (t.id === "s-budget"){ const n = parseMoney(t.value); return saveWallet({budgetTotal: n > 0 ? n : 0}); }
  if (t.dataset.mname && t.value.trim()) return membersPatch(ms => { const m = ms.find(x => x.id === t.dataset.mname); if (m) m.name = t.value.trim(); });
  if (t.dataset.mcolor) return membersPatch(ms => { const m = ms.find(x => x.id === t.dataset.mcolor); if (m) m.color = t.value; });
  if (t.dataset.mweight){ const n = parseFloat(String(t.value).replace(",", ".")); return membersPatch(ms => { const m = ms.find(x => x.id === t.dataset.mweight); if (m) m.weight = n > 0 ? n : 1; }); }
  if (t.dataset.cname && t.value.trim()) return catsPatch(cs => { const c = cs.find(x => x.id === t.dataset.cname); if (c) c.name = t.value.trim(); });
  if (t.dataset.ccolor) return catsPatch(cs => { const c = cs.find(x => x.id === t.dataset.ccolor); if (c) c.color = t.value; });
  if (t.dataset.pname && t.value.trim()) return saveWallet({projects: projects(w).map(p => p.id === t.dataset.pname ? {...p, name: t.value.trim()} : {...p})});
  if (t.dataset.pcolor) return saveWallet({projects: projects(w).map(p => p.id === t.dataset.pcolor ? {...p, color: t.value} : {...p})});
  if (t.dataset.minc){ const n = t.value.trim() ? parseMoney(t.value) : 0; if (isNaN(n) || n < 0) return toast("Renda inválida. Use números, como 5.000,00.", "bad"); return membersPatch(ms => { const m = ms.find(x => x.id === t.dataset.minc); if (m) m.income = n; }); }
  if (t.id === "s-budgetpct"){ const n = parseMoney(t.value); return saveWallet({budgetTotalPct: n > 0 ? n : 0}); }
  if (t.dataset.cpct){ const n = parseMoney(t.value); const budgetsPct = {...(w.budgetsPct || {})}; if (n > 0) budgetsPct[t.dataset.cpct] = n; else delete budgetsPct[t.dataset.cpct]; return saveWallet({budgetsPct}); }
  if (t.dataset.cbud){ const n = parseMoney(t.value); const budgets = {...(w.budgets || {})}; if (n > 0) budgets[t.dataset.cbud] = n; else delete budgets[t.dataset.cbud]; return saveWallet({budgets}); }
});
document.addEventListener("focusout", () => setTimeout(() => { if (S.pendingRender && !$("#view").contains(document.activeElement)) render(); }, 50));
document.addEventListener("keydown", ev => {
  if (ev.key === "Escape" && !$("#scrim").hidden) closeSheet();
  if (ev.key === "Enter" && F && ev.target.id === "f-phrase"){ ev.preventDefault(); fillFromPhrase(); return; }
  if (ev.key === "Enter" && F && ev.target.id === "f-newproj"){ ev.preventDefault(); addProjectFromForm().then(rerenderSheet); return; }
  if (ev.key === "Enter" && F && ev.target.matches("#sheet input:not([type=date]):not([type=checkbox]):not([data-suinc])")){ ev.preventDefault(); $("#sheet [data-act=fsave]")?.click(); }
});
function routeHash(){ const h = location.hash.replace("#", ""); S.tab = ["inicio", "lancamentos", "graficos", "ajustes"].includes(h) ? h : "inicio"; render(); }
window.addEventListener("hashchange", routeHash);
window.matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => { if (S.tab === "graficos") render(); });
