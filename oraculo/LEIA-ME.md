# O Oráculo

Um safari por dentro de uma pilha. O jipe anda sozinho, os moradores trabalham e observam você, e no fim da rua está a bateria. Dentro dela mora o Oráculo: você entrega uma planilha ou um texto, e ele confere.

## Abrir

Dê dois cliques em `abrir.bat`. Precisa do Node.js. Para fechar, feche a janela preta.

## O que ele faz

- **Acha erros e mostra a prova.** Refaz as fórmulas, descobre as regras entre as colunas (como `Qtd × Preço = Total`) e aponta as linhas que não fecham.
- **Separa certeza de suspeita.** "Provado" é conta refeita. "Suspeito" foge do padrão, mas pode ser verdade.
- **Desce em camadas.** Corrige os erros provados numa cópia, refaz as contas e procura o que eles escondiam. O seu arquivo não muda.
- **Mostra cenários.** Cada número que pode mudar vira um qubit. As chances vêm do histórico do arquivo, quando ele basta; senão são hipótese, e isso fica escrito.
- **Diz o que não conferiu**, com o motivo.

Aceita Excel (`.xlsx`, `.xlsm`), CSV, TSV, JSON, Word (`.docx`) e texto, até 60 MB. Não lê PDF, `.xls` antigo nem arquivo com senha.

Tudo é calculado neste computador. A página fica proibida de falar com qualquer outro endereço.

## O que é quântico aqui

- **Culpado:** cada número da linha é um qubit (certo ou errado). Um recozimento quântico simulado concentra a chance em quem melhor explica o erro. Uma conferência exata, combinação por combinação, valida a resposta. Se as duas discordam, ele não acusa ninguém.
- **Cenários:** os futuros ficam em superposição, "andam juntos" é emaranhamento, e "olhar um futuro" é uma medição.

É simulação da matemática quântica num computador comum. Não é mais rápido que uma conta normal, e quem garante o acerto é a conferência exata.

## Limites

- Ele compara o arquivo com ele mesmo. Um dado errado que combina com todos os outros passa despercebido.
- Algumas funções do Excel não são refeitas (matrizes, `TEXTO`, `MARRED`, `DATADIF`, entre outras). Elas aparecem em "O que conferi".
- Em texto, confere contas, totais, datas, CPF, CNPJ e valores que se contradizem. Não julga argumentos.

## Testes

- `node testar-analise.js 1 700`: planta erros em planilhas inventadas e confere cada resposta.
- `node testar-formulas.js`: compara as contas com as respostas gravadas pelo Excel (usa o gabarito do BAN Office, que não vem junto).
- `node testar-resto.js`: cenários, texto, CSV e camadas.

## Arquivos

`oraculo.js` é a tela, `viagem.js` o safari e `trabalhador.js` roda a análise fora da tela. A análise fica em `leitor.js`, `formulas.js`, `analise.js`, `culpados.js` e `cenarios.js`. O motor quântico, a cidade e as letras vêm da pasta `../nave`.
