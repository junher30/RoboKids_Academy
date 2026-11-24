# HU-018 – Vincular estudiantes a un grupo

| Campo | Valor |
|---|---|
| RF asociado | [RF-008](../01-requerimientos/RF.md) |
| RNF relacionados | [RNF-003](../01-requerimientos/RNF.md), [RNF-005](../01-requerimientos/RNF.md) |
| Prioridad MoSCoW | Must (propuesta; esfuerzo sin validar) |
| Estimación | PENDIENTE |
| Responsable | PENDIENTE |
| Sprint/semana | PENDIENTE |
| Estado | Implementado, pendiente de PR |

## Historia
Como **profesor**, quiero **vincular y retirar estudiantes de mis grupos**, para **que accedan a lo que les asigno**.

## Criterios de aceptación

### HU-018-CA-01
**Dado** un grupo propio y un estudiante habilitado, **cuando** lo vincula, incluso dos veces, o lo retira, **entonces** el acceso cambia una sola vez y sus entregas se conservan.
**Prueba vinculada:** [CP-050](../05-pruebas/plan-pruebas.md).

### HU-018-CA-02
**Dado** un correo inexistente, deshabilitado o que no es de estudiante, **cuando** intenta vincularlo, **entonces** el sistema lo rechaza.
**Prueba vinculada:** [CP-051](../05-pruebas/plan-pruebas.md).

## Notas técnicas

- Necesidad y componente: consultar la fila de RF-008 en [trazabilidad.md](../01-requerimientos/trazabilidad.md).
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
