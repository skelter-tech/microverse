'use strict';
/* O safari: um jipe que anda sozinho por dentro da pilha, no nível da rua, e a sociedade que vive ali.
   A cidade é a mesma da nave (../nave/cidade.js). Os moradores são animados na placa de vídeo. */
const Viagem = (() => {
  const RAIO = 260, COMP = 2400, RUA = 12.5 / 51 * Math.PI * 2, FIM = 2215, PI2 = Math.PI * 2, sorte = Mundo.sorteador;
  const X = [-Math.sin(RUA), Math.cos(RUA), 0], Y = [-Math.cos(RUA), -Math.sin(RUA), 0], BASE = [Math.cos(RUA) * RAIO, Math.sin(RUA) * RAIO, 0];   // eixos da rua: lado, cima, origem
  const BAIRROS = [
    { z: 0, nome: 'Rua da Chegada', guia: 'Bem-vindo ao safari. Eles moram aqui dentro e nunca viram o lado de fora. Para eles, você é o visitante gigante.' },
    { z: 430, nome: 'Vila dos Pedais', guia: 'Aqui se pedala o dia inteiro. É deles que sai a energia. Eles acham que é tradição.' },
    { z: 860, nome: 'Oficina das Contas', guia: 'Estes são os conferentes. Cada um pega um número e refaz a conta. Ninguém confia em número sem prova.' },
    { z: 1290, nome: 'Praça da Discordância', guia: 'Metade acha uma coisa, metade acha outra. Eles conversam com os vizinhos e vão mudando de cor até combinar.' },
    { z: 1700, nome: 'Observatório', guia: 'Não se assuste com os telescópios. Você veio observar, e eles também.' },
    { z: 2040, nome: 'A Bateria', guia: 'Chegamos. Dentro desta bateria mora o Oráculo. Entregue a ele o que você quiser entender.' }
  ];
  const NOMES = ['Volta', 'Ampério', 'Lítia', 'Ohmar', 'Faísca', 'Joana Joule', 'Watson', 'Catódia', 'Ânodo', 'Quilo', 'Mili', 'Elétria', 'Polo', 'Nequi', 'Zinca', 'Galvão', 'Dínamo', 'Tesla da Silva', 'Fusina', 'Terra', 'Neutro', 'Fase', 'Relé', 'Diodo'];
  const FALAS = [
    ['veio ver você passar', 'Disseram que ele tem dez dedos. DEZ.', 'Acena, que talvez ele acene de volta.', 'Será que o mundo dele também fica dentro de alguma coisa?', 'Minha avó viu um visitante uma vez. Ninguém acreditou.'],
    ['pedala na Vila dos Pedais', 'Se eu parar, alguma coisa apaga lá fora. Dizem.', 'Pedalo há seis anos e nunca saí do lugar.', 'O segredo é não perguntar para onde vai a energia.', 'Hoje já fiz três voltas ao mundo sem sair da calçada.'],
    ['confere contas na Oficina', 'Nove vezes sete, 63. De novo. 63. Agora pode passar.', 'Desconfio de todo total que termina em zero.', 'Quando não sei, eu digo que não sei. É a regra da casa.', 'O erro quase nunca está onde ele aparece.'],
    ['debate na Praça da Discordância', 'Eu discordo, mas só até me convencerem.', 'Mudei de ideia duas vezes hoje. Recorde pessoal.', 'Meu vizinho pensa diferente. Já estou quase concordando.', 'Se todo mundo concorda rápido demais, eu confiro de novo.'],
    ['observa visitantes no Observatório', 'Anote aí: ele piscou.', 'Ele olha para nós como se não estivesse sendo olhado.', 'Olhar muda o que é olhado. Vale para nós e vale para ele.', 'Tese: o visitante também é observado por alguém maior.'],
    ['guarda a Bateria', 'O Oráculo não adivinha. Ele confere.', 'Traga a pergunta inteira, não só a parte bonita.', 'Quem entra com um erro costuma sair com três. É assim que melhora.', 'Lá dentro tem outra bateria. E dentro dela, outra.']
  ];
  const VERT_G = `attribute vec3 p,n,c,o;attribute vec4 a;uniform mat4 VP;uniform vec3 EX,EY,B,cam;uniform float tempo,acordo,festa;varying vec3 vP,vN,vC;varying float vB;
  mat2 g(float t){float c=cos(t),s=sin(t);return mat2(c,s,-s,c);}
  void main(){
   vec3 q=p,m=n,cor=c;float f=a.x,k=a.y,parte=a.z,yaw=a.w,t=tempo;vec3 e=o;
   float ld=q.x<0.?-1.:1.;
   if(k>5.5&&k<6.5){float d=cos(yaw)>0.?1.:-1.;e.z+=d*(mod(t*(4.+f*.5)+f*37.,120.)-60.);q.y+=abs(sin(t*5.+f))*.22;if(parte>3.5)q.z+=sin(t*5.+f+(ld>0.?3.14:0.))*.7;if(parte>1.5&&parte<2.5)q.z+=sin(t*5.+f+(ld>0.?0.:3.14))*.6;}
   vec3 v=cam-e;float dist=length(v),olha=1.-smoothstep(60.,130.,dist),alvo=atan(v.x,v.z);
   float da=mod(alvo-yaw+3.14159,6.28318)-3.14159;
   if(k<.5||k>4.5&&k<5.5){yaw+=da*olha;if(parte>1.5&&parte<2.5&&ld>0.){float w=olha*(.6+.4*sin(t*7.+f));q.y+=w*2.1;q.x+=w*.35*sin(t*7.+f);}q.y+=olha*max(0.,sin(t*4.+f*2.))*.5;}
   if(k>.5&&k<1.5){float w=t*(5.+mod(f,2.))+f;if(parte>3.5){q.y+=sin(w+(ld>0.?3.14:0.))*.45;q.z+=cos(w+(ld>0.?3.14:0.))*.45;}else if(parte<2.5)q.y+=sin(w*2.)*.07;}
   if(k>1.5&&k<2.5&&parte>1.5&&parte<2.5)q.y+=max(0.,sin(t*6.+f+ld))*.9;
   if(k>2.5&&k<3.5){float op=step(fract(f*.618),acordo);vec3 lado=mix(vec3(1.,.55,.3),vec3(.35,.95,.85),op);if(parte<.5||parte>1.5&&parte<2.5)cor=lado;if(parte>1.5&&parte<2.5)q.y+=(sin(t*3.+f*5.)*.5+.5)*1.6;}
   if(k>3.5&&k<4.5)yaw+=da;
   if(festa>0.&&k<6.5)q.y+=festa*abs(sin(t*6.+f*3.))*1.2;
   if(parte>.5&&parte<1.5||parte>2.5&&parte<3.5){float r=clamp(da,-1.2,1.2)*olha*(k<.5||k>3.5&&k<5.5?0.:1.);q.xz=g(-r)*q.xz;m.xz=g(-r)*m.xz;}
   q.xz=g(-yaw)*q.xz;m.xz=g(-yaw)*m.xz;
   vec3 w=B+EX*(e.x+q.x)+EY*(e.y+q.y)+vec3(0.,0.,e.z+q.z);
   vP=w;vN=EX*m.x+EY*m.y+vec3(0.,0.,m.z);vC=cor;vB=parte>2.5&&parte<3.5?1.:0.;gl_Position=VP*vec4(w,1.);
  }`;
  const FRAG_G = `precision highp float;varying vec3 vP,vN,vC;varying float vB;uniform vec3 olho,nevoa,EY;
  void main(){float l=.52+.38*max(dot(normalize(vN),EY),0.)+.25*max(dot(normalize(vN),normalize(olho-vP)),0.);vec3 c=mix(vC*l,vC,vB);float d=distance(vP,olho);gl_FragColor=vec4(mix(c,nevoa,1.-exp(-pow(d/760.,1.7))),1.);}`;

  /* ---------- Quem mora aqui ---------- */
  function povo() {
    const r = sorte(77), G = [], d = [], pele = ['#ffd9a0', '#a8f0d8', '#ffb3c8', '#c9c2ff', '#ffe777', '#9fdcff'].map(rgb), roupa = ['#ff6b8b', '#5f7bff', '#ffa94d', '#38c9a5', '#b06bff', '#f2f2ff', '#e0564a'].map(rgb);
    const quem = (x, z, k, yaw, b, h) => G.push({ x, y: (h || 0) + x * x / (2 * RAIO), z, k, yaw, f: r() * 40, b, nome: NOMES[Math.floor(r() * NOMES.length)], fala: 1 + Math.floor(r() * 4), t: .85 + r() * .35 });
    const lado = () => r() < .5 ? -1 : 1, calcada = () => 11 + r() * 7;
    for (let i = 0; i < 150; i++) { const s = lado(); quem(s * calcada(), 40 + r() * 380, r() < .75 ? 0 : 6, r() < .5 ? 0 : Math.PI, 0); }
    for (let i = 0; i < 96; i++) { const s = i % 2 ? 1 : -1, n = Math.floor(i / 2); quem(s * (12 + n % 2 * 5), 450 + Math.floor(n / 2) * 15.5 + n % 2 * 6, 1, -s * Math.PI / 2, 1, 1.1); }
    for (let i = 0; i < 100; i++) { const s = i % 2 ? 1 : -1, n = Math.floor(i / 2); quem(s * (12.5 + n % 2 * 5), 880 + Math.floor(n / 2) * 15.5 + n % 2 * 5, 2, -s * Math.PI / 2, 2); }
    for (let i = 0; i < 230; i++) { const s = lado(); quem(s * (10 + r() * 9), 1300 + Math.pow(r(), .8) * 370, 3, r() * PI2, 3); }
    for (let i = 0; i < 90; i++) { const s = i % 2 ? 1 : -1, n = Math.floor(i / 2); quem(s * (12 + n % 3 * 3.4), 1715 + n * 6.7, 4, 0, 4, n % 3 * .9); }
    for (let i = 0; i < 170; i++) { const a = r() * PI2, R = 21 + r() * 14, x = Math.cos(a) * R, z = 2270 + Math.sin(a) * R; if (Math.abs(x) < 8 && z < 2270) continue; quem(x, z, 5, 0, 5); }
    for (let i = 0; i < 90; i++) quem(lado() * (9 + r() * 3), 60 + r() * 1960, 6, r() < .5 ? 0 : Math.PI, -1);
    G.sort((a, b) => a.z - b.z);
    const P = (g, p, n, c, parte) => d.push(p[0] * g.t, p[1] * g.t, p[2] * g.t, n[0], n[1], n[2], c[0], c[1], c[2], g.x, g.y, g.z, g.f, g.k, parte, g.yaw);
    const quad = (g, a, b, c, e, n, co, pt) => { for (const v of [a, b, c, a, c, e]) P(g, v, n, co, pt); };
    // Caixa que afina em cima: x, y, z do centro da base; larguras embaixo e em cima.
    const caixa = (g, x, y, z, w, h, l, e, co, pt) => { const q = (i, j, k) => [x + i * w * (j ? e : 1), y + (j ? h : 0), z + k * l * (j ? e : 1)]; quad(g, q(-1, 0, 1), q(1, 0, 1), q(1, 1, 1), q(-1, 1, 1), [0, 0, 1], co, pt); quad(g, q(1, 0, -1), q(-1, 0, -1), q(-1, 1, -1), q(1, 1, -1), [0, 0, -1], co, pt); quad(g, q(1, 0, 1), q(1, 0, -1), q(1, 1, -1), q(1, 1, 1), [1, 0, 0], co, pt); quad(g, q(-1, 0, -1), q(-1, 0, 1), q(-1, 1, 1), q(-1, 1, -1), [-1, 0, 0], co, pt); quad(g, q(-1, 1, 1), q(1, 1, 1), q(1, 1, -1), q(-1, 1, -1), [0, 1, 0], co, pt); };
    const inicio = [], PASSO = 40; let fila = 0;
    for (const g of G) {
      while (g.z >= fila * PASSO) { inicio.push(d.length / 16); fila++; }
      const c = roupa[Math.floor(r() * roupa.length)], s = pele[Math.floor(r() * pele.length)], esc = [.12, .08, .2], bar = r();
      caixa(g, 0, .9, 0, .75, 1.7, .5, .72, c, 0); caixa(g, -.38, 0, 0, .2, 1, .22, 1, esc, 4); caixa(g, .38, 0, 0, .2, 1, .22, 1, esc, 4);
      caixa(g, -.92, 1.3, .1, .17, 1, .17, 1, s, 2); caixa(g, .92, 1.3, .1, .17, 1, .17, 1, s, 2);
      caixa(g, 0, 2.65, 0, .72, 1.15, .6, .9, s, 1);
      for (const e of [-.3, .3]) { quad(g, [e - .2, 3.05, .64], [e + .2, 3.05, .64], [e + .2, 3.5, .62], [e - .2, 3.5, .62], [0, 0, 1], [1, 1, 1], 3); quad(g, [e - .09, 3.12, .68], [e + .09, 3.12, .68], [e + .09, 3.35, .67], [e - .09, 3.35, .67], [0, 0, 1], [.06, .03, .12], 3); }
      if (bar < .55) { caixa(g, 0, 3.8, 0, .07, .6, .07, 1, esc, 1); caixa(g, 0, 4.4, 0, .18, .32, .18, 1, [1, .85, .3], 3); } else if (bar < .8) caixa(g, 0, 3.8, 0, .55, .5, .5, .5, c, 1);
      if (g.k === 4) { caixa(g, 0, 2.2, 1, .22, .5, 1.3, 1, [.95, .75, .3], 1); quad(g, [-.3, 2.1, 2.35], [.3, 2.1, 2.35], [.3, 2.8, 2.35], [-.3, 2.8, 2.35], [0, 0, 1], [.5, 1, .95], 3); }
      if (g.k === 3) { caixa(g, .92, 2.2, .1, .06, 1.6, .06, 1, esc, 2); caixa(g, .92, 3.8, .1, .6, .8, .06, 1, c, 2); }
    }
    while (fila * PASSO <= COMP + PASSO) { inicio.push(d.length / 16); fila++; }
    return { G, dados: new Float32Array(d), inicio, PASSO };
  }
  const rgb = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  // O que não se mexe na rua: calçada, bicicletas, bancadas, palco, bandeirinhas e o corpo da bateria.
  function mobilia() {
    const m = Cidade.malha(1 << 20), r = sorte(5), cx = (x, y, z, w, h, l, co, k) => m.caixa(x - w, y + x * x / (2 * RAIO), z - l, x + w, y + h + x * x / (2 * RAIO), z + l, co, k || 0), madeira = [.62, .4, .35], metal = [.45, .42, .6], luz = [1, .86, .37], menta = [.4, 1, .85];
    for (let z = 20; z < 2040; z += 40) for (const s of [-1, 1]) { cx(s * 14.5, .02, z, 6, .35, 19.6, [.42, .3, .58]); cx(s * 8.8, 0, z, .16, 8, .16, metal); cx(s * 8.8, 8, z, .6, .8, .6, luz, 4); }
    for (let i = 0; i < 96; i++) { const s = i % 2 ? 1 : -1, n = Math.floor(i / 2), x = s * (12 + n % 2 * 5), z = 450 + Math.floor(n / 2) * 15.5 + n % 2 * 6; cx(x, .4, z, .9, .25, .2, metal); cx(x, .6, z, .3, 1.4, .3, [.2, .15, .3]); }
    for (let i = 0; i < 100; i++) { const s = i % 2 ? 1 : -1, n = Math.floor(i / 2), x = s * (10.4 + n % 2 * 5), z = 880 + Math.floor(n / 2) * 15.5 + n % 2 * 5; cx(x, .3, z, .8, 1.7, 2, madeira); cx(x, 2, z + (r() - .5), .45, .08, .6, [1, .98, .9], 4); }
    for (let i = 0; i < 90; i++) { const s = i % 2 ? 1 : -1, n = Math.floor(i / 2); if (n % 3) cx(s * (12 + n % 3 * 3.4), .3, 1715 + n * 6.7, 1.7, n % 3 * .9, 2.2, madeira); }
    for (let z = 90; z < 2040; z += 110) for (let i = -7; i <= 7; i++) { const x = i * 1.25, y = 13 - (1 - i * i / 49) * 2.6; m.tri([x - .5, y, z], [x + .5, y, z], [x, y - 1.3, z], [[1, .42, .55], [.4, 1, .85], [1, .86, .37]][(i + 21) % 3], 4); }
    // A bateria
    const Z = 2270, N = 28, anel = (R0, y0, R1, y1, co, k) => { for (let i = 0; i < N; i++) { const a = i / N * PI2, b = (i + 1) / N * PI2, q = (a + b) / 2; m.quad([Math.cos(a) * R0, y0, Z + Math.sin(a) * R0], [Math.cos(b) * R0, y0, Z + Math.sin(b) * R0], [Math.cos(b) * R1, y1, Z + Math.sin(b) * R1], [Math.cos(a) * R1, y1, Z + Math.sin(a) * R1], [Math.cos(q), R0 > R1 ? .6 : 0, Math.sin(q)], co, 1, 1, k); } };
    anel(17, 0, 17, 3, metal, 0); anel(17, 3, 15, 4, luz, 4); anel(14, 4, 14, 6, [.2, .14, .32], 0); anel(14, 42, 14, 46, [.95, .55, .25], 0); anel(14, 46, 5, 47.5, [.85, .7, .5], 0); anel(5, 47.5, 5, 52, metal, 0); anel(5, 52, 0, 52.4, luz, 4);
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI2 + .39; m.caixa(Math.cos(a) * 14 - .5, 6, Z + Math.sin(a) * 14 - .5, Math.cos(a) * 14 + .5, 42, Z + Math.sin(a) * 14 + .5, metal, 0); }
    return m;
  }
  function jipe() {
    const m = Cidade.malha(), a = [.98, .7, .25], b = [.16, .1, .26], c = [.75, .5, .2];
    m.caixa(-3.4, -5.2, 4.4, 3.4, -3.1, 11, a, 0); m.caixa(-2.6, -3.1, 5.4, 2.6, -2.7, 10.4, c, 0); m.caixa(-4.4, -5.4, 8, -3.4, -3.6, 11.2, b, 0); m.caixa(3.4, -5.4, 8, 4.4, -3.6, 11.2, b, 0);
    m.caixa(-2.9, -3.7, 11, -2.1, -2.9, 11.2, [1, .95, .7], 4); m.caixa(2.1, -3.7, 11, 2.9, -2.9, 11.2, [1, .95, .7], 4);
    m.caixa(-3.5, -3.4, 4.1, 3.5, -2.9, 4.5, b, 0); for (const s of [-1, 1]) m.caixa(s * 3.4 - .1, -3, 4.1, s * 3.4 + .1, 2.6, 4.3, b, 0); m.caixa(-3.5, 2.6, 4.1, 3.5, 2.85, 4.3, b, 0);
    for (const s of [-1, 1]) { m.caixa(s * 3.5 - .12, 2.6, -8, s * 3.5 + .12, 2.85, 4.2, b, 0); m.caixa(s * 3.5 - .12, -4, -6, s * 3.5 + .12, 2.7, -5.7, b, 0); m.caixa(s * 3.5 - .15, -4.6, -6, s * 3.5 + .15, -3.6, 4.2, a, 0); }
    return m;
  }

  /* ---------- Desenho ---------- */
  let gl, P1, P2, U = {}, V = {}, cidade, obj = {}, gente, pal, tela, larg = 1, alt = 1, escala = 1, cam = null;
  const VP = new Float32Array(16), M = new Float32Array(16), vet = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], esc = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], uni = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
  const mundo = (x, y, z) => [BASE[0] + X[0] * x + Y[0] * y, BASE[1] + X[1] * x + Y[1] * y, z];
  function programa(v, f, at) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(q)); gl.attachShader(p, q); } at.forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p)); return p; }
  function enviar(dados, n) { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, dados, gl.STATIC_DRAW); return { b, n }; }
  function erguer(camada) { if (cidade) gl.deleteBuffer(cidade.b); const c = Cidade.construir(4 + camada * 3, 1 + camada, RAIO, COMP); cidade = Object.assign(enviar(c.malha.dados(), c.malha.vertices()), { inicio: c.inicio, corpo: c.corpo, PASSO: c.PASSO }); pal = c.paleta; }
  function iniciar(t) {
    tela = t; gl = t.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) return false; montar();
    t.addEventListener('webglcontextlost', e => e.preventDefault()); t.addEventListener('webglcontextrestored', () => { cidade = null; montar(); }); return true;
  }
  function montar() {
    P1 = programa(Desenho.VERT, Desenho.FRAG, ['p', 'n', 'c', 't']); P2 = programa(VERT_G, FRAG_G, ['p', 'n', 'c', 'o', 'a']);
    for (const u of ['VP', 'M', 'olho', 'nevoa', 'eixo', 'janela', 'tinta', 'tempo', 'energia', 'alfa', 'volta', 'brilho']) U[u] = gl.getUniformLocation(P1, u); for (const u of ['VP', 'EX', 'EY', 'B', 'cam', 'tempo', 'acordo', 'festa', 'olho', 'nevoa']) V[u] = gl.getUniformLocation(P2, u);
    gl.enable(gl.DEPTH_TEST); erguer(0); const g = povo(); gente = Object.assign(enviar(g.dados, g.dados.length / 16), { inicio: g.inicio, PASSO: g.PASSO, G: g.G });
    const mb = mobilia(), jp = jipe(), n = Cidade.malha(), N = 28; for (let i = 0; i < N; i++) { const a = i / N * PI2, b = (i + 1) / N * PI2; n.quad([Math.cos(a), 0, Math.sin(a)], [Math.cos(b), 0, Math.sin(b)], [Math.cos(b), 1, Math.sin(b)], [Math.cos(a), 1, Math.sin(a)], [Math.cos(a), 0, Math.sin(a)], [1, 1, 1], 1, 1, 4); }
    obj = { mob: enviar(mb.dados(), mb.vertices()), jipe: enviar(jp.dados(), jp.vertices()), carga: enviar(n.dados(), n.vertices()), ovni: (o => enviar(o.dados(), o.vertices()))(Cidade.disquinho()) };
  }
  function medir() { larg = innerWidth; alt = innerHeight; const i = gl.getExtension('WEBGL_debug_renderer_info'), fraca = !i || /Intel|Mali|Adreno|PowerVR|SwiftShader|Basic/i.test(gl.getParameter(i.UNMASKED_RENDERER_WEBGL)), e = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt((fraca ? 1.1e6 : 4e6) / (larg * alt))) * escala; tela.width = Math.max(2, Math.round(larg * e)); tela.height = Math.max(2, Math.round(alt * e)); }
  function camera(s) {
    const e = mundo(s.x || 0, s.y, s.z), cy = Math.cos(s.yaw), sy = Math.sin(s.yaw), cp = Math.cos(s.pitch), sp = Math.sin(s.pitch), f = uni([X[0] * sy * cp + Y[0] * sp, X[1] * sy * cp + Y[1] * sp, cy * cp]), r = uni(vet(f, Y)), u = vet(r, f), a = larg / alt, fy = (a < 1 ? 1 : 1.25) * (s.zoom || 1), N = .6, F = 2600;
    cam = { e, f, r, u, fx: fy / a, fy, s }; const W = [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -esc(r, e), -esc(u, e), esc(f, e), 1], P = [cam.fx, 0, 0, 0, 0, fy, 0, 0, 0, 0, (F + N) / (N - F), -1, 0, 0, 2 * F * N / (N - F), 0];
    for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) { let t = 0; for (let k = 0; k < 4; k++) t += P[k * 4 + l] * W[c * 4 + k]; VP[c * 4 + l] = t; }
  }
  function projetar(x, y, z) { const p = mundo(x, y, z), v = [p[0] - cam.e[0], p[1] - cam.e[1], p[2] - cam.e[2]], d = esc(v, cam.f); return d < 1 ? null : { x: (esc(v, cam.r) / d * cam.fx * .5 + .5) * larg, y: (.5 - esc(v, cam.u) / d * cam.fy * .5) * alt, d }; }
  function matriz(x, y, z, p, s) { const q = s || [1, 1, 1]; for (let i = 0; i < 3; i++) { M[i] = x[i] * q[0]; M[4 + i] = y[i] * q[1]; M[8 + i] = z[i] * q[2]; M[12 + i] = p[i]; } M[3] = M[7] = M[11] = 0; M[15] = 1; return M; }
  function por(o, m, cor, br) { gl.bindBuffer(gl.ARRAY_BUFFER, o.b); for (let i = 0; i < 4; i++) gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 48, i * 12); gl.uniformMatrix4fv(U.M, false, m); gl.uniform3fv(U.tinta, cor || [1, 1, 1]); gl.uniform1f(U.brilho, br || 1); gl.drawArrays(gl.TRIANGLES, 0, o.n); }
  // s: { x, y, z, yaw, pitch, zoom, t, energia, acordo, festa, carga, jipe }
  function desenhar(s) {
    const en = s.energia, nevoa = pal.fundo.map((c, i) => c + (pal.nevoa[i] - c) * (.25 + .5 * en)), t = s.t % 600; camera(s); gl.viewport(0, 0, tela.width, tela.height); gl.clearColor(nevoa[0], nevoa[1], nevoa[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const frente = cam.f[2], ate = 1250, faixa = (o, tras) => { const n = o.inicio.length - 1, a = Math.max(0, Math.min(n, Math.floor((s.z - (frente > .75 ? 30 : ate * tras)) / o.PASSO))), b = Math.max(0, Math.min(n, Math.ceil((s.z + (frente < -.75 ? 30 : ate * tras)) / o.PASSO))); return [o.inicio[a], o.inicio[b] - o.inicio[a]]; };
    gl.useProgram(P2); gl.bindBuffer(gl.ARRAY_BUFFER, gente.b); for (let i = 0; i < 5; i++) gl.enableVertexAttribArray(i); for (let i = 0; i < 4; i++) gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 64, i * 12); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 64, 48);
    gl.uniformMatrix4fv(V.VP, false, VP); gl.uniform3fv(V.EX, X); gl.uniform3fv(V.EY, Y); gl.uniform3fv(V.B, BASE); gl.uniform3f(V.cam, s.x || 0, s.y, s.z); gl.uniform1f(V.tempo, t); gl.uniform1f(V.acordo, s.acordo); gl.uniform1f(V.festa, s.festa || 0); gl.uniform3fv(V.olho, cam.e); gl.uniform3fv(V.nevoa, nevoa);
    const [pi, pn] = faixa(gente, .24); if (pn > 0) gl.drawArrays(gl.TRIANGLES, pi, pn); gl.disableVertexAttribArray(4);
    gl.useProgram(P1); gl.uniformMatrix4fv(U.VP, false, VP); gl.uniform3fv(U.olho, cam.e); gl.uniform3fv(U.nevoa, nevoa); gl.uniform3fv(U.eixo, pal.eixo); gl.uniform3fv(U.janela, pal.janela); gl.uniform1f(U.tempo, t); gl.uniform1f(U.energia, en); gl.uniform1f(U.alfa, 1); gl.uniform1f(U.volta, 0);
    if (s.jipe) { const b = Math.sin(s.t * 9) * .04 * s.anda; por(obj.jipe, matriz(X, Y, [0, 0, 1], mundo(0, s.y + b, s.z))); }
    por(obj.mob, matriz(X, Y, [0, 0, 1], BASE), null, .5 + .6 * en);
    if (s.carga > .01) por(obj.carga, matriz(X, Y, [0, 0, 1], mundo(0, 6, 2270), [12.5, 36 * s.carga, 12.5]), [.3 + .1 * Math.sin(t * 3), .95, .8], .62 + .1 * Math.sin(t * 5));
    gl.bindBuffer(gl.ARRAY_BUFFER, cidade.b); for (let i = 0; i < 4; i++) gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 48, i * 12); gl.uniformMatrix4fv(U.M, false, IDENT); gl.uniform3f(U.tinta, 1, 1, 1); gl.uniform1f(U.brilho, .35 + .75 * en); const [ci, cn] = faixa(cidade, 1); gl.drawArrays(gl.TRIANGLES, ci, cn); gl.drawArrays(gl.TRIANGLES, cidade.corpo, cidade.n - cidade.corpo);
    for (let i = 0; i < 10; i++) { const d = i % 2 ? 1 : -1, a = i * 1.7 + Math.sin(t * .2 + i) * .15, R = 150 + i * 37 % 40, z = 80 + ((i * 331 + t * d * (26 + i % 5 * 9)) % 2240 + 2240) % 2240; if (Math.abs(z - s.z) > 700) continue; const c = [-Math.cos(a), -Math.sin(a), 0]; por(obj.ovni, matriz(uni(vet(c, [0, 0, d])), c, [0, 0, d], [Math.cos(a) * R, Math.sin(a) * R, z]), null, .5 + .6 * en); }
  }
  const IDENT = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  // Quem está debaixo do dedo?
  function quem(px, py, t) { let m = null; for (const g of gente.G) { if (Math.abs(g.z - cam.s.z) > 190) continue; let z = g.z; if (g.k === 6) z += (Math.cos(g.yaw) > 0 ? 1 : -1) * (((t % 600) * (4 + g.f * .5) + g.f * 37) % 120 - 60); const p = projetar(g.x, g.y + 2.2, z); if (!p) continue; const d = Math.hypot(p.x - px, p.y - py), raio = Math.max(16, 3 / p.d * cam.fy * .5 * alt); if (d < raio && (!m || p.d < m.d)) m = { d: p.d, g, z }; } if (!m) return null; const b = m.g.b < 0 ? BAIRROS.reduce((s, x, i) => m.z >= x.z ? i : s, 0) : m.g.b; return { nome: m.g.nome, oque: m.g.b < 0 ? 'está só de passagem' : FALAS[b][0], fala: FALAS[b][m.g.fala], x: m.g.x, y: m.g.y, z: m.z, g: m.g }; }
  return { BAIRROS, FIM, iniciar, medir, desenhar, projetar, quem, erguer, get gente() { return gente.G; }, get escala() { return escala; }, set escala(v) { escala = v; medir(); }, get gl() { return gl; }, get tela() { return tela; } };
})();
