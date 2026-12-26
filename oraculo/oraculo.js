'use strict';
/* A tela: o passeio até a bateria e a conversa com o Oráculo. A análise roda em trabalhador.js. */
(() => {
  const $ = id => document.getElementById(id), V = Viagem, FMT = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }), n2 = v => FMT.format(v), pc = v => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: v > 0 && v < .1 ? 1 : 0 }).format(v * 100) + '%';
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, limita = (v, a, b) => Math.max(a, Math.min(b, v));
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };

  /* ---------- Passeio ---------- */
  const s = { x: 0, y: 7, z: 40, yaw: 0, pitch: .04, zoom: 1, t: 0, energia: .7, acordo: 0, festa: 0, carga: 0, jipe: true, anda: 0 };
  let modo = 'capa', parado = false, vel = 0, olhaX = 0, olhaY = 0, bairro = -1, falando = null, ate = 0, cargaAlvo = 0, festaAte = 0, antes = 0, ultimo = 0, lento = 0;
  const visto = { esq: 0, dir: 0, frente: 0, cliques: 0 };
  function entrar(m) { modo = m; document.body.className = m; $('oraculo').hidden = m !== 'oraculo'; $('fala').hidden = true; falando = null; }
  function guiar(i) {
    bairro = i; const b = V.BAIRROS[i]; $('gTit').textContent = b.nome; let t = b.guia;
    if (i === 4) { const tot = visto.esq + visto.dir + visto.frente || 1, L = [['para a esquerda', visto.esq], ['para a direita', visto.dir], ['para a frente', visto.frente]].sort((a, c) => c[1] - a[1])[0]; t += ' Relatório deles sobre você: passou ' + Math.round(L[1] / tot * 100) + '% do passeio olhando ' + L[0] + (visto.cliques ? ' e puxou conversa ' + visto.cliques + (visto.cliques > 1 ? ' vezes.' : ' vez.') : ' e não falou com ninguém.'); }
    $('gTxt').textContent = t;
  }
  function chegar() { s.z = V.FIM; entrar('oraculo'); s.jipe = false; $('solte').scrollIntoView({ block: 'nearest' }); $('arquivo').focus({ preventScroll: true }); }
  function embarcar() { s.z = 40; vel = 0; parado = false; bairro = -1; s.jipe = true; olhaX = olhaY = 0; s.x = 0; s.y = 7; s.zoom = 1; Object.keys(visto).forEach(k => { visto[k] = 0; }); $('bParar').textContent = 'Parar o jipe'; entrar('viagem'); }
  const suave = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  function passo(agora) {
    requestAnimationFrame(passo); if (V.gl.isContextLost()) return;
    if (modo === 'oraculo' && agora - ultimo < (ocupado ? 120 : 45)) return;   // com o Oráculo aberto, a cidade gasta menos para a análise andar
    const dt = Math.min(.3, (agora - antes) / 1000 || 0); antes = ultimo = agora; s.t += dt;
    if (modo === 'viagem') {
      const perto = V.BAIRROS.some(b => b.z && s.z > b.z - 30 && s.z < b.z + 120), falta = V.FIM - s.z, alvo = parado ? 0 : Math.min(perto ? 20 : 34, 3 + falta * .35); vel = suave(vel, alvo, 1.5, dt); s.z += vel * dt; s.anda = calmo ? 0 : vel / 30;
      s.yaw = suave(s.yaw, olhaX * 1.9, 4, dt); s.pitch = suave(s.pitch, .04 + olhaY * .6, 4, dt); s.y = 7 + Math.sin(s.t * 9) * .04 * s.anda;
      visto[s.yaw > .35 ? 'esq' : s.yaw < -.35 ? 'dir' : 'frente'] += dt;
      let b = 0; V.BAIRROS.forEach((q, i) => { if (s.z >= q.z - 30) b = i; }); if (b !== bairro) guiar(b);
      s.acordo = limita((s.z - 1300) / 330, .12, 1); $('rCarro').style.left = s.z / V.FIM * 100 + '%'; if (falta < 3) chegar();
    } else if (modo === 'oraculo') {   // de frente para a bateria, com o painel ocupando a direita
      s.z = suave(s.z, V.FIM - 40, 1.2, dt); s.y = suave(s.y, 20, 1.2, dt); s.yaw = suave(s.yaw, innerWidth > 1000 ? -.42 : 0, 1.5, dt); s.pitch = suave(s.pitch, .1, 1.5, dt); s.anda = 0; s.acordo = 1;
    } else { s.yaw = calmo ? .25 : .25 + Math.sin(s.t * .15) * .2; s.pitch = .06; s.anda = 0; s.acordo = .5; }
    s.carga = suave(s.carga, cargaAlvo, 2, dt); s.festa = suave(s.festa, agora < festaAte && !calmo ? 1 : 0, 3, dt); V.desenhar(s);
    if (falando) { const p = V.projetar(falando.x, falando.y + 6, falando.z), f = $('fala'); if (!p || agora > ate) { f.hidden = true; falando = null; } else f.style.transform = `translate(${limita(p.x - 40, 8, innerWidth - 280)}px,${limita(p.y, 90, innerHeight - 20)}px) translateY(-100%)`; }
    // Computador sofrendo? Diminui a nitidez.
    if (modo === 'viagem' && !document.hidden) { lento = dt >= .3 ? lento : dt > .045 ? lento + dt : Math.max(0, lento - dt * .5); if (lento > 2 && V.escala > .5) { V.escala *= .82; lento = 0; } }
  }
  const tela = $('tela'); let dedo = null;
  tela.addEventListener('pointerdown', e => { dedo = { x: e.clientX, y: e.clientY, ox: olhaX, oy: olhaY, mexeu: false }; });
  addEventListener('pointermove', e => { if (modo !== 'viagem') return; if (e.pointerType === 'mouse') { olhaX = -(e.clientX / innerWidth * 2 - 1); olhaY = -(e.clientY / innerHeight * 2 - 1); } else if (dedo) { olhaX = limita(dedo.ox + (e.clientX - dedo.x) / innerWidth * 1.6, -1, 1); olhaY = limita(dedo.oy + (e.clientY - dedo.y) / innerHeight * 1.2, -1, 1); } if (dedo && Math.hypot(e.clientX - dedo.x, e.clientY - dedo.y) > 12) dedo.mexeu = true; });
  addEventListener('pointerup', e => { const d = dedo; dedo = null; if (!d || d.mexeu || modo !== 'viagem') return; const q = V.quem(e.clientX, e.clientY, s.t); if (!q) return; visto.cliques++; falando = q; ate = performance.now() + 6000; $('fNome').textContent = q.nome + ', que ' + q.oque; $('fTexto').textContent = q.fala; $('fala').hidden = false; });
  addEventListener('keydown', e => { if (modo !== 'viagem' || e.target.tagName === 'BUTTON') return; if (e.key === 'ArrowLeft') olhaX = limita(olhaX + .15, -1, 1); if (e.key === 'ArrowRight') olhaX = limita(olhaX - .15, -1, 1); if (e.key === ' ') { e.preventDefault(); $('bParar').click(); } });
  $('bEmbarcar').onclick = embarcar; $('bDireto').onclick = $('bPular').onclick = chegar; $('bVoltar').onclick = embarcar; $('bParar').onclick = () => { parado = !parado; $('bParar').textContent = parado ? 'Seguir viagem' : 'Parar o jipe'; };
  V.BAIRROS.forEach(b => { const u = el('u'); u.style.left = b.z / V.FIM * 100 + '%'; $('rota').prepend(u); });

  /* ---------- Oráculo ---------- */
  let obra = null, ocupado = false, visao = null, fatores = [], qual = 0, cena = null, pedido = 0, camadaVista = 0;
  const mostrar = q => { for (const k of ['entrada', 'pensando', 'visao']) $(k).hidden = k !== q; $('oraculo').scrollTop = 0; };
  function falhou(t) { ocupado = false; cargaAlvo = 0; mostrar('entrada'); $('falha').textContent = t; $('falha').hidden = false; }
  function trabalhador() { if (obra) return obra; obra = new Worker('trabalhador.js'); obra.onmessage = e => recebe(e.data); obra.onerror = e => { e.preventDefault(); obra.terminate(); obra = null; falhou('A análise parou no meio, provavelmente por falta de memória. Tente com uma parte do arquivo.'); }; return obra; }
  function pedir(m, t) { if (ocupado) return; ocupado = true; $('falha').hidden = true; $('pTxt').textContent = 'Entregando ao Oráculo'; $('pBarra').style.width = '4%'; cargaAlvo = .05; mostrar('pensando'); $('bCancelar').focus({ preventScroll: true }); trabalhador().postMessage(m, t || []); }
  async function abrir(f) { if (!f || ocupado) return; if (f.size > 60 * 1048576) return falhou('O arquivo tem mais de 60 MB. Envie uma parte dele.'); let b; try { b = await f.arrayBuffer(); } catch (e) { return falhou('Não consegui ler este arquivo. Se ele estiver aberto em outro programa, feche e tente de novo.'); } pedir({ tipo: 'abrir', buf: b, nome: f.name }, [b]); }
  $('arquivo').onchange = e => { abrir(e.target.files[0]); e.target.value = ''; };
  $('bTexto').onclick = () => { const t = $('texto').value; if (!t.trim()) { $('texto').focus(); return falhou('Cole algum texto primeiro.'); } pedir({ tipo: 'colar', texto: t }); }; $('bExemplo').onclick = () => pedir({ tipo: 'exemplo' });
  $('bCancelar').onclick = () => { if (obra) obra.terminate(); obra = null; ocupado = false; cargaAlvo = 0; mostrar('entrada'); };
  $('bNovo').onclick = () => { cargaAlvo = 0; camada(0); mostrar('entrada'); };
  addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('arrasta'); }); addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('arrasta'); });
  addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('arrasta'); const f = e.dataTransfer.files[0]; if (!f || ocupado) return; if (modo !== 'oraculo') chegar(); abrir(f); });
  function recebe(d) {
    if (d.tipo === 'etapa') { $('pTxt').textContent = d.texto; $('pBarra').style.width = d.parte * 100 + '%'; cargaAlvo = d.parte; }
    if (d.tipo === 'erro') falhou(d.texto);
    if (d.tipo === 'visao') { ocupado = false; cargaAlvo = 1; festaAte = performance.now() + 3500; visao = d; desenharVisao(); mostrar('visao'); }
    if (d.tipo === 'cenario') { pedido--; if (!pedido) desenharCena(d); }
    if (d.tipo === 'olhou') olhou(d.futuro);
  }
  // Cada camada de erros é uma bateria dentro da bateria: a cidade lá fora muda junto.
  function camada(k) { if (k === camadaVista) return; camadaVista = k; V.erguer(k); }
  const plural = (n, a, b) => n2(n) + ' ' + (n === 1 ? a : b);
  function desenharVisao() {
    const T = visao.camadas.flatMap(c => c.achados), pr = T.filter(h => h.grau === 'provado').length, su = T.length - pr;
    $('vNome').textContent = visao.nome; $('vResumo').textContent = T.length ? [pr && plural(pr, 'erro com prova', 'erros com prova'), su && plural(su, 'ponto suspeito', 'pontos suspeitos')].filter(Boolean).join(' e ') + '.' : 'Não achei erros no que consegui conferir.';
    $('a-erros').textContent = T.length ? 'Erros (' + T.length + ')' : 'Erros'; $('a-futuros').hidden = !visao.planilha; erros(); cobertura(); futuros(); aba('erros');
  }
  const ABAS = ['erros', 'futuros', 'cob']; function aba(k) { for (const a of ABAS) { $('a-' + a).setAttribute('aria-selected', a === k); $('a-' + a).tabIndex = a === k ? 0 : -1; $('p-' + a).hidden = a !== k; } if (k !== 'erros') camada(0); }
  ABAS.forEach(a => { $('a-' + a).onclick = () => aba(a); }); $('abas').onkeydown = e => { const v = ABAS.filter(a => !$('a-' + a).hidden), i = v.findIndex(a => $('a-' + a).getAttribute('aria-selected') === 'true'), d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { const k = v[(i + d + v.length) % v.length]; aba(k); $('a-' + k).focus(); } };

  function cartao(h) {
    const c = el('article', 'achado'), selo = el('span', 'selo ' + h.grau, h.grau === 'provado' ? 'Provado' : 'Suspeito'); c.append(selo, el('h4', '', h.titulo), el('p', 'onde', (visao.planilha ? h.aba + ', célula ' + h.nome : 'Na ' + h.nome) + ': ' + h.atual));
    const u = el('ul'); h.prova.forEach(p => u.append(el('li', '', p))); c.append(u);
    if (h.conserto !== null) c.append(el('p', 'troca', (h.grau === 'provado' ? 'Valor certo: ' : 'Provável: ') + h.conserto)); else if (h.provavel !== null) c.append(el('p', 'troca', 'Valor mais provável: ' + h.provavel));
    if (h.quantico) {
      const d = el('details'), q = h.quantico, g = el('div', 'qubits'); d.append(el('summary', '', 'Como cheguei ao culpado'), el('p', 'nota', 'Cada número da linha virou um qubit, e as ' + n2(q.combinacoes) + ' combinações de culpados ficaram em superposição. A evolução quântica simulada concentrou a chance em quem melhor explica o erro. ' + (q.concorda ? 'A conferência exata, combinação por combinação, deu a mesma resposta.' : 'A conferência exata não deu a mesma resposta, e por isso eu não acuso ninguém.')));
      q.nomes.forEach((n, i) => { const b = el('i'); b.style.width = q.chances[i] * 100 + '%'; const w = el('div'); w.append(b); g.append(el('span', '', n), w, el('span', '', pc(q.chances[i]))); }); d.append(g); c.append(d);
    }
    return c;
  }
  function erros() {
    const P = $('p-erros'); P.replaceChildren(); const cheias = visao.camadas.filter(c => c.achados.length); if (!cheias.length) { P.append(el('p', '', 'Refiz o que dava para refazer e tudo fechou. Isso não garante que os dados sejam verdadeiros: só que combinam entre si. Veja em "O que conferi" o que ficou de fora.')); return; }
    if (cheias.length > 1) { const b = el('div', 'acoes'); b.setAttribute('role', 'group'); b.setAttribute('aria-label', 'Camadas'); cheias.forEach((c, k) => { const x = el('button', 'simples', k ? 'Descer à camada ' + (k + 1) + ' (' + c.achados.length + ')' : 'Camada 1 (' + c.achados.length + ')'); x.onclick = () => { camada(k); $('camada' + k).scrollIntoView({ behavior: calmo ? 'auto' : 'smooth' }); }; b.append(x); }); P.append(b); }
    cheias.forEach((c, k) => {
      const t = el('h3', 'camada', k ? 'Camada ' + (k + 1) + ': o que estava escondido' : 'Camada 1: o que está à vista'); t.id = 'camada' + k; if (cheias.length > 1) P.append(t); if (k) P.append(el('p', 'nota', 'Corrigi os erros provados da camada de cima (só aqui, seu arquivo não muda), refiz as contas, e isto apareceu.'));
      let i = 0; const cx = el('div'), mais = el('button', 'simples'); const por = () => { c.achados.slice(i, i + 60).forEach(h => cx.append(cartao(h))); i += 60; mais.hidden = i >= c.achados.length; mais.textContent = 'Mostrar mais (' + (c.achados.length - i) + ')'; }; mais.onclick = por; P.append(cx, mais); por();
    });
  }
  function cobertura() {
    const P = $('p-cob'), c = visao.cob, bl = (t, L) => { if (!L.length) return; P.append(el('h4', '', t)); const u = el('ul'); L.forEach(x => u.append(el('li', '', x))); P.append(u); }; P.replaceChildren(); const tem = [];
    if (visao.planilha) { tem.push(plural(c.celulas, 'célula lida', 'células lidas')); if (c.formulas) tem.push(n2(c.refeitas) + ' de ' + plural(c.formulas, 'fórmula refeita', 'fórmulas refeitas') + ' e comparadas com o resultado gravado'); if (c.tabelas) tem.push(plural(c.tabelas, 'tabela encontrada', 'tabelas encontradas')); } else { tem.push(plural(c.linhas, 'linha lida', 'linhas lidas')); tem.push(plural(c.contas || 0, 'conta escrita conferida', 'contas escritas conferidas')); }
    bl('O que conferi', tem); bl('Regras que descobri nos seus dados', c.regras.map(r => r.aba + ': ' + r.texto + ' (vale em ' + n2(r.bem) + ' de ' + n2(r.tot) + ' linhas)'));
    bl('O que não consegui conferir', [...(c.naoRefeitas ? [plural(c.naoRefeitas, 'fórmula que não refiz', 'fórmulas que não refiz') + ': ' + Object.entries(c.motivos).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([m, n]) => m + ' (' + n2(n) + ')').join('; ')] : []), ...c.sem]); bl('Avisos da leitura', c.avisos);
    bl('O que nenhuma conferência resolve', ['Um dado errado que combina com todos os outros passa despercebido. Eu comparo o arquivo com ele mesmo, não com a realidade.']);
  }

  /* ---------- Cenários ---------- */
  function futuros() {
    const P = $('p-futuros'); P.replaceChildren(); if (!visao.planilha) return; if (!visao.modelos.length) { P.append(el('p', '', visao.cob.formulas > 60000 || !visao.fundo ? 'Esta planilha é grande demais para refazer inteira em cada futuro. Para ver cenários, entregue só a parte que interessa.' : 'Não achei neste arquivo um resultado que dependa de outros números. Sem isso, qualquer cenário seria palpite meu.')); return; }
    const l = el('label', '', 'Resultado para explorar '), sel = el('select'); visao.modelos.forEach((m, i) => { const o = el('option', '', m.nome + ' (' + m.onde + ')'); o.value = i; sel.append(o); }); l.append(sel); const corpo = el('div'); corpo.id = 'cena'; P.append(l, corpo); sel.onchange = () => escolher(+sel.value); escolher(Math.max(0, visao.modelos.findIndex(m => !m.naoSei)), sel);
  }
  // Quem está emaranhado segue o primeiro marcado: a chance própria deixa de valer, e a tela mostra isso.
  function calcular() { const g = fatores.findIndex(f => f.junto); fatores.forEach((f, i) => { const p = $('chance' + i), segue = f.junto && i !== g; if (!p) return; p.disabled = segue; $('chanceTxt' + i).textContent = segue ? ' segue ' + visao.modelos[qual].fatores[g].nome : ' ' + p.value + '%'; }); pedido++; obra.postMessage({ tipo: 'cenario', k: qual, fatores }); }
  function escolher(k, sel) {
    if (sel) sel.value = k; qual = k; const m = visao.modelos[k], C = $('cena'); C.replaceChildren(); if (m.naoSei) { C.append(el('p', '', 'Não sei. ' + m.naoSei)); return; }
    fatores = m.fatores.map(f => ({ var: f.var, chance: f.chance, junto: false })); const hip = m.fatores.some(f => !f.hist);
    C.append(el('p', 'nota', 'Cada número abaixo é um qubit: pode subir ou cair. Os ' + (1 << fatores.length) + ' futuros existem juntos, e cada um é a sua conta refeita ' + m.origem + '. ' + (hip ? 'Onde o arquivo não tem histórico suficiente, uso uma hipótese minha: 10% para cima ou para baixo, metade das chances para cada lado. Ajuste com o que você sabe.' : 'As chances vêm do histórico do próprio arquivo.')));
    const provados = visao.camadas.flatMap(c => c.achados).filter(h => h.grau === 'provado').length; if (provados) C.append(el('p', 'aviso', 'Estes cenários usam os números como estão no arquivo, com ' + plural(provados, 'erro provado', 'erros provados') + ' ainda sem correção. Corrija e analise de novo antes de decidir algo por aqui.'));
    const vivo = el('div'); vivo.id = 'vivo'; C.append(vivo, el('h4', '', 'O que pode mudar')); const r = el('div', 'rola'), t = el('table'), h = el('tr'); ['Número', 'Quanto muda', 'Chance de subir', 'Andam juntos', 'Peso no resultado'].forEach(x => h.append(el('th', '', x))); t.append(h);
    m.fatores.forEach((f, i) => {
      const tr = el('tr'), a = el('td', '', f.nome), v = el('input'), p = el('input'), pv = el('span', '', ' ' + pc(f.chance)), j = el('input'), fo = el('td'); a.append(el('small', '', f.hist ? 'do histórico, ' + f.hist.meses + ' meses' : 'hipótese')); v.type = 'number'; v.min = 1; v.max = 90; v.step = 1; v.value = Math.round(f.var * 1000) / 10; p.type = 'range'; p.min = 1; p.max = 99; p.value = Math.round(f.chance * 100); j.type = 'checkbox'; fo.id = 'forca' + i;
      v.setAttribute('aria-label', 'Quanto ' + f.nome + ' muda, em %'); p.setAttribute('aria-label', 'Chance de ' + f.nome + ' subir'); j.setAttribute('aria-label', f.nome + ' anda junto com os outros marcados');
      v.onchange = () => { const x = limita(+v.value || 10, .1, 90); v.value = x; fatores[i].var = x / 100; calcular(); }; p.id = 'chance' + i; pv.id = 'chanceTxt' + i; p.oninput = () => { fatores[i].chance = p.value / 100; pv.textContent = ' ' + p.value + '%'; }; p.onchange = calcular; j.onchange = () => { fatores[i].junto = j.checked; calcular(); };
      const c = [v, p, j].map((x, k) => { const d = el('td'); d.append(x); if (!k) d.append(' %'); if (k === 1) d.append(pv); return d; }); tr.append(a, ...c, fo); t.append(tr);
    }); r.append(t); C.append(r, el('p', 'nota', '"Andam juntos" emaranha os números marcados: medir um decide os outros, que sobem ou caem na mesma direção, com a chance do primeiro marcado.')); calcular();
  }
  const SVG = 'http://www.w3.org/2000/svg', sv = (t, a) => { const e = document.createElementNS(SVG, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
  const val = v => visao.modelos[qual].pct ? n2(v * 100) + '%' : n2(v), curto = v => visao.modelos[qual].pct ? n2(v * 100) + '%' : new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumSignificantDigits: 3 }).format(v);
  function desenharCena(d) {
    if (d.k !== qual) return; const B = $('vivo'); B.replaceChildren(); if (d.naoSei) { B.append(el('p', '', 'Não sei. ' + d.naoSei)); return; } cena = d; const N = el('div', 'numeros'), cx = (v, t) => { const x = el('div'); x.append(el('b', '', v), el('span', '', t)); N.append(x); };
    cx(val(d.base), 'hoje'); cx(pc(d.acima), 'chance de ficar acima de hoje'); cx(val(d.p10) + ' a ' + val(d.p90), 'faixa que cobre pelo menos 80% das chances'); cx(val(d.pior.v) + ' a ' + val(d.melhor.v), 'do menor ao maior futuro'); B.append(N);
    // Futuros agrupados em faixas; a divisão cai exatamente no valor de hoje, para nenhuma barra misturar as duas cores.
    const W = 800, H = 230, X0 = 14, X1 = 786, Y0 = 186, a = Math.min(d.pior.v, d.base), b = Math.max(d.melhor.v, d.base), larg = b - a || 1, px = v => X0 + (v - a) / larg * (X1 - X0), F = 26, nb = d.base > a ? Math.max(1, Math.round((d.base - a) / larg * F)) : 0, na = b > d.base ? Math.max(1, F - nb) : 0, fx = [];
    for (let i = 0; i < nb; i++) fx.push({ a: a + (d.base - a) * i / nb, b: a + (d.base - a) * (i + 1) / nb, p: 0, n: 0, sobe: false }); for (let i = 0; i < na; i++) fx.push({ a: d.base + (b - d.base) * i / na, b: d.base + (b - d.base) * (i + 1) / na, p: 0, n: 0, sobe: true });
    for (const f of d.lista) { const g = f.v > d.base ? nb + Math.min(na - 1, Math.floor((f.v - d.base) / (b - d.base) * na)) : Math.min(nb - 1, Math.floor((f.v - a) / (d.base - a || 1) * nb)); const q = fx[Math.max(0, g)]; if (q) { q.p += f.p; q.n++; f.faixa = q; } }
    const mx = Math.max(...fx.map(q => q.p), 1e-9), g = sv('svg', { id: 'graf', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Chance de cada faixa de resultado, de ' + val(a) + ' a ' + val(b) + '. ' + pc(d.acima) + ' das chances ficam acima de hoje.' }); g.append(sv('line', { x1: X0, x2: X1, y1: Y0, y2: Y0, stroke: '#7d61b3' }));
    fx.forEach(q => { const x = px(q.a) + 1, w = Math.max(2, px(q.b) - px(q.a) - 2), h = q.p / mx * 140; if (q.p) { const r = Math.min(4, w / 2, h); q.barra = sv('path', { class: 'b', d: `M${x} ${Y0}V${Y0 - h + r}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}V${Y0}Z`, fill: q.sobe ? 'var(--acima)' : 'var(--abaixo)' }); g.append(q.barra); } const z = sv('rect', { x: x - 1, y: 20, width: w + 2, height: Y0 - 20, fill: 'transparent' }); z.onpointermove = e => dica(e, val(q.a) + ' a ' + val(q.b) + ': ' + pc(q.p) + ' de chance, ' + plural(q.n, 'futuro', 'futuros')); z.onpointerleave = () => dica(); g.append(z); });
    const hx = px(d.base); g.append(sv('line', { x1: hx, x2: hx, y1: 26, y2: Y0, stroke: '#fff', 'stroke-width': 2, 'pointer-events': 'none' })); const tx = (x, y, t, an) => { const e = sv('text', { x, y, 'text-anchor': an }); e.textContent = t; g.append(e); }; tx(limita(hx, 60, W - 60), 18, 'hoje: ' + curto(d.base), 'middle'); tx(X0, Y0 + 20, curto(a), 'start'); tx(X1, Y0 + 20, curto(b), 'end');
    const L = el('div', 'legenda'); [['var(--abaixo)', 'igual ou abaixo de hoje'], ['var(--acima)', 'acima de hoje']].forEach(([c, t]) => { const x = el('span'), i = el('i'); i.style.background = c; x.append(i, t); L.append(x); }); const ac = el('div', 'acoes'), o = el('button', 'grande', 'Olhar um futuro'); o.onclick = () => obra.postMessage({ tipo: 'olhar' }); ac.append(o); const R = el('div'); R.id = 'olhado'; R.setAttribute('role', 'status'); R.append(el('p', 'nota', 'Enquanto ninguém olha, todos continuam possíveis. A altura da barra é a chance de cada faixa.')); B.append(el('h4', '', 'Todos os futuros de uma vez'), g, L, R, ac);
    d.forca.forEach((f, i) => { const c = $('forca' + i); if (c) c.textContent = (f > 0 ? '+' : '') + val(f); });
  }
  function olhou(f) {
    if (!cena || !$('olhado')) return; const alvo = cena.lista.find(x => x.z === f.z), m = visao.modelos[qual]; $('graf').querySelectorAll('.b').forEach(b => { b.style.opacity = alvo.faixa && b === alvo.faixa.barra ? 1 : .22; });
    const R = $('olhado'), dif = f.v - cena.base; R.replaceChildren(el('p', '', 'Você olhou, e sobrou este futuro: ' + val(f.v) + ' (' + (dif >= 0 ? '+' : '') + val(dif) + ' em relação a hoje). Ele tinha ' + pc(f.p) + ' de chance.'), el('p', 'nota', m.fatores.map((x, i) => x.nome + ' ' + (f.z >> i & 1 ? 'sobe ' : 'cai ') + n2(fatores[i].var * 100) + '%').join(', ') + '. É um sorteio com as chances da tabela, não uma previsão.'));
  }
  function dica(e, t) { let d = $('dica'); if (!e) { if (d) d.remove(); return; } if (!d) { d = el('div'); d.id = 'dica'; document.body.append(d); } d.textContent = t; d.style.left = limita(e.clientX + 12, 0, innerWidth - d.offsetWidth - 8) + 'px'; d.style.top = e.clientY - 40 + 'px'; }

  $('bSalvar').onclick = () => {
    // Texto que começa com sinal de fórmula ganha um apóstrofo, para o Excel não executar.
    const q = x => { let t = String(x === null || x === undefined ? '' : x); if (/^[=+@\t\r]|^-(?![\d.,]+%?$)/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; }, L = [['Camada', 'Certeza', 'Aba', 'Onde', 'Problema', 'Está escrito', 'Valor certo ou provável', 'Prova']];
    visao.camadas.forEach((c, k) => c.achados.forEach(h => L.push([k + 1, h.grau, h.aba, h.nome, h.titulo, h.atual, h.conserto !== null ? h.conserto : h.provavel !== null ? h.provavel : h.duvida.length ? 'não sei: pode ser ' + h.duvida.join(' ou ') : '', h.prova.join(' ')]))); const c = visao.cob; L.push([], ['Não conferido'], ...[...(c.naoRefeitas ? [n2(c.naoRefeitas) + ' fórmulas: ' + Object.keys(c.motivos).join('; ')] : []), ...c.sem, ...c.avisos].map(x => [x]));
    const u = URL.createObjectURL(new Blob(['\ufeff' + L.map(r => r.map(q).join(';')).join('\r\n')], { type: 'text/csv' })), a = el('a'); a.href = u; a.download = 'oraculo - ' + visao.nome.replace(/\.\w+$/, '').replace(/[\\/:*?"<>|]/g, ' ') + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000);
  };

  if (!V.iniciar(tela)) { tela.hidden = true; entrar('oraculo'); $('bVoltar').hidden = true; } else { V.medir(); addEventListener('resize', V.medir); requestAnimationFrame(passo); }
  window.Oraculo = { get estado() { return { modo, z: s.z, vel, escala: V.escala, ocupado, visao, cena, s }; }, ir(z) { s.z = z; } };
})();
