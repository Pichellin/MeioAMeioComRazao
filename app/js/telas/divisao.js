/* Meio a Meio com Razão — js/telas/divisao.js  (v3.4.0, v3.5.0)
   EditorDivisao: "Divisão do orçamento" da carteira, usada no Planejar (aba Metas) e em Ajustes › Divisão.
   (v3.5.0) Modelos: 6 potes (Custos fixos, Liberdade financeira, Conforto, Metas, Prazeres, Conhecimento) e Do meu jeito.
   O 50/30/20 saiu. Os dois modelos ficam guardados; só um vale ("em uso"). Abrir a aba do outro mostra os potes dele
   esmaecidos com um aviso e o botão para usá-lo. No Do meu jeito a pessoa importa os 6 potes ou cria do zero.
   Rosquinha com dois anéis (fora: o plano; dentro: o que já foi usado), barra deslizante e − / + em cada pote, "≈ R$ por mês",
   quanto já foi gasto ou guardado, as categorias do pote e o rodapé "Alocado X% / 100%" com Distribuir o que falta e Voltar ao modelo.
   As barras deslizantes atualizam os números enquanto a pessoa arrasta e gravam ao soltar. */
"use strict";

class EditorDivisao {
  constructor(app){ this.app = app; this.base = "lancado"; this.aberto = ""; this.vistas = {}; }
  /** (v3.5.0) Aba de modelo aberta na carteira (por padrão, a que está em uso) */
  vista(c){ return this.vistas[c.id] || c.modelo(); }
  get pode(){ return this.app.repo.podeGravar; }

  /** Renda prevista que ainda não caiu, das pessoas com login da carteira (v3.3.0) */
  static previsto(c, p){
    let t = 0;
    for (const m of c.ativos()){ const pf = m.uid && Carteira.perfis.get(m.uid); if (!pf) continue;
      t += RendaPrevista.falta(RendaPrevista.de(pf, p.start, p.end, Carteira.entradas.get(m.uid) || [])); }
    return t;
  }
  /** Base do cálculo: receitas lançadas no mês ou lançadas + previstas */
  baseDe(c, p){ const l = c.renda(p); return this.base === "previsto" ? l + EditorDivisao.previsto(c, p) : l; }

  /** @param {Carteira} c @param {object} p período (mês) @param {string} id id do card */
  html(c, p, id = "divisao"){
    const app = this.app, fin = app.S.fin, m = this.vista(c), ativo = c.modelo(), potes = c.potesDo(m), base = this.baseDe(c, p), ro = this.pode ? "" : "disabled";
    const desp = Financas.efetivos(Financas.noPeriodo(p, fin.despesas())), ap = Financas.efetivos(Financas.noPeriodo(p, fin.aportes())), val = fin.porPote(desp, ap);
    const alocado = U.r2(potes.reduce((t, x) => t + x.pct, 0)), falta = U.r2(100 - alocado), ok = Math.abs(falta) < .01;
    const ops = Config.MODELOS.map(([v, r]) => [v, `${U.esc(r)}<small class="dv-tag ${v === ativo ? "on" : ""}">${v === ativo ? "● em uso" : "desativado"}</small>`]);
    let h = Seg.html({acao: "dvmodelo", opcoes: ops, valor: m, classe: "dv-modelos"})
      + `<div class="hint">${U.esc(Config.MODELO_DICA[m])}</div>`;
    const fora = m !== ativo && potes.length > 0;
    if (fora) h += `<div class="dv-aviso"><span class="grow">${m === "meu" ? "Os 6 potes estão em uso. Esta divisão fica guardada até você ativá-la." : "Você está usando Do meu jeito. Os 6 potes ficam guardados e não valem enquanto isso."}</span>${this.pode ? Botao.html({texto: m === "meu" ? "Usar do meu jeito" : "Voltar aos 6 potes", acao: "dvativar", tom: "primary", tam: "sm"}) : ""}</div>`;
    if (!potes.length){
      h += `<div class="dv-vazio"><b class="dv-vazio-t">Monte os seus potes</b><span class="sub">Comece importando os 6 potes e mude o que quiser, ou crie do zero. Ao importar ou criar, o app passa a usar a sua divisão.</span>
        ${this.pode ? `${Botao.html({texto: "Importar os 6 potes", acao: "dvimportar", tom: "primary"})}${Botao.html({texto: "+ Criar do zero", acao: "dvnovo"})}` : `<span class="sub">Só quem pode editar a carteira monta os potes.</span>`}</div>`;
      return Card.html({titulo: "Divisão do orçamento", id, direita: Pill.html(`${U.esc(c.nome)} · ${U.esc(p.label)}`, "muted"), classe: "divisao", corpo: h});
    }
    h += `<div class="${fora ? "dv-off" : ""}">`;
    // rosquinha + base
    const prev = EditorDivisao.previsto(c, p);
    h += `<div class="dv-topo">${this.rosquinha(potes, val, base, alocado, ok)}
      <div class="dv-base"><span class="sub">Base do cálculo</span><b class="num dv-base-v">${base ? U.money(base) : "sem receita"}</b>
        ${Seg.html({acao: "dvbase", opcoes: [["lancado", "Lançado"], ["previsto", "Previsto"]], valor: this.base, classe: "seg-sm"})}
        <span class="sub dv-legenda">${this.base === "previsto" ? (prev ? `inclui ${U.money(prev)} previstos` : "nenhuma renda prevista no mês") : "receitas lançadas no mês"} · anel de fora: o plano; de dentro: o que já foi usado</span></div></div>`;
    if (!base) h += `<div class="hint">Ainda não há receita lançada neste mês: os valores em R$ aparecem quando a primeira entrar (ou escolha <b>Previsto</b>).</div>`;
    // potes
    h += `<div class="dv-potes">${potes.map(x => this.linhaPote(c, x, base, val[x.id] || 0, m, ro)).join("")}</div>`;
    if (m === "meu" && this.pode){ const todos = Config.POTES6.every(s => potes.some(x => x.id === s.id));
      h += `<div class="grid2 dv-mais"><button type="button" class="btn-tracejado" data-act="dvnovo">+ Novo pote</button><button type="button" class="btn-tracejado neutro" data-act="dvimportar"${todos ? " disabled" : ""}>${todos ? "6 potes já importados" : "Importar os 6 potes"}</button></div>`; }
    // rodapé
    const maior = [...potes].sort((a, b) => b.pct - a.pct)[0];
    h += `<div class="dv-rodape ${ok ? "ok" : "falta"}"><span class="grow">${ok ? "Tudo distribuído. Cada real da renda tem um pote." : falta > 0 ? `Faltam ${U.r2(falta)}%${base ? ` (${U.money(base * falta / 100)})` : ""} sem pote.` : `Passou ${U.r2(-falta)}%: tire de algum pote.`}</span><b class="num">${alocado}% / 100%</b></div>`;
    if (this.pode) h += `<div class="grid2">${Botao.html({texto: ok ? "Tudo certo" : `${falta > 0 ? "+" : "−"}${U.r2(Math.abs(falta))}% em ${U.esc(maior.short.split(" ")[0])}`, acao: "dvdistribuir", desativado: ok})}${Botao.html({texto: m === "meu" ? "Recomeçar do zero" : "Voltar ao padrão", acao: "dvrestaurar"})}</div>`;
    h += `</div>`;
    return Card.html({titulo: "Divisão do orçamento", id, direita: Pill.html(`${U.esc(c.nome)} · ${U.esc(p.label)}`, "muted"), classe: "divisao", corpo: h});
  }
  rosquinha(potes, val, base, alocado, ok){
    const C = 2 * Math.PI * 60, Ci = 2 * Math.PI * 44; let a = 0, b = 0;
    const fora = potes.map(x => { const len = C * Math.max(0, Math.min(x.pct, 100 - a)) / 100, s = `<circle cx="75" cy="75" r="60" fill="none" stroke="${U.esc(x.color)}" stroke-width="18" stroke-dasharray="${Math.max(0, len - 2).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-C * a / 100).toFixed(2)}" transform="rotate(-90 75 75)"/>`; a += x.pct; return s; }).join("");
    const dentro = base ? potes.map(x => { const pct = (val[x.id] || 0) / base * 100, len = Ci * Math.max(0, Math.min(pct, 100 - b)) / 100, s = `<circle cx="75" cy="75" r="44" fill="none" stroke="${U.esc(x.color)}" stroke-width="6" stroke-opacity=".6" stroke-dasharray="${Math.max(0, len - 1.5).toFixed(2)} ${Ci.toFixed(2)}" stroke-dashoffset="${(-Ci * b / 100).toFixed(2)}" transform="rotate(-90 75 75)"/>`; b += pct; return s; }).join("") : "";
    const aria = potes.map(x => `${x.name} ${x.pct}%`).join(", ");
    return `<div class="dv-rosca"><svg viewBox="0 0 150 150" role="img" aria-label="${U.esc(aria)}"><circle cx="75" cy="75" r="60" fill="none" stroke="var(--surface-2)" stroke-width="18"/>${fora}
      <circle cx="75" cy="75" r="44" fill="none" stroke="var(--line)" stroke-width="6" stroke-opacity=".5"/>${dentro}</svg>
      <div class="dv-centro"><b class="num ${ok ? "" : "c-bad"}" id="dv-alocado">${alocado}%</b><span class="sub">alocado</span></div></div>`;
  }
  linhaPote(c, x, base, v, m, ro){
    const id = U.esc(x.id), lim = base * x.pct / 100, usado = lim ? v / lim * 100 : (v ? 100 : 0), passou = !x.guardar && v > lim + .005 && base > 0;
    const uso = x.guardar ? (lim && v >= lim ? `guardou ${U.money(v)} · meta batida` : `guardou ${U.money(v)}${lim ? ` · faltam ${U.money(lim - v)}` : ""}`)
      : passou ? `gastou ${U.money(v)} · passou ${U.money(v - lim)}` : `gastou ${U.money(v)}${lim ? ` · ${Math.round(usado)}%` : ""}`;
    const nome = m === "meu" && this.pode ? Campo.texto({valor: x.name, max: 30, classe: "dv-nome", attrs: `data-dvnome="${id}" aria-label="Nome do pote"`})
      : `<button type="button" class="dv-nomebtn" data-act="dvcats" data-id="${id}" aria-expanded="${this.aberto === x.id}"><b>${U.esc(x.name)}</b> <span class="sub">${this.aberto === x.id ? "▾" : "▸"} categorias</span></button>`;
    let h = `<div class="dv-pote" style="--pc:${U.esc(x.color)}"><div class="dv-l1">${Ponto.html(x.color, 12)}<span class="grow">${nome}</span>
      ${Botao.html({texto: "−", acao: "dvmenos", tam: "sm", dados: {id: x.id}, aria: `Diminuir ${x.name}`, desativado: !this.pode})}
      <b class="num dv-pct" data-dvlbl="${id}">${x.pct}%</b>
      ${Botao.html({texto: "+", acao: "dvmais", tam: "sm", dados: {id: x.id}, aria: `Aumentar ${x.name}`, desativado: !this.pode})}</div>
      <input type="range" class="dv-slider" min="0" max="100" step="1" value="${x.pct}" data-dvpct="${id}" aria-label="Percentual de ${U.esc(x.name)}" ${ro}>
      <div class="kv sub"><span>≈ <b class="num" data-dvval="${id}" data-base="${base}">${base ? U.money(lim) : "—"}</b> por mês${x.guardar ? " · pote de guardar" : ""}</span><span class="${passou ? "c-bad" : ""}" style="text-align:right">${uso}</span></div>
      <div class="dv-uso"><i style="width:${Math.min(100, usado)}%;background:${passou ? "var(--bad)" : U.esc(x.color)}"></i></div>`;
    if (m === "meu" && this.pode) h += `<div class="row" style="gap:6px;flex-wrap:wrap">${Botao.html({texto: this.aberto === x.id ? "▾ categorias" : "▸ categorias", acao: "dvcats", tam: "sm", dados: {id: x.id}})}
      ${Botao.html({texto: x.guardar ? "Pote de guardar ✓" : "Tornar pote de guardar", acao: "dvguardar", tam: "sm", dados: {id: x.id}, titulo: "Pote de guardar recebe os aportes (reserva, investimento, metas)"})}
      ${Botao.html({texto: "Remover", acao: "dvdel", tam: "sm", tom: "danger", dados: {id: x.id}})}</div>`;
    if (this.aberto === x.id){
      const cats = c.raizesDoGrupo(x.id);
      h += `<div class="chips dv-cats">${cats.map(r => `<span class="chip">${Ponto.html(r.color || x.color)}${U.esc(r.name)}</span>`).join("") || `<span class="sub">Nenhuma categoria neste pote.</span>`}
        <button type="button" class="link-linha" data-act="dvcatsgestao" data-id="${id}">Mudar categorias ›</button></div>`;
    }
    return h + `</div>`;
  }

  /* ---------- gravação ---------- */
  static limpar(lista){ return lista.map(x => ({id: x.id, name: x.name, color: x.color, pct: U.r2(Math.max(0, Math.min(100, +x.pct || 0))), guardar: !!x.guardar})); }
  /** Grava a lista de potes da aba aberta (6 potes ou do meu jeito). extra: outros campos (ex.: {modelo: "meu"}) */
  salvarPotes(c, lista, extra = {}){ return this.app.salvarCarteira({[this.vista(c) === "meu" ? "potesMeu" : "potes6"]: EditorDivisao.limpar(lista), ...extra}); }
  mudarPct(c, id, pct){ return this.salvarPotes(c, c.potesDo(this.vista(c)).map(x => x.id === id ? {...x, pct} : x)); }

  acoes(){
    const app = this.app, c = () => app.S.carteira;
    return {
      dvmodelo: el => { this.vistas[c().id] = el.dataset.v; this.aberto = ""; app.render(); },
      dvativar: () => { const w = c(), m = this.vista(w);
        app.salvarCarteira({modelo: m}).then(ok => ok && app.aviso.mostrar(m === "meu" ? "Agora vale a sua divisão (Do meu jeito)." : "Voltou para os 6 potes. A sua divisão ficou guardada.")); },
      dvimportar: () => { const w = c(), l = w.potesDo("meu"), tem = new Set(l.map(x => x.id));
        this.vistas[w.id] = "meu";
        this.salvarPotes(w, [...l, ...Carteira.potesPadrao().filter(x => !tem.has(x.id))], {modelo: "meu"}).then(ok => ok && app.aviso.mostrar("6 potes importados. Agora vale a sua divisão: mude o que quiser.")); },
      dvbase: el => { this.base = el.dataset.v; app.render(); },
      dvmenos: el => { const w = c(), x = w.potesDo(this.vista(w)).find(y => y.id === el.dataset.id); if (x) this.mudarPct(w, x.id, x.pct - 1); },
      dvmais: el => { const w = c(), x = w.potesDo(this.vista(w)).find(y => y.id === el.dataset.id); if (x) this.mudarPct(w, x.id, x.pct + 1); },
      dvcats: el => { this.aberto = this.aberto === el.dataset.id ? "" : el.dataset.id; app.render(); },
      dvcatsgestao: el => { app.telas.gestao.grupo = el.dataset.id; app.telas.gestao.abrir("categorias"); },
      dvdistribuir: () => { const w = c(), l = w.potesDo(this.vista(w)), falta = U.r2(100 - l.reduce((t, x) => t + x.pct, 0)); if (!falta) return;
        const maior = [...l].sort((a, b) => b.pct - a.pct)[0]; this.mudarPct(w, maior.id, Math.max(0, maior.pct + falta)); },
      dvrestaurar: el => app.confirmar(el, "dvrest", () => { const w = c();
        const p = this.vista(w) === "meu" ? app.salvarCarteira({potesMeu: [], modelo: "potes"}) : this.salvarPotes(w, Carteira.potesPadrao());
        p.then(ok => ok && app.aviso.mostrar(this.vista(w) === "meu" ? "Sua divisão foi apagada. Voltou a valer os 6 potes." : "Percentuais dos 6 potes restaurados.")); }),
      dvnovo: () => { const w = c(); this.vistas[w.id] = "meu"; const l = w.potesDo("meu"), usadas = new Set(l.map(x => x.color));
        l.push({id: "p" + U.uid().slice(0, 8), name: `Pote ${l.length + 1}`, color: Config.CORES_POTE.find(k => !usadas.has(k)) || Config.CORES_POTE[l.length % Config.CORES_POTE.length], pct: 0, guardar: false});
        this.salvarPotes(w, l, l.length === 1 || w.modelo() !== "meu" ? {modelo: "meu"} : {}); },
      dvdel: el => { const w = c(), l = w.potesDo(this.vista(w)), x = l.find(y => y.id === el.dataset.id); if (!x) return;
        if (!x.guardar && l.filter(y => !y.guardar).length <= 1) return app.aviso.mostrar("Precisa sobrar pelo menos um pote de gasto.", "warn");
        app.confirmar(el, "dvdel" + x.id, () => this.salvarPotes(w, l.filter(y => y.id !== x.id)).then(ok => ok && app.aviso.mostrar(`Pote ${x.name} removido. As categorias dele foram para o pote mais parecido.`))); },
      dvguardar: el => { const w = c(), l = w.potesDo(this.vista(w)), x = l.find(y => y.id === el.dataset.id); if (!x) return;
        if (!x.guardar && l.filter(y => !y.guardar).length <= 1) return app.aviso.mostrar("Precisa sobrar pelo menos um pote de gasto.", "warn");
        this.salvarPotes(w, l.map(y => y.id === x.id ? {...y, guardar: !y.guardar} : y)); },
    };
  }
  /** Enquanto arrasta: atualiza o % e o R$ daquele pote e o total alocado, sem redesenhar a tela */
  digitou(t){
    const id = t.dataset.dvpct; if (!id) return false;
    const v = +t.value, raiz = t.closest(".divisao") || document, lbl = raiz.querySelector(`[data-dvlbl="${CSS.escape(id)}"]`), val = raiz.querySelector(`[data-dvval="${CSS.escape(id)}"]`);
    if (lbl) lbl.textContent = `${v}%`;
    if (val && +val.dataset.base) val.textContent = U.money(+val.dataset.base * v / 100);
    const tot = [...raiz.querySelectorAll("[data-dvpct]")].reduce((s, x) => s + (+x.value || 0), 0), al = raiz.querySelector("#dv-alocado");
    if (al){ al.textContent = `${tot}%`; al.classList.toggle("c-bad", tot !== 100); }
    return true;
  }
  /** Ao soltar a barra (change) ou sair do nome do pote */
  mudou(t){
    const w = this.app.S.carteira; if (!w) return false;
    if (t.dataset.dvpct) return this.mudarPct(w, t.dataset.dvpct, +t.value);
    if (t.dataset.dvnome){ const n = t.value.trim(); if (!n) return true; return this.salvarPotes(w, w.potesDo(this.vista(w)).map(x => x.id === t.dataset.dvnome ? {...x, name: n} : x)); }
    return false;
  }
}
