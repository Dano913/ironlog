# Architecture Specification — Kova (IronLog)

## 1. Document information

- Project: Kova / IronLog (`ironlog`)
- Version: 0.1
- Date: 2026-12-22
- Status: In Review
- Author: OpenCode (TASK-036)
- Approved by: Pendiente

## 2. Overview

- **Frontend**: React 19 + TypeScript + Vite 8 + Tailwind CSS 4;
  `lucide-react` (iconos) y `recharts` (gráficas). ~9.344 líneas en `src`.
- **Estado**: `src/context/GymContext.tsx` (~1.722 líneas) gestiona estado y
  persistencia en `localStorage` (`ironlog_gym_tracker_v2`).
- **Vistas**: `TodayView`, `WeeklyView`, `PlanView`, `ProgressView`,
  `BodyView`, `SettingsView`, `DualTimerBar` y modales de ejercicio.
- **Lógica/datos**: `src/utils/calculations.ts`, `src/utils/sync.ts`,
  `src/data/{defaults,planData,exerciseMedia}.ts`.
- **Sincronización**: código gzip+base64 en cliente y función serverless
  `netlify/functions/sync.mts` con `@netlify/blobs` (clave `user_<sha256>`).
- **Despliegue**: Netlify (`netlify.toml`) y `publicar.sh` a `gh-pages`
  (usa `git push --force`; solo con aprobación).
- **PWA**: service worker retirado en `ad7ddf2`; `vite-plugin-pwa` sigue en
  dependencias (limpieza pendiente).

## 3. Component design

| Component | Responsibility | Inputs/Outputs | Notes |
|---|---|---|---|
| `GymContext` | Estado global, rutinas, sesiones, persistencia y sync | localStorage / estado React | Monolito a dividir con tests |
| Views | UI de entrenamiento, progreso, cuerpo y ajustes | Estado del contexto | Varias >500 líneas |
| `utils/calculations` | Cálculos de volumen, PR/1RM y progreso | Series/pesos | Lógica pura: candidata a tests |
| `utils/sync` | Codificación/decodificación y sync | JSON local / código o Blob | Revisar seguridad |
| `netlify/functions/sync.mts` | GET/PUT de estado en Blobs | HTTP JSON | Sin auth fuerte ni rate limit |

## 4. Data and security

- Datos de entrenamiento locales en navegador; export JSON manual (sin `syncKey`).
- **Sync nube cifrado (Fase 1 ADR-007, 2026-12-22)**: el payload se cifra en cliente con AES-GCM 256 + PBKDF2-SHA256 (210.000 iteraciones, sobre `pos-sync` v1 con `schemaVersion: 1`) usando la frase normalizada (trim + minúsculas); el servidor solo ve el hash SHA-256 como identificador y el sobre cifrado. `pullCloudSync` acepta blobs legacy en claro y el siguiente push los cifra.
- La clave de sync (`syncKey`) sale de `localStorage` y pasa a `sessionStorage` (`pos_kova_sync_key`), migrando valores previos; tampoco se incluye en el código de sincronización instantánea ni en el export JSON. Al cerrar la pestaña hay que reintroducirla.
- La función Netlify valida sobre cifrado (`pos-sync`) o estado legacy (compatibilidad temporal); sigue sin rate limit/auth fuerte ni control de concurrencia (pendiente de backend Personal OS, Fase 2).

## 5. Quality attributes

| Attribute | Approach | Verification |
|---|---|---|
| Maintainability | Lint oxlint + build TypeScript/Vite | Gates `.pos-quality.json` |
| Reliability | Persistencia local + export JSON | Manual; tests pendientes |
| Security | Revisar sync/cifrado antes de datos sensibles | Revisión pendiente |
| Performance | SPA estática; bundle ~898 kB (248 kB gzip) | Aviso build >500 kB |

## 6. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Sin tests de cálculos/sync | Medio | Añadir Vitest/Node tests en próxima tarea |
| Sync cloud sin cifrado ni auth fuerte | Alto | Rediseño de sync/decidir backend |
| Monolitos (`GymContext`, vistas) | Medio | Refactor incremental con tests |
| `publicar.sh` hace force push | Medio | Ejecutar solo con aprobación y verificar remoto |
| Dependencia PWA sin uso | Bajo | Limpiar en mantenimiento |

## 7. Change history

| Version | Date | Change | Approved by |
|---|---|---|---|
| 0.1 | 2026-12-22 | Documento inicial (TASK-036) | Pendiente |
