/* Meio a Meio com Razão — js/formularios/leitor-frase.js
   LeitorFrase: transforma uma frase ("mercado 230 pix pessoa002 pagou 60:40") em campos do lançamento.
   Pelo link do claude.ai usa a IA (claude.use("sample")); sem ela, usa o leitor local por palavras-chave. */
"use strict";

class LeitorFrase {
  static amostra = null; static desligada = false; static pronta = false;
  /** Resolve a IA uma vez por visita (null quando não houver) */
  static obterIA(repo){
    if (LeitorFrase.desligada || !repo.nuvem || !(window.claude && typeof claude.use === "function")) return Promise.resolve(null);
    if (!LeitorFrase.amostra) LeitorFrase.amostra = Promise.race([claude.use("sample").catch(() => null), new Promise(r => setTimeout(() => r(null), 10000))]);
    return LeitorFrase.amostra;
  }

  /** @param {Carteira} c */
  constructor(c){ this.c = c; }

  /** @returns {Promise<{dados:object, viaIA:boolean}>} */
  async ler(texto, tipoAtual, repo){
    const ia = await LeitorFrase.obterIA(repo);
    if (ia){
      try { return {dados: await ia.json(this.prompt(texto, tipoAtual), {modelTier: "quick"}), viaIA: true}; }
      catch(e){ if (["not_granted", "sampling_disabled", "not_declared", "capability_disabled", "capability_removed"].includes(e?.code)){ LeitorFrase.desligada = true; LeitorFrase.pronta = false; } }
    }
    return {dados: this.lerLocal(texto, tipoAtual), viaIA: false};
  }

  prompt(texto, tipoAtual){
    const c = this.c, t = U.today(), eu = c.nomeDe(c.meuId());
    const caminho = cat => ({id: cat.id, caminho: c.cat(cat.id).path});
    const ctx = {
      hoje: `${t} (${U.pd(t).toLocaleDateString("pt-BR", {weekday: "long"})})`, eu,
      pessoas: c.ativos().map(m => ({id: m.id, nome: m.name})),
      categorias_despesa: c.cats().filter(x => !x.archived && !c.ehGuardar(x.id)).map(caminho),
      categorias_aporte: c.cats().filter(x => !x.archived && c.ehGuardar(x.id)).map(caminho),
      categorias_receita: Config.CATS_RECEITA.map(x => ({id: x.id, nome: x.name})),
      formas_pagamento: Config.PAGAMENTOS.map(p => ({id: p.id, nome: p.name})),
      projetos: c.projetosAtivos().map(p => ({id: p.id, nome: p.name})),
      razao_padrao: c.multi ? c.rotuloRazao : null
    };
    return `Você preenche um formulário de app brasileiro de despesas compartilhadas a partir de uma frase curta do usuário.
Contexto (use SOMENTE estes ids): ${JSON.stringify(ctx)}

Tipo escolhido na tela (use se a frase não disser outro): ${tipoAtual}
Frase do usuário: """${texto.slice(0, 200)}"""

Responda só com um objeto JSON com estas chaves (use null quando a frase não disser):
{"kind":"expense"|"income"|"aporte"|"settle" (aporte = dinheiro guardado/investido),"amount":número (valor em reais; se for parcelado, o valor como dito),"desc":nome curto do item/produto em português sem valor nem nomes,"note":descritivo opcional com detalhes que a frase trouxer (loja, motivo) ou null,"cat":id da categoria MAIS ESPECÍFICA que couber (despesa, aporte ou receita conforme kind),"date":"AAAA-MM-DD","paidBy":id da pessoa que pagou (ou recebeu, se receita; "eu"/"paguei" = ${JSON.stringify(eu)}),"split":"equal" (meio a meio)|"ratio" (com razão, proporcional à renda)|"custom"|null,"custom":{id_pessoa: percentual}|null,"pay":id|null,"installments":inteiro|null,"amountIsInstallment":true se o valor dito é o de cada parcela,"project":id|null,"bill":true se for conta a pagar ainda não paga (ex.: "vence dia 10"),"from":id (acerto: quem pagou),"to":id (acerto: quem recebeu)}
Exemplo: {"kind":"expense","amount":230,"desc":"Mercado","note":null,"cat":"mercado","date":"${t}","paidBy":"...","split":"ratio","custom":null,"pay":"pix","installments":null,"amountIsInstallment":false,"project":null,"bill":false,"from":null,"to":null}`;
  }

  /** Leitor local: números, "10x", "60:40", datas simples, nomes, formas de pagamento e palavras-chave de categoria */
  lerLocal(texto, tipoAtual){
    const c = this.c, r = {}, ms = c.ativos(); let s = " " + U.norm(texto) + " ", m;
    const tira = re => { const x = s.match(re); if (x) s = s.replace(x[0], " "); return x; };
    if ((m = tira(/(?<![a-z0-9])(\d{1,2})\s*(x|vezes)\b/))) r.installments = +m[1];
    if ((m = tira(/(?<![a-z0-9])(\d{1,3})\s*[:/]\s*(\d{1,3})(?:\s*[:/]\s*(\d{1,3}))?\b(?!\s*\/\d)/))){
      const partes = [m[1], m[2], m[3]].filter(Boolean).map(Number);
      if (partes.length === ms.length){ const tot = partes.reduce((a, b) => a + b, 0); r.split = partes.map(x => Math.round(x)).join(":") === c.rotuloRazao ? "ratio" : "custom"; r.custom = Object.fromEntries(ms.map((x, i) => [x.id, partes[i] / tot * 100])); }
    }
    if (/meio a meio|metade|dividido igual|\bigual\b/.test(s)) r.split = "equal";
    if (/com razao|proporcional|pela renda/.test(s)) r.split = "ratio";
    if ((m = tira(/\b(anteontem|ontem|hoje|amanha)\b/))) r.date = U.addDays(U.today(), {anteontem: -2, ontem: -1, hoje: 0, amanha: 1}[m[1]]);
    else if ((m = tira(/\b(?:dia\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/))){ const y = m[3] ? (m[3].length === 2 ? "20" + m[3] : m[3]) : U.today().slice(0, 4); r.date = `${y}-${U.pad(m[2])}-${U.pad(m[1])}`; }
    else if ((m = tira(/\b(?:vence|vencimento|venc)\s*(?:dia|em|no dia)?\s*(\d{1,2})\b/))){ const t = U.pd(U.today()); let d = new Date(t.getFullYear(), t.getMonth(), +m[1]); if (U.ds(d) < U.today()) d = new Date(t.getFullYear(), t.getMonth() + 1, +m[1]); r.date = U.ds(d); r.bill = true; }
    if (/\b(vence|vencimento|a pagar|boleto para pagar)\b/.test(s)) r.bill = true;
    if ((m = tira(/(?<![a-z0-9])(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?:\s*(reais|conto|pila))?/))) r.amount = U.parseMoney(m[1]);   // (V11) ignora números grudados em nomes como pessoa002
    if (r.installments && /\b(cada|parcela de|de cada)\b/.test(s)) r.amountIsInstallment = true;
    const palavrasPg = {pix: ["pix"], debito: ["debito"], credito: ["credito", "cartao"], dinheiro: ["dinheiro", "especie"], boleto: ["boleto"], outro: []};
    for (const p of Config.PAGAMENTOS){ const hit = palavrasPg[p.id].find(x => s.includes(" " + x)); if (hit){ r.pay = p.id; s = s.replace(hit, " "); break; } }
    const receita = /\b(recebi|salario|receita|renda|freela|reembolso)\b/.test(s);
    if ((receita || tipoAtual === "income") && tipoAtual !== "settle"){ r.kind = receita ? "income" : tipoAtual; if (r.kind === "income") r.cat = /reembolso/.test(s) ? "reembolso" : /salario/.test(s) ? "salario" : /freela|extra/.test(s) ? "extra" : "outras"; }
    if (/\bacerto\b|\bdevolvi\b/.test(s)) r.kind = "settle";
    for (const x of ms){ const n = U.norm(x.name);
      if (new RegExp(`\\b${n}\\s+(pagou|paga|recebeu|pago)`).test(s) || new RegExp(`(pago|pagou|paga) (por|pela|pelo) ${n}\\b`).test(s)) r.paidBy = x.id;
      if (r.kind === "settle"){ if (new RegExp(`\\b${n}\\b.*(pagou|deu|devolveu)`).test(s)) r.from = x.id; else if (s.includes(" " + n)) r.to = x.id; }
      s = s.replace(new RegExp(`\\b${n}\\b`, "g"), " "); }
    if (!r.paidBy && /\b(eu paguei|paguei|eu recebi|recebi)\b/.test(s)) r.paidBy = c.meuId();
    if (/\b(guardei|aporte|aportei|investi|apliquei|reserva|poupanca)\b/.test(s) && tipoAtual !== "settle") r.kind = "aporte";
    if (/\b(saquei|saque|sacar|saquar)\b/.test(s) && tipoAtual !== "settle"){ r.kind = "transfer"; r.modo = "saque"; }   // (v2.2.0) saque: banco → dinheiro
    // (v3.5.1) transferir, depositar e pagar a fatura do cartão
    else if (/\bfatura\b/.test(s) && tipoAtual !== "settle"){ r.kind = "transfer"; r.modo = "fatura"; }
    else if (/\b(depositei|deposito|depositar)\b/.test(s) && tipoAtual !== "settle"){ r.kind = "transfer"; r.modo = "deposito"; }
    else if (/\b(transferi|transferencia|transferir|transfiro)\b/.test(s) && tipoAtual !== "settle"){ r.kind = "transfer"; r.modo = "entre"; }
    const tipo = r.kind || tipoAtual;
    if (tipo !== "income" && tipo !== "transfer"){ const cat = this.melhorCategoria(texto, tipo === "aporte" ? c.potesGuardar() : c.potesGasto()); if (cat) r.cat = cat; }
    const pj = c.projetosAtivos().find(p => U.norm(texto).includes(U.norm(p.name))); if (pj) r.project = pj.id;
    const ruido = ["pix", "débito", "debito", "crédito", "credito", "cartão", "cartao", "dinheiro", "boleto", "pagou", "paguei", "recebeu", "recebi", "no", "na", "em", "de", "por", "pelo", "pela", "hoje", "ontem", "anteontem", "amanhã", "amanha", "meio a meio", "com razão", "com razao", "proporcional", "vence", "dia", "cada", "parcela", "eu", "x", "vezes", "o", "a", ...ms.map(x => x.name)];
    r.desc = U.cap(String(texto).replace(new RegExp(`(?<![\\p{L}\\d])(${ruido.join("|")})(?![\\p{L}\\d])`, "giu"), " ").replace(/(r\$\s*)?\d[\d.,]*\s*(x|vezes|reais)?/gi, " ").replace(/[:/]+/g, " ").replace(/\s+/g, " ").trim()).slice(0, 40);
    return r;
  }
  /** Categoria mais específica: pontua o nome e as palavras-chave da categoria e dos "pais" que aparecem no texto */
  melhorCategoria(texto, grupos){
    const c = this.c, cheio = " " + U.norm(texto) + " "; let melhor = null, nota = 0;
    for (const cat of c.cats()){
      if (cat.archived || !grupos.includes(c.grupoDe(cat.id))) continue;
      let n = 0;
      for (const anc of c.cadeia(cat.id)){
        const palavras = [U.norm(anc.name), ...(Config.PALAVRAS[anc.id] || [])].filter(x => x.length > 1);
        const hit = palavras.filter(x => cheio.includes(" " + x)).sort((a, b) => b.length - a.length)[0];
        if (hit) n += hit.length + (anc.id === cat.id ? 3 : 0);
      }
      if (n > nota || (n === nota && n && c.cadeia(cat.id).length < c.cadeia(melhor.id).length)){ melhor = cat; nota = n; }
    }
    return melhor?.id || null;
  }
}
