'use strict';
/* Cenários: cada número que pode mudar é um qubit (0 = cai, 1 = sobe). O registro guarda todos os futuros ao mesmo tempo,
   cada um com a sua chance (regra de Born), e o resultado de cada futuro é a própria conta da planilha refeita.
   As chances vêm do histórico do arquivo, quando existe; senão são hipótese, e isso fica escrito. */
const Cenarios = (() => {
  const F = typeof Formulas !== 'undefined' ? Formulas : require('./formulas.js'), Q = typeof Quantico !== 'undefined' ? Quantico : require('../nave/quantico.js'), A = typeof Analise !== 'undefined' ? Analise : require('./analise.js');
  const MAX = 6, PADRAO = .1;

  /* ---------- De onde sai o resultado ---------- */
  function modelos(p, analise) { const s = p.tipo !== 'planilha' ? [] : [...deFormulas(p), ...analise.tabs.flatMap(t => deTabela(p, t))]; return s.slice(0, 8); }
  function rotulo(p, i, l, c) {
    const L = p.abas[i].L, txt = (y, x) => { const q = y >= 0 && x >= 0 && (L[y] || [])[x]; return q && typeof q.v === 'string' && !q.f && !q.e && /\p{L}/u.test(q.v) ? q.v.trim() : null; };
    let esq = null, cima = null; for (let k = c - 1; k >= 0 && !esq; k--) esq = txt(l, k); for (let k = l - 1; k >= 0 && k > l - 5000 && !cima; k--) cima = txt(k, c);
    if (esq && cima && esq !== cima) return /^total|^soma/i.test(esq) ? esq + ' de ' + cima : esq + ' (' + cima + ')'; return esq || cima || F.nome(l, c);
  }
  function deFormulas(p) {
    const forms = [], usada = new Set(), calc = new F.Calculo(p); p.abas.forEach((a, i) => a.L.forEach((r, l) => r && r.forEach((x, c) => { if (x.f) forms.push([i, l, c, x]); }))); if (!forms.length || forms.length > 60000) return [];
    const R = new Map(), eh = new Set(forms.map(([i, l, c]) => F.chave(i, l, c))); let soma = 0;
    for (const [i, l, c, x] of forms) { const rs = x.matriz ? null : F.refs(p, x.f, i, calc); R.set(F.chave(i, l, c), rs); if (rs) for (const f of rs) { const g = calc.corta(f); for (let a = g.l0; a <= g.l1; a++) for (let b = g.c0; b <= g.c1; b++) { if (++soma > 3e6) return []; const k = F.chave(f.i, a, b); if (eh.has(k)) usada.add(k); } } }
    const fins = forms.filter(([i, l, c, x]) => !usada.has(F.chave(i, l, c)) && typeof x.v === 'number' && !x.d && !x.e && R.get(F.chave(i, l, c)));
    const folhas = (i, l, c) => { const s = new Map(), vistos = new Set(), pilha = [[i, l, c]]; while (pilha.length) { const [a, b, d] = pilha.pop(), k = F.chave(a, b, d); if (vistos.has(k)) continue; vistos.add(k); const x = (p.abas[a].L[b] || [])[d]; if (!x) continue; if (!x.f) { if (typeof x.v === 'number' && !x.d) s.set(k, [a, b, d, x.v]); continue; } const rs = R.get(k); if (!rs || F.VOLATEIS.test(x.f)) return null; for (const f of rs) { const g = calc.corta(f); for (let y = g.l0; y <= g.l1; y++) for (let z = g.c0; z <= g.c1; z++) pilha.push([f.i, y, z]); } if (vistos.size > 80000) return null; } return s; };
    const cand = []; for (const [i, l, c, x] of fins.slice(-300)) { const s = folhas(i, l, c); if (s && s.size >= 2) cand.push({ i, l, c, x, s }); }
    cand.sort((a, b) => b.s.size - a.s.size || b.l - a.l);
    return cand.slice(0, 5).map(({ i, l, c, x, s }) => {
      // Números vizinhos na mesma coluna mudam juntos: "Preço", "Horas"... Um número isolado é um fator por si.
      const col = new Map(), gr = []; for (const v of s.values()) { const k = v[0] + ',' + v[2]; if (!col.has(k)) col.set(k, []); col.get(k).push(v); }
      // Lista curta em que cada linha tem nome próprio e um número só (preço, custo, imposto...): cada linha é um fator.
      const naLinha = new Map(); for (const v of s.values()) { const k = v[0] + ',' + v[1]; naLinha.set(k, (naLinha.get(k) || 0) + 1); } const nomeEsq = v => { for (let k = v[2] - 1; k >= 0; k--) { const x = p.abas[v[0]].L[v[1]][k]; if (x && typeof x.v === 'string' && !x.f) return x.v.trim(); } return null; };
      const lista = g => { const ns = g.map(nomeEsq); return g.length <= 14 && g.every(v => naLinha.get(v[0] + ',' + v[1]) === 1) && !ns.includes(null) && new Set(ns).size === ns.length; };
      const lin = new Map(); for (const g of col.values()) if (lista(g)) g.forEach(v => gr.push([nomeEsq(v), [v]])); else if (g.length > 2) gr.push([titulo(p, g) + (g[0][0] !== i ? ' (' + p.abas[g[0][0]].nome + ')' : ''), g]); else g.forEach(v => { const k = v[0] + ',' + v[1]; if (!lin.has(k)) lin.set(k, []); lin.get(k).push(v); });
      for (const g of lin.values()) if (g.length > 2) gr.push([rotulo(p, g[0][0], g[0][1], g[0][2]), g]); else g.forEach(v => gr.push([rotulo(p, v[0], v[1], v[2]), [v]]));
      const fatores = gr.slice(0, 14).map(([nome, g]) => ({ nome, celulas: g }));
      const conta = fs => { const t = new Map(); fatores.forEach((f, k) => { if (fs[k] !== 1) f.celulas.forEach(v => t.set(F.chave(v[0], v[1], v[2]), v[3] * fs[k])); }); const z = new F.Calculo(p, 'tudo', t); let v; try { v = z.cel(i, l, c); } catch (e) { if (!(e instanceof F.Err) && !(e instanceof F.Nao)) throw e; return null; } return z.falhas || typeof v !== 'number' ? null : v; };
      return { nome: rotulo(p, i, l, c), onde: p.abas[i].nome + '!' + F.nome(l, c), pct: !!x.p, hoje: x.v, fatores, conta, origem: 'pelas fórmulas da planilha' };
    });
  }
  function titulo(p, g) { const L = p.abas[g[0][0]].L, c = g[0][2]; for (let l = Math.min(...g.map(v => v[1])) - 1; l >= 0; l--) { const q = (L[l] || [])[c]; if (q && typeof q.v === 'string') return q.v.trim(); } return 'Coluna ' + F.letras(c); }

  function deTabela(p, t) {
    if (t.cols.some(q => q.form > t.dados.length / 2)) return []; const L = t.a.L, rs = t.regras || [], num = t.cols.filter(q => q.numerica && !q.ehData && !q.id), val = (l, q) => { const x = L[l][q.c]; return x && typeof x.v === 'number' ? x.v : 0; };
    const alvos = rs.map(r => r.cols[r.cols.length - 1]), usadas = new Set(rs.flatMap(r => r.cols.slice(0, -1))), fim = [...new Set(alvos)].filter(q => !usadas.has(q));
    const data = t.cols.find(q => q.ehData), S = [];
    for (const f of fim.slice(0, 2)) {
      // Desce pelas regras até os números de partida.
      const ord = [], base = new Set(), anda = (q, n) => { if (n > 6) return; const r = rs.find(x => x.cols[x.cols.length - 1] === q); if (!r) { base.add(q); return; } r.cols.slice(0, -1).forEach(k => anda(k, n + 1)); if (!ord.includes(r)) ord.push(r); }; anda(f, 0); const fatores = [...base].slice(0, 14).map(q => ({ nome: q.titulo, q }));
      const dados = t.dados.map(l => fatores.map(k => val(l, k.q)));
      const conta = fs => { let s = 0; const m = new Map(); for (const v of dados) { fatores.forEach((k, j) => m.set(k.q, v[j] * fs[j])); for (const r of ord) { const a = r.cols.map(q => m.has(q) ? m.get(q) : 0); a[a.length - 1] = 0; m.set(r.cols[r.cols.length - 1], r.fo.f(a)); } s += m.get(f); } return s; };
      fatores.forEach(k => { k.hist = historico(t, k.q, data); }); S.push({ nome: 'Soma de ' + f.titulo, onde: t.a.nome, hoje: conta(fatores.map(() => 1)), fatores, conta, origem: 'pelas regras achadas: ' + ord.map(r => r.texto).join('; ') });
    }
    if (!S.length && num.length) {
      const q = num.slice().sort((a, b) => soma(b) - soma(a))[0], cat = t.cols.filter(k => k.txt > 3 && k.dist.size >= 2 && k.dist.size <= 40).sort((a, b) => a.dist.size - b.dist.size)[0]; function soma(k) { return t.dados.reduce((s, l) => s + Math.abs(val(l, k)), 0); }
      if (cat) { const g = new Map(); t.dados.forEach(l => { const k = L[l][cat.c]; const n = k && k.v !== null ? String(k.v) : '(vazio)'; g.set(n, (g.get(n) || 0) + val(l, q)); }); const fs = [...g].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])), top = fs.slice(0, 6), resto = fs.slice(6).reduce((s, x) => s + x[1], 0); S.push({ nome: 'Soma de ' + q.titulo, onde: t.a.nome, hoje: fs.reduce((s, x) => s + x[1], 0), fatores: top.map(([nome]) => ({ nome })), conta: v => resto + top.reduce((s, x, i) => s + x[1] * v[i], 0), origem: 'somando ' + q.titulo + ' por ' + cat.titulo }); }
    }
    return S;
  }
  // Quanto a média costuma mudar de um mês para o outro? Compara cada produto (ou cliente...) com ele mesmo, quando isso explica
  // o número: senão, uma mudança na mistura pareceria mudança de preço. E só aceita o que passa do dobro do acaso.
  function historico(t, q, data) {
    if (!data) return null; const L = t.a.L, R = []; let ult = 0, dia = 0; for (const l of t.dados) { const d = L[l][data.c], x = L[l][q.c]; if (!d || !x || typeof d.v !== 'number' || typeof x.v !== 'number' || d.v < 61) continue; const [a, b, c] = F.data(d.v), k = a * 12 + b; R.push([k, x.v, l]); if (k > ult) { ult = k; dia = c; } else if (k === ult) dia = Math.max(dia, c); }
    const D = dia < 25 ? R.filter(x => x[0] < ult) : R; if (D.length < 20) return null;   // mês que ainda não terminou não serve de comparação
    const chaveDe = k => l => { const x = L[l][k.c]; return x && x.v !== null ? A.chato(String(x.v)) : ''; }, espalho = f => { const g = new Map(); for (const [, v, l] of D) { const k = f(l); if (!g.has(k)) g.set(k, [0, 0, 0]); const o = g.get(k); o[0] += v; o[1]++; o[2] += v * v; } let s = 0; for (const o of g.values()) s += o[2] - o[0] * o[0] / o[1]; return s; };
    const tudo = espalho(() => ''), cat = t.cols.filter(k => k.txt > 3 && k.dist.size >= 2 && k.dist.size <= 40).map(k => [espalho(chaveDe(k)), k]).sort((x, y) => x[0] - y[0])[0], grupo = cat && cat[0] < tudo * .3 ? chaveDe(cat[1]) : () => '';
    const m = new Map(); for (const [k, v, l] of D) { if (!m.has(k)) m.set(k, new Map()); const g = m.get(k), c = grupo(l); if (!g.has(c)) g.set(c, [0, 0, 0]); const o = g.get(c); o[0] += v; o[1]++; o[2] += v * v; }
    let var_ = 0, gl = 0; for (const g of m.values()) for (const o of g.values()) { const u = o[0] / o[1]; if (o[1] > 1 && u > 0) { var_ += (o[2] - o[0] * u) / (u * u); gl += o[1] - 1; } } if (gl < 10) return null; const sd = Math.sqrt(Math.max(0, var_ / gl));
    const ks = [...m.keys()].sort((x, y) => x - y), v = [], ruido = []; for (let i = 1; i < ks.length; i++) { if (ks[i] !== ks[i - 1] + 1) continue; const p = m.get(ks[i - 1]), z = m.get(ks[i]); let s = 0, w = 0, e = 0; for (const [c, o] of p) { const r = z.get(c); if (!r || o[0] <= 0 || r[0] <= 0) continue; const k = Math.min(o[1], r[1]); s += k * Math.log(r[0] / r[1] / (o[0] / o[1])); w += k; e += k * k * (1 / o[1] + 1 / r[1]); } if (w >= 3) { v.push(Math.exp(s / w) - 1); ruido.push(.6745 * sd * Math.sqrt(e) / w); } }
    if (v.length < 6) return null; const sobe = v.filter(x => x > 0).length, tam = A.mediana(v.map(Math.abs)); return tam > .001 && tam > 2 * A.mediana(ruido) ? { chance: (sobe + 1) / (v.length + 2), tam, meses: v.length + 1 } : null;
  }

  /* ---------- Superposição de futuros ---------- */
  // Escolhe os fatores que mais mexem no resultado.
  function preparar(m) {
    const um = m.fatores.map(() => 1), base = m.conta(um); if (base === null || Math.abs(base - m.hoje) > 1e-6 * Math.max(1, Math.abs(m.hoje))) return { naoSei: 'Não consegui refazer este resultado com exatidão. Por isso não mostro cenários para ele.' };
    const f = m.fatores.map((x, i) => { const v = um.slice(), h = x.hist; v[i] = 1.1; const y = m.conta(v); return { nome: x.nome, i, efeito: y === null ? 0 : y - base, var: h ? Math.min(.9, h.tam) : PADRAO, chance: h ? h.chance : .5, hist: h || null, junto: false }; }).filter(x => Math.abs(x.efeito) > Math.abs(base) * 1e-9 + 1e-12).sort((a, b) => Math.abs(b.efeito) - Math.abs(a.efeito)).slice(0, MAX);
    return f.length ? { base, fatores: f } : { naoSei: 'Nenhum número do arquivo muda este resultado.' };
  }
  function futuros(m, prep) {
    const fs = prep.fatores, n = fs.length, r = new Q.Registro(n); let guia = -1;
    fs.forEach((f, i) => { if (f.junto && guia >= 0) { r.cnot(guia, i); f.preso = guia; return; } f.preso = -1; r.porta(i, Q.ry(2 * Math.asin(Math.sqrt(f.chance)))); if (f.junto) guia = i; });   // "andam juntos" = emaranhados: medir um define o outro
    const L = []; for (let z = 0; z < 1 << n; z++) { const p = r.re[z] * r.re[z] + r.im[z] * r.im[z]; if (p < 1e-12) continue; const v = m.fatores.map(() => 1); fs.forEach((f, i) => { v[f.i] = z >> i & 1 ? 1 + f.var : 1 - f.var; }); const y = m.conta(v); if (y === null) return { naoSei: 'Em um dos cenários a conta não tem resultado. Não mostro uma visão incompleta.' }; L.push({ z, p, v: y }); }
    L.sort((a, b) => a.v - b.v); const quantil = k => { let s = 0; for (const x of L) { s += x.p; if (s >= k - 1e-12) return x.v; } return L[L.length - 1].v; };
    const media = L.reduce((s, x) => s + x.p * x.v, 0), lado = (i, b) => { let s = 0, t = 0; for (const x of L) if ((x.z >> i & 1) === b) { s += x.p; t += x.p * x.v; } return s ? t / s : null; };
    return { reg: r, lista: L, media, p10: quantil(.1), p50: quantil(.5), p90: quantil(.9), pior: L[0], melhor: L[L.length - 1], acima: L.reduce((s, x) => s + (x.v > prep.base ? x.p : 0), 0), forca: fs.map((f, i) => { const a = lado(i, 1), b = lado(i, 0); return a === null || b === null ? 0 : a - b; }) };
  }
  // Olhar: mede os qubits um a um. Sobra um futuro só, sorteado com a chance certa.
  function olhar(fut, acaso) { const r = fut.reg.copia(); let z = 0; for (let i = 0; i < r.n; i++) z |= r.medir(i, acaso()).valor << i; return fut.lista.find(x => x.z === z) || fut.lista[0]; }
  return { modelos, preparar, futuros, olhar, historico };
})();
if (typeof module !== 'undefined') module.exports = Cenarios;
