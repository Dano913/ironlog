# Testing Strategy — Kova (IronLog)

## 1. Document information

- Project: Kova / IronLog (`ironlog`)
- Date: 2026-12-22
- Status: In Review

## 2. Scope and risk

- **Critical flows**: cálculo de volumen/PR/1RM/progreso, persistencia y
  migración de estado local, import/export JSON, sincronización por código y
  sync service Personal OS.
- **Main risks**: regresiones en cálculos de entrenamiento, pérdida de datos
  al importar/exportar o sincronizar, exposición de datos en sync sin cifrar.
- **Out of scope (actual)**: tests E2E/UI y tests de integración E2E con el servicio remoto.

## 3. Test levels

- **Unit tests (sync/cifrado)**: `npm test` (`src/utils/syncCrypto.test.ts`, runner nativo de Node 24, 12 tests): pairing v2, prefijos, legacy, rechazos, AES-GCM ida/vuelta, sal/IV únicos, frase incorrecta/manipulación, sobre/legacy y `schemaVersion`. Resultado 2026-12-22: **12 passed (~1.0 s)**.
- **Unit tests (lógica de app)**: pendientes de añadir; candidatos `src/utils/calculations.ts` y funciones de `src/utils/sync.ts` (codificación de códigos, hash y validación con fetch simulado).
- **Lint**: `oxlint` (`npm run lint`) — exit 0 con 3 warnings React
  (fast-refresh/set-state-in-effect) el 2026-12-22.
- **Build**: `tsc -b && vite build` (`npm run build`) — OK el 2026-12-22
  (497 ms); aviso de chunk >500 kB (901,59 kB / 249,65 kB gzip).
- **E2E/manual**: sin automatizar; validación manual de vistas pendiente.

## 4. Quality gates

Configurados en `.pos-quality.json` y ejecutables con
`./pos project verify ironlog`:

| Gate | Command | Evidence 2026-12-22 |
|---|---|---|
| lint | `npm run lint` | exit 0, 3 warnings |
| test | `npm test` | 12 passed, ~1.0 s |
| build | `npm run build` | exit 0, 497 ms |

Comprobaciones del framework: proyecto registrado, Git, secretos, `.env` no
trackeado, `git diff --check`, documentación mínima.

## 5. Execution

```bash
cd ~/Documentos/GitHub/ironlog
npm run lint
npm test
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
  - Tests unitarios de `utils/calculations.ts` y de `utils/sync.ts` (códigos/hash; pairing/cifrado ya cubiertos en `syncCrypto.test.ts`).
  - Tests de import/export/migración de estado.
  - Prueba manual controlada de pairing y migración de datos al servicio Personal OS.
  - Validación manual UI y CI futuro.
