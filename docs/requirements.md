# Requirements Specification — Kova (IronLog)

## 1. Document information

- Project: Kova / IronLog (`ironlog`)
- Document version: 0.2
- Date: 2026-12-23
- Status: In Review
- Prepared by: OpenCode (TASK-036; actualizado TASK-061)
- Approved by: Pendiente

## 2. Purpose and context

- **Problem**: registrar y analizar entrenamiento de fuerza y medidas corporales
  de forma sencilla desde web/móvil.
- **Users**: uso personal de Daniel.
- **Outcome**: rutinas, sesiones, progreso (PRs/1RM) y medidas consultables,
  con import/export y sincronización cifrada opcional.

## 3. Scope

### Included

- Plan semanal/rutinas (gimnasio y casa) y vistas Hoy, Semana, Plan, Progreso y Cuerpo.
- Registro de sesiones, series, pesos, PRs, 1RM y medidas corporales.
- Temporizadores de entrenamiento/descanso.
- Import/export JSON, ajustes, reset de datos.
- Transferencia local por código (`IRONLOG1:`, gzip+base64) y sincronización en la
  nube cifrada (E2EE) vía **Personal OS Sync Service**.

### Excluded / future

- PWA/service worker (retirado; sin manifest ni service worker).
- Multiusuario y SSO; backend adicional fuera del Personal OS Sync Service.
- Validación manual completa de la UI (pendiente).

## 4. Functional requirements

| ID | Requirement | Priority | Acceptance criteria | Status |
|---|---|---|---|---|
| FR-001 | Plan semanal y rutinas de entrenamiento | Must | Vistas Hoy/Semana/Plan muestran la rutina y permiten registrar sesión | Implementado |
| FR-002 | Registro de series/pesos y cálculo de PRs/1RM/progreso | Must | Cálculos en `utils/calculations.ts` reflejados en Progreso | Implementado; con tests |
| FR-003 | Medidas corporales e historial | Must | Vista Cuerpo registra y muestra evolución | Implementado |
| FR-004 | Temporizadores de ejercicio/descanso | Should | Funcionan en sesión y barra dual | Implementado |
| FR-005 | Import/export JSON y reset | Must | Exporta y restaura estado local | Implementado; con tests de normalización |
| FR-006 | Sincronización por código y nube | Should | Código local gzip/base64 y sync vía Personal OS (AES-GCM, `baseVersion`) | Implementado; revisión de seguridad pendiente |
| FR-007 | Ajustes de usuario y preferencias | Should | Persistencia en `localStorage` | Implementado |

## 5. Non-functional requirements

| ID | Category | Requirement | Verification method |
|---|---|---|---|
| NFR-001 | Maintainability | Lint y build sin errores | `npm run lint`, `npm run build` |
| NFR-002 | Reliability | Datos locales persistentes y exportables; normalización de estado testeada | Tests unitarios (`state`, `calculations`, `sync`, `syncCrypto`) |
| NFR-003 | Security | Sin secretos en Git; sync cifrada AES-GCM 256 + PBKDF2-SHA256; token/clave solo en `sessionStorage`; sin clave en export/código | `pos project verify ironlog`; tests `syncCrypto` |
| NFR-004 | Usability | Uso cómodo en móvil y escritorio | Validación manual pendiente |

## 6. Data requirements

- Entidades: rutinas/plan, ejercicios, sesiones, series/pesos, PRs, medidas
  corporales, ajustes.
- Persistencia: `localStorage` clave `ironlog_gym_tracker_v2`; export JSON.
- Sync nube: payload cifrado (AES-GCM) enviado al Personal OS Sync Service bajo la app
  `ironlog`; control de concurrencia por `baseVersion` (HTTP 409 en conflicto). El token
  de dispositivo y la frase de cifrado viven solo en `sessionStorage`.

## 7. Interfaces and integrations

- UI React con vistas y modales; sin backend propio (solo SPA estática).
- **Personal OS Sync Service** (`pos-sync` v1): `POST /auth/pair`, `GET/PUT /sync/ironlog`;
  Bearer token por dispositivo; accesible por Tailscale.
- Despliegue: Netlify (`netlify.toml`, solo build + redirect SPA) y `publicar.sh`
  (GitHub Pages `gh-pages`, `push --force`; requiere aprobación).

## 8. Acceptance and validation

- Gates: `./pos project verify ironlog` (lint + test + build) en PASS.
- Tests: 48 unitarios (`syncCrypto` 12, `sync` 13, `calculations` 19, `state` 4).
- Evidencia en `docs/testing-strategy.md` y tareas TASK-036/044/050/060/062.
- Validación funcional manual de vistas y sync pendiente.

## 9. Open questions

| ID | Question | Impact | Status |
|---|---|---|---|
| Q-001 | ¿Mantener Netlify Blobs o migrar sync a backend Personal OS? | Medio | Cerrada: migrado a Personal OS Sync Service (TASK-050) |
| Q-002 | ¿Cifrar payload de sync en cliente? | Alto | Cerrada: cifrado E2EE AES-GCM 256 + PBKDF2-SHA256 (TASK-044) |
| Q-003 | ¿Archivar prototipo `scratch/gym-tracker`? | Bajo | Pendiente aprobación |

## 10. Change history

| Version | Date | Change | Approved by |
|---|---|---|---|
| 0.2 | 2026-12-23 | Alineación al estado real post-TASK-050/060/062: sync Personal OS (AES-GCM), gate `test` y 48 tests (TASK-061) | Pendiente |
| 0.1 | 2026-12-22 | Documento inicial (TASK-036) | Pendiente |
