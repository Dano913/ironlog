# Kova · IronLog

**Tracker personal de entrenamiento y progreso.** Kova (repositorio `ironlog`) es una
aplicación web (SPA) responsive para registrar rutinas, sesiones, series, pesos, marcas
personales (PR), 1RM y medidas corporales, con temporizadores y sincronización cifrada
entre dispositivos.

> Nota de identidad: la interfaz se llama **Kova**, el repositorio/backup usa `ironlog` y
> el campo `name` de `package.json` aún dice `"gym-tracker"` (drift conocido, pendiente de
> otra tarea; no editar aquí).

## Funcionalidades

- **Plan semanal y rutinas**: plan de gimnasio y de casa (`homeSchedule`), rutinas por
  defecto y personalizadas, agrupadas por grupo muscular.
- **Sesiones y series**: registro de peso, repeticiones, RPE y series de calentamiento;
  cálculo automático de volumen.
- **Progreso y PRs**: estimación de 1RM (fórmula de Epley), detección de récords
  personales (peso y 1RM) e historial por ejercicio con gráficas.
- **Medidas corporales**: peso, % de grasa y perímetros (cintura, pecho, brazo, muslo,
  hombro, cadera) con evolución.
- **Temporizadores**: doble temporizador (entrenamiento completo y por ejercicio:
  series + descanso) con sonido y barra flotante.
- **Respaldo y transferencia**: export/import JSON y código de sincronización local
  (`IRONLOG1:`, gzip+base64) para mover datos entre dispositivos sin red.
- **Sincronización en la nube**: cifrado de extremo a extremo (E2EE) contra el servicio
  propio **Personal OS Sync Service**.

## Stack tecnológico

- **React 19** + **TypeScript ~7** + **Vite 8** + **Tailwind CSS 4**
- **lucide-react** (iconos) y **recharts** (gráficas)
- **WebCrypto** (AES-GCM + PBKDF2) para el cifrado del sync, sin dependencias externas
- **oxlint** para lint y **node --test** para tests

## Scripts

| Comando | Descripción |
|---|---|
| `npm run dev` | Servidor de desarrollo con HMR |
| `npm run lint` | Lint estático con oxlint |
| `npm test` | Tests unitarios con `node --test` (48 tests) |
| `npm run build` | Compila TypeScript (`tsc -b`) y genera `dist/` con Vite |
| `npm run preview` | Sirve localmente el build de producción |

## Arquitectura

### Aplicación local (SPA)

La app es 100 % local: el estado vive en `localStorage` (clave `ironlog_gym_tracker_v2`) y
se gestiona desde un contexto global (`src/context/GymContext.tsx`). La lógica pura está
aislada en `src/utils/`:

- `calculations.ts` — 1RM (Epley), volumen, PRs, fechas y formato.
- `state.ts` — normalización/migración del estado (preserva rutinas custom y `homeSchedule`).
- `sync.ts` — código local `IRONLOG1:` (gzip+base64) y orquestación push/pull.
- `syncCrypto.ts` — pairing, cifrado E2EE y cliente HTTP del servicio.

### Sincronización (Personal OS Sync Service)

Kova **no usa Netlify Blobs ni funciones serverless**: la sincronización en la nube se hace
contra el **Personal OS Sync Service** (`pos-sync` v1), accesible por Tailscale.

1. **Emparejamiento**: en el PC se genera un código de un solo uso
   `pos sync pair --device "..." --scope ironlog`. La app lo envía a `POST /auth/pair` y
   recibe un **Bearer token** de dispositivo (con scopes) que guarda en `sessionStorage`.
2. **Cifrado E2EE**: antes de salir del dispositivo, los datos se cifran con **AES-GCM 256**
   usando una clave derivada de una frase personal mediante **PBKDF2-SHA256** (210 000
   iteraciones, sal e IV aleatorios). El token y la frase viven únicamente en
   `sessionStorage` (se pierden al cerrar la pestaña).
3. **Lectura/escritura**: `GET /sync/ironlog` y `PUT /sync/ironlog` con control de
   concurrencia por `baseVersion` (un `PUT` desactualizado devuelve **HTTP 409**).

`SYNC_API_BASE` está definido en `src/utils/syncCrypto.ts` (por ahora hardcodeado; ver
riesgos en `docs/architecture.md`).

### Despliegue

- **Netlify**: `netlify.toml` conserva solo `[build]` y el redirect SPA (`/*` → `/index.html`).
- **GitHub Pages**: `publicar.sh` compila y publica `dist/` en la rama `gh-pages`
  (usa `git push --force`; ejecutar con credenciales adecuadas).

## Calidad

Los gates están en `.pos-quality.json`:

| Gate | Comando |
|---|---|
| lint | `npm run lint` |
| test | `npm test` |
| build | `npm run build` |

## Estructura del proyecto

```
src/
  components/   vistas y modales (Hoy, Semana, Plan, Progreso, Cuerpo, Ajustes, timers)
  context/      GymContext (estado global + sync)
  data/         rutinas, ejercicios y valores por defecto
  types/        tipos de dominio (gym.ts)
  utils/        lógica pura + sync/cifrado (con tests)
docs/           requirements, architecture, project-plan, testing-strategy
```
