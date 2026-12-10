/* Meio a Meio com Razão — js/nucleo/renda.js  (v3.3.0)
   DiasUteis: feriados nacionais (fixos e móveis, pela Páscoa), feriados da cidade e regra do sábado.
   RegraRenda: quando uma renda cai (dia fixo com antecipa/adia/mantém, Nº dia útil, ou sem dia certo).
   InicioMes: quando o mês financeiro começa (dia 1, num dia escolhido ou no dia em que a renda cai) e o período de cada mês.
   Tudo em datas locais "AAAA-MM-DD" (sem fuso), como o resto do app. */
"use strict";

class DiasUteis {
  /** @param {{sabado?:boolean, moveis?:boolean, extras?:{md:string,nome:string}[]}} r */
  constructor(r = {}){ this.sabado = !!r.sabado; this.moveis = r.moveis !== false; this.extras = Array.isArray(r.extras) ? r.extras : []; this.cache = new Map(); }
  static FIXOS = [["01-01", "Confraternização universal"], ["04-21", "Tiradentes"], ["05-01", "Dia do Trabalho"], ["09-07", "Independência"], ["10-12", "Nossa Senhora Aparecida"],
    ["11-02", "Finados"], ["11-15", "Proclamação da República"], ["11-20", "Consciência Negra"], ["12-25", "Natal"]];
  /** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher) */
  static pascoa(y){
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    return new Date(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1);
  }
  /** Feriados do ano: Map "AAAA-MM-DD" → nome */
  feriados(y){
    if (this.cache.has(y)) return this.cache.get(y);
    const f = new Map(DiasUteis.FIXOS.map(([md, n]) => [`${y}-${md}`, n])), p = DiasUteis.pascoa(y);
    const mov = (n, nome) => { const d = new Date(p); d.setDate(d.getDate() + n); f.set(U.ds(d), nome); };
    mov(-2, "Sexta-feira Santa");
    if (this.moveis){ mov(-48, "Carnaval"); mov(-47, "Carnaval"); mov(60, "Corpus Christi"); }
    for (const x of this.extras) if (/^\d{2}-\d{2}$/.test(x.md || "")) f.set(`${y}-${x.md}`, x.nome || "Feriado local");
    this.cache.set(y, f); return f;
  }
  ehUtil(d){ const w = d.getDay(); if (w === 0 || (w === 6 && !this.sabado)) return false; return !this.feriados(d.getFullYear()).has(U.ds(d)); }
  /** n-ésimo dia útil do mês m (0-11) */
  nUtil(y, m, n){ const d = new Date(y, m, 1); let c = 0; for (let i = 0; i < 45; i++){ if (this.ehUtil(d) && ++c >= n) return d; d.setDate(d.getDate() + 1); } return d; }
  /** Dia fixo; "dia 31" vira o último dia nos meses curtos. ajuste: antecipa | adia | mantem */
  fixo(y, m, dia, ajuste = "antecipa"){
    const d = new Date(y, m, Math.min(dia, new Date(y, m + 1, 0).getDate()));
    if (ajuste === "mantem") return d;
    const passo = ajuste === "adia" ? 1 : -1; for (let i = 0; i < 12 && !this.ehUtil(d); i++) d.setDate(d.getDate() + passo);
    return d;
  }
}

class RegraRenda {
  static MODOS = [["fixo", "Num dia fixo"], ["util", "No Nº dia útil"], ["variavel", "Sem dia certo"]];
  static AJUSTES = [["antecipa", "Antecipa"], ["adia", "Adia"], ["mantem", "Mantém"]];
  /** @param {{id?:string, nome?:string, valor?:number, modo?:string, dia?:number, n?:number, ajuste?:string}} d */
  constructor(d = {}){
    this.id = d.id || "principal"; this.nome = d.nome || "Salário"; this.valor = +d.valor || 0;
    this.modo = ["fixo", "util", "variavel"].includes(d.modo) ? d.modo : "variavel";
    this.dia = Math.min(31, Math.max(1, +d.dia || 5)); this.n = Math.min(15, Math.max(1, +d.n || 5));
    this.ajuste = ["antecipa", "adia", "mantem"].includes(d.ajuste) ? d.ajuste : "antecipa";
  }
  get temDia(){ return this.modo !== "variavel"; }
  /** Data em que cai no mês m do ano y (Date) ou null quando não tem dia certo */
  data(y, m, du){ return this.modo === "fixo" ? du.fixo(y, m, this.dia, this.ajuste) : this.modo === "util" ? du.nUtil(y, m, this.n) : null; }
  /** "dia 5" / "5º dia útil" / "sem dia certo" */
  get texto(){ return this.modo === "fixo" ? `todo dia ${this.dia}` : this.modo === "util" ? `${this.n}º dia útil` : "sem dia certo"; }
}

/** Quando o mês financeiro começa e o período de cada mês */
class InicioMes {
  static TIPOS = [["um", "No dia 1"], ["dia", "Num dia que eu escolho"], ["renda", "No dia em que a renda cai"]];
  /** @param {{tipo:string, dia:number, renda?:RegraRenda, du?:DiasUteis}} o */
  constructor({tipo = "dia", dia = 1, renda = null, du = null}){
    this.du = du || new DiasUteis(); this.renda = renda;
    this.tipo = tipo === "renda" && renda?.temDia ? "renda" : tipo === "um" ? "um" : "dia";
    this.dia = this.tipo === "um" ? 1 : Math.min(28, Math.max(1, +dia || 1));
  }
  /** Primeiro dia do mês financeiro de (y, m) */
  inicio(y, m){
    const t = new Date(y, m, 1); y = t.getFullYear(); m = t.getMonth();
    return this.tipo === "renda" ? this.renda.data(y, m, this.du) : new Date(y, m, this.dia);
  }
  /** Período do mês financeiro a off meses do atual (0 = o que contém hoje) */
  periodo(off = 0, hoje = new Date()){
    const h = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
    let y = h.getFullYear(), m = h.getMonth();
    if (h < this.inicio(y, m)) m--;   // ainda não chegou o início deste mês: está no período que começou no mês passado
    else if (h >= this.inicio(y, m + 1)) m++;   // o início do mês seguinte foi antecipado para este mês (ex.: dia 1º feriado)
    m += off;
    const s = this.inicio(y, m), prox = this.inicio(y, m + 1), e = new Date(prox); e.setDate(e.getDate() - 1);
    const ref = new Date(y, m, 1), mes = ref.toLocaleDateString("pt-BR", {month: "long"});
    const f = d => d.toLocaleDateString("pt-BR", {day: "2-digit", month: "short"});
    const label = s.getDate() === 1 && e.getDate() === new Date(s.getFullYear(), s.getMonth() + 1, 0).getDate() ? `${U.cap(mes)} ${ref.getFullYear()}` : `${f(s)} – ${f(e)}`;
    return {start: U.ds(s), end: U.ds(e), label, unit: "mes", short: ref.toLocaleDateString("pt-BR", {month: "short"}).replace(".", ""), mes: U.cap(mes)};
  }
}

/** (v3.3.0) Rendas previstas de uma pessoa num intervalo, marcando as que já foram lançadas como Receita */
class RendaPrevista {
  /** @param {Perfil} pf @param {string} ini @param {string} fim @param {{d:string,v:number}[]} entradas receitas lançadas da pessoa (todas as carteiras) */
  static de(pf, ini, fim, entradas = []){
    if (!pf?.rendasComDia?.length) return [];
    const a = U.pd(ini), b = U.pd(fim), out = [], usadas = new Set();
    for (let y = a.getFullYear(), m = a.getMonth() - 1; new Date(y, m, 1) <= new Date(b.getFullYear(), b.getMonth() + 1, 1); m++){
      for (const {renda, data} of pf.rendasNoMes(y, m)){
        if (data < ini || data > fim) continue;
        // recebida: alguma receita lançada de 7 dias antes até 15 dias depois (e, com valor esperado, de pelo menos metade dele)
        const de = U.addDays(data, -7), ate = U.addDays(data, 15);
        const i = entradas.findIndex((e, k) => !usadas.has(k) && e.d >= de && e.d <= ate && (!renda.valor || +e.v >= renda.valor * .5));
        if (i >= 0) usadas.add(i);
        out.push({renda, data, recebida: i >= 0, valor: renda.valor});
      }
    }
    return out.sort((x, y) => x.data.localeCompare(y.data));
  }
  /** Soma do que ainda falta cair */
  static falta(lista){ return lista.filter(x => !x.recebida).reduce((s, x) => s + (x.valor || 0), 0); }
}
