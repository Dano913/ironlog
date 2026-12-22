# Project Plan — Kova (IronLog)

## 1. Document information

- Project: Kova / IronLog (`ironlog`)
- Date: 2026-12-22
- Status: In Review
- Source: auditoría `docs/architecture/app-audits/2026-12-22-ejercicio.md`
  (TASK-028) + TASK-036.

## 2. Estado actual

- **Repositorio**: `~/Documentos/GitHub/ironlog` (`Dano913/ironlog`, `main`,
  commit `ad7ddf2`), limpio y sincronizado; registrado en `projects.yaml`.
- **Funcionalidad**: rutinas/plan, sesiones, PR/1RM, medidas corporales,
  temporizadores, import/export y sync opcional Netlify Blobs.
- **Calidad**: `npm run lint` (oxlint, exit 0 con 3 warnings) y
  `npm run build` (OK, 534 ms; aviso bundle 897,83 kB / 248,43 kB gzip).
  Sin tests automáticos. Gate en `.pos-quality.json`.
- **Documentación**: `docs/{requirements,project-plan,architecture,testing-strategy}.md`
  añadida; README sigue siendo plantilla Vite (actualización pendiente).
- **Prototipo**: `~/.gemini/antigravity/scratch/gym-tracker` (antiguo,
  `b25bad8`) pendiente de archivar con aprobación.

## 3. Fases

### Fase A — Estabilización (2026-12-22)

- [x] Auditoría de solo lectura y confirmación de ruta canónica -> `ironlog`.
- [x] Gate `.pos-quality.json` con `lint` y `build`; `./pos project verify ironlog` PASS.
- [x] Documentación estándar en `docs/`.
- [x] Verificación real de lint y build.
- [ ] Tests unitarios de `utils/calculations.ts` y `utils/sync.ts`.
- [ ] Revisión/rediseño de seguridad de sync Netlify Blobs.
- [ ] Actualizar README y archivar prototipo scratch (con aprobación).

### Fase B — Evolución (pendiente de decisión)

- Refactor incremental de `GymContext`/vistas con tests previos.
- Evaluar backend Personal OS para sync (cifrado/auth) o cifrado cliente.
- Limpiar dependencias PWA no usadas y revisar `publicar.sh`.
- Validación manual completa de la UI.

## 4. Próximos pasos

1. Añadir Vitest (o tests Node) para cálculos y sync; configurar gate `test`.
2. Diseñar sync segura (cifrado y/o backend propio) dentro de la propuesta
   común de pairing/Gist y sync de apps.
3. Decidir archivo/eliminación del prototipo `scratch/gym-tracker`.

## 5. Trazabilidad

- Framework: `docs/architecture/app-audits/2026-12-22-ejercicio.md`,
  `TASK-028`, `TASK-036`.
