# Project Plan — Kova (IronLog)

## 1. Document information

- Project: Kova / IronLog (`ironlog`)
- Date: 2026-12-23
- Status: In Review
- Source: auditorías `docs/architecture/app-audits/2026-12-22-ejercicio.md` (TASK-028)
  y `docs/architecture/app-audits/2026-12-23-ironlog.md` (TASK-060); tareas
  TASK-036/044/050/060/062.

## 2. Estado actual

- **Repositorio**: `~/Documentos/GitHub/ironlog` (`Dano913/ironlog`), rama de trabajo
  actual (HEAD `7e2a274`), árbol limpio; registrado en `projects.yaml`.
- **Funcionalidad**: rutinas/plan (gimnasio y casa), sesiones, PR/1RM, medidas corporales,
  temporizadores, import/export, transferencia por código y sync cloud cifrado (E2EE) vía
  **Personal OS Sync Service**.
- **Calidad**: `npm run lint` (oxlint, exit 0 con 0 warnings),
  `npm test` (52 tests: `syncCrypto` 9, `sync` 14, `calculations` 19, `state` 4, `timers` 6) y
  `npm run build` (OK, 0 avisos de chunk >500 kB). Gates en `.pos-quality.json` (lint + test + build) y `.github/workflows/ci.yml`.
- **Documentación**: `docs/{requirements,project-plan,architecture,testing-strategy}.md`
  y `README.md` alineados al estado real (TASK-061).
- **Prototipo**: `~/.gemini/antigravity/scratch/gym-tracker` (antiguo) pendiente de
  archivar con aprobación.

## 3. Fases

### Fase A — Estabilización (2026-12-22 / 2026-12-23)

- [x] Auditoría de solo lectura y confirmación de ruta canónica -> `ironlog`.
- [x] Gate `.pos-quality.json` (lint + test + build); `./pos project verify ironlog` PASS.
- [x] Documentación estándar en `docs/` y README real (TASK-061).
- [x] Sync migrado a Personal OS Sync Service con cifrado AES-GCM (TASK-044/050).
- [x] Preservación de `homeSchedule` y arreglo del 409 en auto-push (TASK-060 P0).
- [x] Tests unitarios de `calculations`, `sync` y normalización (TASK-062, 48 tests).
- [ ] Archivar prototipo `scratch/gym-tracker` (con aprobación).

### Fase B — Evolución (completada 2026-12-23)

- [x] Limpiar dependencias huérfanas (`@netlify/*`, `vite-plugin-pwa`), nombre `ironlog` en
  `package.json` y restos de plantilla/PWA (P1 #4).
- [x] Endurecer UX/seguridad del sync: botón Desvincular, `VITE_SYNC_API_BASE`,
  `assertSupportedSchemaVersion` y 0 warnings de oxlint (P1 #5).
- [x] CI GitHub Actions (`.github/workflows/ci.yml`) + endurecer `publicar.sh` (P1 #6).
- [x] Refactor de `GymContext` (<600 líneas) y aislamiento de `TimerContext` con tests (P2 #7).
- [x] Code-splitting de vistas pesadas (`recharts`) <500 kB y limpieza de Gist legacy (P2 #8).
- [ ] Validación manual completa de la UI.

## 4. Próximos pasos

1. Revisión y merge de rama `task/060-cleanup-identity` en `main` (y push con aprobación).
2. Validación manual completa de la UI en navegador/móvil.
3. Decidir archivo/eliminación del prototipo `scratch/gym-tracker`.

## 5. Trazabilidad

- Framework: `docs/architecture/app-audits/2026-12-22-ejercicio.md`,
  `docs/architecture/app-audits/2026-12-23-ironlog.md`,
  TASK-028/036/044/050/060/061/062.
