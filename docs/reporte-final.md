# Reporte final: selección de problemas para el simulacro

**Proyecto algorítmico final 2026B · Análisis de Algoritmos**
Equipo: Arturo Said González Mercado, José Eduardo González Hernández, Leonardo Axel Luna Nochebuena

- Página pública del reporte: https://interviewcoach-drab.vercel.app/reporte/
- Despliegue de la app: https://interviewcoach-drab.vercel.app
- Repositorio: https://github.com/MrDeveloper25/InterviewCoach (código del análisis en `analisis/`)

## 1. Problema

InterviewCoach arma simulacros de entrevista técnica con tiempo límite *T*. Hay que decidir qué problemas del banco incluir. Cada problema *i* dura *wᵢ* minutos (15 si es fácil, 25 si es media) y tiene un valor *vᵢ* = 100 − puntaje del tema en el historial del estudiante (50 sin historial). Se busca maximizar Σ *vᵢxᵢ* sujeto a Σ *wᵢxᵢ* ≤ *T*, con *xᵢ* ∈ {0, 1}. Es la **mochila 0/1**, un problema NP-completo. A igual valor gana el subconjunto con menos minutos.

## 2. Estrategias

| Estrategia | Unidad | Idea | Tiempo | Espacio | ¿Óptima? |
|---|---|---|---|---|---|
| Fuerza bruta | U2 | Recorre los 2ⁿ subconjuntos con máscara de bits | Θ(n·2ⁿ) | O(n) | Sí |
| Voraz | U5 | Ordena por valor/minuto y toma lo que quepa | Θ(n log n) | O(n) | No |
| Programación dinámica | U4 | `best[t]` en una fila + tabla de bits para reconstruir | Θ(n·T) | Θ(n·T) bits | Sí |
| Divide y vencerás (meet in the middle) | U3 | Divide en dos mitades, enumera cada una y combina con merge sort + búsqueda binaria | Θ(2^(n/2)·n) | Θ(2^(n/2)) | Sí |

**Pertinencia de las demás técnicas.** Dijkstra y A* no aplican: resuelven caminos mínimos en grafos y la selección de un subconjunto no tiene esa estructura. Convertir los estados (i, t) en nodos solo reproduciría la PD con más costo. La DyV "clásica" con subproblemas independientes tampoco aplica directo, porque las dos mitades comparten el presupuesto. Por eso meet in the middle combina con búsqueda binaria. La voraz se incluyó para mostrar que en la mochila 0/1 no es óptima, a diferencia de Huffman.

## 3. Metodología

- **Instancias:** el banco real (n = 8; T = 45 y 90), instancias *realistas* (15/25/40 min, valor 0–100) e instancias *generales* (1–60 min, valor 1–100). En las sintéticas, T = 40 % del total. Todas se generan con semilla fija.
- **Tiempo:** ms por ejecución. Se repite la función hasta juntar ≥ 20 ms, en 5 tandas, y se toma la mediana. Después, la mediana de 5 instancias por punto, con calentamiento del JIT antes de medir.
- **Calidad:** valor voraz / óptimo y % de instancias óptimas (1000 instancias por punto).
- **Corrección:** 67 pruebas (`npm test`). PD y DyV contra fuerza bruta en 100 y 200 instancias, y DyV contra PD con n = 36.
- **Entorno:** Node v22.23.5, Intel Xeon 2.10 GHz, 2 núcleos, Linux.

## 4. Resultados principales

| Hallazgo | Dato |
|---|---|
| Banco real, T = 45 | Exactas: 130 · voraz: 110 |
| n = 24 (E1) | Fuerza bruta 1 800 ms · DyV 0.55 ms · PD 0.019 ms · voraz 0.003 ms |
| n = 3200 (E2) | PD 277 ms · voraz 1.4 ms |
| PD con n = 100 y T ×128 (E3) | tiempo ×~160: lineal en T |
| Voraz, n = 5 (E4) | óptima en 81 % de los casos; peor caso: 48 % del óptimo |
| n = 40 (E5) | DyV 276 ms · PD 0.04 ms |
| n = 30 y T creciente (E6) | DyV constante (~5.6 ms); PD de 0.03 a 240 ms; se cruzan en T ≈ 10⁵ |

Las gráficas y tablas completas están en la página del reporte y en `analisis/resultados/resumen.md`.

## 5. Conclusiones

1. **Para InterviewCoach conviene la programación dinámica.** Con n = 8 y T ≤ 90 llena ~720 celdas, garantiza el óptimo y sigue en milisegundos aunque el banco crezca a miles de problemas, siempre que T se mida en minutos.
2. **La voraz no conviene en nuestro caso.** Con n pequeño es donde más falla (110 vs 130 en el banco real; hasta −52 % en E4). Solo se justifica si n·T fuera demasiado grande y bastara una respuesta a ~1 % del óptimo.
3. **Divide y vencerás es la alternativa exacta cuando T es enorme** (tiempos en segundos o con decimales): no depende de T y le gana a la PD desde T ≈ 10⁵ con n = 30. Su límite práctico es n ≈ 40.
4. **La fuerza bruta queda como oráculo de pruebas.** Deja de ser práctica cerca de n = 25.

## 6. Limitaciones y trabajo futuro

Los minutos por dificultad son supuestos del equipo, el historial del ejemplo es inventado y los tiempos absolutos dependen de la máquina. Como trabajo futuro: ramificación y acotamiento, e integrar la PD en el flujo de la app para que el simulacro se arme automáticamente.
