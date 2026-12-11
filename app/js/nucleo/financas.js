/* Meio a Meio com Razão — js/nucleo/financas.js
   Classe Financas: cálculos sobre os lançamentos de uma carteira (totais, saldos entre pessoas, recorrências,
   contas a pagar, filtros por período/categoria/grupo). Não desenha nada e não grava nada.

   Tipos de lançamento (campo kind): expense (despesa), income (receita), aporte (reserva/investimento), settle (acerto).
   Pendente = previsto de recorrente, data futura ou conta não paga: não entra em totais nem saldos. */
"use strict";

class Financas {
  /** @param {Carteira} carteira @param {object[]} lancamentos @param {object[]} recorrentes */
  constructor(carteira, lancamentos, recorrentes){ this.c = carteira; this.todos = lancamentos || []; this.rec = recorrentes || []; }

  static tipo(e){ return e.kind || "expense"; }
  static pendente(e){ return !!(e.virtual || e.date > U.today() || (e.bill && !e.paid)); }
  static efetivos(lista){ return lista.filter(e => !Financas.pendente(e)); }
  static noPeriodo(p, lista){ return lista.filter(e => e.date >= p.start && e.date <= p.end); }
  static soma(lista){ return lista.reduce((s, e) => s + (+e.amount || 0), 0); }
  /** Parte de uma pessoa nas despesas (ou o total, sem pessoa) */
  static consumo(lista, mid){ return lista.reduce((s, e) => s + (mid ? (+e.amount || 0) * ((e.shares || {})[mid] || 0) / 100 : (+e.amount || 0)), 0); }
  static estadoMeta(gasto, limite){ if (!limite) return ""; const p = gasto / limite; return p >= 1 ? "bad" : p >= .8 ? "warn" : ""; }

  doTipo(t){ return this.todos.filter(e => Financas.tipo(e) === t); }
  despesas(){ return this.doTipo("expense"); }
  receitas(){ return this.doTipo("income"); }
  aportes(){ return this.doTipo("aporte"); }
  naCategoria(lista, id){ const ids = this.c.descendentes(id); return lista.filter(e => ids.has(e.cat)); }
  noGrupo(lista, g){ return lista.filter(e => this.c.grupoDe(e.cat) === g); }
  /** (v3.4.0) Valor de cada pote: despesas pela categoria; aportes no pote de guardar da categoria (ou no primeiro de guardar) */
  porPote(desp, ap){
    const c = this.c, v = Object.fromEntries(c.potes().map(x => [x.id, 0])), g1 = c.potesGuardar()[0];
    for (const e of desp){ const k = c.grupoDe(e.cat); v[k] = (v[k] || 0) + (+e.amount || 0); }
    for (const e of ap){ let k = c.grupoDe(e.cat); if (!c.pote(k)?.guardar && g1) k = g1; v[k] = (v[k] || 0) + (+e.amount || 0); }
    return v;
  }

  /* ================= recorrências ================= */
  static ocorrencias(r, de, ate){
    const out = []; if (!r.start) return out;
    const passo = {daily: 1, weekly: 7, biweekly: 14}[r.freq];
    for (let k = 0; k < 3700; k++){
      const dt = r.freq === "monthly" ? U.addMonths(r.start, k) : U.addDays(r.start, k * (passo || 30));
      if (dt > ate) break; if (r.end && dt > r.end) break;
      if (dt >= de) out.push(dt);
    }
    return out;
  }
  /** Lançamento gerado por uma recorrente numa data (copia despesa/receita/aporte/conta/projeto/pagamento) */
  static daRecorrente(r, dt){
    const o = {...r}; ["id", "freq", "start", "generatedUntil", "end"].forEach(k => delete o[k]);
    o.kind = r.kind || "expense"; o.recurringId = r.id; o.createdAt = Date.now(); o.date = dt;
    if (o.bill){ o.paid = false; o.due = dt; }
    return o;
  }
  /** Ocorrências futuras ainda não gravadas, dentro do período (aparecem como "previsto") */
  previstos(p){
    const t = U.today(), de = U.addDays(t, 1) > p.start ? U.addDays(t, 1) : p.start, out = [];
    if (de > p.end) return out;
    const ids = new Set(this.todos.map(e => e.id));
    for (const r of this.rec) for (const dt of Financas.ocorrencias(r, de, p.end)){
      const id = `r-${r.id}-${dt}`; if (!ids.has(id)) out.push({...Financas.daRecorrente(r, dt), id: `v-${r.id}-${dt}`, realId: id, virtual: true});
    }
    return out;
  }
  /** O que falta gravar das recorrentes até hoje: [{caminhoRelativo, doc}] + datas de geração por recorrente */
  pendenciasRecorrentes(){
    const t = U.today(), ids = new Set(this.todos.map(e => e.id)), escritas = [], marcas = [];
    for (const r of this.rec){
      const de = r.generatedUntil ? U.addDays(r.generatedUntil, 1) : r.start;
      if (!de || de > t) continue;
      for (const dt of Financas.ocorrencias(r, de, t)){ const id = `r-${r.id}-${dt}`; if (!ids.has(id)) escritas.push({id, doc: Financas.daRecorrente(r, dt)}); }
      marcas.push(r.id);
    }
    return {escritas, marcas};
  }

  /* ================= saldos entre pessoas ================= */
  /** Saldo de cada pessoa: + recebe, − deve (só despesas e acertos efetivados) */
  saldos(){
    const net = {}; this.c.membros().forEach(m => net[m.id] = 0);
    for (const e of this.todos){
      const t = Financas.tipo(e); if (Financas.pendente(e) || !["expense", "settle"].includes(t)) continue;
      const a = +e.amount || 0;
      if (t === "settle"){ if (e.from in net) net[e.from] += a; if (e.to in net) net[e.to] -= a; continue; }
      if (e.paidBy in net) net[e.paidBy] += a;
      for (const [mid, p] of Object.entries(e.shares || {})) if (mid in net) net[mid] -= a * p / 100;
    }
    return net;
  }
  /** Menor número de pagamentos para zerar os saldos */
  static simplificar(net){
    const cred = [], deb = [];
    for (const [k, v] of Object.entries(net)){ const c = U.r2(v); if (c > .009) cred.push([k, c]); else if (c < -.009) deb.push([k, -c]); }
    cred.sort((a, b) => b[1] - a[1]); deb.sort((a, b) => b[1] - a[1]);
    const out = []; let i = 0, j = 0;
    while (i < deb.length && j < cred.length){
      const x = Math.min(deb[i][1], cred[j][1]);
      if (x >= .01) out.push({from: deb[i][0], to: cred[j][0], amount: U.r2(x)});
      deb[i][1] -= x; cred[j][1] -= x;
      if (deb[i][1] < .01) i++; if (cred[j][1] < .01) j++;
    }
    return out;
  }

  /* ================= contas a pagar ================= */
  /** Não pagas (qualquer data) + próximas de recorrentes marcadas como conta, até 10 dias à frente */
  contasAVencer(){
    const t = U.today(), lim = U.addDays(t, 10), ids = new Set(this.todos.map(e => e.id));
    const reais = this.todos.filter(e => e.bill && !e.paid && (e.due || e.date) <= lim), virt = [];
    for (const r of this.rec) if (r.bill) for (const dt of Financas.ocorrencias(r, U.addDays(t, 1), lim)){
      const id = `r-${r.id}-${dt}`; if (!ids.has(id)) virt.push({...Financas.daRecorrente(r, dt), id, virtualBill: true});
    }
    return [...reais, ...virt].sort((a, b) => (a.due || a.date).localeCompare(b.due || b.date));
  }
  static statusConta(e){
    const d = U.daysBetween(U.today(), e.due || e.date);
    if (d < 0) return {cls: "bad", txt: `atrasada ${-d} dia${d === -1 ? "" : "s"}`};
    if (d === 0) return {cls: "warn", txt: "vence hoje"};
    if (d <= 3) return {cls: "warn", txt: `vence em ${d} dia${d === 1 ? "" : "s"}`};
    return {cls: "muted", txt: `vence ${U.shortDate(e.due || e.date)}`};
  }
}
