'use strict';
/* Abre o arquivo aqui mesmo, sem enviar nada: .xlsx, .xlsm, .csv, .tsv, .json, .docx, .txt e .md. */
const Leitor = (() => {
  const F = typeof Formulas !== 'undefined' ? Formulas : require('./formulas.js');
  const LIMITE = 60e6, MAX = 250e6;
  const falha = m => { const e = new Error(m); e.claro = true; throw e; };
  async function inflar(b) {
    const r = new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), p = []; let n = 0;
    for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > MAX) { r.cancel(); falha('O arquivo fica grande demais ao ser aberto.'); } p.push(value); }
    const s = new Uint8Array(n); let i = 0; for (const x of p) { s.set(x, i); i += x.length; } return s;
  }
  async function zip(b) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength); let f = b.length - 22; while (f >= 0 && v.getUint32(f, true) !== 0x06054b50) f--;
    if (f < 0) falha('O arquivo está danificado ou protegido por senha.');
    const n = v.getUint16(f + 10, true), m = new Map(); let p = v.getUint32(f + 16, true);
    for (let i = 0; i < n; i++) {
      if (p + 46 > b.length || v.getUint32(p, true) !== 0x02014b50) falha('O arquivo está danificado.');
      const met = v.getUint16(p + 10, true), tam = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), el = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), em = v.getUint32(p + 42, true), nome = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl));
      m.set(nome.replace(/^\//, '').toLowerCase(), { met, tam, em }); p += 46 + nl + el + cl;
    }
    return async nome => {
      const e = m.get(nome.toLowerCase()); if (!e) return null; const i = e.em + 30 + v.getUint16(e.em + 26, true) + v.getUint16(e.em + 28, true), d = b.subarray(i, i + e.tam);
      if (e.met !== 0 && e.met !== 8) falha('O arquivo usa uma compactação que não conheço.');
      let s; try { s = e.met ? await inflar(d) : d; } catch (x) { if (x.claro) throw x; falha('O arquivo está danificado.'); } return new TextDecoder().decode(s);
    };
  }
  const ENT = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
  const des = s => s.indexOf('&') < 0 ? s : s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (t, h, d, n) => h ? String.fromCodePoint(parseInt(h, 16)) : d ? String.fromCodePoint(+d) : ENT[n] || t);
  const RE = {}, atr = (s, n) => { const m = (RE[n] || (RE[n] = new RegExp('(?:^|\\s)' + n + '="([^"]*)"'))).exec(s); return m ? des(m[1]) : undefined; };
  const juntaT = s => { let r = ''; for (const m of s.replace(/<(?:\w+:)?rPh\b[^]*?<\/(?:\w+:)?rPh>/g, '').matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([^<]*)<\/(?:\w+:)?t>/g)) r += des(m[1]); return r.replace(/_x([\dA-F]{4})_/g, (t, h) => String.fromCharCode(parseInt(h, 16))); };
  const novaAba = nome => ({ nome, L: [], colunas: 0 });
  function poe(a, l, c, x) { (a.L[l] || (a.L[l] = []))[c] = x; if (c >= a.colunas) a.colunas = c + 1; }

  async function xlsx(b, nome) {
    const le = await zip(b), wb = await le('xl/workbook.xml'); if (!wb) falha('Este arquivo não é uma planilha do Excel.');
    const rels = await le('xl/_rels/workbook.xml.rels') || '', alvo = new Map(); for (const m of rels.matchAll(/<(?:\w+:)?Relationship\b([^>]*)>/g)) { const t = atr(m[1], 'Target') || ''; alvo.set(atr(m[1], 'Id'), t.startsWith('/') ? t.slice(1) : 'xl/' + t); }
    const ss = [], sst = await le('xl/sharedStrings.xml'); if (sst) for (const m of sst.matchAll(/<(?:\w+:)?si(?:\s[^>]*)?(?:\/>|>([^]*?)<\/(?:\w+:)?si>)/g)) ss.push(m[1] ? juntaT(m[1]) : '');
    const est = await le('xl/styles.xml') || '', fm = new Map(); for (const m of est.matchAll(/<(?:\w+:)?numFmt\b([^>]*)>/g)) fm.set(+atr(m[1], 'numFmtId'), atr(m[1], 'formatCode') || '');
    const xfs = (/<(?:\w+:)?cellXfs\b[^]*?<\/(?:\w+:)?cellXfs>/.exec(est) || [''])[0], ehData = [], ehPct = [];
    for (const m of xfs.matchAll(/<(?:\w+:)?xf\b([^>]*)>/g)) { const k = +(atr(m[1], 'numFmtId') || 0), f = (fm.get(k) || '').replace(/"[^"]*"|\\.|\[[^\]]*\]/g, ''); ehData.push((k >= 14 && k <= 22) || (k >= 45 && k <= 47) || (/[dyhs]/i.test(f) && !/[0#]/.test(f.replace(/s\.0+/i, '')))); ehPct.push(k === 9 || k === 10 || f.includes('%')); }
    const p = { nome, tipo: 'planilha', abas: [], nomes: new Map(), avisos: [], iterativo: /<(?:\w+:)?calcPr\b[^>]*iterate="(1|true)"/.test(wb), d1904: /date1904="(1|true)"/.test(wb) };
    if (p.d1904) p.avisos.push('Esta planilha usa o calendário do Mac (1904). As contas com datas não foram conferidas.');
    for (const m of wb.matchAll(/<(?:\w+:)?definedName\b([^>]*)>([^<]*)</g)) if (atr(m[1], 'localSheetId') === undefined) p.nomes.set((atr(m[1], 'name') || '').toLowerCase(), des(m[2]));
    for (const m of wb.matchAll(/<(?:\w+:)?sheet\s([^>]*)>/g)) {
      const cam = alvo.get(atr(m[1], '\\w+:id')), a = novaAba(atr(m[1], 'name')); a.oculta = /hidden/i.test(atr(m[1], 'state') || ''); p.abas.push(a);
      const x = cam && await le(cam); if (!x || !/<(?:\w+:)?sheetData/.test(x)) continue;
      const comp = new Map(); let l = -1, c = -1;
      for (const t of x.matchAll(/<(?:\w+:)?row\b([^>]*)>|<(?:\w+:)?c\b((?:[^>"]|"[^"]*")*?)(?:\/>|>([^]*?)<\/(?:\w+:)?c>)/g)) {
        if (t[1] !== undefined) { const r = atr(t[1], 'r'); l = r ? r - 1 : l + 1; c = -1; continue; }
        const at = t[2], r = atr(at, 'r'); if (r) { const q = /^([A-Z]+)(\d+)$/.exec(r); if (!q) continue; c = F.coluna(q[1]); l = q[2] - 1; } else c++;
        const corpo = t[3]; if (!corpo) continue;
        const tp = atr(at, 't') || 'n', s = +(atr(at, 's') || 0), mv = /<(?:\w+:)?v(?:\s[^>]*)?>([^<]*)</.exec(corpo), mf = /<(?:\w+:)?f\b([^>]*?)(?:\/>|>([^<]*)<)/.exec(corpo), o = { v: null };
        if (tp === 'inlineStr') o.v = juntaT(corpo);
        else if (mv) {
          const v = des(mv[1]);
          if (tp === 's') o.v = ss[+v] === undefined ? '' : ss[+v]; else if (tp === 'b') o.v = v === '1'; else if (tp === 'e') { o.v = v; o.e = true; } else if (tp === 'str' || tp === 'd') o.v = v;
          else { o.v = +v; if (ehData[s]) o.d = true; if (ehPct[s]) o.p = true; }
        }
        else if (tp === 'str') o.v = '';   // o Excel grava texto vazio sem valor nenhum
        if (mf) {
          const ft = atr(mf[1], 't'), si = atr(mf[1], 'si'); let f = des(mf[2] || '');
          if (ft === 'shared') { if (f) comp.set(si, { f, l, c }); else { const q = comp.get(si); f = q ? F.mover(q.f, l - q.l, c - q.c) || '' : ''; } }
          if (ft === 'array' || ft === 'dataTable' || atr(at, 'cm')) o.matriz = true;
          if (f) o.f = f; else o.matriz = true;
        }
        if (o.v !== null || o.f) poe(a, l, c, o);
      }
    }
    return p;
  }

  /* ---------- Texto separado ---------- */
  function texto(b) { if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b); try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { return new TextDecoder('windows-1252').decode(b); } }
  function campos(s, sep, max) {
    const L = []; let r = [], v = '', asp = false; const n = s.length;
    for (let i = 0; i < n; i++) {
      const x = s[i];
      if (asp) { if (x === '"') { if (s[i + 1] === '"') { v += '"'; i++; } else asp = false; } else v += x; }
      else if (x === '"' && v === '') asp = true; else if (x === sep) { r.push(v); v = ''; } else if (x === '\n') { r.push(v); v = ''; L.push(r); r = []; if (max && L.length >= max) return L; } else if (x !== '\r') v += x;
    }
    if (v !== '' || r.length) { r.push(v); L.push(r); } return L;
  }
  function separador(s) {
    let m = [',', 0];
    for (const x of [';', '\t', ',', '|']) { const L = campos(s.slice(0, 60000), x, 40).filter(r => r.length > 1 || r[0]); if (L.length < 2) continue; const n = L.map(r => r.length), moda = n.slice().sort((a, b) => a - b)[n.length >> 1], nota = n.filter(k => k === moda).length / n.length * Math.log(1 + moda); if (moda > 1 && nota > m[1]) m = [x, nota]; }
    return m;
  }
  const NUMERO = /^\(?[-+]?\s*(?:R\$|US\$|\$|€)?\s*[-+]?\d[\d.,\s]*%?\)?$/;
  // Que sinal separa as casas decimais nesta coluna: decidido por provas, não por palpite.
  function decimal(vs) {
    let br = 0, us = 0;
    for (const v of vs) {
      const s = v.replace(/[^\d.,]/g, ''), p = s.lastIndexOf('.'), g = s.lastIndexOf(',');
      if (p >= 0 && g >= 0) g > p ? br++ : us++;
      else if (g >= 0) { if (s.split(',').length > 2) us++; else if (s.length - g - 1 !== 3 || g > 3 || g === 0 || /^0,/.test(s)) br++; }
      else if (p >= 0) { if (s.split('.').length > 2) br++; else if (s.length - p - 1 !== 3 || p > 3 || p === 0 || /^0\./.test(s)) us++; }
    }
    return br && us ? 'misto' : br ? 'br' : us ? 'us' : null;
  }
  function numero(v, dec) {
    let s = v.trim(); if (!NUMERO.test(s)) return null; const neg = /^\(.*\)$/.test(s) || s.includes('-'), pct = s.includes('%'); s = s.replace(/[^\d.,]/g, '');
    if (dec === 'us') { if (!/^(\d{1,3}(,\d{3})+|\d*)(\.\d*)?$/.test(s)) return null; s = s.replace(/,/g, ''); } else { if (!/^(\d{1,3}(\.\d{3})+|\d*)(,\d*)?$/.test(s)) return null; s = s.replace(/\./g, '').replace(',', '.'); }
    const n = +s; if (s === '' || !isFinite(n)) return null; return { n: (neg ? -n : n) / (pct ? 100 : 1), pct };
  }
  const valida = (a, m, d) => { const t = new Date(Date.UTC(a, m - 1, d)); return m >= 1 && m <= 12 && d >= 1 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d; };
  function tabela(linhas, nome) {
    const a = novaAba(nome), avisos = []; let larg = 0; for (const r of linhas) if (r.length > larg) larg = r.length;
    const cols = Array.from({ length: larg }, (_, c) => { const vs = []; for (let l = 1; l < linhas.length; l++) { const v = (linhas[l][c] || '').trim(); if (v && NUMERO.test(v)) vs.push(v); } return { vs, dec: decimal(vs) }; });
    const votos = cols.map(c => c.dec), geral = votos.filter(x => x === 'us').length > votos.filter(x => x === 'br').length ? 'us' : 'br';
    cols.forEach((c, i) => {
      const tit = ((linhas[0] || [])[i] || '').trim() || F.letras(i); c.zeros = c.vs.some(v => /^0\d/.test(v));   // código com zero à esquerda é texto
      if (c.dec === 'misto') avisos.push('A coluna "' + tit + '" mistura ponto e vírgula como separador de casas decimais. Deixei os valores dela como texto.');
      c.usa = c.dec || geral; const amb = !c.dec && c.vs.find(v => /^\D*\d{1,3}[.,]\d{3}\D*$/.test(v));
      if (amb) avisos.push('Na coluna "' + tit + '", valores como ' + amb + ' podem ser milhar ou casa decimal. Li do jeito ' + (c.usa === 'br' ? 'brasileiro' : 'americano') + '.');
      let dm = 0, md = 0; for (let l = 1; l < linhas.length; l++) { const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/.exec((linhas[l][i] || '').trim()); if (m) { if (+m[1] > 12) dm++; if (+m[2] > 12) md++; } } c.md = md > 0 && dm === 0;
      if (dm && md) avisos.push('A coluna "' + tit + '" mistura datas com o dia primeiro e com o mês primeiro. Li todas com o dia primeiro.');
    });
    const horas = m => ((+m[4] || 0) * 3600 + (+m[5] || 0) * 60 + (+m[6] || 0)) / 86400;
    linhas.forEach((r, l) => r.forEach((bruto, c) => {
      const v = bruto.trim(); if (v === '') return; const q = cols[c]; let o = { v }, m;
      if (l && (m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(v))) { const y = m[3].length === 2 ? 2000 + +m[3] : +m[3], d = q.md ? +m[2] : +m[1], me = q.md ? +m[1] : +m[2]; if (valida(y, me, d)) o = { v: F.serial(y, me, d) + horas(m), d: true }; }
      else if (l && (m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?.*)?$/.exec(v))) { if (valida(+m[1], +m[2], +m[3])) o = { v: F.serial(+m[1], +m[2], +m[3]) + horas(m), d: true }; }
      else if (l && !q.zeros && q.dec !== 'misto' && v.replace(/\D/g, '').length <= 15) { const n = numero(v, q.usa); if (n) { o = { v: n.n }; if (n.pct) o.p = true; } }
      if (/^#(REF!|N\/A|N\/D|VALUE!|VALOR!|DIV\/0!|NAME\?|NOME\?|NUM!|NÚM!)$/.test(v)) o = { v, e: true };
      poe(a, l, c, o);
    }));
    return { a, avisos };
  }
  function csv(s, nome, sep) { s = s.replace(/^\ufeff/, ''); const m = /^sep=(.)\r?\n/i.exec(s); if (m) { sep = m[1]; s = s.slice(m[0].length); } const t = tabela(campos(s, sep || separador(s)[0]), 'Dados'); return { nome, tipo: 'planilha', abas: [t.a], nomes: new Map(), avisos: t.avisos, semFormulas: true }; }
  function json(s, nome) {
    let j; try { j = JSON.parse(s); } catch (e) { falha('O JSON está escrito errado e não abre: ' + e.message); }
    const L = Array.isArray(j) ? j : Object.values(j || {}).filter(Array.isArray).sort((a, b) => b.length - a.length)[0]; if (!L || !L.length || typeof L[0] !== 'object') return { nome, tipo: 'texto', texto: s, avisos: [] };
    const cs = [...new Set(L.slice(0, 2000).flatMap(o => Object.keys(o || {})))], a = novaAba('Dados'); cs.forEach((k, c) => poe(a, 0, c, { v: k }));
    L.forEach((o, l) => cs.forEach((k, c) => { let v = o && o[k]; if (v === null || v === undefined || v === '') return; if (typeof v === 'object') v = JSON.stringify(v); poe(a, l + 1, c, { v }); }));
    return { nome, tipo: 'planilha', abas: [a], nomes: new Map(), avisos: [], semFormulas: true };
  }
  async function docx(b, nome) {
    const x = await (await zip(b))('word/document.xml'); if (!x) falha('Este arquivo não é um documento do Word.');
    const t = x.split(/<\/w:p>/).map(p => { let s = ''; for (const m of p.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<|<w:(tab|br)\b/g)) s += m[2] ? ' ' : des(m[1]); return s; }).join('\n'); return { nome, tipo: 'texto', texto: t, avisos: [] };
  }

  async function abrir(b, nome) {
    if (!(b instanceof Uint8Array)) b = new Uint8Array(b); if (b.length > LIMITE) falha('O arquivo tem mais de 60 MB. Envie uma parte dele.'); if (!b.length) falha('O arquivo está vazio.');
    const ext = (/\.(\w+)$/.exec(nome) || ['', ''])[1].toLowerCase();
    if (b[0] === 0x50 && b[1] === 0x4b) return ext === 'docx' ? docx(b, nome) : xlsx(b, nome);
    if (b[0] === 0xd0 && b[1] === 0xcf) falha('Este é um arquivo antigo (.xls) ou com senha. Abra no Excel ou no BAN Office e salve como .xlsx, sem senha.');
    if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44) falha('Ainda não leio PDF: a ordem dos números pode sair trocada, e aí a análise erraria. Envie a planilha, o texto ou o Word de origem.');
    if (b.subarray(0, 4000).includes(0) && !(b[0] === 0xff && b[1] === 0xfe)) falha('Não reconheço este tipo de arquivo. Aceito Excel, CSV, JSON, Word e texto.');
    return colar(texto(b), nome, ext);
  }
  function colar(s, nome, ext) {
    if (ext === 'json' || (!ext && /^\s*\[\s*\{/.test(s))) return json(s, nome); if (ext === 'csv' || ext === 'tsv') return csv(s, nome);
    const [sep, nota] = separador(s); if (ext !== 'md' && nota > .8 && sep !== ',') return csv(s, nome, sep); return { nome, tipo: 'texto', texto: s, avisos: [] };
  }
  return { abrir, colar, csv, numero, decimal };
})();
if (typeof module !== 'undefined') module.exports = Leitor;
