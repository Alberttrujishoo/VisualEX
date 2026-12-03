# VisualEX Player
### Rhythm Simulation Visualizer

![VisualEX Player — Rhythm Simulation Visualizer](assets/visualex-preview.png)

VisualEX Player es un visualizador de música arcade en tiempo real inspirado en los BGA y Random Movies de Dance Dance Revolution (3rd Mix → EXTREME). Está construido con HTML5, CSS y JavaScript modular, sin frameworks ni dependencias externas.

Carga tu canción local en MP3, OGG o WAV y, opcionalmente, un chart `.sm` de StepMania. El visualizador sincroniza 16 escenas procedurales de Canvas 2D con el ritmo exacto del chart, los cambios de BPM y las paradas `#STOPS`. Si no hay chart, utiliza análisis FFT y detección de energía para generar una experiencia audio-reactiva.

La interfaz mantiene una estética Y2K / rave / arcade japonés, con HUD de telemetría, título y artista centrados durante la intro y el outro, cambio de escena cada 2 compases, panel de control auto-ocultable y un gobernador de calidad que reduce la resolución y complejidad antes de perder fluidez.

Pulsa **PROBAR DEMO** en la pantalla inicial para cargar una pista hyper-techno y un chart `.sm` generados automáticamente en el navegador.

### Características

- Demo integrada: pista y chart generados en el navegador, sin archivos externos.
- 16 escenas procedurales de estética DDR arcade.
- Parser `.sm`: título, artista, offset, BPM dinámico, `#STOPS`, dificultades y detección del primer/último paso.
- Modo audio-reactivo libre con FFT y estimación de BPM.
- Sincronización temporal con Web Audio API y `AudioContext.currentTime`.
- Título y artista desde `.sm` o desde metadatos ID3/Ogg/WAV.
- Cambios aleatorios de escena cada 2 compases, sin repetición inmediata.
- Intro y outro ambientales con fade y post-roll del título.
- Calidad adaptativa AUTO / ALTA / RENDIMIENTO con recuperación progresiva.
- Drag & Drop, Play/Pause, búsqueda, offset manual, dificultad y progreso.
- Procesamiento 100% local: ningún archivo se sube a ningún servidor.
