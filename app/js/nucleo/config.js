/* Meio a Meio com Razão — js/nucleo/config.js
   Classe Config: constantes do app (cores, rótulos, categorias padrão, a árvore sugerida e os 6 potes). */
"use strict";

class Config {
  static CORES = ["#1f63d6","#d0633f","#0e7c66","#9b4fd0","#c9932b","#2f9fc4","#6e8a2e","#cf4a86","#5d6b7a","#a35a2a","#3d8f8f","#7a5cc4"];
  static TIPOS = {individual: "Individual", casal: "Casal", grupo: "Grupo"};
  static FREQ = {none: "Não repete", daily: "Diária", weekly: "Semanal", biweekly: "Quinzenal", monthly: "Mensal"};
  static UNIDADES = {dia: "Dia", semana: "Semana", mes: "Mês", ano: "Ano"};
  static TENDENCIA_N = {dia: 14, semana: 8, mes: 6, ano: 5};
  static MAX_NIVEL_CAT = 4;
  /** (V10) Nomes das formas de divisão de uma despesa */
  static DIVISOES = {equal: "Meio a Meio", ratio: "com Razão %", custom: "Personalizado %", valor: "Valor exato", todo: "Deve tudo", solo: "Individual"};   // (v3.2.0) valor exato e "deve tudo"
  static PAGAMENTOS = [["pix","Pix"],["debito","Débito"],["credito","Crédito"],["dinheiro","Dinheiro"],["boleto","Boleto"],["outro","Outro"]].map(([id, name]) => ({id, name}));
  static CORES_PAGAMENTO = {pix:"#2f9fc4", debito:"#4467d6", credito:"#9b4fd0", dinheiro:"#2f9e6e", boleto:"#c9932b", outro:"#5d6b7a"};
  static CATS_RECEITA = [["salario","Salário","#2f855a"],["extra","Renda extra","#3d8f8f"],["reembolso","Reembolso","#2f9fc4"],["outras","Outras receitas","#6e8a2e"]].map(([id, name, color]) => ({id, name, color}));
  /** (v2.0.0) Tipos de conta bancária */
  static TIPOS_CONTA = [["corrente", "Conta corrente"], ["poupanca", "Poupança"], ["dinheiro", "Dinheiro em espécie (bolso/bolsa)"], ["cartao", "Cartão de crédito"], ["investimento", "Investimento"], ["digital", "Conta digital / Pix"]];
  static tipoConta(id){ return (Config.TIPOS_CONTA.find(t => t[0] === id) || ["", "Conta"])[1]; }
  /** Grupos do antigo 50/30/20 (até a v3.4.0). Só servem para achar o pote de categorias antigas (MAPA_POTES). */
  static GRUPOS = [
  {id: "nec", name: "Necessidades", short: "Necessidades", def: 50, color: "#1f63d6"},
  {id: "des", name: "Desejos", short: "Desejos", def: 30, color: "#d0633f"},
  {id: "inv", name: "Reserva e investimento", short: "Reserva e invest.", def: 20, color: "#7a4fd0"}
];
  /* Categorias raiz das versões V01–V05 (usadas na migração de carteiras antigas) */
  static CATS_ANTIGAS = [
  ["mercado","Mercado","#2f9e6e"],["moradia","Moradia","#4467d6"],["contas","Contas da casa","#2f9fc4"],
  ["transporte","Transporte","#c9932b"],["restaurantes","Restaurantes","#d0633f"],["lazer","Lazer","#9b4fd0"],
  ["saude","Saúde","#cf4a86"],["educacao","Educação","#3d8f8f"],["assinaturas","Assinaturas","#7a5cc4"],
  ["compras","Compras","#a35a2a"],["pets","Pets","#6e8a2e"],["outros","Outros","#5d6b7a"]
].map(([id, name, color]) => ({id, name, color}));
  /* Árvore padrão sugerida. kw = palavras que o "Preencher" usa para reconhecer a categoria. Ids fixos para não duplicar entre aparelhos. */
  static ARVORE = [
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

  static pagamento(id){ return Config.PAGAMENTOS.find(p => p.id === id)?.name || ""; }
  static catReceita(id){ return Config.CATS_RECEITA.find(c => c.id === id) || Config.CATS_RECEITA[3]; }
  /* (v3.4.0) Divisão do orçamento: modelos e os 6 potes */
  /* (v3.5.0) o 50/30/20 saiu: ficam os 6 potes (padrão) e o Do meu jeito */
  static MODELOS = [["potes", "6 potes"], ["meu", "Do meu jeito"]];
  static MODELO_DICA = {potes: "Divide a renda em seis potes com propósito. Cada categoria cai em um pote.",
    meu: "Crie, renomeie e exclua potes. Pode importar os 6 potes e continuar a partir deles."};
  static POTES6 = [
    {id: "fixos", name: "Custos fixos", pct: 30, color: "#2f5fb3", guardar: false},
    {id: "liberdade", name: "Liberdade financeira", pct: 25, color: "#0f6e6a", guardar: true},
    {id: "conforto", name: "Conforto", pct: 15, color: "#d9578a", guardar: false},
    {id: "metas", name: "Metas", pct: 15, color: "#6f45c4", guardar: true},
    {id: "prazeres", name: "Prazeres", pct: 10, color: "#c84a2c", guardar: false},
    {id: "conhecimento", name: "Conhecimento", pct: 5, color: "#b07a12", guardar: false}];
  /** Para qual pote cada categoria padrão (ou grupo antigo nec/des/inv) vai */
  static MAPA_POTES = {moradia: "fixos", mercado: "fixos", contas: "fixos", transporte: "fixos", saude: "fixos", pets: "fixos", educacao: "conhecimento",
    assinaturas: "conforto", compras: "conforto", lazer: "prazeres", restaurantes: "prazeres", outros: "prazeres", reserva: "liberdade", investimentos: "liberdade",
    nec: "fixos", des: "prazeres", inv: "liberdade"};
  static CORES_POTE = ["#2f5fb3", "#0f6e6a", "#d9578a", "#6f45c4", "#c84a2c", "#b07a12", "#3d7ea6", "#5d6b7a"];
  static grupo(id){ return Config.GRUPOS.find(g => g.id === id) || Config.GRUPOS[1]; }
  /** Árvore → lista plana {id, name, color?, parent, group?} — é assim que fica guardada na carteira */
  static achatar(nos, pai){
    const out = [];
    for (const n of nos){ const c = {id: n.id, name: n.name, parent: pai || null}; if (!pai){ c.color = n.color; c.group = n.group; } out.push(c); if (n.children) out.push(...Config.achatar(n.children, n.id)); }
    return out;
  }
}
/* Índices derivados da árvore: grupo padrão de cada raiz e palavras-chave de cada categoria */
Config.GRUPO_PADRAO = {}; Config.PALAVRAS = {};
(function percorre(nos){ for (const n of nos){ if (n.group) Config.GRUPO_PADRAO[n.id] = n.group; Config.PALAVRAS[n.id] = n.kw || []; if (n.children) percorre(n.children); } })(Config.ARVORE);
