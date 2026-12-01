// Experimentos del Checkpoint 2 (E1-E4) y de la entrega final (E5-E6). Escribe CSV en analisis/resultados/.
// Uso: node analisis/experimento.js            (completo, ~1-2 min)
//      node analisis/experimento.js --rapido   (menos repeticiones, para probar)
const fs = require('fs');
const path = require('path');
const os = require('os');
const sel = require('./seleccion');
const gen = require('./generador');

const FAST = process.argv.includes('--rapido');
const OUT = path.join(__dirname, 'resultados');
fs.mkdirSync(OUT, { recursive: true });

// Mide una función: la repite hasta juntar al menos minMs y devuelve ms por llamada.
// Se toma la mediana de varias tandas para reducir el ruido del recolector de basura.
function timeIt(fn, { minMs = FAST ? 5 : 20, batches = FAST ? 3 : 5 } = {}) {
  fn(); // calentamiento del JIT
  const samples = [];
  for (let b = 0; b < batches; b++) {
    let reps = 0;
    const start = process.hrtime.bigint();
    let elapsed = 0;
    do {
      fn();
      reps++;
      elapsed = Number(process.hrtime.bigint() - start) / 1e6;
    } while (elapsed < minMs);
    samples.push(elapsed / reps);
  }
  samples.sort((a, b) => a - b);
  return samples[Math.floor(samples.length / 2)];
}

function writeCsv(name, rows) {
  const header = Object.keys(rows[0]);
  const body = rows.map((r) => header.map((h) => r[h]).join(','));
  fs.writeFileSync(path.join(OUT, name), [header.join(',')].concat(body).join('\n') + '\n');
  console.log('  -> resultados/' + name + ' (' + rows.length + ' filas)');
}

const SEEDS = FAST ? [1, 2] : [1, 2, 3, 4, 5];
const STRATEGIES = { fuerza_bruta: sel.bruteForce, voraz: sel.greedy, pd: sel.dynamicProgramming, dyv_mitm: sel.meetInTheMiddle };

// E1. Tiempo contra n con las cuatro estrategias (instancias realistas, T = 40 % del tiempo total).
console.log('E1: tiempo contra n (las cuatro estrategias)');
const e1 = [];
const maxBF = FAST ? 18 : 24;
for (let n = 2; n <= maxBF; n += 2) {
  for (const seed of SEEDS) {
    const { items, budget } = gen.realistic(n, 1000 * n + seed);
    for (const [name, fn] of Object.entries(STRATEGIES)) {
      e1.push({ n, semilla: seed, T: budget, estrategia: name, ms: timeIt(() => fn(items, budget)).toFixed(6) });
    }
  }
  process.stdout.write('  n=' + n + ' ');
}
console.log();
writeCsv('e1_tiempo_vs_n.csv', e1);

// E2. Voraz y PD con n grande (la fuerza bruta ya no es viable).
console.log('E2: voraz y PD con n grande');
const e2 = [];
const bigN = FAST ? [50, 100, 200, 400] : [50, 100, 200, 400, 800, 1600, 3200];
for (const n of bigN) {
  for (const seed of SEEDS) {
    const { items, budget } = gen.realistic(n, 7000 + 10 * n + seed);
    e2.push({ n, semilla: seed, T: budget, estrategia: 'voraz', ms: timeIt(() => sel.greedy(items, budget)).toFixed(6) });
    e2.push({ n, semilla: seed, T: budget, estrategia: 'pd', ms: timeIt(() => sel.dynamicProgramming(items, budget)).toFixed(6) });
  }
}
writeCsv('e2_n_grande.csv', e2);

// E3. PD con n fijo y T creciente: muestra que es pseudopolinomial (depende de T, no solo de n).
// Se escalan los minutos por un factor k (como medir en segundos en lugar de minutos).
console.log('E3: PD con n fijo = 100 y T creciente');
const e3 = [];
const factors = FAST ? [1, 4, 16, 64] : [1, 2, 4, 8, 16, 32, 64, 128];
for (const k of factors) {
  for (const seed of SEEDS) {
    const base = gen.realistic(100, 500 + seed);
    const items = base.items.map((it) => ({ ...it, minutes: it.minutes * k }));
    const budget = base.budget * k;
    e3.push({ factor: k, semilla: seed, n: 100, T: budget, ms: timeIt(() => sel.dynamicProgramming(items, budget)).toFixed(6) });
  }
}
writeCsv('e3_pd_vs_T.csv', e3);

// E4. Calidad de la voraz: valor voraz / valor óptimo (PD) en muchas instancias.
console.log('E4: calidad de la voraz frente al óptimo');
const e4 = [];
const trials = FAST ? 200 : 1000;
for (const [tipo, make] of [['realista', gen.realistic], ['general', gen.uniform]]) {
  for (const n of [5, 8, 10, 15, 20, 30, 50, 100]) {
    let optimal = 0, sumRatio = 0, minRatio = 1;
    for (let s = 1; s <= trials; s++) {
      const { items, budget } = make(n, 100000 + 1000 * n + s);
      const opt = sel.dynamicProgramming(items, budget).value;
      const g = sel.greedy(items, budget).value;
      const ratio = opt === 0 ? 1 : g / opt;
      if (g === opt) optimal++;
      sumRatio += ratio;
      minRatio = Math.min(minRatio, ratio);
    }
    e4.push({
      tipo, n, instancias: trials,
      pct_optimo: (100 * optimal / trials).toFixed(1),
      razon_promedio: (sumRatio / trials).toFixed(4),
      razon_minima: minRatio.toFixed(4)
    });
  }
}
writeCsv('e4_calidad_voraz.csv', e4);

// E5. Las dos exactas que escalan más allá de la fuerza bruta: meet in the middle (DyV) y PD, n = 20..40.
console.log('E5: meet in the middle y PD con n de 20 a 40');
const e5 = [];
const midN = FAST ? [20, 26, 32] : [20, 24, 28, 32, 36, 40];
for (const n of midN) {
  for (const seed of SEEDS) {
    const { items, budget } = gen.realistic(n, 3000 + 10 * n + seed);
    e5.push({ n, semilla: seed, T: budget, estrategia: 'dyv_mitm', ms: timeIt(() => sel.meetInTheMiddle(items, budget), { minMs: 1, batches: 3 }).toFixed(6) });
    e5.push({ n, semilla: seed, T: budget, estrategia: 'pd', ms: timeIt(() => sel.dynamicProgramming(items, budget)).toFixed(6) });
  }
  process.stdout.write('  n=' + n + ' ');
}
console.log();
writeCsv('e5_mitm_vs_pd_n.csv', e5);

// E6. n = 30 fijo y T creciente (minutos escalados ×1 … ×10 000, como pasar de minutos a
// fracciones de segundo). La PD crece con T; meet in the middle no depende de T.
console.log('E6: meet in the middle contra PD con n = 30 y T creciente');
const e6 = [];
const bigFactors = FAST ? [1, 100, 1000] : [1, 3, 10, 30, 100, 300, 1000, 3000, 10000];
for (const k of bigFactors) {
  for (const seed of SEEDS.slice(0, 3)) {
    const base = gen.realistic(30, 800 + seed);
    const items = base.items.map((it) => ({ ...it, minutes: it.minutes * k }));
    const budget = base.budget * k;
    e6.push({ factor: k, semilla: seed, n: 30, T: budget, estrategia: 'dyv_mitm', ms: timeIt(() => sel.meetInTheMiddle(items, budget), { minMs: 1, batches: 3 }).toFixed(6) });
    e6.push({ factor: k, semilla: seed, n: 30, T: budget, estrategia: 'pd', ms: timeIt(() => sel.dynamicProgramming(items, budget), { minMs: 1, batches: 3 }).toFixed(6) });
  }
  process.stdout.write('  x' + k + ' ');
}
console.log();
writeCsv('e6_mitm_vs_pd_T.csv', e6);

fs.writeFileSync(path.join(OUT, 'entorno.json'), JSON.stringify({
  fecha: new Date().toISOString(),
  node: process.version,
  cpu: os.cpus()[0] && os.cpus()[0].model,
  nucleos: os.cpus().length,
  sistema: os.platform() + ' ' + os.release(),
  modo: FAST ? 'rapido' : 'completo'
}, null, 2) + '\n');
console.log('Listo.');
