@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Abrindo o Microverse no navegador. Para fechar o jogo, feche esta janela.
node servir.js 5230 abrir
