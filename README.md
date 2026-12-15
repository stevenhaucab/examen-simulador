# Simulador de examen CDDF (Claude Certified Developer Foundations)

> **Simulador de práctica para el CDDF (Claude Certified Developer Foundations) de Anthropic**, hecho únicamente con **HTML, CSS y JavaScript** para facilitar su uso (sin build, sin dependencias ni backend).

**Puedes ver el DEMO aquí: https://examen-simulador-six.vercel.app/**

## Descripción

Aplicación web estática que simula una experiencia de examen tipo Pearson VUE para practicar el examen **CCDV-F (Claude Certified Developer – Foundations)**. Carga un banco local de preguntas desde `questions.json`, arma una forma de examen según el blueprint definido en el código y muestra un reporte de resultados al finalizar.

## Funcionalidades

- **Carga del banco de preguntas desde `questions.json`** mediante `fetch`.
  - Si la carga automática falla (por ejemplo, al abrir con `file://`), muestra opciones para ejecutar un servidor local o **cargar manualmente** el archivo `questions.json` desde el navegador (lectura local, sin subida).
- **Pantalla de inicio** con resumen del examen: código `CCDV-F`, total de preguntas, preguntas puntuadas, duración (120 minutos), puntaje de aprobación y nota sobre preguntas piloto (no puntuadas).
- **Armado del examen (según lógica en `app.js`)**:
  - Forma de **70 preguntas** tomada de un banco de 245 preguntas (`questions.json`).
  - Distribución por **8 dominios** del blueprint v1.1 (con cuotas oficiales por dominio).
  - Selección balanceada por objetivo de prueba (`testObjective`) dentro de cada dominio.
  - Asignación aleatoria de **10 preguntas piloto (no puntuadas)**; no se identifican durante el examen.
- **Experiencia de examen**:
  - Temporizador de cuenta regresiva de **120:00** (inicia al presionar "Begin Exam", no se pausa y al expirar envía el examen automáticamente).
  - Barra de sesión con progreso, contador de respondidas y marcadas.
  - Visualización de caso (cuando existe), enunciado y opciones de respuesta.
  - Soporte para preguntas de **selección única** y **selección múltiple**.
  - Botón **Flag for Review** para marcar/desmarcar preguntas.
  - Navegación con **Next** (guarda la respuesta y avanza) y acceso a **Preview** (vista de solo lectura de la pregunta actual).
- **Pantalla de revisión**:
  - Resumen de respondidas, sin responder y marcadas.
  - Filtros: `All`, `Answered`, `Unanswered`, `Flagged`.
  - Lista de preguntas para volver directamente a cualquier ítem.
  - Opción para finalizar el examen desde la revisión.
- **Resultados y reporte**:
  - Estado **PASS/FAIL** y puntaje escalado en rango **100–1000** (aprobación: **720**).
  - Cálculo basado solo en preguntas puntuadas (las piloto se excluyen del puntaje).
  - Estadísticas: correctas puntuadas, correctas totales (informativo), precisión, piloto, tiempo usado.
  - **Rendimiento por dominio** (con pesos del blueprint) y **rendimiento por objetivo de prueba** (25 objetivos, con prioridad).
  - Listado de **preguntas falladas** (incorrectas o sin responder) con respuesta del usuario y respuesta correcta.
  - **Revisión ítem por ítem** con respuesta correcta, explicación/racional y filtros (`All`, `Incorrect`, `Correct`, `Unanswered`, `Pilot`, `Flagged`), además de expandir/colapsar todo.
  - Acciones: **Print Results**, **Retake Exam** y **Scoring Settings**.
- **Configuración de puntuación (Scoring Settings)**:
  - Perfil por defecto: **Official blueprint** (pesos v1.1 y aprobación en 720).
  - Perfil **Custom** opcional (pesos por dominio, puntaje de aprobación y modo de puntuación ponderada) guardado en `localStorage` del navegador.
  - Vista previa "what-if" para recalcular el resultado/reportar la siguiente forma según la configuración.
- **Interfaz estilo Pearson VUE**: maquetación en modo claro, barra superior, barra de sesión y barra inferior de acciones.

## Estructura del proyecto

```text
.
├── index.html       # Estructura de la interfaz (pantallas, modales y layout del examen)
├── styles.css       # Estilos de la interfaz (tema claro, estilo tipo Pearson VUE)
├── app.js           # Lógica del simulador (carga, armado, timer, navegación, scoring y reporte)
├── questions.json   # Banco de preguntas (245 ítems con dominio, objetivo, opciones y respuesta)
└── opencode.exe     # Binario local presente en el repositorio (no requerido para ejecutar el simulador)
```

## Ejecutar en local

Al ser un proyecto estático, puedes ejecutarlo con un servidor web local simple (recomendado, para que `fetch` pueda leer `questions.json`).

1. Clona el repositorio:
   ```bash
   git clone https://github.com/stevenhaucab/examen-simulador.git
   cd examen-simulador
   ```
2. Inicia un servidor local en la carpeta del proyecto:
   ```bash
   python -m http.server 8000
   ```
   (Alternativa en Windows: `py -m http.server 8000`)
3. Abre en el navegador:
   - http://localhost:8000

> Nota: si abres `index.html` directamente desde el disco (`file://`), el navegador puede bloquear la lectura automática de `questions.json`. La app incluye una opción para cargar el archivo manualmente.

## Tecnologías

- HTML5
- CSS3 (sin frameworks)
- JavaScript (vanilla, sin build)

## Enlaces

- **Demo:** https://examen-simulador-six.vercel.app/
- **Repositorio:** https://github.com/stevenhaucab/examen-simulador

## Aviso

Este proyecto es un simulador de práctica con fines educativos. No está afiliado ni respaldado por Anthropic o Pearson VUE.