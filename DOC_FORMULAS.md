# Fórmulas (etapa B1)
- **Temperatura de célula** (cuando hay NOCT): Tc = Ta,máx + (NOCT − 20)·G/800 con G = 1000 W/m². Sin NOCT: Ta,máx + 25 °C (estimado, se informa).
- **Voc en frío**: Voc·[1 + β_Voc/100·(Ta,mín − 25)] (célula = ambiente mínima, sin irradiancia). Debe cumplir serie·Voc ≤ Vdc máx del inversor.
- **Vmp en frío / calor**: con coeficiente de Vmp si existe; si no, se aproxima con β_Voc (frío) y γ_Pmax (calor) y se marca como estimado. Debe cumplir Vmín MPPT ≤ serie·Vmp(calor) y serie·Vmp(frío) ≤ Vmáx MPPT.
- **Isc caliente**: Isc·[1 + α_Isc/100·(Tc − 25)]; sin α_Isc se usa la de STC. Debe cumplir Isc por MPPT ≤ Isc admisible (ERROR si se excede).
- **Imp por MPPT** > corriente operativa del inversor → ADVERTENCIA (condiciones de diseño del fabricante).
- **Reparto**: se elige la serie (entre mínimo y máximo) que minimice los paneles totales con strings ≤ entradas físicas (MPPT × strings por MPPT) e Isc por MPPT ≤ límite; si el área limita, la mayor cantidad que cabe; los strings se reparten lo más parejo posible entre MPPT.
- **Banco**: baterías en serie = Vbanco / Vbatería (debe ser entero, si no ERROR). Energía nominal = E·autonomía / (η_inv·DoD); ramas en paralelo = ⌈Ah requeridos / Ah de la batería⌉. DoD de la ficha; sin dato se estima por tecnología (litio 0.8, plomo 0.5) y se informa.
- **Corriente por rama** = I / ramas ≤ límite de la ficha (ERROR); sin ficha, límite estimado por C-rate (litio 1C, plomo 0.2C) como ADVERTENCIA.
Limitaciones: modelo NOCT simplificado; sin sombreado ni mismatch; coeficientes faltantes quedan marcados "estimado".

# Fórmulas (etapa B2)
- **Conductor**: S_caída = k·L·I/(σ·ΔV), con k = 2 (DC/monofásico) o √3 (trifásico), σ = 48 m/Ω·mm² (Cu ≈ 70 °C). Ampacidad: se busca la menor sección con capacidad ≥ I_diseño / factor de corrección (tabla a 90 °C, NEC 310.16 base 30 °C; el factor lo ingresa el usuario). Se adopta la mayor de ambas. Si no hay sección en el catálogo (hasta 240 mm² / 380 A): FUERA DE CATÁLOGO.
- **Corrientes de diseño**: string 1.56·Isc (1.25·1.25); AC y batería 1.25·I. En la salida AC, además, capacidad corregida del cable ≥ breaker comercial. La caída se evalúa por tramo (la total es la suma).
- **Fusible de string**: corriente inversa = (strings en paralelo − 1)·Isc. Si supera el fusible máximo en serie del panel se exige fusible entre 1.56·Isc y ese máximo (ERROR si no existe valor estándar). Sin dato del panel: PENDIENTE.
- **Regulador**: Voc string en frío ≤ Vmax absoluta; tensión de banco dentro de su rango; nº de reguladores = ⌈máx(P/Pnominal, I carga/Imax)⌉; Isc por regulador ≤ su máximo.
- **Protecciones**: recomendaciones; poder de corte, puesta a tierra y coordinación quedan PENDIENTES de profesional competente.

# Fórmulas (etapa D)
- **On-grid (por día)**: autoconsumida = mín(generación·%autoconsumo, consumo); excedente = generación − autoconsumida; importada = consumo − autoconsumida. El % de autoconsumo es un SUPUESTO (no hay perfil horario).
- **Híbrido (por día)**: cargas directas Ed = C·(1−f); energía por baterías Eb = C·f; entrada a batería = Eb/η. FV directo = mín(G, Ed); FV a batería = mín(G − directo, Eb/η); aporte de batería = (FV a batería)·η; red = faltante. Las baterías entregan como máximo un ciclo diario: energía utilizable × η del inversor; el resto lo cubre la red. % paneles + % baterías + % red = 100 %. Se calcula con la generación promedio y con la del peor mes.
- **Off-grid**: energía requerida = consumo/η; excedente del peor mes = generación(peor mes) − requerida; días de recarga = consumo·autonomía/η ÷ excedente. ERROR si el excedente ≤ 0. Aviso si supera 3 días (referencia de diseño, no normativa).
- **Economía (25 años)**: ahorro = desplazada·tarifa·(1+esc)^(t−1)·(1−deg)^(t−1) + excedentes·tarifa_exc·(...); flujo = ahorro − O&M − reposición de baterías (la k-ésima en el año en que se cumplen k·vida útil, también con decimales). VAN con la tasa ingresada (supuesto); TIR por bisección desde −90 %, ampliando el límite superior hasta que el valor cambie de signo (null si no cambia); LCOE = (inversión + O&M y reposiciones descontadas) / energía descontada.
- **CO2 evitado**: solo energía autoconsumida × factor ingresado (fuente del factor PENDIENTE de verificación).
Limitaciones: modelo diario sin perfil horario; el autoconsumo es un supuesto; las tarifas se escalan con un único porcentaje.
