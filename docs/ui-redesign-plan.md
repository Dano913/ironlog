# Plan de Rediseño UI y Cuestionario — Kova (`ironlog`)

- **Fecha**: 2026-12-23
- **Rama**: `redesign/ruby-minimal`
- **Referencia metodológica**: `personal-os-engineering/methodology/ui-prototype-integration.md` y `methodology/default-visual-standards.md`
- **Estado**: Fase 1 + 2 completadas y verificadas (esperando validación visual del usuario antes de Fases 3–6)

---

## 1. Decisiones cerradas (Cuestionario)

| Código | Decisión acordada |
|---|---|
| **A1** | **A — Plano/minimalista estilo Prometeo**: oscuro negro (`#0a0a0a` + grises neutros) y claro **beige** (`#f5f0e6` / stone), sin gradientes ni sombras en tarjetas, bordes de 1px. |
| **A2** | **A (rubí)**: un solo acento principal en **tonos rubí** (sin esmeralda); colores semánticos solo para estados. |
| **A3** | **A**: toggle manual **Oscuro / Claro beige** persistido en `localStorage` (`kova_theme`), oscuro por defecto. |
| **A4** | **A**: mantener **Kova** como marca visible en UI (sin sombra naranja en el icono). |
| **B1** | **B**: **4 pestañas principales** (`Hoy · Plan · Progreso · Ajustes`), integrando `Semana` (Horario y Rutinas) dentro de `Plan` y `Cuerpo` dentro de `Progreso`. |
| **B2** | **A**: `DualTimerBar` compacta y plana por defecto (1 línea con cuenta atrás + pausa/cambio de fase, expandible para editar tiempos) y sin `animate-pulse` constante (`prefers-reduced-motion`). |
| **C1** | **A**: Vista `Hoy` en modo entreno enfocado (tarjetas de ejercicio compactas; notas, vídeo, temporizador del ejercicio y borrar en controles secundarios/plegables). |
| **C2** | **A**: Vista `Plan` con sub-tabs (`Horario y Rutinas · Energía · Músculos · Nutrición`), rutinas sobrias con punto/borde discreto y mapa muscular/comidas legibles en oscuro y claro. |
| **C3** | **A**: Vista `Progreso` con sub-tabs (`Entreno y PRs · Cuerpo`), KPIs `tabular-nums`, gráficas Recharts adaptadas al tema activo (rubí + neutros) e historial plegable. |
| **C4** | **A**: Vista `Ajustes` con Sync Personal OS y Preferencias (incl. selector de tema) visibles y bloques secundarios en `<details>`. |
| **D1** | **A**: Implementar primero **Fase 1 + 2** para validación visual antes de continuar con Fases 3–6. |

---

## 2. Plan por fases

- [x] **Fase 1 — Tokens, tema Oscuro/Claro beige y accesibilidad base**
  - Tokens CSS semánticos en `src/index.css` (oscuro negro + rubí, claro beige + rubí, foco visible, `prefers-reduced-motion`).
  - Utilidad `src/utils/theme.ts` (+ `theme.test.ts`) y script anti-FOUC en `index.html`.
- [x] **Fase 2 — Shell de 4 pestañas, hubs de sub-tabs y `DualTimerBar` compacta**
  - `App.tsx`: sidebar plana + topbar móvil + bottom nav de 4 pestañas (`Hoy · Plan · Progreso · Ajustes`) + toggle de tema Oscuro/Claro beige.
  - `PlanHubView.tsx` (`Horario y Rutinas · Energía · Músculos · Nutrición`) y `ProgressHubView.tsx` (`Entreno y PRs · Cuerpo`).
  - `DualTimerBar.tsx`: barra compacta plana por defecto (1 línea con controles rápidos), expandible para editar tiempos, sin `animate-pulse`.
- [ ] **Fase 3 — Vista `Hoy` enfocada** (`TodayView.tsx`) *(tras validar Fase 1+2)*
- [ ] **Fase 4 — Vista `Plan` y `Horario/Rutinas`** (`WeeklyView.tsx`, `PlanView.tsx`)
- [ ] **Fase 5 — Vista `Progreso` y `Cuerpo`** (`ProgressView.tsx`, `BodyView.tsx` + Recharts tematizado)
- [ ] **Fase 6 — Vista `Ajustes`, limpieza de shims temporales y verificación final** (`SettingsView.tsx`, modales, revisión móvil/escritorio oscuro y claro)
