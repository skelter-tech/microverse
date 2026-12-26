'use strict';
/* O robô joga como uma pessoa seguindo o GPS: só usa os mesmos comandos do teclado. Serve para o teste e para o jogo na tela. */
const Robo = (() => {
  const M = typeof module !== 'undefined' ? require('./mundo.js') : Mundo, F = M.FASE;
  function criar() {
    let voltandoAte = null, calma = 0;
    return function decidir(m) {
      const n = m.nave;
      if (voltandoAte !== null) {
        if (n.z > voltandoAte && !(m.rebobinando && m.tick <= m.piso)) return { volta: true };
        voltandoAte = null; return {};
      }
      if (calma > 0) calma--;
      const r = M.rota(m), c = M.mirar(n, r.alvo), olhar = r.dica === 'olhar';
      if (olhar) return Object.assign(c, { olhar: true });
      if (m.fase === F.FUSIVEIS) { if (r.alvo.z < n.z) c.freio = true; return c; }
      if (r.muro) {
        const alvo = m.muro.dupla ? 95 : 130, d = m.muro.z - n.z;
        if (n.v < 0) return {};
        if (d < 260) { c.turbo = n.v < alvo; c.freio = false; }
        return c;
      }
      if (r.fendas || r.onda) { if (n.v < 0) return {}; c.freio = r.fendas && Math.hypot(r.alvo.x - n.x, r.alvo.y - n.y) > (r.alvo.z - n.z) * .5; return c; }
      if (m.fase === F.SINOS) {
        if (r.voltar) { voltandoAte = m.fendas ? 1240 : 1140; return { volta: true }; }
        const ag = M.agenda(m).filter(x => x !== null);
        if (ag.length) {   // chega junto com o eco, olhando a contagem do GPS
          const s = r.alvo, falta = Math.hypot(s.x - n.x, s.y - n.y, s.z - n.z) / Math.max(20, n.v) * 60, dif = falta - Math.max.apply(null, ag);
          c.turbo = dif > 25; c.freio = dif < -25;
        } else if (n.z > r.alvo.z && m.sinos.every(q => m.tick - M.ultimo(q) > 420)) c.freio = true;
        return c;
      }
      if (m.fase === F.FECHADURA) {
        if (r.voltar) { if (n.z - 1740 < 700 && calma === 0) { calma = 600; voltandoAte = 1745; return { volta: true }; } c.freio = Math.abs(r.alvo.z - n.z) < 120; return c; }
        if (n.v < 0) return {};
        c.freio = r.alvo !== m.portal && Math.hypot(r.alvo.x - n.x, r.alvo.y - n.y) > (r.alvo.z - n.z) * .55;
      }
      return c;
    };
  }
  return { criar };
})();
if (typeof module !== 'undefined') module.exports = Robo;
