/* Meio a Meio com Razão — js/utils.js
   Funções utilitárias: formatação de moeda e datas, escape de HTML, constantes (cores, categorias padrão). */
"use strict";

/* ================= utilidades ================= */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]));
const BRL = new Intl.NumberFormat("pt-BR", {style:"currency", currency:"BRL"});
const money = n => BRL.format(Math.round((+n || 0) * 100) / 100);
const r2 = n => Math.round((+n || 0) * 100) / 100;
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-5);
const pad = n => String(n).padStart(2, "0");
const ds = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const pd = s => { const [y,m,d] = String(s).split("-").map(Number); return new Date(y, m-1, d); };
const today = () => ds(new Date());
const addDays = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ds(d); };
const addMonthsClamp = (s, k) => { const d = pd(s), day = d.getDate(); const t = new Date(d.getFullYear(), d.getMonth() + k, 1); const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate(); t.setDate(Math.min(day, last)); return ds(t); };
function parseMoney(v){ v = String(v ?? "").trim().replace(/[R$\s]/g, ""); if (v.includes(",")) v = v.replace(/\./g, "").replace(",", "."); else if (/^\d{1,3}(\.\d{3})+$/.test(v)) v = v.replace(/\./g, ""); const n = parseFloat(v); return isFinite(n) ? r2(n) : NaN; }
const fmtInput = n => (n == null || n === "") ? "" : String(r2(n)).replace(".", ",");
const lsGet = k => { try { return localStorage.getItem(k); } catch(e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch(e) {} };
const dayLabel = s => { const t = pd(s).toLocaleDateString("pt-BR", {weekday:"short", day:"2-digit", month:"short"}); return t.charAt(0).toUpperCase() + t.slice(1); };
const shortDate = s => pd(s).toLocaleDateString("pt-BR", {day:"2-digit", month:"short"});

const MEMBER_COLORS = ["#1f63d6","#d0633f","#0e7c66","#9b4fd0","#c9932b","#2f9fc4","#6e8a2e","#cf4a86","#5d6b7a","#a35a2a","#3d8f8f","#7a5cc4"];
const DEFAULT_CATS = [
  ["mercado","Mercado","#2f9e6e"],["moradia","Moradia","#4467d6"],["contas","Contas da casa","#2f9fc4"],
  ["transporte","Transporte","#c9932b"],["restaurantes","Restaurantes","#d0633f"],["lazer","Lazer","#9b4fd0"],
  ["saude","Saúde","#cf4a86"],["educacao","Educação","#3d8f8f"],["assinaturas","Assinaturas","#7a5cc4"],
  ["compras","Compras","#a35a2a"],["pets","Pets","#6e8a2e"],["outros","Outros","#5d6b7a"]
].map(([id,name,color]) => ({id, name, color}));
const TYPE_LABEL = {individual:"Individual", casal:"Casal", grupo:"Grupo"};
const FREQ_LABEL = {none:"Não repete", daily:"Diária", weekly:"Semanal", biweekly:"Quinzenal", monthly:"Mensal"};

/* ================= V03: constantes novas ================= */
const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const daysBetween = (a, b) => Math.round((pd(b) - pd(a)) / 86400000);
const PAY = [["pix","Pix"],["debito","Débito"],["credito","Crédito"],["dinheiro","Dinheiro"],["boleto","Boleto"],["outro","Outro"]].map(([id, name]) => ({id, name}));
const PAY_COLORS = {pix:"#2f9fc4", debito:"#4467d6", credito:"#9b4fd0", dinheiro:"#2f9e6e", boleto:"#c9932b", outro:"#5d6b7a"};
const payName = id => PAY.find(p => p.id === id)?.name || "";
const INCOME_CATS = [["salario","Salário","#2f855a"],["extra","Renda extra","#3d8f8f"],["reembolso","Reembolso","#2f9fc4"],["outras","Outras receitas","#6e8a2e"]].map(([id, name, color]) => ({id, name, color}));
const incCatById = id => INCOME_CATS.find(c => c.id === id) || INCOME_CATS[3];
const UNIT_LABEL = {dia:"Dia", semana:"Semana", mes:"Mês", ano:"Ano"};
const TREND_N = {dia:14, semana:8, mes:6, ano:5};

/* ================= V05 ================= */
function greeting(){ const h = new Date().getHours(); return h < 5 ? "Boa madrugada" : h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"; }
const compact = v => v >= 1000 ? `R$ ${(v / 1000).toFixed(1).replace(".", ",").replace(",0", "")}mil` : `R$ ${Math.round(v)}`;
/* Valor para célula de calendário: "R$ 1,4mil" em telas largas, "1,4mil" em celular */
const cellVal = v => `<span class="vf">${compact(v)}</span><span class="vs">${compact(v).replace("R$ ", "")}</span>`;
const pnum = i => `Pessoa ${pad(i)}`;

/* ================= V06: regra 50/30/20 e categorias em árvore ================= */
const GROUPS = [
  {id: "nec", name: "Necessidades", short: "Necessidades", def: 50, color: "#1f63d6"},
  {id: "des", name: "Desejos", short: "Desejos", def: 30, color: "#d0633f"},
  {id: "inv", name: "Reserva e investimento", short: "Reserva e invest.", def: 20, color: "#7a4fd0"}
];
const groupById = id => GROUPS.find(g => g.id === id) || GROUPS[1];
/* Árvore padrão sugerida. kw = palavras que o "Preencher" usa para reconhecer a categoria. Ids fixos para não duplicar entre aparelhos. */
const DEFAULT_TREE = [
  {id: "moradia", name: "Moradia", color: "#4467d6", group: "nec", kw: ["moradia", "casa"], children: [
    {id: "moradia-aluguel", name: "Aluguel", kw: ["aluguel"]}, {id: "moradia-prestacao", name: "Prestação da casa/apartamento", kw: ["prestacao", "financiamento", "parcela da casa"]},
    {id: "moradia-condominio", name: "Condomínio", kw: ["condominio"]}, {id: "moradia-iptu", name: "IPTU", kw: ["iptu"]}, {id: "moradia-manutencao", name: "Manutenção e reparos", kw: ["reforma", "reparo", "encanador", "eletricista"]}]},
  {id: "mercado", name: "Mercado", color: "#2f9e6e", group: "nec", kw: ["mercado", "supermercado", "atacad", "compras do mes"], children: [
    {id: "mercado-supermercado", name: "Supermercado", kw: ["supermercado", "atacad", "atacarejo"]}, {id: "mercado-feira", name: "Feira e hortifruti", kw: ["feira", "hortifruti", "sacolao", "verdura", "fruta"]},
    {id: "mercado-padaria", name: "Padaria", kw: ["padaria", "pao"]}, {id: "mercado-acougue", name: "Açougue", kw: ["acougue", "carne"]}]},
  {id: "contas", name: "Contas da casa", color: "#2f9fc4", group: "nec", kw: ["conta de", "contas"], children: [
    {id: "contas-energia", name: "Energia", kw: ["luz", "energia", "enel", "cemig", "copel", "light", "cpfl"]}, {id: "contas-agua", name: "Água", kw: ["agua", "sabesp", "saneamento"]},
    {id: "contas-gas", name: "Gás", kw: ["gas", "botijao"]}, {id: "contas-internet", name: "Internet", kw: ["internet", "wifi", "fibra"]}, {id: "contas-telefone", name: "Telefone e celular", kw: ["telefone", "celular", "plano do celular"]}]},
  {id: "transporte", name: "Transporte", color: "#c9932b", group: "nec", kw: ["transporte"], children: [
    {id: "transporte-carro", name: "Carro", kw: ["carro"], children: [
      {id: "transporte-carro-combustivel", name: "Combustível", kw: ["gasolina", "etanol", "alcool", "diesel", "combustivel", "posto", "abasteci"]},
      {id: "transporte-carro-oficina", name: "Oficina e manutenção", kw: ["oficina", "mecanico", "pneu", "revisao", "troca de oleo"]},
      {id: "transporte-carro-seguro", name: "Seguro, IPVA e licenciamento", kw: ["seguro", "ipva", "licenciamento", "multa"]}]},
    {id: "transporte-moto", name: "Moto", kw: ["moto"], children: [
      {id: "transporte-moto-combustivel", name: "Combustível", kw: ["gasolina", "combustivel", "posto", "abasteci"]},
      {id: "transporte-moto-oficina", name: "Oficina e manutenção", kw: ["oficina", "mecanico", "pneu", "revisao"]}]},
    {id: "transporte-publico", name: "Transporte público", kw: ["onibus", "metro", "trem", "bilhete unico", "passagem"]},
    {id: "transporte-app", name: "Aplicativo e táxi", kw: ["uber", "99", "taxi", "corrida"]},
    {id: "transporte-estac", name: "Estacionamento e pedágio", kw: ["estacionamento", "pedagio", "sem parar", "zona azul"]}]},
  {id: "saude", name: "Saúde", color: "#cf4a86", group: "nec", kw: ["saude"], children: [
    {id: "saude-farmacia", name: "Farmácia", kw: ["farmacia", "remedio", "drogaria"]}, {id: "saude-consultas", name: "Consultas e exames", kw: ["consulta", "medico", "exame", "dentista"]},
    {id: "saude-plano", name: "Plano de saúde", kw: ["plano de saude", "unimed", "amil", "bradesco saude", "hapvida"]}]},
  {id: "educacao", name: "Educação", color: "#3d8f8f", group: "nec", kw: ["educacao"], children: [
    {id: "educacao-escola", name: "Escola e faculdade", kw: ["escola", "faculdade", "mensalidade"]}, {id: "educacao-cursos", name: "Cursos", kw: ["curso"]}, {id: "educacao-material", name: "Material e livros", kw: ["livro", "material escolar", "apostila"]}]},
  {id: "pets", name: "Pets", color: "#6e8a2e", group: "nec", kw: ["pet"], children: [
    {id: "pets-racao", name: "Ração", kw: ["racao", "petisco"]}, {id: "pets-vet", name: "Veterinário", kw: ["veterinario", "vacina do", "banho e tosa"]}]},
  {id: "assinaturas", name: "Assinaturas", color: "#7a5cc4", group: "nec", kw: ["assinatura"], children: [
    {id: "assinaturas-streaming", name: "Streaming", kw: ["netflix", "spotify", "prime", "disney", "youtube", "hbo", "max", "globoplay", "deezer"]}, {id: "assinaturas-apps", name: "Apps e serviços", kw: ["icloud", "google one", "app", "software"]}]},
  {id: "lazer", name: "Lazer", color: "#9b4fd0", group: "des", kw: ["lazer"], children: [
    {id: "lazer-passeios", name: "Passeios", kw: ["passeio", "parque"]}, {id: "lazer-viagens", name: "Viagens", kw: ["viagem", "hotel", "pousada", "passagem aerea"]}, {id: "lazer-eventos", name: "Cinema, shows e eventos", kw: ["cinema", "show", "ingresso", "teatro", "jogo"]}]},
  {id: "restaurantes", name: "Restaurantes", color: "#d0633f", group: "des", kw: ["restaurante"], children: [
    {id: "restaurantes-rest", name: "Restaurante", kw: ["restaurante", "almoco", "jantar"]}, {id: "restaurantes-delivery", name: "Delivery", kw: ["ifood", "delivery", "rappi"]}, {id: "restaurantes-lanches", name: "Lanches e café", kw: ["lanche", "pizza", "hamburguer", "cafe", "bar", "sorvete"]}]},
  {id: "compras", name: "Lojas", color: "#a35a2a", group: "des", kw: ["loja", "compras"], children: [
    {id: "compras-roupas", name: "Roupas e calçados", kw: ["roupa", "tenis", "sapato", "calca", "camisa"]}, {id: "compras-eletronicos", name: "Eletrônicos e eletrodomésticos", kw: ["tv", "televisao", "geladeira", "fogao", "notebook", "celular novo", "maquina de lavar"]},
    {id: "compras-casa", name: "Casa e decoração", kw: ["movel", "moveis", "sofa", "decoracao", "cama", "mesa"]}, {id: "compras-online", name: "Compras online", kw: ["amazon", "shopee", "mercado livre", "magalu", "shein"]}]},
  {id: "outros", name: "Outros", color: "#5d6b7a", group: "des", kw: ["outros"]},
  {id: "reserva", name: "Reserva de emergência", color: "#7a4fd0", group: "inv", kw: ["reserva", "emergencia", "poupanca"]},
  {id: "investimentos", name: "Investimentos", color: "#5a3fb0", group: "inv", kw: ["investi", "investimento", "aplicacao", "apliquei"], children: [
    {id: "investimentos-rf", name: "Renda fixa (CDB, Tesouro)", kw: ["cdb", "tesouro", "lci", "lca", "renda fixa"]}, {id: "investimentos-rv", name: "Ações e FIIs", kw: ["acoes", "acao", "fii", "fundo imobiliario", "bolsa"]},
    {id: "investimentos-prev", name: "Previdência", kw: ["previdencia", "pgbl", "vgbl"]}]}
];
const DEFAULT_GROUP = {}, DEFAULT_KW = {};
(function walk(nodes){ for (const n of nodes){ if (n.group) DEFAULT_GROUP[n.id] = n.group; DEFAULT_KW[n.id] = n.kw || []; if (n.children) walk(n.children); } })(DEFAULT_TREE);
/* Árvore → lista plana {id, name, color?, parent, group?} — é assim que fica guardada na carteira */
function flattenTree(nodes, parent){ const out = []; for (const n of nodes){ const c = {id: n.id, name: n.name, parent: parent || null}; if (!parent){ c.color = n.color; c.group = n.group; } out.push(c); if (n.children) out.push(...flattenTree(n.children, n.id)); } return out; }
const MAX_CAT_DEPTH = 4;
