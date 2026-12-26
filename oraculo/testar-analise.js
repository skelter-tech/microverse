'use strict';
/* Planta erros conhecidos em planilhas fictícias e mede: quantos achou, quantos alarmes falsos deu, e se acertou o culpado e o valor.
   Uso: node testar-analise.js [semente inicial] [quantas] [detalhe] */
const A = require('./analise.js'), F = require('./formulas.js'), L = require('./leitor.js');
const ini = +process.argv[2] || 1, N = +process.argv[3] || 120, detalhe = process.argv[4] === 'detalhe';
function acaso(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const PRODUTOS = ['Pilha AA', 'Pilha AAA', 'Bateria 9V', 'Carregador', 'Lanterna', 'Cabo USB', 'Adaptador', 'Suporte', 'Filtro de linha', 'Lâmpada', 'Extensão', 'Tomada'], PESSOAS = ['Ana Prado', 'Bruno Lima', 'Carla Nunes', 'Davi Rocha', 'Elisa Moraes', 'Fábio Teles'];
const r2 = x => +(Math.round(+(x * 100).toPrecision(15)) / 100).toFixed(2);

function modelo(r) {
  const k = Math.floor(r() * 5), n = 30 + Math.floor(r() * 170), L = []; let cab, conta, form, soma;
  const cat = PRODUTOS.slice(0, 5 + Math.floor(r() * 7)).map(p => [p, r2(3 + r() * 180)]), taxas = [0, .05, .1, .15], int = (a, b) => a + Math.floor(r() * (b - a + 1));
  for (let i = 0; i < n; i++) {
    const p = cat[Math.floor(r() * cat.length)], d = 46000 + int(0, 300), v = PESSOAS[Math.floor(r() * PESSOAS.length)];
    if (k === 0) { cab = ['Pedido', 'Data', 'Vendedor', 'Produto', 'Qtd', 'Preço', 'Bruto', 'Desconto', 'Total']; const q = int(2, 60), b = r2(q * p[1]), de = r() < .4 ? 0 : r2(b * r() * .2); L.push([1000 + i, d, v, p[0], q, p[1], b, de, r2(b - de)]); form = { 6: 'E#*F#', 8: 'G#-H#' }; soma = [4, 6, 7, 8]; conta = [4, 5, 6, 7, 8]; }
    if (k === 1) { cab = ['Nota', 'Emissão', 'Produto', 'Líquido', 'Imposto', 'Frete', 'Valor da nota']; const a = r2(50 + r() * 4000), b = r2(a * (.08 + r() * .1)), c = r2(5 + r() * 90); L.push([5000 + i, d, p[0], a, b, c, r2(a + b + c)]); form = { 6: 'D#+E#+F#' }; soma = [3, 4, 5, 6]; conta = [3, 4, 5, 6]; }
    if (k === 2) { cab = ['Produto', 'Dia', 'Estoque inicial', 'Entradas', 'Saídas', 'Estoque final']; const a = int(20, 900), b = int(1, 300), c = int(1, 200); L.push([p[0], d, a, b, c, a + b - c]); form = { 5: 'C#+D#-E#' }; soma = [3, 4]; conta = [2, 3, 4, 5]; }
    if (k === 3) { cab = ['Matrícula', 'Nome', 'Horas', 'Valor hora', 'Salário', 'Adicional', 'Bruto']; const h = int(60, 220), w = r2(12 + r() * 60), s = r2(h * w), ad = r2(20 + r() * 500); L.push([200 + i, v, h, w, s, ad, r2(s + ad)]); form = { 4: 'C#*D#', 6: 'E#+F#' }; soma = [2, 4, 5, 6]; conta = [2, 3, 4, 5, 6]; }
    if (k === 4) { cab = ['Item', 'Produto', 'Qtd', 'Preço', 'Desc %', 'Total']; const q = int(2, 40), t = taxas[Math.floor(r() * 4)]; L.push([i + 1, p[0], q, p[1], t, r2(q * p[1] * (1 - t))]); form = { 5: 'ROUND(C#*D#*(1-E#),2)' }; soma = [2, 5]; conta = [2, 3, 4, 5]; }
  }
  return { k, cab, L, form, soma, conta, total: r() < .6 };
}
function pasta(m, comForm) {
  const a = { nome: 'Dados', L: [], colunas: m.cab.length }, p = { nome: 'x', tipo: 'planilha', abas: [a], nomes: new Map(), avisos: [] }; a.L.push(m.cab.map(v => ({ v })));
  m.L.forEach((r, i) => a.L.push(r.map((v, c) => { const x = { v }; if (/data|dia|emiss/i.test(m.cab[c])) x.d = true; if (/%/.test(m.cab[c])) x.p = true; if (comForm && m.form[c]) x.f = m.form[c].replace(/#/g, i + 2); return x; })));
  if (m.total) { const r = m.cab.map((_, c) => c === 0 ? { v: 'Total' } : m.soma.includes(c) ? { v: r2(m.L.reduce((s, q) => s + q[c], 0)) } : undefined); if (comForm) m.soma.forEach(c => { r[c].f = 'SUM(' + F.nome(1, c) + ':' + F.nome(m.L.length, c) + ')'; }); r.forEach((x, c) => { if (!x) delete r[c]; }); a.L.push(r); }
  if (comForm) p.abas[0].L.forEach((r, l) => r.forEach((x, c) => { if (x && x.f) x.v = null; }));
  if (comForm) { const k = new F.Calculo(p, 'tudo'), s = []; a.L.forEach((r, l) => r.forEach((x, c) => { if (x && x.f) s.push([x, k.cel(0, l, c)]); })); s.forEach(([x, v]) => { x.v = v; }); }
  return p;
}
function estraga(v, r) {   // um erro de digitação de verdade
  for (let t = 0; t < 60; t++) {
    const c = String(v), dec = (c.split('.')[1] || '').length, s = c.replace('.', ''), i = Math.floor(r() * s.length), op = Math.floor(r() * 4); let q = s;
    if (op === 0) q = s.slice(0, i) + Math.floor(r() * 10) + s.slice(i + 1); if (op === 1 && i + 1 < s.length) q = s.slice(0, i) + s[i + 1] + s[i] + s.slice(i + 2); if (op === 2 && s.length > 2) q = s.slice(0, i) + s.slice(i + 1); let n = +q / Math.pow(10, dec); if (op === 3) n = dec ? r2(v * 10) : v * 10;
    if (n > 0 && Math.abs(n - v) > Math.max(.02, v * .004) && isFinite(n)) return n;
  }
  return v + 1;
}
const placar = { conta: [0, 0], culpado: [0, 0], naoSei: 0, valor: [0, 0], errouCulpado: 0, texto: [0, 0], total: [0, 0], grafia: [0, 0], linha: [0, 0], fixo: [0, 0], padrao: [0, 0], velho: [0, 0], soma: [0, 0], limpas: 0, falsas: 0, falsosProvados: 0, falsosSuspeitos: 0, quantico: [0, 0], consertoRuim: 0, consertos: 0 }, notas = [];
const t0 = Date.now(), pt = (k, ok, s) => { placar[k][1]++; if (ok) placar[k][0]++; else if (detalhe) notas.push(k + ' perdido: semente ' + s); };
for (let s = ini; s < ini + N; s++) {
  for (const comForm of [false, true]) {
    const r = acaso(s * 7919 + (comForm ? 1 : 0)), m = modelo(r), limpa = A.analisar(pasta(m, comForm)); placar.limpas++; if (limpa.achados.length) { placar.falsas++; if (detalhe) limpa.achados.slice(0, 3).forEach(h => notas.push('ALARME FALSO semente ' + s + ' ' + comForm + ' modelo ' + m.k + ': ' + h.titulo + ' ' + h.nome + ' ' + h.prova.join(' / '))); }
    const p = pasta(m, comForm), LL = p.abas[0].L, usadas = new Set(), linha = () => { let l; do l = 1 + Math.floor(r() * m.L.length); while (usadas.has(l)); usadas.add(l); return l; }, esp = new Map(), poe = (l, c, tipo, certo, aux) => esp.set(l + ',' + c, { tipo, certo, aux });
    if (!comForm) {
      const qtd = Math.max(1, Math.floor(m.L.length * .02));
      for (let i = 0; i < qtd; i++) { const l = linha(), c = m.conta[Math.floor(r() * m.conta.length)], v = LL[l][c].v; if (!v) { usadas.delete(l); continue; } LL[l][c].v = estraga(v, r); if (m.cab[c] === 'Desc %') LL[l][c].v = [.05, .1, .15, 0].find(x => x !== v); poe(l, c, 'conta', v); }
      { const l = linha(), c = m.conta[Math.floor(r() * m.conta.length)], v = LL[l][c].v; if (!LL[l][c].p) { LL[l][c] = { v: v.toFixed(Number.isInteger(v) ? 0 : 2).replace('.', ',') }; poe(l, c, 'texto', v); } }
      { const l = linha(), c = m.cab.findIndex(x => /Produto|Nome/.test(x)), v = LL[l][c].v; LL[l][c].v = r() < .5 ? v.toUpperCase() : v + ' '; poe(l, c, 'grafia', v); }
      { const l = linha(); LL.splice(l + 1, 0, LL[l].map(x => x && Object.assign({}, x))); const e2 = new Map(); for (const [k, v] of esp) { const [a, b] = k.split(',').map(Number); e2.set((a > l ? a + 1 : a) + ',' + b, v); } esp.clear(); e2.forEach((v, k) => esp.set(k, v)); poe(l + 1, 0, 'linha'); m.dup = l + 1; }
    } else {
      const cs = Object.keys(m.form).map(Number), c = cs[Math.floor(r() * cs.length)];
      { const l = linha(), x = LL[l][c], v = x.v; delete x.f; x.v = r2(v * 1.1 + 1); poe(l, c, 'fixo', v); }
      { let l = linha(); if (l === 1) l = linha(); const x = LL[l][c], q = F.nome(l, c - 1), o = x.f; x.f = x.f.replace(new RegExp(q + '(?!\\d)'), F.nome(l - 1, c - 1)); x.v = new F.Calculo(p, 'gravado').formula(x.f, 0, l, c); if (x.f !== o) poe(l, c, 'padrao', o); }
      { const l = linha(), x = LL[l][c]; x.v = r2(x.v + 7.5); poe(l, c, 'velho'); }
      if (m.total) { const l = LL.length - 1, k = m.soma[0]; LL[l][k].f = 'SUM(' + F.nome(1, k) + ':' + F.nome(l - 3, k) + ')'; poe(l, k, 'soma'); const z = new F.Calculo(p, 'gravado'); m.soma.forEach(q => { LL[l][q].v = z.formula(LL[l][q].f, 0, l, q); }); }
    }
    const R = A.analisar(p), vistos = new Set();
    for (const h of R.achados) {
      const k = h.l + ',' + h.c, e = esp.get(k), nal = [...esp].find(([q, v]) => +q.split(',')[0] === h.l && v.tipo === 'conta'); if (h.quantico) { placar.quantico[1]++; if (h.quantico.concorda) placar.quantico[0]++; }
      if (h.conserto && h.grau === 'provado' && 'v' in h.conserto && !h.conserto.f) { placar.consertos++; const bom = h.tipo === 'naoRecalculada' ? Math.abs(new F.Calculo(p, 'gravado').formula(LL[h.l][h.c].f, 0, h.l, h.c) - h.conserto.v) < 1e-9 : e ? ( Math.abs(h.conserto.v - e.certo) < 1e-6) : h.tipo === 'total'; if (!bom) { placar.consertoRuim++; notas.push('CONSERTO ERRADO semente ' + s + ' ' + h.nome + ' ' + h.titulo + ' ' + h.prova.join(' / ')); } }
      if (e) { vistos.add(k); continue; } if (nal && h.tipo === 'conta') continue; if (h.tipo === 'linhaRepetida' || h.tipo === 'chaveRepetida') { if (h.l === m.dup) continue; } if (h.tipo === 'grafia' && (h.outras || []).some(l => esp.has(l + ',' + h.c))) continue;
      // A linha copiada carrega o mesmo erro da original; o total escrito à mão muda com a linha a mais.
      if (m.dup && (h.l === m.dup || h.l === m.dup - 1) && h.tipo !== 'total') continue; if (h.tipo === 'total' && !comForm) continue;
      if (comForm && h.tipo === 'naoRecalculada' && h.l === LL.length - 1) continue; if (comForm && h.tipo === 'naoRecalculada' && [...esp.keys()].some(q => +q.split(',')[0] === h.l)) continue;
      if (h.tipo === 'foraDoComum') { placar.falsosSuspeitos++; if (detalhe) notas.push('suspeito a mais: semente ' + s + ' ' + h.titulo + ' ' + h.prova[0]); continue; }
      placar[h.grau === 'provado' ? 'falsosProvados' : 'falsosSuspeitos']++; if (detalhe || h.grau === 'provado') notas.push('A MAIS (' + h.grau + ') semente ' + s + ' form ' + comForm + ' modelo ' + m.k + ': ' + h.titulo + ' ' + h.nome + ' ' + h.prova.join(' / '));
    }
    for (const [k, e] of esp) {
      const [l, c] = k.split(',').map(Number), h = R.achados.find(q => q.l === l && q.c === c), naLinha = R.achados.find(q => q.l === l && q.tipo === 'conta');
      if (e.tipo === 'conta') { pt('conta', h || naLinha, s); const q = naLinha; if (q) { if (q.conserto || 'provavel' in q) { pt('culpado', q.c === c, s); if (q.c === c) { if (q.conserto) pt('valor', Math.abs(q.conserto.v - e.certo) < 1e-6, s); } else { placar.errouCulpado++; notas.push('CULPADO ERRADO semente ' + s + ' certo ' + F.nome(l, c) + ' = ' + e.certo + ' | ' + q.nome + ' ' + q.prova.join(' / ')); } } else { placar.naoSei++; if (q.duvida.length && !q.duvida.some(d => d.c === c) && detalhe) notas.push('dúvida sem o culpado: semente ' + s + ' certo ' + F.nome(l, c) + ' = ' + e.certo + ' (está ' + LL[l][c].v + ') ' + q.prova.join(' / ')); } } }
      else pt(e.tipo, e.tipo === 'grafia' ? R.achados.some(q => q.tipo === 'grafia' && q.c === c) : !!h, s);
    }
  }
}
const pc = ([a, b]) => a + '/' + b + (b ? ' (' + (a / b * 100).toFixed(1) + '%)' : '');
if (process.argv[4] === 'json') console.log(JSON.stringify(placar)); else {
  console.log((placar.falsosProvados || placar.consertoRuim || placar.falsas || placar.quantico[0] !== placar.quantico[1] ? 'FALHOU ' : 'OK     ') + N * 2 + ' planilhas, ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  console.log('Planilhas sem erro que geraram alarme: ' + placar.falsas + '/' + placar.limpas + '\nLinhas com conta errada achadas: ' + pc(placar.conta) + '\n  apontou um culpado e acertou: ' + pc(placar.culpado) + ', valor certo: ' + pc(placar.valor) + '; disse "não sei": ' + placar.naoSei);
  console.log('Número como texto: ' + pc(placar.texto) + ' | nome escrito diferente: ' + pc(placar.grafia) + ' | linha repetida: ' + pc(placar.linha) + '\nNúmero no lugar de fórmula: ' + pc(placar.fixo) + ' | fórmula diferente: ' + pc(placar.padrao) + ' | resultado velho: ' + pc(placar.velho) + ' | soma incompleta: ' + pc(placar.soma));
  console.log('"Provado" sem erro plantado: ' + placar.falsosProvados + ' | "suspeito" a mais: ' + placar.falsosSuspeitos + ' | consertos errados: ' + placar.consertoRuim + '/' + placar.consertos + '\nMotor quântico igual à conferência exata: ' + pc(placar.quantico)); if (notas.length) console.log(notas.slice(0, 25).map(x => x.slice(0, 420)).join('\n'));
}
