'use strict';
/* Cenários, texto corrido, leitura de CSV e o motor dos culpados. Cada caso tem a resposta certa escrita aqui. */
const A = require('./analise.js'), C = require('./cenarios.js'), L = require('./leitor.js'), F = require('./formulas.js'), K = require('./culpados.js');
let ruim = 0; const ok = (n, c, x) => { if (!c) ruim++; console.log((c ? 'OK     ' : 'FALHOU ') + n + (x === undefined ? '' : ' | ' + x)); }, perto = (a, b, t) => Math.abs(a - b) <= (t || 1e-9) * Math.max(1, Math.abs(b));
const cel = v => typeof v === 'string' && v[0] === '=' ? { v: null, f: v.slice(1) } : { v }, pasta = (...abas) => { const p = { nome: 'x', tipo: 'planilha', nomes: new Map(), avisos: [], abas: abas.map(([nome, L]) => ({ nome, L: L.map(r => { const s = []; r.forEach((v, c) => { if (v !== null) s[c] = cel(v); }); return s; }), colunas: Math.max(...L.map(r => r.length)) })) }; return p; };

// Cenários por fórmulas, contra a conta feita à mão
{
  const p = pasta(['DRE', [['Item', 'Valor'], ['Preço', 50], ['Quantidade', 200], ['Custo unitário', 30], ['Fixos', 2500], ['Receita', '=B2*B3'], ['Custo', '=B4*B3'], ['Lucro', '=B6-B7-B5']]]), a = A.analisar(p), ms = C.modelos(p, a), m = ms[0], q = C.preparar(m);
  ok('cenários: acha o resultado final e os quatro números de partida', m.nome.startsWith('Lucro') && m.hoje === 1500 && q.fatores.length === 4, m.nome + ' = ' + m.hoje + '; ' + q.fatores.map(f => f.nome).join(', '));
  const f = C.futuros(m, q); let certo = 0; for (const x of f.lista) { const v = {}; q.fatores.forEach((k, i) => { v[k.nome.split(' (')[0]] = x.z >> i & 1 ? 1.1 : .9; }); if (perto(x.v, 50 * v['Preço'] * 200 * v['Quantidade'] - 30 * v['Custo unitário'] * 200 * v['Quantidade'] - 2500 * v['Fixos'])) certo++; }
  ok('cenários: os 16 futuros batem com a conta feita à mão', f.lista.length === 16 && certo === 16, certo + '/16'); ok('cenários: as chances somam 100%', perto(f.lista.reduce((s, x) => s + x.p, 0), 1));
  q.fatores[0].chance = .8; const g = C.futuros(m, q); let sobe = 0; const N = 20000; for (let i = 0; i < N; i++) if (C.olhar(g, Math.random).z & 1) sobe++; ok('cenários: olhando 20 mil vezes, a chance de 80% aparece', Math.abs(sobe / N - .8) < .015, (sobe / N * 100).toFixed(1) + '%');
  q.fatores[0].junto = q.fatores[2].junto = true; const h = C.futuros(m, q); ok('cenários: fatores emaranhados sobem e descem sempre juntos', h.lista.length === 8 && h.lista.every(x => (x.z & 1) === (x.z >> 2 & 1)));
}
{   // tabela sem fórmulas, com histórico
  const L0 = [['Data', 'Produto', 'Qtd', 'Preço', 'Total']]; let k = 5; const r = () => (k = k * 16807 % 2147483647) / 2147483647; for (let m = 0; m < 14; m++) for (let d = 1; d < 29; d += 3) { const q = 5 + Math.floor(r() * 30), pr = +(20 * Math.pow(1.03, m) + r()).toFixed(2); L0.push([F.serial(2025, 1 + m, d), 'P' + Math.floor(r() * 4), q, pr, +(q * pr).toFixed(2)]); }
  const p = pasta(['Vendas', L0]); p.abas[0].L.forEach((x, i) => { if (i) x[0].d = true; }); const a = A.analisar(p), m = C.modelos(p, a)[0], q = C.preparar(m), pr = q.fatores.find(f => f.nome === 'Preço');
  ok('cenários: numa tabela, usa a regra achada', m.nome === 'Soma de Total' && perto(m.hoje, L0.slice(1).reduce((s, x) => s + x[2] * x[3], 0)), m.origem); ok('cenários: a chance de o preço subir vem dos meses do arquivo', pr.hist && pr.chance > .85 && Math.abs(pr.var - .03) < .015, pr.hist && Math.round(pr.chance * 100) + '% e ' + (pr.var * 100).toFixed(1) + '% em ' + pr.hist.meses + ' meses');
}
ok('cenários: conta que ele não sabe refazer vira "não sei"', (() => { const p = pasta(['A', [['x', 2], ['y', 3], ['z', '=B1*B2'], ['w', '=FUNCAOX(B3)+B1']]]); p.abas[0].L[3][1].v = 5; const a = A.analisar(p); return C.modelos(p, a).filter(m => m.onde === 'A!B4').every(m => C.preparar(m).naoSei); })());

// Culpados: o motor contra a força bruta, em redes sorteadas
{ let n = 0, bom = 0, s = 3, emp = 0, empBom = 0; const r = () => (s = s * 48271 % 2147483647) / 2147483647; for (let t = 0; t < 500; t++) { const q = 3 + Math.floor(r() * 6), cs = [], w = Array.from({ length: q }, () => .4 + r()); for (let i = 0; i < 2 + r() * 3; i++) { let m = 0; while (K.bits(m) < 3) m |= 1 << Math.floor(r() * q); cs.push({ m, ok: r() < .5 }); } const j = K.julgar(q, cs, w); if (j.empatados.length > 1) { emp++; if (j.concorda) empBom++; } else { n++; if (j.concorda) bom++; } } ok('culpados: em redes sorteadas, o motor quântico acha a melhor explicação em pelo menos 95%', bom >= n * .95, bom + '/' + n + ' com folga (se discordarem, o Oráculo não acusa ninguém); ' + empBom + '/' + emp + ' nos quase empates, em que o Oráculo responde "não sei"'); }

// Texto
const T = s => A.analisarTexto({ nome: 't', texto: s, avisos: [] }).achados;
{ const a = T('Orçamento\nPintura: R$ 1.200,00\nElétrica: R$ 800,50\nTotal: R$ 2.100,50\n\n3 x 15 = 45\n12 + 7 - 4 = 16\n10% de desconto'); ok('texto: total de lista errado e conta errada', a.length === 2 && a.some(h => h.tipo === 'totalTexto' && /2\.000,5/.test(h.prova[0])) && a.some(h => h.tipo === 'contaTexto' && /15\./.test(h.prova[1])), a.map(h => h.nome + ' ' + h.titulo).join('; ')); }
ok('texto: contas certas não geram alarme', T('Aluguel: 1.500,00\nLuz: 230,10\nTotal: 1.730,10\n2 x 3 + 4 = 10\n10 / 4 = 2,5\nParte A: 40%\nParte B: 60%\nTotal: 100%\nReunião em 28/02/2026 às 10:30\nTelefone: 11 98765-4321').length === 0, JSON.stringify(T('Aluguel: 1.500,00\nLuz: 230,10\nTotal: 1.730,10\n2 x 3 + 4 = 10\n10 / 4 = 2,5\nParte A: 40%\nParte B: 60%\nTotal: 100%\nReunião em 28/02/2026 às 10:30\nTelefone: 11 98765-4321').map(h => h.prova)));
{ const a = T('Prazo de entrega: 30 dias\nMulta: 2%\nAssinado em 31/02/2026\nPrazo de entrega: 45 dias\nCPF 111.444.777-35 e CPF 111.444.777-36'); ok('texto: contradição, data que não existe e CPF inválido', a.length === 3 && ['contradicao', 'dataRuim', 'documento'].every(k => a.some(h => h.tipo === k)), a.map(h => h.titulo).join('; ')); }

// CSV: decide ponto e vírgula por coluna
const V = (s, l, c) => { const x = L.csv(s, 'x').abas[0].L[l][c]; return x && x.v; };
ok('CSV: brasileiro, americano e código com zero à esquerda', V('a;b\n1.234,56;007\n2,5;010', 1, 0) === 1234.56 && V('a;b\n1.234,56;007\n2,5;010', 1, 1) === '007' && V('a,b\n"1,234.56",3\n2.5,4', 1, 0) === 1234.56);
ok('CSV: datas brasileiras, com hora e ISO', V('d;x\n25/12/2026;1\n01/02/2026;1', 2, 0) === F.serial(2026, 2, 1) && V('d;x\n2026-12-25;1\n2026-01-02;1', 1, 0) === F.serial(2026, 12, 25) && V('d;x\n25/12/2026 12:00;1\n1/1/2026;2', 1, 0) === F.serial(2026, 12, 25) + .5);
ok('CSV: data que não existe fica como texto e é apontada', (() => { const p = L.csv('Data;Valor;Nome\n' + Array.from({ length: 12 }, (_, i) => (i === 4 ? '31/02/2026' : (i + 1) + '/03/2026') + ';' + (i + 3) + ';x').join('\n'), 'x'); return A.analisar(p).achados.some(h => h.tipo === 'dataRuim' && h.l === 5); })());

// Planilha: círculo, erro na origem, camadas
{ const a = A.analisar(pasta(['A', [['x', '=B2+1'], ['y', '=B1*2'], ['z', 3]]])).achados; ok('círculo: a conta que depende dela mesma', a.some(h => h.tipo === 'circulo'), a.map(h => h.titulo + ' ' + h.nome).join('; ')); }
{ const a = A.analisar(pasta(['A', [['x', 0], ['y', '=10/B1'], ['z', '=B2+1'], ['w', '=B3*2']]])).achados; ok('erro: aponta só a origem e conta as contaminadas', a.length === 1 && a[0].nome === 'B2' && /outras 2/.test(a[0].prova.join()), a.map(h => h.nome + ' ' + h.prova.join(' / ')).join('; ')); }
{ // A soma ignora o número em texto. Consertado, o total escrito ao lado deixa de bater.
  const Ls = [['Nota', 'Cliente', 'Valor']]; for (let i = 0; i < 25; i++) Ls.push([700 + i, 'C' + i % 5, 100 + i]); Ls[8][2] = '107,00'; const s = Ls.slice(1).reduce((t, r) => t + (typeof r[2] === 'number' ? r[2] : 0), 0); Ls.push(['Total', null, s]);
  const c = A.camadas(pasta(['A', Ls])); ok('camadas: consertar um erro revela o que ele escondia', c[0].achados.length === 1 && c[0].achados[0].tipo === 'textoNumero' && c.length > 1 && c[1].achados.some(h => h.tipo === 'total' && h.conserto.v === s + 107), c.map(r => r.achados.map(h => h.titulo).join('+')).join(' → ')); }
{ // Soma em outra aba que não acompanhou a tabela; e o caso certo, em que duas somas dividem a tabela.
  const T = [['Item', 'Valor']]; for (let i = 0; i < 20; i++) T.push(['i' + i, 10 + i]); const S = (a, b) => T.slice(a - 1, b).reduce((t, r) => t + r[1], 0), acha = (...f) => { const p = pasta(['R', f.map(([a, b]) => ['Soma', '=SUM(T!B' + a + ':B' + b + ')'])], ['T', T]); f.forEach(([a, b], k) => { p.abas[0].L[k][1].v = S(a, b); }); return A.analisar(p).achados.filter(h => h.tipo === 'somaIncompleta'); };
  const a = acha([2, 16]); ok('soma em outra aba que para antes do fim', a.length === 1 && a[0].conserto.f === 'SUM(T!B2:B21)' && /seria 390/.test(a[0].prova[2]), a.map(h => h.prova.join(' / ')).join()); ok('soma inteira, ou dividida em duas, não gera alarme', !acha([2, 21]).length && !acha([2, 16], [17, 21]).length && !acha([2, 6]).length); }
{ // Semana do ano: respostas da documentação da Microsoft (9/3/2012) e do calendário ISO
  const p = pasta(['A', [[F.serial(2012, 3, 9), F.serial(2021, 1, 3), F.serial(2020, 12, 31)], [5, 9, 2], ['a', 'b', 'a']]]), c = new F.Calculo(p), f = x => c.formula(x, 0, 5, 5), v = ['WEEKNUM(A1)', 'WEEKNUM(A1,2)', 'WEEKNUM(B1,21)', 'WEEKNUM(C1,21)', 'MAXIFS(A2:C2,A3:C3,"a")', 'MINIFS(A2:C2,A3:C3,"a")', 'MAXIFS(A2:C2,A3:C3,"z")'].map(f); ok('NÚM.SEMANA, MÁXIMOSES e MÍNIMOSES', v.join() === '10,11,53,53,5,2,0', v.join()); }
console.log(ruim ? 'FALHOU ' + ruim : 'TUDO CERTO'); process.exit(ruim ? 1 : 0);
