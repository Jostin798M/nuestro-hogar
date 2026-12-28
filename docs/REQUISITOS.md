# Requisitos acordados

Acordados el 2026-11-03. La conversación original ya no existe: esto se reconstruyó a partir de los mensajes del usuario y del resumen guardado ese día.

## Idea

App web para que una pareja diseñe en 3D su futura casa o departamento, y luego la recorra como dos personas, cada una desde su propio equipo. Se inspira en Planner 5D y Sweet Home 3D.

El usuario no sabe arquitectura ni construcción: todo debe ser intuitivo y rápido.

## Decisiones

- **Sin IA** en las funciones de la app. El asistente funciona con reglas.
- **Edición directa:** las medidas se cambian por texto y también arrastrando esquinas o lados, como un rectángulo de Word.
- **Se empieza desde cero** y todo se puede modificar.
- **Calidad gráfica configurable**, como en un juego: hay una PC con gráfica potente, una Mac y a veces una PC modesta.
- **Texturas realistas**, sobre todo el pasto. Los avatares no necesitan ser realistas.
- **Detalle de construcción:** paredes, pisos, cerámicas de piso y pared, jardines, piscinas, materiales, pintura y acabados.
- **Muebles, baños y electrodomésticos en varios estilos** (moderno, vintage, etc.; por ejemplo, refrigeradora normal o americana). También carros.
- **Regiones:** Guayaquil, Cuenca (USD) y, a futuro, Noruega (NOK).
- **Acceso en línea:** link privado con contraseña. Sin cuentas de correo.
- **Sin chat de voz.**
- **VR con gafas para teléfono** (tipo Cardboard). No para Oculus.
- **Avatares con estatura real**, regulable.

## Etapas

### 1. Editor (hecha)

- [x] Plano 2D, vista 3D, materiales, muebles, zonas exteriores, sol y presupuesto

### 2. Estructura (siguiente)

- [ ] Varios pisos
- [ ] Doble altura
- [ ] Piso volado
- [ ] Escaleras
- [ ] Cisterna
- [ ] Plantillas de estilos arquitectónicos (investigar cuáles conviene incluir)

### 3. Recorrido

- [ ] Primera persona
- [ ] Avatares con estatura regulable
- [ ] VR de celular

### 4. Modo pareja en línea

- [ ] Publicar en Vercel, con Supabase para los datos
- [ ] Link privado con contraseña
- [ ] Edición y recorrido en tiempo real

### 5. Extras

- [ ] Importar la foto de un plano para calcarla
- [ ] Sol real (ya hay una base en `src/three/sun.ts`)
- [ ] Votación me gusta / no me gusta
- [ ] Recorrido en video y fotos (ya existe la foto de la vista 3D)
- [ ] Versiones A/B
- [ ] Tablero de inspiración con paleta
- [ ] Asistente de reglas
