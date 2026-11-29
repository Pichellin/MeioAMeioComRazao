/* Meio a Meio com Razão — js/nucleo/carteira.js
   Classe Carteira: envolve o documento da carteira (como vem do banco) e responde perguntas sobre ela:
   pessoas e razão de divisão, categorias em árvore, grupos 50/30/20, renda, metas, projetos e períodos.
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
  /** (V15) Renda de uma pessoa: a do perfil (se ela estiver ligada a um login e tiver preenchido) ou a digitada nesta carteira */
  rendaMembro(m){ const pf = m?.uid && Carteira.perfis.get(m.uid); return pf && pf.renda() > 0 ? pf.renda() : (+m?.income || 0); }
  fonteRenda(m){ const pf = m?.uid && Carteira.perfis.get(m.uid); return pf && pf.renda() > 0 ? "perfil" : (+m?.income > 0 ? "carteira" : ""); }
  /** (V10) "com Razão %": proporcional à renda de cada pessoa. Se alguém ainda não informou a renda, usa os pesos de Ajustes. */
  get razaoPelaRenda(){ const a = this.ativos(); return a.length > 0 && a.every(m => this.rendaMembro(m) > 0); }
  partesRazao(){
    const a = this.ativos(), base = m => this.razaoPelaRenda ? this.rendaMembro(m) : (+m.weight || 1), tot = a.reduce((s, m) => s + base(m), 0);
    return Object.fromEntries(a.map(m => [m.id, base(m) / tot * 100]));
  }
  partesIguais(){ const a = this.ativos(); return Object.fromEntries(a.map(m => [m.id, 100 / a.length])); }
  get rotuloRazao(){ const r = this.partesRazao(); return this.ativos().map(m => Math.round(r[m.id])).join(":"); }

  /* ================= categorias em árvore =================
     Lista plana com parent (null = raiz). A raiz guarda cor e grupo 50/30/20; as filhas herdam. */
  cats(){ return (this.d.categories && this.d.categories.length) ? this.d.categories : Config.CATS_ANTIGAS; }
  catBruta(id){ return this.cats().find(c => c.id === id); }
  cadeia(id){ const out = []; let c = this.catBruta(id), n = 0; while (c && n++ < 10){ out.unshift(c); c = c.parent ? this.catBruta(c.parent) : null; } return out; }
  /** Categoria com informações herdadas: color, group, rootId, rootName, path ("A › B › C"), depth */
  cat(id){
    const ch = this.cadeia(id);
    if (!ch.length) return {id, name: "Outros", color: "#5d6b7a", path: "Outros", group: "des", rootId: id, rootName: "Outros", depth: 1};
    const c = ch[ch.length - 1], r = ch[0];
    return {...c, color: r.color || "#5d6b7a", group: Carteira.grupoDaRaiz(r), rootId: r.id, rootName: r.name, path: ch.map(x => x.name).join(" › "), depth: ch.length};
  }
  static grupoDaRaiz(r){ return r.group || Config.GRUPO_PADRAO[r.id] || "des"; }
  filhas(pai){ return this.cats().filter(c => (c.parent || null) === (pai || null)); }
  raizes(){ return this.filhas(null); }
  raizesDoGrupo(g){ return this.raizes().filter(c => !c.archived && Carteira.grupoDaRaiz(c) === g); }
  grupoDe(id){ return this.cat(id).group; }
  /** ids da categoria e de todas as descendentes */
  descendentes(id){ const out = new Set([id]); let cresceu = true; while (cresceu){ cresceu = false; for (const c of this.cats()) if (c.parent && out.has(c.parent) && !out.has(c.id)){ out.add(c.id); cresceu = true; } } return out; }
  catPadrao(tipo){ return (this.raizesDoGrupo(tipo === "aporte" ? "inv" : "nec")[0] || this.raizes()[0] || {id: "outros"}).id; }

  /* ================= projetos ================= */
  projetos(){ return this.d.projects || []; }
  projetosAtivos(){ return this.projetos().filter(p => !p.archived); }
  projeto(id){ return this.projetos().find(p => p.id === id); }

  /* ================= renda, regra 50/30/20 e metas ================= */
  renda(){ return this.ativos().reduce((s, m) => s + this.rendaMembro(m), 0); }
  percentuais(){ return {nec: 50, des: 30, inv: 20, ...(this.d.groups || {})}; }
  limiteGrupo(g){ return this.renda() * (+this.percentuais()[g] || 0) / 100; }
  /** "percent" = metas em % da renda; "valor" = limites em R$ (carteiras antigas) */
  modoMeta(){ return this.d.budgetMode || ((+this.d.budgetTotal || Object.keys(this.d.budgets || {}).length) ? "valor" : "percent"); }
  /** Limite total de gastos: % definido, senão Necessidades + Desejos */
  limiteTotal(){
    if (this.modoMeta() === "valor") return +this.d.budgetTotal || 0;
    const g = this.percentuais(), pct = +this.d.budgetTotalPct || ((+g.nec || 0) + (+g.des || 0));
    return this.renda() * pct / 100;
  }
  limiteCat(id){ return this.modoMeta() === "percent" ? this.renda() * (+(this.d.budgetsPct || {})[id] || 0) / 100 : (+(this.d.budgets || {})[id] || 0); }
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
    return {categories: lista, catVersion: 6, groups: {...this.percentuais()}};
  }
  /** Documento de uma carteira nova */
  static nova({nome, tipo, nomes, eu}){
    return {name: nome, type: tipo, monthStart: 1, defaultSplit: "equal", budgetMode: "percent", budgetTotal: 0, budgets: {}, budgetTotalPct: 0, budgetsPct: {},
      members: nomes.map((n, i) => ({id: U.uid(), name: n, color: Config.CORES[i % Config.CORES.length], weight: 1, ...(i === 0 && eu ? {uid: eu} : {})})),
      categories: Config.achatar(Config.ARVORE), catVersion: 6, groups: {nec: 50, des: 30, inv: 20}, createdAt: Date.now()};
  }
}
