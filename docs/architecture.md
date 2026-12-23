# Architecture Specification — Kova (IronLog)

## 1. Document information

- Project: Kova / IronLog (`ironlog`)
- Version: 0.3
- Date: 2026-12-23
- Status: In Review
- Author: OpenCode / Antigravity (TASK-036; actualizado TASK-060/061)
- Approved by: Pendiente

## 2. Overview

- **Frontend**: React 19 + TypeScript ~7 + Vite 8 + Tailwind CSS 4;
  `lucide-react` (iconos) y `recharts` (gráficas, cargado en *lazy chunks* junto a vistas secundarias).
- **Estado**: descompuesto en `src/context/GymContext.tsx` (<600 líneas, estado de dominio y persistencia en `localStorage` `ironlog_gym_tracker_v2`), `src/context/TimerContext.tsx` (temporizadores duales aislados con tick de 500 ms), `src/context/useCloudSync.ts` (sync cloud) y `src/utils/{gymMutations,timers,state}.ts`.
- **Vistas**: `TodayView` (entrada) + vistas cargadas bajo demanda (`WeeklyView`, `PlanView`, `ProgressView`, `BodyView`, `SettingsView`), `DualTimerBar` y modales de ejercicio.
- **Lógica/datos**: `src/utils/{calculations,sync,syncCrypto,state,timers,gymMutations}.ts`,
  `src/data/{defaults,planData,exerciseMedia}.ts`.
- **Sincronización**: código local gzip+base64 (`IRONLOG1:`) y sync cloud E2EE contra
  **Personal OS Sync Service** (`pos-sync` v1): pairing por código de un solo uso, Bearer
  token y frase en `sessionStorage`, botón de desvinculación, override `VITE_SYNC_API_BASE` y payload cifrado AES-GCM 256 + PBKDF2-SHA256.
- **Despliegue / CI**: GitHub Actions (`.github/workflows/ci.yml`: lint + test + build), Netlify (`netlify.toml`, solo `[build]` + redirect SPA) y GitHub Pages (`publicar.sh` valida lint + test + build y usa el remoto `origin`; solo con aprobación).
- **PWA**: sin service worker ni manifest (sin dependencias ni textos offline engañosos).

## 3. Component design

| Component | Responsibility | Inputs/Outputs | Notes |
|---|---|---|---|
| `GymContext` + `useGym` | Estado global de dominio, rutinas, sesiones y persistencia | localStorage / estado React | <600 líneas; mutaciones en `utils/gymMutations.ts` |
| `TimerContext` + `useTimers` | Temporizadores duales (entreno y ejercicio) con tick aislado de 500 ms | Estado de timers / callbacks de commit | Aislado para no re-renderizar vistas sin timers |
| `useCloudSync` | Orquestación de sync manual/automático y desvinculación | `sessionStorage` / Personal OS | Sin duplicidad de claves de sesión |
| Views | UI de entrenamiento, progreso, cuerpo y ajustes | Estado del contexto | Vistas secundarias y `recharts` en *lazy chunks* |
| `utils/calculations` | Cálculos de volumen, PR/1RM y progreso | Series/pesos | Con tests |
| `utils/timers` | Lógica pura de cuenta atrás, fases set/rest y límites | Timestamps / estados | Con tests |
| `utils/state` | Normalización/migración de estado (preserva rutinas custom y `homeSchedule`) | Estado parcial → `GymAppState` | Con tests |
| `utils/sync` | Código local `IRONLOG1:` (valida `schemaVersion`) y push/pull al servicio | JSON local / Personal OS | Con tests |
| `utils/syncCrypto` | Pairing, cifrado E2EE (AES-GCM/PBKDF2), `resolveSyncApiBase` y cliente HTTP | `POST /auth/pair`, `GET/PUT /sync/ironlog` | Con tests; código legacy Gist retirado |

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
- Servicio backend: `https://cachyos-dano.taildff672.ts.net:11443` por defecto (sobrescribible con `VITE_SYNC_API_BASE`; Tailscale, solo
  tailnet); ver `docs/architecture/sync-service.md` del framework.
- Riesgos residuales: token/frase en `sessionStorage` (se pierden al cerrar la pestaña;
  exposición ante XSS mientras siga abierta); sin OIDC/MFA ni PostgreSQL todavía (evolución Fase 3/4).

## 5. Quality attributes

| Attribute | Approach | Verification |
|---|---|---|
| Maintainability | Lint oxlint (0 warnings) + build TypeScript/Vite + CI GitHub Actions | Gates `.pos-quality.json` |
| Reliability | Persistencia local + export/import JSON validado + normalización y timers testeados | 52 tests unitarios |
| Security | Cifrado E2EE en cliente + token revocable + botón Desvincular + `assertSupportedSchemaVersion` | Tests `syncCrypto` y `sync` |
| Performance | SPA estática con code-splitting de vistas y `recharts`; entrada ~357 kB (0 avisos >500 kB) | Build Vite sin avisos |

## 6. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Token/frase en `sessionStorage` ante XSS mientras la pestaña siga abierta | Medio | Botón de desvinculación + expiración de pestaña |
| Vistas individuales aún extensas (>500 líneas) | Bajo | Refactor incremental opcional |
| `publicar.sh` hace force push a `gh-pages` | Medio | Ejecuta lint+test+build previos, usa remoto `origin` y requiere aprobación |

## 7. Change history

| Version | Date | Change | Approved by |
|---|---|---|---|
| 0.3 | 2026-12-23 | Cierre P1/P2: limpieza deps/PWA, `VITE_SYNC_API_BASE`, botón Desvincular, 0 warnings oxlint, CI, descomposición `GymContext`/`TimerContext` y code-splitting <500 kB (TASK-060) | Pendiente |
| 0.2 | 2026-12-23 | Alineación al estado real: sync Personal OS (AES-GCM, sin Netlify Blobs/funciones), gate `test` y 48 tests (TASK-061) | Pendiente |
| 0.1 | 2026-12-22 | Documento inicial (TASK-036) | Pendiente |
