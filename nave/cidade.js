'use strict';
/* Formas em 3D: a cidade na parede da pilha, os aros, as naves. Tudo gerado por código, sem imagem nenhuma. */
const Cidade = (() => {
  const PI2 = Math.PI * 2, CAMPOS = 12;   // posição 3, direção 3, cor 3, textura 2, tipo 1
  // Tipos usados pelo desenho: 0 liso, 1 parede com janelas, 2 chão, 3 tampa de metal, 4 aceso, 5 redemoinho, 6 filamento, 7 parede de tunelamento

  const cor = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];

  const PALETAS = [
    { vila: 'Vila Voltagem', nevoa: '#c4568f', fundo: '#3b2468', chao: '#4a3270', eixo: '#ffb45c', janela: '#ffe28a', predios: ['#8d4f9f', '#c25f8c', '#5f5bb0', '#e08a62', '#4e8fa8'] },
    { vila: 'Minutéria', nevoa: '#2f8fae', fundo: '#142a5c', chao: '#1f3f6e', eixo: '#8dffe6', janela: '#a5fff0', predios: ['#2f6fa0', '#5b54b8', '#2a9a9a', '#8a62c9', '#3f4f9a'] },
    { vila: 'Vale do Lítio', nevoa: '#5aa84f', fundo: '#12393a', chao: '#1f4a3c', eixo: '#eaff7a', janela: '#fff3a0', predios: ['#3f8f5a', '#7aa644', '#2f6f73', '#b99a3f', '#4a5f9a'] },
    { vila: 'Forno Alcalino', nevoa: '#e0603f', fundo: '#3f1430', chao: '#5a2438', eixo: '#ffd35c', janela: '#ffd07a', predios: ['#a8404a', '#d9743f', '#7a3a6f', '#c99a4a', '#5a4a8a'] },
    { vila: 'Porto Neon', nevoa: '#6a4fd8', fundo: '#120f3a', chao: '#241a58', eixo: '#ff8ad8', janela: '#ff9fe0', predios: ['#3a2f8f', '#8f2f8a', '#2f5fc0', '#c0407f', '#2f8fae'] }
  ].map(p => {
    const q = { vila: p.vila, predios: p.predios.map(cor) };
    for (const k of ['nevoa', 'fundo', 'chao', 'eixo', 'janela']) q[k] = cor(p[k]);
    return q;
  });

  function malha(tam) {
    let d = new Float32Array(tam || 4096), n = 0;
    const m = {
      vertices: () => n / CAMPOS, dados: () => d.subarray(0, n),
      ponto(p, nn, c, u, v, k) {
        if (n + CAMPOS > d.length) { const e = new Float32Array(d.length * 2); e.set(d); d = e; }
        d[n++] = p[0]; d[n++] = p[1]; d[n++] = p[2]; d[n++] = nn[0]; d[n++] = nn[1]; d[n++] = nn[2];
        d[n++] = c[0]; d[n++] = c[1]; d[n++] = c[2]; d[n++] = u; d[n++] = v; d[n++] = k;
      },
      quad(a, b, c, e, nn, co, u, v, k, u0, v0) {
        u0 = u0 || 0; v0 = v0 || 0;
        m.ponto(a, nn, co, u0, v0, k); m.ponto(b, nn, co, u0 + u, v0, k); m.ponto(c, nn, co, u0 + u, v0 + v, k);
        m.ponto(a, nn, co, u0, v0, k); m.ponto(c, nn, co, u0 + u, v0 + v, k); m.ponto(e, nn, co, u0, v0 + v, k);
      },
      tri(a, b, c, co, k) {
        const x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], y = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        let q = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
        const l = Math.hypot(q[0], q[1], q[2]) || 1; q = [q[0] / l, q[1] / l, q[2] / l];
        m.ponto(a, q, co, 0, 0, k || 0); m.ponto(b, q, co, 1, 0, k || 0); m.ponto(c, q, co, 0, 1, k || 0);
      },
      caixa(x0, y0, z0, x1, y1, z1, co, k) {
        const P = (i, j, l) => [i ? x1 : x0, j ? y1 : y0, l ? z1 : z0], X = x1 - x0, Y = y1 - y0, Z = z1 - z0;
        m.quad(P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1), [0, 0, 1], co, X, Y, k); m.quad(P(1, 0, 0), P(0, 0, 0), P(0, 1, 0), P(1, 1, 0), [0, 0, -1], co, X, Y, k);
        m.quad(P(1, 0, 1), P(1, 0, 0), P(1, 1, 0), P(1, 1, 1), [1, 0, 0], co, Z, Y, k); m.quad(P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), P(0, 1, 0), [-1, 0, 0], co, Z, Y, k);
        m.quad(P(0, 1, 1), P(1, 1, 1), P(1, 1, 0), P(0, 1, 0), [0, 1, 0], co, X, Z, k); m.quad(P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1), [0, -1, 0], co, X, Z, k);
      }
    };
    return m;
  }

  function construir(semente, nivel, RAIO, COMP) {
    const pal = PALETAS[(nivel - 1) % PALETAS.length], r = Mundo.sorteador(semente * 131 + nivel * 977 + 5), m = malha(2400000), PASSO = 32;
    const fileiras = Math.floor(COMP / PASSO), voltas = 51, inicio = [];
    const naParede = (a, h, z) => [Math.cos(a) * (RAIO - h), Math.sin(a) * (RAIO - h), z];

    function predio(a, z, larg, fundo, h0, h1, co, k, afina) {
      const ca = Math.cos(a), sa = Math.sin(a), cima = [-ca, -sa, 0], lado = [-sa, ca, 0], af = afina || 1, id = Math.floor(r() * 60) * 5;
      const P = (i, h, j) => { const e = h ? af : 1, R = RAIO - (h ? h1 : h0); return [ca * R + lado[0] * larg * i * e, sa * R + lado[1] * larg * i * e, z + fundo * j * e]; };
      const H = h1 - h0, neg = [-lado[0], -lado[1], 0];
      m.quad(P(-1, 0, 1), P(1, 0, 1), P(1, 1, 1), P(-1, 1, 1), [0, 0, 1], co, larg * 2, H, k, id, h0);
      m.quad(P(1, 0, -1), P(-1, 0, -1), P(-1, 1, -1), P(1, 1, -1), [0, 0, -1], co, larg * 2, H, k, id + 5, h0);
      m.quad(P(1, 0, 1), P(1, 0, -1), P(1, 1, -1), P(1, 1, 1), lado, co, fundo * 2, H, k, id + 10, h0);
      m.quad(P(-1, 0, -1), P(-1, 0, 1), P(-1, 1, 1), P(-1, 1, -1), neg, co, fundo * 2, H, k, id + 15, h0);
      if (af > .05) m.quad(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), cima, co.map(c => c * 1.25), 1, 1, 0);
    }
    function cupula(a, z, raio, co) {
      const ca = Math.cos(a), sa = Math.sin(a), N = 8, H = 3;
      const P = (i, j) => {
        const t = i / N * PI2, f = j / H * Math.PI / 2, e = Math.cos(f) * raio, h = Math.sin(f) * raio * .8, R = RAIO - h, l = Math.cos(t) * e;
        return [ca * R - sa * l, sa * R + ca * l, z + Math.sin(t) * e];
      };
      const centro = naParede(a, raio * .2, z);
      for (let j = 0; j < H; j++) for (let i = 0; i < N; i++) {
        const p = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], q = [0, 1, 2].map(e => (p[0][e] + p[2][e]) / 2 - centro[e]), l = Math.hypot(q[0], q[1], q[2]);
        m.quad(p[0], p[1], p[2], p[3], q.map(e => e / l), co, 8, 6, j ? 0 : 1, i * 10, 0);
      }
    }

    for (let f = 0; f < fileiras; f++) {
      inicio.push(m.vertices());
      const z = f * PASSO, SEG = 48;
      for (let i = 0; i < SEG; i++) {
        const a = i / SEG * PI2, b = (i + 1) / SEG * PI2, meio = (a + b) / 2, s = voltas / SEG;
        m.quad(naParede(a, 0, z), naParede(b, 0, z), naParede(b, 0, z + PASSO), naParede(a, 0, z + PASSO), [-Math.cos(meio), -Math.sin(meio), 0], pal.chao, s, 1, 2, i * s, f);
      }
      if (f < 1 || f > fileiras - 2 || f % 9 === 0) continue;   // avenidas em volta da pilha
      for (let i = 0; i < voltas; i++) {
        if (i % 6 === 0 || r() < .1) continue;                  // avenidas no comprimento
        const a = (i + .5) / voltas * PI2, zz = z + PASSO / 2, co = pal.predios[Math.floor(r() * pal.predios.length)].map(c => c * (.8 + r() * .35));
        const centro = .5 + .5 * Math.sin(i * .37 + f * .13 + semente), x = r();
        if (x < .11) { cupula(a, zz, 10 + r() * 4, co); continue; }
        const h = 9 + r() * 16 + Math.pow(r(), 3) * 42 * centro, w = 9 + r() * 4, d = 9 + r() * 4;
        predio(a, zz, w, d, 0, h, co, 1);
        if (h > 24 && r() < .7) {
          const h2 = Math.min(78, h + 8 + r() * 16);
          predio(a, zz, w * .6, d * .6, h, h2, co.map(c => c * 1.12), 1);
          if (r() < .5) predio(a, zz, .5, .5, h2, Math.min(86, h2 + 9), pal.janela, 4);
        } else if (r() < .2) predio(a, zz, w, d, h, h + 8, co.map(c => c * 1.2), 0, .04);
      }
    }
    inicio.push(m.vertices());
    const corpo = m.vertices();
    // As duas tampas da pilha, com o sinal de cada polo.
    const N = 48;
    for (const [z, dir] of [[0, 1], [COMP, -1]]) for (let i = 0; i < N; i++) {
      const a = i / N * PI2, b = (i + 1) / N * PI2, dentro = dir > 0 ? 0 : 46, P = (q, R) => [Math.cos(q) * R, Math.sin(q) * R, z];
      const aneis = [dentro, 110, RAIO];
      for (let j = 0; j < 2; j++) m.quad(P(a, aneis[j]), P(b, aneis[j]), P(b, aneis[j + 1]), P(a, aneis[j + 1]), [0, 0, dir], [.62, .5, .72], 1, aneis[j + 1] - aneis[j], 3, i, aneis[j]);
    }
    const br = [1, .95, .7];
    m.caixa(-34, 124, COMP - 10, 34, 140, COMP - 5, br, 4); m.caixa(-8, 98, COMP - 10, 8, 166, COMP - 5, br, 4);
    m.caixa(-34, 124, 5, 34, 140, 10, [1, .45, .6], 4);
    return { malha: m, inicio, corpo, PASSO, paleta: pal };
  }

  // Objetos soltos
  function aro(R, t, A, B) {
    const m = malha();
    for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) {
      const P = (q, w) => { const a = q / A * PI2, b = w / B * PI2; return [Math.cos(a) * (R + t * Math.cos(b)), Math.sin(a) * (R + t * Math.cos(b)), t * Math.sin(b)]; };
      const a = (i + .5) / A * PI2, b = (j + .5) / B * PI2;
      m.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)], [1, 1, 1], 1, 1, i % 4 < 2 ? 4 : 0);
    }
    return m;
  }
  function disco(R, tipo) {
    const m = malha(), T = tipo || 5;
    for (let i = 0; i < 40; i++) {
      const P = (q, w) => [Math.cos(q / 40 * PI2) * w, Math.sin(q / 40 * PI2) * w, 0], n = [0, 0, -1], c = [1, 1, 1];
      const a = P(i, R), b = P(i + 1, R);
      m.ponto([0, 0, 0], n, c, 0, 0, T); m.ponto(a, n, c, a[0] / R, a[1] / R, T); m.ponto(b, n, c, b[0] / R, b[1] / R, T);
    }
    return m;
  }
  function petala(R) {   // uma das oito folhas que fecham o portal
    const m = malha(), a = PI2 / 16, c = [.72, .55, .8];
    m.tri([0, 0, -2], [Math.cos(-a) * R, Math.sin(-a) * R, 0], [Math.cos(a) * R, Math.sin(a) * R, 0], c, 0);
    m.quad([R * .7, -5, -3], [R * .86, -5, -3], [R * .86, 5, -3], [R * .7, 5, -3], [0, 0, -1], [1, .86, .37], 1, 1, 4);
    return m;
  }
  function seta() {
    const m = malha(), c = [.4, 1, .85];
    // Inclinada para trás, para aparecer de dentro da cabine.
    m.quad([-7, -2, -4], [0, 2, 5], [0, .4, 1.5], [-7, -3.6, -7.5], [0, 1, 0], c, 1, 1, 4);
    m.quad([0, 2, 5], [7, -2, -4], [7, -3.6, -7.5], [0, .4, 1.5], [0, 1, 0], c, 1, 1, 4);
    return m;
  }
  const TRACOS = {   // letras das portas quânticas, em traços de um quadro de 10 x 12
    H: [[1, 0, 1, 12], [9, 0, 9, 12], [1, 6, 9, 6]], X: [[1, 0, 9, 12], [1, 12, 9, 0]], Z: [[1, 12, 9, 12], [9, 12, 1, 0], [1, 0, 9, 0]],
    S: [[9, 12, 1, 12], [1, 12, 1, 6], [1, 6, 9, 6], [9, 6, 9, 0], [9, 0, 1, 0]], T: [[1, 12, 9, 12], [5, 12, 5, 0]], G: [[9, 11, 1, 11], [1, 11, 1, 1], [1, 1, 9, 1], [9, 1, 9, 5], [9, 5, 5, 5]]
  };
  function letra(q) {
    const m = malha(), g = 1.1;
    for (const [x0, y0, x1, y1] of TRACOS[q]) {
      const l = Math.hypot(x1 - x0, y1 - y0), a = (x1 - x0) / l * g, b = (y1 - y0) / l * g, P = (x, y) => [5 - x, y - 6, 0];   // espelhada: a nave olha para +z
      m.quad(P(x0 - a - b, y0 - b + a), P(x1 + a - b, y1 + b + a), P(x1 + a + b, y1 + b - a), P(x0 - a + b, y0 - b - a), [0, 0, -1], [1, 1, 1], 1, 1, 4);
    }
    return m;
  }
  function nave() {
    const m = malha(), c = [.95, .6, .25], d = [.4, 1, .85], P = [[0, 0, 9], [-3, -1, -5], [3, -1, -5], [0, 3, -4]];
    m.tri(P[0], P[1], P[3], c); m.tri(P[0], P[3], P[2], c); m.tri(P[0], P[2], P[1], c); m.tri(P[1], P[2], P[3], d, 4);
    m.tri([-2, 0, 1], [-10, -1, -6], [-2, 0, -5], c); m.tri([2, 0, 1], [2, 0, -5], [10, -1, -6], c);
    m.caixa(-10.5, -1.5, -7, -9, 1.5, -3, d, 4); m.caixa(9, -1.5, -7, 10.5, 1.5, -3, d, 4);
    return m;
  }
  function disquinho() {   // os discos voadores que fazem o trânsito
    const m = malha(), N = 10, anel = (h0, r0, h1, r1, c, k) => {
      for (let i = 0; i < N; i++) {
        const a = i / N * PI2, b = (i + 1) / N * PI2, P = (q, r, h) => [Math.cos(q) * r, h, Math.sin(q) * r], q = (a + b) / 2, s = r0 - r1, l = Math.hypot(h1 - h0, s) || 1;
        m.quad(P(a, r0, h0), P(b, r0, h0), P(b, r1, h1), P(a, r1, h1), [Math.cos(q) * (h1 - h0) / l, s / l, Math.sin(q) * (h1 - h0) / l], c, 1, 1, k);
      }
    };
    anel(-1.6, 2, 0, 8, [.45, .3, .55], 0); anel(0, 8, .7, 7.6, [1, .86, .37], 4); anel(.7, 7.6, 2, 3.4, [.85, .42, .6], 0); anel(2, 3.4, 4.2, 2.2, [.4, .95, .9], 4); anel(4.2, 2.2, 4.9, 0, [.4, .95, .9], 4);
    return m;
  }
  function filamento(R) {
    const m = malha();
    for (let i = 0; i < 10; i++) {
      const P = (q, z) => [Math.cos(q / 10 * PI2) * R, Math.sin(q / 10 * PI2) * R, z], a = (i + .5) / 10 * PI2;
      m.quad(P(i, 0), P(i + 1, 0), P(i + 1, 1), P(i, 1), [Math.cos(a), Math.sin(a), 0], [1, 1, 1], 1, 1, 6);
    }
    return m;
  }
  return { CAMPOS, PALETAS, malha, construir, aro, disco, petala, seta, letra, nave, disquinho, filamento };
})();
