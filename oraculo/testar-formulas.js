'use strict';
/* Compara o calculador com resultados gravados pelo Excel. Uso: node testar-formulas.js [detalhe] arquivo.xlsx ... */
const L = require('./leitor.js'), F = require('./formulas.js'), fs = require('fs'), path = require('path');
const BASE = path.join(__dirname, '../../0004_BAN_Office/'), detalhe = process.argv[2] === 'detalhe';
const arqs = process.argv.slice(detalhe ? 3 : 2); if (!arqs.length) arqs.push(BASE + 'gabarito/gabarito-excel.xlsx');
(async () => {
  let ruim = 0;
  for (const arq of arqs) {
    const t0 = Date.now(), p = await L.abrir(fs.readFileSync(arq), arq), c = new F.Calculo(p, 'gravado'), nao = {}, dif = []; let ok = 0, n = 0;
    p.abas.forEach((a, i) => a.L.forEach((r, l) => r.forEach((x, k) => {
      if (!x.f) return; n++; const pula = m => { nao[m] = (nao[m] || 0) + 1; };
      if (x.matriz) return pula('matriz'); if (F.VOLATEIS.test(x.f)) return pula('muda sozinha');
      let v; try { v = c.formula(x.f, i, l, k); } catch (e) { if (e instanceof F.Nao) return pula(e.message); if (!(e instanceof F.Err)) { console.log(x.f); throw e; } v = e; }
      const g = x.v, igual = v instanceof F.Err ? x.e && g === v.c : typeof v === 'number' && typeof g === 'number' ? Math.abs(v - g) <= 1e-9 * Math.max(1e-3, Math.abs(g)) : v === (g === null ? '' : g);
      if (igual) ok++; else dif.push(a.nome + '!' + F.nome(l, k) + ' =' + x.f + ' | aqui ' + (v instanceof F.Err ? v.c : JSON.stringify(v)) + ' | Excel ' + JSON.stringify(g));
    })));
    const fora = Object.values(nao).reduce((s, x) => s + x, 0); ruim += dif.length;
    console.log((dif.length ? 'FALHOU ' : 'OK     ') + path.basename(arq) + ': ' + ok + ' contas iguais às do Excel, ' + dif.length + ' diferentes, ' + fora + ' que ele não confere e avisa (' + n + ' fórmulas, ' + (Date.now() - t0) + ' ms)');
    if (dif.length) console.log(dif.slice(0, 50).join('\n')); if (detalhe) console.log(Object.entries(nao).sort((a, b) => b[1] - a[1]).slice(0, 40).map(x => x.join(': ')).join(' | '));
  }
  process.exit(ruim ? 1 : 0);
})();
