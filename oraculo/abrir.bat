@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Abrindo o Oraculo no navegador. Para fechar, feche esta janela.
node servir.js 5240 abrir
