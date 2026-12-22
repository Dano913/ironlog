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

- Datos de entrenamiento locales en navegador; export JSON manual.
- Sync nube: el `syncKey` se elimina del payload, pero el hash SHA-256 de la
  frase actúa como identificador; el contenido no se cifra en reposo. Cualquiera
  con la frase puede leer/escribir el blob.
- Sin secretos en Git; `localStorage` y Netlify Blobs no entran en
  `backup-nucleo` (respaldo = export JSON/GitHub).
- Sin autenticación fuerte, versionado de esquema ni control de concurrencia
  en la función de sync.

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
