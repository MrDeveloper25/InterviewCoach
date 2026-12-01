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

// 4) Divide y vencerás: "meet in the middle" (Horowitz y Sahni, 1974).
//   Dividir:    se parte el conjunto en dos mitades A y B de ~n/2 problemas.
//   Conquistar: se enumeran los 2^(n/2) subconjuntos de cada mitad (minutos, valor, máscara).
//   Combinar:   B se ordena por minutos con merge sort (también divide y vencerás), se guarda el
//               mejor valor de cada prefijo y, para cada subconjunto de A, una búsqueda binaria
//               encuentra la mejor pareja de B que cabe en los minutos que sobran.
// Tiempo Θ(2^(n/2)·n), espacio Θ(2^(n/2)). Siempre óptima y no depende de T, a diferencia de la PD.
const MAX_MEET_IN_THE_MIDDLE = 44;

// Enumera los 2^k subconjuntos de items[from .. from+k-1] en O(2^k): el subconjunto s + 2^i
// es el subconjunto s más el objeto i.
function enumerateHalf(items, from, k) {
  const size = 2 ** k;
  const minutes = new Float64Array(size), value = new Float64Array(size);
  for (let i = 0; i < k; i++) {
    const w = items[from + i].minutes, v = items[from + i].value, step = 2 ** i;
    for (let s = 0; s < step; s++) {
      minutes[s + step] = minutes[s] + w;
      value[s + step] = value[s] + v;
    }
  }
  return { minutes, value, size };
}

// Merge sort recursivo de los índices idx[lo..hi) según key (estable). Θ(m log m).
function mergeSortBy(idx, key, buf = new Uint32Array(idx.length), lo = 0, hi = idx.length) {
  if (hi - lo < 2) return idx;
  const mid = (lo + hi) >>> 1;
  mergeSortBy(idx, key, buf, lo, mid);
  mergeSortBy(idx, key, buf, mid, hi);
  if (key[idx[mid - 1]] <= key[idx[mid]]) return idx; // ya están en orden
  let i = lo, j = mid, k = lo;
  while (i < mid && j < hi) buf[k++] = key[idx[j]] < key[idx[i]] ? idx[j++] : idx[i++];
  while (i < mid) buf[k++] = idx[i++];
  while (j < hi) buf[k++] = idx[j++];
  for (k = lo; k < hi; k++) idx[k] = buf[k];
  return idx;
}

function meetInTheMiddle(items, budget) {
  validate(items, budget);
  const n = items.length;
  if (n > MAX_MEET_IN_THE_MIDDLE) throw new RangeError('meet in the middle admite como máximo ' + MAX_MEET_IN_THE_MIDDLE + ' elementos');
  // Dividir.
  const kA = n >>> 1, kB = n - kA;
  // Conquistar.
  const A = enumerateHalf(items, 0, kA);
  const B = enumerateHalf(items, kA, kB);
  // Combinar: ordenar B por minutos y quedarse, para cada prefijo, con el subconjunto de mayor
  // valor (a igual valor, el primero, que es el de menos minutos porque están ordenados).
  const order = new Uint32Array(B.size);
  for (let s = 0; s < B.size; s++) order[s] = s;
  mergeSortBy(order, B.minutes);
  const prefixBest = new Uint32Array(B.size);
  for (let j = 0; j < B.size; j++) {
    const cur = order[j], prev = j ? prefixBest[j - 1] : cur;
    prefixBest[j] = B.value[cur] > B.value[prev] ? cur : prev;
  }
  let bestA = 0, bestB = 0, bestValue = -1, bestMinutes = 0;
  for (let a = 0; a < A.size; a++) {
    const left = budget - A.minutes[a];
    if (left < 0) continue;
    // Búsqueda binaria: último j con B.minutes[order[j]] <= left (siempre existe: el vacío pesa 0).
    let lo = 0, hi = B.size - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >>> 1;
      if (B.minutes[order[mid]] <= left) lo = mid; else hi = mid - 1;
    }
    const b = prefixBest[lo];
    const value = A.value[a] + B.value[b], minutes = A.minutes[a] + B.minutes[b];
    if (value > bestValue || (value === bestValue && minutes < bestMinutes)) {
      bestA = a; bestB = b; bestValue = value; bestMinutes = minutes;
    }
  }
  const chosen = [];
  for (let i = 0; i < kA; i++) if (bestA & (1 << i)) chosen.push(i);
  for (let i = 0; i < kB; i++) if (bestB & (1 << i)) chosen.push(kA + i);
  return result(items, chosen, { subsetsChecked: A.size + B.size });
}

module.exports = {
  MINUTES_BY_DIFFICULTY, DEFAULT_SCORE, MAX_BRUTE_FORCE, MAX_MEET_IN_THE_MIDDLE,
  toItems, bruteForce, greedy, dynamicProgramming, meetInTheMiddle, mergeSortBy
};
