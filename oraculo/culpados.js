'use strict';
/* Quem está errado quando a conta não fecha? Cada número suspeito é um qubit: 1 = "este está errado".
   O estado começa com todas as combinações juntas e evolui (recozimento quântico: campo transversal + custo) até sobrar
   a explicação mais barata. A simulação é exata e roda num computador comum; ela não é mais rápida que testar tudo.
   Por isso a resposta só vale se a conferência exata, combinação por combinação, concordar. */
const Culpados = (() => {
  const Q = typeof Quantico !== 'undefined' ? Quantico : require('../nave/quantico.js');
  const MAX = 11, SEM_CULPADO = 4, QUEBRA_CERTA = 2.5;
  const bits = x => { let n = 0; while (x) { x &= x - 1; n++; } return n; };
  // contas: [{ m: máscara das células, ok: a conta fecha? }]   pesos: custo de acusar cada célula
  function custos(n, contas, pesos) {
    const E = new Float64Array(1 << n);
    for (let z = 0; z < E.length; z++) {
      let e = 0; for (let i = 0; i < n; i++) if (z & 1 << i) e += pesos[i];
      for (const c of contas) { const k = bits(z & c.m); if (!c.ok && !k) e += SEM_CULPADO; if (c.ok && k === 1) e += QUEBRA_CERTA; }   // mudar um número só de uma conta que fecha a estragaria
      E[z] = e;
    }
    return E;
  }
  function recozer(n, E, passos, tempo) {
    const r = new Q.Registro(n), dt = tempo / passos, { re, im } = r; for (let i = 0; i < n; i++) r.porta(i, 'H');
    let min = Infinity; for (const e of E) if (e < min) min = e;
    for (let k = 0; k < passos; k++) {
      const s = (k + .5) / passos, a = dt * s * 1.6, b = dt * (1 - s) * 1.2, c = Math.cos(b), d = Math.sin(b);
      for (let z = 0; z < re.length; z++) { const f = -(E[z] - min) * a, x = Math.cos(f), y = Math.sin(f), p = re[z], q = im[z]; re[z] = p * x - q * y; im[z] = p * y + q * x; }
      for (let i = 0; i < n; i++) r.porta(i, [c, 0, 0, d, 0, d, c, 0]);
    }
    return r;
  }
  const feitos = new Map();
  function julgar(n, contas, pesos) {
    if (n > MAX) return null;
    const k = n + '|' + contas.map(c => c.m + (c.ok ? 'v' : 'x')).join() + '|' + pesos.map(p => p.toFixed(2)).join(); if (feitos.has(k)) return feitos.get(k);
    const E = custos(n, contas, pesos); let melhor = 0, topo = 0, pt = -1, r; for (let z = 0; z < E.length; z++) if (E[z] < E[melhor] - 1e-9) melhor = z;
    // Teorema adiabático: quanto mais devagar, mais certo. Sem uma resposta que domine, repete quatro vezes mais devagar.
    for (let tempo = 80; ; tempo *= 4) { r = recozer(n, E, tempo * 6, tempo); pt = -1; for (let z = 0; z < E.length; z++) { const p = r.re[z] * r.re[z] + r.im[z] * r.im[z]; if (p > pt) { pt = p; topo = z; } } if (pt > .7 || tempo * 4 > (n > 8 ? 400 : 6000)) break; }
    let segundo = Infinity; for (let z = 0; z < E.length; z++) if (z !== melhor && E[z] < segundo) segundo = E[z];
    const empatados = []; for (let z = 0; z < E.length; z++) if (E[z] < E[melhor] + .35) empatados.push(z);
    const s = { n, chances: Array.from({ length: n }, (_, i) => r.prob(i)), melhor, folga: segundo - E[melhor], empatados, concorda: E[topo] < E[melhor] + 1e-9, combinacoes: 1 << n, topo: pt };
    if (feitos.size > 5000) feitos.clear(); feitos.set(k, s); return s;
  }
  return { julgar, custos, recozer, MAX, bits };
})();
if (typeof module !== 'undefined') module.exports = Culpados;
