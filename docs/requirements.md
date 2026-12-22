# Requirements Specification — Kova (IronLog)

## 1. Document information

- Project: Kova / IronLog (`ironlog`)
- Document version: 0.1
- Date: 2026-12-22
- Status: In Review
- Prepared by: OpenCode (TASK-036, Personal OS Engineering)
- Approved by: Pendiente

## 2. Purpose and context

- **Problem**: registrar y analizar entrenamiento de fuerza y medidas corporales
  de forma sencilla desde web/móvil.
- **Users**: uso personal de Daniel.
- **Outcome**: rutinas, sesiones, progreso (PRs/1RM) y medidas consultables,
  con import/export y sincronización opcional.

## 3. Scope

### Included

- Plan semanal/rutinas y vistas Hoy, Semana, Plan, Progreso y Cuerpo.
- Registro de sesiones, series, pesos, PRs, 1RM y medidas corporales.
- Temporizadores de entrenamiento/descanso.
- Import/export JSON, ajustes, reset de datos.
- Sincronización por código y nube (Netlify Blobs).

### Excluded / future

- PWA/service worker (retirado en `ad7ddf2`; dependencia `vite-plugin-pwa`
  permanece y se revisará).
- Backend propio/Personal OS, multiusuario y SSO.
- Tests automatizados (pendientes de añadir).

## 4. Functional requirements

| ID | Requirement | Priority | Acceptance criteria | Status |
|---|---|---|---|---|
| FR-001 | Plan semanal y rutinas de entrenamiento | Must | Vistas Hoy/Semana/Plan muestran la rutina y permiten registrar sesión | Implementado; verificado por build; UI no validada manualmente |
| FR-002 | Registro de series/pesos y cálculo de PRs/1RM/progreso | Must | Cálculos en `utils/calculations.ts` y reflejados en Progreso | Implementado; sin tests automáticos |
| FR-003 | Medidas corporales e historial | Must | Vista Cuerpo registra y muestra evolución | Implementado; sin tests automáticos |
| FR-004 | Temporizadores de ejercicio/descanso | Should | Funcionan en sesión y barra dual | Implementado; sin tests automáticos |
| FR-005 | Import/export JSON y reset | Must | Exporta y restaura estado local | Implementado; sin tests automáticos |
| FR-006 | Sincronización por código y nube | Should | Código gzip/base64 y sync opcional vía Netlify Blobs | Implementado; revisión de seguridad pendiente |
| FR-007 | Ajustes de usuario y preferencias | Should | Persistencia en `localStorage` | Implementado |

## 5. Non-functional requirements

| ID | Category | Requirement | Verification method |
|---|---|---|---|
| NFR-001 | Maintainability | Lint y build sin errores | `npm run lint`, `npm run build` |
| NFR-002 | Reliability | Datos locales persistentes y exportables | Prueba manual/import-export; tests pendientes |
| NFR-003 | Security | Sin secretos en Git; sync cifrada AES-GCM; clave solo en sesión; sin clave en export/código | `pos project verify ironlog`; tests `syncCrypto` |
| NFR-004 | Usability | Uso cómodo en móvil y escritorio | Validación manual pendiente |

## 6. Data requirements

- Entidades: rutinas/plan, ejercicios, sesiones, series/pesos, PRs, medidas
  corporales, ajustes.
- Persistencia: `localStorage` clave `ironlog_gym_tracker_v2`; export JSON.
- Sync nube: payload en Netlify Blobs identificado por hash SHA-256 de la
  frase clave (no cifrado en reposo; ver riesgos en `docs/architecture.md`).

## 7. Interfaces and integrations

- UI React con vistas y modales; sin backend propio.
- Netlify (`netlify/functions/sync.mts` + `@netlify/blobs`) para sync opcional.
- `publicar.sh` para GitHub Pages (`gh-pages`); requiere aprobación por usar
  `push --force`.

## 8. Acceptance and validation

- Gates: `./pos project verify ironlog` (lint + build) en PASS.
- Evidencia en `docs/testing-strategy.md` y tarea TASK-036.
- Validación funcional manual de vistas y sync pendiente.

## 9. Open questions

| ID | Question | Impact | Status |
|---|---|---|---|
| Q-001 | ¿Mantener Netlify Blobs o migrar sync a backend Personal OS? | Medio | Open |
| Q-002 | ¿Cifrar payload de sync en cliente? | Alto | Open |
| Q-003 | ¿Archivar prototipo `scratch/gym-tracker`? | Bajo | Pendiente aprobación |

## 10. Change history

| Version | Date | Change | Approved by |
|---|---|---|---|
| 0.1 | 2026-12-22 | Documento inicial (TASK-036) | Pendiente |
