# HU-015 – Ejecutar programas con bloques

| Campo | Valor |
|---|---|
| RF asociado | [RF-043](../01-requerimientos/RF.md) |
| RNF relacionados | [RNF-004](../01-requerimientos/RNF.md), [RNF-009](../01-requerimientos/RNF.md) |
| Prioridad MoSCoW | Should (propuesta; esfuerzo sin validar) |
| Estimación | PENDIENTE |
| Responsable | PENDIENTE |
| Sprint/semana | PENDIENTE |
| Estado | Implementado, pendiente de PR |

## Historia
Como **estudiante**, quiero **ejecutar mi programa y ver moverse al robot**, para **comprobar mis ideas**.

## Criterios de aceptación

### HU-015-CA-01
**Dado** un programa que resuelve el reto, **cuando** lo ejecuta, **entonces** el robot recorre el mapa y se informa el éxito.
**Prueba vinculada:** [CP-044](../05-pruebas/plan-pruebas.md).

### HU-015-CA-02
**Dado** un choque, un ciclo sin fin o un bloque incompatible, **cuando** lo ejecuta, **entonces** la ejecución se detiene con un mensaje comprensible.
**Prueba vinculada:** [CP-045](../05-pruebas/plan-pruebas.md).

## Notas técnicas

- Necesidad y componente: consultar la fila de RF-043 en [trazabilidad.md](../01-requerimientos/trazabilidad.md).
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
