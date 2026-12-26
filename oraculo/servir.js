'use strict';
/* Abre o Oráculo neste computador: node servir.js [porta] [abrir]. Só aceita conexões daqui mesmo e só entrega estas duas pastas. */
const http = require('http'), fs = require('fs'), path = require('path');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2' };
const porta = +process.argv[2] || 5240, url = 'http://localhost:' + porta + '/oraculo/';
const abrir = () => { if (process.argv[3] === 'abrir') require('child_process').exec('start "" ' + url); };
http.createServer((q, r) => {
  const m = /^\/(oraculo|nave)\/([\w.-]*)$/.exec(q.url.split('?')[0]); if (!m) { r.writeHead(302, { Location: '/oraculo/' }); r.end(); return; }
  const nome = m[2] || 'index.html', tipo = TIPOS[path.extname(nome)];
  fs.readFile(path.join(__dirname, '..', m[1], path.basename(nome)), (e, d) => {
    if (e || !tipo) { r.writeHead(404); r.end('Não encontrado'); return; }
    // Trava do navegador: esta página não consegue falar com nenhum outro endereço.
    r.writeHead(200, { 'Content-Type': tipo, 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'none'; form-action 'none'" }); r.end(d);
  });
}).on('error', e => { console.log(e.code === 'EADDRINUSE' ? 'O Oráculo já está aberto neste computador: ' + url : e.message); if (e.code === 'EADDRINUSE') abrir(); setTimeout(() => process.exit(1), 1500); }).listen(porta, '127.0.0.1', () => { console.log('O Oráculo: ' + url); abrir(); });
