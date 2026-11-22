/* Meio a Meio com Razão — js/estado.js
   Estado do app (S), cálculos (período, divisão, saldos, recorrências) e assinaturas em tempo real. */
"use strict";

/* ================= estado ================= */
const S = {
  shared: [], priv: [], loadedShared: false, loadedPriv: false,
  wid: lsGet("mam-wallet"), expenses: [], recurring: [], loadedExp: false,
  tab: "inicio", listMode: "lista", off: 0, selDay: null, search: "",
  unsubW: [], unsubE: [], charts: [], pendingRender: false, slowTimer: null
};
const wallets = () => [...S.shared, ...S.priv].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
const W = () => wallets().find(w => w.id === S.wid) || null;
const wpath = w => `${w._base}/${w.id}`;
const activeMembers = w => (w?.members || []).filter(m => !m.archived);
const memberById = (w, id) => (w?.members || []).find(m => m.id === id);
const mName = (w, id) => memberById(w, id)?.name || "Alguém";
const cats = w => (w?.categories && w.categories.length) ? w.categories : DEFAULT_CATS;
const catById = (w, id) => cats(w).find(c => c.id === id) || {id, name:"Outros", color:"#5d6b7a"};
const meKey = () => `mam-me-${S.wid}`;
const meId = w => { const m = lsGet(meKey()); return activeMembers(w).some(x => x.id === m) ? m : activeMembers(w)[0]?.id; };
const isMulti = w => activeMembers(w).length > 1 && w.type !== "individual";

function period(w, off){
  const d = Math.min(28, Math.max(1, +(w?.monthStart) || 1));
  const t = new Date(); let y = t.getFullYear(), m = t.getMonth();
  if (t.getDate() < d) m--;
  m += off;
  const s = new Date(y, m, d), e = new Date(y, m + 1, d - 1);
  const mon = s.toLocaleDateString("pt-BR", {month:"long"});
  const label = d === 1 ? `${mon.charAt(0).toUpperCase() + mon.slice(1)} ${s.getFullYear()}`
    : `${s.toLocaleDateString("pt-BR", {day:"2-digit", month:"short"})} – ${e.toLocaleDateString("pt-BR", {day:"2-digit", month:"short"})}`;
  return {start: ds(s), end: ds(e), label};
}
function ratioShares(w){ const act = activeMembers(w); const tot = act.reduce((s, m) => s + (+m.weight || 1), 0); return Object.fromEntries(act.map(m => [m.id, (+m.weight || 1) / tot * 100])); }
function equalShares(w){ const act = activeMembers(w); return Object.fromEntries(act.map(m => [m.id, 100 / act.length])); }
const ratioLabel = w => activeMembers(w).map(m => Math.round(ratioShares(w)[m.id])).join(":");

function occurrences(r, from, to){
  const out = []; if (!r.start) return out;
  const step = {daily:1, weekly:7, biweekly:14}[r.freq];
  for (let k = 0; k < 3700; k++){
    const dt = r.freq === "monthly" ? addMonthsClamp(r.start, k) : addDays(r.start, k * (step || 30));
    if (dt > to) break; if (r.end && dt > r.end) break;
    if (dt >= from) out.push(dt);
  }
  return out;
}
const expenseFromRec = r => ({kind:"expense", desc:r.desc, amount:r.amount, cat:r.cat, paidBy:r.paidBy, splitMode:r.splitMode, shares:r.shares, recurringId:r.id, createdAt:Date.now()});

/* Despesas consolidadas, ignorando acertos */
const spends = () => S.expenses.filter(e => e.kind !== "settle");
function inPeriod(p, list){ const t = today(); return list.filter(e => e.date >= p.start && e.date <= p.end); }
function sumConsumption(list, mid){ return list.reduce((s, e) => s + (mid ? (+e.amount || 0) * ((e.shares || {})[mid] || 0) / 100 : (+e.amount || 0)), 0); }
function pendingVirtual(w, p){
  const t = today(), from = addDays(t, 1) > p.start ? addDays(t, 1) : p.start, out = [];
  if (from > p.end) return out;
  for (const r of S.recurring) for (const dt of occurrences(r, from, p.end)) out.push({...expenseFromRec(r), id:`v-${r.id}-${dt}`, date:dt, virtual:true});
  return out;
}
function balances(w){
  const net = {}; (w.members || []).forEach(m => net[m.id] = 0); const t = today();
  for (const e of S.expenses){
    if (e.date > t) continue; const a = +e.amount || 0;
    if (e.kind === "settle"){ if (e.from in net) net[e.from] += a; if (e.to in net) net[e.to] -= a; continue; }
    if (e.paidBy in net) net[e.paidBy] += a;
    for (const [mid, p] of Object.entries(e.shares || {})) if (mid in net) net[mid] -= a * p / 100;
  }
  return net;
}
function simplify(net){
  const cred = [], deb = [];
  for (const [k, v] of Object.entries(net)){ const c = r2(v); if (c > 0.009) cred.push([k, c]); else if (c < -0.009) deb.push([k, -c]); }
  cred.sort((a, b) => b[1] - a[1]); deb.sort((a, b) => b[1] - a[1]);
  const out = []; let i = 0, j = 0;
  while (i < deb.length && j < cred.length){
    const x = Math.min(deb[i][1], cred[j][1]);
    if (x >= 0.01) out.push({from: deb[i][0], to: cred[j][0], amount: r2(x)});
    deb[i][1] -= x; cred[j][1] -= x;
    if (deb[i][1] < 0.01) i++; if (cred[j][1] < 0.01) j++;
  }
  return out;
}
function budgetState(spent, limit){ if (!limit) return ""; const p = spent / limit; return p >= 1 ? "bad" : p >= .8 ? "warn" : ""; }

/* ================= assinaturas ================= */
function subscribeWallets(){
  S.unsubW.forEach(u => u()); S.unsubW = [];
  clearTimeout(S.slowTimer);
  S.slowTimer = setTimeout(() => { if (!S.loadedShared) setBanner("Ainda não foi possível carregar os dados. Verifique a conexão; a página continua tentando."); }, 10000);
  S.unsubW.push(Store.sub("wallets", docs => {
    S.shared = docs.map(d => ({...d, _base:"wallets"})); S.loadedShared = true; clearTimeout(S.slowTimer); afterWallets();
  }, e => { S.loadedShared = true; setBanner("Não foi possível ler as carteiras compartilhadas."); afterWallets(); }));
  if (Store.uid){
    S.unsubW.push(Store.sub(`data/users/${Store.uid}`, docs => {
      S.priv = docs.filter(d => d.members).map(d => ({...d, _base:`data/users/${Store.uid}`, private:true})); S.loadedPriv = true; afterWallets();
    }, () => { S.loadedPriv = true; afterWallets(); }));
  } else S.loadedPriv = true;
}
let subscribedWid = null;
function afterWallets(){
  const ws = wallets();
  if (ws.length && !ws.some(w => w.id === S.wid)) S.wid = ws[0].id;
  if (S.wid !== subscribedWid) subscribeWallet();
  render();
}
function subscribeWallet(){
  S.unsubE.forEach(u => u()); S.unsubE = []; S.expenses = []; S.recurring = []; S.loadedExp = false;
  subscribedWid = S.wid; const w = W(); if (!w) return;
  lsSet("mam-wallet", w.id);
  const base = wpath(w);
  S.unsubE.push(Store.sub(`${base}/expenses`, docs => { S.expenses = docs; S.loadedExp = true; render(); },
    () => { S.loadedExp = true; setBanner("Não foi possível ler os lançamentos desta carteira."); render(); }));
  S.unsubE.push(Store.sub(`${base}/recurring`, docs => { S.recurring = docs; materialize(); render(); }));
}
let materializing = false;
async function materialize(){
  const w = W(); if (materializing || !Store.canWrite || !w) return; materializing = true;
  try {
    const t = today(), base = wpath(w);
    for (const r of S.recurring){
      const from = r.generatedUntil ? addDays(r.generatedUntil, 1) : r.start;
      if (!from || from > t) continue;
      for (const dt of occurrences(r, from, t)) await Store.set(`${base}/expenses/r-${r.id}-${dt}`, {...expenseFromRec(r), date: dt});
      await Store.upd(`${base}/recurring/${r.id}`, {generatedUntil: t});
    }
  } finally { materializing = false; }
}
