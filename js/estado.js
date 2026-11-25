/* Meio a Meio com Razão — js/estado.js
   Estado do app (S), cálculos (período, divisão, saldos, recorrências, contas a pagar) e assinaturas em tempo real. */
"use strict";

/* ================= estado ================= */
const S = {
  shared: [], priv: [], loadedShared: false, loadedPriv: false,
  wid: lsGet("mam-wallet"), expenses: [], recurring: [], loadedExp: false,
  tab: "inicio", listMode: "lista", off: 0, selDay: null, search: "", filter: "",
  unit: ["dia", "semana", "mes", "ano"].includes(lsGet("mam-unit")) ? lsGet("mam-unit") : "mes",
  openCats: new Set(), unsubW: [], unsubE: [], charts: [], pendingRender: false, slowTimer: null
};
const wallets = () => [...S.shared, ...S.priv].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
const W = () => wallets().find(w => w.id === S.wid) || null;
const wpath = w => `${w._base}/${w.id}`;
const activeMembers = w => (w?.members || []).filter(m => !m.archived);
const memberById = (w, id) => (w?.members || []).find(m => m.id === id);
const mName = (w, id) => memberById(w, id)?.name || "Alguém";
const cats = w => (w?.categories && w.categories.length) ? w.categories : DEFAULT_CATS;
/* Categorias em árvore: cada item tem parent (null = raiz). Raiz guarda cor e grupo 50/30/20; filhas herdam. */
const catRaw = (w, id) => cats(w).find(c => c.id === id);
function catChain(w, id){ const out = []; let c = catRaw(w, id), guard = 0; while (c && guard++ < 10){ out.unshift(c); c = c.parent ? catRaw(w, c.parent) : null; } return out; }
const catRoot = (w, id) => catChain(w, id)[0];
function catById(w, id){
  const ch = catChain(w, id); if (!ch.length) return {id, name: "Outros", color: "#5d6b7a", path: "Outros", group: "des"};
  const c = ch[ch.length - 1], root = ch[0];
  return {...c, color: root.color || "#5d6b7a", group: root.group || DEFAULT_GROUP[root.id] || "des", rootId: root.id, rootName: root.name, path: ch.map(x => x.name).join(" › "), depth: ch.length};
}
const catChildren = (w, pid) => cats(w).filter(c => (c.parent || null) === (pid || null));
const catRoots = w => catChildren(w, null);
const catGroup = (w, id) => catById(w, id).group;
function catDescIds(w, id){ const out = new Set([id]); let grew = true; while (grew){ grew = false; for (const c of cats(w)) if (c.parent && out.has(c.parent) && !out.has(c.id)){ out.add(c.id); grew = true; } } return out; }
const rootsOfGroup = (w, g) => catRoots(w).filter(c => !c.archived && (c.group || DEFAULT_GROUP[c.id] || "des") === g);
const defaultCatFor = (w, kind) => (rootsOfGroup(w, kind === "aporte" ? "inv" : "nec")[0] || catRoots(w)[0] || {id: "outros"}).id;
const projects = w => w?.projects || [];
const activeProjects = w => projects(w).filter(p => !p.archived);
const projById = (w, id) => projects(w).find(p => p.id === id);
const meKey = () => `mam-me-${S.wid}`;
const meId = w => { const m = lsGet(meKey()); return activeMembers(w).some(x => x.id === m) ? m : activeMembers(w)[0]?.id; };
const isMulti = w => activeMembers(w).length > 1 && w.type !== "individual";
const kindOf = e => e.kind || "expense";

/* Período conforme a visão escolhida: dia, semana (seg–dom), mês (respeita o dia de início) ou ano */
function period(w, off, unit){
  unit = unit || S.unit;
  const t = new Date();
  if (unit === "dia"){
    const s = new Date(t.getFullYear(), t.getMonth(), t.getDate() + off);
    const label = off === 0 ? "Hoje" : off === -1 ? "Ontem" : off === 1 ? "Amanhã" : cap(s.toLocaleDateString("pt-BR", {weekday:"short", day:"2-digit", month:"short"}));
    return {start: ds(s), end: ds(s), label, unit, short: `${pad(s.getDate())}/${pad(s.getMonth() + 1)}`};
  }
  if (unit === "semana"){
    const dow = t.getDay(); // semana de domingo a sábado
    const s = new Date(t.getFullYear(), t.getMonth(), t.getDate() - dow + off * 7), e = new Date(s.getFullYear(), s.getMonth(), s.getDate() + 6);
    const f = d => d.toLocaleDateString("pt-BR", {day:"2-digit", month:"short"}).replace(".", "");
    return {start: ds(s), end: ds(e), label: `${f(s)} – ${f(e)}`, unit, short: `${pad(s.getDate())}/${pad(s.getMonth() + 1)}`};
  }
  if (unit === "ano"){
    const y = t.getFullYear() + off;
    return {start: `${y}-01-01`, end: `${y}-12-31`, label: String(y), unit, short: String(y)};
  }
  const d = Math.min(28, Math.max(1, +(w?.monthStart) || 1));
  let y = t.getFullYear(), m = t.getMonth();
  if (t.getDate() < d) m--;
  m += off;
  const s = new Date(y, m, d), e = new Date(y, m + 1, d - 1);
  const mon = s.toLocaleDateString("pt-BR", {month:"long"});
  const label = d === 1 ? `${cap(mon)} ${s.getFullYear()}`
    : `${s.toLocaleDateString("pt-BR", {day:"2-digit", month:"short"})} – ${e.toLocaleDateString("pt-BR", {day:"2-digit", month:"short"})}`;
  return {start: ds(s), end: ds(e), label, unit: "mes", short: s.toLocaleDateString("pt-BR", {month:"short"}).replace(".", "")};
}
/* Orçamento proporcional à visão: mensal no mês, 12× no ano; dia e semana não têm limite */
const budgetFactor = p => p.unit === "mes" ? 1 : p.unit === "ano" ? 12 : 0;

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
/* Copia todos os campos da recorrente (despesa, receita, conta, projeto, pagamento) para um lançamento */
function expenseFromRec(r){
  const o = {...r};
  ["id", "freq", "start", "generatedUntil", "end"].forEach(k => delete o[k]);
  o.kind = r.kind || "expense"; o.recurringId = r.id; o.createdAt = Date.now();
  if (o.bill) o.paid = false;
  return o;
}
const recDoc = (r, dt) => ({...expenseFromRec(r), date: dt, ...(r.bill ? {due: dt} : {})});

/* Pendente = ainda não aconteceu: previsto, data futura ou conta não paga. Não entra em totais nem saldos. */
const isPendingItem = e => !!(e.virtual || e.date > today() || (e.bill && !e.paid));
const spends = () => S.expenses.filter(e => kindOf(e) === "expense");
const aportes = () => S.expenses.filter(e => kindOf(e) === "aporte");
const incomes = () => S.expenses.filter(e => kindOf(e) === "income");
const counted = list => list.filter(e => !isPendingItem(e));
function inPeriod(p, list){ return list.filter(e => e.date >= p.start && e.date <= p.end); }
function sumConsumption(list, mid){ return list.reduce((s, e) => s + (mid ? (+e.amount || 0) * ((e.shares || {})[mid] || 0) / 100 : (+e.amount || 0)), 0); }
const sumAmount = list => list.reduce((s, e) => s + (+e.amount || 0), 0);
function pendingVirtual(w, p){
  const t = today(), from = addDays(t, 1) > p.start ? addDays(t, 1) : p.start, out = [];
  if (from > p.end) return out;
  const ids = new Set(S.expenses.map(e => e.id));
  for (const r of S.recurring) for (const dt of occurrences(r, from, p.end)){
    const id = `r-${r.id}-${dt}`; if (ids.has(id)) continue;
    out.push({...recDoc(r, dt), id: `v-${r.id}-${dt}`, realId: id, virtual: true});
  }
  return out;
}
function balances(w){
  const net = {}; (w.members || []).forEach(m => net[m.id] = 0);
  for (const e of S.expenses){
    if (isPendingItem(e) || !["expense", "settle"].includes(kindOf(e))) continue; const a = +e.amount || 0;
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

/* Contas a pagar: não pagas (qualquer data) + próximas de recorrentes marcadas como conta, até 10 dias à frente */
function billsDue(){
  const t = today(), lim = addDays(t, 10), ids = new Set(S.expenses.map(e => e.id));
  const real = S.expenses.filter(e => e.bill && !e.paid && (e.due || e.date) <= lim);
  const virt = [];
  for (const r of S.recurring) if (r.bill) for (const dt of occurrences(r, addDays(t, 1), lim)){
    const id = `r-${r.id}-${dt}`; if (!ids.has(id)) virt.push({...recDoc(r, dt), id, virtualBill: true});
  }
  return [...real, ...virt].sort((a, b) => (a.due || a.date).localeCompare(b.due || b.date));
}
function billStatus(e){
  const d = daysBetween(today(), e.due || e.date);
  if (d < 0) return {cls: "bad", txt: `atrasada ${-d} dia${d === -1 ? "" : "s"}`};
  if (d === 0) return {cls: "warn", txt: "vence hoje"};
  if (d <= 3) return {cls: "warn", txt: `vence em ${d} dia${d === 1 ? "" : "s"}`};
  return {cls: "muted", txt: `vence ${shortDate(e.due || e.date)}`};
}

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
  upgradeWallet(W());
  render();
}
function subscribeWallet(){
  S.unsubE.forEach(u => u()); S.unsubE = []; S.expenses = []; S.recurring = []; S.loadedExp = false;
  const w = W();
  if (!w){ subscribedWid = null; return; }   // (V07) carteira ainda não chegou do banco: tenta de novo no próximo snapshot
  subscribedWid = S.wid;
  lsSet("mam-wallet", w.id);
  const base = wpath(w);
  S.unsubE.push(Store.sub(`${base}/expenses`, docs => { S.expenses = docs; S.loadedExp = true; materialize(); render(); },
    () => { S.loadedExp = true; setBanner("Não foi possível ler os lançamentos desta carteira."); render(); }));
  S.unsubE.push(Store.sub(`${base}/recurring`, docs => { S.recurring = docs; materialize(); render(); }));
}
/* Gera os lançamentos das recorrentes até hoje. Nunca sobrescreve um que já exista (ex.: conta paga antes do vencimento). */
let materializing = false;
async function materialize(){
  const w = W(); if (materializing || !Store.canWrite || !w || !S.loadedExp) return; materializing = true;
  try {
    const t = today(), base = wpath(w), ids = new Set(S.expenses.map(e => e.id));
    for (const r of S.recurring){
      const from = r.generatedUntil ? addDays(r.generatedUntil, 1) : r.start;
      if (!from || from > t) continue;
      for (const dt of occurrences(r, from, t)){ const id = `r-${r.id}-${dt}`; if (!ids.has(id)) await Store.set(`${base}/expenses/${id}`, recDoc(r, dt)); }
      await Store.upd(`${base}/recurring/${r.id}`, {generatedUntil: t});
    }
  } finally { materializing = false; }
}

/* ================= V05: renda e metas ================= */
/* Renda mensal informada por pessoa (member.income). Metas = % da renda; modo "valor" mantém os limites em R$ das versões anteriores. */
const rendaTotal = w => activeMembers(w).reduce((s, m) => s + (+m.income || 0), 0);
const budgetMode = w => w.budgetMode || ((+w.budgetTotal || Object.keys(w.budgets || {}).length) ? "valor" : "percent");
function limCat(w, id){ return budgetMode(w) === "percent" ? rendaTotal(w) * (+(w.budgetsPct || {})[id] || 0) / 100 : (+(w.budgets || {})[id] || 0); }

/* ================= V06: grupos 50/30/20 ================= */
const groupPcts = w => ({nec: 50, des: 30, inv: 20, ...(w.groups || {})});
const limGroup = (w, g) => rendaTotal(w) * (+groupPcts(w)[g] || 0) / 100;
/* Limite total de gastos: % definido na V05, senão Necessidades + Desejos */
function limTotal(w){
  if (budgetMode(w) === "valor") return +w.budgetTotal || 0;
  const g = groupPcts(w), pct = +w.budgetTotalPct || ((+g.nec || 0) + (+g.des || 0));
  return rendaTotal(w) * pct / 100;
}
/* Soma de uma categoria inclui todas as subcategorias */
const inCat = (w, list, id) => { const ids = catDescIds(w, id); return list.filter(e => ids.has(e.cat)); };
const inGroup = (w, list, g) => list.filter(e => catGroup(w, e.cat) === g);
/* Migração (só acrescenta): marca o grupo das categorias raiz, cria subcategorias sugeridas onde não há nenhuma
   e as categorias de Reserva/Investimento. Lançamentos antigos continuam apontando para os mesmos ids. */
function catsUpgradePatch(w){
  if ((+w.catVersion || 0) >= 6) return null;
  const list = (w.categories && w.categories.length ? w.categories : DEFAULT_CATS).map(c => ({...c}));
  list.forEach(c => { if (!c.parent){ c.parent = null; if (!c.group) c.group = DEFAULT_GROUP[c.id] || "des"; } });
  const has = id => list.some(c => c.id === id);
  for (const node of DEFAULT_TREE){
    if (!has(node.id) && node.group !== "inv") continue;            // categorias padrão que o usuário removeu não voltam
    if (!has(node.id)) list.push({id: node.id, name: node.name, color: node.color, group: node.group, parent: null});
    if (node.children && !list.some(c => c.parent === node.id)) for (const c of flattenTree(node.children, node.id)) if (!has(c.id)) list.push(c);
  }
  return {categories: list, catVersion: 6, groups: {...groupPcts(w)}};
}
const upgraded = new Set();
async function upgradeWallet(w){
  if (!w || !Store.canWrite || upgraded.has(w.id)) return; upgraded.add(w.id);
  const patch = catsUpgradePatch(w); if (patch) await Store.upd(wpath(w), patch);
}
