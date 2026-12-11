/* Meio a Meio com Razão — js/telas/minhas.js  (V15)
   TelaMinhas ("Minhas finanças"): as finanças da pessoa com todas as carteiras juntas — receitas lançadas (v3.0.0), a parte dela em cada
   carteira, regra 50/30/20 pessoal, categorias e a evolução dos últimos meses. Só leitura: os lançamentos continuam
   sendo feitos dentro de cada carteira. */
"use strict";

class TelaMinhas extends Tela {
  get k(){ return this.app.consol; }
  html(p){
    const app = this.app, c = this.c;
    if (!app.repo.uid) return Card.html({titulo: "Minhas finanças", corpo: Vazio.html("Entre com o seu login para ver as suas finanças juntando todas as carteiras.")});
    const minhas = this.k.minhas();
    if (!minhas.length) return Card.html({titulo: "Minhas finanças", corpo: `<div class="sub">Você ainda não está ligado(a) a nenhuma pessoa nas carteiras. Diga quem é você nesta carteira (${U.esc(c.nome)}):</div>${CardSaldoGeral.ligar(c)}
      <div class="hint">Nas outras carteiras, faça o mesmo em Ajustes › Pessoas.</div>`});
    const s = this.k.resumo(p), pf = s.pf;
    const ini = pf.tipoInicio === "renda" ? `mês pessoal começa na renda (${pf.renda.texto})` : `mês pessoal começa no dia ${pf.tipoInicio === "um" ? 1 : pf.diaPagto}`;
    let h = `<div class="greet"><h2>Minhas finanças</h2><p>${minhas.length} carteira${minhas.length > 1 ? "s" : ""} juntas · ${U.esc(ini)}</p></div>` + this.app.avisoSemConta() + this.app.avisoRenda();
    if (this.app.simples){   // (v2.1.0) modo simples: o número que importa, as carteiras e as contas
      h = `<div class="greet"><h2>Eu · tudo junto</h2></div>` + this.app.avisoSemConta() + this.app.avisoRenda();   // (v3.2.0)
      h += Card.html({classe: "saldo-simples", corpo: `<div class="sub">${s.sobra >= 0 ? "Sobra no mês" : "Falta no mês"} · ${U.esc(s.p.label)}</div><div class="big num ${s.sobra < 0 ? "c-bad" : ""}">${U.money(s.sobra)}</div>
        ${this.app.telas.inicio.veioDe()}${s.entradas ? Barra.html(Math.min(100, s.pct), s.alerta) : ""}
        ${Balanca.entradasSaidas(s.entradas, s.saidas, this.S.off === 0 ? this.app.previstoNo(s.p) : 0)}
        ${!s.entradas && this.pode ? `<button class="link-linha" data-act="primeirareceita">Nenhuma receita lançada no mês · lançar ›</button>` : ""}`});
      return h + this.cardCarteiras(s) + this.cardContas();
    }
    h += `<div class="tiles">
      ${Indicador.html({titulo: "Entradas", valor: U.money(s.entradas), tom: "c-good", info: "Receitas lançadas para você em todas as carteiras no mês pessoal (salário, extras e outras). Só valores lançados.", sub: s.salarioLancado ? `salário ${U.money(s.salarioLancado)}` : (s.entradas ? "" : "nenhuma receita lançada")})}
      ${Indicador.html({titulo: "Minhas despesas", valor: U.money(s.despesas), tom: "c-bad", info: "A sua parte nas despesas de todas as carteiras: 100% na individual e a sua parte da divisão no casal ou grupo."})}
      ${Indicador.html({titulo: "Meus aportes", valor: U.money(s.aportes), tom: "c-inv", info: "Reserva e investimento que você aportou em qualquer carteira."})}
      ${Indicador.html({titulo: s.sobra >= 0 ? "Sobra" : "Falta", valor: U.money(s.sobra), tom: s.sobra < 0 ? "c-bad" : "", info: "Entradas menos as suas despesas e aportes no mês pessoal.", sub: s.entradas ? `${Math.round(s.pct)}% das entradas usado` : ""})}
    </div>`;
    if (s.alerta === "bad") h += `<div class="err" style="margin:0 2px 10px">Saldo pessoal negativo: somando as carteiras, você gastou mais do que entrou neste mês.</div>`;
    else if (s.alerta === "warn") h += `<div class="warn-box" style="margin:0 2px 10px">Você já usou ${Math.round(s.pct)}% das suas entradas do mês (alerta em ${pf.alertaPct}%, ajuste em Ajustes › Meu perfil).</div>`;
    if (!s.entradas && this.pode) h += Card.html({titulo: "Primeira receita do mês", classe: "setup", corpo: `<div class="sub">Ainda não há receita lançada neste mês. Tudo aqui usa só valores reais: lance o salário (ou outra entrada) quando ele cair.</div>${Botao.html({texto: "Lançar receita", acao: "primeirareceita", tom: "primary", classe: "self-start"})}`});
    h += this.cardCarteiras(s) + this.cardContas() + this.cardRegra(p, s) + this.cardCategorias(p) + this.cardHistorico();
    return h;
  }
  cardCarteiras(s){
    const linhas = s.linhas.map(l => `<div class="item" style="cursor:default"><span class="avatar" style="background:${U.esc(l.w.membros()[0]?.color || "#1f63d6")}">${U.esc(l.w.nome.slice(0, 1).toUpperCase())}</span>
      <span class="grow"><div class="item-title">${U.esc(l.w.nome)} <span class="sub">${Config.TIPOS[l.w.tipo] || ""} · você é ${U.esc(l.w.nomeDe(l.mid))}</span></div>
      <div class="sub num">${l.w.multi ? `sua parte ${U.money(l.despesas)} · pagou ${U.money(l.pago)}` : `despesas ${U.money(l.despesas)}`}${l.aportes ? ` · aportes ${U.money(l.aportes)}` : ""}${l.salario + l.receitas ? ` · recebeu ${U.money(l.salario + l.receitas)}` : ""}${Math.abs(l.aReceber) >= .01 ? ` · ${l.aReceber > 0 ? "a receber" : "a pagar"} ${U.money(Math.abs(l.aReceber))}` : ""}</div></span>
      <span class="item-amt num c-bad">− ${U.money(l.despesas + l.aportes)}</span></div>`).join("");
    return Card.html({titulo: "Quanto cada carteira tirou das suas entradas", corpo: `<div class="list">${linhas}</div>
      <div class="hint">"Pagou" é o que saiu do seu bolso; a diferença para a sua parte vira "a receber / a pagar" e se resolve no acerto.</div>`});
  }
  /** (v2.0.0) Saldo de cada conta bancária (pessoal ou conjunta), juntando todas as carteiras */
  cardContas(){
    const l = this.k.saldosContas().filter(x => !x.conta.arquivada);
    if (!l.length) return Card.html({titulo: "Minhas contas", corpo: `<div class="sub">Cadastre suas contas (corrente, poupança, cartão, dinheiro) para ver o saldo de cada uma.</div>${Botao.html({texto: "Cadastrar contas", acao: "minhascontas", tam: "sm", classe: "self-start"})}`});
    const total = l.reduce((t, x) => t + x.saldo, 0);
    return Card.html({titulo: "Minhas contas", direita: `<span class="row" style="gap:6px">${Pill.html(`total ${U.money(total)}`, total < 0 ? "bad" : "muted")}<button class="link-linha" data-act="vergestao" data-v="contas">Ver contas ›</button></span>`, corpo: `<div class="list">${l.map(x => `<div class="item" style="cursor:default">
        <span class="grow"><div class="item-title">${U.esc(x.conta.nome || Config.tipoConta(x.conta.tipo))} ${x.conta.carteira ? Pill.html("conjunta", "muted") : ""}</div>
        <div class="sub">${U.esc(Config.tipoConta(x.conta.tipo))}${x.conta.banco ? " · " + U.esc(x.conta.banco) : ""} · ${x.mov} lançamento${x.mov === 1 ? "" : "s"}</div></span>
        <span class="item-amt num ${x.saldo < 0 ? "c-bad" : ""}">${U.money(x.saldo)}</span></div>`).join("")}</div>
      <div class="hint">Saldo = saldo inicial + entradas − saídas, aportes e acertos feitos com a conta, em todas as carteiras. Previstos e contas não pagas ainda não contam.</div>`});
  }
  cardRegra(p, s){
    const g = this.k.porGrupo(p), gp = this.k.percentuais(), base = s.entradas;
    const blocos = this.k.potes().map(x => {
      const v = g[x.id] || 0, lim = base * (+gp[x.id] || 0) / 100;
      const tom = x.guardar ? (lim && v >= lim ? "good" : "") : Financas.estadoMeta(v, lim);
      return `<div class="grp"><div class="row">${Ponto.html(x.color)}<span class="grow"><b>${U.esc(x.name)}</b> <span class="sub">${gp[x.id]}%</span></span><span class="num" style="font-weight:600">${U.money(v)}</span>${lim ? `<span class="sub num">/ ${U.money(lim)}</span>` : ""}</div>
        ${Barra.html(lim ? v / lim * 100 : 0, tom, x.color)}</div>`;
    }).join("");
    const ref = this.k.referencia();
    return Card.html({titulo: ref && ref.modelo() !== "regra" ? `Minha divisão · ${U.esc(ref.tituloDivisao())}` : `Minha regra ${U.esc(Carteira.rotuloRegra(gp))}`, direita: Pill.html(base ? `base: receitas ${U.money(base)}` : "sem receita lançada", "muted"), corpo: blocos});
  }
  cardCategorias(p){
    const l = this.k.porCategoria(p), max = l[0]?.valor || 1;
    if (!l.length) return Card.html({titulo: "Minha parte por categoria", corpo: Vazio.html("Nenhuma despesa sua neste mês.")});
    return Card.html({titulo: "Minha parte por categoria", corpo: l.slice(0, 12).map(x => `<div class="mf-bar"><span class="row" style="grid-column:1/3;gap:6px">${Ponto.html(x.cor)}${U.esc(x.nome)} <span class="sub">${U.esc([...x.carteiras].join(", "))}</span></span><span class="num" style="text-align:right">${U.money(x.valor)}</span>
      <span></span><span class="trk"><i style="width:${x.valor / max * 100}%;background:${U.esc(x.cor)}"></i></span><span></span></div>`).join("")});
  }
  cardHistorico(){
    const hs = this.k.historico(6), max = Math.max(1, ...hs.map(x => Math.max(x.entradas, x.saidas)));
    const linhas = hs.map(x => `<div class="mf-bar"><span class="sub">${U.esc(x.rotulo)}</span>
      <span><span class="trk" style="display:block;margin-bottom:3px"><i style="width:${x.entradas / max * 100}%;background:var(--good)"></i></span><span class="trk" style="display:block"><i style="width:${x.saidas / max * 100}%;background:var(--bad)"></i></span></span>
      <span class="num ${x.sobra < 0 ? "c-bad" : ""}" style="text-align:right">${U.money(x.sobra)}</span></div>`).join("");
    return Card.html({titulo: "Últimos 6 meses", direita: Pill.html("entradas × saídas · sobra", "muted"), corpo: linhas});
  }
  acoes(){ return {minhascontas: () => this.app.telas.gestao.abrir("contas")}; }   // (v3.2.0) página Contas e categorias
}
