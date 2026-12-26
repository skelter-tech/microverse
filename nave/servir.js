'use strict';
/* Abre o jogo neste computador: node servir.js [porta] [abrir]. Só aceita conexões daqui mesmo. */
const http = require('http'), fs = require('fs'), path = require('path');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const porta = +process.argv[2] || 5230;
// O navegador só abre depois que o jogo está pronto para responder.
const abrir = () => { if (process.argv[3] === 'abrir') require('child_process').exec('start "" http://localhost:' + porta + '/'); };
http.createServer((q, r) => {
  const nome = path.basename(decodeURIComponent(q.url.split('?')[0])) || 'index.html', tipo = TIPOS[path.extname(nome)];
  fs.readFile(path.join(__dirname, nome), (e, d) => {
    if (e || !tipo) { r.writeHead(404); r.end('Não encontrado'); return; }
    r.writeHead(200, { 'Content-Type': tipo, 'Cache-Control': 'no-store' }); r.end(d);
  });
}).on('error', e => { console.log(e.code === 'EADDRINUSE' ? 'O jogo já está aberto neste computador: http://localhost:' + porta : e.message); if (e.code === 'EADDRINUSE') abrir(); setTimeout(() => process.exit(1), 1500); }).listen(porta, '127.0.0.1', () => { console.log('Microverse, a nave: http://localhost:' + porta); abrir(); });
