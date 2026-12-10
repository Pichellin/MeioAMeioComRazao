/* Meio a Meio com Razão — js/telas/renda-mes.js  (v3.3.0)
   SecaoRendaMes: Ajustes › Renda e mês (do Meu perfil, vale para todas as carteiras).
   1) Quando a renda cai: dia fixo (antecipa/adia/mantém em fim de semana e feriado), Nº dia útil ou sem dia certo; nome e valor esperado;
      outras rendas com dia certo. 2) Quando o mês começa: dia 1, dia escolhido ou no dia da renda. 3) O que conta como dia útil:
      sábado, Carnaval/Corpus Christi e feriados da cidade. Mostra como ficam os próximos meses.
   Usada pela TelaAjustes (ela repassa os cliques e os campos). */
"use strict";

class SecaoRendaMes {
  constructor(app){ this.app = app; }
  get pf(){ return this.app.consol.perfil(); }
  salvar(patch, msg){ return this.app.salvarPerfil(patch).then(ok => { if (ok && msg) this.app.aviso.mostrar(msg); return ok; }); }

  html(){
    if (!this.app.repo.uid) return "";
    const pf = this.pf, r = pf.renda, du = pf.diasUteis, ini = pf.tipoInicio;
    const dias31 = Array.from({length: 31}, (_, i) => [i + 1, i + 1]), uteis = Array.from({length: 15}, (_, i) => [i + 1, `${i + 1}º dia útil`]);
    let h = `<div class="rm-sec"><b>1 · Quando sua renda cai</b>${Seg.html({acao: "rmmodo", opcoes: RegraRenda.MODOS, valor: r.modo, classe: "seg-quebra"})}`;
    if (r.modo === "fixo") h += `<div class="grid2">${Campo.select({rotulo: "Todo dia", id: "rm-dia", opcoes: dias31, valor: r.dia})}
      ${Campo.rotulo("Se cair em fim de semana ou feriado", Seg.html({acao: "rmajuste", opcoes: RegraRenda.AJUSTES, valor: r.ajuste}))}</div>
      ${r.dia > 28 ? `<div class="hint">Nos meses sem dia ${r.dia}, vale o último dia do mês.</div>` : ""}`;
    if (r.modo === "util") h += Campo.select({rotulo: "Recebo no", id: "rm-n", opcoes: uteis, valor: r.n}) + `<div class="hint">O dia muda a cada mês: o app conta os dias úteis pelas regras do item 3.</div>`;
    if (r.modo === "variavel") h += `<div class="hint">Sem dia certo, ou várias vezes no mês (freela, comissão, vendas): lance cada recebimento como Receita quando cair. Não há aviso de dia nem receita prevista.</div>`;
    if (r.temDia) h += `<div class="grid2">${Campo.texto({rotulo: "Nome", id: "rm-nome", valor: r.nome, max: 30})}${Campo.texto({rotulo: "Valor esperado (opcional)", id: "rm-valor", valor: r.valor ? U.money(r.valor).replace(/R\$\s*/, "") : "", placeholder: "R$ 0,00", modo: "decimal", classe: "num"})}</div>
      <div class="hint">O valor esperado aparece como <b>previsto</b> até você lançar a receita. As metas e a sobra continuam usando só o que foi lançado.</div>`;
    // outras rendas com dia certo
    const extras = Array.isArray(pf.d.rendasExtras) ? pf.d.rendasExtras : [];
    if (extras.length) h += `<div class="rm-extras">${extras.map(x => { const e = new RegraRenda(x), id = U.esc(e.id);
      return `<div class="rm-extra">${Campo.texto({valor: e.nome, max: 30, attrs: `data-rxnome="${id}" aria-label="Nome da renda"`})}
        ${Campo.texto({valor: e.valor ? U.money(e.valor).replace(/R\$\s*/, "") : "", placeholder: "R$", modo: "decimal", classe: "num", attrs: `data-rxvalor="${id}" aria-label="Valor esperado"`})}
        ${Campo.select({opcoes: [["fixo", "Dia fixo"], ["util", "Dia útil"]], valor: e.modo === "util" ? "util" : "fixo", attrs: `data-rxmodo="${id}" aria-label="Tipo de dia"`})}
        ${Campo.select({opcoes: e.modo === "util" ? uteis : dias31, valor: e.modo === "util" ? e.n : e.dia, attrs: `data-rxdia="${id}" aria-label="Dia"`})}
        ${Botao.html({texto: "✕", acao: "rmrxdel", tam: "sm", tom: "danger", dados: {id: e.id}, aria: "Remover esta renda"})}</div>`; }).join("")}</div>`;
    h += `<button type="button" class="link-linha" data-act="rmrxadd" style="align-self:flex-start">+ Tenho outra renda com dia certo</button></div>`;
    // 2 · início do mês
    const tipos = InicioMes.TIPOS.filter(([t]) => t !== "renda" || r.temDia);
    h += `<div class="rm-sec"><b>2 · Quando seu mês começa</b>${Seg.html({acao: "rminicio", opcoes: tipos, valor: ini === "renda" && !r.temDia ? "dia" : ini, classe: "seg-quebra"})}`;
    if (ini === "dia") h += Campo.select({rotulo: "Começa no dia", id: "pf-dia", opcoes: Campo.DIAS_DO_MES, valor: pf.diaPagto});
    if (ini === "renda" && r.temDia) h += `<div class="hint">O mês vai de uma renda (${U.esc(r.texto)}) até a véspera da próxima.</div>`;
    h += `<div class="hint">Vale para a visão <b>Eu · tudo junto</b> e para o seu saldo pessoal. Cada carteira escolhe o seu mês em Receitas e mês financeiro (pode seguir a sua renda).</div></div>`;
    // 3 · dias úteis
    h += `<div class="rm-sec"><b>3 · O que conta como dia útil</b>
      ${Campo.rotulo("Sábado conta como dia útil?", Seg.html({acao: "rmsab", opcoes: [["nao", "Não (bancos)"], ["sim", "Sim (regra da CLT)"]], valor: du.sabado ? "sim" : "nao"}))}
      ${Campo.rotulo("Carnaval e Corpus Christi são feriado?", Seg.html({acao: "rmmov", opcoes: [["sim", "Sim (bancos fechados)"], ["nao", "Não"]], valor: du.moveis ? "sim" : "nao"}))}
      <div class="sub">Feriados nacionais já contam sozinhos, inclusive Sexta-feira Santa. Acrescente os da sua cidade ou estado:</div>
      ${du.extras.map(x => `<div class="row" style="gap:8px"><b class="num">${U.esc(x.md.split("-").reverse().join("/"))}</b><span class="grow">${U.esc(x.nome || "Feriado local")}</span>${Botao.html({texto: "✕", acao: "rmferdel", tam: "sm", tom: "danger", dados: {md: x.md}, aria: "Remover feriado"})}</div>`).join("")}
      <div class="row" style="gap:6px">${Campo.texto({id: "rm-fdata", placeholder: "dd/mm", max: 5, modo: "numeric", attrs: 'style="width:84px" aria-label="Data do feriado"'})}${Campo.texto({id: "rm-fnome", placeholder: "Nome (ex.: Aniversário da cidade)", max: 40})}${Botao.html({texto: "Adicionar", acao: "rmferadd", tam: "sm"})}</div></div>`;
    h += this.previa(pf);
    return Card.html({titulo: "Renda e mês", id: "rendames", direita: Pill.html("vale para todas as carteiras", "muted"), corpo: h});
  }
  /** Próximos 4 meses: quando a renda cai e o período do mês financeiro */
  previa(pf){
    const hoje = new Date(), im = pf.inicioMes, f = s => U.pd(s).toLocaleDateString("pt-BR", {day: "2-digit", month: "short", weekday: "short"});
    const linhas = [0, 1, 2, 3].map(k => {
      const ref = new Date(hoje.getFullYear(), hoje.getMonth() + k, 1), y = ref.getFullYear(), m = ref.getMonth();
      const rs = pf.rendasNoMes(y, m), s = im.inicio(y, m), prox = im.inicio(y, m + 1), e = new Date(prox); e.setDate(e.getDate() - 1);
      const cai = rs.length ? rs.map(x => `${U.esc(x.renda.nome)} ${f(x.data)}`).join(" · ") : "sem dia certo";
      return `<div class="rm-mes"><b>${U.esc(ref.toLocaleDateString("pt-BR", {month: "short", year: "2-digit"}))}</b><span class="grow"><span>${cai}</span><span class="sub">Mês financeiro: ${U.shortDate(U.ds(s))} a ${U.shortDate(U.ds(e))}</span></span></div>`;
    }).join("");
    return `<div class="rm-previa"><b>Como fica nos próximos meses</b>${linhas}<span class="sub">Com os feriados nacionais de cada ano (Carnaval, Sexta-feira Santa e Corpus Christi mudam de data).</span></div>`;
  }

  /* ---------- cliques ---------- */
  acoes(){
    const pf = () => this.pf, renda = patch => this.salvar({renda: {...(pf().d.renda || {}), ...patch}});
    const du = patch => this.salvar({diasUteis: {...(pf().d.diasUteis || {}), ...patch}});
    return {
      rmmodo: el => { const v = el.dataset.v, p = {renda: {...(pf().d.renda || {}), modo: v}};
        if (v === "variavel" && pf().tipoInicio === "renda") p.mesInicio = "dia";   // sem dia certo não dá para o mês começar na renda
        this.salvar(p, v === "variavel" ? "Renda sem dia certo: lance cada recebimento quando cair." : "Dia da renda salvo."); },
      rmajuste: el => renda({ajuste: el.dataset.v}),
      rminicio: el => this.salvar({mesInicio: el.dataset.v, ...(el.dataset.v === "um" ? {diaPagto: 1} : {})}, "Início do mês salvo."),
      rmsab: el => du({sabado: el.dataset.v === "sim"}),
      rmmov: el => du({moveis: el.dataset.v === "sim"}),
      rmrxadd: () => { const l = [...(pf().d.rendasExtras || [])]; l.push({id: U.uid(), nome: `Renda ${l.length + 2}`, modo: "fixo", dia: 10, valor: 0}); this.salvar({rendasExtras: l}); },
      rmrxdel: el => this.app.confirmar(el, "rmrx" + el.dataset.id, () => this.salvar({rendasExtras: (pf().d.rendasExtras || []).filter(x => x.id !== el.dataset.id)}, "Renda removida.")),
      rmferadd: () => {
        const t = (U.$("#rm-fdata")?.value || "").trim(), nome = (U.$("#rm-fnome")?.value || "").trim(), m = t.match(/^(\d{1,2})\/(\d{1,2})$/);
        const d = m ? +m[1] : 0, me = m ? +m[2] : 0;
        if (!m || me < 1 || me > 12 || d < 1 || d > new Date(2024, me, 0).getDate()) return this.app.aviso.mostrar("Data inválida. Use dia/mês, como 25/01.", "bad");
        const md = `${U.pad(me)}-${U.pad(d)}`, l = (pf().d.diasUteis?.extras || []).filter(x => x.md !== md);
        l.push({md, nome: nome || "Feriado local"}); l.sort((a, b) => a.md.localeCompare(b.md));
        du({extras: l}).then(ok => ok && this.app.aviso.mostrar("Feriado acrescentado."));
      },
      rmferdel: el => du({extras: (pf().d.diasUteis?.extras || []).filter(x => x.md !== el.dataset.md)}),
    };
  }
  /** Campos (gravam ao sair). Devolve true/promessa quando tratou. */
  mudou(t){
    const d = t.dataset, v = t.value, pf = this.pf;
    const renda = patch => this.salvar({renda: {...(pf.d.renda || {}), ...patch}});
    const extra = (id, fn) => this.salvar({rendasExtras: (pf.d.rendasExtras || []).map(x => x.id === id ? fn({...x}) : x)});
    const valor = s => { const n = s.trim() ? U.parseMoney(s) : 0; if (isNaN(n) || n < 0){ this.app.aviso.mostrar("Valor inválido. Use números, como 3.000,00.", "bad"); return null; } return n; };
    if (t.id === "rm-dia") return renda({dia: +v});
    if (t.id === "rm-n") return renda({n: +v});
    if (t.id === "rm-nome"){ if (!v.trim()) return true; return renda({nome: v.trim()}); }
    if (t.id === "rm-valor"){ const n = valor(v); return n === null ? true : renda({valor: n}); }
    if (d.rxnome){ if (!v.trim()) return true; return extra(d.rxnome, x => ({...x, nome: v.trim()})); }
    if (d.rxvalor){ const n = valor(v); return n === null ? true : extra(d.rxvalor, x => ({...x, valor: n})); }
    if (d.rxmodo) return extra(d.rxmodo, x => ({...x, modo: v}));
    if (d.rxdia) return extra(d.rxdia, x => (x.modo === "util" ? {...x, n: +v} : {...x, dia: +v}));
    return false;
  }
}
