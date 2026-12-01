// Generador de instancias sintéticas con semilla fija, para que los experimentos se puedan repetir.

// mulberry32: generador pseudoaleatorio pequeño y determinista.
function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const intBetween = (rand, lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));

// Instancia "realista": problemas de 15, 25 o 40 minutos (fácil, media, difícil) y valor 0-100,
// como si fueran 100 menos el puntaje del tema. budgetRatio define T como fracción del tiempo total.
function realistic(n, seed, budgetRatio = 0.4) {
  const rand = rng(seed);
  const durations = [15, 25, 40];
  const items = [];
  for (let i = 0; i < n; i++) {
    items.push({ id: 'p' + i, minutes: durations[intBetween(rand, 0, 2)], value: intBetween(rand, 0, 100) });
  }
  const total = items.reduce((s, it) => s + it.minutes, 0);
  return { items, budget: Math.floor(total * budgetRatio) };
}

// Instancia "general" de mochila con pesos enteros en [minW, maxW] y valores en [1, 100].
function uniform(n, seed, { minW = 1, maxW = 60, budgetRatio = 0.4 } = {}) {
  const rand = rng(seed);
  const items = [];
  for (let i = 0; i < n; i++) {
    items.push({ id: 'p' + i, minutes: intBetween(rand, minW, maxW), value: intBetween(rand, 1, 100) });
  }
  const total = items.reduce((s, it) => s + it.minutes, 0);
  return { items, budget: Math.floor(total * budgetRatio) };
}

module.exports = { rng, realistic, uniform };
