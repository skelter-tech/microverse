'use strict';
/* Planilha fictícia com erros plantados, para ver o Oráculo trabalhar sem precisar de um arquivo. */
const Exemplo = (() => {
  const F = typeof Formulas !== 'undefined' ? Formulas : require('./formulas.js');
  function pasta() {
    let s = 20261226; const r = () => (s = s * 48271 % 2147483647) / 2147483647, n = v => ({ v }), dec = v => Math.round(v * 100 + 1e-7) / 100;
    const P = [['Lanterna', 34.9], ['Pilha AA', 7.5], ['Carregador', 89.9], ['Cabo USB', 19.9], ['Lâmpada', 12.4], ['Extensão', 42]], V = [['Data', 'Pedido', 'Produto', 'Qtd', 'Preço', 'Total', 'Frete', 'Valor da nota'].map(n)];
    let ped = 4100; for (let m = 0; m < 12; m++) for (let k = 0; k < 20; k++) { const [nome, base] = P[Math.floor(r() * P.length)], q = 2 + Math.floor(r() * 38), pr = dec(base * Math.pow(1.02, m) * (.97 + r() * .06)), t = dec(q * pr), f = dec(9 + r() * 30); V.push([{ v: F.serial(2025, 1 + m, 2 + Math.floor(k * 1.3)), d: true }, n(++ped), n(nome), n(q), n(pr), n(t), n(f), n(dec(t + f))]); }
    // Erros plantados
    const troca = (l, c, v) => { V[l][c] = { v }; }; const x = V[23][5].v; troca(23, 5, dec(x + (x > 500 ? -90 : 90)));                       // um algarismo trocado no Total; a nota denuncia
    troca(37, 3, V[37][3].v + 7);                                                      // quantidade errada
    troca(52, 6, String(V[52][6].v.toFixed(2)).replace('.', ','));                       // número guardado como texto
    troca(64, 2, 'Carregadorr');                                // nome com letra a mais
    V.splice(71, 0, V[70].map(c => ({ ...c })));                                          // pedido lançado duas vezes
    const N = V.length, soma = c => V.slice(1).reduce((t, q) => t + (typeof q[c].v === 'number' ? q[c].v : 0), 0), fz = (f, v, e) => ({ f, v, ...e });
    const vendas = dec(soma(5)), curta = dec(V.slice(1, N - 6).reduce((t, q) => t + (typeof q[6].v === 'number' ? q[6].v : 0), 0));
    const receita = vendas, custo = dec(vendas * .58), lucro = receita - custo - curta - 4200 - 2600;
    const R = [[n('Resumo do ano'), n('Valor')], [n('Vendas'), fz(`SUM(Vendas!F2:F${N})`, vendas)], [n('Custo dos produtos (%)'), { v: .58, p: true }], [n('Custo dos produtos'), fz('ROUND(B2*B3,2)', custo)], [n('Frete pago'), fz(`SUM(Vendas!G2:G${N - 6})`, curta)], [n('Aluguel'), n(4200)], [n('Energia e internet'), n(2600)], [n('Lucro'), fz('B2-B4-B5-B6-B7', lucro)]];
    // Aqui um erro esconde o outro: o total foi somado sem o valor que virou texto.
    const C = [['Conta', 'Fornecedor', 'Valor'].map(n)], quem = ['Embalagens Sol', 'Transportes Lua', 'Papelaria Mar', 'Oficina Rio']; let tc = 0; for (let k = 0; k < 24; k++) { const v = dec(80 + r() * 900); if (k !== 15) tc += v; C.push([n('N' + (310 + k)), n(quem[Math.floor(r() * 4)]), n(k === 15 ? v.toFixed(2).replace('.', ',') : v)]); } C.push([n('Total'), n(null), n(dec(tc))]);
    return { nome: 'Loja fictícia (exemplo)', tipo: 'planilha', nomes: new Map(), avisos: ['Esta planilha é inventada. Os erros foram plantados de propósito.'], abas: [{ nome: 'Resumo', L: R, colunas: 2 }, { nome: 'Vendas', L: V, colunas: 8 }, { nome: 'Contas a pagar', L: C, colunas: 3 }] };
  }
  return { pasta };
})();
if (typeof module !== 'undefined') module.exports = Exemplo;
