# HU-013 – Crear programas con bloques

| Campo | Valor |
|---|---|
| RF asociado | [RF-041](../01-requerimientos/RF.md) |
| RNF relacionados | [RNF-009](../01-requerimientos/RNF.md), [RNF-012](../01-requerimientos/RNF.md) |
| Prioridad MoSCoW | Should (propuesta; esfuerzo sin validar) |
| Estimación | PENDIENTE |
| Responsable | PENDIENTE |
| Sprint/semana | PENDIENTE |
| Estado | Implementado, pendiente de PR |

## Historia
Como **estudiante**, quiero **arrastrar y conectar bloques**, para **construir programas sin escribir código**.

## Criterios de aceptación

### HU-013-CA-01
**Dado** un proyecto propio, **cuando** conecta un bloque debajo de «Al empezar», **entonces** el programa lo incluye y muestra su equivalente en Python, de solo lectura.
**Prueba vinculada:** [CP-039](../05-pruebas/plan-pruebas.md).

### HU-013-CA-02
**Dado** cambios sin guardar, **cuando** intenta salir del editor, **entonces** el sistema le pide confirmación.
**Prueba vinculada:** [CP-040](../05-pruebas/plan-pruebas.md).

## Notas técnicas

- Necesidad y componente: consultar la fila de RF-041 en [trazabilidad.md](../01-requerimientos/trazabilidad.md).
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
