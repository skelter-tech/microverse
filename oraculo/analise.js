'use strict';
/* A análise. Cada achado leva a prova junto. "provado" = a conta foi refeita e não fecha. "suspeito" = foge do padrão, e só quem conhece os dados decide.
   O que não deu para conferir também aparece, na cobertura. */
const Analise = (() => {
  const F = typeof Formulas !== 'undefined' ? Formulas : require('./formulas.js'), C = typeof Culpados !== 'undefined' ? Culpados : require('./culpados.js');
  const TOTAL = /^\s*(sub\s*-?\s*)?(total|soma|totais|geral)\b/i, CHAVE = /c[oó]d|\bids?\b|^n[ºo°.]|n[uú]m|nota|\bnf|pedido|cpf|cnpj|matr[ií]c|chave|sku|ean/i;
  const FMT = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 6 }), dois = x => String(x).padStart(2, '0');
  const PT = f => f ? (typeof Nomes !== 'undefined' ? Nomes : require('./nomes.js')).emPortugues(f) : f;
  const n2 = n => FMT.format(F.r15(n)), dataTxt = n => { try { const [a, m, d] = F.data(n); return dois(d) + '/' + dois(m) + '/' + a; } catch (e) { return n2(n); } };
  const mostra = x => !x || x.v === null || x.v === undefined ? 'vazio' : typeof x.v === 'number' ? (x.d ? dataTxt(x.v) : x.p ? n2(x.v * 100) + '%' : n2(x.v)) : typeof x.v === 'boolean' ? (x.v ? 'VERDADEIRO' : 'FALSO') : String(x.v).length > 60 ? String(x.v).slice(0, 57) + '...' : String(x.v);
  const casas = n => { const s = String(F.r15(Math.abs(n))); if (s.includes('e')) return 9; const p = s.indexOf('.'); return p < 0 ? 0 : s.length - p - 1; };
  const chato = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const mediana = v => { const s = Float64Array.from(v).sort(), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

  // Arquivo sem resultados gravados (feito por outro sistema): calcula antes de analisar.
  function completar(p) {
    let n = 0, falta = 0; const c = new F.Calculo(p, 'tudo');
    p.abas.forEach((a, i) => a.L.forEach((r, l) => r && r.forEach((x, k) => {
      if (!x.f || x.v !== null || x.e) return;
      if (x.matriz || F.VOLATEIS.test(x.f)) { falta++; x.sem = true; return; }
      let v; try { v = c.cel(i, l, k); } catch (e) { if (!(e instanceof F.Err)) throw e; v = e; }
      if (v === null || v === undefined) { falta++; x.sem = true; } else { n++; x.novo = v; }
    })));
    if (n || falta) p.abas.forEach(a => a.L.forEach(r => r && r.forEach(x => { if (x.novo !== undefined) { if (x.novo instanceof F.Err) { x.v = x.novo.c; x.e = true; } else x.v = x.novo; x.calc = true; delete x.novo; } })));
    return { n, falta };
  }

  /* ---------- Tabelas ---------- */
  function tabelas(a, i) {
    const T = [], cheias = r => { let n = 0, t = 0; if (r) r.forEach(x => { if (x.v !== null || x.f) { n++; if (typeof x.v === 'string' && !x.f && !x.e) t++; } }); return [n, t]; };
    let l = 0; const N = a.L.length;
    while (l < N) {
      while (l < N && !cheias(a.L[l])[0]) l++; if (l >= N) break;
      let fim = l; while (fim < N && cheias(a.L[fim])[0]) fim++;
      let cab = -1, larg = 0; for (let k = l; k < Math.min(fim - 1, l + 6); k++) { const [n, t] = cheias(a.L[k]), [m] = cheias(a.L[k + 1]); if (n >= 2 && t === n && m >= 2 && n > larg) { cab = k; larg = n; } }
      if (cab >= 0 && fim - cab > 3) {
        const dados = [], totais = []; for (let k = cab + 1; k < fim; k++) { let q = 0, tot = false; for (const x of a.L[k]) { if (!x || x.v === null) continue; if (typeof x.v === 'string' && TOTAL.test(x.v)) tot = true; if (++q >= 3 || tot) break; } (tot ? totais : dados).push(k); }
        const cols = []; for (let c = 0; c < a.colunas; c++) { const h = a.L[cab][c]; if (!h) continue; cols.push(coluna(a, c, String(h.v), dados)); }
        if (dados.length >= 3) T.push({ i, a, cab, dados, totais, cols });
      }
      l = fim;
    }
    return T;
  }
  function coluna(a, c, titulo, dados) {
    const q = { c, titulo, num: 0, txt: 0, form: 0, data: 0, neg: false, dec: 0, pct: 0, err: 0, dist: new Map() }; const cd = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (const l of dados) { const x = a.L[l][c]; if (!x || x.v === null) continue; if (x.f) q.form++; if (x.e) { q.err++; continue; } if (typeof x.v === 'number') { q.num++; if (x.d) q.data++; if (x.p) q.pct++; if (x.v < 0) q.neg = true; cd[Math.min(9, casas(x.v))]++; } else if (typeof x.v === 'string') q.txt++; q.dist.set(x.v, (q.dist.get(x.v) || 0) + 1); }
    let resto = 0; for (let k = 9; k >= 0; k--) { resto += cd[k]; if (resto > q.num * .03) { q.dec = k; break; } }
    q.numerica = q.num >= 3 && q.num >= (q.num + q.txt) * .8; q.ehData = q.data > q.num * .8 && q.num > 0; q.id = q.numerica && !q.ehData && q.dec === 0 && q.dist.size > q.num * .97 && CHAVE.test(titulo); return q;
  }

  /* ---------- Contas escondidas nas colunas ---------- */
  // Cada forma é linear em cada número, então dá para isolar qualquer um deles.
  const FORMAS = [
    { n: 3, f: v => v[0] * v[1] - v[2], t: t => t[0] + ' × ' + t[1] + ' = ' + t[2], prod: true },
    { n: 3, f: v => v[0] + v[1] - v[2], t: t => t[0] + ' + ' + t[1] + ' = ' + t[2] },
    { n: 3, f: v => v[0] * (1 - v[1]) - v[2], t: t => t[0] + ' menos ' + t[1] + ' (em %) = ' + t[2], prod: true, taxa: true },
    { n: 3, f: v => v[0] * (1 + v[1]) - v[2], t: t => t[0] + ' mais ' + t[1] + ' (em %) = ' + t[2], prod: true, taxa: true },
    { n: 4, f: v => v[0] * v[1] * (1 - v[2]) - v[3], t: t => t[0] + ' × ' + t[1] + ', menos ' + t[2] + ' (em %) = ' + t[3], prod: true, taxa: true },
    { n: 4, f: v => v[0] * v[1] - v[2] - v[3], t: t => t[0] + ' × ' + t[1] + ' − ' + t[2] + ' = ' + t[3], prod: true },
    { n: 4, f: v => v[0] + v[1] + v[2] - v[3], t: t => t[0] + ' + ' + t[1] + ' + ' + t[2] + ' = ' + t[3] },
    { n: 4, f: v => v[0] + v[1] - v[2] - v[3], t: t => t[0] + ' + ' + t[1] + ' − ' + t[2] + ' = ' + t[3] }
  ];
  function tolerancia(fo, cols, v) { const alvo = cols[fo.n - 1], x = Math.abs(v[fo.n - 1]); return (fo.prod ? .5 * Math.pow(10, -alvo.dec) * 1.02 : 0) + 1e-9 * Math.max(1, x) + 1e-7; }
  function regras(t) {
    const cs = t.cols.filter(q => q.numerica && !q.ehData && !q.id && q.num >= 8 && q.form < q.num / 2 && q.dist.size > 1).slice(0, 12), L = t.a.L, achadas = [], alvos = new Set();
    if (cs.length < 3) return achadas; const passo = Math.max(1, Math.floor(t.dados.length / 80)), am = t.dados.filter((_, k) => k % passo === 0).slice(0, 90), val = (l, q) => { const x = L[l][q.c]; return x && typeof x.v === 'number' ? x.v : null; };
    const M = cs.map(q => am.map(l => val(l, q)));
    const testa = (fo, ix) => {
      const cols = ix.map(k => cs[k]), v = Array(fo.n); let ok = 0, n = 0, forte = 0;
      for (let r = 0; r < am.length; r++) { let falta = false; for (let k = 0; k < fo.n; k++) { v[k] = M[ix[k]][r]; if (v[k] === null) { falta = true; break; } } if (falta) continue; n++; if (Math.abs(fo.f(v)) <= tolerancia(fo, cols, v)) { ok++; if (util(fo, v)) forte++; } else if (n - ok > 4 + n * .2) return; }
      if (n < 8 || ok < n * .8 || forte < ok * .5) return;
      let bem = 0, tot = 0; const mal = []; for (const l of t.dados) { let falta = false; for (let k = 0; k < fo.n; k++) { v[k] = val(l, cols[k]); if (v[k] === null) { falta = true; break; } } if (falta) continue; tot++; if (Math.abs(fo.f(v)) <= tolerancia(fo, cols, v)) bem++; else mal.push(l); }
      if (tot < 8 || bem < tot * .85) return; achadas.push({ fo, cols, bem, tot, mal: new Set(mal), texto: fo.t(cols.map(q => q.titulo)) }); alvos.add(ix[fo.n - 1]);
    };
    // Sem esta prova, "vezes 1" e "mais 0" pareceriam regra.
    const util = (fo, v) => fo === FORMAS[0] ? v[0] !== 1 && v[1] !== 1 && v[2] !== 0 : v.slice(0, -1).every(x => x !== 0);
    const N = cs.length, taxa = q => q.pct > q.num / 2 || [...q.dist.keys()].every(x => typeof x !== 'number' || (x >= 0 && x <= 1)), tx = cs.map(taxa);
    for (let c = 0; c < N; c++) for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) {
      if (a === c || b === c || a === b) continue;
      if (a < b) { testa(FORMAS[0], [a, b, c]); testa(FORMAS[1], [a, b, c]); } if (tx[b] && !tx[a]) { testa(FORMAS[2], [a, b, c]); testa(FORMAS[3], [a, b, c]); }
    }
    const cobertas = new Set(achadas.flatMap(r => r.cols)), nova = ix => !ix.every(k => cobertas.has(cs[k]));   // o que as regras de três colunas já explicam não precisa de regra maior
    if (N >= 4) for (let c = 0; c < N; c++) { if (alvos.has(c)) continue; for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) for (let d = 0; d < N; d++) { if (new Set([a, b, c, d]).size < 4 || !nova([a, b, c, d])) continue; if (tx[d]) testa(FORMAS[4], [a, b, d, c]); else testa(FORMAS[5], [a, b, d, c]); if (d > b) testa(FORMAS[6], [a, b, d, c]); if (d < c) testa(FORMAS[7], [a, b, d, c]); } }
    // A mesma soma escrita de dois jeitos conta uma vez só.
    const vistas = new Set(); return achadas.filter(r => { const k = FORMAS.indexOf(r.fo) + ':' + (r.fo === FORMAS[7] ? [r.cols.slice(0, 2).map(q => q.c).sort().join(), r.cols.slice(2).map(q => q.c).sort().join()].sort().join('=') : r.cols.map(q => q.c).join()); if (vistas.has(k)) return false; vistas.add(k); return true; }).slice(0, 14);
  }
  // Erro de digitação conhecido: algarismo trocado, invertido, faltando, sobrando, ou vírgula fora do lugar.
  function digitacao(a, b) {
    const s = x => String(F.r15(Math.abs(x))).replace('.', ''), x = s(a), y = s(b); if (a === b) return null; if (a === -b) return 'o sinal está trocado';
    const k = Math.log10(Math.abs(a / b)); if (a && b && Math.abs(k - Math.round(k)) < 1e-9 && Math.round(k) !== 0) return 'a vírgula está ' + (Math.abs(k) > 1.5 ? Math.abs(Math.round(k)) + ' casas' : 'uma casa') + ' fora do lugar';
    if (Math.sign(a) !== Math.sign(b)) return null;
    const m = Math.max(casas(a), casas(b)), p = q => Math.abs(q).toFixed(m).replace('.', ''), g = p(a), h = p(b);
    if (g.length === h.length) { const d = []; for (let i = 0; i < g.length; i++) if (g[i] !== h[i]) d.push(i); if (d.length === 1) return 'há um algarismo diferente'; if (d.length === 2 && d[1] === d[0] + 1 && g[d[0]] === h[d[1]] && g[d[1]] === h[d[0]]) return 'dois algarismos estão invertidos'; }
    const [cu, lo] = x.length < y.length ? [x, y] : [y, x]; if (lo.length === cu.length + 1 && cu.length > 1) for (let i = 0; i < lo.length; i++) if (lo.slice(0, i) + lo.slice(i + 1) === cu) return a < b ? 'falta um algarismo' : 'sobra um algarismo'; return null;
  }

  const PRAZO = 45000;   // refaz contas por até 45 s; o que passar disso é declarado
  function analisar(p) {
    const t0 = Date.now();
    const achados = [], calculado = completar(p), cob = { celulas: 0, formulas: 0, refeitas: 0, naoRefeitas: 0, motivos: {}, tabelas: 0, regras: [], sem: [] }, usados = new Set();
    const onde = (i, l, c) => ({ aba: p.abas[i].nome, i, l, c, nome: F.nome(l, c) }), cel = (i, l, c) => (p.abas[i].L[l] || [])[c];
    const add = (tipo, grau, i, l, c, titulo, prova, extra) => { const k = F.chave(i, l, c); if (usados.has(k)) return; usados.add(k); achados.push(Object.assign({ tipo, grau, ...onde(i, l, c), titulo, atual: mostra(cel(i, l, c)), prova }, extra)); };
    const gravado = new F.Calculo(p, 'gravado'), forms = [], erros = [];
    p.abas.forEach((a, i) => a.L.forEach((r, l) => r && r.forEach((x, c) => { if (x.v !== null || x.f) cob.celulas++; if (x.f) forms.push([i, l, c, x]); if (x.e) erros.push([i, l, c, x]); })));
    cob.formulas = forms.length;

    /* 1. Erros visíveis: aponta a origem, não cada célula contaminada. */
    if (erros.length) {
      const set = new Set(erros.map(([i, l, c]) => F.chave(i, l, c))), filhos = new Map(), lista = erros.slice(0, 3000), raiz = [];
      for (const [i, l, c, x] of lista) {
        const rs = x.f && !/#REF!/.test(x.f) ? F.refs(p, x.f, i) : null; let pai = null;
        if (rs) for (const f of rs) { if (f.l0 === f.l1 && f.c0 === f.c1) { const k = F.chave(f.i, f.l0, f.c0); if (set.has(k)) { pai = k; break; } } else { const m = lista.find(e => e[0] === f.i && e[1] >= f.l0 && e[1] <= f.l1 && e[2] >= f.c0 && e[2] <= f.c1 && !(e[0] === i && e[1] === l && e[2] === c)); if (m) { pai = F.chave(m[0], m[1], m[2]); break; } } }
        const eu = F.chave(i, l, c); if (pai !== null && pai !== eu) filhos.set(eu, pai); else raiz.push([i, l, c, x]);
      }
      const conta = new Map(); for (const k of filhos.keys()) { let q = k, n = 0; while (filhos.has(q) && n++ < 200) q = filhos.get(q); conta.set(q, (conta.get(q) || 0) + 1); usados.add(k); }
      const POR = { '#REF!': 'A fórmula aponta para uma célula que foi apagada.', '#DIV/0!': 'A conta divide por zero ou por uma célula vazia.', '#N/A': 'A procura não encontrou o valor.', '#N/D': 'A procura não encontrou o valor.', '#NAME?': 'Há um nome ou função que o Excel não reconhece.', '#VALUE!': 'A conta mistura texto com número.', '#NUM!': 'A conta não tem resultado possível.' };
      for (const [i, l, c, x] of raiz) { const n = conta.get(F.chave(i, l, c)) || 0; add('erro', 'provado', i, l, c, 'Erro ' + x.v, [x.f ? 'Fórmula: =' + PT(x.f) : 'O erro está escrito como valor.', POR[x.v] || 'A célula mostra um erro.', ...(n ? [n > 1 ? 'Este erro contamina outras ' + n + ' células.' : 'Este erro contamina outra célula.'] : [])], { impacto: 1e6 + n }); }
    }
    for (const [i, l, c, x] of forms) if (/#REF!/.test(x.f) && !x.e) add('refEscondida', 'provado', i, l, c, 'Referência apagada escondida na fórmula', ['Fórmula: =' + PT(x.f), 'Parte dela aponta para uma célula que não existe mais, e o erro não aparece no resultado.'], { impacto: 1e6 });

    /* 2. Refaz cada fórmula e compara com o resultado gravado. */
    const motivo = m => { cob.naoRefeitas++; cob.motivos[m] = (cob.motivos[m] || 0) + 1; };
    for (const [i, l, c, x] of forms) {
      if (x.matriz) { motivo('fórmula de matriz'); continue; } if (F.VOLATEIS.test(x.f)) { motivo('muda a cada abertura (HOJE, ALEATÓRIO...)'); continue; } if (p.d1904) { motivo('calendário de 1904'); continue; } if (x.sem) { motivo('sem resultado gravado'); continue; } if (Date.now() - t0 > PRAZO) { motivo('não deu tempo'); continue; }
      let v; try { v = gravado.formula(x.f, i, l, c); } catch (e) { if (e instanceof F.Nao) { motivo(/^[A-Z.\d]+$/.test(e.message) ? 'função ' + e.message : e.message); continue; } if (!(e instanceof F.Err)) throw e; v = e; }
      cob.refeitas++; if (x.calc) continue;
      const igual = v instanceof F.Err ? x.e : typeof v === 'number' && typeof x.v === 'number' ? Math.abs(v - x.v) <= 1e-7 * Math.max(1e-2, Math.abs(x.v)) : v === (x.v === null ? '' : x.v);
      if (!igual && !x.e && !(v instanceof F.Err)) { const d = typeof v === 'number' && typeof x.v === 'number' ? v - x.v : 0; add('naoRecalculada', 'provado', i, l, c, 'O resultado gravado não é o da fórmula', ['Fórmula: =' + PT(x.f), 'Gravado no arquivo: ' + mostra(x), 'Refazendo a conta: ' + mostra({ v, d: x.d, p: x.p }), ...(d ? ['Diferença: ' + n2(d)] : [])], { impacto: Math.abs(d), conserto: { v } }); }
    }

    /* 3. Contas em círculo. */
    if (!p.iterativo && forms.length) {
      const porCol = new Map(); forms.forEach(([i, l, c], n) => { const k = i * 16384 + c; if (!porCol.has(k)) porCol.set(k, { l: [], n: [] }); const o = porCol.get(k); o.l.push(l); o.n.push(n); });
      let arestas = 0; const viz = forms.map(([i, , , x]) => { if (arestas > 2e6) return []; const rs = F.refs(p, x.f, i, gravado) || [], s = []; for (const f of rs) for (let c = f.c0; c <= Math.min(f.c1, p.abas[f.i].colunas - 1); c++) { const o = porCol.get(f.i * 16384 + c); if (!o) continue; let a = 0, b = o.l.length; while (a < b) { const m = a + b >> 1; if (o.l[m] < f.l0) a = m + 1; else b = m; } for (; a < o.l.length && o.l[a] <= f.l1; a++) { s.push(o.n[a]); if (++arestas > 2e6) return s; } } return s; });
      if (arestas > 2e6) cob.sem.push('Contas em círculo: a planilha tem ligações demais para eu seguir todas.');
      else {
        const cor = new Uint8Array(forms.length); let achou = 0;
        for (let s = 0; s < forms.length && achou < 20; s++) { if (cor[s]) continue; const pilha = [[s, 0]]; cor[s] = 1; while (pilha.length) { const t = pilha[pilha.length - 1], v = viz[t[0]]; if (t[1] < v.length) { const q = v[t[1]++]; if (cor[q] === 1) { const de = pilha.findIndex(e => e[0] === q), ciclo = pilha.slice(de).map(e => F.nome(forms[e[0]][1], forms[e[0]][2])), [i, l, c, x] = forms[q]; achou++; add('circulo', 'provado', i, l, c, 'A conta depende dela mesma', ['Fórmula: =' + PT(x.f), 'O caminho volta ao começo: ' + [...ciclo.slice(0, 8), ciclo[0]].join(' → ')], { impacto: 5e5 }); } else if (!cor[q]) { cor[q] = 1; pilha.push([q, 0]); } } else { cor[t[0]] = 2; pilha.pop(); } } }
      }
    }

    /* 4. Somas que deixam número de fora. */
    for (const [i, l, c, x] of forms) {
      const m = /^SUM\((\$?[A-Z]{1,3}\$?\d+):(\$?[A-Z]{1,3}\$?\d+)\)$/.exec(x.f); if (!m) continue; const f = (F.refs(p, x.f, i, gravado) || [])[0]; if (!f || f.i !== i || (f.l0 === f.l1 && f.c0 === f.c1)) continue;
      const dePe = f.c0 === f.c1 && f.c0 === c && l > f.l1, deitado = f.l0 === f.l1 && f.l0 === l && c > f.c1; if (!dePe && !deitado) continue;
      const pega = k => dePe ? cel(i, k, c) : cel(i, l, k), solta = q => q && typeof q.v === 'number' && !q.d && !(q.f && /SUM|SUBTOTAL/.test(q.f)), fora = []; for (let k = (dePe ? f.l1 : f.c1) + 1; k < (dePe ? l : c); k++) if (solta(pega(k))) fora.push(k);
      const ini = (dePe ? f.l0 : f.c0) - 1, antes = pega(ini), dentro = pega(ini + 1); if (solta(antes) && dentro && !!antes.f === !!dentro.f && ini > 0 && !(Number.isInteger(antes.v) && antes.v > 1990 && antes.v < 2100)) { const acima = pega(ini - 1); if (acima && typeof acima.v === 'string') fora.unshift(ini); }
      if (!fora.length) continue; const s = fora.reduce((t, k) => t + pega(k).v, 0), nomes = fora.slice(0, 6).map(k => dePe ? F.nome(k, c) : F.nome(l, k)).join(', ');
      const novo = 'SUM(' + F.nome(Math.min(f.l0, dePe ? fora[0] : f.l0), Math.min(f.c0, deitado ? fora[0] : f.c0)) + ':' + F.nome(dePe ? Math.max(f.l1, ...fora) : f.l1, deitado ? Math.max(f.c1, ...fora) : f.c1) + ')';
      add('somaIncompleta', 'suspeito', i, l, c, 'A soma deixa ' + (fora.length > 1 ? fora.length + ' números' : 'um número') + ' de fora', ['Fórmula: =' + PT(x.f), 'Fica de fora: ' + nomes + ' (' + n2(s) + ' no total)', 'Com ' + (fora.length > 1 ? 'eles' : 'ele') + ', a soma seria ' + n2((typeof x.v === 'number' ? x.v : 0) + s)], { impacto: Math.abs(s), conserto: { f: novo } });
    }

    const tabs = p.abas.flatMap((a, i) => a.L.length ? tabelas(a, i) : []); cob.tabelas = tabs.length;
    // Soma feita em outro lugar que começa no topo de uma tabela e para antes do fim (a tabela cresceu, a fórmula não).
    const inicios = new Set(), somas = []; for (const [i, l, c, x] of forms) { if (!/^SUM\([^(),]+:[^(),]+\)$/.test(x.f)) continue; const f = (F.refs(p, x.f, i, gravado) || [])[0]; if (!f || f.c0 !== f.c1) continue; inicios.add(F.chave(f.i, f.l0, f.c0)); somas.push([i, l, c, x, f]); }
    for (const [i, l, c, x, f] of somas) for (const t of tabs) {
      if (t.i !== f.i || (i === f.i && c === f.c0)) continue; const d = t.dados, fim = d[d.length - 1]; if (f.l0 > d[0] || f.l1 < d[0] || f.l1 >= fim) continue; const fora = d.filter(k => k > f.l1), pega = k => t.a.L[k][f.c0], num = fora.filter(k => { const y = pega(k); return y && typeof y.v === 'number' && !y.d; });
      if (!num.length || fora.length > d.length * .4 || d.some(k => k > f.l1 && inicios.has(F.chave(f.i, k, f.c0)))) continue; const s = num.reduce((z, k) => z + pega(k).v, 0), novo = x.f.replace(/\d+\)$/, (fim + 1) + ')');
      add('somaIncompleta', 'suspeito', i, l, c, 'A soma para antes do fim da tabela', ['Fórmula: =' + PT(x.f), 'A tabela da aba ' + t.a.nome + ' vai até a linha ' + (fim + 1) + '. Ficam de fora ' + num.length + (num.length > 1 ? ' números' : ' número') + ', da linha ' + (num[0] + 1) + ' em diante (' + n2(s) + ' no total).', 'Com a tabela inteira, a soma seria ' + n2((typeof x.v === 'number' ? x.v : 0) + s) + '.'], { impacto: Math.abs(s), conserto: { f: novo } }); break;
    }
    for (const t of tabs) { padroes(t); naTabela(t); }

    /* 5. Fórmula fora do padrão da coluna (ou da linha) e número no lugar de fórmula. */
    function padroes(t) {
      const { a, i } = t, linhas = t.dados;
      const serie = (cels, sentido) => {
        const fs = cels.filter(([l, c]) => { const x = a.L[l] && a.L[l][c]; return x && x.f && !x.matriz; }); if (fs.length < 5) return;
        const cont = new Map(), pad = new Map(); for (const [l, c] of fs) { const k = F.padrao(a.L[l][c].f, l, c); pad.set(l * 16384 + c, k); cont.set(k, (cont.get(k) || 0) + 1); }
        const [moda, n] = [...cont].sort((x, y) => y[1] - x[1])[0]; if (moda === null || n < fs.length * .8 || n < 5) return; const mod = fs.find(([l, c]) => pad.get(l * 16384 + c) === moda), fm = a.L[mod[0]][mod[1]].f;
        const seria = (l, c) => { const f = F.mover(fm, l - mod[0], c - mod[1]); let v = null; try { v = gravado.formula(f, i, l, c); } catch (e) { if (!(e instanceof F.Nao) && !(e instanceof F.Err)) throw e; } return { f, v }; };
        for (const [l, c] of fs) if (pad.get(l * 16384 + c) !== moda) { const x = a.L[l][c], s = seria(l, c), dif = typeof s.v === 'number' && typeof x.v === 'number' ? s.v - x.v : 0; if (cont.get(pad.get(l * 16384 + c)) > Math.max(3, fs.length * .1)) continue; const igual = s.v !== null && s.v === x.v; add('foraDoPadrao', 'suspeito', i, l, c, 'Fórmula diferente das vizinhas', ['Aqui: =' + PT(x.f), 'Nas outras ' + n + ' da ' + sentido + ': =' + PT(s.f), ...(igual ? ['Hoje as duas dão o mesmo resultado, ' + mostra(x) + ', mas isso pode mudar com os dados.'] : s.v !== null ? ['Com a fórmula das vizinhas, o resultado seria ' + mostra({ v: s.v, d: x.d, p: x.p }) + ' em vez de ' + mostra(x) + '.'] : [])], { impacto: Math.abs(dif), conserto: { f: s.f, v: s.v } }); }
        const fixos = cels.filter(([l, c]) => { const x = a.L[l] && a.L[l][c]; return x && !x.f && typeof x.v === 'number'; }); if (fixos.length > fs.length * .15) return;
        for (const [l, c] of fixos) { const x = a.L[l][c], s = seria(l, c), dif = typeof s.v === 'number' ? s.v - x.v : null, igual = dif !== null && Math.abs(dif) <= 1e-7 * Math.max(1, Math.abs(x.v)); add('numeroNoLugar', igual || dif === null ? 'suspeito' : 'provado', i, l, c, 'Número digitado no lugar da fórmula', ['As outras ' + n + ' da ' + sentido + ' usam =' + PT(s.f), 'Aqui está digitado ' + mostra(x), dif === null ? 'Não consegui calcular quanto a fórmula daria.' : igual ? 'O valor está certo hoje, mas não muda se os dados mudarem.' : 'A fórmula daria ' + mostra({ v: s.v, p: x.p }) + '. Diferença: ' + n2(dif)], { impacto: Math.abs(dif || 0), conserto: { f: s.f, v: s.v } }); }
      };
      for (const q of t.cols) if (q.form >= 5) serie(linhas.map(l => [l, q.c]), 'coluna');
      for (const l of [...linhas.slice(0, 400), ...t.totais]) { const cs = []; let k = 0; for (let c = 0; c < a.colunas; c++) { const x = a.L[l][c]; if (x && (x.f || typeof x.v === 'number')) { cs.push([l, c]); if (x.f) k++; } } if (k >= 5 && k >= cs.length * .8) serie(cs, 'linha'); }
    }

    /* 6. Dentro de cada tabela. */
    function naTabela(t) {
      const { a, i, cols, dados } = t, L = a.L, val = (l, c) => { const x = L[l][c]; return x && typeof x.v === 'number' ? x.v : null; }, aqui = (l, c) => F.nome(l, c) + ' (' + mostra(L[l][c]) + ')';
      const somas = new Map(), soma = c => { if (!somas.has(c)) somas.set(c, dados.reduce((s, l) => s + (val(l, c) || 0), 0)); return somas.get(c); };
      const tot = t.totais.length === 1 && t.totais[0] > dados[dados.length - 1] ? t.totais[0] : -1, totalDe = c => { const x = tot >= 0 && L[tot][c]; return x && !x.f && typeof x.v === 'number' ? x.v : null; };
      const fecha = (x, y, dec) => Math.abs(x - y) <= .5 * Math.pow(10, -Math.max(dec, 2)) + 1e-9 * Math.abs(y);

      // Número guardado como texto e data que não existe
      for (const q of cols) {
        if (q.numerica && q.txt) for (const l of dados) {
          const x = L[l][q.c]; if (!x || typeof x.v !== 'string' || x.e || x.f) continue; const s = x.v.trim();
          if (q.ehData) { const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s); if (m) { const d = new Date(Date.UTC(+m[3], m[2] - 1, +m[1])), existe = +m[2] <= 12 && d.getUTCDate() === +m[1]; add('dataRuim', 'provado', i, l, q.c, existe ? 'Data guardada como texto' : 'Data que não existe', [existe ? 'As outras datas da coluna "' + q.titulo + '" são datas de verdade; esta é texto e fica fora de filtros e contas.' : s + ' não existe no calendário.'], { impacto: 1 }); } continue; }
          if (!/\d/.test(s) || !/^\(?[-+]?\s*(R\$|US\$|\$|€)?\s*-?[\d.,\s]+%?\)?$/.test(s)) continue; const br = /,\d{1,2}$|^\D*\d{1,3}(\.\d{3})+(,\d+)?$/.test(s), us = /\.\d{1,2}$|^\D*\d{1,3}(,\d{3})+(\.\d+)?$/.test(s), lim = s.replace(/[^\d.,]/g, ''), n = !/[.,]/.test(lim) ? +lim : br && !us ? +lim.replace(/\./g, '').replace(',', '.') : us && !br ? +lim.replace(/,/g, '') : null, v = n === null ? null : (/^\(|-/.test(s) ? -n : n) / (s.includes('%') ? 100 : 1);
          add('textoNumero', 'provado', i, l, q.c, 'Número guardado como texto', ['As outras ' + q.num + ' células da coluna "' + q.titulo + '" são números. Esta é texto.', 'Por isso ela fica fora das somas' + (v !== null && isFinite(v) ? ': faltam ' + n2(v) + ' no total.' : '.')], v !== null && isFinite(v) ? { impacto: Math.abs(v), conserto: { v } } : { impacto: 1 });
        }
      }

      // Regras escondidas e o culpado de cada linha que não fecha
      const rs = regras(t); for (const r of rs) cob.regras.push({ aba: a.nome, texto: r.texto, bem: r.bem, tot: r.tot });
      t.regras = rs; const ruins = [...new Set(rs.flatMap(r => [...r.mal]))].sort((x, y) => x - y);
      const usual = usuais(t, rs);
      for (const l of ruins.slice(0, 3000)) {
        const contas = rs.map(r => ({ r, v: r.cols.map(q => val(l, q.c)) })).filter(o => o.v.every(x => x !== null)), cs = [...new Set(contas.flatMap(o => o.r.cols))]; if (cs.length > C.MAX) continue;
        const pos = new Map(cs.map((q, k) => [q, k])), feitas = contas.map(o => ({ m: o.r.cols.reduce((s, q) => s | 1 << pos.get(q), 0), ok: !o.r.mal.has(l), o })), mas = feitas.filter(c => !c.ok);
        const duplo = new Map(), seria = cs.map((q, k) => {   // que valor, sozinho, faria todas as contas da linha fecharem?
          const mm = feitas.filter(c => c.m & 1 << k), base = mm.find(c => !c.ok); if (!base) return null; const j = base.o.r.cols.indexOf(q), v = base.o.v.slice(), f = base.o.r.fo.f, y0 = f(v); v[j]++; const inc = f(v) - y0; if (!inc) return null;
          let x = val(l, q.c) - y0 / inc; if (!isFinite(x)) return null; const red = Math.sign(x) * Math.floor(F.r15(Math.abs(x) * Math.pow(10, q.dec)) + .5) / Math.pow(10, q.dec); const serve = y => mm.every(c => { const w = c.o.v.slice(); w[c.o.r.cols.indexOf(q)] = y; return Math.abs(c.o.r.fo.f(w)) <= tolerancia(c.o.r.fo, c.o.r.cols, w); });
          if (!serve(red) || (red < 0 && !q.neg)) return null; const passo = Math.pow(10, -q.dec), viz = [red - passo, red + passo].map(y => +y.toFixed(q.dec)).filter(serve), u = viz.length ? usual(l, q) : null;
          if (viz.length) { if (u && viz.some(y => fecha(u.v, y, q.dec))) return u.v; if (!u || !fecha(u.v, red, q.dec)) duplo.set(k, [red, ...viz].sort((a, b) => a - b)); } return red;
        });
        const razoes = cs.map(() => []), pesos = cs.map((q, k) => {
          if (seria[k] === null) return 1; let h = .95; const at = val(l, q.c), d = digitacao(at, seria[k]); if (d) { h -= .2; razoes[k].push(d); }
          const u = usual(l, q); if (u !== null) { if (fecha(u.v, seria[k], q.dec)) { h -= .45; razoes[k].push('nas outras ' + u.n + ' linhas de ' + u.de + ' o valor é ' + n2(u.v)); } else if (u.v === at) h += .45; }
          const T = totalDe(q.c); if (T !== null) { if (fecha(soma(q.c) - at + seria[k], T, q.dec)) { h -= .45; razoes[k].push('assim a coluna passa a fechar com o total escrito'); } else if (fecha(soma(q.c), T, q.dec)) h += .45; } return Math.max(.05, h);
        });
        // Parecer erro de digitação pode ser coincidência: essa pista, sozinha, não acusa ninguém (vale .2, e a folga exigida é .35).
        // Quem não consegue consertar a linha sozinho só entra acompanhado.
        const J = C.julgar(cs.length, [...feitas, ...cs.map((q, k) => k).filter(k => seria[k] === null && mas.some(c => c.m & 1 << k)).map(k => ({ m: 1 << k, ok: true }))], pesos); if (!J) continue;
        const um = z => C.bits(z) === 1 ? Math.log2(z) : -1, k = um(J.melhor), certo = J.concorda && J.empatados.length === 1 && k >= 0 && seria[k] !== null, q0 = mas[0].o, r = q0.r, forte = r.tot >= 20 && r.bem >= r.tot * .95;
        const possiveis = J.empatados.map(um).filter(x => x >= 0 && seria[x] !== null).sort((x, y) => pesos[x] - pesos[y]), alvo = certo ? cs[k] : possiveis.length ? cs[possiveis[0]] : r.cols[r.cols.length - 1], z = r.cols.length - 1;
        const w = q0.v.slice(); w[z] = 0; const conta = r.fo.f(w), prova = ['Regra: ' + r.texto + '. Vale em ' + r.bem + ' de ' + r.tot + ' linhas.', 'Nesta linha: ' + r.cols.map((q, j) => q.titulo + ' = ' + mostra(L[l][q.c])).join('; ') + '. A conta dá ' + n2(+conta.toFixed(Math.max(2, r.cols[z].dec))) + ', e não ' + n2(q0.v[z]) + '.'];
        if (certo) prova.push('O número errado é ' + alvo.titulo + ': com ' + mostra({ v: seria[k], p: L[l][alvo.c].p }) + ', todas as contas da linha fecham' + (razoes[k].length ? ' (' + razoes[k].join('; ') + ')' : '') + '.' + (duplo.has(k) ? ' Por causa do arredondamento, o valor pode ser qualquer um entre ' + n2(duplo.get(k)[0]) + ' e ' + n2(duplo.get(k)[duplo.get(k).length - 1]) + '.' : ''));
        else if (possiveis.length > 1) prova.push('Não sei qual é o errado. Qualquer uma destas trocas fecha a conta: ' + possiveis.map(x => cs[x].titulo + ' = ' + mostra({ v: seria[x], p: L[l][cs[x].c].p }) + (razoes[x].length ? ' (' + razoes[x].join('; ') + ')' : '')).join(', ou ') + '.'); else prova.push('Não sei qual é o errado: nenhum número sozinho conserta a linha. Pode haver mais de um erro.');
        add('conta', forte ? 'provado' : 'suspeito', i, l, alvo.c, certo ? alvo.titulo + ' não bate com o resto da linha' : 'A conta desta linha não fecha', prova, { impacto: Math.abs(r.fo.f(q0.v)), ...(certo ? duplo.has(k) ? { provavel: seria[k] } : { conserto: { v: seria[k] } } : { duvida: possiveis.map(x => ({ ...onde(i, l, cs[x].c), v: seria[x] })) }), quantico: { nomes: cs.map(q => q.titulo), chances: J.chances, combinacoes: J.combinacoes, concorda: J.concorda, certo } });
      }

      // Total escrito à mão que não é a soma
      if (tot >= 0) { const bate = cols.some(q => { const T = totalDe(q.c); return T !== null && q.numerica && fecha(soma(q.c), T, q.dec); }); for (const q of cols) { const T = totalDe(q.c); if (T === null || !q.numerica || q.ehData || q.id) continue; const S = soma(q.c), d = S - T; if (fecha(S, T, q.dec) || fecha(S / q.num, T, 2)) continue; if (Math.abs(d) > Math.abs(S) * (bate ? .6 : .3)) continue;
        const cul = achados.filter(h => h.i === i && h.c === q.c && h.conserto && typeof h.conserto.v === 'number' && dados.includes(h.l)), aj = cul.reduce((s, h) => s + h.conserto.v - (val(h.l, h.c) || 0), 0); if (cul.length && fecha(S + aj, T, q.dec)) continue;
        add('total', 'provado', i, tot, q.c, 'O total não é a soma da coluna', ['A soma das ' + q.num + ' linhas de "' + q.titulo + '" dá ' + n2(+S.toFixed(6)), 'O total escrito é ' + n2(T) + '. Diferença: ' + n2(+d.toFixed(6)), 'O total está digitado, não é uma fórmula.'], { impacto: Math.abs(d), conserto: { v: +S.toFixed(Math.max(2, q.dec)) } }); } }

      grafias(t); documentos(t); datas(t); repetidas(t); dependencias(t, rs); fora(t, rs);
    }

    // O valor de costume: para o mesmo produto (ou cliente, código...), que valor essa coluna costuma ter?
    function usuais(t, rs) {
      const { a, cols, dados } = t, feitos = new Map(), chaves = cols.filter(q => !q.ehData && q.dist.size >= 2 && q.dist.size < dados.length * .6 && (q.txt > q.num || CHAVE.test(q.titulo))).slice(0, 6);
      return (l, q) => {
        if (!feitos.has(q)) { let m = null; for (const k of chaves) { if (k === q) continue; const g = new Map(); let iguais = 0, tot = 0; for (const x of dados) { const c = a.L[x][k.c], v = a.L[x][q.c]; if (!c || !v || c.v === null || typeof v.v !== 'number') continue; if (!g.has(c.v)) g.set(c.v, new Map()); const h = g.get(c.v); h.set(v.v, (h.get(v.v) || 0) + 1); } for (const h of g.values()) { let s = 0, mx = 0; for (const n of h.values()) { s += n; mx = Math.max(mx, n); } if (s > 2) { tot += s; iguais += mx; } } if (tot > dados.length * .4 && iguais > tot * .9 && q.dist.size > 3 && (!m || iguais / tot > m.nota)) m = { k, g, nota: iguais / tot }; } feitos.set(q, m); }
        const m = feitos.get(q); if (!m) return null; const c = a.L[l][m.k.c]; if (!c) return null; const h = m.g.get(c.v); if (!h) return null; const [v, n] = [...h].sort((x, y) => y[1] - x[1])[0]; return n >= 3 ? { v, n, de: String(c.v) } : null;
      };
    }

    function grafias(t) {
      for (const q of t.cols) {
        if (q.txt < 5 || q.dist.size > 3000 || q.dist.size > q.txt * .7) continue; const g = new Map(), linha = v => t.dados.filter(l => { const x = t.a.L[l][q.c]; return x && x.v === v && !x.f; });
        for (const [v, n] of q.dist) if (typeof v === 'string') { const k = chato(v); if (!k) continue; if (!g.has(k)) g.set(k, []); g.get(k).push([v, n]); }
        for (const vs of g.values()) { if (vs.length < 2) continue; vs.sort((x, y) => y[1] - x[1]); for (const [v, n] of vs.slice(1)) { const ls = linha(v); if (!ls.length) continue; add('grafia', 'suspeito', t.i, ls[0], q.c, 'O mesmo nome escrito de dois jeitos', ['"' + v + '" aparece ' + n + ' vez' + (n > 1 ? 'es' : '') + ', e "' + vs[0][0] + '" aparece ' + vs[0][1] + '.', 'Filtros e tabelas dinâmicas podem separar os dois.'], { impacto: n, outras: ls.slice(1), conserto: { v: vs[0][0] } }); } }
        const raros = [...g].filter(([k, vs]) => k.length >= 6 && vs.reduce((s, x) => s + x[1], 0) <= 2), comuns = [...g].filter(([, vs]) => vs.reduce((s, x) => s + x[1], 0) >= 5);
        if (raros.length * comuns.length < 2e5) for (const [k, vs] of raros) for (const [m, ws] of comuns) if (k !== m && k.replace(/\D/g, '') === m.replace(/\D/g, '') && pertoNome(k, m)) { const ls = linha(vs[0][0]); if (ls.length) add('grafia', 'suspeito', t.i, ls[0], q.c, 'Nome quase igual a outro muito usado', ['"' + vs[0][0] + '" aparece só ' + vs[0][1] + ' vez' + (vs[0][1] > 1 ? 'es' : '') + '. "' + ws[0][0] + '" aparece ' + ws[0][1] + '.', 'A diferença é de uma letra. Pode ser erro de digitação.'], { impacto: 1, outras: ls.slice(1), conserto: { v: ws[0][0] } }); break; }
      }
    }
    // Só a palavra que muda importa, e ela precisa ser comprida: "AA" e "AAA" podem ser produtos diferentes.
    function pertoNome(a, b) { const x = a.split(' '), y = b.split(' '); if (x.length !== y.length) return false; const d = x.map((_, i) => i).filter(i => x[i] !== y[i]); return d.length === 1 && Math.min(x[d[0]].length, y[d[0]].length) >= 5 && perto(x[d[0]], y[d[0]]); }
    function perto(a, b) { if (Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2)); return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1); }

    function documentos(t) {
      for (const q of t.cols) { const cpf = /\bcpf\b/i.test(q.titulo), cnpj = /\bcnpj\b/i.test(q.titulo); if (!cpf && !cnpj) continue; for (const l of t.dados) { const x = t.a.L[l][q.c]; if (!x || x.v === null || x.f || x.e) continue; let s = String(x.v).replace(/[.\-/\s]/g, ''); if (!/^\d+$/.test(s)) continue; if (typeof x.v === 'number') s = s.padStart(cpf && !(cnpj && s.length > 11) ? 11 : 14, '0'); const r = documento(s, cpf, cnpj); if (r) add('documento', 'provado', t.i, l, q.c, r[0], [r[1]], { impacto: 1 }); } }
    }
    function datas(t) {
      const ds = t.cols.filter(q => q.ehData).slice(0, 6);
      for (const a of ds) for (const b of ds) { if (a === b) continue; let n = 0, ok = 0; const mal = []; for (const l of t.dados) { const x = t.a.L[l][a.c], y = t.a.L[l][b.c]; if (!x || !y || typeof x.v !== 'number' || typeof y.v !== 'number') continue; n++; if (x.v <= y.v) ok++; else mal.push(l); } if (n < 15 || ok < n * .95 || ok === n || !mal.length) continue; for (const l of mal) add('ordemDatas', 'suspeito', t.i, l, b.c, b.titulo + ' antes de ' + a.titulo, [a.titulo + ': ' + mostra(t.a.L[l][a.c]) + '. ' + b.titulo + ': ' + mostra(t.a.L[l][b.c]) + '.', 'Nas outras ' + ok + ' linhas a ordem é a contrária.'], { impacto: 1 }); }
    }
    function repetidas(t) {
      const vistas = new Map(); for (const l of t.dados) { const r = t.a.L[l], s = []; let n = 0; for (const q of t.cols) { const x = r[q.c]; s.push(x ? typeof x.v + x.v : ''); if (x && x.v !== null) n++; } if (n < 3) continue; const k = s.join('\u0001'); if (vistas.has(k)) add('linhaRepetida', 'suspeito', t.i, l, t.cols[0].c, 'Linha repetida', ['Todas as ' + n + ' colunas são iguais às da linha ' + (vistas.get(k) + 1) + '.', 'Se for lançamento em dobro, os totais estão maiores do que deviam.'], { impacto: 2, linha: true }); else vistas.set(k, l); }
      for (const q of t.cols) { const n = q.num + q.txt; if (!CHAVE.test(q.titulo) || /valor|total|pre[cç]o|\bqtd|quant/i.test(q.titulo) || n < 20 || q.dist.size < n * .95 || q.dist.size === n) continue; const pr = new Map(); for (const l of t.dados) { const x = t.a.L[l][q.c]; if (!x || x.v === null || x.f) continue; if (pr.has(x.v)) add('chaveRepetida', 'suspeito', t.i, l, q.c, q.titulo + ' repetido', ['"' + mostra(x) + '" já aparece em ' + F.nome(pr.get(x.v), q.c) + '. Os outros valores da coluna não se repetem.'], { impacto: 2 }); else pr.set(x.v, l); } }
    }
    // "Quem tem este código tem este nome": aponta a exceção.
    function dependencias(t, rs) {
      const N = t.dados.length; if (N < 20) return; const cs = t.cols.filter(q => !q.ehData && !q.form && q.dist.size > 1).slice(0, 14), chs = cs.filter(q => q.dist.size >= 3 && q.dist.size < N * .5 && (q.txt > q.num || CHAVE.test(q.titulo)));
      for (const a of chs) for (const b of cs) {
        if (a === b || b.dist.size < 3) continue; if (Math.max(...b.dist.values()) > N * .6) continue; const g = new Map(); let cheio = 0, bom = 0;
        for (const l of t.dados) { const x = t.a.L[l][a.c], y = t.a.L[l][b.c]; if (!x || !y || x.v === null || y.v === null || x.e || y.e) continue; if (!g.has(x.v)) g.set(x.v, new Map()); const h = g.get(x.v); if (!h.has(y.v)) h.set(y.v, []); h.get(y.v).push(l); }
        let fora = []; for (const [k, h] of g) { let s = 0, mx = null; for (const [v, ls] of h) { s += ls.length; if (!mx || ls.length > mx[1].length) mx = [v, ls]; } if (s < 3) continue; cheio += s; bom += mx[1].length; if (h.size > 1 && mx[1].length >= 4) for (const [v, ls] of h) if (v !== mx[0] && ls.length === 1) fora.push([k, v, ls[0], mx]); }
        if (cheio < N * .5 || bom < cheio * .97 || bom === cheio || fora.length > 30) continue;
        for (const [k, v, l, mx] of fora) { if (typeof v === 'string' && chato(v) === chato(String(mx[0]))) continue; add('excecao', 'suspeito', t.i, l, b.c, b.titulo + ' diferente do costume', ['Nas outras ' + mx[1].length + ' linhas com ' + a.titulo + ' = ' + k + ', ' + b.titulo + ' é ' + (typeof mx[0] === 'number' ? n2(mx[0]) : mx[0]) + '. Aqui é ' + mostra(t.a.L[l][b.c]) + '.'], { impacto: 1 }); }
      }
    }
    // Valor que uma regra ou fórmula explica não é estranho, por mais longe que esteja.
    function fora(t, rs) {
      const explicado = (l, q) => t.a.L[l][q.c].f || rs.some(r => r.cols[r.cols.length - 1] === q && !r.mal.has(l) && r.cols.every(k => { const x = t.a.L[l][k.c]; return x && typeof x.v === 'number'; }));
      for (const q of t.cols) {
        if (!q.numerica || q.num < 30 || q.id || q.dist.size < 10) continue; const vs = [], ls = []; for (const l of t.dados) { const x = t.a.L[l][q.c]; if (x && typeof x.v === 'number') { vs.push(x.v); ls.push(l); } }
        const nota = y => { const m = mediana(y), d = 1.4826 * mediana(y.map(v => Math.abs(v - m))); return d ? v => Math.abs(v - m) / d : null; }, m = mediana(vs), reta = nota(vs), pos = vs.filter(v => v > 0), lg = !q.ehData && pos.length > vs.length * .5 && !q.neg ? nota(pos.map(Math.log)) : null; if (!reta || (!q.ehData && !q.neg && !lg)) continue;
        // Só conta se for gritante nas duas escalas (na soma e na proporção) e se nenhuma outra linha tiver valor parecido.
        const R = []; vs.forEach((v, k) => { const z = reta(v); if (z > (q.ehData ? 12 : 8) && (!q.ehData || Math.abs(v - m) > 700) && (!lg || (v > 0 && lg(Math.log(v)) > 5)) && !vs.some((w, j) => j !== k && Math.abs(w - v) <= Math.abs(v) * .08) && !explicado(ls[k], q)) R.push([z, k]); }); if (!R.length || R.length > Math.max(3, vs.length * .001)) continue;
        const med = m; for (const [, k] of R) add('foraDoComum', 'suspeito', t.i, ls[k], q.c, q.ehData ? 'Data muito longe das outras' : 'Valor muito fora do comum', [q.titulo + ' costuma ficar perto de ' + mostra({ v: q.ehData ? Math.round(med) : +med.toFixed(Math.max(2, q.dec)), d: q.ehData }) + '. Aqui é ' + mostra(t.a.L[ls[k]][q.c]) + '.', 'Pode ser verdade ou erro de digitação. Só os números não bastam para eu saber.'], { impacto: 1 });
      }
    }

    if (!tabs.length && cob.celulas) cob.sem.push('Não encontrei uma tabela com títulos no topo. Por isso não procurei regras entre colunas, repetições nem valores fora do comum.');
    const ordem = { provado: 0, suspeito: 1 }; achados.sort((x, y) => ordem[x.grau] - ordem[y.grau] || y.impacto - x.impacto || x.i - y.i || x.l - y.l);
    cob.avisos = p.avisos.slice(); if (calculado.n) cob.avisos.push('O arquivo veio sem os resultados das fórmulas. Calculei ' + n2(calculado.n) + ' delas antes de analisar.');
    return { nome: p.nome, tipo: 'planilha', achados, cob, tabs };
  }

  function documento(s, cpf, cnpj) {
    const dv = (d, pesos) => { let t = 0; for (let i = 0; i < pesos.length; i++) t += d[i] * pesos[i]; const r = t % 11; return r < 2 ? 0 : 11 - r; }, d = [...s].map(Number);
    if (cpf && s.length === 11) { if (/^(\d)\1+$/.test(s)) return ['CPF inválido', 'Todos os algarismos são iguais.']; const a = dv(d, [10, 9, 8, 7, 6, 5, 4, 3, 2]), b = dv([...d.slice(0, 9), a], [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]); return a === d[9] && b === d[10] ? null : ['CPF inválido', 'Os dois últimos algarismos deveriam ser ' + a + b + ' e são ' + d[9] + d[10] + '.']; }
    if (cnpj && s.length === 14) { const a = dv(d, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]), b = dv([...d.slice(0, 12), a], [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]); return a === d[12] && b === d[13] && !/^(\d)\1+$/.test(s) ? null : ['CNPJ inválido', 'Os dois últimos algarismos deveriam ser ' + a + b + ' e são ' + d[12] + d[13] + '.']; }
    return [(cpf ? 'CPF' : 'CNPJ') + ' com tamanho errado', 'Tem ' + s.length + ' algarismos. ' + (cpf && cnpj ? 'O certo é 11 (CPF) ou 14 (CNPJ).' : 'O certo é ' + (cpf ? 11 : 14) + '.')];
  }

  /* ---------- Texto corrido ---------- */
  function analisarTexto(p) {
    const s = p.texto, achados = [], linhas = s.split(/\r?\n/), cob = { celulas: 0, linhas: linhas.length, formulas: 0, refeitas: 0, naoRefeitas: 0, motivos: {}, tabelas: 0, regras: [], sem: ['Em texto, confiro contas escritas, totais de listas, datas, CPF, CNPJ e valores que se contradizem. Não julgo se o argumento faz sentido.'], avisos: [], contas: 0 };
    const add = (tipo, grau, l, titulo, prova, extra) => achados.push(Object.assign({ tipo, grau, aba: 'Texto', i: 0, l, c: 0, nome: 'linha ' + (l + 1), titulo, atual: linhas[l].trim().slice(0, 160), prova, impacto: 1 }, extra));
    const N = '(?:R\\$\\s*)?-?\\d{1,3}(?:\\.\\d{3})+(?:,\\d+)?%?|(?:R\\$\\s*)?-?\\d+(?:,\\d+)?%?', num = x => { const t = x.replace(/[^\d.,-]/g, ''); return +t.replace(/\./g, '').replace(',', '.') / (x.includes('%') ? 100 : 1); }, dec = x => (/,(\d+)/.exec(x) || ['', ''])[1].length + (x.includes('%') ? 2 : 0);
    const us = /\d\.\d{1,2}(?!\d)/.test(s) && !/\d,\d{1,2}(?!\d)/.test(s); if (us) cob.sem.push('Os números parecem usar ponto como casa decimal. Não conferi as contas escritas, para não ler errado.');
    if (!us) linhas.forEach((t, l) => {   // "3 x 10 = 40"
      const re = new RegExp('((?:' + N + ')(?:\\s*[-+x×*/÷−]\\s*(?:' + N + '))+)\\s*=\\s*(' + N + ')', 'gi');
      for (const m of t.matchAll(re)) { const ps = m[1].split(/\s*([-+x×*/÷−])\s*(?=R?\$?\s*\d)/i); let v = [num(ps[0])], o = []; for (let k = 1; k + 1 < ps.length; k += 2) { const op = ps[k], x = num(ps[k + 1]); if (/[x×*]/i.test(op)) v[v.length - 1] *= x; else if (/[/÷]/.test(op)) v[v.length - 1] /= x; else { v.push(x); o.push(op === '+' ? 1 : -1); } } let r = v[0]; o.forEach((q, k) => { r += q * v[k + 1]; }); const w = num(m[2]); if (!isFinite(r) || !isFinite(w)) continue; cob.contas++; if (Math.abs(r - w) > .5 * Math.pow(10, -dec(m[2])) + 1e-9) add('contaTexto', 'provado', l, 'A conta escrita está errada', ['Está escrito: ' + m[0].trim(), 'O certo é ' + (m[2].includes('%') ? n2(r * 100) + '%' : n2(+r.toFixed(6))) + '.'], { impacto: Math.abs(r - w) }); }
    });
    if (!us) {   // lista de valores seguida de um total
      let itens = []; const fimNum = new RegExp('^(.*?[\\p{L}\\d).:])?[\\s:.\\-–—]*(' + N + ')\\s*\\.?$', 'u');
      linhas.forEach((t, l) => { const lim = t.trim(); if (!lim) { if (itens.length && !/total/i.test(linhas.slice(l + 1).find(x => x.trim()) || '')) itens = []; return; } const m = fimNum.exec(lim); if (!m || !m[1] || !/\p{L}/u.test(m[1])) { if (!/^[-=_]+$/.test(lim)) itens = []; return; } const v = num(m[2]), pc = m[2].includes('%'); if (/\btotal\b|\bsoma\b/i.test(m[1])) { const q = itens.filter(x => x.pc === pc); if (q.length >= 2 && q.length === itens.length) { const S = q.reduce((a, x) => a + x.v, 0); cob.contas++; if (Math.abs(S - v) > .005 * (pc ? .01 : 1) + 1e-9 && Math.abs(S - v) < Math.abs(S)) add('totalTexto', 'provado', l, 'O total não é a soma dos itens', ['Os ' + q.length + ' itens acima somam ' + (pc ? n2(S * 100) + '%' : n2(+S.toFixed(6))) + '.', 'Está escrito ' + m[2].trim() + '. Diferença: ' + (pc ? n2((S - v) * 100) + '%' : n2(+(S - v).toFixed(6)))], { impacto: Math.abs(S - v) }); } itens = []; } else itens.push({ v, pc, l }); });
    }
    const rot = new Map(); linhas.forEach((t, l) => {   // o mesmo rótulo com dois valores
      const m = /^\s*(?:[-*•]\s*)?([\p{L}][\p{L}\s/()]{3,40}?)\s*:\s*(\S.{0,60})$/u.exec(t); if (m && /\d/.test(m[2]) && !/^(sub)?(total|soma)/i.test(m[1])) { const k = chato(m[1]), v = chato(m[2]); if (!rot.has(k)) rot.set(k, []); rot.get(k).push([v, l, m[2].trim(), m[1].trim()]); }
      for (const d of t.matchAll(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g)) { const q = new Date(Date.UTC(+d[3], d[2] - 1, +d[1])); if (+d[2] > 12 ? +d[1] > 12 : q.getUTCDate() !== +d[1]) add('dataRuim', 'provado', l, 'Data que não existe', [d[0] + ' não existe no calendário.']); }
      for (const d of t.matchAll(/(?<![\d.])\d{3}\.\d{3}\.\d{3}-\d{2}(?!\d)/g)) { const r = documento(d[0].replace(/\D/g, ''), true, false); if (r) add('documento', 'provado', l, r[0], [d[0] + ': ' + r[1]]); } for (const d of t.matchAll(/(?<!\d)\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}(?!\d)/g)) { const r = documento(d[0].replace(/\D/g, ''), false, true); if (r) add('documento', 'provado', l, r[0], [d[0] + ': ' + r[1]]); }
    });
    for (const vs of rot.values()) if (vs.length > 1 && vs.length < 4 && new Set(vs.map(x => x[0])).size > 1) { const a = vs[0], b = vs.find(x => x[0] !== a[0]); add('contradicao', 'suspeito', b[1], '"' + b[3] + '" aparece com valores diferentes', ['Linha ' + (a[1] + 1) + ': ' + a[2], 'Linha ' + (b[1] + 1) + ': ' + b[2], 'Pode ser contradição ou podem ser coisas diferentes com o mesmo nome.']); }
    achados.sort((x, y) => (x.grau === y.grau ? x.l - y.l : x.grau === 'provado' ? -1 : 1)); return { nome: p.nome, tipo: 'texto', achados, cob, tabs: [] };
  }

  /* ---------- Descer mais uma camada ---------- */
  // Aplica os consertos que têm um só valor possível, refaz as contas e procura de novo. O que um erro escondia aparece.
  function copiar(p) { return Object.assign({}, p, { avisos: p.avisos.slice(), abas: p.abas.map(a => Object.assign({}, a, { L: a.L.map(r => r && r.map(x => x && Object.assign({}, x))) })) }); }
  function consertar(p, achados) {
    const q = copiar(p); let n = 0;
    for (const h of achados) { if (!h.conserto || h.grau !== 'provado') continue; const x = q.abas[h.i].L[h.l][h.c]; if (h.conserto.f) { x.f = h.conserto.f; } else x.v = h.conserto.v; delete x.e; n++; }
    const c = new F.Calculo(q, 'tudo'), novos = []; q.abas.forEach((a, i) => a.L.forEach((r, l) => r && r.forEach((x, k) => { if (!x.f || x.matriz || F.VOLATEIS.test(x.f)) return; let v; try { v = c.cel(i, l, k); } catch (e) { if (!(e instanceof F.Err)) throw e; v = e; } novos.push([x, v]); })));
    for (const [x, v] of novos) if (v instanceof F.Err) { x.v = v.c; x.e = true; } else { x.v = v; delete x.e; } return { p: q, n };
  }
  function camadas(p, pronta) {
    if (p.tipo === 'texto') return [analisarTexto(p)]; const R = [pronta || analisar(p)], vistos = new Set(R[0].achados.map(h => h.tipo + h.i + ',' + h.l + ',' + h.c)), mexidas = new Set(); let q = p, ult = R[0].achados;
    for (let k = 0; k < 4; k++) { const s = consertar(q, ult); if (!s.n) break; ult.forEach(h => { if (h.conserto && h.grau === 'provado') mexidas.add(h.i + ',' + h.l + ',' + h.c); }); q = s.p; const r = analisar(q); r.achados = r.achados.filter(h => !vistos.has(h.tipo + h.i + ',' + h.l + ',' + h.c) && !mexidas.has(h.i + ',' + h.l + ',' + h.c)); r.consertos = s.n; if (!r.achados.length) break; r.achados.forEach(h => vistos.add(h.tipo + h.i + ',' + h.l + ',' + h.c)); R.push(r); ult = r.achados; }
    return R;
  }
  return { analisar, analisarTexto, camadas, consertar, mostra, n2, digitacao, documento, tolerancia, FORMAS, mediana, chato };
})();
if (typeof module !== 'undefined') module.exports = Analise;
