'use strict';
/* Confere a física contra as fórmulas conhecidas. Rodar: node testar-quantico.js */
const Q = require('./quantico.js');
let falhas = 0; const perto = (a, b, e) => Math.abs(a - b) <= (e || 1e-9);
const conferir = (nome, ok, extra) => { if (!ok) falhas++; console.log((ok ? 'OK     ' : 'FALHOU ') + nome + (extra ? ' | ' + extra : '')); };
let sem = 12345; const acaso = () => { sem = (Math.imul(1664525, sem) + 1013904223) >>> 0; return sem / 4294967296; };
const nomes = Object.keys(Q.PORTAS);

{ // esfera de Bloch e amplitudes têm de contar a mesma história
  let pior = 0;
  for (let i = 0; i < 2000; i++) {
    const r = new Q.Registro(1); let v = [0, 0, 1];
    for (let j = 0; j < 12; j++) { const p = nomes[Math.floor(acaso() * nomes.length)]; r.porta(0, p); v = Q.aplicar(v, p); }
    r.bloch(0).forEach((x, k) => { pior = Math.max(pior, Math.abs(x - v[k])); });
  }
  conferir('portas: amplitudes e esfera de Bloch concordam em 2.000 circuitos', pior < 1e-9, 'maior diferença ' + pior.toExponential(1));
}
{ // interferência
  const a = new Q.Registro(1).porta(0, 'H'), meio = a.prob(0); a.porta(0, 'H'); const b = new Q.Registro(1).porta(0, 'H').porta(0, 'Z').porta(0, 'H');
  conferir('interferência: H dá 50%, H de novo volta à certeza, H-Z-H vira o contrário', perto(meio, .5) && perto(a.prob(0), 0) && perto(b.prob(0), 1));
}
{ // regra de Born
  let n = 0; const N = 200000; for (let i = 0; i < N; i++) n += new Q.Registro(1).porta(0, Q.ry(1.2)).medir(0, acaso()).valor;
  const p = Math.sin(.6) ** 2; conferir('medição segue a regra de Born', perto(n / N, p, .004), (n / N * 100).toFixed(2) + '%, previsto ' + (p * 100).toFixed(2) + '%');
}
{ // GHZ: medir um define os três
  let iguais = 0, uns = 0; for (let i = 0; i < 20000; i++) { const r = new Q.Registro(3).porta(0, 'H').cnot(0, 1).cnot(0, 2), a = r.medir(i % 3, acaso()).valor; uns += a; if (perto(r.prob(0), a) && perto(r.prob(1), a) && perto(r.prob(2), a)) iguais++; }
  const v = new Q.Registro(3).porta(0, 'H').cnot(0, 1).cnot(0, 2).bloch(0);
  conferir('emaranhamento: medir um dos três define os outros dois', iguais === 20000 && perto(uns / 20000, .5, .015) && Math.hypot(...v) < 1e-9);
}
{ // desigualdade de Bell
  const E = (a, b) => { let s = 0; const N = 60000; for (let i = 0; i < N; i++) { const r = new Q.Registro(2).porta(0, 'H').cnot(0, 1).porta(0, Q.ry(-a)).porta(1, Q.ry(-b)); s += r.medir(0, acaso()).valor === r.medir(1, acaso()).valor ? 1 : -1; } return s / N; };
  const g = Math.PI / 4, S = E(0, g) - E(0, 3 * g) + E(2 * g, g) + E(2 * g, 3 * g);
  conferir('desigualdade de Bell: passa do limite clássico (2) e chega ao quântico (2,828)', perto(S, 2 * Math.SQRT2, .03), 'S = ' + S.toFixed(3));
}
{ // teletransporte
  let pior = 1; for (let i = 0; i < 500; i++) {
    const t = acaso() * 3.14, r = new Q.Registro(3).porta(0, Q.ry(t)).porta(0, 'T'), v = r.bloch(0); r.porta(1, 'H').cnot(1, 2).cnot(0, 1).porta(0, 'H');
    const m0 = r.medir(0, acaso()).valor, m1 = r.medir(1, acaso()).valor; if (m1) r.porta(2, 'X'); if (m0) r.porta(2, 'Z'); pior = Math.min(pior, Q.fidelidade(r.bloch(2), v));
  }
  conferir('teletransporte quântico entrega o estado intacto', perto(pior, 1), '500 estados');
}
{ // Grover
  let a = Q.uniforme(8), ok = true; const t = Math.asin(1 / Math.sqrt(8)), l = [];
  for (let k = 0; k < 6; k++) { l.push((a[5] ** 2 * 100).toFixed(1)); if (!perto(a[5] ** 2, Math.sin((2 * k + 1) * t) ** 2)) ok = false; const b = Q.grover(a, 5); if (!Q.grover(b, 5, true).every((x, i) => perto(x, a[i]))) ok = false; a = b; }
  conferir('busca de Grover em 8 lugares segue a fórmula e pode ser desfeita', ok, l.join('% ') + '%');
}
{ // barreira única contra a fórmula do livro
  let pior = 0; for (let k = .3; k < 2.6; k += .05) for (const a of [.3, .5, .9]) { const E = k * k, V = 7.2, q = Math.sqrt(V - E), s = Math.sinh(q * a); pior = Math.max(pior, Math.abs(Q.transmissao(k, [[a, V]]) - 1 / (1 + V * V * s * s / (4 * E * (V - E))))); }
  conferir('tunelamento: solução geral igual à fórmula da barreira', pior < 1e-12);
}
for (const [nome, cam] of [['uma parede', [[.5, 7.2]]], ['parede dupla', [[.3, 9], [1.2, 0], [.3, 9]]]]) { // onda no tempo contra a solução exata
  const k0 = 2, o = new Q.Onda(k0, cam, { dx: .05, n: 2800, largura: 5, dt: .01, inicio: 45 }); let t = 0; while (t++ < 400 || (o.chance(o.muro - 2, o.fim + 2) > 1e-4 && t < 2600)) o.passo();
  let s = 0, w = 0; for (let k = .5; k < 3.5; k += .005) { const kk = 2 / .05 * Math.asin(Math.min(1, k * .05 / 2)), g = Math.exp(-2 * 25 * (kk - k0) ** 2); s += g * Q.transmissao(k, cam); w += g; }
  const T = o.chance(o.fim, 1e9); conferir('onda no tempo (Schrödinger), ' + nome + ': mesma chance da solução exata', perto(T, s / w, .02) && perto(o.chance(0, 1e9), 1, 1e-6), (T * 100).toFixed(1) + '% e ' + (s / w * 100).toFixed(1) + '%, chance total ' + o.chance(0, 1e9).toFixed(6));
}
{ // duas fendas contra a fórmula de Fraunhofer (anteparo distante)
  const o = { d: 4, a: 1, L: 4000, onda: .5, coerente: true, pontos: 60 }, sinc = u => u ? Math.sin(u) / u : 1, k = Math.PI / (o.onda * o.L); let pior = 0, lisa = 0;
  const c = Q.fendas(0, o); for (let x = -1500; x <= 1500; x += 10) { const e = sinc(k * o.a * x) ** 2; pior = Math.max(pior, Math.abs(Q.fendas(x, o) / c - e * Math.cos(k * o.d * x) ** 2)); lisa = Math.max(lisa, Math.abs(Q.fendas(x, Object.assign({}, o, { coerente: false })) * 2 / c - e)); }
  conferir('duas fendas: sem olhar aparecem as faixas da fórmula; olhando, elas somem', pior < .01 && lisa < .01, 'maior diferença ' + pior.toFixed(4) + ' e ' + lisa.toFixed(4));
}
// Curva da nave: k = velocidade / 50
for (const [nome, cam] of [['fina', [[.3, 7.2]]], ['grossa', [[.9, 7.2]]], ...[.9, 1, 1.1, 1.2, 1.3].map(w => ['dupla ' + w, [[.3, 9], [w, 0], [.3, 9]]])]) if (process.argv[2]) console.log(nome.padEnd(11), [32, 50, 60, 72, 80, 90, 100, 110, 120, 130].map(v => v + ':' + (Q.transmissao(v / 50, cam) * 100).toFixed(0) + '%').join('  '));
console.log(falhas ? falhas + ' FALHA(S)' : 'FÍSICA CERTA'); process.exit(falhas);
