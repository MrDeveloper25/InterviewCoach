# Análisis de algoritmos: selección de problemas para el simulacro

Proyecto algorítmico final 2026B. Dado un tiempo límite **T**, ¿qué problemas del banco conviene incluir en el simulacro? Se modela como una **mochila 0/1**: cada problema tiene un tiempo (15 min fácil, 25 min media) y un valor (100 − puntaje del tema en el historial; 50 si no hay historial). Se busca el subconjunto de mayor valor con tiempo total ≤ T. A igual valor gana el que usa menos minutos.

## Archivos

| Archivo | Contenido |
|---|---|
| `seleccion.js` | Modelo (`toItems`) y las tres estrategias: `bruteForce`, `greedy`, `dynamicProgramming` |
| `seleccion.test.js` | 14 pruebas (se ejecutan con `npm test`) |
| `generador.js` | Instancias sintéticas con semilla fija (`realistic`, `uniform`) |
| `demo-banco-real.js` | Las tres estrategias con los 8 problemas reales |
| `experimento.js` | Experimentos E1–E4; escribe CSV en `resultados/` |
| `graficas.py` | Gráficas en `graficas/` y `resultados/resumen.md` |

```bash
npm test                              # pruebas
node analisis/demo-banco-real.js      # ejemplo con el banco real
node analisis/experimento.js          # mediciones (~1.5 min); --rapido para una versión corta
python3 analisis/graficas.py          # gráficas (pandas + matplotlib)
```

## Estrategias

| Estrategia | Idea | Tiempo | Espacio | ¿Óptima? |
|---|---|---|---|---|
| Fuerza bruta (CP1) | Revisa los 2ⁿ subconjuntos con una máscara de bits | Θ(n·2ⁿ) | O(n) | Sí |
| Voraz (CP2) | Ordena por valor/minuto y toma lo que quepa | Θ(n log n) | O(n) | No |
| Programación dinámica (CP2) | `best[t]` = mayor valor con ≤ t minutos, una fila; tabla de bits para reconstruir | Θ(n·T) | Θ(n·T) bits | Sí |

**Qué cambió respecto a la fuerza bruta.** La PD aprovecha que los subproblemas se repiten: el mejor valor con los primeros *i* problemas y *t* minutos solo depende del mejor valor con *i − 1* problemas y *t* o *t − wᵢ* minutos. Así deja de depender de 2ⁿ y pasa a depender de n·T. Es **pseudopolinomial**: polinomial en el *valor* de T, no en su número de bits, lo que no contradice que el problema sea NP-completo. Para respetar el mismo desempate que la fuerza bruta, la reconstrucción parte del menor t que ya alcanza el valor óptimo.

La voraz renuncia a la garantía de optimalidad a cambio de velocidad. Un ejemplo con datos reales: con 45 minutos toma primero las dos fáciles de razón 3.33 (paréntesis y mejor ganancia), ya no le cabe *contar islas* y obtiene **110** en lugar de **130**.

## Metodología experimental

- **Instancias realistas:** problemas de 15, 25 o 40 minutos y valor entero en [0, 100]. **Generales:** pesos en [1, 60] y valores en [1, 100]. En ambas T = 40 % del tiempo total.
- **Métrica de tiempo:** ms por ejecución. Cada medición repite la función hasta juntar ≥ 20 ms, en 5 tandas, y se toma la mediana; después se toma la mediana de 5 instancias (semillas) por punto. Hay una llamada de calentamiento del JIT antes de medir.
- **Métrica de calidad:** valor voraz / valor óptimo (PD) y % de instancias donde la voraz es óptima, con 1000 instancias por punto.
- **Corrección:** la PD se comparó contra la fuerza bruta en 100 instancias, y la fuerza bruta contra una versión recursiva independiente.
- **Entorno:** Node v22.23.5, Intel Xeon 2.10 GHz, 2 núcleos, Linux (`resultados/entorno.json`).

| Exp. | Pregunta |
|---|---|
| E1 | ¿Cómo crece el tiempo con n (2–24) en las tres estrategias? |
| E2 | ¿Cómo escalan voraz y PD con n grande (50–3200)? |
| E3 | Con n = 100 fijo, ¿la PD depende de T? (minutos escalados ×1 a ×128) |
| E4 | ¿Qué tan cerca del óptimo queda la voraz? |

## Resultados

### E1. Tiempo contra n (ms, mediana)

| n | Fuerza bruta | Voraz | PD |
|---|---|---|---|
| 4 | 0.0003 | 0.0004 | 0.0051 |
| 8 | 0.0039 | 0.0006 | 0.0049 |
| 12 | 0.227 | 0.0010 | 0.0074 |
| 16 | 3.83 | 0.0013 | 0.0083 |
| 20 | 79.3 | 0.0016 | 0.0105 |
| 24 | 1353 | 0.0023 | 0.0144 |

![Tiempo contra n](graficas/g1_tiempo_vs_n.png)

Cada 2 problemas más, la fuerza bruta tarda entre 4 y 5 veces más (2² = 4 por el 2ⁿ, más el factor n), lo que coincide con Θ(n·2ⁿ). Con el banco real (n = 8) la fuerza bruta y la PD tardan prácticamente lo mismo (~0.004 ms). Desde n ≈ 10 la PD es más rápida, y con n = 24 es unas 94 000 veces más rápida.

### E2. n grande (ms, mediana)

| n | Voraz | PD |
|---|---|---|
| 100 | 0.011 | 0.18 |
| 400 | 0.081 | 3.48 |
| 1600 | 0.52 | 55.0 |
| 3200 | 0.93 | 198.6 |

![n grande](graficas/g2_n_grande.png)

Como T es proporcional a n, la PD crece como n² (×4 cada vez que n se duplica); la voraz crece casi linealmente (n log n).

### E3. PD con n = 100 y T creciente

![PD contra T](graficas/g3_pd_vs_T.png)

Con el mismo número de problemas, multiplicar T por 128 multiplicó el tiempo por ~125: la PD es lineal en T. Si los tiempos se midieran en segundos en lugar de minutos (T × 60), la PD sería unas 60 veces más lenta sin que cambiara el problema.

### E4. Calidad de la voraz

| n | % óptimo (realista) | peor razón (realista) | % óptimo (general) | peor razón (general) |
|---|---|---|---|---|
| 5 | 80.8 | 0.48 | 78.4 | 0.51 |
| 10 | 71.9 | 0.85 | 63.4 | 0.79 |
| 20 | 65.6 | 0.92 | 50.3 | 0.94 |
| 50 | 52.3 | 0.98 | 38.0 | 0.98 |
| 100 | 38.6 | 0.99 | 26.0 | 0.99 |

![Calidad de la voraz](graficas/g4_calidad_voraz.png)

Con pocos problemas la voraz suele acertar, pero cuando falla puede perder hasta la mitad del valor. Con muchos problemas casi nunca da el óptimo exacto, aunque queda a menos del 2 % de él.

## Comparación preliminar

- **Para InterviewCoach hoy (n = 8, T ≤ 90):** cualquiera de las dos exactas sirve; la PD es la mejor opción porque es exacta, no tiene el límite de 30 problemas y su costo (n·T ≈ 700 celdas) no depende de 2ⁿ. La voraz **no** conviene: con n pequeño es donde más pierde (110 vs 130 con 45 minutos en el banco real).
- **Si el banco crece a cientos de problemas:** la PD sigue siendo viable mientras T se mida en minutos (milisegundos para n ≤ 1000).
- **La voraz solo se justifica** cuando n y T son tan grandes que n·T no cabe en memoria o en tiempo, y un resultado a ~1 % del óptimo es aceptable.
- **La fuerza bruta** queda como referencia de corrección para las pruebas; deja de ser práctica cerca de n = 25.

## Limitaciones

Los tiempos por dificultad (15 y 25 min) siguen siendo supuestos del equipo, el historial del ejemplo es inventado y los tiempos absolutos dependen de la máquina (las tendencias son lo comparable). Las estrategias de divide y vencerás y de búsqueda con poda (ramificación y acotamiento) no se implementaron: la primera no se ajusta bien a la mochila 0/1 porque los subproblemas comparten el presupuesto; la segunda queda como posible cuarta estrategia.
