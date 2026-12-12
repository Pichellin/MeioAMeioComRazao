/* Meio a Meio com Razão — js/formularios/exportador.js
   ExportadorExcel: gera a planilha .xlsx (Lançamentos, Saldos, Resumo mensal, Projetos) com a biblioteca SheetJS. */
"use strict";

class ExportadorExcel {
  constructor(app){ this.app = app; }
  get c(){ return this.app.S.carteira; }
  get fin(){ return this.app.S.fin; }

  linha(e, c = this.c){
    const t = Financas.tipo(e), k = c.cat(e.cat), sub = k.path.split(" › ").slice(1).join(" › ");
    const base = {"Data": e.date, "Tipo": "", "Item - Produto": "", "Descritivo": e.note || "", "Categoria": "", "Subcategoria": "", "Grupo": "", "Valor": +e.amount, "Pago/recebido por": "", "Para": "",
      "Forma de pagamento": Config.pagamento(e.pay), "Projeto": c.projeto(e.project)?.name || "", "Parcela": e.installment ? `${e.installment.n}/${e.installment.of}` : "",
      "Conta": e.bill ? (e.paid ? "Paga" : "Pendente") : "", "Vencimento": e.bill ? (e.due || e.date) : "", "Conta bancária": this.app.consol?.nomeConta(e.conta) || "", "Divisão": ""};
    if (t === "transfer"){ const k2 = this.app.consol, d = k2?.conta(e.contaDestino), o = k2?.conta(e.conta);   // (v2.2.0, v3.5.1)
      const modo = e.modo || (!e.contaDestino && e.para ? "alguem" : d?.tipo === "cartao" ? "fatura" : Consolidado.ehDinheiro(d) ? "saque" : Consolidado.ehDinheiro(o) ? "deposito" : "entre");
      const tipo = {entre: "Transferência", saque: "Saque", deposito: "Depósito", fatura: "Pagamento de fatura", alguem: "Transferência para pessoa"}[modo];
      return {...base, "Tipo": tipo, "Item - Produto": e.desc || tipo, "Para": modo === "alguem" ? c.nomeDe(e.para) : (k2?.nomeConta(e.contaDestino) || "")}; }
    if (t === "settle") return {...base, "Tipo": "Acerto", "Item - Produto": e.desc || `${c.nomeDe(e.from)} pagou ${c.nomeDe(e.to)}`, "Pago/recebido por": c.nomeDe(e.from), "Para": c.nomeDe(e.to)};
    if (t === "aporte") return {...base, "Tipo": "Aporte", "Item - Produto": e.desc || k.name, "Categoria": k.rootName, "Subcategoria": sub, "Grupo": c.pote(k.group).name, "Pago/recebido por": c.nomeDe(e.paidBy)};
    if (t === "income"){ const r = Config.catReceita(e.cat); return {...base, "Tipo": "Receita", "Item - Produto": e.desc || r.name, "Categoria": r.name, "Pago/recebido por": c.nomeDe(e.receivedBy)}; }
    const o = {...base, "Tipo": Financas.pendente(e) ? "Despesa (pendente)" : "Despesa", "Item - Produto": e.desc || k.name, "Categoria": k.rootName, "Subcategoria": sub, "Grupo": c.pote(k.group).name,
      "Pago/recebido por": c.nomeDe(e.paidBy), "Divisão": Config.DIVISOES[e.splitMode] || ""};
    c.membros().forEach(m => o[`Parte ${m.name}`] = U.r2((+e.amount || 0) * ((e.shares || {})[m.id] || 0) / 100));
    return o;
  }
  pasta(){
    const c = this.c, fin = this.fin, ms = c.membros(), wb = XLSX.utils.book_new();
    const linhas = [...this.app.S.lancamentos].sort((a, b) => a.date.localeCompare(b.date)).map(e => this.linha(e));
    const ws = XLSX.utils.json_to_sheet(linhas.length ? linhas : [{"Data": "", "Item - Produto": "Sem lançamentos"}]);
    ws["!cols"] = Object.keys(linhas[0] || {a: 1}).map(k => ({wch: Math.max(10, k.length + 2)}));
    XLSX.utils.book_append_sheet(wb, ws, "Lançamentos");
    const net = fin.saldos();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(ms.map(m => ({"Pessoa": m.name, "Peso": +m.weight || 1, "Receitas no mês": U.r2(c.rendaMembroNo(m, c.periodo(0, "mes"))), "Saldo (+ recebe / − deve)": U.r2(net[m.id])}))), "Saldos");
    const desp = Financas.efetivos(fin.despesas()), rec = Financas.efetivos(fin.receitas()), ap = Financas.efetivos(fin.aportes());
    const resumo = []; for (let k = 11; k >= 0; k--){
      const p = c.periodo(-k, "mes"), l = Financas.noPeriodo(p, desp), r = Financas.soma(Financas.noPeriodo(p, rec)), g = Financas.soma(l), a = Financas.soma(Financas.noPeriodo(p, ap));
      const o = {"Período": p.label, "Início": p.start, "Fim": p.end, "Receitas": U.r2(r), "Gastos": U.r2(g), "Aportes": U.r2(a), "Sobra": U.r2(r - g - a)};
      ms.forEach(m => o[m.name] = U.r2(Financas.consumo(l, m.id))); resumo.push(o);
    }
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(resumo), "Resumo mensal");
    if (c.projetos().length) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(c.projetos().map(p => { const l = desp.filter(e => e.project === p.id); return {"Projeto": p.name, "Situação": p.archived ? "Concluído" : "Ativo", "Lançamentos": l.length, "Total": U.r2(Financas.soma(l))}; })), "Projetos");
    return wb;
  }
  /** (v2.3.0) Todos os meus dados numa planilha: uma aba por carteira, minhas contas e meu perfil (antes de excluir a conta) */
  pastaMeusDados(){
    const k = this.app.consol, wb = XLSX.utils.book_new(), usados = new Set();
    const nomeAba = n => { let b = String(n || "Carteira").replace(/[\\/?*[\]:]/g, " ").slice(0, 28) || "Carteira", x = b, i = 2; while (usados.has(x)) x = `${b.slice(0, 25)} ${i++}`; usados.add(x); return x; };
    const vistas = new Set();
    for (const w of [...k.minhas().map(x => x.w), ...this.app.S.carteiras()]){
      if (vistas.has(w.id)) continue; vistas.add(w.id);
      const l = [...k.lancDe(w)].sort((a, b) => String(a.date).localeCompare(String(b.date))).map(e => this.linha(e, w));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(l.length ? l : [{"Data": "", "Item - Produto": "Sem lançamentos carregados"}]), nomeAba(w.nome));
    }
    const contas = k.saldosContas().map(x => ({"Conta": x.conta.nome, "Tipo": Config.tipoConta(x.conta.tipo), "Banco": x.conta.banco || "", "De quem": x.conta.carteira ? "conjunta" : "pessoal",
      "Saldo inicial": +x.conta.saldoInicial || 0, "Saldo atual": U.r2(x.saldo)}));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(contas.length ? contas : [{"Conta": "Nenhuma"}]), nomeAba("Minhas contas"));
    const pf = k.perfil();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([{"Receitas lançadas no mês": U.r2(k.resumo(pf.periodo(0)).entradas), "Mês pessoal começa no dia": pf.d.diaPagto || 1, "Alerta (%)": pf.d.alertaPct || ""}]), nomeAba("Meu perfil"));
    return wb;
  }
  baixarMeusDados(){ return this.baixar(this.pastaMeusDados(), `meio-a-meio-meus-dados-${U.today()}.xlsx`); }
  async baixar(pasta = null, nomeArq = null){
    const av = this.app.aviso;
    if (!window.XLSX) return av.mostrar("A biblioteca de planilhas não carregou. Recarregue a página.", "bad");
    const buf = XLSX.write(pasta || this.pasta(), {type: "array", bookType: "xlsx"});
    const nome = nomeArq || `meio-a-meio-${this.c.nome.normalize("NFD").replace(/[^\w]+/g, "-").toLowerCase()}-${U.today()}.xlsx`;
    if (Nativo.ativo) return Nativo.compartilharArquivo(nome, buf, av);   // (V12) no APK: salva e abre "Compartilhar"
    let dl = null; try { if (window.claude?.use) dl = await claude.use("downloads"); } catch(e) {}
    if (dl){
      try { await dl.save({filename: nome, data: new Uint8Array(buf)}); av.mostrar("Planilha baixada."); }
      catch(e){ if (e?.code !== "declined") av.mostrar("Não foi possível baixar a planilha aqui.", "bad"); }
    } else {
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([buf], {type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"})); a.download = nome; a.click();
    }
  }
}
