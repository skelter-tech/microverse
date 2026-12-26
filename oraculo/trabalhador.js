'use strict';
/* Roda a análise fora da tela, para o passeio não travar. Nada aqui usa a rede. */
importScripts('../nave/quantico.js', 'formulas.js', 'nomes.js', 'leitor.js', 'culpados.js', 'analise.js', 'cenarios.js', 'exemplo.js');
let pasta = null, modelos = [], prontos = [], ultimo = null;
const etapa = (texto, parte) => postMessage({ tipo: 'etapa', texto, parte });
// A tela recebe tudo já escrito como se lê no Brasil.
function escrito(h, v) { const x = pasta.tipo === 'planilha' && (pasta.abas[h.i].L[h.l] || [])[h.c] || {}; return Analise.mostra({ v, p: x.p, d: x.d }); }
function resumo(r) { return { consertos: r.consertos || 0, achados: r.achados.map(h => ({ tipo: h.tipo, grau: h.grau, aba: h.aba, nome: h.nome, titulo: h.tipo === 'erro' ? 'Erro ' + Nomes.erro(h.titulo.slice(5)) : h.titulo, atual: Nomes.erro(h.atual), prova: h.prova, impacto: h.impacto, quantico: h.quantico, conserto: h.conserto ? h.conserto.f ? '=' + Nomes.emPortugues(h.conserto.f) : escrito(h, h.conserto.v) : null, provavel: 'provavel' in h ? escrito(h, h.provavel) : null, duvida: (h.duvida || []).map(d => d.nome) })) }; }
async function analisar(p) {
  pasta = p; const pl = p.tipo === 'planilha'; let n = 0; if (pl) p.abas.forEach(a => a.L.forEach(r => { if (r) r.forEach(() => n++); }));
  if (pl && !n) { const e = new Error('Não há nenhum dado neste arquivo.'); e.claro = true; throw e; }
  etapa(pl ? 'Refazendo as contas de ' + n.toLocaleString('pt-BR') + ' células' : 'Lendo o texto linha por linha', .3);
  const t0 = performance.now(), um = pl ? Analise.analisar(p) : Analise.analisarTexto(p), dt = performance.now() - t0; let cam = [um], fundo = true;
  if (pl && dt < 9000) { etapa('Descendo mais uma camada: o que cada erro escondia', .65); cam = Analise.camadas(p, um); } else if (pl) { fundo = false; um.cob.sem.push('A planilha é muito grande. Não desci às camadas seguintes: depois de corrigir os erros, analise de novo.'); }
  etapa('Colocando os futuros em superposição', .85);
  modelos = []; prontos = []; if (pl && dt < 20000) for (const m of Cenarios.modelos(p, um)) { const t = performance.now(), q = Cenarios.preparar(m); if (q.naoSei) { modelos.push(m); prontos.push(q); continue; } const ms = (performance.now() - t) / (m.fatores.length + 1); while (q.fatores.length > 2 && ms * (1 << q.fatores.length) > 5000) q.fatores.pop(); modelos.push(m); prontos.push(q); }
  else if (pl) um.cob.sem.push('Não montei cenários, porque refazer a planilha inteira para cada futuro demoraria demais.');
  postMessage({ tipo: 'visao', nome: p.nome, planilha: pl, camadas: cam.map(resumo), fundo, cob: Object.assign({}, um.cob, { motivos: Object.fromEntries(Object.entries(um.cob.motivos).map(([m, n]) => [Nomes.frase(m), n])) }), ms: performance.now() - t0, modelos: modelos.map((m, i) => ({ nome: m.nome, onde: m.onde, pct: m.pct, hoje: m.hoje, origem: m.origem, naoSei: prontos[i].naoSei, fatores: prontos[i].fatores })) });
}
onmessage = async e => {
  const d = e.data;
  try {
    if (d.tipo === 'abrir') { etapa('Abrindo o arquivo', .1); await analisar(await Leitor.abrir(new Uint8Array(d.buf), d.nome)); }
    if (d.tipo === 'exemplo') await analisar(Exemplo.pasta());
    if (d.tipo === 'colar') { etapa('Lendo o que você escreveu', .1); await analisar(Leitor.colar(d.texto, d.nome || 'Texto colado', d.ext)); }
    if (d.tipo === 'cenario') {
      const q = prontos[d.k]; d.fatores.forEach((f, i) => { q.fatores[i].var = f.var; q.fatores[i].chance = f.chance; q.fatores[i].junto = f.junto; }); ultimo = Cenarios.futuros(modelos[d.k], q);
      const u = ultimo; postMessage(u.naoSei ? { tipo: 'cenario', k: d.k, naoSei: u.naoSei } : { tipo: 'cenario', k: d.k, base: q.base, lista: u.lista, media: u.media, p10: u.p10, p50: u.p50, p90: u.p90, pior: u.pior, melhor: u.melhor, acima: u.acima, forca: u.forca });
    }
    if (d.tipo === 'olhar' && ultimo && !ultimo.naoSei) { const u = new Uint32Array(16); crypto.getRandomValues(u); let i = 0; postMessage({ tipo: 'olhou', futuro: Cenarios.olhar(ultimo, () => u[i++] / 4294967296) }); }
  } catch (x) { console.error(x); postMessage({ tipo: 'erro', texto: x && x.claro ? x.message : 'Não consegui analisar este arquivo até o fim. Não mostro uma análise pela metade. Tente salvar de novo no Excel ou enviar só uma parte.' }); }
};
