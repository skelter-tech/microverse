'use strict';
/* Um robô joga e confere as regras. Rodar: node testar.js
   As partes não dependem uma da outra e rodam ao mesmo tempo; uma só: node testar.js pilha1 */
const PARTES = ['pilha1', 'pilha2', 'pilha3', 'pilha4', 'pilha5', 'pilha6', 'pessoa', 'regras'], parte = process.argv[2];
if (!parte) {
  let ruins = 0, faltam = PARTES.length + 1, fila = PARTES.map(p => [__filename, p]).concat([[require('path').join(__dirname, 'testar-quantico.js')]]);
  const proximo = () => { const a = fila.shift(); if (a) require('child_process').execFile(process.execPath, a, (e, saida) => {
    process.stdout.write(saida); if (e) ruins++;
    if (!--faltam) { console.log(ruins ? ruins + ' PARTE(S) COM FALHA' : 'TUDO CERTO'); process.exit(ruins); } proximo();
  }); };
  for (let i = 0; i < 3; i++) proximo();
  return;
}
const M = require('./mundo.js'), Robo = require('./robo.js'), F = M.FASE, MUNDOS = 200;
let falhas = 0;
const conferir = (nome, ok, extra) => { if (!ok) falhas++; console.log((ok ? 'OK     ' : 'FALHOU ') + nome + (extra ? ' | ' + extra : '')); };

if (parte.startsWith('pilha')) {
  const nivel = +parte.slice(5), erros = {}, conta = {}; let certos = 0, passos = 0, pior = 0;
  for (let s = 1; s <= MUNDOS; s++) {
    const m = M.criar(s, nivel), robo = Robo.criar(); let g = 0;
    while (m.fase !== F.FIM && g++ < 60 * 240) { M.passo(m, robo(m)); for (const e of m.eventos.splice(0)) conta[e.tipo] = (conta[e.tipo] || 0) + 1; }
    if (m.fase === F.FIM) { certos++; passos += g; pior = Math.max(pior, g); } else { const k = 'fase ' + m.fase; (erros[k] = erros[k] || []).push(s); }
  }
  conferir('pilha ' + nivel + ': ' + MUNDOS + ' mundos sorteados podem ser vencidos seguindo o GPS', certos === MUNDOS, certos + '/' + MUNDOS + ', média ' + Math.round(passos / certos / 60) + ' s, pior ' + Math.round(pior / 60) + ' s ' + (certos < MUNDOS ? JSON.stringify(erros) : ''));
  if (process.argv[3]) console.log(conta);
}

// Uma pessoa não é um robô: reage 0,3 s depois, treme a mão, demora a olhar e às vezes solta o botão antes da hora.
if (parte === 'pessoa') for (let nivel = 1; nivel <= 6; nivel++) {
  let certos = 0; const tempos = [], presos = [];
  for (let s = 1; s <= 40; s++) {
    const m = M.criar(s, nivel), robo = Robo.criar(), r = M.sorteador(s * 31 + nivel), fila = []; let g = 0, tx = 0, ty = 0, olhos = 0;
    while (m.fase !== F.FIM && g++ < 60 * 300) {
      const c = Object.assign({}, robo(m)); if (g % 12 === 0) { tx = (r() - .5) * .9; ty = (r() - .5) * .9; }
      if (!c.volta) { c.x = M.limita((c.x || 0) * .9 + tx, -1, 1); c.y = M.limita((c.y || 0) * .9 + ty, -1, 1); }
      if (c.olhar) { c.olhar = ++olhos > 50; if (c.olhar) olhos = 0; }
      fila.push(c); M.passo(m, fila.length > 18 ? fila.shift() : {}); m.eventos.length = 0;
    }
    if (m.fase === F.FIM) { certos++; tempos.push(g / 60); } else presos.push(s + ':f' + m.fase);
  }
  tempos.sort((a, b) => a - b);
  conferir('pilha ' + nivel + ' com um piloto desajeitado', certos >= 38, certos + '/40, do meio ' + Math.round(tempos[tempos.length >> 1]) + ' s, mais lento ' + Math.round(tempos[tempos.length - 1]) + ' s ' + presos.join(' '));
}

if (parte === 'regras') {
const voar = (m, alvo, fim, opc, max) => { let g = 0; while (!fim() && g++ < (max || 3000)) M.passo(m, Object.assign(M.mirar(m.nave, alvo), opc || {})); return fim(); };
// Sem o eco não pode dar: tenta correr de um sino ao outro no turbo.
{
  let venceu = 0, menor = 1e9;
  for (let s = 1; s <= 200; s++) for (const nivel of [1, 4, 5]) {
    const m = M.criar(s, nivel); m.fase = F.SINOS; m.fusiveis.forEach(f => f.pego = true);
    Object.assign(m.nave, { x: m.sinos[0].x * .6, y: m.sinos[0].y * .6, z: 1440, v: 130 }); M.passo(m, { olhar: nivel === 5 });
    const a = m.sinos[0], b = m.sinos[1];
    voar(m, a, () => a.toques.length > 0, { turbo: true }, 900);
    const t = m.tick;
    voar(m, b, () => b.toques.length > 0 || m.fase > F.SINOS, { turbo: true }, 2400);
    if (b.toques.length) menor = Math.min(menor, m.tick - t);
    if (m.fase > F.SINOS) venceu++;
  }
  conferir('sem o eco, ninguém toca os sinos juntos correndo no turbo', venceu === 0, 'mais rápido: ' + (menor / 60).toFixed(1) + ' s, permitido: 1,5 s');
}
// Voltar no tempo devolve exatamente o passado, e o eco repete exatamente o que foi feito.
{
  const m = M.criar(9, 1), r = M.sorteador(77), rastro = [];
  for (let i = 0; i < 900; i++) { rastro[m.tick] = JSON.stringify(m.nave); M.passo(m, { x: r() * 2 - 1, y: r() * 2 - 1, turbo: r() > .7 }); }
  const frente = m.tick; let igual = true;
  for (let i = 0; i < 100; i++) { M.passo(m, { volta: true }); if (rastro[m.tick] !== JSON.stringify(m.nave)) igual = false; }
  conferir('voltar no tempo devolve a nave ao ponto exato', igual && frente - m.tick === 300);
  M.passo(m, {}); let eco = true;
  for (let i = 0; i < 280; i++) { if (JSON.stringify(M.ondeEsta(m.ecos[0], m.tick)) !== rastro[m.tick]) eco = false; M.passo(m, { x: -1 }); }
  conferir('o eco repete o caminho original', eco && m.ecos.length === 1);
  for (let i = 0; i < 1000; i++) M.passo(m, { volta: true });
  conferir('a volta para no limite de 12 s', m.frente - m.tick === M.VOLTA_MAX, (m.frente - m.tick) / 60 + ' s');
}
// Voltar desfaz a medição; olhar de novo sorteia de novo; o que está na mão não muda.
{
  let desfez = 0, trocou = 0, N = 400;
  for (let s = 1; s <= N; s++) {
    const m = M.criar(s, 2); for (let i = 0; i < 20; i++) M.passo(m, {});
    M.passo(m, { olhar: true }); const lado = m.fusiveis[0].def; for (let i = 0; i < 60; i++) M.passo(m, {});
    for (let i = 0; i < 25; i++) M.passo(m, { volta: true }); M.passo(m, {}); if (lado !== null && m.fusiveis[0].def === null) desfez++;
    M.passo(m, { olhar: true }); if (m.fusiveis[0].def !== lado) trocou++;
  }
  conferir('voltar no tempo desfaz a medição, e olhar de novo pode dar outro resultado', desfez === N && trocou > N * .3 && trocou < N * .6, 'mudou em ' + Math.round(trocou / N * 100) + '% das vezes');
  let coerente = 0, casos = 0;
  for (let s = 1; s <= 100; s++) {
    const m = M.criar(s, 3), robo = Robo.criar(); let g = 0; while (!m.fusiveis[0].pego && g++ < 3000) M.passo(m, robo(m));
    const antes = m.fusiveis.map(f => f.def); for (let i = 0; i < 200; i++) M.passo(m, { volta: true }); M.passo(m, {}); casos++;
    if (m.fusiveis.every((f, i) => f.def === antes[i])) coerente++;
  }
  conferir('emaranhados: com um fusível na nave, os outros continuam combinando mesmo depois de voltar', coerente === casos, coerente + '/' + casos);
}
// As medições do jogo obedecem às chances mostradas.
{
  let certo = 0, prev = 0, total = 0; for (let s = 1; s <= 6000; s++) { const m = M.criar(s, 2); for (let i = 0; i < 3; i++) { M.passo(m, { olhar: true }); m.nave.z = 330; } certo += m.visto.certo; prev += m.visto.previsto; total += m.visto.total; }
  conferir('medições do jogo seguem as chances mostradas', total > 15000 && Math.abs(certo - prev) / total < .012, (certo / total * 100).toFixed(1) + '% e previsto ' + (prev / total * 100).toFixed(1) + '% em ' + total);
  for (const nivel of [2, 4]) {
    let passou = 0, soma = 0; const N = 3000;
    for (let s = 1; s <= N; s++) { const m = M.criar(s, nivel), p = m.muro.poros[0]; m.fase = F.SINOS; Object.assign(m.nave, { x: p.x, y: p.y, z: 1099, v: 60 + s % 70 }); for (let i = 0; i < 5; i++) { M.passo(m, {}); const e = m.eventos.find(q => q.tipo === 'tunel' || q.tipo === 'refletiu'); if (e) { soma += e.p; passou += e.tipo === 'tunel' ? 1 : 0; break; } } }
    conferir('parede da pilha ' + nivel + ': atravessa na proporção calculada', Math.abs(passou - soma) / N < .03, (passou / N * 100).toFixed(1) + '% e previsto ' + (soma / N * 100).toFixed(1) + '%');
  }
}
// Duas fendas: a chance real segue a mostrada, e olhar no meio do caminho piora.
{
  const taxa = {};
  for (const olha of [false, true]) {
    let passou = 0, soma = 0; const N = 2500;
    for (let s = 1; s <= N; s++) { const m = M.criar(s, 6), f = m.fendas.aros[s % 2]; m.fase = F.SINOS; Object.assign(m.nave, { x: f.x, y: f.y, z: 1039 }); for (let i = 0; i < 300; i++) { M.passo(m, { olhar: olha && i === 20 }); const e = m.eventos.find(q => q.tipo === 'anteparo' || q.tipo === 'barra'); if (e) { soma += e.p; passou += e.tipo === 'anteparo' ? 1 : 0; break; } } }
    taxa[olha] = passou / N; conferir('duas fendas ' + (olha ? 'olhando' : 'sem olhar') + ': passa na proporção calculada', Math.abs(passou - soma) / N < .03, (passou / N * 100).toFixed(1) + '% e previsto ' + (soma / N * 100).toFixed(1) + '%');
  }
  conferir('olhar por qual fenda passou estraga a interferência', taxa.false - taxa.true > .2);
}
// Comandos malucos não podem quebrar nada.
{
  const r = M.sorteador(5); let ruim = 0;
  for (let j = 0; j < 60; j++) {
    const m = M.criar(j, 1 + j % 6); let v = false, c = {}; const inicio = j % 3;
    if (inicio === 1) { m.fusiveis.forEach(f => { f.pego = true; }); m.fase = F.SINOS; m.nave.z = 1300; m.hist[0].z = 1300; }
    if (inicio === 2 && m.trava) { m.fusiveis.forEach(f => { f.pego = true; }); m.fase = F.FECHADURA; m.nave.z = 1700; m.hist[0].z = 1700; }
    for (let i = 0; i < 5000; i++) {
      if (r() < .02) v = r() < .3;
      if (r() < .05) c = { x: r() * 2 - 1, y: r() * 2 - 1, turbo: r() < .3, freio: r() < .2 };
      M.passo(m, Object.assign({ volta: v, olhar: r() < .01 }, c));
      if (m.fase !== F.FIM) { const a = M.rota(m).alvo; if (!isFinite(a.x + a.y + a.z)) ruim++; }
      const n = m.nave, b = m.q.bloch;
      if (![n.x, n.y, n.z, n.yaw, n.pitch, n.v].every(isFinite) || Math.hypot(n.x, n.y) > M.LIMITE + 1e-6 || n.z < 24 || n.z > M.COMPRIMENTO) ruim++;
      if (Math.abs(m.q.fus.norma() - 1) > 1e-6 || Math.abs(m.q.sin.norma() - 1) > 1e-6 || Math.hypot(...b) > 1 + 1e-9 || (m.q.gro && Math.abs(m.q.gro.reduce((s, x) => s + x * x, 0) - 1) > 1e-6)) ruim++;
      m.eventos.length = 0;
    }
  }
  conferir('300 mil passos com comandos sorteados: nada sai do mundo e as chances sempre somam 100%', ruim === 0, ruim + ' problemas');
}
}
process.exit(falhas);
