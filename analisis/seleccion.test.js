const test = require('node:test');
const assert = require('node:assert');
const sel = require('./seleccion');
const gen = require('./generador');
const { problems } = require('../data/problems');

// Versión recursiva independiente (incluir / no incluir) que solo devuelve el valor óptimo
// y los minutos mínimos para ese valor. Sirve de referencia para las tres estrategias.
function reference(items, budget, i = 0) {
  if (i === items.length) return { value: 0, minutes: 0 };
  const skip = reference(items, budget, i + 1);
  if (items[i].minutes > budget) return skip;
  const rest = reference(items, budget - items[i].minutes, i + 1);
  const keep = { value: rest.value + items[i].value, minutes: rest.minutes + items[i].minutes };
  if (keep.value > skip.value || (keep.value === skip.value && keep.minutes < skip.minutes)) return keep;
  return skip;
}

const handCase = [
  { id: 'a', minutes: 30, value: 120 },
  { id: 'b', minutes: 20, value: 100 },
  { id: 'c', minutes: 25, value: 90 }
];

const history = { 'Grafos': 20, 'Árboles': 45, 'Búsqueda binaria': 70, 'Tablas hash': 90 };

// ---------- Fuerza bruta (Checkpoint 1) ----------

test('fuerza bruta: caso calculado a mano elige b y c con valor 190 en 45 minutos', () => {
  const r = sel.bruteForce(handCase, 45);
  assert.deepStrictEqual(r.ids, ['b', 'c']);
  assert.strictEqual(r.value, 190);
  assert.strictEqual(r.minutes, 45);
});

test('fuerza bruta: presupuestos que no permiten elegir nada', () => {
  assert.deepStrictEqual(sel.bruteForce(handCase, 0).ids, []);
  assert.deepStrictEqual(sel.bruteForce(handCase, 19).ids, []);
  assert.deepStrictEqual(sel.bruteForce([], 100).ids, []);
});

test('fuerza bruta coincide con la versión recursiva en 20 instancias aleatorias de 10 problemas', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const { items, budget } = gen.uniform(10, seed);
    const r = sel.bruteForce(items, budget);
    const ref = reference(items, budget);
    assert.strictEqual(r.value, ref.value, 'semilla ' + seed);
    assert.strictEqual(r.minutes, ref.minutes, 'semilla ' + seed);
  }
});

test('fuerza bruta revisa exactamente 2^n subconjuntos', () => {
  for (const n of [0, 1, 5, 12]) {
    const { items, budget } = gen.uniform(n, 7);
    assert.strictEqual(sel.bruteForce(items, budget).subsetsChecked, 2 ** n);
  }
});

test('fuerza bruta con el banco real (8 problemas)', () => {
  const items = sel.toItems(problems, history);
  const r45 = sel.bruteForce(items, 45);
  assert.deepStrictEqual(r45.ids, ['parentesis-validos', 'contar-islas']);
  assert.strictEqual(r45.value, 130);
  assert.strictEqual(r45.minutes, 40);
  const r90 = sel.bruteForce(items, 90);
  assert.strictEqual(r90.value, 235);
  assert.strictEqual(r90.minutes, 80);
  assert.strictEqual(r90.subsetsChecked, 256);
});

test('fuerza bruta rechaza más de 30 elementos', () => {
  const { items, budget } = gen.uniform(31, 1);
  assert.throws(() => sel.bruteForce(items, budget), RangeError);
});

// ---------- Programación dinámica (Checkpoint 2) ----------

test('PD: caso a mano y presupuestos sin solución', () => {
  const r = sel.dynamicProgramming(handCase, 45);
  assert.deepStrictEqual(r.ids, ['b', 'c']);
  assert.strictEqual(r.value, 190);
  assert.deepStrictEqual(sel.dynamicProgramming(handCase, 0).ids, []);
  assert.deepStrictEqual(sel.dynamicProgramming([], 50).ids, []);
});

test('PD coincide con la fuerza bruta (valor y minutos) en 100 instancias de hasta 16 problemas', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const n = 1 + (seed % 16);
    const inst = seed % 2 ? gen.uniform(n, seed) : gen.realistic(n, seed);
    const bf = sel.bruteForce(inst.items, inst.budget);
    const dp = sel.dynamicProgramming(inst.items, inst.budget);
    assert.strictEqual(dp.value, bf.value, 'semilla ' + seed);
    assert.strictEqual(dp.minutes, bf.minutes, 'semilla ' + seed);
    // Lo que devuelve debe ser consistente con los ids elegidos.
    const picked = inst.items.filter((it) => dp.ids.includes(it.id));
    assert.strictEqual(picked.reduce((s, it) => s + it.value, 0), dp.value);
    assert.ok(dp.minutes <= inst.budget);
  }
});

test('PD llena exactamente n·(T+1) celdas', () => {
  const { items, budget } = gen.uniform(20, 3);
  assert.strictEqual(sel.dynamicProgramming(items, budget).cellsFilled, 20 * (budget + 1));
});

test('PD con el banco real da el mismo resultado que la fuerza bruta', () => {
  const items = sel.toItems(problems, history);
  for (const T of [45, 90]) {
    const bf = sel.bruteForce(items, T), dp = sel.dynamicProgramming(items, T);
    assert.strictEqual(dp.value, bf.value);
    assert.strictEqual(dp.minutes, bf.minutes);
  }
});

// ---------- Voraz (Checkpoint 2) ----------

test('voraz: nunca excede el presupuesto y nunca supera al óptimo', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const inst = gen.uniform(12, seed);
    const g = sel.greedy(inst.items, inst.budget);
    const opt = sel.dynamicProgramming(inst.items, inst.budget);
    assert.ok(g.minutes <= inst.budget);
    assert.ok(g.value <= opt.value);
  }
});

test('voraz: contraejemplo clásico donde no es óptima', () => {
  // Razones 6, 5 y 4: toma 10 y 20 minutos (valor 160), pero lo óptimo es 20 + 30 (valor 220).
  const items = [
    { id: 'x', minutes: 10, value: 60 },
    { id: 'y', minutes: 20, value: 100 },
    { id: 'z', minutes: 30, value: 120 }
  ];
  assert.strictEqual(sel.greedy(items, 50).value, 160);
  assert.strictEqual(sel.dynamicProgramming(items, 50).value, 220);
});

test('voraz con el banco real: falla con 45 minutos (110 vs 130) y acierta con 90', () => {
  // Con 45 minutos toma primero dos fáciles de razón 3.33 (paréntesis y mejor ganancia);
  // ya no cabe contar-islas (25 min) y rellena con dos-suma (valor 10).
  const items = sel.toItems(problems, history);
  const g45 = sel.greedy(items, 45);
  assert.deepStrictEqual(g45.ids, ['dos-suma', 'parentesis-validos', 'mejor-ganancia']);
  assert.strictEqual(g45.value, 110);
  assert.strictEqual(sel.bruteForce(items, 45).value, 130);
  assert.strictEqual(sel.greedy(items, 90).value, 235);
});

test('toItems: 15 min fácil, 25 media y valor 100 - puntaje (50 sin historial)', () => {
  const items = sel.toItems(problems, history);
  const byId = Object.fromEntries(items.map((it) => [it.id, it]));
  assert.strictEqual(byId['contar-islas'].minutes, 25);
  assert.strictEqual(byId['contar-islas'].value, 80);
  assert.strictEqual(byId['dos-suma'].minutes, 15);
  assert.strictEqual(byId['dos-suma'].value, 10);
  assert.strictEqual(byId['parentesis-validos'].value, 50);
});

// ---------- Divide y vencerás: meet in the middle (entrega final) ----------

test('meet in the middle: caso a mano, vacío y presupuesto 0', () => {
  const r = sel.meetInTheMiddle(handCase, 45);
  assert.deepStrictEqual(r.ids, ['b', 'c']);
  assert.strictEqual(r.value, 190);
  assert.deepStrictEqual(sel.meetInTheMiddle(handCase, 0).ids, []);
  assert.deepStrictEqual(sel.meetInTheMiddle([], 50).ids, []);
  assert.deepStrictEqual(sel.meetInTheMiddle([{ id: 'u', minutes: 5, value: 7 }], 5).ids, ['u']);
});

test('meet in the middle coincide con la fuerza bruta (valor y minutos) en 200 instancias de hasta 18 problemas', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const n = seed % 19;
    const inst = seed % 2 ? gen.uniform(n, seed) : gen.realistic(n, seed);
    const bf = sel.bruteForce(inst.items, inst.budget);
    const mm = sel.meetInTheMiddle(inst.items, inst.budget);
    assert.strictEqual(mm.value, bf.value, 'semilla ' + seed);
    assert.strictEqual(mm.minutes, bf.minutes, 'semilla ' + seed);
    const picked = inst.items.filter((it) => mm.ids.includes(it.id));
    assert.strictEqual(picked.reduce((s, it) => s + it.value, 0), mm.value);
    assert.strictEqual(picked.reduce((s, it) => s + it.minutes, 0), mm.minutes);
    assert.ok(mm.minutes <= inst.budget);
  }
});

test('meet in the middle coincide con la PD con n = 36, donde la fuerza bruta ya no es práctica', () => {
  for (let seed = 1; seed <= 3; seed++) {
    const inst = gen.uniform(36, 900 + seed);
    const mm = sel.meetInTheMiddle(inst.items, inst.budget);
    const dp = sel.dynamicProgramming(inst.items, inst.budget);
    assert.strictEqual(mm.value, dp.value);
    assert.strictEqual(mm.minutes, dp.minutes);
  }
});

test('meet in the middle revisa 2^⌊n/2⌋ + 2^⌈n/2⌉ subconjuntos y rechaza más de 44', () => {
  for (const n of [0, 1, 7, 12]) {
    const { items, budget } = gen.uniform(n, 3);
    const expected = 2 ** Math.floor(n / 2) + 2 ** Math.ceil(n / 2);
    assert.strictEqual(sel.meetInTheMiddle(items, budget).subsetsChecked, expected);
  }
  const { items, budget } = gen.uniform(45, 1);
  assert.throws(() => sel.meetInTheMiddle(items, budget), RangeError);
});

test('meet in the middle con el banco real da el mismo resultado que la fuerza bruta', () => {
  const items = sel.toItems(problems, history);
  for (const T of [45, 90]) {
    const bf = sel.bruteForce(items, T), mm = sel.meetInTheMiddle(items, T);
    assert.strictEqual(mm.value, bf.value);
    assert.strictEqual(mm.minutes, bf.minutes);
  }
});

test('merge sort ordena índices de forma estable', () => {
  const key = new Float64Array([5, 1, 3, 1, 9, 0, 3]);
  const idx = sel.mergeSortBy(new Uint32Array([0, 1, 2, 3, 4, 5, 6]), key);
  assert.deepStrictEqual(Array.from(idx), [5, 1, 3, 2, 6, 0, 4]);
});
