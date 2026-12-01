// Corre las cuatro estrategias con los 8 problemas reales del banco y un historial de ejemplo.
// Uso: node analisis/demo-banco-real.js
const sel = require('./seleccion');
const { problems } = require('../data/problems');

// Historial inventado para ilustrar (ver "Alcances y limitaciones" del reporte).
const history = { 'Grafos': 20, 'Árboles': 45, 'Búsqueda binaria': 70, 'Tablas hash': 90 };
const items = sel.toItems(problems, history);

console.log('Problemas convertidos en objetos de la mochila:');
console.table(items.map(({ id, topic, difficulty, minutes, value }) => ({ id, topic, difficulty, minutes, value })));

for (const budget of [45, 90]) {
  console.log('\nTiempo límite: ' + budget + ' minutos');
  const rows = [
    ['Fuerza bruta', sel.bruteForce(items, budget)],
    ['Voraz', sel.greedy(items, budget)],
    ['Programación dinámica', sel.dynamicProgramming(items, budget)],
    ['Divide y vencerás (meet in the middle)', sel.meetInTheMiddle(items, budget)]
  ].map(([estrategia, r]) => ({ estrategia, problemas: r.ids.join(', '), valor: r.value, minutos: r.minutes }));
  console.table(rows);
}
