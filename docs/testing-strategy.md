# Testing Strategy — Kova (IronLog)

## 1. Document information

- Project: Kova / IronLog (`ironlog`)
- Date: 2026-12-22
- Status: In Review

## 2. Scope and risk

- **Critical flows**: cálculo de volumen/PR/1RM/progreso, persistencia y
  migración de estado local, import/export JSON, sincronización por código y
  Netlify Blobs.
- **Main risks**: regresiones en cálculos de entrenamiento, pérdida de datos
  al importar/exportar o sincronizar, exposición de datos en sync sin cifrar.
- **Out of scope (actual)**: tests E2E/UI y tests de la función Netlify.

## 3. Test levels

- **Unit tests**: no existen actualmente; lógica pura candidata en
  `src/utils/calculations.ts` y `src/utils/sync.ts`.
- **Lint**: `oxlint` (`npm run lint`) — exit 0 con 3 warnings React
  (fast-refresh/set-state-in-effect) el 2026-12-22.
- **Build**: `tsc -b && vite build` (`npm run build`) — OK el 2026-12-22
  (534 ms); aviso de chunk >500 kB (897,83 kB / 248,43 kB gzip).
- **E2E/manual**: sin automatizar; validación manual de vistas pendiente.

## 4. Quality gates

Configurados en `.pos-quality.json` y ejecutables con
`./pos project verify ironlog`:

| Gate | Command | Evidence 2026-12-22 |
|---|---|---|
| lint | `npm run lint` | exit 0, 3 warnings |
| build | `npm run build` | exit 0, 534 ms |

Comprobaciones del framework: proyecto registrado, Git, secretos, `.env` no
trackeado, `git diff --check`, documentación mínima.

## 5. Execution

```bash
cd ~/Documentos/GitHub/ironlog
npm run lint
npm run build
cd ~/personal-os-engineering
./pos project verify ironlog
```

- Registrar evidencia (fecha, resultado, commit) en la tarea del framework.
- CI: pendiente (no configurado).

## 6. Test data and environments

- Datos locales de ejemplo/demo en `src/data/defaults.ts` y estado en
  `localStorage` (`ironlog_gym_tracker_v2`).
- Node/npm con `node_modules` instalados en la copia local; no requiere
  backend ni claves externas para lint/build.
- Limitación: sin red de seguridad automática en cálculos ni sync.

## 7. Defects and follow-up

- **Priority**: bloqueante si rompe build o pérdida de datos; alta si altera
  cálculos PR/1RM; media si UI/avisos de lint.
- **Pending coverage**:
  - Tests unitarios de `utils/calculations.ts` y `utils/sync.ts`.
  - Tests de import/export/migración de estado.
  - Prueba controlada de sync Netlify Blobs tras revisión de seguridad.
  - Validación manual UI y CI futuro.
