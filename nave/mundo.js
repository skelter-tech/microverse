'use strict';
/* Regras do mundo, sem nenhum desenho. Um passo = 1/60 de segundo.
   A mesma sequência de comandos sempre dá o mesmo resultado, por isso dá para voltar no tempo e testar com um robô.
   A parte quântica (o que está em dois lugares, a parede, a fechadura) usa as contas de quantico.js. */
const Mundo = (() => {
  const Q = typeof module !== 'undefined' ? require('./quantico.js') : Quantico;
  const TICKS = 60;            // passos por segundo
  const COMPRIMENTO = 2400;    // da base ao polo positivo
  const RAIO = 260;            // parede onde a cidade está construída
  const LIMITE = 165;          // o escudo da nave não deixa passar daqui
  const JANELA = 90;           // os sinos precisam soar dentro de 1,5 s
  const VOLTA_MAX = 720;       // até 12 s para trás
  const VEL = { freio: 32, normal: 72, turbo: 130 };
  const NOMES = ['Sol', 'Lua', 'Estrela'];
  const FASE = { FUSIVEIS: 0, SINOS: 1, FECHADURA: 2, ABERTO: 3, FIM: 4 };
  const ALCANCE = 620;         // até onde o observador da nave enxerga
  const ENCOSTA = 110;         // chegar perto também é medir
  const K = 50;                // velocidade / K = número de onda da nave
  const PAREDE = { fina: [[.3, 7.2]], grossa: [[.9, 7.2]], dupla: [[.3, 9], [.9, 0], [.3, 9]], duplaGrossa: [[.55, 9], [.9, 0], [.55, 9]] };

  const FENDA = { d: 100, a: 30, L: 180, faixa: 80, meia: 17.6 };   // distância entre as fendas, largura, até o anteparo, faixas, metade de cada barra

  function sorteador(s) { s = s >>> 0; return () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; }; }
  const limita = (v, a, b) => Math.max(a, Math.min(b, v));

  // A linha entre dois pontos atravessou o aro? (todo aro fica de frente para o eixo da pilha)
  function atravessou(aro, ax, ay, az, bx, by, bz) {
    const a = az - aro.z, b = bz - aro.z;
    if (a === b || (a < 0) === (b < 0)) return false;
    const k = a / (a - b), x = ax + (bx - ax) * k - aro.x, y = ay + (by - ay) * k - aro.y;
    return x * x + y * y < aro.r * aro.r;
  }

  // O que cada pilha tem de novo.
  function receita(n) {
    return {
      sup: n === 1 ? [false, true, true] : [true, true, true], par: n >= 3, fendas: n >= 6 && n % 2 === 0, muro: n >= 2 && (n < 6 || n % 2 === 1), dupla: n >= 4,
      sinos: n >= 4 ? 3 : 2, sinosSup: n >= 5, trava: n < 3 ? null : n === 3 ? 'circuito' : n === 4 ? 'grover' : n % 2 ? 'circuito' : 'grover'
    };
  }

  function criar(semente, nivel) {
    const r = sorteador(semente * 7919 + nivel * 104729), rec = receita(nivel);
    for (let i = 0; i < 5; i++) r();
    const lugar = (a, d) => ({ x: Math.cos(a) * d, y: Math.sin(a) * d });
    // Cada objeto tem dois lugares possíveis e um qubit que diz em qual está.
    const fus = new Q.Registro(3), fusiveis = [420, 680, 940].map((z, i) => {
      const a = r() * Math.PI * 2;
      return { nome: 'Fusível ' + (i + 1), lugares: [lugar(a, 40 + r() * 35), lugar(a + Math.PI + (r() - .5), 40 + r() * 35)], z, r: 27, pego: false, lado: 0 };
    });
    if (rec.par) {              // os três emaranhados: medir um define todos
      fus.porta(0, 'H').cnot(0, 1).cnot(0, 2); if (r() < .5) fus.porta(1, 'X'); if (r() < .5) fus.porta(2, 'X');
    } else rec.sup.forEach((s, i) => { if (s) fus.porta(i, Q.ry(Math.PI / 2 + (r() - .5) * 1.1)); });
    const giro = r() * Math.PI * 2, sin = new Q.Registro(3), sinos = [];
    for (let i = 0; i < rec.sinos; i++) {
      const a = giro + i * Math.PI * 2 / rec.sinos, abre = rec.sinosSup ? .3 : 0;
      sinos.push({ nome: NOMES[i], lugares: [lugar(a - abre, 138), lugar(a + abre, 138)], z: 1560, r: 27, toques: [] });
    }
    if (rec.sinosSup) { sin.porta(0, 'H').cnot(0, 1).cnot(0, 2); if (r() < .5) sin.porta(1, 'X'); if (r() < .5) sin.porta(2, 'X'); }
    const m = {
      semente, nivel, rec, tick: 0, frente: 0, chao: 0, rebobinando: false, fase: 0, fusiveis, sinos, ecos: [], eventos: [], hist: [], raspando: false,
      portal: { nome: 'Portal', x: 0, y: 0, z: COMPRIMENTO - 24, r: 44 }, muro: null, fendas: null, trava: null, visto: { certo: 0, total: 0, previsto: 0 },
      // O acaso não é guardado na fita: voltar no tempo e olhar de novo sorteia de novo.
      acaso: sorteador(semente * 48271 + nivel * 69621 + 11),
      q: { fus, sin, bloch: [0, 0, 1], feito: [], gro: null, vezes: 0, onda: null }, linha: [],
      nave: { x: 0, y: 0, z: 60, yaw: 0, pitch: 0, roll: 0, v: VEL.normal, wy: 0, wp: 0 }
    };
    if (rec.muro) { const a = r() * Math.PI * 2; m.muro = { z: 1100, dupla: rec.dupla, poros: [0, 1, 2].map(i => Object.assign(lugar(a + i * 2.1, 85), { r: 38 })) }; }
    if (rec.fendas) {
      const a = r() * Math.PI * 2, ex = Math.cos(a), ey = Math.sin(a);
      m.fendas = { z: 1040, anteparo: 1040 + FENDA.L, ex, ey, aros: [-1, 1].map(l => ({ x: ex * l * FENDA.d / 2, y: ey * l * FENDA.d / 2, z: 1040, r: 25, lado: l })) };
    }
    if (rec.trava === 'circuito') m.trava = criarCircuito(r, nivel);
    if (rec.trava === 'grover') {
      const g = r() * Math.PI * 2;
      m.trava = { tipo: 'grover', aros: [1800, 1930, 2060].map((z, i) => Object.assign(lugar(g + i * 2.1, 34), { z, r: 27 })), chaves: Array.from({ length: 8 }, (_, i) => Object.assign(lugar(i * Math.PI / 4, 96), { z: 2230 })), certa: Math.floor(r() * 8), olhada: null };
      m.q.gro = Q.uniforme(8);
    }
    m.linha.push({ t: 0, q: m.q });
    m.hist[0] = Object.assign({}, m.nave);
    acertar(m);
    return m;
  }

  /* ---------- Fechadura de portas quânticas ---------- */
  function criarCircuito(r, nivel) {
    const COLUNAS = [1800, 1980, 2160], conj = nivel === 3 ? [['H', 'X', 'Z'], ['Z', 'H', 'X'], ['X', 'H', 'Z']] : [['H', 'S', 'X'], ['T', 'S', 'H'], ['H', 'T', 'Z']];
    const portas = []; COLUNAS.forEach((z, c) => { const g = r() * Math.PI * 2; conj[c].forEach((nome, i) => { const a = g + i * Math.PI * 2 / 3; portas.push({ nome, coluna: c, x: Math.cos(a) * 62, y: Math.sin(a) * 62, z, r: 24 }); }); });
    const minimo = nivel === 3 ? 2 : 3;
    for (let t = 0; ; t++) {
      let v = [0, 0, 1]; for (let c = 0; c < 3; c++) v = Q.aplicar(v, conj[c][Math.floor(r() * 3)]);
      const tr = { tipo: 'circuito', portas, alvo: v }, c = resolver(tr, [0, 0, 1], -1);
      if ((c && c.length >= minimo && Q.fidelidade([0, 0, 1], v) < .7) || t > 200) return tr;
    }
  }
  // Menor caminho de portas que leva o estado ao alvo, só com colunas à frente. null = daqui não dá mais.
  function resolver(trava, bloch, coluna) {
    let melhor = null;
    (function anda(v, c, lista) {
      if (melhor && lista.length >= melhor.length) return;
      if (Q.fidelidade(v, trava.alvo) > .995) { melhor = lista; return; }
      for (const p of trava.portas) if (p.coluna > c) anda(Q.aplicar(v, p.nome), p.coluna, lista.concat(p));
    })(bloch, coluna, []);
    return melhor;
  }

  /* ---------- Estado quântico ---------- */
  const ultimo = s => s.toques.length ? s.toques[s.toques.length - 1].t : -1e9;
  function mudar(m, q) { m.q = Object.assign({}, m.q, q); m.linha.push({ t: m.tick, q: m.q }); acertar(m); }
  function acertar(m) {   // põe cada objeto no lugar que o estado quântico diz
    for (const [lista, reg] of [[m.fusiveis, m.q.fus], [m.sinos, m.q.sin]]) lista.forEach((o, i) => {
      const p = reg.prob(i); o.p = [1 - p, p]; o.def = p < 1e-9 ? 0 : p > 1 - 1e-9 ? 1 : null;
      const l = o.lugares[o.def !== null ? o.def : p > .5 ? 1 : 0]; o.x = l.x; o.y = l.y;
    });
  }
  function medir(m, tipo, i, jeito) {
    const lista = tipo === 'fus' ? m.fusiveis : m.sinos, antes = lista.map(o => o.def), reg = m.q[tipo].copia(), previsto = reg.prob(i), r = reg.medir(i, m.acaso());
    mudar(m, { [tipo]: reg }); m.visto.total++; m.visto.certo += r.valor; m.visto.previsto += previsto;
    m.eventos.push({ tipo: 'colapso', que: tipo, i, lado: r.valor, p: r.p, jeito, juntos: lista.map((o, j) => j).filter(j => j !== i && antes[j] === null && lista[j].def !== null) });
  }
  function olhar(m) {
    const n = m.nave;
    if (m.q.onda) {          // olhar entre as fendas e o anteparo revela o caminho, e as faixas somem
      if (m.q.onda.coerente) { mudar(m, { onda: { lado: m.q.onda.lado, coerente: false } }); m.eventos.push({ tipo: 'qualFenda' }); }
      return;
    }
    if (m.fendas && m.fase === FASE.SINOS && n.z < m.fendas.anteparo) return m.eventos.push({ tipo: 'nadaAOlhar' });
    if (m.fase === FASE.FUSIVEIS) {
      const i = m.fusiveis.findIndex(f => !f.pego && f.def === null && Math.abs(f.z - n.z) < ALCANCE); if (i >= 0) return medir(m, 'fus', i, 'olhar');
    } else if (m.fase === FASE.SINOS) {
      const i = m.sinos.findIndex(s => s.def === null && Math.abs(s.z - n.z) < ALCANCE); if (i >= 0) return medir(m, 'sin', i, 'olhar');
    } else if (m.fase === FASE.FECHADURA && m.trava.tipo === 'grover' && m.trava.chaves[0].z - n.z < ALCANCE) return medirChaves(m);
    m.eventos.push({ tipo: 'nadaAOlhar' });
  }
  function medirChaves(m) {
    const a = m.q.gro, u = m.acaso(); let s = 0, i = 0; for (; i < 7; i++) { s += a[i] * a[i]; if (u < s) break; }
    const certa = i === m.trava.certa, p = a[m.trava.certa] ** 2; m.trava.olhada = { i, t: m.tick, certa };
    mudar(m, { gro: a.map((_, j) => j === i ? 1 : 0) });
    m.eventos.push({ tipo: 'chave', certa, p, i });
    if (certa) abrir(m); else mudar(m, { gro: Q.uniforme(8), vezes: 0 });
  }
  function abrir(m) { m.fase = FASE.ABERTO; m.eventos.push({ tipo: 'portalAberto' }); }

  /* ---------- Parede de tunelamento ---------- */
  function camadas(m, x, y) {
    const f = m.muro.poros.some(p => Math.hypot(x - p.x, y - p.y) < p.r);
    return PAREDE[m.muro.dupla ? f ? 'dupla' : 'duplaGrossa' : f ? 'fina' : 'grossa'];
  }
  const chance = (m, x, y, v) => Q.transmissao(Math.abs(v) / K, camadas(m, x, y));
  function mira(m) {      // onde a nave vai bater na parede se seguir reto
    const n = m.nave, t = (m.muro.z - n.z) / (Math.cos(n.yaw) * Math.cos(n.pitch)); if (!(t > 0)) return { x: n.x, y: n.y };
    const x = n.x - Math.sin(n.yaw) * Math.cos(n.pitch) * t, y = n.y + Math.sin(n.pitch) * t, d = Math.hypot(x, y), k = d > LIMITE ? LIMITE / d : 1; return { x: x * k, y: y * k };
  }

  /* ---------- Duas fendas ---------- */
  const barrada = x => Math.abs(Math.abs(x) - FENDA.faixa / 2) < FENDA.meia || Math.abs(Math.abs(x) - FENDA.faixa * 1.5) < FENDA.meia;
  const PONTOS = Array.from({ length: 82 }, (_, i) => (i - 40.5) * 4);
  // Chance de a nave chegar a cada faixa do anteparo. O comprimento de onda depende da velocidade (de Broglie).
  let feito = { v: 0, c: null, r: null };
  function padrao(m) {
    const c = !m.q.onda || m.q.onda.coerente; if (feito.v === m.nave.v && feito.c === c) return feito.r;   // mesma velocidade, mesmo resultado
    const o = { pontos: 12, d: FENDA.d, a: FENDA.a, L: FENDA.L, onda: FENDA.faixa * FENDA.d / FENDA.L * VEL.normal / Math.max(20, Math.abs(m.nave.v)), coerente: c };
    const p = PONTOS.map(x => Q.fendas(x, o)), soma = p.reduce((s, v) => s + v, 0); let livre = 0;
    for (let i = 0; i < p.length; i++) { p[i] /= soma; if (!barrada(PONTOS[i])) livre += p[i]; }
    feito = { v: m.nave.v, c, r: { x: PONTOS, p, livre } };
    return feito.r;
  }
  function cruzarFendas(m, ax, ay, az) {
    const n = m.nave, W = m.fendas, ida = n.z > az;
    if ((az < W.z) !== (n.z < W.z)) {
      if (!ida) { if (m.q.onda) mudar(m, { onda: null }); return; }      // na volta, passa livre e a onda se desfaz
      const f = m.fase === FASE.FUSIVEIS ? null : W.aros.find(a => atravessou(a, ax, ay, az, n.x, n.y, n.z));
      if (!f) { m.eventos.push({ tipo: m.fase === FASE.FUSIVEIS ? 'muroFechado' : 'foraDaFenda' }); rebater(m, az); return; }
      mudar(m, { onda: { lado: f.lado, coerente: true } }); m.eventos.push({ tipo: 'fenda' });
    } else if (ida && az < W.anteparo && n.z >= W.anteparo) {
      const p = padrao(m), u = m.acaso(); let s = 0, i = 0; for (; i < p.p.length - 1; i++) { s += p.p[i]; if (u < s) break; }
      const x = p.x[i], coerente = !!(m.q.onda && m.q.onda.coerente);
      if (barrada(x)) { n.z = az; n.v = -760; m.eventos.push({ tipo: 'barra', p: p.livre, coerente }); return; }
      const de = n.x * W.ex + n.y * W.ey, k = x - de; n.x += W.ex * k; n.y += W.ey * k;     // a onda chegou aqui: a nave aparece no ponto medido
      const h = Math.hypot(n.x, n.y); if (h > LIMITE) { n.x *= LIMITE / h; n.y *= LIMITE / h; }
      mudar(m, { onda: null }); m.eventos.push({ tipo: 'anteparo', p: p.livre, coerente });
    }
  }

  function ondeEsta(eco, t) { return t >= eco.t0 && t <= eco.t1 ? eco.caminho[t - eco.t0] : null; }
  function soar(m, sino, i, fonte) { sino.toques.push({ t: m.tick, fonte }); m.eventos.push({ tipo: 'sino', i, fonte }); }

  /* ---------- Voltar no tempo ---------- */
  function voltar(m) {
    if (!m.rebobinando) {
      m.rebobinando = true; m.frente = m.tick; m.piso = Math.max(m.chao, m.tick - VOLTA_MAX);
      m.sinosFrente = m.sinos.map(s => ({ x: s.x, y: s.y, z: s.z, r: s.r, def: s.def }));
      m.eventos.push({ tipo: 'volta' });
    }
    m.tick -= Math.min(3, m.tick - m.piso);
    Object.assign(m.nave, m.hist[m.tick]);
    for (const s of m.sinos) while (s.toques.length && ultimo(s) > m.tick) s.toques.pop();
    let mudou = false; while (m.linha.length > 1 && m.linha[m.linha.length - 1].t > m.tick) { m.linha.pop(); mudou = true; }
    if (mudou) { m.q = m.linha[m.linha.length - 1].q; acertar(m); }
  }

  function soltar(m) {
    m.rebobinando = false;
    let eco = null;
    if (m.frente - m.tick >= 30) {
      eco = { t0: m.tick, t1: m.frente, caminho: m.hist.slice(m.tick, m.frente + 1), marca: [], pinos: [] };
      for (let k = 1; k < eco.caminho.length; k++) {
        const a = eco.caminho[k - 1], b = eco.caminho[k];
        m.sinosFrente.forEach((s, i) => { if (s.def !== null && atravessou(s, a.x, a.y, a.z, b.x, b.y, b.z)) { eco.marca.push({ i, t: eco.t0 + k }); eco.pinos.push({ i, lado: s.def }); } });
      }
      m.ecos.push(eco);
      if (m.ecos.length > 3) m.ecos.shift();
    }
    // Voltar desfaz as medições, menos as que deixaram marca: o fusível que está na nave e o sino que o eco vai tocar.
    const fus = m.q.fus.copia(), sin = m.q.sin.copia();
    m.fusiveis.forEach((f, i) => { if (f.pego) fus.projetar(i, f.lado); });
    for (const e of m.ecos) for (const p of e.pinos) sin.projetar(p.i, p.lado);
    mudar(m, { fus, sin });
    m.eventos.push(eco ? { tipo: 'eco', util: eco.marca.length > 0 } : { tipo: 'semEco' });
  }

  function mover(m, c) {
    const n = m.nave, dt = 1 / TICKS;
    n.wy += (limita(c.x || 0, -1, 1) * 1.25 - n.wy) * .11;
    n.wp += (limita(c.y || 0, -1, 1) * 1.05 - n.wp) * .11;
    n.yaw += n.wy * dt;
    n.pitch = limita(n.pitch + n.wp * dt, -1.15, 1.15);
    if (!c.y) n.pitch *= .994;                     // sem comando, o nariz volta devagar para o meio
    n.roll += (n.wy * .42 - n.roll) * .08;
    const alvo = c.turbo ? VEL.turbo : c.freio ? VEL.freio : VEL.normal;
    n.v += (alvo - n.v) * .035;
    const cp = Math.cos(n.pitch);
    n.x -= Math.sin(n.yaw) * cp * n.v * dt;
    n.y += Math.sin(n.pitch) * n.v * dt;
    n.z += Math.cos(n.yaw) * cp * n.v * dt;
    const d = Math.hypot(n.x, n.y);
    let bate = false;
    if (d > LIMITE) { n.x *= LIMITE / d; n.y *= LIMITE / d; bate = true; }
    const zz = limita(n.z, 24, COMPRIMENTO - 20);
    if (zz !== n.z) { n.z = zz; bate = true; }
    if (bate && !m.raspando) {
      m.eventos.push({ tipo: 'escudo' });
      // Bater é "conversar" com o mundo de fora: o qubit da nave perde parte da superposição (decoerência).
      if (m.fase === FASE.FECHADURA && m.trava.tipo === 'circuito' && Math.hypot(m.q.bloch[0], m.q.bloch[1]) > .05) { mudar(m, { bloch: Q.descoerir(m.q.bloch, .7) }); m.eventos.push({ tipo: 'decoerencia' }); }
    }
    m.raspando = bate;
  }
  function rebater(m, az) { m.nave.z = az; m.nave.v = m.nave.v < 0 ? 200 : -260; }

  function passo(m, c) {
    if (m.fase === FASE.FIM) return;
    if (c.volta) { voltar(m); return; }
    if (m.rebobinando) soltar(m);
    const n = m.nave, ax = n.x, ay = n.y, az = n.z, cruzou = o => atravessou(o, ax, ay, az, n.x, n.y, n.z);
    m.tick++;
    if (c.olhar) olhar(m);
    mover(m, c);

    if (m.fendas) cruzarFendas(m, ax, ay, az);
    if (m.muro && (az < m.muro.z) !== (n.z < m.muro.z)) {
      const v = Math.abs(n.v), p = m.fase === FASE.FUSIVEIS ? 0 : chance(m, n.x, n.y, v), cam = camadas(m, n.x, n.y), passa = m.acaso() < p;
      m.eventos.push({ tipo: passa ? 'tunel' : p ? 'refletiu' : 'muroFechado', p, v, camadas: cam });
      if (!passa) rebater(m, az);
    }

    if (m.fase === FASE.FUSIVEIS) {
      m.fusiveis.forEach((f, i) => {
        if (f.pego) return;
        if (f.def === null && Math.abs(f.z - n.z) < ENCOSTA) medir(m, 'fus', i, 'perto');
        if (f.def !== null && cruzou(f)) { f.pego = true; f.lado = f.def; m.eventos.push({ tipo: 'fusivel', i, faltam: m.fusiveis.filter(q => !q.pego).length }); }
      });
      if (m.fusiveis.every(f => f.pego)) { m.fase = FASE.SINOS; m.eventos.push({ tipo: 'sinosLigados' }); }
    } else if (m.fase === FASE.SINOS) {
      m.sinos.forEach((s, i) => {
        if (s.def === null && Math.abs(s.z - n.z) < ENCOSTA) medir(m, 'sin', i, 'perto');
        if (s.def === null) return;
        if (cruzou(s)) soar(m, s, i, 'voce');
        for (const e of m.ecos) {
          const a = ondeEsta(e, m.tick - 1), b = ondeEsta(e, m.tick);
          if (a && b && atravessou(s, a.x, a.y, a.z, b.x, b.y, b.z)) soar(m, s, i, 'eco');
        }
      });
      if (m.sinos.every(s => m.tick - ultimo(s) <= JANELA)) {
        if (m.trava) { m.fase = FASE.FECHADURA; m.eventos.push({ tipo: 'fechadura', trava: m.trava.tipo }); } else abrir(m);
      }
    } else if (m.fase === FASE.FECHADURA) {
      const T = m.trava, ida = n.z > az;
      if (T.tipo === 'circuito') for (const p of T.portas) if (cruzou(p)) {
        // De costas, o aro faz a conta ao contrário (toda porta quântica pode ser desfeita).
        mudar(m, { bloch: Q.aplicar(m.q.bloch, p.nome, !ida), feito: m.q.feito.concat(p.nome + (ida ? '' : '⁻¹')) });
        m.eventos.push({ tipo: 'porta', nome: p.nome, ida, p: Q.fidelidade(m.q.bloch, T.alvo) });
      }
      if (T.tipo === 'grover') {
        for (const p of T.aros) if (cruzou(p)) { mudar(m, { gro: Q.grover(m.q.gro, T.certa, !ida), vezes: m.q.vezes + (ida ? 1 : -1) }); m.eventos.push({ tipo: 'grover', p: m.q.gro[T.certa] ** 2, vezes: m.q.vezes }); }
        if (az < T.chaves[0].z && n.z >= T.chaves[0].z) medirChaves(m);
      }
    }
    if (n.z > COMPRIMENTO - 30 && Math.hypot(n.x, n.y) < m.portal.r) {
      if (m.fase === FASE.ABERTO) { m.fase = FASE.FIM; m.eventos.push({ tipo: 'portal' }); }
      else if (m.fase === FASE.FECHADURA && m.trava.tipo === 'circuito') {   // o portal mede o qubit da nave
        const p = Q.fidelidade(m.q.bloch, m.trava.alvo);
        if (m.acaso() < p) { m.fase = FASE.FIM; m.eventos.push({ tipo: 'portal', p }); }
        else { mudar(m, { bloch: m.trava.alvo.map(x => -x), feito: ['medido'] }); m.erros = (m.erros || 0) + 1; m.eventos.push({ tipo: 'recusado', p }); rebater(m, az); }
      }
    }
    m.hist[m.tick] = Object.assign({}, n);
    if (m.tick > 1600) m.hist[m.tick - 1600] = undefined;
    m.chao = Math.max(m.chao, m.tick - 1590);
    m.ecos = m.ecos.filter(e => e.t1 > m.tick - VOLTA_MAX);
  }

  // Quando cada sino ainda vai ser tocado por um eco (em passos), ou null.
  function agenda(m) {
    return m.sinos.map((s, i) => {
      let melhor = null;
      for (const e of m.ecos) for (const q of e.marca) if (q.i === i && q.t > m.tick && (melhor === null || q.t < melhor)) melhor = q.t;
      return melhor === null ? null : melhor - m.tick;
    });
  }

  // O que o GPS deve mostrar agora. dica 'olhar' e 'volte' viram o texto do botão certo na tela.
  function rota(m) {
    const n = m.nave;
    if (m.fase === FASE.FUSIVEIS) {
      const f = m.fusiveis.find(q => !q.pego);
      return { alvo: f, nome: f.nome, dica: f.def === null ? Math.abs(f.z - n.z) < ALCANCE ? 'olhar' : 'Está em dois lugares ao mesmo tempo' : 'Passe por dentro do aro' };
    }
    if (m.fase === FASE.SINOS) {
      if (m.muro && n.z < m.muro.z) {
        const p = m.muro.poros.reduce((a, b) => Math.hypot(a.x - n.x, a.y - n.y) < Math.hypot(b.x - n.x, b.y - n.y) ? a : b);
        return { alvo: { x: p.x, y: p.y, z: m.muro.z, r: p.r }, nome: 'Ponto fino da parede', dica: 'muro', muro: true };
      }
      if (m.fendas && n.z < m.fendas.anteparo) {
        if (m.q.onda) return { alvo: { x: n.x, y: n.y, z: m.fendas.anteparo, r: 40 }, nome: 'Anteparo', dica: m.q.onda.coerente ? 'NÃO olhe: você sai numa faixa clara' : 'Você olhou: as faixas sumiram', onda: true };
        const f = m.fendas.aros.reduce((a, b) => Math.hypot(a.x - n.x, a.y - n.y) < Math.hypot(b.x - n.x, b.y - n.y) ? a : b);
        return { alvo: f, nome: 'Fenda', dica: 'Entre por uma: você vai passar pelas duas', fendas: true };
      }
      const ag = agenda(m), livres = m.sinos.map((s, i) => i).filter(i => ag[i] === null && m.tick - ultimo(m.sinos[i]) > JANELA);
      const recente = m.sinos.findIndex(s => { const u = s.toques[s.toques.length - 1]; return u && u.fonte === 'voce' && m.tick - u.t < 420; });
      const espera = ag.filter(x => x !== null);
      if (recente >= 0 && n.z > m.sinos[0].z - 60 && livres.length) return { alvo: m.sinos[livres[0]], nome: 'Sino ' + m.sinos[livres[0]].nome, dica: 'volte', voltar: true };
      const i = livres.length ? livres[0] : 0, s = m.sinos[i];
      if (s.def === null) return { alvo: s, nome: 'Sino ' + s.nome, dica: Math.abs(s.z - n.z) < ALCANCE ? 'olhar' : 'Está em dois lugares ao mesmo tempo' };
      return { alvo: s, nome: 'Sino ' + s.nome, dica: espera.length ? 'eco' : 'Toque este sino primeiro', eco: espera.length ? Math.max.apply(null, espera) : null };
    }
    if (m.fase === FASE.FECHADURA) {
      const T = m.trava;
      if (T.tipo === 'circuito') {
        const col = T.portas.reduce((c, p) => p.z <= n.z ? Math.max(c, p.coluna) : c, -1), chave = m.linha.length + ':' + col;
        if (m._rota !== chave) { m._rota = chave; m._plano = resolver(T, m.q.bloch, col); m._volta = m._plano ? null : resolver(T, m.q.bloch, -1); }
        const p = Q.fidelidade(m.q.bloch, T.alvo);
        // Coluna que não interessa: passa pelo corredor do meio, onde não há porta nenhuma.
        const zs = [1800, 1980, 2160], livre = m._plano && col < 2 && (!m._plano.length || m._plano[0].coluna > col + 1) ? { x: 0, y: 0, z: zs[col + 1], r: 27 } : null;
        if (livre) return { alvo: livre, nome: 'Corredor do meio', dica: m._plano.length ? 'Passe sem tocar nas portas daqui' : 'O estado está certo: não toque em mais nada', p };
        if (m._plano && !m._plano.length) return { alvo: m.portal, nome: 'Portal', dica: 'O estado está certo: entre!', p };
        if (m._plano) return { alvo: m._plano[0], nome: 'Porta ' + m._plano[0].nome, dica: m._plano.length > 1 ? 'Faltam ' + m._plano.length + ' portas' : 'Falta 1 porta', p };
        const alvo = m._volta && m._volta[0] || T.portas[0];
        return { alvo: { x: 0, y: 0, z: 1740, r: 27 }, nome: 'Porta ' + alvo.nome, dica: 'volte', voltar: true, p };
      }
      const p = m.q.gro[T.certa] ** 2, prox = T.aros.find(a => a.z > n.z + 4);
      if (m.q.vezes === 2) return { alvo: { x: 0, y: 0, z: T.chaves[0].z, r: 96 }, nome: 'Roda das chaves', dica: 'olhar', p };
      if (m.q.vezes < 2 && prox && T.aros.length - T.aros.indexOf(prox) >= 2 - m.q.vezes) return { alvo: prox, nome: 'Aro de Grover', dica: 'Passe duas vezes, nem mais nem menos', p };
      return { alvo: T.aros[0], nome: 'Aro de Grover', dica: 'volte', voltar: true, p };
    }
    return { alvo: m.portal, nome: 'Portal aberto', dica: 'Atravesse o polo positivo' };
  }

  // Piloto automático: usado na abertura do jogo e pelos testes.
  function mirar(n, alvo) {
    const dx = alvo.x - n.x, dy = alvo.y - n.y, dz = alvo.z - n.z, d = Math.hypot(dx, dy, dz) || 1;
    let e = Math.atan2(-dx, dz) - n.yaw;
    e = Math.atan2(Math.sin(e), Math.cos(e));
    return { x: limita(e * 3.2, -1, 1), y: limita((Math.asin(dy / d) - n.pitch) * 3.2, -1, 1) };
  }

  return { TICKS, COMPRIMENTO, RAIO, LIMITE, JANELA, VOLTA_MAX, VEL, FASE, ALCANCE, K, PAREDE, FENDA, padrao, barrada, receita, criar, passo, rota, agenda, ondeEsta, ultimo, mirar, mira, chance, camadas, resolver, sorteador, atravessou, limita };
})();
if (typeof module !== 'undefined') module.exports = Mundo;
