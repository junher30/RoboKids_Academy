# HU-017 – Registrar el avance de las etapas

| Campo | Valor |
|---|---|
| RF asociado | [RF-032](../01-requerimientos/RF.md) |
| RNF relacionados | [RNF-003](../01-requerimientos/RNF.md) |
| Prioridad MoSCoW | Must (propuesta; esfuerzo sin validar) |
| Estimación | PENDIENTE |
| Responsable | PENDIENTE |
| Sprint/semana | PENDIENTE |
| Estado | Implementado, pendiente de PR |

## Historia
Como **estudiante**, quiero **marcar las etapas completadas**, para **conocer mi avance**.

## Criterios de aceptación

### HU-017-CA-01
**Dado** una etapa publicada, **cuando** la marca, la repite o la desmarca, **entonces** el avance propio queda consistente.
**Prueba vinculada:** [CP-048](../05-pruebas/plan-pruebas.md).

### HU-017-CA-02
**Dado** una etapa no publicada o una cuenta sin rol de estudiante, **cuando** intenta registrar avance, **entonces** el sistema lo rechaza.
**Prueba vinculada:** [CP-049](../05-pruebas/plan-pruebas.md).

## Notas técnicas

- Necesidad y componente: consultar la fila de RF-032 en [trazabilidad.md](../01-requerimientos/trazabilidad.md).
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
