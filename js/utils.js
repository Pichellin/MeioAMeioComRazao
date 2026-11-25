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
