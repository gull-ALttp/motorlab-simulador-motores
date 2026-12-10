# MotorLab

Aplicación web local para explorar la cinemática de un motor alternativo y un ciclo termodinámico de aire estándar. No requiere dependencias ni servicios externos para ejecutar el modelo.

## Ejecutar

Desde la carpeta del proyecto:

```sh
python3 -m http.server 4173
```

Abre `http://localhost:4173`. Para los cálculos automatizados, ejecuta `node --test --test-isolation=none tests/physics.test.js`.

## Estructura

- `src/physics.js`: geometría biela-manivela, ciclos Otto y Diésel idealizados, curvas y métricas en SI.
- `src/renderer.js`: dibujo Canvas del motor, selección de piezas y gráficos.
- `src/app.js`: controles, reproducción, navegación y actualización de resultados.
- `src/data.js`: catálogo de motores y sistemas.
- `index.html`, `src/styles.css`: estructura de la interfaz y estilos responsive.
- `tests/physics.test.js`: comprobaciones automatizadas de geometría, fases, unidades, límites y respuesta de los ciclos.

La interfaz incluye perfiles de partida, configuraciones propias guardadas en el navegador, elección de arquitectura (en línea, en V y bóxer), seis vistas de análisis y exportación de la traza a CSV. La biblioteca activa el ciclo Otto y el ciclo Diésel ideal con el mismo mecanismo y controles.

Un nuevo simulador puede implementar la misma entrada de configuración y entregar una traza y métricas; la interfaz y el renderizador pueden seguir reutilizándose o ampliarse de forma independiente.

## Hipótesis del modelo

- El mecanismo usa un cigüeñal y una biela rígida; la longitud de biela se aproxima como 1,75 veces la carrera.
- La termodinámica usa aire estándar, gas ideal, `γ = 1,4`, `R = 287 J/(kg·K)` y calores específicos constantes.
- El ciclo Otto se aproxima con compresión/expansión isentrópicas y adición de calor instantánea en el ángulo de encendido seleccionado.
- El Diésel ideal agrega calor a presión constante desde el PMS hasta el volumen de corte calculado por el calor de entrada.
- Admisión y escape se representan con presiones de colector aproximadas. No se resuelven combustión química, variación de calores específicos, transferencia de calor, fugas, barrido, bombeo de válvulas ni dinámica real de la distribución.
- La presión media de fricción es una aproximación lineal con el régimen. El par y la potencia son valores al freno estimados a partir del trabajo indicado menos esa pérdida.
- El consumo específico usa un poder calorífico inferior fijo de 44 MJ/kg y el calor ideal de entrada del modelo. Es una estimación didáctica.
- El diagrama T-s usa entropía relativa calculada para el gas ideal; el intercambio de gases está simplificado y no debe leerse como un ciclo medido.

Las cifras son salidas de estas hipótesis, no mediciones de banco ni predicciones de un motor comercial. El catálogo marca como disponibles solo los modelos conectados al simulador actual; el selector Diésel es una comparación de ciclo ideal, no un motor terminado con combustión e inyección detalladas.
