'use strict';
/* Física quântica de verdade, sem efeito visual nenhum: estados com amplitudes complexas, portas, medição,
   emaranhamento, busca de Grover e tunelamento pela equação de Schrödinger. Conferido por testar.js contra as fórmulas. */
const Quantico = (() => {
  const R2 = Math.SQRT1_2, C = Math.cos(Math.PI / 4);
  // Portas de 1 qubit: [a,b,c,d], cada uma com parte real e imaginária. eixo/ang = a mesma porta como giro na esfera de Bloch.
  const PORTAS = {
    H: { u: [R2, 0, R2, 0, R2, 0, -R2, 0], eixo: [R2, 0, R2], ang: Math.PI },
    X: { u: [0, 0, 1, 0, 1, 0, 0, 0], eixo: [1, 0, 0], ang: Math.PI },
    Y: { u: [0, 0, 0, -1, 0, 1, 0, 0], eixo: [0, 1, 0], ang: Math.PI },
    Z: { u: [1, 0, 0, 0, 0, 0, -1, 0], eixo: [0, 0, 1], ang: Math.PI },
    S: { u: [1, 0, 0, 0, 0, 0, 0, 1], eixo: [0, 0, 1], ang: Math.PI / 2 },
    T: { u: [1, 0, 0, 0, 0, 0, C, C], eixo: [0, 0, 1], ang: Math.PI / 4 }
  };
  const ry = t => [Math.cos(t / 2), 0, -Math.sin(t / 2), 0, Math.sin(t / 2), 0, Math.cos(t / 2), 0];

  // n qubits: 2^n amplitudes complexas. O qubit q é o bit q do índice.
  class Registro {
    constructor(n) { this.n = n; this.re = new Float64Array(1 << n); this.im = new Float64Array(1 << n); this.re[0] = 1; }
    copia() { const r = new Registro(this.n); r.re.set(this.re); r.im.set(this.im); return r; }
    porta(q, u) {
      const { re, im } = this, b = 1 << q; if (typeof u === 'string') u = PORTAS[u].u;
      for (let i = 0; i < re.length; i++) if (!(i & b)) {
        const j = i | b, a = re[i], c = im[i], d = re[j], e = im[j];
        re[i] = u[0] * a - u[1] * c + u[2] * d - u[3] * e; im[i] = u[0] * c + u[1] * a + u[2] * e + u[3] * d;
        re[j] = u[4] * a - u[5] * c + u[6] * d - u[7] * e; im[j] = u[4] * c + u[5] * a + u[6] * e + u[7] * d;
      }
      return this;
    }
    cnot(controle, alvo) {
      const c = 1 << controle, t = 1 << alvo;
      for (let i = 0; i < this.re.length; i++) if ((i & c) && !(i & t)) for (const v of [this.re, this.im]) { const x = v[i]; v[i] = v[i | t]; v[i | t] = x; }
      return this;
    }
    prob(q) { let s = 0; const b = 1 << q; for (let i = 0; i < this.re.length; i++) if (i & b) s += this.re[i] * this.re[i] + this.im[i] * this.im[i]; return s; }
    norma() { let s = 0; for (let i = 0; i < this.re.length; i++) s += this.re[i] * this.re[i] + this.im[i] * this.im[i]; return s; }
    // Fica só com a parte do estado em que o qubit q vale "valor". Devolve a chance que isso tinha (0 = impossível, nada muda).
    projetar(q, valor) {
      const p1 = this.prob(q), p = valor ? p1 : 1 - p1, b = 1 << q; if (p < 1e-9) return 0;
      const k = 1 / Math.sqrt(p);
      for (let i = 0; i < this.re.length; i++) { const f = !!(i & b) === !!valor ? k : 0; this.re[i] *= f; this.im[i] *= f; }
      return p;
    }
    // Regra de Born: "acaso" é um número entre 0 e 1.
    medir(q, acaso) { const v = acaso < this.prob(q) ? 1 : 0; return { valor: v, p: this.projetar(q, v) }; }
    // Vetor de Bloch de um qubit. Comprimento 1 = estado próprio; menor que 1 = emaranhado com os outros.
    bloch(q) {
      const b = 1 << q, { re, im } = this; let x = 0, y = 0, z = 0;
      for (let i = 0; i < re.length; i++) if (!(i & b)) {
        const j = i | b; x += 2 * (re[i] * re[j] + im[i] * im[j]); y += 2 * (re[i] * im[j] - im[i] * re[j]);
        z += re[i] * re[i] + im[i] * im[i] - re[j] * re[j] - im[j] * im[j];
      }
      return [x, y, z];
    }
  }

  function girar(v, eixo, ang) {
    const c = Math.cos(ang), s = Math.sin(ang), [a, b, d] = eixo, e = (a * v[0] + b * v[1] + d * v[2]) * (1 - c);
    return [v[0] * c + (b * v[2] - d * v[1]) * s + a * e, v[1] * c + (d * v[0] - a * v[2]) * s + b * e, v[2] * c + (a * v[1] - b * v[0]) * s + d * e];
  }
  const aplicar = (v, nome, inversa) => girar(v, PORTAS[nome].eixo, PORTAS[nome].ang * (inversa ? -1 : 1));
  // Chance de um estado passar por uma medição que procura o estado "alvo".
  const fidelidade = (v, alvo) => Math.max(0, Math.min(1, (1 + v[0] * alvo[0] + v[1] * alvo[1] + v[2] * alvo[2]) / 2));
  const descoerir = (v, k) => [v[0] * k, v[1] * k, v[2]];

  // Uma volta de Grover: o oráculo inverte o sinal da marcada, a difusão espelha tudo em torno da média.
  function grover(a, marcada, inversa) {
    const v = a.slice(), oraculo = () => { v[marcada] = -v[marcada]; }, difusao = () => { const m = v.reduce((s, x) => s + x, 0) / v.length; for (let i = 0; i < v.length; i++) v[i] = 2 * m - v[i]; };
    if (inversa) { difusao(); oraculo(); } else { oraculo(); difusao(); }
    return v;
  }
  const uniforme = n => Array(n).fill(1 / Math.sqrt(n));

  // Chance de atravessar camadas de potencial [largura, altura], pela solução exata (unidades com h²/2m = 1, energia = k²).
  function transmissao(k, camadas) {
    if (k <= 0) return 0;
    const E = k * k; let a = 1, b = 0, c = 0, d = 1;
    for (const [w, V] of camadas) {
      const q = Math.sqrt(Math.abs(E - V)), x = q * w; let A, B, G;
      if (q < 1e-7) { A = 1; B = w; G = 0; } else if (E > V) { A = Math.cos(x); B = Math.sin(x) / q; G = -q * Math.sin(x); } else { A = Math.cosh(x); B = Math.sinh(x) / q; G = q * Math.sinh(x); }
      [a, b, c, d] = [A * a + B * c, A * b + B * d, G * a + A * c, G * b + A * d];
    }
    const s = a + d, t = k * b - c / k; return 4 / (s * s + t * t);
  }

  // Pacote de onda contra as mesmas camadas: equação de Schrödinger no tempo, método de Crank-Nicolson (conserva a chance total).
  class Onda {
    constructor(k, camadas, opc) {
      opc = opc || {};
      const dx = this.dx = opc.dx || .1, n = this.n = opc.n || 900, s = this.s = opc.largura || 7, x0 = this.x0 = opc.inicio || n * dx * .3;
      this.dt = opc.dt || .02; this.muro = n * dx * .55; this.re = new Float64Array(n); this.im = new Float64Array(n); this.V = new Float64Array(n);
      let x = this.muro; for (const [w, V] of camadas) { for (let i = Math.round(x / dx); i < Math.round((x + w) / dx); i++) this.V[i] = V; x += w; } this.fim = x;
      let t = 0; for (let i = 1; i < n - 1; i++) { const u = i * dx - x0, g = Math.exp(-u * u / (4 * s * s)); this.re[i] = g * Math.cos(k * u); this.im[i] = g * Math.sin(k * u); t += g * g; }
      t = 1 / Math.sqrt(t * dx); for (let i = 0; i < n; i++) { this.re[i] *= t; this.im[i] *= t; }
      // (1 + i dt/2 H) novo = (1 - i dt/2 H) velho. A parte da eliminação que não muda fica pronta.
      const r = this.r = this.dt / (2 * dx * dx), cr = this.cr = new Float64Array(n), ci = this.ci = new Float64Array(n); this.dr = new Float64Array(n); this.di = new Float64Array(n); this.mr = new Float64Array(n); this.mi = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        const B = 2 * r + this.dt / 2 * this.V[i], pr = i ? cr[i - 1] : 0, pi = i ? ci[i - 1] : 0, R = 1 - r * pi, I = B + r * pr, m = R * R + I * I;   // diagonal + i r * anterior
        this.mr[i] = R / m; this.mi[i] = -I / m; cr[i] = r * this.mi[i]; ci[i] = -r * this.mr[i];
      }
    }
    passo() {
      const { n, r, re, im, V, cr, ci, dr, di, mr, mi } = this, h = this.dt / 2;
      for (let i = 0; i < n; i++) {
        const lr = (i ? re[i - 1] : 0) + (i < n - 1 ? re[i + 1] : 0), li = (i ? im[i - 1] : 0) + (i < n - 1 ? im[i + 1] : 0), B = 2 * r + h * V[i];
        let a = re[i] + B * im[i] - r * li, b = im[i] - B * re[i] + r * lr;
        if (i) { a -= r * di[i - 1]; b += r * dr[i - 1]; }
        dr[i] = a * mr[i] - b * mi[i]; di[i] = a * mi[i] + b * mr[i];
      }
      re[n - 1] = dr[n - 1]; im[n - 1] = di[n - 1];
      for (let i = n - 2; i >= 0; i--) { re[i] = dr[i] - cr[i] * re[i + 1] + ci[i] * im[i + 1]; im[i] = di[i] - cr[i] * im[i + 1] - ci[i] * re[i + 1]; }
    }
    chance(de, ate) { let s = 0; for (let i = Math.max(0, Math.round(de / this.dx)); i < Math.min(this.n, Math.round(ate / this.dx)); i++) s += this.re[i] * this.re[i] + this.im[i] * this.im[i]; return s * this.dx; }
  }
  // Duas fendas: chance (sem normalizar) de chegar ao ponto x do anteparo. Soma as ondas que saem de cada pedaço de cada fenda.
  // coerente = ninguém sabe por qual fenda passou, então somam-se as ondas; senão somam-se as chances.
  function fendas(x, o) {
    const N = o.pontos || 24, f = Math.PI / (o.onda * o.L); let re = 0, im = 0, soma = 0;
    for (const lado of [-1, 1]) {
      let r = 0, i = 0;
      for (let j = 0; j < N; j++) { const u = x - lado * o.d / 2 - ((j + .5) / N - .5) * o.a, g = f * u * u; r += Math.cos(g); i += Math.sin(g); }
      re += r; im += i; soma += r * r + i * i;
    }
    return o.coerente ? re * re + im * im : soma;
  }
  return { PORTAS, ry, Registro, girar, aplicar, fidelidade, descoerir, grover, uniforme, transmissao, fendas, Onda };
})();
if (typeof module !== 'undefined') module.exports = Quantico;
