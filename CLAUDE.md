# Nuestro Hogar

App web 3D para que una pareja diseñe su futura casa. Responde siempre en español; la interfaz y los comentarios del código también van en español.

Antes de proponer o construir funciones, lee `docs/REQUISITOS.md`: tiene las decisiones del usuario y las etapas. Al terminar una tarea, marca ahí su casilla.

## Estado

- Etapa 1 (editor) hecha el 2026-11-03. Sigue la etapa 2 (estructura y varios pisos).
- No está publicada ni tiene backend: los datos viven en `localStorage`.

## Comandos

- `pnpm install`, `pnpm dev`, `pnpm build` (`tsc -b` + Vite). No hay pruebas automáticas ni linter.

## Stack

React 18, TypeScript, Vite 5, three 0.170 con React Three Fiber 8 y drei 9, zustand 5. Versiones fijadas a propósito: R3F 9 exige React 19.

## Mapa del código

- `src/model/types.ts`: modelo de datos (`Project` → `levels[]` → nodos, paredes, habitaciones, aberturas, muebles).
- `src/model/store.ts`: estado zustand, deshacer/rehacer y autoguardado.
- `src/model/ops.ts`: operaciones sobre un nivel (agregar o dividir paredes, `syncRooms`, aberturas, zonas).
- `src/model/geometry.ts`: geometría 2D, detección de habitaciones y contornos de paredes.
- `src/model/templates.ts`, `budget.ts`: proyectos de ejemplo y presupuesto.
- `src/catalog/materials.ts`, `furniture.ts`: materiales con precios por región y muebles.
- `src/three/`: geometría y materiales 3D, sol, pasto y miniaturas.
- `src/components/Editor2D.tsx`, `Scene3D.tsx`: el plano y la vista 3D. El resto son paneles.

## Convenciones

- Todo en metros. En el plano, x va al este e y al sur; la `y` del plano es la `z` en 3D.
- Cambia el proyecto solo con `mutate` / `mutateLevel`, para no romper el historial. Si cambian paredes o nodos, pasa `structural: true` para recalcular las habitaciones.
- Las habitaciones se derivan de las paredes: no edites sus polígonos a mano.
- Las colecciones son `Record<id, T>` para facilitar la sincronización en tiempo real de la etapa 4.
- Los muebles se construyen por código (`build`) según medidas y estilo, sin modelos externos. Su frente mira a +z.
- Las primitivas de `src/three/prims.ts` usan UV en metros para que las texturas tengan escala real.
- Los precios son referenciales y no incluyen mano de obra.
- Si cambia el formato de `Project`, migra los diseños guardados: hoy se descarta todo lo que no sea `version: 1`.

## Para la etapa 2

- El modelo ya admite varios `levels` con `elevation`, y el estado tiene `levelIdx`.
- La interfaz no: no hay selector de pisos, `Scene3D` dibuja solo el nivel activo y las plantillas crean uno solo.

## Reglas del usuario

- Sin IA en las funciones de la app.
- Diseño sin aspecto genérico de IA: evita degradados morados, brillos, insignias y animaciones de aparición.
- Verifica lo mínimo necesario, sin suites largas, y di qué no se probó.
- Tras cada cambio: commit y push. Publicar en producción requiere autorización del usuario.
