# HU-016 – Armar un kit en 3D

| Campo | Valor |
|---|---|
| RF asociado | [RF-017](../01-requerimientos/RF.md) |
| RNF relacionados | [RNF-009](../01-requerimientos/RNF.md), [RNF-010](../01-requerimientos/RNF.md) |
| Prioridad MoSCoW | Must (propuesta; esfuerzo sin validar) |
| Estimación | PENDIENTE |
| Responsable | PENDIENTE |
| Sprint/semana | PENDIENTE |
| Estado | Implementado, pendiente de PR |

## Historia
Como **estudiante**, quiero **armar el kit paso a paso en 3D**, para **prepararme antes del montaje físico**.

## Criterios de aceptación

### HU-016-CA-01
**Dado** un kit con armado, **cuando** coloca la pieza indicada, **entonces** la pieza aparece en su sitio y se conserva el avance propio.
**Prueba vinculada:** [CP-046](../05-pruebas/plan-pruebas.md).

### HU-016-CA-02
**Dado** una pieza incorrecta o un avance imposible, **cuando** intenta registrarlo, **entonces** el sistema lo rechaza y conserva el avance.
**Prueba vinculada:** [CP-047](../05-pruebas/plan-pruebas.md).

## Notas técnicas

- Necesidad y componente: consultar la fila de RF-017 en [trazabilidad.md](../01-requerimientos/trazabilidad.md).
- Las reglas exactas de validación y los contratos de API se definirán en arquitectura y API; no se consideran decisiones aprobadas.
- Las pruebas deberán incluir verificaciones de autorización, especialmente para información de menores cuando aplique.

> PENDIENTE: Confirmar reglas de negocio, diseño de pantallas, responsable, estimación y sprint.

## Definición de Hecho

- [ ] PR aprobado en `develop`, con ID de la historia en el título.
- [ ] Implementación con controles de acceso y manejo de errores necesarios.
- [ ] Prueba ejecutada y aprobada para **cada** criterio de aceptación.
- [ ] Documentación y matriz de trazabilidad actualizadas.
- [ ] RF, RNF, arquitectura, modelo de datos y API revisados cuando tengan impacto.
- [ ] Evidencias vinculadas al PR y seguimiento semanal actualizado.
