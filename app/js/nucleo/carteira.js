/* Meio a Meio com Razão — js/nucleo/carteira.js
   Classe Carteira: envolve o documento da carteira (como vem do banco) e responde perguntas sobre ela:
   pessoas e razão de divisão, categorias em árvore, grupos 50/30/20, renda real (receitas lançadas), metas, projetos e períodos.
   Nunca grava sozinha: quem grava é o App, via Repositorio. */
"use strict";

class Carteira {
  /** (V15) Perfis de todas as pessoas (uid → Perfil), quem sou eu (uid do login) e se "eu" vem só da escolha neste aparelho (sem servidor) */
  static perfis = new Map();
  static eu = null;
  static euPorAparelho = false;
  /** @param {object} doc documento do banco (com id) @param {string} base coleção onde mora ("wallets" ou "data/users/<id>") */
  constructor(doc, base){ this.d = doc; this.base = base; }
  get id(){ return this.d.id; }
  get nome(){ return this.d.name || "Carteira"; }
  get tipo(){ return this.d.type; }
  get privada(){ return this.base !== "wallets"; }
  get caminho(){ return `${this.base}/${this.id}`; }
  get criadaEm(){ return this.d.createdAt || 0; }
  get diaInicio(){ return Math.min(28, Math.max(1, +this.d.monthStart || 1)); }
  /** (v3.3.0) O mês da carteira pode começar no dia em que cai a renda de uma pessoa (monthStartRenda = login dela).
      Vale só se essa pessoa definiu a renda com dia certo; senão volta ao dia fixo. */
  get regraRenda(){
    const uid = this.d.monthStartRenda, pf = uid && Carteira.perfis.get(uid);
    return pf && pf.renda.temDia ? new InicioMes({tipo: "renda", renda: pf.renda, du: pf.diasUteis}) : null;
  }

  /* ================= pessoas ================= */
  membros(){ return this.d.members || []; }
  ativos(){ return this.membros().filter(m => !m.archived); }
  membro(id){ return this.membros().find(m => m.id === id); }
  nomeDe(id){ return this.membro(id)?.name || "Alguém"; }
  get multi(){ return this.ativos().length > 1 && this.tipo !== "individual"; }
  /** (V15) Pessoa desta carteira ligada ao meu login. Sem servidor, vale a escolha "Neste aparelho, eu sou". */
  meuLigado(){
    const a = this.ativos(), l = a.find(m => m.uid && m.uid === Carteira.eu); if (l) return l.id;
    return Carteira.euPorAparelho && !a.some(m => m.uid) ? this.meuIdAparelho() : null;
  }
  meuIdAparelho(){ const m = U.lsGet(`mam-me-${this.id}`); return this.ativos().some(x => x.id === m) ? m : this.ativos()[0]?.id; }
  /** "Eu" nesta carteira: a pessoa ligada ao meu login ou, senão, a escolhida neste aparelho */
  meuId(){ const a = this.ativos(), l = a.find(m => m.uid && m.uid === Carteira.eu); return l ? l.id : this.meuIdAparelho(); }
  /* ================= (v3.0.0) renda REAL: só receitas lançadas =================
     Nada de renda digitada/prevista. A renda de uma pessoa num período é a soma das receitas lançadas para ela.
     Pessoa com login: o servidor manda os totais por dia de todas as carteiras dela (Carteira.entradas).
     Sem login ou sem servidor: as receitas desta carteira recebidas por ela. */
  static entradas = new Map();   // uid → [{d: "AAAA-MM-DD", v: valor}]
  static lancDe = null;          // (w) => lançamentos da carteira (ligado pelo App)
  rendaMembroNo(m, p){
    if (!m || !p) return 0;
    if (m.uid && Carteira.entradas.has(m.uid)) return Carteira.entradas.get(m.uid).reduce((s, x) => s + (x.d >= p.start && x.d <= p.end ? x.v : 0), 0);
    const l = Carteira.lancDe ? Carteira.lancDe(this) : [];
    return Financas.soma(Financas.efetivos(Financas.noPeriodo(p, l)).filter(e => Financas.tipo(e) === "income" && (!this.multi || e.receivedBy === m.id)));
  }
  /** Mês financeiro (respeita o dia de início) que contém a data: {off, p} */
  periodoDa(data){
    const d = new Date(data + "T12:00:00"), t = new Date();
    const est = (d.getFullYear() - t.getFullYear()) * 12 + d.getMonth() - t.getMonth();
    for (const off of [est, est - 1, est + 1, est - 2, est + 2]){ const p = this.periodo(off, "mes"); if (data >= p.start && data <= p.end) return {off, p}; }
    return {off: est, p: this.periodo(est, "mes")};
  }
  /** (v3.0.0) Base da "com Razão %" de um gasto: as receitas lançadas no MÊS ANTERIOR FECHADO à data do gasto.
      Se alguém não teve receita lançada nesse mês (ex.: primeiro mês), divide meio a meio. */
  baseRazao(data = U.today()){
    const {off} = this.periodoDa(data), p = this.periodo(off - 1, "mes"), a = this.ativos();
    const v = Object.fromEntries(a.map(m => [m.id, this.rendaMembroNo(m, p)]));
    return {p, v, ok: a.length > 0 && a.every(m => v[m.id] > 0)};
  }
  razaoPelaRenda(data){ return this.baseRazao(data).ok; }
  partesRazao(data = U.today()){
    const b = this.baseRazao(data); if (!b.ok) return this.partesIguais();
    const a = this.ativos(), tot = a.reduce((s, m) => s + b.v[m.id], 0);
    return Object.fromEntries(a.map(m => [m.id, b.v[m.id] / tot * 100]));
  }
  partesIguais(){ const a = this.ativos(); return Object.fromEntries(a.map(m => [m.id, 100 / a.length])); }
  rotuloRazaoEm(data){ const r = this.partesRazao(data); return this.ativos().map(m => Math.round(r[m.id])).join(":"); }
  get rotuloRazao(){ return this.rotuloRazaoEm(U.today()); }
  /** Texto curto explicando a base da Razão (para dicas) */
  textoRazao(data = U.today()){
    const b = this.baseRazao(data), mes = b.p.label;
    return b.ok ? `Proporcional às receitas lançadas em ${mes}: ${this.ativos().map(m => `${U.esc(m.name)} ${U.money(b.v[m.id])} (${Math.round(this.partesRazao(data)[m.id])}%)`).join(" · ")}`
      : `Ainda não há receita lançada de todos em ${mes} (mês anterior fechado): por enquanto divide meio a meio.`;
  }

  /* ================= categorias em árvore =================
     Lista plana com parent (null = raiz). A raiz guarda cor e grupo 50/30/20; as filhas herdam. */
  cats(){ return (this.d.categories && this.d.categories.length) ? this.d.categories : Config.CATS_ANTIGAS; }
  catBruta(id){ return this.cats().find(c => c.id === id); }
  cadeia(id){ const out = []; let c = this.catBruta(id), n = 0; while (c && n++ < 10){ out.unshift(c); c = c.parent ? this.catBruta(c.parent) : null; } return out; }
  /** Categoria com informações herdadas: color, group, rootId, rootName, path ("A › B › C"), depth */
  cat(id){
    const ch = this.cadeia(id);
    if (!ch.length) return {id, name: "Outros", color: "#5d6b7a", path: "Outros", group: this.potesGasto()[0] || "des", rootId: id, rootName: "Outros", depth: 1};
    const c = ch[ch.length - 1], r = ch[0];
    return {...c, color: r.color || "#5d6b7a", group: this.poteDaRaiz(r), rootId: r.id, rootName: r.name, path: ch.map(x => x.name).join(" › "), depth: ch.length};
  }
  static grupoDaRaiz(r){ return r.group || Config.GRUPO_PADRAO[r.id] || "des"; }
  filhas(pai){ return this.cats().filter(c => (c.parent || null) === (pai || null)); }
  raizes(){ return this.filhas(null); }
  raizesDoGrupo(g){ return this.raizes().filter(c => !c.archived && this.poteDaRaiz(c) === g); }
  /** (v3.4.0) A categoria é de um pote de guardar (aporte)? */
  ehGuardar(id){ return !!this.pote(this.grupoDe(id))?.guardar; }
  grupoDe(id){ return this.cat(id).group; }
  /** ids da categoria e de todas as descendentes */
  descendentes(id){ const out = new Set([id]); let cresceu = true; while (cresceu){ cresceu = false; for (const c of this.cats()) if (c.parent && out.has(c.parent) && !out.has(c.id)){ out.add(c.id); cresceu = true; } } return out; }
  catPadrao(tipo){ const ids = tipo === "aporte" ? this.potesGuardar() : this.potesGasto(); for (const g of ids){ const r = this.raizesDoGrupo(g)[0]; if (r) return r.id; } return (this.raizes()[0] || {id: "outros"}).id; }

  /* ================= projetos ================= */
  projetos(){ return this.d.projects || []; }
  projetosAtivos(){ return this.projetos().filter(p => !p.archived); }
  projeto(id){ return this.projetos().find(p => p.id === id); }

  /* ================= renda, regra 50/30/20 e metas ================= */
  /** (v3.0.0) Renda REAL da carteira no período: receitas lançadas de todas as pessoas (individual, casal ou grupo) */
  renda(p = this.periodo(0, "mes")){ return this.ativos().reduce((s, m) => s + this.rendaMembroNo(m, p), 0); }
  /* ---------- (v3.4.0) divisão do orçamento em potes ---------- */
  /** regra (50/30/20, padrão), potes (6 potes) ou meu (do meu jeito) */
  modelo(){ return ["potes", "meu"].includes(this.d.modelo) ? this.d.modelo : "regra"; }
  /** % do 50/30/20 (guardados em groups, como até a v3.3.0) */
  percentuaisRegra(){ return {nec: 50, des: 30, inv: 20, ...(this.d.groups || {})}; }
  static potesPadrao(){ return Config.POTES6.map(x => ({...x})); }
  /** Potes do modelo atual: [{id, name, short, color, pct, guardar}] (guardar = aportes, como a Reserva do 50/30/20) */
  potes(){
    const m = this.modelo(), norm = x => ({id: String(x.id), name: x.name || "Pote", short: x.short || x.name || "Pote", color: x.color || "#5d6b7a", pct: +x.pct || 0, guardar: !!x.guardar});
    if (m === "regra"){ const g = this.percentuaisRegra(); return Config.GRUPOS.map(x => norm({...x, pct: g[x.id], guardar: x.id === "inv"})); }
    const l = m === "meu" ? (this.d.potesMeu?.length ? this.d.potesMeu : this.d.potes6?.length ? this.d.potes6 : Carteira.potesPadrao()) : (this.d.potes6?.length ? this.d.potes6 : Carteira.potesPadrao());
    return l.map(norm);
  }
  pote(id){ const l = this.potes(); return l.find(x => x.id === id) || l.find(x => !x.guardar) || l[0]; }
  potesGasto(){ return this.potes().filter(x => !x.guardar).map(x => x.id); }
  potesGuardar(){ return this.potes().filter(x => x.guardar).map(x => x.id); }
  /** % de cada pote: {id: pct} */
  percentuais(){ return Object.fromEntries(this.potes().map(x => [x.id, x.pct])); }
  /** Pote de uma categoria-raiz. No 50/30/20 é o grupo de sempre; nos outros modelos, o pote escolhido ou o mais parecido. */
  poteDaRaiz(r){
    const grp = r?.group || Config.GRUPO_PADRAO[r?.id] || "des";
    if (this.modelo() === "regra") return ["nec", "des", "inv"].includes(grp) ? grp : "des";
    const l = this.potes(), ids = new Set(l.map(x => x.id));
    for (const k of [r?.pote, Config.MAPA_POTES[r?.id], grp, Config.MAPA_POTES[grp]]) if (k && ids.has(k)) return k;
    return ((grp === "inv" ? l.find(x => x.guardar) : null) || l.find(x => !x.guardar) || l[0]).id;
  }
  /** (v3.1.1) "50/30/20" com os % escolhidos (ex.: "60/25/15"); nos potes, os % em ordem (ex.: "30/25/15/15/10/5") */
  static rotuloRegra(g){ const f = v => String(U.r2(+v || 0)).replace(".", ","); return Object.values(g).map(f).join("/"); }
  rotuloRegra(){ return Carteira.rotuloRegra(this.percentuais()); }
  /** Título da divisão: "Regra 50/30/20", "6 potes" ou "Divisão em N potes" */
  tituloDivisao(){ const m = this.modelo(), n = this.potes().length; return m === "regra" ? `Regra ${this.rotuloRegra()}` : m === "potes" ? `${n} potes` : `Divisão em ${n} potes`; }
  /** Metas valem só no mês e no ano; em % usam a renda real DO PRÓPRIO período (no ano, as receitas do ano) */
  static temMeta(p){ return !p || p.unit === "mes" || p.unit === "ano"; }
  limiteGrupo(g, p = this.periodo(0, "mes")){ return Carteira.temMeta(p) ? this.renda(p) * (+this.percentuais()[g] || 0) / 100 : 0; }
  /** "percent" = metas em % da renda; "valor" = limites em R$ (carteiras antigas) */
  modoMeta(){ return this.d.budgetMode || ((+this.d.budgetTotal || Object.keys(this.d.budgets || {}).length) ? "valor" : "percent"); }
  /** Limite total de gastos: % definido, senão Necessidades + Desejos */
  limiteTotal(p = this.periodo(0, "mes")){
    if (!Carteira.temMeta(p)) return 0;
    if (this.modoMeta() === "valor") return (+this.d.budgetTotal || 0) * Carteira.fatorMeta(p);
    const pct = +this.d.budgetTotalPct || this.potes().filter(x => !x.guardar).reduce((t, x) => t + x.pct, 0);   // (v3.4.0) soma dos potes de gasto
    return this.renda(p) * pct / 100;
  }
  limiteCat(id, p = this.periodo(0, "mes")){
    if (!Carteira.temMeta(p)) return 0;
    return this.modoMeta() === "percent" ? this.renda(p) * (+(this.d.budgetsPct || {})[id] || 0) / 100 : (+(this.d.budgets || {})[id] || 0) * Carteira.fatorMeta(p);
  }
  metaCat(id){ return this.modoMeta() === "percent" ? (this.d.budgetsPct || {})[id] : (this.d.budgets || {})[id]; }

  /* ================= períodos ================= */
  /** Período da visão: dia, semana (dom–sáb), mês (respeita o dia de início) ou ano. off = deslocamento a partir do atual. */
  periodo(off, unidade){
    const t = new Date();
    if (unidade === "dia"){
      const s = new Date(t.getFullYear(), t.getMonth(), t.getDate() + off);
      const label = off === 0 ? "Hoje" : off === -1 ? "Ontem" : off === 1 ? "Amanhã" : U.cap(s.toLocaleDateString("pt-BR", {weekday: "short", day: "2-digit", month: "short"}));
      return {start: U.ds(s), end: U.ds(s), label, unit: "dia", short: `${U.pad(s.getDate())}/${U.pad(s.getMonth() + 1)}`};
    }
    if (unidade === "semana"){
      const s = new Date(t.getFullYear(), t.getMonth(), t.getDate() - t.getDay() + off * 7), e = new Date(s.getFullYear(), s.getMonth(), s.getDate() + 6);
      const f = d => d.toLocaleDateString("pt-BR", {day: "2-digit", month: "short"}).replace(".", "");
      return {start: U.ds(s), end: U.ds(e), label: `${f(s)} – ${f(e)}`, unit: "semana", short: `${U.pad(s.getDate())}/${U.pad(s.getMonth() + 1)}`};
    }
    if (unidade === "ano"){ const y = t.getFullYear() + off; return {start: `${y}-01-01`, end: `${y}-12-31`, label: String(y), unit: "ano", short: String(y)}; }
    const rg = this.regraRenda; if (rg) return rg.periodo(off, t);   // (v3.3.0) mês começa no dia da renda de uma pessoa
    const d = this.diaInicio; let y = t.getFullYear(), m = t.getMonth();
    if (t.getDate() < d) m--;
    m += off;
    const s = new Date(y, m, d), e = new Date(y, m + 1, d - 1), mes = s.toLocaleDateString("pt-BR", {month: "long"});
    const label = d === 1 ? `${U.cap(mes)} ${s.getFullYear()}` : `${s.toLocaleDateString("pt-BR", {day: "2-digit", month: "short"})} – ${e.toLocaleDateString("pt-BR", {day: "2-digit", month: "short"})}`;
    return {start: U.ds(s), end: U.ds(e), label, unit: "mes", short: s.toLocaleDateString("pt-BR", {month: "short"}).replace(".", "")};
  }
  /** Meta é mensal: vale 12× no ano e não aparece em dia/semana */
  static fatorMeta(p){ return p.unit === "mes" ? 1 : p.unit === "ano" ? 12 : 0; }

  /* ================= migração para a V06 (só acrescenta) ================= */
  /** Marca o grupo das raízes, cria as subcategorias sugeridas onde não há nenhuma e as categorias de Reserva/Investimento. */
  patchMigracao(){
    if ((+this.d.catVersion || 0) >= 6) return null;
    const lista = this.cats().map(c => ({...c}));
    lista.forEach(c => { if (!c.parent){ c.parent = null; if (!c.group) c.group = Config.GRUPO_PADRAO[c.id] || "des"; } });
    const tem = id => lista.some(c => c.id === id);
    for (const no of Config.ARVORE){
      if (!tem(no.id) && no.group !== "inv") continue;   // padrão que o usuário removeu não volta
      if (!tem(no.id)) lista.push({id: no.id, name: no.name, color: no.color, group: no.group, parent: null});
      if (no.children && !lista.some(c => c.parent === no.id)) for (const c of Config.achatar(no.children, no.id)) if (!tem(c.id)) lista.push(c);
    }
    return {categories: lista, catVersion: 6, groups: {...this.percentuaisRegra()}};
  }
  /** Documento de uma carteira nova */
  static nova({nome, tipo, nomes, eu}){
    return {name: nome, type: tipo, monthStart: 1, defaultSplit: "equal", budgetMode: "percent", budgetTotal: 0, budgets: {}, budgetTotalPct: 0, budgetsPct: {},
      members: nomes.map((n, i) => ({id: U.uid(), name: n, color: Config.CORES[i % Config.CORES.length], weight: 1, ...(i === 0 && eu ? {uid: eu} : {})})),
      categories: Config.achatar(Config.ARVORE), catVersion: 6, groups: {nec: 50, des: 30, inv: 20}, createdAt: Date.now()};
  }
}
