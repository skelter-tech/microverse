'use strict';
/* Refaz as contas da planilha. O que não sabe calcular com certeza vira "Nao" (não conferido), nunca um palpite.
   Conferido por testar.js contra resultados gravados pelo Excel de verdade. */
const Formulas = (() => {
  class Nao { constructor(m) { this.message = m; } }
  class Err { constructor(c) { this.c = c; } }
  class Mat { constructor(l, c, d) { this.l = l; this.c = c; this.d = d; } }
  class Faixa { constructor(i, l0, c0, l1, c1) { this.i = i; this.l0 = l0; this.c0 = c0; this.l1 = l1; this.c1 = c1; } }
  const erro = c => { throw new Err(c); }, nao = m => { throw new Nao(m); };
  const chave = (i, l, c) => (i * 1048576 + l) * 16384 + c;
  const letras = c => { let s = ''; c++; while (c) { s = String.fromCharCode(65 + (c - 1) % 26) + s; c = Math.floor((c - 1) / 26); } return s; };
  const coluna = s => { let n = 0; for (const x of s) n = n * 26 + x.charCodeAt(0) - 64; return n - 1; };
  const nome = (l, c) => letras(c) + (l + 1);

  /* ---------- Leitura da fórmula ---------- */
  const PEDACO = /\s+|"((?:[^"]|"")*)"|(#(?:REF!|N\/A|VALUE!|DIV\/0!|NAME\?|NUM!|NULL!|SPILL!|CALC!))|(?:('(?:[^']|'')+'|[\p{L}_][\p{L}\d_.]*)!)?(?:(\$?)([A-Z]{1,3})(\$?)(\d{1,7})(?![\p{L}\d_.(])|(\$?[A-Z]{1,3}):(\$?[A-Z]{1,3})(?![\p{L}\d_.(])|(\$?\d+):(\$?\d+))|(\d+\.?\d*(?:E[+-]?\d+)?|\.\d+(?:E[+-]?\d+)?)|([\p{L}_\\][\p{L}\d_.]*)|(<=|>=|<>|[-+*/^&=<>%(),:;{}@#!\[\]])/uy;
  function pedacos(f) {
    const t = []; PEDACO.lastIndex = 0;
    while (PEDACO.lastIndex < f.length) {
      const em = PEDACO.lastIndex, m = PEDACO.exec(f); if (!m) nao('trecho desconhecido');
      if (m[1] !== undefined) t.push({ k: 'txt', v: m[1].replace(/""/g, '"') });
      else if (m[2]) t.push({ k: 'err', v: m[2] });
      else if (m[5]) t.push({ k: 'cel', aba: m[3], l: m[7] - 1, c: coluna(m[5]), fl: !!m[6], fc: !!m[4], em, fim: PEDACO.lastIndex, pre: m[3] ? m[3].length + 1 : 0 });
      else if (m[8]) { const a = coluna(m[8].replace('$', '')), b = coluna(m[9].replace('$', '')); t.push({ k: 'faixa', aba: m[3], l0: 0, l1: 1048575, c0: Math.min(a, b), c1: Math.max(a, b) }); }
      else if (m[10]) { const a = m[10].replace('$', '') - 1, b = m[11].replace('$', '') - 1; t.push({ k: 'faixa', aba: m[3], l0: Math.min(a, b), l1: Math.max(a, b), c0: 0, c1: 16383 }); }
      else if (m[12]) t.push({ k: 'num', v: +m[12] }); else if (m[13]) t.push({ k: 'nome', v: m[13] }); else if (m[14]) t.push({ k: 'op', v: m[14] });
    }
    return t;
  }
  const guardadas = new Map();
  function ler(f) {
    let a = guardadas.get(f); if (a) { if (a instanceof Nao) throw a; return a; }
    if (guardadas.size > 60000) guardadas.clear();
    try { a = analisar(pedacos(f)); } catch (e) { if (e instanceof Nao) guardadas.set(f, e); throw e; }
    guardadas.set(f, a); return a;
  }
  const PREC = { '=': 1, '<>': 1, '<': 1, '>': 1, '<=': 1, '>=': 1, '&': 2, '+': 3, '-': 3, '*': 4, '/': 4, '^': 5 };
  function analisar(t) {
    let i = 0; const op = v => t[i] && t[i].k === 'op' && t[i].v === v, exige = v => { if (!op(v)) nao('fórmula fora do comum'); i++; };
    function expr(min) {
      let a = unario();
      for (;;) { const o = t[i]; if (!o || o.k !== 'op' || !PREC[o.v] || PREC[o.v] < min) return a; i++; a = { k: 'bin', o: o.v, a, b: expr(PREC[o.v] + 1) }; }
    }
    function unario() { if (op('-')) { i++; return { k: 'neg', a: unario() }; } if (op('+')) { i++; return unario(); } let a = atomo(); while (op('%')) { i++; a = { k: 'pct', a }; } return a; }
    function atomo() {
      const p = t[i++]; if (!p) nao('fórmula incompleta');
      if (p.k === 'num' || p.k === 'txt' || p.k === 'err' || p.k === 'faixa') return p;
      if (p.k === 'cel') {
        if (op(':')) { const q = t[i + 1]; if (!q || q.k !== 'cel' || q.aba) nao('intervalo calculado'); i += 2; return { k: 'faixa', aba: p.aba, l0: Math.min(p.l, q.l), l1: Math.max(p.l, q.l), c0: Math.min(p.c, q.c), c1: Math.max(p.c, q.c) }; }
        if (op('#')) nao('matriz dinâmica'); return p;
      }
      if (p.k === 'nome') {
        const N = p.v.toUpperCase().replace(/^_XLFN\./, '').replace(/^_XLWS\./, '');
        if (op('(')) {
          i++; const args = []; if (op(')')) { i++; return { k: 'fn', n: N, args }; }
          for (;;) { if (op(',') || op(')')) args.push({ k: 'vazio' }); else args.push(expr(1)); if (op(',')) { i++; if (op(')')) { args.push({ k: 'vazio' }); i++; break; } continue; } exige(')'); break; }
          return { k: 'fn', n: N, args };
        }
        if (N === 'TRUE' || N === 'FALSE') return { k: 'log', v: N === 'TRUE' };
        return { k: 'def', n: p.v };
      }
      if (p.v === '(') { const a = expr(1); if (op(',')) nao('união de intervalos'); exige(')'); return a; }
      return nao('sinal ' + p.v);
    }
    const a = expr(1); if (i < t.length) nao('fórmula fora do comum'); return a;
  }
  // Desloca as referências, como o Excel faz ao arrastar. relativa = escreve só o deslocamento, para comparar padrões.
  function mover(f, dl, dc, relativa, l0, c0) {
    let t; try { t = pedacos(f); } catch (e) { return null; }
    let s = '', fim = 0;
    for (const p of t) if (p.k === 'cel') {
      s += f.slice(fim, p.em + p.pre); fim = p.fim;
      if (relativa) s += '«' + (p.fl ? 'L' + p.l : 'l' + (p.l - l0)) + (p.fc ? 'C' + p.c : 'c' + (p.c - c0)) + '»';
      else { const l = p.fl ? p.l : p.l + dl, c = p.fc ? p.c : p.c + dc; s += l < 0 || c < 0 ? '#REF!' : (p.fc ? '$' : '') + letras(c) + (p.fl ? '$' : '') + (l + 1); }
    }
    return s + f.slice(fim);
  }
  const padrao = (f, l, c) => mover(f, 0, 0, true, l, c);

  /* ---------- Valores ---------- */
  const num = v => {
    if (typeof v === 'number') return v; if (v === null || v === undefined) return 0; if (typeof v === 'boolean') return v ? 1 : 0;
    const s = String(v).trim(); if (/^[+-]?\d+$/.test(s)) return +s; if (/\d/.test(s)) nao('texto com cara de número'); return erro('#VALUE!');
  };
  const fmt = n => { if (Number.isInteger(n) && Math.abs(n) < 1e15) return String(n); return nao('número com casas dentro de texto'); };
  const txt = v => v === null || v === undefined ? '' : typeof v === 'number' ? fmt(v) : typeof v === 'boolean' ? nao('lógico dentro de texto') : v;
  const log = v => { if (typeof v === 'boolean') return v; if (typeof v === 'number') return v !== 0; if (v === null) return false; const s = String(v).toUpperCase(); if (s === 'TRUE' || s === 'FALSE') return s === 'TRUE'; return erro('#VALUE!'); };
  const ord = v => typeof v === 'number' ? 0 : typeof v === 'string' ? 1 : 2;
  const r15 = n => n === 0 || !isFinite(n) ? n : +n.toPrecision(15);
  const ORDEM = new Intl.Collator('pt-BR', { sensitivity: 'accent' }), compTexto = (a, b) => a === b ? 0 : ORDEM.compare(a, b);
  function comparar(a, b) {
    if (a === null) a = typeof b === 'string' ? '' : typeof b === 'boolean' ? false : 0; if (b === null) b = typeof a === 'string' ? '' : typeof a === 'boolean' ? false : 0;
    if (ord(a) !== ord(b)) return ord(a) - ord(b);
    if (typeof a === 'number') { a = r15(a); b = r15(b); return a < b ? -1 : a > b ? 1 : 0; }
    if (typeof a === 'string') return compTexto(a, b); return a - b;
  }
  const certo = n => { if (!isFinite(n)) erro('#NUM!'); return n; };
  function conta(o, a, b) {
    let x, y, r;
    switch (o) {
      case '+': x = num(a); y = num(b); r = x + y; return r !== 0 && Math.abs(r) < Math.abs(x) * 1e-15 ? 0 : certo(r);
      case '-': x = num(a); y = num(b); r = x - y; return r !== 0 && Math.abs(r) < Math.abs(x) * 1e-15 ? 0 : certo(r);
      case '*': return certo(num(a) * num(b));
      case '/': x = num(a); y = num(b); if (y === 0) erro('#DIV/0!'); return certo(x / y);
      case '^': x = num(a); y = num(b); if (x === 0 && y === 0) erro('#NUM!'); if (x === 0 && y < 0) erro('#DIV/0!'); return certo(Math.pow(x, y));
      case '&': return txt(a) + txt(b);
      case '=': return comparar(a, b) === 0; case '<>': return comparar(a, b) !== 0; case '<': return comparar(a, b) < 0;
      case '>': return comparar(a, b) > 0; case '<=': return comparar(a, b) <= 0; default: return comparar(a, b) >= 0;
    }
  }
  const arred = (x, n, modo) => {
    n = Math.trunc(n); const k = Math.pow(10, Math.abs(n)), s = Math.sign(x), v = r15(n >= 0 ? Math.abs(x) * k : Math.abs(x) / k), i = modo > 0 ? Math.ceil(v) : modo < 0 ? Math.floor(v) : Math.floor(v + .5);
    return s * (n >= 0 ? i / k : i * k) || 0;
  };
  const NUMTXT = /^\s*[+-]?\d+(\.\d+)?\s*$/;
  // Critério de igualdade simples → chave do índice. null = precisa varrer.
  function chaveIgual(q) { if (q === null) return 0; if (typeof q === 'number') return r15(q); if (typeof q !== 'string' || q === '' || /^[<>=]|[*?~]/.test(q)) return null; const s = q.trim(); return /^[+-]?\d+$/.test(s) ? +s : /^\d|[\u0300-\u036f]/.test(s) ? null : 't' + q.toLowerCase(); }
  function curinga(p) {
    if (!/[*?~]/.test(p)) return v => compTexto(v, p) === 0;
    let r = '';
    for (let i = 0; i < p.length; i++) { const x = p[i]; if (x === '~' && /[*?~]/.test(p[i + 1] || '')) r += '\\' + p[++i]; else if (x === '*') r += '[^]*'; else if (x === '?') r += '[^]'; else r += x.replace(/[.+^${}()|[\]\\]/g, '\\$&'); }
    const e = new RegExp('^' + r + '$', 'iu'); return v => e.test(v);
  }
  function criterio(q) {
    if (q === null) q = 0;
    if (typeof q === 'number') return v => typeof v === 'number' ? r15(v) === r15(q) : typeof v === 'string' && NUMTXT.test(v) && +v === q;
    if (typeof q !== 'string') return v => v === q;
    const m = /^(<=|>=|<>|=|<|>)?([^]*)$/.exec(q), o = m[1] || '=', alvo = m[2], s = alvo.trim();
    if (/^[+-]?\d+$/.test(s)) {
      const n = +s;
      return v => { const igual = typeof v === 'number' ? r15(v) === n : typeof v === 'string' && /^[+-]?\d+$/.test(v.trim()) ? +v === n : false; if (o === '=') return igual; if (o === '<>') return !igual; return typeof v === 'number' && conta(o, v, n); };
    }
    if (/^[+-]?[\d.,/:-]+%?$/.test(s) && /\d/.test(s)) nao('critério que depende do idioma');
    if (/^(true|false|verdadeiro|falso)$/i.test(s) || s.startsWith('#')) nao('critério lógico');
    if (o === '=' || o === '<>') {
      if (alvo === '') { if (m[1] === undefined) nao('critério vazio'); return o === '=' ? v => v === null : v => v !== null; }
      const re = curinga(alvo); return o === '=' ? v => typeof v === 'string' && re(v) : v => !(typeof v === 'string' && re(v));
    }
    return v => typeof v === 'string' && conta(o, v, alvo);
  }
  // Datas: serial do Excel (1900, com o dia 60 que nunca existiu).
  const serial = (a, m, d) => { const t = new Date(Date.UTC(2000, 0, 1)); t.setUTCFullYear(a, m - 1, d); const n = Math.round(t.getTime() / 864e5) + 25569; return n < 61 ? n - 1 : n; };
  const data = n => { n = Math.floor(n); if (n < 0) erro('#NUM!'); if (n < 61) nao('data de 1900'); const t = new Date((n - 25569) * 864e5); return [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate(), t.getUTCDay()]; };

  /* ---------- Cálculo ---------- */
  // modo 'gravado': cada fórmula usa os resultados que estão no arquivo (assim o erro aparece na origem). modo 'tudo': recalcula em cadeia.
  class Calculo {
    constructor(pasta, modo, trocas) { this.p = pasta; this.modo = modo; this.trocas = trocas || null; this.feitas = new Map(); this.andando = new Set(); this.usadas = 0; this.falhas = 0; this.indices = new Map(); this.somas = new Map(); this.mat = 0; this.idx = new Map(pasta.abas.map((a, i) => [a.nome.toLowerCase(), i])); }
    aba(n, i) { if (n === undefined) return i; const s = n[0] === "'" ? n.slice(1, -1).replace(/''/g, "'") : n, k = this.idx.get(s.toLowerCase()); if (k === undefined) nao('outra pasta'); return k; }
    cel(i, l, c) {
      const x = (this.p.abas[i].L[l] || [])[c], k = chave(i, l, c);
      if (this.trocas && this.trocas.has(k)) return this.trocas.get(k);
      if (!x) return null;
      if (x.f && this.modo === 'tudo') {
        if (this.feitas.has(k)) { const v = this.feitas.get(k); if (v instanceof Err) throw v; return v; }
        if (this.andando.has(k)) nao('referência circular'); if (this.andando.size > 1200) nao('cadeia longa demais');
        this.andando.add(k); let v;
        try { v = this.formula(x.f, i, l, c); this.usadas++; } catch (e) { if (e instanceof Err) v = e; else if (e instanceof Nao) { this.falhas++; v = x.e ? new Err(x.v) : x.v; } else throw e; } finally { this.andando.delete(k); }
        this.feitas.set(k, v); if (v instanceof Err) throw v; return v;
      }
      if (x.e) throw new Err(x.v); return x.v;
    }
    formula(f, i, l, c) { this.mat = 0; const v = this.um(this.ev(ler(f), i, l, c)); return v === null ? 0 : v; }
    um(v) { if (v instanceof Faixa) { if (v.l0 !== v.l1 || v.c0 !== v.c1) nao('intervalo onde cabe um valor'); return this.cel(v.i, v.l0, v.c0); } if (v instanceof Mat) { if (v.d.length !== 1) nao('matriz'); return v.d[0]; } return v; }
    corta(f) { const a = this.p.abas[f.i]; return new Faixa(f.i, f.l0, f.c0, Math.min(f.l1, a.L.length - 1), Math.min(f.c1, a.colunas - 1)); }
    *cada(f) { const L = this.p.abas[f.i].L, k = this.corta(f); for (let l = k.l0; l <= k.l1; l++) { const r = L[l]; if (!r) continue; for (let c = k.c0; c <= k.c1; c++) if (r[c]) yield this.cel(f.i, l, c); } }
    matriz(v) {
      if (v instanceof Mat) return v; if (!(v instanceof Faixa)) return new Mat(1, 1, [v]);
      const l = v.l1 - v.l0 + 1, c = v.c1 - v.c0 + 1; if (l * c > 400000) nao('intervalo grande demais');
      const d = []; for (let i = 0; i < l; i++) for (let j = 0; j < c; j++) d.push(this.cel(v.i, v.l0 + i, v.c0 + j)); return new Mat(l, c, d);
    }
    junta(a, b, f) {
      a = this.matriz(a); b = this.matriz(b); const l = Math.max(a.l, b.l), c = Math.max(a.c, b.c), ok = m => (m.l === l || m.l === 1) && (m.c === c || m.c === 1); if (!ok(a) || !ok(b)) nao('matrizes de tamanhos diferentes');
      const d = [], q = (m, i, j) => m.d[(m.l === 1 ? 0 : i) * m.c + (m.c === 1 ? 0 : j)]; for (let i = 0; i < l; i++) for (let j = 0; j < c; j++) d.push(f(q(a, i, j), q(b, i, j))); return new Mat(l, c, d);
    }
    simples(v) { return !(v instanceof Mat) && !(v instanceof Faixa && (v.l0 !== v.l1 || v.c0 !== v.c1)); }
    ev(n, i, l, c) {
      switch (n.k) {
        case 'num': case 'txt': case 'log': return n.v; case 'err': return erro(n.v); case 'vazio': return null;
        case 'cel': return new Faixa(this.aba(n.aba, i), n.l, n.c, n.l, n.c); case 'faixa': return new Faixa(this.aba(n.aba, i), n.l0, n.c0, n.l1, n.c1);
        case 'neg': { const v = this.ev(n.a, i, l, c); return this.mat && !this.simples(v) ? this.junta(v, 0, x => -num(x)) : -num(this.um(v)) || 0; }
        case 'pct': return num(this.um(this.ev(n.a, i, l, c))) / 100;
        case 'bin': { const a = this.ev(n.a, i, l, c), b = this.ev(n.b, i, l, c); if (this.mat && (!this.simples(a) || !this.simples(b))) return this.junta(a, b, (x, y) => conta(n.o, x, y)); return conta(n.o, this.um(a), this.um(b)); }
        case 'def': { const d = this.p.nomes && this.p.nomes.get(n.n.toLowerCase()); if (!d) nao('nome ' + n.n); if (this.nomeEm) nao('nome dentro de nome'); this.nomeEm = true; try { return this.ev(ler(d), 0, l, c); } finally { this.nomeEm = false; } }
        case 'fn': { const f = FN[n.n]; if (!f) nao(n.n); if (this.mat && !MATRICIAIS.has(n.n)) return this.ev2(f, n, i, l, c); return f.call(this, n.args, x => this.ev(x, i, l, c), x => this.um(this.ev(x, i, l, c)), { i, l, c }); }
        default: return nao(n.k);
      }
    }
    // Função comum dentro de SOMARPRODUTO: só segue se cada argumento for um valor só.
    ev2(f, n, i, l, c) { const m = this.mat; this.mat = 0; try { return f.call(this, n.args, x => this.ev(x, i, l, c), x => this.um(this.ev(x, i, l, c)), { i, l, c }); } finally { this.mat = m; } }
    // Números dos argumentos, como SOMA faz: em intervalo ignora texto e lógico; digitado direto, converte.
    numeros(args, ev) {
      const s = [];
      for (const a of args) { const v = ev(a); if (v instanceof Faixa) { for (const x of this.cada(v)) if (typeof x === 'number') s.push(x); } else if (v instanceof Mat) { for (const x of v.d) if (typeof x === 'number') s.push(x); } else s.push(num(v)); }
      return s;
    }
    criterios(pares) {   // [faixa, critério]... → posições que passam
      const f0 = pares[0][0], regras = pares.map(([f, q]) => { if (!(f instanceof Faixa)) nao('critério sobre lista'); if (f.l1 - f.l0 !== f0.l1 - f0.l0 || f.c1 - f.c0 !== f0.c1 - f0.c0) erro('#VALUE!'); return [f, criterio(q)]; });
      const fim = Math.max(...regras.map(([f]) => this.corta(f).l1 - f.l0)), larg = Math.max(...regras.map(([f]) => this.corta(f).c1 - f.c0)), s = [];
      // Uma coluna só e algum critério de igualdade: consulta o índice em vez de varrer tudo.
      if (larg === 0 && fim > 40) {
        let menor = null; for (const [f, q] of pares) { const k = chaveIgual(q); if (k === null) continue; const ls = this.indice(f).get(k) || []; if (!menor || ls.length < menor.length) menor = ls; }
        if (menor) { for (const i of menor) { let ok = true; for (const [f, r] of regras) { let v; try { v = this.cel(f.i, f.l0 + i, f.c0); } catch (e) { if (!(e instanceof Err)) throw e; ok = false; break; } if (!r(v)) { ok = false; break; } } if (ok) s.push([i, 0]); } return s; }
      }
      const passa = (f, r, i, j) => { let v; try { v = this.cel(f.i, f.l0 + i, f.c0 + j); } catch (e) { if (e instanceof Err) return false; throw e; } return r(v); };
      for (let i = 0; i <= fim; i++) for (let j = 0; j <= larg; j++) if (regras.every(([f, r]) => passa(f, r, i, j))) s.push([i, j]);
      return s;
    }
    // Valor → posições, para uma coluna. Montado uma vez por coluna.
    indice(f) {
      const g = this.corta(f), k = f.i + ',' + f.c0 + ',' + f.l0 + ',' + g.l1; let m = this.indices.get(k); if (m) return m; m = new Map();
      const poe = (x, i) => { const v = m.get(x); if (v) v.push(i); else m.set(x, [i]); };
      for (let l = f.l0; l <= g.l1; l++) { let v; try { v = this.cel(f.i, l, f.c0); } catch (e) { if (e instanceof Err) continue; throw e; } if (v === null) continue; if (typeof v === 'number') poe(r15(v), l - f.l0); else if (typeof v === 'string') { poe('t' + v.toLowerCase(), l - f.l0); if (NUMTXT.test(v)) poe(+v, l - f.l0); } }
      this.indices.set(k, m); return m;
    }
    paresDe(a, i, ev, u) { const s = []; for (; i + 1 < a.length; i += 2) s.push([ev(a[i]), u(a[i + 1])]); return s; }
    quantos(p) { const vaz = p.some(([, q]) => typeof q === 'string' && /^(<>|=)/.test(q)), n = this.criterios(p).length; if (vaz) { const f = p[0][0], k = this.corta(f); if (k.l1 !== f.l1 || k.c1 !== f.c1) nao('CONT.SE além do fim da planilha'); } return n; }
    somaOnde(p, s) { if (!(s instanceof Faixa)) nao('soma sobre lista'); const v = []; for (const [i, j] of this.criterios(p)) { const x = this.cel(s.i, s.l0 + i, s.c0 + j); if (typeof x === 'number') v.push(x); } return v; }
    acharJa(q, f) {   // procura exata pelo índice; undefined = usar o caminho comum
      if (this.corta(f).l1 - f.l0 < 40) return undefined; const k = chaveIgual(q); if (k === null) return undefined;
      for (const i of this.indice(f).get(k) || []) { const v = this.cel(f.i, f.l0 + i, f.c0); if (typeof v === typeof (q === null ? 0 : q)) return i; } return erro('#N/A');
    }
    achar(q, n, em, modo) {
      if (q === null) q = 0; const pega = i => { try { return em(i); } catch (e) { if (e instanceof Err) return undefined; throw e; } };
      if (modo === 0) { const re = typeof q === 'string' ? curinga(q) : null; for (let i = 0; i < n; i++) { const v = pega(i); if (v === undefined || v === null || typeof v !== typeof q) continue; if (re ? re(v) : comparar(v, q) === 0) return i; } erro('#N/A'); }
      // Procura aproximada só tem resposta certa com a lista em ordem; fora de ordem, não arrisca.
      let r = -1, ant;
      for (let i = 0; i < n; i++) { const v = pega(i); if (v === undefined || v === null || typeof v !== typeof q) continue; if (ant !== undefined && comparar(ant, v) * modo > 0) nao('procura aproximada fora de ordem'); ant = v; if (comparar(v, q) * modo <= 0) r = i; }
      if (r < 0) erro('#N/A'); return r;
    }
    procura(a, ev, u, deitado) {
      const q = u(a[0]), f = ev(a[1]), c = Math.trunc(num(u(a[2]))), ap = a.length > 3 ? log(u(a[3])) : true; if (!(f instanceof Faixa)) nao('procura em lista');
      if (c < 1) erro('#VALUE!'); if (c > (deitado ? f.l1 - f.l0 : f.c1 - f.c0) + 1) erro('#REF!'); const k = this.corta(f);
      if (!ap && !deitado) { const i = this.acharJa(q, f); if (i !== undefined) return this.cel(f.i, f.l0 + i, f.c0 + c - 1); }
      const i = this.achar(q, deitado ? k.c1 - k.c0 + 1 : k.l1 - k.l0 + 1, j => deitado ? this.cel(f.i, f.l0, f.c0 + j) : this.cel(f.i, f.l0 + j, f.c0), ap ? 1 : 0);
      return deitado ? this.cel(f.i, f.l0 + c - 1, f.c0 + i) : this.cel(f.i, f.l0 + i, f.c0 + c - 1);
    }
  }
  const soma = v => { let s = 0; for (const x of v) s += x; return s; }, media = v => { if (!v.length) erro('#DIV/0!'); return soma(v) / v.length; };
  const vari = (v, p) => { if (v.length < (p ? 1 : 2)) erro('#DIV/0!'); const m = media(v); return v.reduce((s, x) => s + (x - m) * (x - m), 0) / (v.length - (p ? 0 : 1)); };
  const MATRICIAIS = new Set(['SUMPRODUCT', 'SUM']);
  const FN = {
    SUM(a, ev) {
      if (a.length === 1) { const v = ev(a[0]); if (v instanceof Faixa && (v.l1 - v.l0) * (v.c1 - v.c0 + 1) > 60) { const g = this.corta(v), k = v.i + ',' + v.l0 + ',' + v.c0 + ',' + g.l1 + ',' + g.c1; if (!this.somas.has(k)) this.somas.set(k, soma(this.numeros(a, ev))); return this.somas.get(k); } }
      return soma(this.numeros(a, ev));
    }, AVERAGE(a, ev) { return media(this.numeros(a, ev)); }, PRODUCT(a, ev) { const v = this.numeros(a, ev); return v.length ? v.reduce((s, x) => s * x, 1) : 0; },
    MIN(a, ev) { const v = this.numeros(a, ev); return v.length ? v.reduce((s, x) => Math.min(s, x)) : 0; }, MAX(a, ev) { const v = this.numeros(a, ev); return v.length ? v.reduce((s, x) => Math.max(s, x)) : 0; },
    MEDIAN(a, ev) { const v = this.numeros(a, ev).sort((x, y) => x - y); if (!v.length) erro('#NUM!'); const m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; },
    STDEV(a, ev) { return Math.sqrt(vari(this.numeros(a, ev))); }, VAR(a, ev) { return vari(this.numeros(a, ev)); }, STDEVP(a, ev) { return Math.sqrt(vari(this.numeros(a, ev), true)); }, VARP(a, ev) { return vari(this.numeros(a, ev), true); },
    SUMSQ(a, ev) { return this.numeros(a, ev).reduce((s, x) => s + x * x, 0); },
    LARGE(a, ev, u) { const v = this.numeros([a[0]], ev).sort((x, y) => y - x), k = Math.ceil(num(u(a[1]))); if (k < 1 || k > v.length) erro('#NUM!'); return v[k - 1]; },
    SMALL(a, ev, u) { const v = this.numeros([a[0]], ev).sort((x, y) => x - y), k = Math.ceil(num(u(a[1]))); if (k < 1 || k > v.length) erro('#NUM!'); return v[k - 1]; },
    COUNT(a, ev) {
      let n = 0;
      for (const x of a) {
        let v; try { v = ev(x); } catch (e) { if (e instanceof Err) continue; throw e; }
        if (v instanceof Faixa) { const k = this.corta(v); for (let l = k.l0; l <= k.l1; l++) for (let c = k.c0; c <= k.c1; c++) try { if (typeof this.cel(v.i, l, c) === 'number') n++; } catch (e) { if (!(e instanceof Err)) throw e; } }
        else if (v instanceof Mat) n += v.d.filter(q => typeof q === 'number').length; else if (typeof v === 'string') nao('texto em CONT.NÚM'); else n++;
      }
      return n;
    },
    COUNTA(a, ev) { let n = 0; for (const x of a) { let v; try { v = ev(x); } catch (e) { if (e instanceof Err) { n++; continue; } throw e; } if (!(v instanceof Faixa)) { n++; continue; } const k = this.corta(v), L = this.p.abas[v.i].L; for (let l = k.l0; l <= k.l1; l++) for (let c = k.c0; c <= k.c1; c++) { const q = (L[l] || [])[c]; if (q && (q.f || q.v !== null)) n++; } } return n; },
    COUNTBLANK(a, ev) { const v = ev(a[0]); if (!(v instanceof Faixa)) nao('CONTAR.VAZIO'); let n = (v.l1 - v.l0 + 1) * (v.c1 - v.c0 + 1); const k = this.corta(v); for (let l = k.l0; l <= k.l1; l++) for (let c = k.c0; c <= k.c1; c++) { const q = (this.p.abas[v.i].L[l] || [])[c]; if (q && (q.e || (q.v !== null && q.v !== ''))) n--; } return n; },
    IF(a, ev, u) { const v = log(u(a[0])) ? (a.length > 1 ? ev(a[1]) : true) : a.length > 2 ? ev(a[2]) : false; return v === null ? 0 : v; },
    IFS(a, ev, u) { for (let i = 0; i + 1 < a.length; i += 2) if (log(u(a[i]))) return ev(a[i + 1]); return erro('#N/A'); },
    IFERROR(a, ev, u) { try { return u(a[0]); } catch (e) { if (e instanceof Err) return u(a[1]); throw e; } }, IFNA(a, ev, u) { try { return u(a[0]); } catch (e) { if (e instanceof Err && e.c === '#N/A') return u(a[1]); throw e; } },
    NOT(a, ev, u) { return !log(u(a[0])); }, TRUE() { return true; }, FALSE() { return false; }, NA() { return erro('#N/A'); }, PI() { return Math.PI; },
    ABS(a, ev, u) { return Math.abs(num(u(a[0]))); }, INT(a, ev, u) { return Math.floor(r15(num(u(a[0])))); }, SIGN(a, ev, u) { return Math.sign(num(u(a[0]))); }, SQRT(a, ev, u) { const x = num(u(a[0])); if (x < 0) erro('#NUM!'); return Math.sqrt(x); },
    EXP(a, ev, u) { return certo(Math.exp(num(u(a[0])))); }, LN(a, ev, u) { const x = num(u(a[0])); if (x <= 0) erro('#NUM!'); return Math.log(x); }, LOG10(a, ev, u) { const x = num(u(a[0])); if (x <= 0) erro('#NUM!'); return Math.log10(x); }, POWER(a, ev, u) { return conta('^', u(a[0]), u(a[1])); },
    MOD(a, ev, u) { const x = num(u(a[0])), y = num(u(a[1])); if (y === 0) erro('#DIV/0!'); return r15(x - y * Math.floor(r15(x / y))) || 0; }, QUOTIENT(a, ev, u) { const y = num(u(a[1])); if (!y) erro('#DIV/0!'); return Math.trunc(num(u(a[0])) / y); },
    ROUND(a, ev, u) { return arred(num(u(a[0])), num(u(a[1])), 0); }, ROUNDUP(a, ev, u) { return arred(num(u(a[0])), num(u(a[1])), 1); }, ROUNDDOWN(a, ev, u) { return arred(num(u(a[0])), num(u(a[1])), -1); }, TRUNC(a, ev, u) { return arred(num(u(a[0])), a.length > 1 ? num(u(a[1])) : 0, -1); },
    SUMPRODUCT(a, ev) { this.mat++; try { const m = a.map(x => this.matriz(ev(x))); if (m.some(x => x.l !== m[0].l || x.c !== m[0].c)) erro('#VALUE!'); let s = 0; for (let i = 0; i < m[0].d.length; i++) { let p = 1; for (const x of m) p *= typeof x.d[i] === 'number' ? x.d[i] : 0; s += p; } return s; } finally { this.mat--; } },
    SUMIF(a, ev, u) { const f = ev(a[0]); return soma(this.somaOnde([[f, u(a[1])]], a.length > 2 ? ev(a[2]) : f)); }, AVERAGEIF(a, ev, u) { const f = ev(a[0]); return media(this.somaOnde([[f, u(a[1])]], a.length > 2 ? ev(a[2]) : f)); },
    SUMIFS(a, ev, u) { return soma(this.somaOnde(this.paresDe(a, 1, ev, u), ev(a[0]))); }, AVERAGEIFS(a, ev, u) { return media(this.somaOnde(this.paresDe(a, 1, ev, u), ev(a[0]))); },
    COUNTIF(a, ev, u) { return this.quantos([[ev(a[0]), u(a[1])]]); }, COUNTIFS(a, ev, u) { return this.quantos(this.paresDe(a, 0, ev, u)); },
    ROW(a, ev, u, o) { if (!a.length) return o.l + 1; const f = ev(a[0]); if (!(f instanceof Faixa) || f.l0 !== f.l1) nao('LIN'); return f.l0 + 1; }, COLUMN(a, ev, u, o) { if (!a.length) return o.c + 1; const f = ev(a[0]); if (!(f instanceof Faixa) || f.c0 !== f.c1) nao('COL'); return f.c0 + 1; },
    ROWS(a, ev) { const f = ev(a[0]); if (!(f instanceof Faixa)) nao('LINS'); return f.l1 - f.l0 + 1; }, COLUMNS(a, ev) { const f = ev(a[0]); if (!(f instanceof Faixa)) nao('COLS'); return f.c1 - f.c0 + 1; },
    INDEX(a, ev, u) {
      const f = ev(a[0]); if (!(f instanceof Faixa) || a.length > 3) nao('ÍNDICE'); let l = Math.trunc(num(u(a[1]))), c = a.length > 2 ? Math.trunc(num(u(a[2]))) : null;
      if (c === null) { if (f.l0 === f.l1) { c = l; l = 1; } else if (f.c0 === f.c1) c = 1; else nao('ÍNDICE'); }
      if (l < 0 || c < 0) erro('#VALUE!'); if (!l || !c) nao('ÍNDICE de linha inteira'); if (l > f.l1 - f.l0 + 1 || c > f.c1 - f.c0 + 1) erro('#REF!'); return new Faixa(f.i, f.l0 + l - 1, f.c0 + c - 1, f.l0 + l - 1, f.c0 + c - 1);
    },
    MATCH(a, ev, u) { const q = u(a[0]), f = ev(a[1]), t = a.length > 2 ? num(u(a[2])) : 1; if (!(f instanceof Faixa)) nao('CORRESP'); const k = this.corta(f), deitado = f.l0 === f.l1; if (!deitado && f.c0 !== f.c1) erro('#N/A'); if (!t && !deitado) { const i = this.acharJa(q, f); if (i !== undefined) return i + 1; } return this.achar(q, deitado ? k.c1 - k.c0 + 1 : k.l1 - k.l0 + 1, i => deitado ? this.cel(f.i, f.l0, f.c0 + i) : this.cel(f.i, f.l0 + i, f.c0), Math.sign(t)) + 1; },
    VLOOKUP(a, ev, u) { return this.procura(a, ev, u, false); }, HLOOKUP(a, ev, u) { return this.procura(a, ev, u, true); },
    XLOOKUP(a, ev, u) {
      if (a.length > 4) nao('PROCX com modos'); const q = u(a[0]), f = ev(a[1]), r = ev(a[2]);
      if (!(f instanceof Faixa) || !(r instanceof Faixa) || f.c0 !== f.c1 || r.c0 !== r.c1 || f.l1 - f.l0 !== r.l1 - r.l0) nao('PROCX'); if (typeof q === 'string' && /[*?~]/.test(q)) nao('PROCX com curinga');
      const k = this.corta(f); let i; try { i = this.achar(q, k.l1 - k.l0 + 1, j => this.cel(f.i, f.l0 + j, f.c0), 0); } catch (e) { if (e instanceof Err && a.length > 3) return u(a[3]); throw e; } return this.cel(r.i, r.l0 + i, r.c0);
    },
    LEN(a, ev, u) { return txt(u(a[0])).length; }, LEFT(a, ev, u) { const n = a.length > 1 ? Math.trunc(num(u(a[1]))) : 1; if (n < 0) erro('#VALUE!'); return txt(u(a[0])).slice(0, n); }, RIGHT(a, ev, u) { const n = a.length > 1 ? Math.trunc(num(u(a[1]))) : 1; if (n < 0) erro('#VALUE!'); return n ? txt(u(a[0])).slice(-n) : ''; },
    MID(a, ev, u) { const i = Math.trunc(num(u(a[1]))), n = Math.trunc(num(u(a[2]))); if (i < 1 || n < 0) erro('#VALUE!'); return txt(u(a[0])).substr(i - 1, n); }, TRIM(a, ev, u) { return txt(u(a[0])).replace(/ +/g, ' ').replace(/^ | $/g, ''); },
    UPPER(a, ev, u) { return txt(u(a[0])).toUpperCase(); }, LOWER(a, ev, u) { return txt(u(a[0])).toLowerCase(); }, CONCATENATE(a, ev, u) { return a.map(x => txt(u(x))).join(''); }, EXACT(a, ev, u) { return txt(u(a[0])) === txt(u(a[1])); },
    ISBLANK(a, ev) { let f; try { f = ev(a[0]); } catch (e) { if (e instanceof Err) return false; throw e; } if (!(f instanceof Faixa) || !this.simples(f)) return false; const x = (this.p.abas[f.i].L[f.l0] || [])[f.c0]; return !x || (!x.f && x.v === null); },
    DATE(a, ev, u) { let y = Math.trunc(num(u(a[0]))); if (y < 1900) y += 1900; const s = serial(y, Math.trunc(num(u(a[1]))), Math.trunc(num(u(a[2])))); if (s < 92) nao('data de 1900'); if (s > 2958465) erro('#NUM!'); return s; },
    YEAR(a, ev, u) { return data(num(u(a[0])))[0]; }, MONTH(a, ev, u) { return data(num(u(a[0])))[1]; }, DAY(a, ev, u) { return data(num(u(a[0])))[2]; },
    // Semana 1 é a que contém 1º de janeiro; no tipo 21, a que tem a primeira quinta-feira.
    WEEKNUM(a, ev, u) { const n = Math.floor(num(u(a[0]))), t = a.length > 1 ? num(u(a[1])) : 1, [ano, , , dia] = data(n); if (ano < 1901) return nao('data de 1900'); if (t === 21) { const qui = n - (dia + 6) % 7 + 3; return Math.floor((qui - serial(data(qui)[0], 1, 1)) / 7) + 1; } const ini = { 1: 0, 2: 1, 11: 1, 12: 2, 13: 3, 14: 4, 15: 5, 16: 6, 17: 0 }[t]; if (ini === undefined) return nao('NÚM.SEMANA'); const jan = serial(ano, 1, 1); return Math.floor((n - jan + (data(jan)[3] - ini + 7) % 7) / 7) + 1; },
    MAXIFS(a, ev, u) { return this.somaOnde(this.paresDe(a, 1, ev, u), ev(a[0])).reduce((x, y) => x === null || y > x ? y : x, null) || 0; }, MINIFS(a, ev, u) { return this.somaOnde(this.paresDe(a, 1, ev, u), ev(a[0])).reduce((x, y) => x === null || y < x ? y : x, null) || 0; },
    WEEKDAY(a, ev, u) { const d = data(num(u(a[0])))[3], t = a.length > 1 ? num(u(a[1])) : 1; if (t === 1) return d + 1; if (t === 2) return (d + 6) % 7 + 1; if (t === 3) return (d + 6) % 7; return nao('DIA.DA.SEMANA'); },
    EDATE(a, ev, u) { const [y, m, d] = data(num(u(a[0]))), n = m + Math.trunc(num(u(a[1]))), ult = new Date(Date.UTC(y, n, 0)).getUTCDate(); return serial(y, n, Math.min(d, ult)); }, EOMONTH(a, ev, u) { const [y, m] = data(num(u(a[0]))); return serial(y, m + Math.trunc(num(u(a[1]))) + 1, 0); },
    CHOOSE(a, ev, u) { const i = Math.trunc(num(u(a[0]))); if (i < 1 || i >= a.length) erro('#VALUE!'); return ev(a[i]); },
    PMT(a, ev, u) { const r = num(u(a[0])), n = num(u(a[1])), p = num(u(a[2])), f = a.length > 3 ? num(u(a[3])) : 0, t = a.length > 4 && num(u(a[4])) ? 1 : 0; if (!n) erro('#NUM!'); if (!r) return -(p + f) / n; const q = Math.pow(1 + r, n); return certo(-(p * q + f) * r / ((q - 1) * (1 + r * t))); }
  };
  for (const [n, f] of [['AND', (s, x) => s && x], ['OR', (s, x) => s || x]]) FN[n] = function (a, ev) {
    let r = null; const ad = x => { r = r === null ? x : f(r, x); };
    for (const q of a) { const v = ev(q); if (v instanceof Faixa) { for (const x of this.cada(v)) if (typeof x === 'number' || typeof x === 'boolean') ad(!!x); } else if (v instanceof Mat) nao(n); else if (typeof v === 'string') nao('texto em ' + n); else ad(v === null ? false : log(v)); }
    if (r === null) erro('#VALUE!'); return r;
  };
  for (const [n, f] of Object.entries({ ISNUMBER: v => typeof v === 'number', ISTEXT: v => typeof v === 'string', ISLOGICAL: v => typeof v === 'boolean', ISNONTEXT: v => typeof v !== 'string' })) FN[n] = function (a, ev, u) { try { return f(u(a[0])); } catch (e) { if (e instanceof Err) return n === 'ISNONTEXT'; throw e; } };
  for (const [n, f] of Object.entries({ ISERROR: () => true, ISERR: e => e.c !== '#N/A', ISNA: e => e.c === '#N/A' })) FN[n] = function (a, ev, u) { try { u(a[0]); return false; } catch (e) { if (e instanceof Err) return f(e); throw e; } };
  Object.assign(FN, { 'STDEV.S': FN.STDEV, 'VAR.S': FN.VAR, 'STDEV.P': FN.STDEVP, 'VAR.P': FN.VARP });
  const VOLATEIS = /\b(TODAY|NOW|RAND|RANDBETWEEN|RANDARRAY|OFFSET|INDIRECT|CELL|INFO)\s*\(/i;
  // Referências usadas pela fórmula, como intervalos. null = não deu para ler.
  function refs(pasta, f, i, calc) {
    const s = [], c = calc || new Calculo(pasta);
    const anda = n => {
      if (n.k === 'cel') s.push(new Faixa(c.aba(n.aba, i), n.l, n.c, n.l, n.c)); else if (n.k === 'faixa') s.push(new Faixa(c.aba(n.aba, i), n.l0, n.c0, n.l1, n.c1));
      else if (n.k === 'def') { const d = pasta.nomes && pasta.nomes.get(n.n.toLowerCase()); if (d) { const e = ler(d); if (e.k === 'cel' || e.k === 'faixa') anda(e); else nao('nome'); } }
      if (n.a) anda(n.a); if (n.b) anda(n.b); if (n.args) n.args.forEach(anda);
    };
    try { anda(ler(f)); } catch (e) { if (!(e instanceof Nao)) throw e; return null; } return s;
  }
  return { Nao, Err, Faixa, Calculo, ler, mover, padrao, refs, chave, letras, coluna, nome, data, serial, VOLATEIS, r15, FUNCOES: Object.keys(FN) };
})();
if (typeof module !== 'undefined') module.exports = Formulas;
