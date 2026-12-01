// Selección de problemas para un simulacro como mochila 0/1.
// Cada problema es un objeto { id, minutes, value }; el presupuesto es el tiempo límite T.
// Se busca el subconjunto de mayor valor con minutos totales <= T.
// Regla de empate común a las estrategias exactas: a igual valor, gana el que usa menos minutos.

const MINUTES_BY_DIFFICULTY = { 'Fácil': 15, 'Media': 25 };
const DEFAULT_SCORE = 50; // puntaje supuesto para un tema sin historial
const MAX_BRUTE_FORCE = 30;

// Convierte el banco en objetos de la mochila. scores: { tema: puntaje 0-100 }.
function toItems(bank, scores) {
  return bank.map((p) => ({
    id: p.id,
    topic: p.topic,
    difficulty: p.difficulty,
    minutes: MINUTES_BY_DIFFICULTY[p.difficulty],
    value: 100 - (p.topic in scores ? scores[p.topic] : DEFAULT_SCORE)
  }));
}

function validate(items, budget) {
  if (!Array.isArray(items)) throw new TypeError('items debe ser un arreglo');
  if (!Number.isInteger(budget) || budget < 0) throw new RangeError('el presupuesto debe ser un entero >= 0');
  items.forEach((it) => {
    if (!Number.isInteger(it.minutes) || it.minutes <= 0) throw new RangeError('minutos inválidos en ' + it.id);
    if (!(it.value >= 0)) throw new RangeError('valor inválido en ' + it.id);
  });
}

function result(items, chosen, extra) {
  const picked = chosen.map((i) => items[i]);
  return Object.assign({
    ids: picked.map((it) => it.id),
    value: picked.reduce((s, it) => s + it.value, 0),
    minutes: picked.reduce((s, it) => s + it.minutes, 0)
  }, extra);
}

// 1) Fuerza bruta: recorre los 2^n subconjuntos con una máscara de bits.
// Tiempo Θ(n·2^n), espacio adicional O(n). Siempre óptima.
function bruteForce(items, budget) {
  validate(items, budget);
  const n = items.length;
  if (n > MAX_BRUTE_FORCE) throw new RangeError('la fuerza bruta admite como máximo ' + MAX_BRUTE_FORCE + ' elementos');
  const total = 2 ** n;
  let bestMask = 0, bestValue = 0, bestMinutes = 0;
  for (let mask = 0; mask < total; mask++) {
    let minutes = 0, value = 0;
    for (let i = 0; i < n; i++) {
      if (mask & (1 << i)) {
        minutes += items[i].minutes;
        value += items[i].value;
      }
    }
    if (minutes <= budget && (value > bestValue ||
      (value === bestValue && minutes < bestMinutes))) {
      bestMask = mask; bestValue = value; bestMinutes = minutes;
    }
  }
  const chosen = [];
  for (let i = 0; i < n; i++) if (bestMask & (1 << i)) chosen.push(i);
  return result(items, chosen, { subsetsChecked: total });
}

// 2) Voraz: ordena por razón valor/minuto (descendente) y toma cada objeto que todavía quepa.
// Tiempo Θ(n log n) por el ordenamiento, espacio O(n). Rápida, pero no siempre óptima.
// Desempate del orden: a igual razón, primero el de mayor valor y luego el orden original.
function greedy(items, budget) {
  validate(items, budget);
  const order = items.map((it, i) => i).sort((a, b) => {
    const ra = items[a].value / items[a].minutes, rb = items[b].value / items[b].minutes;
    return rb - ra || items[b].value - items[a].value || a - b;
  });
  const chosen = [];
  let used = 0;
  for (const i of order) {
    if (used + items[i].minutes <= budget) {
      chosen.push(i);
      used += items[i].minutes;
    }
  }
  chosen.sort((a, b) => a - b);
  return result(items, chosen, {});
}

// 3) Programación dinámica sobre el tiempo: best[i][t] = mayor valor usando los primeros i objetos
// con a lo más t minutos. Se guarda solo una tabla de bits "take" para reconstruir la respuesta
// y un arreglo de una fila para los valores.
// Tiempo Θ(n·T), espacio Θ(n·T) bits para la reconstrucción. Pseudopolinomial: depende del valor de T.
function dynamicProgramming(items, budget) {
  validate(items, budget);
  const n = items.length, W = budget + 1;
  const best = new Float64Array(W);
  const take = new Uint8Array(n * W);
  for (let i = 0; i < n; i++) {
    const w = items[i].minutes, v = items[i].value;
    for (let t = budget; t >= w; t--) {
      const cand = best[t - w] + v;
      if (cand > best[t]) { best[t] = cand; take[i * W + t] = 1; }
    }
  }
  // best[t] no decrece con t. Para respetar el desempate, se reconstruye desde el menor t
  // que ya alcanza el valor óptimo: ese subconjunto es el de menos minutos.
  let t = 0;
  while (best[t] < best[budget]) t++;
  const chosen = [];
  for (let i = n - 1; i >= 0 && t > 0; i--) {
    if (take[i * W + t]) { chosen.push(i); t -= items[i].minutes; }
  }
  chosen.sort((a, b) => a - b);
  return result(items, chosen, { cellsFilled: n * W });
}

module.exports = {
  MINUTES_BY_DIFFICULTY, DEFAULT_SCORE, MAX_BRUTE_FORCE,
  toItems, bruteForce, greedy, dynamicProgramming
};
