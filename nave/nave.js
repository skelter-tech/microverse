'use strict';
/* A parte que se vê e se ouve: desenho em 3D, cabine, GPS, rádio, som e controles. As regras ficam em mundo.js. */
const $ = id => document.getElementById(id);
const tela = $('tela'), corpo = document.body, dedo = matchMedia('(pointer: coarse)').matches;
let calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TECLA = dedo ? 'o botão Voltar' : 'R', OLHE = dedo ? 'Toque em Olhar' : 'Clique (ou E) para olhar', F = Mundo.FASE, limita = Mundo.limita, CHAVE = 'mv:nave:1';
const OURO = [1, .86, .37], MENTA = [.4, 1, .85], ROSA = [1, .44, .63], GELO = [.8, 1, 1], CORES_SINO = [OURO, GELO, ROSA], CORES_PORTA = { H: [1, .86, .37], X: [1, .44, .63], Z: [.55, .75, 1], S: [.75, 1, .5], T: [.85, .65, 1] };

/* ---------- Desenho ---------- */
const gl = tela.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'high-performance' });
const VERT = `attribute vec3 p,n,c,t;uniform mat4 VP,M;varying vec3 vP,vN,vC,vT;
void main(){vec4 w=M*vec4(p,1.);vP=w.xyz;vN=mat3(M[0].xyz,M[1].xyz,M[2].xyz)*n;vC=c;vT=t;gl_Position=VP*w;}`;
const FRAG = `precision highp float;varying vec3 vP,vN,vC,vT;
uniform vec3 olho,nevoa,eixo,janela,tinta;uniform float tempo,energia,alfa,volta,brilho;
float h(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453);}
void main(){
 float d=distance(vP,olho),k=vT.z;vec3 base=vC*tinta,N=normalize(vN),col;
 float raio=length(vP.xy);vec3 dentro=vec3(-vP.xy/max(raio,1.),0.);
 float luz=(.38+.42*max(dot(N,dentro),0.)+.2*max(dot(N,normalize(olho-vP)),0.))*(.55+.6*energia);
 if(k<.5)col=base*luz*1.15;
 else if(k<1.5){
  vec2 g=vec2(vT.x/3.4,vT.y/4.2),i=floor(g),f=fract(g);
  float w=step(.24,f.x)*step(f.x,.76)*step(.28,f.y)*step(f.y,.78),q=h(i),pisca=energia<.21?step(.35,h(vec2(floor(tempo*3.),q))):1.;
  float a=step(q,energia*.72)*pisca,longe=smoothstep(220.,520.,d);
  w=mix(w,.26,longe);a=mix(a,energia*.72,longe);
  col=base*luz*(1.-.55*w)+janela*w*a*1.05;
 }else if(k<2.5){
  float ru=step(fract(vT.x/6.),1./6.),rv=step(fract(vT.y/9.),1./9.),rua=max(ru,rv);
  float fx=ru*(1.-rv)*step(.45,fract(vT.x))*step(fract(vT.x),.55)*step(.5,fract(vT.y*3.));
  float fy=rv*(1.-ru)*step(.46,fract(vT.y))*step(fract(vT.y),.54)*step(.5,fract(vT.x*2.));
  col=base*luz*(rua>.5?.62:1.)+eixo*max(fx,fy)*(.25+.75*energia)*(1.-smoothstep(200.,500.,d));
 }else if(k<3.5){
  float s=smoothstep(.0,.08,abs(fract(vT.y/21.)-.5));col=base*luz*(.72+.28*s);
 }else if(k<4.5)col=base*brilho;
 else if(k<5.5){
  float r=length(vT.xy),a=atan(vT.y,vT.x),s=.5+.5*sin(a*5.+log(r+.02)*7.+tempo*5.);
  col=mix(vec3(.05,.03,.2),mix(eixo,vec3(.4,1.,.85),s),.25+.75*s)+vec3(1.)*pow(max(0.,1.-r),4.);
 }else if(k>6.5){
  vec2 q=vT.xy*vec2(38.,33.);q.x+=.5*mod(floor(q.y),2.);vec2 g=abs(fract(q)-.5);
  float r=length(vT.xy),b=smoothstep(.36,.5,max(g.x,g.y)),o=pow(.5+.5*sin(r*46.-tempo*5.),4.);
  col=base*(.1+.55*b+.3*o)*brilho;
 }else{
  float s=pow(.5+.5*sin(vP.z*.03-tempo*9.),6.);col=mix(eixo*.55,vec3(1.),s)*(.3+.8*energia);
 }
 float nv=1.-exp(-pow(d/760.,1.7));if(k>3.5)nv*=.55;
 if(alfa<1.)col*=1.-nv;else col=mix(col,nevoa,nv);
 float l=dot(col,vec3(.3,.6,.1));col=mix(col,l*vec3(.55,.95,1.35),volta*.7);
 gl_FragColor=vec4(col,alfa);
}`;
let prog, U = {}, objetos = {}, cidade = null, paleta = Cidade.PALETAS[0];
function sombreador(tipo, texto) {
  const s = gl.createShader(tipo); gl.shaderSource(s, texto); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
  return s;
}
function enviar(m) {
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, m.dados(), gl.STATIC_DRAW);
  return { b, n: m.vertices() };
}
function preparar() {
  prog = gl.createProgram();
  gl.attachShader(prog, sombreador(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sombreador(gl.FRAGMENT_SHADER, FRAG));
  ['p', 'n', 'c', 't'].forEach((a, i) => gl.bindAttribLocation(prog, i, a));
  gl.linkProgram(prog); gl.useProgram(prog);
  for (const u of ['VP', 'M', 'olho', 'nevoa', 'eixo', 'janela', 'tinta', 'tempo', 'energia', 'alfa', 'volta', 'brilho']) U[u] = gl.getUniformLocation(prog, u);
  for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i);
  gl.enable(gl.DEPTH_TEST);
  const fus = Cidade.malha(); fus.caixa(-3, -6, -3, 3, 6, 3, MENTA, 4); fus.caixa(-3.6, 6, -3.6, 3.6, 9, 3.6, OURO, 0); fus.caixa(-3.6, -9, -3.6, 3.6, -6, 3.6, OURO, 0);
  const fx = Cidade.malha(); fx.quad([-.5, -.5, 0], [.5, -.5, 0], [.5, .5, 0], [-.5, .5, 0], [0, 0, -1], [1, 1, 1], 1, 1, 4);
  objetos = { faixa: enviar(fx), aro: enviar(Cidade.aro(27, 1.9, 40, 8)), disco: enviar(Cidade.disco(44)), petala: enviar(Cidade.petala(44)), seta: enviar(Cidade.seta()), nave: enviar(Cidade.nave()), ovni: enviar(Cidade.disquinho()), fio: enviar(Cidade.filamento(1.7)), fusivel: enviar(fus), parede: enviar(Cidade.disco(258, 7)), poro: enviar(Cidade.disco(38, 7)), bola: enviar(Cidade.disco(1, 4)) };
  for (const q of 'HXZSTG') objetos['letra' + q] = enviar(Cidade.letra(q));
}
function erguer(semente, nivel) {
  if (cidade) gl.deleteBuffer(cidade.b);
  const c = Cidade.construir(semente, nivel, Mundo.RAIO, Mundo.COMPRIMENTO);
  cidade = enviar(c.malha); cidade.inicio = c.inicio; cidade.corpo = c.corpo; cidade.PASSO = c.PASSO; paleta = c.paleta;
}

const IDENT = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), M4 = new Float32Array(16), VP = new Float32Array(16);
const vetorial = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const escalar = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unidade = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
function matriz(p, x, y, z, s) {
  M4[0] = x[0] * s; M4[1] = x[1] * s; M4[2] = x[2] * s; M4[4] = y[0] * s; M4[5] = y[1] * s; M4[6] = y[2] * s; M4[8] = z[0] * s; M4[9] = z[1] * s; M4[10] = z[2] * s;
  M4[3] = M4[7] = M4[11] = 0; M4[12] = p[0]; M4[13] = p[1]; M4[14] = p[2]; M4[15] = 1; return M4;
}
function apontar(p, frente, cima, s) { const z = unidade(frente), x = unidade(vetorial(cima, z)); return matriz(p, x, vetorial(z, x), z, s); }
const girado = (p, a, s) => matriz(p, [Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1], s);
let ligado = null;
function ligar(o) {
  if (ligado === o) return; ligado = o;
  gl.bindBuffer(gl.ARRAY_BUFFER, o.b);
  for (let i = 0; i < 4; i++) gl.vertexAttribPointer(i, 3, gl.FLOAT, false, Cidade.CAMPOS * 4, i * 12);
}
function por(o, m, cor, brilho) {
  ligar(o); gl.uniformMatrix4fv(U.M, false, m); gl.uniform3fv(U.tinta, cor || [1, 1, 1]); gl.uniform1f(U.brilho, brilho || 1);
  gl.drawArrays(gl.TRIANGLES, 0, o.n);
}
const eixos = n => {
  const cy = Math.cos(n.yaw), sy = Math.sin(n.yaw), cp = Math.cos(n.pitch), sp = Math.sin(n.pitch), cr = Math.cos(n.roll), sr = Math.sin(n.roll);
  const f = [-sy * cp, sp, cy * cp], r = [-cy, 0, -sy], u = vetorial(r, f);
  return { f, r: r.map((v, i) => v * cr - u[i] * sr), u: u.map((v, i) => v * cr + r[i] * sr) };
};

const info = gl && gl.getExtension('WEBGL_debug_renderer_info'), integrada = !info || /Intel|Mali|Adreno|PowerVR|SwiftShader|Basic/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
const PONTOS = integrada ? 1.15e6 : 4e6;   // placa de vídeo simples pinta menos pontos
let larg = 1, alt = 1, painelAlt = 0, escala = 1, cam = null;
function medir() {
  larg = innerWidth; alt = innerHeight; painelAlt = corpo.classList.contains('inicio') ? 0 : $('painel').offsetHeight;
  const e = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(PONTOS / (larg * alt))) * escala;
  tela.width = Math.max(2, Math.round(larg * e)); tela.height = Math.max(2, Math.round(alt * e));
}
function projetar(p) {
  const v = [p.x - cam.e[0], p.y - cam.e[1], p.z - cam.e[2]], z = escalar(v, cam.f), x = escalar(v, cam.r), y = escalar(v, cam.u), q = Math.max(Math.abs(z), .001);
  return { x: (x / q * cam.fx * .5 + .5) * larg, y: (.5 - (y / q * cam.fy + cam.off) * .5) * alt, z, vx: x, vy: y };
}
function camera(n, tremor) {
  const a = larg / alt, fy = a < 1 ? 1.05 : 1.4, ex = eixos(n), N = 1, F = 2700, off = painelAlt / alt;
  const e = [n.x + tremor * Math.sin(n.z * 1.7), n.y + tremor * Math.cos(n.z * 2.3), n.z];
  cam = { e, f: ex.f, r: ex.r, u: ex.u, fx: fy / a, fy, off };
  const { f, r, u } = ex, V = [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -escalar(r, e), -escalar(u, e), escalar(f, e), 1];
  const P = [cam.fx, 0, 0, 0, 0, fy, 0, 0, 0, -off, (F + N) / (N - F), -1, 0, 0, 2 * F * N / (N - F), 0];
  for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) { let s = 0; for (let k = 0; k < 4; k++) s += P[k * 4 + l] * V[c * 4 + k]; VP[c * 4 + l] = s; }
}

function caminho(n, alvo) {   // curva que sai do nariz da nave e entra de frente no aro
  const f = cam.f, dx = alvo.x - n.x, dy = alvo.y - n.y, dz = alvo.z - n.z, d = Math.hypot(dx, dy, dz), lado = dz >= 0 ? -1 : 1;
  const a = [n.x, n.y - 7, n.z], b = [n.x + f[0] * d * .35, n.y - 5 + f[1] * d * .35, n.z + f[2] * d * .35], c = [alvo.x, alvo.y, alvo.z + lado * d * .35], e = [alvo.x, alvo.y, alvo.z];
  for (const q of [b, c]) { const h = Math.hypot(q[0], q[1]); if (h > 160) { q[0] *= 160 / h; q[1] *= 160 / h; } }
  const em = t => { const s = 1 - t; return [0, 1, 2].map(i => s * s * s * a[i] + 3 * s * s * t * b[i] + 3 * s * t * t * c[i] + t * t * t * e[i]); };
  return { em, d };
}

let abertura = 0;
function desenhar(m, n, t, rota, demo) {
  const en = energia / 100, volta = m.rebobinando ? 1 : 0, nevoa = paleta.fundo.map((c, i) => c + (paleta.nevoa[i] - c) * (.25 + .6 * en));
  camera(n, m.raspando && !calmo ? .7 : 0);
  gl.viewport(0, 0, tela.width, tela.height);
  const tapado = Math.max(0, Math.floor((painelAlt - 34) / alt * tela.height));   // não pinta o que fica atrás do painel
  gl.clearColor(nevoa[0], nevoa[1], nevoa[2], 1); gl.disable(gl.SCISSOR_TEST); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.SCISSOR_TEST); gl.scissor(0, tapado, tela.width, tela.height - tapado);   // depois de limpar: assim é 9% mais rápido que antes
  gl.uniformMatrix4fv(U.VP, false, VP); gl.uniform3fv(U.olho, cam.e); gl.uniform3fv(U.nevoa, nevoa); gl.uniform3fv(U.eixo, paleta.eixo); gl.uniform3fv(U.janela, paleta.janela);
  gl.uniform1f(U.tempo, t % 600); gl.uniform1f(U.energia, en); gl.uniform1f(U.alfa, 1); gl.uniform1f(U.volta, volta);

  // Cidade: só as fileiras que a cabine pode ver.
  const fz = cam.f[2], LONGE = 1500, fil = cidade.inicio.length - 1, i0 = limita(Math.floor((n.z - (fz > .7 ? 60 : LONGE)) / cidade.PASSO), 0, fil), i1 = limita(Math.ceil((n.z + (fz < -.7 ? 60 : LONGE)) / cidade.PASSO), 0, fil);
  ligar(cidade); gl.uniformMatrix4fv(U.M, false, IDENT); gl.uniform3f(U.tinta, 1, 1, 1); gl.uniform1f(U.brilho, .35 + .75 * en);
  const de = cidade.inicio[i0]; gl.drawArrays(gl.TRIANGLES, de, cidade.inicio[i1] - de);
  gl.drawArrays(gl.TRIANGLES, cidade.corpo, cidade.n - cidade.corpo);

  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3 + m.semente, q = matriz([Math.cos(a) * 180, Math.sin(a) * 180, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], 1); q[10] = Mundo.COMPRIMENTO;
    por(objetos.fio, q);
  }
  // Trânsito: depende só do relógio do mundo, então também anda para trás quando o tempo volta.
  for (let i = 0; i < 18; i++) {
    const s = i % 2 ? 1 : -1, a = i * 2.4 + m.semente + Math.sin(t * .2 + i) * .15, R = 176 + (i * 37 % 14), C = Mundo.COMPRIMENTO - 160;
    const z = 80 + (((i * 331 + t * s * (26 + i % 5 * 9)) % C) + C) % C;
    if (Math.abs(z - n.z) > 900) continue;
    const cima = [-Math.cos(a), -Math.sin(a), 0];
    por(objetos.ovni, apontar([Math.cos(a) * R, Math.sin(a) * R, z], [0, 0, s], cima, 1.1), null, .5 + .6 * en);
  }

  const pulsa = .75 + .35 * Math.sin(t * 6);
  m.fusiveis.forEach(f => {
    if (f.pego || f.def === null) return;
    const alvo = rota && rota.alvo === f, p = [f.x, f.y, f.z];
    por(objetos.aro, girado(p, t * .6, 1), alvo ? OURO : MENTA, alvo ? pulsa + .2 : .55);
    if (Math.hypot(f.x - n.x, f.y - n.y, f.z - n.z) > 24) por(objetos.fusivel, matriz(p, [Math.cos(t * 2), 0, Math.sin(t * 2)], [0, 1, 0], [-Math.sin(t * 2), 0, Math.cos(t * 2)], .8));
  });
  m.sinos.forEach((s, i) => {
    if (s.def === null) return;
    const dt = m.tick - Mundo.ultimo(s), toca = dt >= 0 && dt < Mundo.JANELA ? 1 - dt / Mundo.JANELA : 0, vivo = m.fase >= 1, cor = vivo ? CORES_SINO[i] : [.35, .3, .45];
    const p = [s.x, s.y, s.z];
    por(objetos.aro, girado(p, vivo ? -t * .5 : 0, 1 + toca * .12), cor, vivo ? .6 + toca * .8 + (rota && rota.alvo === s ? pulsa * .4 : 0) : .5);
    por(objetos.aro, girado(p, t * .8, .72 + .1 * Math.sin(t * 3 + i) + toca * .5), cor, vivo ? .4 + toca : .3);
  });
  const T = m.trava, naFechadura = m.fase === F.FECHADURA, aberto = m.fase >= F.ABERTO;
  // Na fechadura de portas, as folhas abrem conforme a chance de o portal aceitar a nave.
  const quer = aberto ? 1 : naFechadura && T.tipo === 'circuito' ? Math.pow(Quantico.fidelidade(m.q.bloch, T.alvo), 3) * .9 : 0;
  abertura += (quer - abertura) * .05;
  const P = m.portal;
  por(objetos.aro, girado([P.x, P.y, P.z], t * .3, P.r / 27), quer > .8 ? MENTA : ROSA, quer > .8 ? pulsa + .3 : .6);
  if (abertura > .02) por(objetos.disco, girado([P.x, P.y, P.z + 6], 0, 1));
  if (abertura < .985) for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, e = abertura * P.r * .98;
    por(objetos.petala, girado([Math.cos(a) * e, Math.sin(a) * e, P.z + 2], a, 1), null, .9);
  }

  if (T && P.z - n.z < 1500) {
    if (T.tipo === 'circuito') for (const p of T.portas) {
      const alvo = rota && rota.alvo === p, b = naFechadura ? alvo ? pulsa + .3 : .7 : .3, c = CORES_PORTA[p.nome];
      por(objetos.aro, girado([p.x, p.y, p.z], t * .4, p.r / 27), c, b); if (Math.abs(p.z - n.z) > 14) por(objetos['letra' + p.nome], girado([p.x, p.y, p.z], 0, 1.5), c, naFechadura ? 1.1 : .4);
    } else {
      for (const p of T.aros) { const alvo = rota && rota.alvo === p; por(objetos.aro, girado([p.x, p.y, p.z], t, 1), OURO, naFechadura ? alvo ? pulsa + .3 : .7 : .3); if (Math.abs(p.z - n.z) > 14) por(objetos.letraG, girado([p.x, p.y, p.z], 0, 1.6), OURO, naFechadura ? 1.1 : .4); }
      // Cada chave tem o tamanho da sua chance e a cor do sinal da sua amplitude.
      T.chaves.forEach((c, i) => { const a = m.q.gro[i], p = a * a; por(objetos.aro, girado([c.x, c.y, c.z], t * .5, .22 + .62 * Math.sqrt(p)), a < 0 ? ROSA : MENTA, naFechadura ? .4 + p : .3); por(objetos.bola, girado([c.x, c.y, c.z], 0, 3 + 15 * Math.sqrt(p)), a < 0 ? ROSA : MENTA, naFechadura ? .35 + p * .8 : .2); });
    }
  }

  // Transparentes: o que está em dois lugares, a parede, os ecos e a trilha do GPS.
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false);
  for (const [lista, vivo, par] of [[m.fusiveis, true, m.rec.par], [m.sinos, m.fase >= F.SINOS, true]]) {
    if (lista === m.sinos && m.fendas && n.z < m.fendas.anteparo) continue;   // uma coisa de cada vez na tela
    const soltos = lista.filter(o => o.def === null && !o.pego);
    for (const o of soltos) o.lugares.forEach((l, lado) => {
      const i = lista.indexOf(o), treme = 1 + .07 * Math.sin(t * 9 + lado * 3 + i), pr = o.p[lado], cor = lista === m.sinos ? CORES_SINO[i] : MENTA, a = (vivo ? .3 : .12) + pr * .6;
      gl.uniform1f(U.alfa, Math.min(.98, a)); por(objetos.aro, girado([l.x, l.y, o.z], t * (lado ? 1.4 : -1.4), treme), cor, 1); por(objetos.aro, girado([l.x + Math.sin(t * 7 + lado) * 2.5, l.y + Math.cos(t * 6) * 2.5, o.z + 3], 0, treme * 1.09), GELO, .5);
      if (lista === m.fusiveis) por(objetos.fusivel, girado([l.x, l.y, o.z], t * 2 * (lado ? 1 : -1), .8), null, .8);
    });
    if (par && vivo) for (let i = 1; i < soltos.length; i++) for (const lado of [0, 1]) {   // fios entre os emaranhados
      const a = soltos[i - 1], b = soltos[i], u = a.lugares[lado], v = b.lugares[lado], w = [v.x - u.x, v.y - u.y, b.z - a.z], q = apontar([u.x, u.y, a.z], w, [0, 1, .01], .5), l = Math.hypot(w[0], w[1], w[2]) * 2;
      q[8] *= l; q[9] *= l; q[10] *= l; gl.uniform1f(U.alfa, .35); por(objetos.fio, q, null, 1);
    }
  }
  if (m.muro && Math.abs(m.muro.z - n.z) < 1300) {
    const fechado = m.fase === F.FUSIVEIS, camada = m.muro.dupla ? [0, 14] : [0], fraco = m.muro.dupla ? .5 : .85;
    for (const dz of camada) {
      gl.uniform1f(U.alfa, .95); por(objetos.parede, girado([0, 0, m.muro.z + dz], 0, 1), fechado ? ROSA : [.35, .55, 1], (fechado ? .9 : .75) * fraco);
      if (!fechado) for (const p of m.muro.poros) { por(objetos.poro, girado([p.x, p.y, m.muro.z + dz - 1], t * .3, 1), MENTA, .8 * fraco); por(objetos.aro, girado([p.x, p.y, m.muro.z + dz], t * .5, p.r / 27), MENTA, .6 * fraco); }
    }
  }
  if (m.fendas && Math.abs(m.fendas.z - n.z) < 1300) {
    const W = m.fendas, vivo = m.fase >= F.SINOS, W1 = [W.ex, W.ey, 0], W2 = [-W.ey, W.ex, 0];
    if (n.z < W.z + 20) {
      gl.uniform1f(U.alfa, .95); por(objetos.parede, girado([0, 0, W.z], 0, 1), vivo ? [.5, .4, 1] : ROSA, .8);
      for (const a of W.aros) { por(objetos.poro, girado([a.x, a.y, W.z - 1], 0, a.r / 38), GELO, vivo ? 1.1 : .2); por(objetos.aro, girado([a.x, a.y, W.z], t * .5, a.r / 27), OURO, vivo ? pulsa + .1 : .3); }
    }
    if (n.z < W.anteparo + 20) {   // o anteparo mostra, ao vivo, onde a onda da nave se soma e onde se cancela
      const P = Mundo.padrao(m), D = Mundo.FENDA, longe = n.z < W.z ? .5 : 1;
      const tira = (x, larg, alto, cor, forca, alfa) => {
        const q = matriz([W.ex * x, W.ey * x, W.anteparo], W1, W2, [0, 0, 1], 1);
        for (let k = 0; k < 3; k++) { q[k] *= larg; q[4 + k] *= alto; }
        gl.uniform1f(U.alfa, alfa); por(objetos.faixa, q, cor, forca);
      };
      for (let i = 0; i < P.x.length; i += 2) { const x = P.x[i] + 2, p = (P.p[i] + P.p[i + 1]) * 13; if (p > .04) tira(x, 8, 150, MENTA, 1, Math.min(.9, p * .75) * longe); }
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      for (const c of [-1.5, -.5, .5, 1.5]) tira(c * D.faixa, D.meia * 2, 2 * Math.sqrt(230 * 230 - c * c * D.faixa * D.faixa), [.72, .16, .4], 1, .8 * longe);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    }
    if (m.q.onda && m.q.onda.coerente) {   // a sua outra metade, que entrou pela outra fenda
      const x = eixos(n), k = -m.q.onda.lado * Mundo.FENDA.d, z = 78; gl.uniform1f(U.alfa, .6 + .15 * Math.sin(t * 8));
      por(objetos.nave, apontar([n.x + W.ex * k * .6 + x.f[0] * z, n.y + W.ey * k * .6 + x.f[1] * z, n.z + x.f[2] * z], x.f, x.u, 1.5), [.5, 1, 1], 1);
    }
  }
  // O outro ramo: o que teria acontecido se a medição desse o contrário. Some aos poucos.
  ramos = ramos.filter(r => m.tick >= r.t && m.tick - r.t < r.dura);
  for (const r of ramos) {
    const k = (m.tick - r.t) / r.dura; gl.uniform1f(U.alfa, (1 - k) * (r.nave ? .85 : .45));
    if (r.nave) { const x = eixos(r.nave), a = 4 + r.v * (m.tick - r.t) / 60; por(objetos.nave, apontar([r.nave.x + x.f[0] * a, r.nave.y + x.f[1] * a, r.nave.z + x.f[2] * a], x.f, x.u, 1.6), [1, .3, .55], 1.1); }
    else por(objetos.aro, girado([r.x, r.y, r.z], t, 1 + k * 1.2), ROSA, .8);
  }
  for (const e of m.ecos) {
    const q = Mundo.ondeEsta(e, m.tick); if (!q || m.rebobinando) continue;
    const x = eixos(q), perto = Math.hypot(q.x - n.x, q.y - n.y, q.z - n.z);
    if (perto < 9) continue;                       // dentro da própria nave não se vê o eco
    gl.uniform1f(U.alfa, .75); por(objetos.nave, apontar([q.x, q.y, q.z], x.f, x.u, 1), [.6, 1.2, 1.6], 1.4);
    for (let k = 12; k < 140; k += 12) {           // rastro do que o eco ainda vai fazer
      const b = Mundo.ondeEsta(e, m.tick + k); if (!b) break;
      gl.uniform1f(U.alfa, .4 * (1 - k / 140)); por(objetos.aro, girado([b.x, b.y, b.z], 0, .07), MENTA, 1.4);
    }
  }
  if (rota && !rota.voltar && !m.rebobinando && !demo) {
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const c = caminho(n, rota.alvo), passo = 42, total = Math.min(10, Math.floor(c.d / passo)), corre = 1 - (n.z / passo % 1 + 1) % 1;
    for (let i = 1; i <= total; i++) {
      const k = (i + corre) * passo / c.d; if (k >= .97) break;
      const p = c.em(k), q = c.em(Math.min(1, k + .02)), s = Math.min(1, (i - 1 + corre) / 1.5) * (1 - i / 13);
      gl.uniform1f(U.alfa, .9 * s); por(objetos.seta, apontar(p, [q[0] - p[0], q[1] - p[1], q[2] - p[2]], cam.u, .5), [1, 1, 1], 1.1);
    }
  }
  gl.depthMask(true); gl.disable(gl.BLEND); gl.uniform1f(U.alfa, 1);
}

/* ---------- Som: a música é lida pelo relógio do mundo, então toca ao contrário quando o tempo volta ---------- */
let audio = null, geral, motor, filtro, mudo = false, notaAtual = -1;
const ESCALA = [0, 3, 5, 7, 10], MELODIA = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 6, 5, 4, 2, 3], BAIXO = [0, 0, 3, 2];
function ligarSom() {
  try {
    if (!audio) {
      audio = new (window.AudioContext || window.webkitAudioContext)();
      geral = audio.createGain(); geral.connect(audio.destination);
      filtro = audio.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 220;
      const g = audio.createGain(); g.gain.value = .07; filtro.connect(g); g.connect(geral);
      motor = [55, 55.7].map(f => { const o = audio.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(filtro); o.start(); return o; });
    }
    geral.gain.value = mudo ? 0 : .8; audio.resume();
  } catch (e) { $('bSom').hidden = true; }
}
function tom(f, dur, vol, opc) {
  if (!audio || mudo) return;
  opc = opc || {};
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + (opc.espera || 0);
  o.type = opc.tipo || 'triangle'; o.frequency.setValueAtTime(f, t); if (opc.ate) o.frequency.exponentialRampToValueAtTime(opc.ate, t + dur);
  g.gain.setValueAtTime(.0001, t);
  if (opc.reverso) { g.gain.exponentialRampToValueAtTime(vol, t + dur * .9); g.gain.linearRampToValueAtTime(.0001, t + dur); }
  else { g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur); }
  o.connect(g); g.connect(geral); o.start(t); o.stop(t + dur + .03);
}
const grau = k => 196 * Math.pow(2, (ESCALA[((k % 5) + 5) % 5] + 12 * Math.floor(k / 5)) / 12);
function musica(m) {
  const i = Math.floor(m.tick / 13); if (i === notaAtual) return; notaAtual = i;
  const r = m.rebobinando, base = m.nivel % 3, k = MELODIA[i % 16] + base;
  if (i % 2 === 0 || m.fase > 0) tom(grau(k), r ? .16 : .34, m.fase > F.FUSIVEIS ? .06 : .045, { reverso: r });
  if (i % 8 === 0) tom(grau(BAIXO[(i >> 3) % 4] + base) / 4, r ? .3 : 1.1, .13, { reverso: r, tipo: 'sine' });
}
const sinoSom = (i, eco) => [1, 2, 2.76, 5.4].forEach((h, k) => tom([392, 494, 587][i] * h, 2.2 / (k + 1), (eco ? .07 : .13) / (k + 1), { tipo: 'sine' }));

/* ---------- Rádio ---------- */
const ROSTOS = {
  Nara: '<path fill="#f99bce" stroke="#160f32" stroke-width="4" d="M16 34q0-14 24-14t24 14v32H16z"/><path fill="#ffdc64" stroke="#160f32" stroke-width="4" d="M12 26q4-18 28-18t28 18z"/><circle cx="31" cy="42" r="9" fill="#fffbe5"/><circle cx="50" cy="42" r="9" fill="#fffbe5"/><circle cx="33" cy="43" r="4" fill="#160f32"/><circle cx="48" cy="43" r="4" fill="#160f32"/><path d="M33 58q7 6 14 0" fill="none" stroke="#160f32" stroke-width="3"/>',
  Tito: '<path fill="#a791fa" stroke="#160f32" stroke-width="4" d="M18 28q22-20 44 0v40H18z"/><path d="M26 20 18 6m36 14 8-14" stroke="#160f32" stroke-width="4"/><circle cx="18" cy="7" r="5" fill="#ff70a1"/><circle cx="62" cy="7" r="5" fill="#ff70a1"/><circle cx="40" cy="38" r="14" fill="#fffbe5" stroke="#160f32" stroke-width="3"/><circle cx="41" cy="39" r="6" fill="#160f32"/><path d="M32 60h16" stroke="#160f32" stroke-width="3"/>'
};
function falar(quem, texto) {
  if ($('quem').textContent !== quem) $('rosto').innerHTML = ROSTOS[quem];
  $('quem').textContent = quem; $('fala').textContent = texto;
}

/* ---------- Estado do jogo ---------- */
let ramos = [], onda = null, modo = 'inicio', mundo, antes, energia = 80, energiaMao = null, carga = null, nivel = 1, semente = 1, saltoAte = 0, pedidoOlhar = false, robo = null;
const PARAM = new URLSearchParams(location.search);   // ?pilha=3 abre direto na pilha 3; ?robo=1 deixa o robô pilotar
let contas = { medidas: 0, certo: 0, previsto: 0, paredes: 0, passou: 0, chance: 0 };
const teclas = {}, dedoCmd = { x: 0, y: 0 }, bot = {};
let rato = null, direito = false;
const ler = () => { try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch (e) { return {}; } };
const guardar = () => { try { localStorage.setItem(CHAVE, JSON.stringify({ semente, nivel, energiaMao, contas, calmo })); } catch (e) {} };

function mostrarEnergia() {
  energia = energiaMao !== null ? energiaMao : carga !== null ? Math.max(3, carga) : 80;
  $('carga').textContent = energia + '%';
  $('cargaTxt').textContent = energiaMao !== null ? 'energia (ajuste seu)' : carga !== null ? 'bateria do aparelho' : 'energia da cidade';
  $('energia').value = energia; $('eVal').textContent = energia + '%';
  $('eReal').hidden = carga === null || energiaMao === null;
  corpo.classList.toggle('fraca', energia <= 20);
}
if (navigator.getBattery) navigator.getBattery().then(b => {
  // Computador de mesa informa "100%, carregando, 0 s": não é uma bateria de verdade.
  const real = () => !(b.level === 1 && b.charging && b.chargingTime === 0 && !dedo);
  const ver = () => {
    const nova = real() ? Math.round(b.level * 100) : null, baixou = nova !== null && nova <= 20 && (carga === null || carga > 20);
    carga = nova; mostrarEnergia();
    if (baixou && modo === 'jogando') falar('Nara', 'Sua bateria está acabando, e a nossa cidade também. Põe esse aparelho para carregar!');
  };
  b.addEventListener('levelchange', ver); b.addEventListener('chargingchange', ver); ver();
}).catch(() => {});

function classe(nome) { corpo.classList.remove('inicio', 'jogando', 'saltando', 'voltando'); corpo.classList.add(nome); }
function novoMundo(s, n) { mundo = Mundo.criar(s, n); antes = Object.assign({}, mundo.nave); abertura = 0; notaAtual = -1; onda = null; ramos = []; erguer(s, n); }
const NOVIDADE = ['Superposição e eco', 'Túnel quântico', 'Emaranhamento e portas', 'Ressonância e Grover', 'Tudo junto', 'Duas fendas'];
const INTRO = [
  'Cabine pronta! O primeiro fusível está firme. Os outros dois estão em dois lugares ao mesmo tempo, até você olhar.',
  'Tem uma parede sem porta no meio desta pilha. Pegue os fusíveis e vamos passar por dentro dela.',
  'Aqui os fusíveis são emaranhados: olhou um, os outros se decidem na hora. E o portal ganhou fechadura.',
  'A parede agora é dupla. Correr mais não ajuda: existe uma velocidade certa. E são três sinos.',
  'Tudo junto agora. Até os sinos estão em dois lugares ao mesmo tempo.',
  'O experimento mais famoso de todos: duas fendas. Entre por uma e você passa pelas duas. Mas não olhe!',
  'Outra pilha dentro da pilha. Você já sabe tudo o que ela pode fazer.'
];
function abrirPilha() {
  modo = 'jogando'; classe('jogando'); medir();
  falar('Nara', INTRO[Math.min(nivel, 7) - 1]);
}
function saltar() {
  modo = 'saltando'; guardar(); classe('saltando');
  const p = Cidade.PALETAS[(nivel - 1) % Cidade.PALETAS.length];
  $('sTit').textContent = p.vila; $('sSub').textContent = nivel === 1 ? 'Interior de uma pilha AA' : 'Pilha ' + nivel + ', dentro da pilha ' + (nivel - 1) + (NOVIDADE[nivel - 1] ? '. ' + NOVIDADE[nivel - 1] : '');
  tom(70, 2.4, .2, { ate: 900, tipo: 'sawtooth' });
  saltoAte = performance.now() + 2800;
  setTimeout(() => novoMundo(semente, nivel), 60);
}
function comecar(doZero) {
  ligarSom(); const s = ler();
  if (doZero || !s.semente) { semente = 1 + Math.floor(Math.random() * 9999); nivel = 1; } else { semente = s.semente; nivel = s.nivel; }
  saltar();
}
function irPara(n) { ligarSom(); if (modo === 'pausa') { modo = 'inicio'; $('pausa').close(); } if (n === 1 || !ler().semente) semente = 1 + Math.floor(Math.random() * 9999); nivel = n; saltar(); }
document.querySelectorAll('.pilhas').forEach(d => NOVIDADE.forEach((texto, i) => { const b = document.createElement('button'); b.textContent = 'Pilha ' + (i + 1); b.appendChild(document.createElement('small')).textContent = texto; b.onclick = () => irPara(i + 1); d.appendChild(b); }));
function pausar() {
  if (modo !== 'jogando') return;
  $('contas').textContent = contas.medidas ? 'Suas medições: ' + contas.medidas + '. O segundo lugar saiu ' + contas.certo + ' vezes; a conta previa ' + virgula(contas.previsto) + '.' + (contas.paredes ? ' Paredes: passou em ' + contas.passou + ' de ' + contas.paredes + '; a conta previa ' + virgula(contas.chance) + '.' : '') : '';
  modo = 'pausa'; soltarTudo(); if (audio) audio.suspend(); mostrarEnergia(); $('pausa').showModal();
}
function retomar() { if (modo === 'pausa') { modo = 'jogando'; relogio = performance.now(); if (audio) audio.resume(); } }
$('pausa').addEventListener('close', retomar);
$('seguir').onclick = () => { $('pausa').close(); retomar(); };
$('recomecar').onclick = () => { modo = 'inicio'; $('pausa').close(); comecar(true); };
$('comecar').onclick = () => comecar(false);
$('energia').oninput = e => { energiaMao = +e.target.value; mostrarEnergia(); guardar(); };
$('efeitos').onchange = e => { calmo = !e.target.checked; corpo.classList.toggle('calmo', calmo); guardar(); };
$('eReal').onclick = () => { energiaMao = null; mostrarEnergia(); guardar(); };

const EFEITO = { H: 'Ela cria ou desfaz superposição.', X: 'Ela troca 0 por 1.', Z: 'Ela inverte o sinal da onda.', S: 'Ela gira a onda um quarto de volta.', T: 'Ela gira a onda um oitavo de volta.' };
function clarao(tipo) { const c = $('clarao'); c.className = ''; if (calmo) return; void c.offsetWidth; c.className = tipo; }
const DITOS = {
  fusivel: e => { [0, 4, 7].forEach((s, k) => tom(440 * Math.pow(2, s / 12), .3, .1, { espera: k * .07 })); if (e.faltam) falar('Nara', e.faltam === 2 ? 'Um! Faltam dois. ' + (dedo ? 'O botão Turbo' : 'Espaço') + ' acelera.' : 'Falta só um. A cidade já está piscando.'); },
  sinosLigados: () => falar('Tito', mundo.fendas ? 'Fusíveis no lugar! Agora entre por uma das duas fendas, na velocidade normal.' : mundo.muro ? 'Fusíveis no lugar! ' + (mundo.muro.dupla ? 'Na parede dupla, acerte a velocidade no pico do gráfico.' : 'Mire no ponto fino da parede e acelere.') : 'Os sinos acordaram! O portal só abre se eles tocarem juntos. E você está só. Por enquanto.'),
  sino: e => {
    sinoSom(e.i, e.fonte === 'eco');
    if (e.fonte === 'voce' && mundo.fase === 1) falar('Tito', 'Agora segure ' + TECLA + ' e volte até antes dos sinos. Quem você era vai tocar este de novo.');
  },
  volta: () => tom(700, .5, .09, { ate: 90, tipo: 'sawtooth' }),
  eco: e => {
    if (e.util && mundo.fase === 1) falar('Nara', 'Olhe ali: é você! Vá para o outro sino e chegue junto com o eco.');
    else if (mundo.fase === 1) falar('Tito', 'Esse eco não passa por nenhum sino. Toque um sino primeiro, depois volte no tempo.');
    else falar('Nara', 'Viu aquela nave? É você, alguns segundos atrás.');
  },
  semEco: () => {},
  escudo: () => tom(95, .25, .16, { ate: 45, tipo: 'square' }),
  colapso: e => {
    const lista = e.que === 'fus' ? mundo.fusiveis : mundo.sinos;
    for (const i of [e.i].concat(e.juntos)) { const o = lista[i], l = o.lugares[1 - o.def]; ramos.push({ t: mundo.tick, dura: 150, x: l.x, y: l.y, z: o.z }); }
    contas.medidas++; contas.certo += e.lado; contas.previsto += e.lado ? e.p : 1 - e.p; clarao('olhou'); tom(1400, .18, .08, { ate: 500, tipo: 'sine' });
    const nome = e.que === 'fus' ? 'fusível' : 'sino', pc = Math.round(e.p * 100) + '%';
    if (e.juntos.length) falar('Tito', 'Você olhou um ' + nome + ' e ' + (e.juntos.length > 1 ? 'os outros ' + e.juntos.length + ' se decidiram' : 'o outro se decidiu') + ' no mesmo instante. Isso é emaranhamento.');
    else falar('Nara', e.jeito === 'perto' ? 'Chegar perto também é olhar! Ele se decidiu agora. A chance deste lugar era ' + pc + '.' : 'Decidido! A chance deste lugar era ' + pc + '. Voltar no tempo desfaz, e aí o sorteio é outro.');
  },
  fenda: () => { tom(260, 1.6, .1, { ate: 390, tipo: 'sine' }); tom(263, 1.6, .1, { ate: 394, tipo: 'sine' }); falar('Tito', 'Você entrou pelas duas fendas ao mesmo tempo. As duas ondas se somam no anteparo. NÃO olhe agora!'); },
  qualFenda: () => { clarao('olhou'); tom(900, .4, .1, { ate: 200, tipo: 'sine' }); falar('Nara', 'Você olhou! Agora existe uma nave só, as faixas sumiram e a chance caiu.'); },
  anteparo: e => { clarao('passou'); tom(196, 1, .14, { ate: 1175, tipo: 'sine' }); falar('Tito', e.coerente ? 'Passamos por uma faixa clara! A chance era ' + Math.round(e.p * 100) + '%, porque ninguém olhou.' : 'Passamos por sorte: olhando, a chance era só ' + Math.round(e.p * 100) + '%.'); },
  barra: e => { clarao('bateu'); tom(260, .6, .16, { ate: 55, tipo: 'square' }); falar('Nara', 'Bateu na barra rosa. A chance de passar era ' + Math.round(e.p * 100) + '%. ' + (!e.coerente ? 'Desta vez não olhe no meio do caminho.' : e.p < .8 ? 'Vá na velocidade normal: é nela que as faixas claras caem nas aberturas.' : 'Foi azar: tente de novo.')); },
  foraDaFenda: () => { clarao('bateu'); tom(95, .3, .16, { ate: 45, tipo: 'square' }); falar('Nara', 'Aqui é parede. Mire em uma das duas fendas.'); },
  nadaAOlhar: () => tom(220, .08, .04),
  tunel: e => { contas.paredes++; contas.passou++; contas.chance += e.p; soltarOnda(e, true); clarao('passou'); tom(120, 1.1, .16, { ate: 1500, tipo: 'sine' }); falar('Tito', 'Atravessamos uma parede sem porta! A chance era ' + Math.round(e.p * 100) + '%. A onda da nave vazou para o outro lado.'); },
  refletiu: e => { ramos.push({ t: mundo.tick, dura: 330, v: e.v, nave: Object.assign({}, mundo.nave) }); contas.paredes++; contas.chance += e.p; soltarOnda(e, false); clarao('bateu'); tom(300, .5, .16, { ate: 60, tipo: 'square' }); falar('Nara', 'Voltou! A chance era ' + Math.round(e.p * 100) + '%. A nave rosa é a parte da onda que passou. ' + (e.p > .65 ? 'Você fez certo, foi azar: tente de novo.' : mundo.muro.dupla ? 'Acerte a velocidade no pico.' : 'Tente no ponto fino, com turbo.')); },
  muroFechado: () => { clarao('bateu'); tom(95, .3, .16, { ate: 45, tipo: 'square' }); falar('Nara', 'Esta parede só abre com os três fusíveis. Volte e pegue o que faltou.'); },
  fechadura: e => { [0, 5, 9].forEach((s, k) => tom(294 * Math.pow(2, s / 12), .6, .1, { espera: k * .12 })); falar('Tito', e.trava === 'circuito' ? 'A nave leva um qubit. Cada aro é uma porta quântica que gira esse qubit. Leve a seta até a estrela.' : 'Uma das oito chaves é a certa. Cada aro G aumenta a chance dela. Passe por dois, olhe, e só depois siga.'); },
  porta: e => { tom(523, .4, .11, { ate: e.ida ? 784 : 349, tipo: 'sine' }); falar('Nara', 'Porta ' + e.nome + (e.ida ? '' : ' ao contrário') + '. ' + EFEITO[e.nome] + ' Chance de o portal aceitar: ' + Math.round(e.p * 100) + '%.'); },
  grover: e => { tom(392 * (1 + e.vezes * .25), .5, .11, { tipo: 'sine' }); const pc = virgula(e.p * 100) + '%'; falar('Tito', e.vezes === 2 ? 'Chave certa com ' + pc + '. Pare por aqui e olhe!' : e.vezes > 2 ? 'Passou do ponto: caiu para ' + pc + '. Segure ' + TECLA + ' para desfazer.' : 'A chance da chave certa está em ' + pc + '.'); },
  chave: e => { clarao('olhou'); if (!e.certa) { tom(200, .6, .14, { ate: 70, tipo: 'square' }); falar('Nara', 'Chave errada. A chance da certa era ' + Math.round(e.p * 100) + '%. Volte e passe pelos aros G.'); } },
  recusado: e => { clarao('bateu'); tom(200, .6, .14, { ate: 70, tipo: 'square' }); falar('Nara', 'O portal mediu a nave e recusou: a chance era ' + Math.round(e.p * 100) + '%. Volte no tempo e refaça as portas.'); },
  decoerencia: () => falar('Tito', 'Batida! O qubit perdeu parte da superposição. Isso se chama decoerência.'),
  portalAberto: () => { [0, 4, 7, 12].forEach((s, k) => tom(330 * Math.pow(2, s / 12), .7, .12, { espera: k * .11 })); falar('Tito', mundo.trava ? 'Chave certa! O portal abriu. Siga as setas até o polo positivo.' : 'Os sinos tocaram juntos! O portal abriu. Siga as setas até o polo positivo.'); },
  portal: () => { nivel++; saltar(); }
};

/* ---------- Controles ---------- */
const MAPA = { ArrowLeft: 'esq', KeyA: 'esq', ArrowRight: 'dir', KeyD: 'dir', ArrowUp: 'sobe', KeyW: 'sobe', ArrowDown: 'desce', KeyS: 'desce', Space: 'turbo', ShiftLeft: 'freio', ShiftRight: 'freio', KeyR: 'volta' };
function soltarTudo() {
  for (const k in teclas) teclas[k] = false; for (const k in bot) bot[k] = false;
  direito = false; dedoCmd.x = dedoCmd.y = 0; $('manche').style.display = 'none';
  document.querySelectorAll('#toque .on').forEach(e => e.classList.remove('on'));
}
addEventListener('keydown', e => {
  if (modo === 'pausa' || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.code === 'KeyM') return $('bSom').click();
  if (e.code === 'KeyF') return $('bCheia').click();
  if (modo !== 'jogando') return;
  if (e.code === 'Escape') { e.preventDefault(); return pausar(); }
  if (e.code === 'KeyE' || e.code === 'Enter') { e.preventDefault(); if (!e.repeat) pedidoOlhar = true; return; }
  if (MAPA[e.code]) { e.preventDefault(); teclas[MAPA[e.code]] = true; if (/esq|dir|sobe|desce/.test(MAPA[e.code])) rato = null; }
});
addEventListener('keyup', e => { if (MAPA[e.code]) teclas[MAPA[e.code]] = false; });
addEventListener('blur', soltarTudo);
document.addEventListener('visibilitychange', () => { if (document.hidden) pausar(); });
document.addEventListener('mouseleave', () => { rato = null; });
addEventListener('contextmenu', e => { if (modo === 'jogando') e.preventDefault(); });
let toqueId = null, toqueX = 0, toqueY = 0;
addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') {
    if (!e.movementX && !e.movementY) return;
    const c = Math.min(larg, alt) * .42; rato = { x: (e.clientX - larg / 2) / c, y: ((alt - painelAlt) / 2 - e.clientY) / c };
  } else if (e.pointerId === toqueId) {
    dedoCmd.x = limita((e.clientX - toqueX) / 60, -1, 1); dedoCmd.y = limita((toqueY - e.clientY) / 60, -1, 1);
    $('manche').firstElementChild.style.transform = 'translate(' + dedoCmd.x * 36 + 'px,' + -dedoCmd.y * 36 + 'px)';
  }
});
tela.addEventListener('pointerdown', e => {
  if (modo !== 'jogando') return;
  if (e.pointerType === 'mouse') { if (e.button === 2) direito = true; if (e.button === 0) pedidoOlhar = true; return; }
  if (toqueId !== null) return;
  toqueId = e.pointerId; toqueX = e.clientX; toqueY = e.clientY; tela.setPointerCapture(e.pointerId);
  const s = $('manche'); s.style.cssText = 'display:block;left:' + toqueX + 'px;top:' + toqueY + 'px'; s.firstElementChild.style.transform = '';
});
const largar = e => {
  if (e.pointerType === 'mouse') { if (e.button === 2) direito = false; return; }
  if (e.pointerId === toqueId) { toqueId = null; dedoCmd.x = dedoCmd.y = 0; $('manche').style.display = 'none'; }
};
addEventListener('pointerup', largar); addEventListener('pointercancel', largar);
for (const [id, k] of [['bVolta', 'volta'], ['bTurbo', 'turbo'], ['bFreio', 'freio']]) {
  const b = $(id), sim = e => { e.preventDefault(); bot[k] = true; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (x) {} }, nao = () => { bot[k] = false; b.classList.remove('on'); };
  b.addEventListener('pointerdown', sim); b.addEventListener('pointerup', nao); b.addEventListener('pointercancel', nao); b.addEventListener('lostpointercapture', nao);
}
$('bOlhar').addEventListener('pointerdown', e => { e.preventDefault(); pedidoOlhar = true; $('bOlhar').classList.add('on'); setTimeout(() => $('bOlhar').classList.remove('on'), 180); });
$('bSom').onclick = () => { mudo = !mudo; $('bSom').textContent = mudo ? 'Sem som' : 'Som'; if (audio) geral.gain.value = mudo ? 0 : .8; $('bSom').blur(); };
$('bCheia').onclick = async () => { $('bCheia').blur(); try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); } catch (e) { $('bCheia').hidden = true; } };
$('bPausa').onclick = pausar;
if (!document.fullscreenEnabled) $('bCheia').hidden = true;

const curva = v => { const a = Math.max(0, Math.abs(v) - .07) / .93; return Math.sign(v) * Math.min(1, a * a * .6 + a * .5); };
function comandos() {
  const olhar = pedidoOlhar; pedidoOlhar = false;
  if (robo) return robo(mundo);
  let x = (teclas.dir ? 1 : 0) - (teclas.esq ? 1 : 0), y = (teclas.sobe ? 1 : 0) - (teclas.desce ? 1 : 0);
  if (dedoCmd.x || dedoCmd.y) { x = dedoCmd.x; y = dedoCmd.y; }
  else if (!x && !y && rato) { x = curva(rato.x); y = curva(rato.y); }
  return { x, y, turbo: teclas.turbo || bot.turbo, freio: teclas.freio || bot.freio, volta: teclas.volta || bot.volta || direito, olhar };
}

/* ---------- Painel ---------- */
const mapa = $('mapa').getContext('2d'), texto = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
const virgula = v => v.toFixed(1).replace('.', ',');
function dica(rota, n) {
  if (rota.voltar) return 'Segure ' + TECLA + ' para voltar no tempo';
  if (rota.dica === 'olhar') return OLHE;
  if (rota.muro) return mundo.muro.dupla ? 'Acerte a velocidade no pico' : 'Acelere para ter mais chance';
  if (!rota.eco) return rota.dica;
  const a = rota.alvo, falta = Math.hypot(a.x - n.x, a.y - n.y, a.z - n.z) / Math.max(20, n.v), seg = rota.eco / 60, dif = falta - seg;
  return 'Eco toca em ' + virgula(seg) + ' s · ' + (dif > 1 ? 'acelere' : dif < -1 ? 'freie' : 'no ritmo!');
}
function desenharMapa(m, n, rota) {
  const c = mapa, X = z => 12 + z / Mundo.COMPRIMENTO * 186, Y = y => 95 - y / Mundo.RAIO * 80, corte = p => [252 - p.x / Mundo.RAIO * 42, 95 - p.y / Mundo.RAIO * 42];
  c.clearRect(0, 0, 300, 190); c.lineWidth = 2; c.strokeStyle = '#3f7fa0';
  c.strokeRect(12, 15, 186, 160); c.beginPath(); c.arc(252, 95, 42, 0, 7); c.stroke();
  c.strokeStyle = '#1f4560'; c.lineWidth = 1; for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(12 + i * 31, 15); c.lineTo(12 + i * 31, 175); c.stroke(); }
  const ponto = (p, cor, r) => { c.fillStyle = cor; c.beginPath(); c.arc(X(p.z), Y(p.y), r, 0, 7); c.fill(); const q = corte(p); c.beginPath(); c.arc(q[0], q[1], r * .8, 0, 7); c.fill(); };
  if (rota && !rota.voltar) {
    const k = caminho(n, rota.alvo), a = corte(n), b = corte(rota.alvo); c.strokeStyle = '#66ffda'; c.lineWidth = 3; c.beginPath();
    for (let i = 0; i <= 14; i++) { const p = k.em(i / 14); i ? c.lineTo(X(p[2]), Y(p[1])) : c.moveTo(X(p[2]), Y(p[1])); }
    c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
  }
  const objeto = (o, cor, r) => { if (o.def !== null) return ponto(o, cor, r); o.lugares.forEach((l, i) => { c.globalAlpha = .25 + o.p[i] * .6; ponto({ x: l.x, y: l.y, z: o.z }, cor, r); }); c.globalAlpha = 1; };
  m.fusiveis.forEach(f => { if (!f.pego) objeto(f, '#66ffda', 4); });
  m.sinos.forEach((s, i) => objeto(s, m.fase ? ['#ffdc5e', '#cbffff', '#ff70a1'][i] : '#5a5478', 5));
  if (m.muro) { c.fillStyle = m.fase ? '#6f9dff' : '#ff70a1'; c.fillRect(X(m.muro.z) - 2, 15, m.muro.dupla ? 7 : 4, 160); }
  if (m.fendas) { c.fillStyle = m.fase ? '#6f9dff' : '#ff70a1'; c.fillRect(X(m.fendas.z) - 1, 15, 3, 160); c.fillStyle = '#66ffda'; c.fillRect(X(m.fendas.anteparo) - 1, 15, 3, 160); }
  if (m.trava) (m.trava.portas || m.trava.aros).forEach(p => { c.fillStyle = m.fase === F.FECHADURA ? '#ffdc5e' : '#5a5478'; c.fillRect(X(p.z) - 2, Y(p.y) - 2, 4, 4); });
  ponto(m.portal, m.fase >= F.ABERTO ? '#66ffda' : '#7a4a68', 6);
  for (const e of m.ecos) { const q = Mundo.ondeEsta(e, m.tick); if (q) ponto(q, '#7fd4ff', 5); }
  if (rota) { c.strokeStyle = '#ffdc5e'; c.lineWidth = 2; c.beginPath(); c.arc(X(rota.alvo.z), Y(rota.alvo.y), 10, 0, 7); c.stroke(); }
  const f = cam.f, a = Math.atan2(-f[1], f[2]);
  c.save(); c.translate(X(n.z), Y(n.y)); c.rotate(a); c.fillStyle = '#ffb13d'; c.beginPath(); c.moveTo(11, 0); c.lineTo(-7, -7); c.lineTo(-4, 0); c.lineTo(-7, 7); c.fill(); c.restore();
  const q = corte(n); c.fillStyle = '#ffb13d'; c.beginPath(); c.arc(q[0], q[1], 5, 0, 7); c.fill();
}
let vezPainel = 0;
function painel(m, n, rota) {
  const a = rota.alvo, d = Math.hypot(a.x - n.x, a.y - n.y, a.z - n.z), v = projetar(a), meioY = (alt - painelAlt) / 2;
  const alvo = $('alvo'), seta = $('seta'), bx = Math.min(larg * .4, larg / 2 - 50), by = Math.max(40, meioY - 62), dentro = v.z > 0 && Math.abs(v.x - larg / 2) < bx && Math.abs(v.y - meioY) < by;
  alvo.hidden = !dentro || rota.voltar; seta.hidden = dentro || rota.voltar;
  if (dentro) {
    const r = Math.min(110, a.r / Math.max(v.z, 1) * cam.fy * alt * .5);
    alvo.style.transform = 'translate(' + v.x + 'px,' + limita(v.y - r - 58, 8, alt) + 'px) translateX(-50%)';
    texto2(alvo.firstElementChild, rota.nome); texto2(alvo.lastElementChild, Math.round(d) + ' m');
  } else {
    let g = Math.atan2(-v.vy, v.vx); if (v.z < 0 && Math.abs(v.vy) < 25 && Math.abs(v.vx) < 25) g = 0;
    seta.style.transform = 'translate(' + (larg / 2 + Math.cos(g) * bx) + 'px,' + (meioY + Math.sin(g) * by) + 'px) rotate(' + g + 'rad)';
  }
  $('mira').style.transform = 'translate(' + larg / 2 + 'px,' + meioY + 'px)';
  if (!calmo) $('cabine').style.transform = 'translate(' + -n.wy * 7 + 'px,' + n.wp * 6 + 'px)';
  if (vezPainel++ % 4) return;
  texto('gNome', rota.nome); texto('gDist', Math.round(d) + ' m'); texto('gDica', dica(rota, n)); $('gps').classList.toggle('volte', !!rota.voltar);
  texto('vel', String(Math.round(Math.abs(n.v))));
  const sobra = limita((m.tick - (m.rebobinando ? m.piso : Math.max(m.chao, m.tick - Mundo.VOLTA_MAX))) / Mundo.VOLTA_MAX, 0, 1);
  $('fita').firstElementChild.style.transform = 'scaleX(' + sobra + ')'; texto('fitaTxt', virgula(sobra * 12) + ' s para voltar');
  desenharMapa(m, n, rota); holograma(m, n, rota);
}
const texto2 = (e, v) => { if (e.textContent !== v) e.textContent = v; };

/* ---------- Holograma: o que a física está fazendo agora ---------- */
const hc = $('hTela').getContext('2d');
function soltarOnda(e, passou) { onda = { o: new Quantico.Onda(e.v / Mundo.K, e.camadas, { largura: 4, n: 900 }), ate: performance.now() + (passou ? 5200 : 2600), passou, p: e.p }; onda.pico = onda.o.re.reduce((s, x, i) => Math.max(s, x * x + onda.o.im[i] * onda.o.im[i]), 0); }
function eixosHolo() { hc.clearRect(0, 0, 320, 200); hc.lineWidth = 2; hc.strokeStyle = '#3f7fa0'; hc.font = '700 15px Nunito, sans-serif'; hc.textAlign = 'center'; hc.fillStyle = '#cbffff'; }
function holograma(m, n, rota) {
  let tit = '', txt = '';
  if (onda && performance.now() > onda.ate) onda = null;
  if (onda) {   // a equação de Schrödinger rodando: o pacote bate na parede e se divide
    for (let i = 0; i < 26; i++) if (onda.o.t === undefined || onda.o.t < 460) { onda.o.t = (onda.o.t || 0) + 1; onda.o.passo(); }
    eixosHolo(); const o = onda.o, X = i => i / o.n * 320;
    hc.fillStyle = '#6f9dff'; for (let i = 0; i < o.n; i++) if (o.V[i]) hc.fillRect(X(i), 20, 1.5, 165);
    hc.beginPath(); hc.moveTo(0, 185); for (let i = 0; i < o.n; i += 3) hc.lineTo(X(i), 185 - Math.min(1.1, (o.re[i] * o.re[i] + o.im[i] * o.im[i]) / onda.pico) * 140); hc.lineTo(320, 185); hc.fillStyle = '#66ffdaa0'; hc.fill(); hc.strokeStyle = '#66ffda'; hc.stroke();
    tit = 'A onda da nave'; txt = o.t < 230 ? 'A onda está chegando na parede…' : Math.round(o.chance(o.fim, 1e9) * 100) + '% da onda do outro lado. A nave ' + (onda.passou ? 'passou.' : 'voltou.');
  } else if ((rota.fendas && m.fendas.z - n.z < 400) || rota.onda) {
    const P = Mundo.padrao(m), X = x => 160 + x / 164 * 150; eixosHolo();
    for (const x of P.x) if (Mundo.barrada(x)) { hc.fillStyle = '#ff70a166'; hc.fillRect(X(x) - 2, 14, 4.2, 156); }
    hc.beginPath(); hc.moveTo(X(P.x[0]), 170); P.p.forEach((p, i) => hc.lineTo(X(P.x[i]), 170 - p * 26 * 150)); hc.lineTo(X(P.x[81]), 170); hc.fillStyle = '#66ffdaa0'; hc.fill(); hc.strokeStyle = '#66ffda'; hc.stroke();
    tit = 'Chance de passar: ' + Math.round(P.livre * 100) + '%'; txt = m.q.onda && !m.q.onda.coerente ? 'Você olhou: as faixas sumiram' : 'Verde: onde a onda chega. Rosa: barras';
  } else if (rota.muro && m.muro.z - n.z < 560) {
    const p = Mundo.mira(m), cam = Mundo.camadas(m, p.x, p.y), X = v => 20 + v / 140 * 290, Y = q => 165 - q * 140, v = Math.abs(n.v), agora = Quantico.transmissao(v / Mundo.K, cam);
    eixosHolo(); hc.beginPath(); hc.moveTo(20, 20); hc.lineTo(20, 165); hc.lineTo(312, 165); hc.stroke();
    hc.beginPath(); for (let q = 4; q <= 140; q += 2) hc.lineTo(X(q), Y(Quantico.transmissao(q / Mundo.K, cam))); hc.strokeStyle = '#66ffda'; hc.lineWidth = 4; hc.stroke();
    hc.fillStyle = '#ffdc5e'; hc.beginPath(); hc.arc(X(v), Y(agora), 8, 0, 7); hc.fill(); hc.fillStyle = '#cbffff'; hc.fillText('velocidade', 166, 188);
    tit = 'Chance de atravessar: ' + Math.round(agora * 100) + '%'; txt = m.muro.poros.some(q => Math.hypot(p.x - q.x, p.y - q.y) < q.r) ? 'Mirando no ponto fino' : 'Mirando na parte grossa';
  } else if (m.fase === F.FECHADURA && m.trava.tipo === 'circuito') {
    eixosHolo(); const cx = 160, cy = 100, R = 78, P = v => [cx + (v[1] * .94 - v[0] * .5) * R, cy - (v[2] * .95 - v[0] * .3 - v[1] * .12) * R], b = m.q.bloch, a = m.trava.alvo;   // esfera vista de lado
    hc.beginPath(); hc.arc(cx, cy, R, 0, 7); hc.stroke(); hc.lineWidth = 1; hc.beginPath(); for (let i = 0; i <= 40; i++) { const q = P([Math.cos(i * .15708), Math.sin(i * .15708), 0]); hc.lineTo(q[0], q[1]); } hc.stroke();
    hc.fillText('0', cx, 16); hc.fillText('1', cx, 196);
    const A = P(a), B = P(b); hc.fillStyle = '#ffdc5e'; hc.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 5 : 12, g = i * Math.PI / 5 - Math.PI / 2; hc.lineTo(A[0] + Math.cos(g) * r, A[1] + Math.sin(g) * r); } hc.fill();
    hc.strokeStyle = '#66ffda'; hc.lineWidth = 5; hc.beginPath(); hc.moveTo(cx, cy); hc.lineTo(B[0], B[1]); hc.stroke(); hc.fillStyle = '#66ffda'; hc.beginPath(); hc.arc(B[0], B[1], 7, 0, 7); hc.fill();
    tit = 'Chance no portal: ' + Math.round(Quantico.fidelidade(b, a) * 100) + '%'; txt = m.q.feito.length ? 'Seu programa: ' + m.q.feito.slice(-6).join(' ') : 'Leve a seta até a estrela';
  } else if (m.fase === F.FECHADURA) {
    eixosHolo(); hc.beginPath(); hc.moveTo(10, 100); hc.lineTo(310, 100); hc.stroke();
    m.q.gro.forEach((a, i) => { hc.fillStyle = a < 0 ? '#ff70a1' : '#66ffda'; hc.fillRect(18 + i * 36, a < 0 ? 100 : 100 - a * 80, 26, Math.abs(a) * 80); hc.fillStyle = '#cbffff'; hc.fillText(Math.round(a * a * 100) + '%', 31 + i * 36, 193); });
    tit = 'Oito chaves, uma certa'; txt = 'Passadas pelo aro G: ' + m.q.vezes;
  } else {
    const o = rota.alvo; if (o.def === null) {
      eixosHolo(); const soltos = (m.fase ? m.sinos : m.fusiveis).filter(q => q.def === null && !q.pego), par = soltos.length > 1 && (m.fase || m.rec.par);
      o.p.forEach((p, i) => { const x = 90 + i * 140; hc.globalAlpha = .35 + p * .65; hc.strokeStyle = '#66ffda'; hc.lineWidth = 7; hc.beginPath(); hc.arc(x, 88, 26 + 26 * p + Math.sin(performance.now() / 160 + i * 3) * 2, 0, 7); hc.stroke(); hc.globalAlpha = 1; hc.font = '400 28px Bangers, sans-serif'; hc.fillText(Math.round(p * 100) + '%', x, 98); });
      tit = rota.nome + ': dois lugares'; txt = par ? 'Emaranhado com mais ' + (soltos.length - 1) : 'Olhar decide qual';
    }
  }
  $('holo').hidden = !tit; if (tit) { texto('hTit', tit); texto('hTxt', txt); }
}

/* ---------- Relógio ---------- */
let relogio = 0, sobraTempo = 0, media = 16, quadros = 0;
const ANG = ['x', 'y', 'z', 'yaw', 'pitch', 'roll', 'v', 'wy', 'wp'];
function entre(a, b, k) { const o = {}; for (const c of ANG) o[c] = a[c] + (b[c] - a[c]) * k; return o; }
function avancar(cmd) {
  antes = Object.assign({}, mundo.nave); Mundo.passo(mundo, cmd);
  const ev = mundo.eventos.splice(0);
  if (modo === 'jogando') for (const e of ev) DITOS[e.tipo](e);
}
const piloto = Robo.criar();
function demonstrar() {   // o voo que aparece atrás da tela inicial
  const m = mundo;
  if (m.nave.z > 1480) { mundo = Mundo.criar(m.semente, m.nivel); antes = Object.assign({}, mundo.nave); return; }
  avancar(Object.assign(piloto(m), calmo ? { freio: true } : {}));
}
function quadro(agora) {
  const dt = Math.min(100, Math.max(0, agora - relogio)); relogio = agora;
  if (modo === 'saltando') { if (agora > saltoAte && mundo.nivel === nivel && mundo.fase === 0) abrirPilha(); return; }
  if (modo === 'pausa' || !mundo) return;
  sobraTempo += dt; let passos = 0;
  while (sobraTempo >= 1000 / 60 && passos++ < 6) {
    sobraTempo -= 1000 / 60;
    if (modo === 'inicio') demonstrar(); else avancar(comandos());
    if (modo === 'saltando') { sobraTempo = 0; return; }
  }
  if (passos >= 6) sobraTempo = 0;
  const k = limita(sobraTempo * .06, 0, 1), n = entre(antes, mundo.nave, k), t = (mundo.tick + (mundo.rebobinando ? 0 : k)) / 60, rota = Mundo.rota(mundo);
  desenhar(mundo, n, t, rota, modo === 'inicio');
  if (modo === 'jogando') {
    corpo.classList.toggle('voltando', mundo.rebobinando); painel(mundo, n, rota); musica(mundo);
    if (audio) { const a = audio.currentTime; motor.forEach((o, i) => o.frequency.setTargetAtTime((mundo.rebobinando ? 150 : 34 + Math.abs(n.v) * .42) * (1 + i * .012), a, .08)); filtro.frequency.setTargetAtTime(130 + Math.abs(n.v) * 3, a, .1); }
  }
  // Computador lento: baixa a resolução aos poucos até ficar fluido.
  if (dt > 0 && dt < 100) { media += (dt - media) * .05; if (++quadros > 90 && media > 18.6 && escala > .5) { escala = Math.max(.5, escala * .88); quadros = 0; media = 16; medir(); } }
}
function laco(agora) { quadro(agora); requestAnimationFrame(laco); }

if (dedo) document.querySelector('.teclas').textContent = 'Arraste o dedo para pilotar. Os botões olham, voltam no tempo, freiam e aceleram.';
if (!gl) { $('comecar').hidden = true; document.querySelector('#capa p').textContent = 'Este navegador está sem 3D (WebGL). Ative a aceleração de hardware nas configurações ou abra em outro navegador.'; }
else {
  tela.addEventListener('webglcontextlost', e => { e.preventDefault(); pausar(); });
  tela.addEventListener('webglcontextrestored', () => { ligado = null; cidade = null; preparar(); erguer(mundo.semente, mundo.nivel); });
  const s = ler(); if (s.energiaMao) energiaMao = s.energiaMao; if (s.nivel > 1) $('comecar').textContent = 'Continuar na pilha ' + s.nivel;
  if (s.contas) contas = s.contas; if (typeof s.calmo === 'boolean') calmo = s.calmo; corpo.classList.toggle('calmo', calmo); $('efeitos').checked = !calmo; if (PARAM.get('robo')) robo = Robo.criar();
  preparar(); mostrarEnergia(); novoMundo(s.semente || 7, 1); medir(); addEventListener('resize', medir);
  relogio = performance.now(); requestAnimationFrame(laco);
  if (PARAM.get('pilha')) irPara(Math.max(1, Math.min(99, parseInt(PARAM.get('pilha'), 10) || 1)));
}
