# VisualEX Player

**Rhythm-Synced Visual Engine** — un visualizador de música arcade/Y2K inspirado en los BGA y Random Movies de Dance Dance Revolution (3rd Mix → EXTREME).

Aplicación web autocontenida: HTML + CSS + JavaScript clásico modular. No usa frameworks, CDNs ni assets externos. Se puede abrir directamente haciendo doble clic en `index.html`.

---

## Inicio rápido

1. Abre `index.html` en un navegador moderno (Chrome, Edge, Firefox o Safari).
2. Arrastra un archivo de audio (`.mp3`, `.ogg` o `.wav`) a cualquier parte de la pantalla.
3. Opcionalmente, arrastra también un chart de StepMania (`.sm`).
4. Pulsa **PLAY** si el navegador bloquea la reproducción automática.

La primera dificultad con notas se selecciona automáticamente. Si el `.sm` contiene varias, puedes cambiarla desde el panel.

---

## Controles

| Control | Acción |
|---|---|
| `Espacio` | Play / Pause |
| `H` | Mostrar / ocultar el panel de control |
| `←` / `→` | Retroceder / avanzar 5 segundos |
| `Home` / `End` | Ir al inicio / final |
| Panel | Cargar audio, cargar `.sm`, pausa, progreso, dificultad y offset manual |

El panel se oculta automáticamente tras unos segundos de inactividad y reaparece al mover el ratón.

El selector **CALIDAD** permite alternar entre ajuste automático con recuperación, máxima calidad o perfil de rendimiento.

### Marcas de progreso

- **IN**: primer paso válido del chart.
- **OUT**: último paso válido del chart (incluye colas de holds/rolls).

---

## Parser `.sm`

Soporta:

- `#TITLE`, `#ARTIST`, `#OFFSET`, `#BPMS` y `#STOPS`.
- BPM fijo y cambios dinámicos en formato `beat=bpm`.
- Paradas de chart en formato `beat=segundos`, incluidas en el cálculo de beats y milisegundos.
- Bloques `#NOTES` con compases de 4/4.
- Cualquier subdivisión de líneas por compás (4, 8, 12, 16, 24, 32, 48, 64, 192…).
- `1` tap, `2` hold head, `3` hold tail y `4` roll head para calcular inicio/fin.
- Múltiples dificultades en el selector.
- Decodificación UTF-8 con fallback a Shift-JIS.
- Sin `.sm`, se leen metadatos locales de MP3 (ID3v2), OGG (Vorbis/Opus) y WAV (LIST/INFO); si no existen, se usa el nombre del archivo.

El tiempo se calcula a partir de `AudioContext.currentTime` con el transporte de Web Audio. El offset manual (`± ms`) desplaza el chart respecto al audio para corregir desfases.

`#OFFSET` se interpreta según la convención de StepMania: el beat 0 se encuentra en `-OFFSET` segundos. El ajuste manual se suma después.

`#STOPS` se incorpora al timeline: el beat se congela durante la pausa y las notas posteriores desplazan su timestamp. Los stops negativos se tratan como desplazamientos aproximados tipo warp; los BPM negativos no están soportados completamente.

### Título central

El `#TITLE` y el `#ARTIST` del chart —o los metadatos de la canción si no hay `.sm`— aparecen centrados en pantalla durante la intro y el outro. La transición hacia/desde la primera y última visualización usa un fade suave. Si el último paso cae al final del archivo, el título completa su aparición mediante un breve post-roll.

---

## Ciclo de vida

### Con chart `.sm`

1. **INTRO** — antes del primer paso: ambiente mínimo con rejilla sutil y pulso suave de graves.
2. **ACTIVE** — desde el primer hasta el último paso: motor de escenas DDR.
   - Cada **2 compases de 4/4 (8 beats)**, contados desde el beat del primer paso, se elige una escena aleatoria distinta de la anterior.
   - Cada beat exacto (`Math.floor(currentBeat)`) dispara el zoom punch y el destello global.
   - La paleta neón rota coherentemente con cada cambio de escena.
3. **OUTRO** — después del último paso: no hay más cambios de escena; la escena actual se congela y se desvanece suavemente hacia el ambiente de reposo.

### Sin chart (Audio Reactivo Libre)

- Analiza FFT, bandas de graves/medios/agudos y picos de energía.
- Estima el BPM a partir de los intervalos de kick.
- Las animaciones comienzan a los **12 beats estimados** desde el inicio y terminan **12 beats antes** del final del audio.
- Rota escenas cada **2 compases estimados (8 beats)**, tomando como ancla el inicio de la fase activa.
- Usa un ciclo INTRO → ACTIVE → OUTRO basado en esos límites de beat.

---

## Las 16 escenas

1. Túnel Vectorial 3D
2. Radar Concéntrico
3. Ecualizador Espejo
4. Caleidoscopio Geométrico
5. Starfield Hiperspacial
6. Scanlines & Glitch
7. Esfera Wireframe
8. Flechas DDR
9. Lluvia Digital Rave
10. Espiral Hipnótica
11. Osciloscopio Múltiple
12. Piso Synthwave
13. Fuegos Artificiales
14. Hipercubo Wireframe
15. Damero Warp
16. Anillos de Neón

---

## Rendimiento / 60 FPS

VisualEX Player incorpora un gobernador de rendimiento adaptativo:

- El canvas se renderiza con una escala interna limitada (máx. 1.5×) y se reduce automáticamente si la tasa de refresco cae por debajo de ~58 FPS durante la fase activa.
- Cada nivel de calidad reduce la resolución interna y la densidad de partículas, anillos, líneas y glows de las escenas.
- **AUTO · 60 FPS** ajusta la calidad dinámicamente, baja de nivel cuando es necesario y vuelve a subir gradualmente si el rendimiento se estabiliza. La recuperación se bloquea temporalmente si un intento de subir de calidad provoca caídas.
- **ALTA** fuerza la máxima calidad visual.
- **RENDIMIENTO** fuerza un perfil más ligero.
- En pantallas de alta frecuencia (120/144 Hz) el motor evita trabajo innecesario y mantiene una tasa de render superior a 60 FPS.
- Los efectos de desenfoque en tiempo real (`backdrop-filter`) se han retirado de los paneles que se muestran sobre las animaciones para no penalizar la composición.

El objetivo es mantener 60 FPS o más durante las animaciones; en hardware limitado, la calidad visual se degrada antes que la fluidez.

---

## Estructura

```
index.html          Interfaz, HUD y deck de control
css/styles.css      Estética arcade / CRT / panel flotante
js/utils.js         Matemáticas, color y helpers
js/sm-parser.js     Parser .sm + timeline con BPM, stops y offset
js/audio-engine.js  Transporte Web Audio, FFT y estimador de beat libre
js/metadata.js      Lectura local de metadatos ID3 / Ogg / WAV
js/scenes.js        Escenas procedurales, director y ambiente
js/app.js           Orquestación, UI, archivos y ciclo de vida
```

Todo el procesamiento ocurre localmente en el navegador. No se sube ningún archivo a ningún servidor.

> Añade `?debug=1` a la URL para exponer `window.__VEX__` y utilidades de inspección en la consola.
