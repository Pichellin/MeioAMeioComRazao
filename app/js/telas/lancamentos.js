/* Meio a Meio com Razão — js/telas/lancamentos.js
   TelaLancamentos: lista e calendário (dia, semana, mês, ano), busca, filtro e seleção de vários dias. */
"use strict";

class TelaLancamentos extends Tela {
  constructor(app){ super(app); this.selecao = new SelecaoCalendario(app.S); }

  opcoesFiltro(){
    const c = this.c, o = [["", "Todos os lançamentos"], ["k:expense", "Só despesas"], ["k:income", "Só receitas"], ["k:aporte", "Só aportes"], ["bill", "Contas a pagar (não pagas)"]];
    if (c.multi) o.push(["k:settle", "Só acertos"]);
    // (v2.2.0) saques, lançamentos sem conta e por conta
    const k = this.app.consol; if (this.app.repo.emServidor && k.contasDisponiveis(c).length){
      o.push(["k:transfer", "Só saques e transferências"]);
      k.contasDisponiveis(c).forEach(x => o.push([`conta:${x.id}`, `Conta: ${x.nome || Config.tipoConta(x.tipo)}`]));
    }
    if (this.app.repo.emServidor) o.splice(o.findIndex(x => x[0] === "bill") + 1, 0, ["semconta", "Sem conta (para revisar)"]);   // (v3.2.0) vale mesmo sem conta cadastrada (aviso vermelho)
    Config.PAGAMENTOS.forEach(p => o.push([`pay:${p.id}`, `Pagamento: ${p.name}`]));
    c.projetos().forEach(p => o.push([`p:${p.id}`, `Projeto: ${p.name}`]));
    return o;
  }
  filtrar(lista){
    const c = this.c, f = this.S.filtro;
    if (f.startsWith("k:")) lista = lista.filter(e => Financas.tipo(e) === f.slice(2));
    else if (f === "bill") lista = lista.filter(e => e.bill && !e.paid);
    else if (f.startsWith("pay:")) lista = lista.filter(e => e.pay === f.slice(4));
    else if (f.startsWith("p:")) lista = lista.filter(e => e.project === f.slice(2));
    else if (f === "semconta") lista = lista.filter(e => TelaLancamentos.semConta(e, c));
    else if (f.startsWith("conta:")) lista = lista.filter(e => e.conta === f.slice(6) || e.contaDestino === f.slice(6));
    const q = U.norm(this.S.busca.trim());
    if (q) lista = lista.filter(e => U.norm(`${e.desc} ${e.note || ""} ${Financas.tipo(e) === "income" ? Config.catReceita(e.cat).name : c.cat(e.cat).path} ${c.nomeDe(e.paidBy || e.receivedBy || e.from)} ${Config.pagamento(e.pay)} ${c.projeto(e.project)?.name || ""}`).includes(q));
    return lista;
  }
  /** (v2.2.0) Lançamento meu que ainda não tem conta (cartão de crédito e previsto de recorrente não contam) */
  static semConta(e, c){
    const t = Financas.tipo(e); if (e.conta || e.virtual || t === "transfer" || (t === "expense" && e.pay === "credito")) return false;
    const quem = !c.multi ? c.ativos()[0]?.id : t === "income" ? e.receivedBy : t === "settle" ? e.from : e.paidBy;
    return !c.multi || quem === c.meuId();
  }
  /** Calendário existe em semana, mês e ano */
  get temCalendario(){ return this.S.unidade !== "dia"; }

  html(p){
    if (!this.S.okLancamentos) return Tela.carregando();
    const S = this.S, c = this.c;
    // (v2.2.0) "Sem conta" mostra todos os pendentes de revisão, de qualquer período
    let lista = this.filtrar(S.filtro === "semconta" ? [...S.lancamentos] : [...Financas.noPeriodo(p, S.lancamentos), ...this.fin.previstos(p)]);
    const modo = this.temCalendario ? S.modoLista : "lista";
    let h = this.temCalendario ? Seg.html({acao: "mode", atributo: "mode", opcoes: [["lista", "Lista"], ["calendario", "Calendário"]], valor: modo}) : "";
    const simples = this.app.simples;   // (v2.1.0) modo simples: só a busca (o filtro aparece se já estiver em uso)
    h += simples && !S.filtro ? Campo.texto({id: "search", valor: S.busca, placeholder: "Buscar", max: 80, attrs: 'type="search" aria-label="Buscar"'})
      : `<div class="grid2">${Campo.texto({id: "search", valor: S.busca, placeholder: "Buscar", max: 80, attrs: 'type="search" aria-label="Buscar"'})}
      ${Campo.select({id: "filter", opcoes: this.opcoesFiltro(), valor: S.filtro, attrs: 'aria-label="Filtrar"'})}</div>`;
    if (modo === "calendario"){
      const cal = new Calendario({periodo: p, lancamentos: lista, acao: "calsel", selecionados: S.diasSel});
      if (cal.anual){
        return h + Card.html({corpo: `<div class="row" style="align-items:baseline"><span class="big num" style="font-size:24px">${U.money(cal.totalDespesas)}</span><span class="sub">de saídas no ano</span></div>${cal.html()}<div class="hint" style="text-align:right">${cal.dica()}</div>`});
      }
      h += Card.html({corpo: simples ? `${S.diasSel.size ? `<div class="row" style="justify-content:flex-end">${Botao.html({texto: "Limpar seleção", acao: "calclear", tam: "sm"})}</div>` : ""}${cal.html()}`
        : `${this.barraSelecao(lista)}${cal.html()}${cal.estatisticasHTML()}`});
      if (S.diasSel.size) lista = lista.filter(e => S.diasSel.has(e.date));
    }
    const titulo = modo === "calendario" && S.diasSel.size ? `<div class="card-head" style="padding-top:8px"><h2>${SelecaoCalendario.resumo(S.diasSel)}</h2>${Botao.html({texto: "Ver período todo", acao: "calclear", tam: "sm"})}</div>` : "";
    h += Card.html({estilo: "padding-top:4px", corpo: titulo + (lista.length ? ItemLancamento.listaPorDia(c, lista)
      : Vazio.html(S.busca || S.filtro ? "Nada encontrado com essa busca ou filtro." : S.diasSel.size ? "Nenhum lançamento nos dias selecionados." : "Nenhum lançamento neste período."))});
    return h;
  }
  /** Modo de seleção + totais dos dias selecionados */
  barraSelecao(lista){
    const S = this.S, n = S.diasSel.size;
    const sel = n ? Financas.efetivos(lista.filter(e => S.diasSel.has(e.date))) : [];
    const d = Financas.soma(sel.filter(e => Financas.tipo(e) === "expense")), r = Financas.soma(sel.filter(e => Financas.tipo(e) === "income"));
    const ajuda = S.modoSel === "intervalo" ? (S.inicioIntervalo ? "Agora toque no último dia do intervalo." : "Toque no primeiro e depois no último dia do intervalo.")
      : "Toque nos dias que quiser, um a um. No computador: Shift+clique ou arraste para selecionar dias seguidos.";
    return `<div class="selbar">
      <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px">
        ${Seg.html({acao: "selmode", opcoes: [["avulso", "Dias avulsos"], ["intervalo", "Intervalo"]], valor: S.modoSel, classe: "seg-sm"})}
        ${n ? Botao.html({texto: "Limpar seleção", acao: "calclear", tam: "sm"}) : ""}
      </div>
      <div class="hint">${ajuda}</div>
      ${n ? `<div class="kv sel-tot"><span><b>${SelecaoCalendario.resumo(S.diasSel)}</b></span><span class="num"><span class="c-bad">${U.money(d)}</span>${r ? ` · <span class="c-good">+${U.money(r)}</span>` : ""}</span></div>` : ""}
    </div>`;
  }
  acoes(){
    return {
      mode: el => { this.S.modoLista = el.dataset.mode; this.app.render(); },
      calsel: (el, ev) => { if (this.ignorarClique){ this.ignorarClique = false; return; } this.selecao.tocar(el.dataset.day, ev.shiftKey); this.app.render(); },
      calclear: () => { this.selecao.limpar(); this.app.render(); },
      selmode: el => { this.S.modoSel = el.dataset.v; this.S.inicioIntervalo = null; this.app.render(); },
    };
  }
  /** Arrastar com o mouse sobre o calendário seleciona um trecho contínuo */
  ligarArrasto(raiz){
    raiz.addEventListener("pointerdown", ev => { const b = ev.target.closest(".selecionavel [data-day]"); if (!b || ev.pointerType !== "mouse" || ev.button !== 0) return; this.selecao.iniciarArrasto(b.dataset.day); });
    raiz.addEventListener("pointermove", ev => { if (!this.selecao.arrasto) return; const b = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.(".selecionavel [data-day]"); if (b) this.selecao.moverArrasto(b.dataset.day, raiz); });
    window.addEventListener("pointerup", () => { if (!this.selecao.arrasto) return; if (this.selecao.terminarArrasto()){ this.ignorarClique = true; this.app.render(); setTimeout(() => { this.ignorarClique = false; }, 50); } });
  }
}
