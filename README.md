# Nuestro Hogar

App web para diseñar una casa o departamento: dibujas el plano en 2D y lo ves en 3D al instante, con materiales, muebles, sol y presupuesto estimado.

Estado: etapa 1 (editor) hecha. El plan completo está en [docs/REQUISITOS.md](docs/REQUISITOS.md).

## Descargar e iniciar

Necesitas [Git](https://git-scm.com), [Node.js](https://nodejs.org) (probado con la versión 24), [pnpm](https://pnpm.io/installation) y [GitHub CLI](https://cli.github.com). El repositorio es privado: la cuenta de GitHub que uses debe tener acceso.

```bash
gh auth login        # solo la primera vez
gh repo clone Jostin798M/nuestro-hogar
cd nuestro-hogar
pnpm install
pnpm dev
```

Abre la dirección que aparece en la terminal, normalmente <http://localhost:5173>. Para detenerla: `Ctrl+C`.

La terminal también muestra una dirección «Network», para abrirla desde otro equipo de la misma red Wi-Fi.

## Otros comandos

| Comando | Qué hace |
| --- | --- |
| `pnpm build` | Revisa los tipos y genera la versión final en `dist/` |
| `pnpm preview` | Sirve la versión de `dist/` |
| `git pull` | Descarga los últimos cambios |

## Tus diseños no están en GitHub

La app guarda cada diseño en el navegador donde lo hiciste. Para respaldarlo o llevarlo a otro equipo, usa el menú ☰ → **Descargar proyecto (.json)**, y luego ☰ → **Abrir proyecto…** en el otro.

## Atajos

| Tecla | Acción |
| --- | --- |
| `Ctrl+Z` / `Ctrl+Y` | Deshacer / rehacer |
| `R` | Girar 90° el mueble seleccionado |
| `Ctrl+D` | Duplicar el mueble seleccionado |
| `Supr` | Borrar la selección |
| `Esc` | Cancelar y volver a seleccionar |
| Números y `Enter` | Escribir la medida exacta al dibujar una pared |
| `Alt` + arrastrar, o botón central o derecho | Mover el plano |

## Continuar con Claude Code

```bash
cd nuestro-hogar
claude
```

Claude lee `CLAUDE.md` al iniciar. Puedes empezar con: «Lee docs/REQUISITOS.md y sigamos con la etapa 2».

## Créditos

Texturas CC0 de [Poly Haven](https://polyhaven.com).
