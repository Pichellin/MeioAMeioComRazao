/* Meio a Meio com Razão — js/componentes/base.js
   Componentes visuais reutilizáveis (POO). Cada classe sabe desenhar um pedaço de tela e devolve HTML.
   Toda tela e janela monta a interface com estes blocos, então um ajuste aqui vale no app inteiro.
   Cliques são ligados por data-act (o App encaminha para o método certo). */
"use strict";

/** Atributos data-* a partir de um objeto: {id: "x", day: "2026-11-01"} → data-id="x" data-day="2026-11-01" */
const dataAttrs = (o = {}) => Object.entries(o).filter(([, v]) => v != null && v !== false).map(([k, v]) => `data-${k}="${U.esc(v)}"`).join(" ");

class Botao {
  /** @param {{texto:string, acao?:string, dados?:object, tom?:"primary"|"danger"|"", tam?:"sm"|"", titulo?:string, desativado?:boolean, tipo?:string, id?:string, aria?:string}} o */
  static html({texto, acao, dados, tom = "", tam = "", titulo, desativado, tipo = "button", id, aria, classe = ""}){
    const cls = ["btn", tom, tam, classe].filter(Boolean).join(" ");
    return `<button type="${tipo}" class="${cls}"${id ? ` id="${id}"` : ""}${acao ? ` data-act="${acao}"` : ""} ${dataAttrs(dados)}${titulo ? ` title="${U.esc(titulo)}"` : ""}${aria ? ` aria-label="${U.esc(aria)}"` : ""}${desativado ? " disabled" : ""}>${texto}</button>`;
  }
  static icone({icone, acao, dados, aria}){ return `<button type="button" class="icon-btn" data-act="${acao}" ${dataAttrs(dados)} aria-label="${U.esc(aria)}">${icone}</button>`; }
}

class Pill {
  /** tom: "" (destaque), "muted", "warn", "bad", "good" */
  static html(texto, tom = ""){ return `<span class="pill ${tom}">${texto}</span>`; }
}

class Ponto {
  static html(cor, tam = 10){ return `<span class="dot" style="background:${U.esc(cor)};width:${tam}px;height:${tam}px"></span>`; }
}

class Avatar {
  static html(m){ return `<span class="avatar" style="background:${U.esc(m?.color || "#5d6b7a")}">${U.esc((m?.name || "?").slice(0, 1).toUpperCase())}</span>`; }
}

/** (v3.1.0) Iniciais de uma pessoa (pessoa001 → P1; Ana Souza → AS) */
class Iniciais {
  static de(nome){
    const n = String(nome || "?").trim(), num = n.match(/^([A-Za-zÀ-ÿ])[A-Za-zÀ-ÿ]*0*(\d+)$/);
    if (num) return (num[1] + num[2]).toUpperCase().slice(0, 3);
    const p = n.split(/\s+/).filter(Boolean);
    return ((p[0] || "?")[0] + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
  }
  /** Cartões de pessoas com iniciais coloridas (escolha de quem pagou/recebeu). Mesmos data-act/data-v dos chips. */
  static escolha({acao, itens, selecionado}){
    return `<div class="pessoas-av" role="radiogroup">${itens.map(x => `<button type="button" class="${selecionado === x.id ? "on" : ""}" role="radio" aria-checked="${selecionado === x.id}" data-act="${acao}" data-v="${U.esc(x.id)}" style="--pc:${U.esc(x.color || "#0f6e6a")}">
      <span class="av" style="background:${U.esc(x.color || "#0f6e6a")}">${U.esc(Iniciais.de(x.name))}</span><span>${U.esc(x.name)}</span></button>`).join("")}</div>`;
  }
}

/** (v3.1.0) Balança da Razão: dois pratos que pesam valores; o mais pesado desce.
    esq/dir: {sigla, nome, valor (texto), cor, corTexto?}; pesoE/pesoD: números que decidem a inclinação. */
class Balanca {
  static html({esq, dir, pesoE, pesoD, frase = "", rodape = "", aria = "Balança"}){
    const e = Math.max(0, +pesoE || 0), d = Math.max(0, +pesoD || 0);
    const ang = e + d > 0 ? -Math.max(-12, Math.min(12, (e - d) / (e + d) * 40)) : 0;
    const rad = ang * Math.PI / 180, meia = 130, yE = 72 - meia * Math.sin(rad), yD = 72 + meia * Math.sin(rad);
    const prato = (lado, x, y) => `<div class="prato ${lado}" style="top:${Math.round(y - 30)}px"><span class="av" style="background:${U.esc(x.cor)};color:${U.esc(x.corTexto || "#fff")}">${U.esc(x.sigla)}</span>
      <span class="nm">${U.esc(x.nome)}</span><b class="num">${x.valor}</b></div>`;
    return `<div class="balanca" role="img" aria-label="${U.esc(aria)}"><div class="braco" style="transform:rotate(${ang.toFixed(1)}deg)"></div><div class="pe"></div><div class="eixo"></div><div class="base"></div>
      ${prato("e", esq, yE)}${prato("d", dir, yD)}</div>${frase || rodape ? `<div class="balanca-frase">${frase ? `<b>${frase}</b>` : ""}${frase && rodape ? "<br>" : ""}${rodape ? `<span class="sub">${rodape}</span>` : ""}</div>` : ""}`;
  }
  /** (v3.2.0) + Receita × − Despesas (visão "Eu" e carteira individual) */
  static entradasSaidas(entra, sai, previsto = 0){   // (v3.3.0) previsto: renda que ainda não caiu (não pesa na balança)
    const frase = !entra && !sai ? "" : entra >= sai ? "A balança pende para o lado bom." : "As despesas passaram das receitas.";
    const rodape = previsto > 0 ? `<span class="previsto">+ ${U.money(previsto)} de receita prevista, ainda não lançada</span>` : "";
    return Balanca.html({esq: {sigla: "+", nome: "Receita", valor: U.money(entra), cor: "color-mix(in srgb,var(--good) 22%,var(--surface))", corTexto: "var(--good)"},
      dir: {sigla: "−", nome: "Despesas", valor: U.money(sai), cor: "color-mix(in srgb,var(--bad) 20%,var(--surface))", corTexto: "var(--bad)"},
      pesoE: entra, pesoD: sai, frase, rodape, aria: `Receita ${U.money(entra)}, despesas ${U.money(sai)}${previsto > 0 ? `, ${U.money(previsto)} previsto` : ""}`});
  }
}

class Info {
  /** Botão (i) que mostra uma explicação */
  static html(texto){ return `<button class="info" data-act="info" data-txt="${U.esc(texto)}" aria-label="Sobre este número" title="${U.esc(texto)}">i</button>`; }
}

class Chips {
  /** Lista de opções em "pílulas" clicáveis. itens: [{id, name, color?}] */
  static html({acao, itens, selecionado, extra = ""}){
    return `<div class="chips">${itens.map(x => `<button class="chip ${selecionado === x.id ? "on" : ""}" data-act="${acao}" data-v="${U.esc(x.id)}">${x.color ? Ponto.html(x.color) : ""}${U.esc(x.name)}</button>`).join("")}${extra}</div>`;
  }
}

class Seg {
  /** Botões segmentados (uma opção ativa). opcoes: [[valor, rotulo]] */
  static html({acao, opcoes, valor, desativado, atributo = "v", classe = "", id}){
    return `<div class="seg ${classe}"${id ? ` id="${id}"` : ""} role="tablist">${opcoes.map(([v, r]) => `<button class="${v === valor ? "on" : ""}" data-act="${acao}" data-${atributo}="${U.esc(v)}"${desativado ? " disabled" : ""}>${r}</button>`).join("")}</div>`;
  }
}

class Card {
  /** Bloco com título opcional à esquerda, algo à direita e o corpo */
  static html({titulo, direita = "", corpo = "", classe = "", id, estilo}){
    const cab = titulo != null ? `<div class="card-head"><h2>${titulo}</h2>${direita}</div>` : "";
    return `<section class="card ${classe}"${id ? ` id="${id}"` : ""}${estilo ? ` style="${estilo}"` : ""}>${cab}${corpo}</section>`;
  }
}

class Barra {
  /** Barra de progresso. tom: "" | "warn" | "bad" | "good"; cor opcional */
  static html(pct, tom = "", cor){ return `<div class="bar ${tom}"${cor ? ` style="--bar:${cor}"` : ""}><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>`; }
}

class Linha {
  /** Linha com texto à esquerda e à direita */
  static html(esq, dir, classe = ""){ return `<div class="kv ${classe}"><span>${esq}</span><span class="num">${dir}</span></div>`; }
}

class Vazio {
  static html(texto){ return `<div class="empty">${texto}</div>`; }
}

class Campo {
  static rotulo(texto, dentro){ return `<label class="f">${texto}${dentro}</label>`; }
  static texto({rotulo, id, valor = "", placeholder = "", max = 60, modo, attrs = "", desativado, classe = ""}){
    const inp = `<input class="inp ${classe}"${id ? ` id="${id}"` : ""} value="${U.esc(valor)}" placeholder="${U.esc(placeholder)}" maxlength="${max}"${modo ? ` inputmode="${modo}"` : ""} ${attrs}${desativado ? " disabled" : ""}>`;
    return rotulo != null ? Campo.rotulo(rotulo, inp) : inp;
  }
  static area({rotulo, id, valor = "", placeholder = "", max = 300}){
    return Campo.rotulo(rotulo, `<textarea class="inp" id="${id}" rows="2" maxlength="${max}" placeholder="${U.esc(placeholder)}">${U.esc(valor)}</textarea>`);
  }
  static data({rotulo, id, valor}){ return Campo.rotulo(rotulo, `<input class="inp" type="date" id="${id}" value="${U.esc(valor)}">`); }
  /** opcoes: [[valor, rotulo]] */
  static select({rotulo, id, opcoes, valor, attrs = "", desativado}){
    const sel = `<select class="inp"${id ? ` id="${id}"` : ""} ${attrs}${desativado ? " disabled" : ""}>${opcoes.map(([v, r]) => `<option value="${U.esc(v)}" ${String(v) === String(valor) ? "selected" : ""}>${U.esc(r)}</option>`).join("")}</select>`;
    return rotulo != null ? Campo.rotulo(rotulo, sel) : sel;
  }
  static check({id, marcado, texto}){ return `<label class="row check"><input type="checkbox" id="${id}" ${marcado ? "checked" : ""}> <span>${texto}</span></label>`; }
  /** opções 1 a 28 para "o mês começa no dia" */
  static get DIAS_DO_MES(){ return Array.from({length: 28}, (_, i) => [i + 1, i + 1]); }
}

class Indicador {
  /** Bloco de número grande (Resultado, Receitas, …) */
  static html({titulo, valor, tom = "", info, sub}){
    return `<div class="tile"><div class="tile-head">${titulo}${info ? Info.html(info) : ""}</div><div class="tile-val num ${tom}">${valor}</div>${sub ? `<div class="tile-sub num">${sub}</div>` : ""}</div>`;
  }
}

/** Avisos curtos no rodapé (toast) */
class Aviso {
  constructor(el){ this.el = el; this.t = null; }
  mostrar(msg, tom = ""){ this.el.textContent = msg; this.el.className = tom; clearTimeout(this.t); this.t = setTimeout(() => { this.el.textContent = ""; }, Math.max(3600, String(msg).length * 60)); }
  /** (v3.1.0) Aviso com o botão DESFAZER por alguns segundos (ex.: lançamento apagado sem querer) */
  desfazer(msg, fn, ms = 6000){
    this.el.className = ""; this.el.textContent = msg;
    const b = document.createElement("button"); b.className = "desfazer"; b.type = "button"; b.textContent = "DESFAZER";
    b.addEventListener("click", ev => { ev.stopPropagation(); clearTimeout(this.t); this.el.textContent = ""; fn(); }, {once: true});
    this.el.appendChild(b); clearTimeout(this.t); this.t = setTimeout(() => { this.el.textContent = ""; }, ms);
  }
}

/** Janela que sobe de baixo (sheet). Guarda qual formulário/janela está aberta. */
class Janela {
  constructor(fundo, el){ this.fundo = fundo; this.el = el; this.atual = null; }
  get aberta(){ return !this.fundo.hidden; }
  /** @param {{html:Function, classe?:Function}} conteudo objeto com html() e, opcionalmente, classe() */
  abrir(conteudo){ this.atual = conteudo; this.desenhar(); this.fundo.hidden = false; const f = this.el.querySelector("[autofocus]"); if (f) setTimeout(() => f.focus(), 30); }
  /** Redesenha mantendo o foco e o cursor no campo onde a pessoa estava */
  desenhar(){
    if (!this.atual) return;
    const foco = document.activeElement?.id;
    this.el.className = "sheet " + (this.atual.classe ? this.atual.classe() : "");
    this.el.innerHTML = this.atual.html();
    if (foco && this.aberta){ const e = this.el.querySelector("#" + CSS.escape(foco)); if (e){ e.focus(); if (e.setSelectionRange && e.type !== "date") try { e.setSelectionRange(e.value.length, e.value.length); } catch(x) {} } }
  }
  fechar(){ this.fundo.hidden = true; this.el.innerHTML = ""; this.el.className = "sheet"; this.atual = null; }
  /** cabeçalho padrão com título e botão fechar */
  static cabecalho(titulo){ return `<div class="sheet-head"><h2>${titulo}</h2>${Botao.icone({icone: "✕", acao: "close", aria: "Fechar"})}</div>`; }
}
