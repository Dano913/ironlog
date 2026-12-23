# Architecture Specification — Kova (IronLog)

## 1. Document information

- Project: Kova / IronLog (`ironlog`)
- Version: 0.2
- Date: 2026-12-23
- Status: In Review
- Author: OpenCode (TASK-036; actualizado TASK-061)
- Approved by: Pendiente

## 2. Overview

- **Frontend**: React 19 + TypeScript ~7 + Vite 8 + Tailwind CSS 4;
  `lucide-react` (iconos) y `recharts` (gráficas). ~10.100 líneas en `src`
  (sin incluir los archivos de test, que suman ~686 líneas más).
- **Estado**: `src/context/GymContext.tsx` (~1.700 líneas) gestiona estado y
  persistencia en `localStorage` (`ironlog_gym_tracker_v2`).
- **Vistas**: `TodayView`, `WeeklyView`, `PlanView`, `ProgressView`,
  `BodyView`, `SettingsView`, `DualTimerBar` y modales de ejercicio.
- **Lógica/datos**: `src/utils/{calculations,sync,syncCrypto,state}.ts`,
  `src/data/{defaults,planData,exerciseMedia}.ts`.
- **Sincronización**: código local gzip+base64 (`IRONLOG1:`) y sync cloud E2EE contra
  **Personal OS Sync Service** (`pos-sync` v1): pairing por código de un solo uso, Bearer
  token en `sessionStorage`, payload cifrado AES-GCM 256 + PBKDF2-SHA256.
- **Despliegue**: Netlify (`netlify.toml`, solo `[build]` + redirect SPA) y GitHub Pages
  (`publicar.sh` a `gh-pages` con `git push --force`; solo con aprobación).
- **PWA**: sin service worker ni manifest (no funcional). `vite-plugin-pwa` y
  `@netlify/*` siguen declaradas sin uso (deuda de dependencias, limpieza en P1).

## 3. Component design

| Component | Responsibility | Inputs/Outputs | Notes |
|---|---|---|---|
| `GymContext` | Estado global, rutinas, sesiones, persistencia y sync | localStorage / estado React | Monolito a dividir; con `normalizeState` extraído |
| Views | UI de entrenamiento, progreso, cuerpo y ajustes | Estado del contexto | Varias >500 líneas |
| `utils/calculations` | Cálculos de volumen, PR/1RM y progreso | Series/pesos | Con tests |
| `utils/state` | Normalización/migración de estado (preserva rutinas custom y `homeSchedule`) | Estado parcial → `GymAppState` | Con tests |
| `utils/sync` | Código local `IRONLOG1:` y orquestación push/pull al servicio | JSON local / Personal OS | Con tests |
| `utils/syncCrypto` | Pairing, cifrado E2EE (AES-GCM/PBKDF2) y cliente HTTP del servicio | `POST /auth/pair`, `GET/PUT /sync/ironlog` | Con tests; conserva código legacy Gist sin uso |

## 4. Data and security

- Persistencia local en navegador (`localStorage`); export/import JSON manual;
  sin PWA (sin service worker ni manifest).
- **Sync Personal OS (Fase 2)**: `POST /auth/pair` con código de un solo uso generado
  en el PC (`pos sync pair --device "..." --scope ironlog`) → Bearer token de dispositivo
  con scopes guardado solo en `sessionStorage`; `GET/PUT /sync/ironlog` versionado
  (`baseVersion` → 409) con payload cifrado.
- **Cifrado E2EE**: AES-GCM 256 + PBKDF2-SHA256 (210 000 iteraciones), sal de 16 bytes e
  IV de 12 bytes aleatorios por operación; sobre `pos-sync` v1 (`schemaVersion: 1`). La
  frase de cifrado vive en `sessionStorage` (la misma en los dispositivos para compartir
  datos). La app no usa GitHub Gist ni funciones serverless de Netlify ni tokens de terceros.
- Servicio backend: `https://cachyos-dano.taildff672.ts.net:11443` (Tailscale, solo
  tailnet); ver `docs/architecture/sync-service.md` del framework.
- Riesgos residuales: token/frase en `sessionStorage` (se pierden al cerrar la pestaña;
  exposición ante XSS mientras siga abierta); `SYNC_API_BASE` hardcodeado; sin botón de
  desvinculación; sin OIDC/MFA ni PostgreSQL todavía (evolución Fase 3/4).

## 5. Quality attributes

| Attribute | Approach | Verification |
|---|---|---|
| Maintainability | Lint oxlint + build TypeScript/Vite | Gates `.pos-quality.json` |
| Reliability | Persistencia local + export JSON + normalización testeada | 48 tests unitarios |
| Security | Cifrado E2EE en cliente + token por dispositivo revocable | Tests `syncCrypto`; revisión pendiente |
| Performance | SPA estática; bundle ~900 kB (avisos >500 kB) | Aviso build |

## 6. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| `SYNC_API_BASE` hardcodeado | Medio | `VITE_SYNC_API_BASE` override (P1) |
| Sin botón de desvinculación; token/frase en `sessionStorage` | Medio | Endurecer UX/seguridad (P1) |
| Monolitos (`GymContext`, vistas) y tick de 500 ms | Medio | Refactor incremental con tests (P2) |
| `publicar.sh` hace force push | Medio | Ejecutar solo con aprobación y verificar remoto |
| Dependencias huérfanas (`@netlify/*`, `vite-plugin-pwa`, assets plantilla) | Bajo | Limpieza en mantenimiento (P1) |

## 7. Change history

| Version | Date | Change | Approved by |
|---|---|---|---|
| 0.2 | 2026-12-23 | Alineación al estado real: sync Personal OS (AES-GCM, sin Netlify Blobs/funciones), gate `test` y 48 tests (TASK-061) | Pendiente |
| 0.1 | 2026-12-22 | Documento inicial (TASK-036) | Pendiente |
