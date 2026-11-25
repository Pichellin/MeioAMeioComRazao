/* Meio a Meio com Razão — js/nucleo/util.js
   Classe U: utilitários estáticos de formatação, datas e armazenamento do navegador. Sem estado. */
"use strict";

class U {
  static BRL = new Intl.NumberFormat("pt-BR", {style: "currency", currency: "BRL"});

  static $(s){ return document.querySelector(s); }
  static $$(s, raiz = document){ return [...raiz.querySelectorAll(s)]; }
  /** Escapa texto para entrar em HTML (todo dado do usuário passa por aqui) */
  static esc(s){ return String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"}[c])); }
  static r2(n){ return Math.round((+n || 0) * 100) / 100; }
  static money(n){ return U.BRL.format(U.r2(n)); }
  static uid(){ return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-5); }
  static pad(n){ return String(n).padStart(2, "0"); }
  static cap(s){ return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  /** minúsculas e sem acento, para comparar textos */
  static norm(s){ return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }

  /* ---------- datas no formato AAAA-MM-DD ---------- */
  static ds(d){ return `${d.getFullYear()}-${U.pad(d.getMonth() + 1)}-${U.pad(d.getDate())}`; }
  static pd(s){ const [y, m, d] = String(s).split("-").map(Number); return new Date(y, m - 1, d); }
  static today(){ return U.ds(new Date()); }
  static addDays(s, n){ const d = U.pd(s); d.setDate(d.getDate() + n); return U.ds(d); }
  /** soma meses mantendo o dia (31 vira o último dia do mês quando não existe) */
  static addMonths(s, k){ const d = U.pd(s), dia = d.getDate(), t = new Date(d.getFullYear(), d.getMonth() + k, 1); t.setDate(Math.min(dia, new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate())); return U.ds(t); }
  static daysBetween(a, b){ return Math.round((U.pd(b) - U.pd(a)) / 86400000); }
  static dayLabel(s){ return U.cap(U.pd(s).toLocaleDateString("pt-BR", {weekday: "short", day: "2-digit", month: "short"})); }
  static shortDate(s){ return U.pd(s).toLocaleDateString("pt-BR", {day: "2-digit", month: "short"}); }
  static greeting(){ const h = new Date().getHours(); return h < 5 ? "Boa madrugada" : h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"; }

  /* ---------- valores ---------- */
  /** "1.234,56", "1234,5", "3.600" ou "12.5" → número; NaN se não der */
  static parseMoney(v){
    v = String(v ?? "").trim().replace(/[R$\s]/g, "");
    if (v.includes(",")) v = v.replace(/\./g, "").replace(",", ".");
    else if (/^\d{1,3}(\.\d{3})+$/.test(v)) v = v.replace(/\./g, "");
    const n = parseFloat(v); return isFinite(n) ? U.r2(n) : NaN;
  }
  static fmtInput(n){ return (n == null || n === "") ? "" : String(U.r2(n)).replace(".", ","); }
  static compact(v){ return v >= 1000 ? `R$ ${(v / 1000).toFixed(1).replace(".", ",").replace(",0", "")}mil` : `R$ ${Math.round(v)}`; }
  /** Nome de exemplo: pessoa001, pessoa002, … (nunca nomes reais) */
  static pnum(i){ return `pessoa${String(i).padStart(3, "0")}`; }

  /* ---------- localStorage (só conveniências deste aparelho) ---------- */
  static lsGet(k){ try { return localStorage.getItem(k); } catch(e) { return null; } }
  static lsSet(k, v){ try { localStorage.setItem(k, v); } catch(e) {} }
}
