/* Meio a Meio com Razão — js/nucleo/instituicoes.js  (v3.2.0)
   Instituicoes: busca de bancos e instituições enquanto a pessoa digita (nome ou código do banco), com os mais usados
   primeiro. Os dados vêm de vendor/instituicoes.js (lista oficial do Banco Central guardada no app). Não desenha nada. */
"use strict";

class Instituicoes {
  /** Mais usados: aparecem com a busca vazia e ganham prioridade nos resultados */
  static POPULARES = ["Nubank", "Itaú", "Bradesco", "Banco do Brasil", "Caixa", "Santander", "Inter", "C6 Bank", "Mercado Pago", "PicPay", "PagBank", "Sicoob", "Sicredi", "BTG Pactual", "Neon"];
  static get lista(){ return window.INSTITUICOES || []; }
  static norm(t){ return String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
  /** {nome, compe} pelo nome exato */
  static porNome(nome){ const n = Instituicoes.norm(nome).trim(), i = Instituicoes.lista.find(x => x[0] === nome) || Instituicoes.lista.find(x => Instituicoes.norm(x[0]) === n); return i ? {nome: i[0], compe: i[1]} : null; }
  /** Até n resultados para o texto digitado: começa com > alguma palavra começa com > contém; código do banco também vale */
  static buscar(texto, n = 8){
    const q = Instituicoes.norm(texto).trim(), pop = Instituicoes.POPULARES;
    if (!q) return pop.map(nome => Instituicoes.porNome(nome) || {nome, compe: ""});
    const semZeros = q.replace(/^0+/, "");
    const pontos = ([nome, compe]) => {
      const t = Instituicoes.norm(nome), p = pop.indexOf(nome);
      let base = t.startsWith(q) ? 0 : t.split(/[\s\-.]+/).some(w => w.startsWith(q)) ? 1 : t.includes(q) ? 2 : (compe && /^\d+$/.test(q) && compe.replace(/^0+/, "") === semZeros) ? 0 : 9;
      return base * 1000 + (p >= 0 ? p : 100) + (compe ? 0 : 200);
    };
    return Instituicoes.lista.map(i => [i, pontos(i)]).filter(x => x[1] < 9000).sort((a, b) => a[1] - b[1]).slice(0, n).map(([i]) => ({nome: i[0], compe: i[1]}));
  }
  /** "Nubank" → "NU"; "Banco do Brasil" → "BB"; "C6 Bank" → "C6" */
  static sigla(nome){
    const n = String(nome || "?").trim(), banco = /^(bco|banco)\s+/i.test(n);
    const p = n.replace(/^(bco|banco)\s+/i, "").split(/\s+/).filter(w => w && !/^(do|da|de|dos|das|e|s\.?a\.?)$/i.test(w));
    if (!p.length) return "?";
    if (/\d/.test(p[0]) && p[0].length <= 3) return p[0].toUpperCase();   // C6, BV2…
    if (p.length === 1) return banco ? ("B" + p[0][0]).toUpperCase() : p[0].slice(0, 2).toUpperCase();
    return (p[0][0] + p[1][0]).toUpperCase();
  }
  /** Cor estável a partir do nome (a mesma instituição sempre tem a mesma cor) */
  static cor(nome){ let h = 0; for (const ch of String(nome || "")) h = (h * 31 + ch.charCodeAt(0)) % 360; return `hsl(${h} 42% 32%)`; }
}
