"""Genera las gráficas y el resumen (Checkpoint 2 y entrega final) a partir de analisis/resultados/*.csv.

Uso: python3 analisis/graficas.py   (requiere pandas y matplotlib)
"""
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.ticker
import pandas as pd

BASE = Path(__file__).parent
RES = BASE / "resultados"
OUT = BASE / "graficas"
OUT.mkdir(exist_ok=True)

# Colores categóricos en orden fijo (validados para daltonismo); cada serie además
# lleva su propio marcador y etiqueta directa, así la identidad no depende solo del color.
COLOR = {"fuerza_bruta": "#257de0", "pd": "#f47230", "voraz": "#00b894", "dyv_mitm": "#8e44ad"}
MARK = {"fuerza_bruta": "o", "pd": "s", "voraz": "^", "dyv_mitm": "D"}
NAME = {"fuerza_bruta": "Fuerza bruta", "pd": "Programación dinámica", "voraz": "Voraz", "dyv_mitm": "DyV (meet in the middle)"}
TEXT, GRID = "#1f1f1f", "#e3e3e3"

plt.rcParams.update({
    "font.size": 11, "axes.edgecolor": "#9c9c9c", "axes.labelcolor": TEXT,
    "xtick.color": "#5c5c5c", "ytick.color": "#5c5c5c", "axes.spines.top": False,
    "axes.spines.right": False, "axes.grid": True, "grid.color": GRID, "grid.linewidth": 0.8,
    "figure.dpi": 150, "savefig.bbox": "tight",
})


def line(ax, x, y, key, label_pos="end"):
    ax.plot(x, y, color=COLOR[key], marker=MARK[key], markersize=6, linewidth=2, label=NAME[key])
    ax.annotate(NAME[key], (x.iloc[-1], y.iloc[-1]), xytext=(6, 0), textcoords="offset points",
                va="center", color=TEXT, fontsize=10)


def med(df, by):
    return df.groupby(by, as_index=False)["ms"].median()


# G1. Tiempo contra n, escala logarítmica, las cuatro estrategias.
e1 = pd.read_csv(RES / "e1_tiempo_vs_n.csv")
m1 = med(e1, ["n", "estrategia"])
fig, ax = plt.subplots(figsize=(8, 4.8))
for key in ["fuerza_bruta", "dyv_mitm", "pd", "voraz"]:
    d = m1[m1.estrategia == key]
    line(ax, d.n, d.ms, key)
ax.set_yscale("log")
ax.set_xlabel("n (número de problemas)")
ax.set_ylabel("tiempo por ejecución (ms, escala log)")
ax.set_title("Tiempo contra n (mediana de 5 instancias, T = 40 % del tiempo total)", color=TEXT, loc="left")
ax.axvline(8, color="#9c9c9c", linestyle=":", linewidth=1)
ax.text(8.2, ax.get_ylim()[0] * 1.6, "banco real (n = 8)", color="#5c5c5c", fontsize=9)
ax.legend(frameon=False, loc="upper left")
ax.set_xlim(right=m1.n.max() + 9)
fig.savefig(OUT / "g1_tiempo_vs_n.png")
plt.close(fig)

# G2. Voraz y PD con n grande (log-log).
e2 = pd.read_csv(RES / "e2_n_grande.csv")
m2 = med(e2, ["n", "estrategia"])
fig, ax = plt.subplots(figsize=(8, 4.8))
for key in ["pd", "voraz"]:
    d = m2[m2.estrategia == key]
    line(ax, d.n, d.ms, key)
ax.set_xscale("log", base=2)
ax.set_yscale("log")
ax.set_xticks(sorted(m2.n.unique()))
ax.get_xaxis().set_major_formatter(matplotlib.ticker.ScalarFormatter())
ax.minorticks_off()
ax.set_xlabel("n (escala log₂)")
ax.set_ylabel("tiempo por ejecución (ms, escala log)")
ax.set_title("Voraz y programación dinámica con n grande (T crece con n)", color=TEXT, loc="left")
ax.legend(frameon=False, loc="upper left")
ax.set_xlim(right=m2.n.max() * 2.6)
fig.savefig(OUT / "g2_n_grande.png")
plt.close(fig)

# G3. PD con n fijo y T creciente (lineal en T).
e3 = pd.read_csv(RES / "e3_pd_vs_T.csv")
m3 = e3.groupby("factor", as_index=False)[["T", "ms"]].median()
fig, ax = plt.subplots(figsize=(8, 4.8))
line(ax, m3["T"], m3.ms, "pd")
ax.set_xlabel("T (mediana del presupuesto; minutos escalados ×1 … ×128)")
ax.set_ylabel("tiempo por ejecución (ms)")
ax.set_title("Programación dinámica con n = 100 fijo: el costo crece con T", color=TEXT, loc="left")
ax.set_xlim(right=m3["T"].max() * 1.3)
fig.savefig(OUT / "g3_pd_vs_T.png")
plt.close(fig)

# G4. Calidad de la voraz: % de instancias donde iguala al óptimo.
e4 = pd.read_csv(RES / "e4_calidad_voraz.csv")
fig, axes = plt.subplots(1, 2, figsize=(10, 4.2), sharex=True)
for ax, col, title in [(axes[0], "pct_optimo", "% de instancias en que la voraz es óptima"),
                       (axes[1], "razon_minima", "peor razón voraz / óptimo")]:
    for tipo, color, marker in [("realista", "#257de0", "o"), ("general", "#f47230", "s")]:
        d = e4[e4.tipo == tipo]
        ax.plot(d.n, d[col], color=color, marker=marker, linewidth=2, markersize=6, label=tipo)
        if col == "pct_optimo":  # en el panel derecho las líneas se enciman; basta la leyenda
            ax.annotate(tipo, (d.n.iloc[-1], d[col].iloc[-1]), xytext=(6, 0), textcoords="offset points",
                        va="center", color=TEXT, fontsize=10)
    ax.set_xscale("log")
    ax.set_xticks([5, 10, 20, 50, 100])
    ax.get_xaxis().set_major_formatter(matplotlib.ticker.ScalarFormatter())
    ax.minorticks_off()
    ax.set_xlabel("n (escala log)")
    ax.set_title(title, color=TEXT, loc="left", fontsize=11)
    ax.set_xlim(right=250)
axes[0].set_ylim(0, 100)
axes[1].set_ylim(0, 1.05)
axes[0].legend(frameon=False, loc="lower left")
fig.suptitle("Calidad de la estrategia voraz (1000 instancias por punto)", color=TEXT, x=0.01, ha="left", y=1.04)
fig.savefig(OUT / "g4_calidad_voraz.png")
plt.close(fig)

# G5. Meet in the middle contra PD con n de 20 a 40.
e5 = pd.read_csv(RES / "e5_mitm_vs_pd_n.csv")
m5 = med(e5, ["n", "estrategia"])
fig, ax = plt.subplots(figsize=(8, 4.8))
for key in ["dyv_mitm", "pd"]:
    d = m5[m5.estrategia == key]
    line(ax, d.n, d.ms, key)
ax.set_yscale("log")
ax.set_xlabel("n (número de problemas)")
ax.set_ylabel("tiempo por ejecución (ms, escala log)")
ax.set_title("Exactas con n de 20 a 40: DyV crece como 2^(n/2); la PD casi no cambia", color=TEXT, loc="left")
ax.legend(frameon=False, loc="upper left")
ax.set_xlim(right=m5.n.max() + 9)
fig.savefig(OUT / "g5_mitm_vs_pd_n.png")
plt.close(fig)

# G6. Meet in the middle contra PD con n = 30 y T creciente (log-log).
e6 = pd.read_csv(RES / "e6_mitm_vs_pd_T.csv")
m6 = e6.groupby(["factor", "estrategia"], as_index=False)[["T", "ms"]].median()
fig, ax = plt.subplots(figsize=(8, 4.8))
for key in ["dyv_mitm", "pd"]:
    d = m6[m6.estrategia == key]
    line(ax, d["T"], d.ms, key)
ax.set_xscale("log")
ax.set_yscale("log")
ax.set_xlabel("T (escala log; minutos escalados ×1 … ×10 000)")
ax.set_ylabel("tiempo por ejecución (ms, escala log)")
ax.set_title("n = 30 fijo: la PD depende de T y la DyV no", color=TEXT, loc="left")
ax.legend(frameon=False, loc="upper left")
ax.set_xlim(right=m6["T"].max() * 12)
fig.savefig(OUT / "g6_mitm_vs_pd_T.png")
plt.close(fig)

# Resumen en Markdown con las tablas de medianas.
def table(df):
    cols = list(df.columns)
    rows = ["| " + " | ".join(cols) + " |", "|" + "---|" * len(cols)]
    rows += ["| " + " | ".join(str(v) for v in r) + " |" for r in df.itertuples(index=False)]
    return "\n".join(rows)

p1 = m1.pivot(index="n", columns="estrategia", values="ms").reset_index()
p1 = p1[["n", "fuerza_bruta", "dyv_mitm", "voraz", "pd"]].round(4)
p2 = m2.pivot(index="n", columns="estrategia", values="ms").reset_index()[["n", "voraz", "pd"]].round(4)
m3r = m3.round(3)
p5 = m5.pivot(index="n", columns="estrategia", values="ms").reset_index()[["n", "dyv_mitm", "pd"]].round(4)
p6 = m6.pivot_table(index="factor", columns="estrategia", values="ms").reset_index()
p6.insert(1, "T", m6[m6.estrategia == "pd"]["T"].values)
p6 = p6[["factor", "T", "dyv_mitm", "pd"]].round(4)
(BASE / "resultados" / "resumen.md").write_text(
    "# Resumen de resultados (medianas, ms por ejecución)\n\n"
    "## E1. Tiempo contra n\n\n" + table(p1) + "\n\n"
    "## E2. n grande\n\n" + table(p2) + "\n\n"
    "## E3. PD con n = 100 y T creciente\n\n" + table(m3r) + "\n\n"
    "## E4. Calidad de la voraz\n\n" + table(e4) + "\n\n"
    "## E5. Meet in the middle y PD, n de 20 a 40\n\n" + table(p5) + "\n\n"
    "## E6. Meet in the middle y PD, n = 30 y T creciente\n\n" + table(p6) + "\n",
    encoding="utf-8",
)
print("Gráficas en", OUT)
