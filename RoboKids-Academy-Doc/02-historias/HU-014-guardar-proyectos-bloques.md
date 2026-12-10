# HU-014 – Guardar proyectos de bloques

| Campo | Valor |
|---|---|
| RF asociado | [RF-042](../01-requerimientos/RF.md) |
| RNF relacionados | [RNF-003](../01-requerimientos/RNF.md), [RNF-015](../01-requerimientos/RNF.md) |
| Prioridad MoSCoW | Should (propuesta; esfuerzo sin validar) |
| Estimación | PENDIENTE |
| Responsable | PENDIENTE |
| Sprint/semana | PENDIENTE |
| Estado | Implementado, pendiente de PR |

## Historia
Como **estudiante**, quiero **guardar y recuperar mis proyectos**, para **continuar después**.

## Criterios de aceptación

### HU-014-CA-01
**Dado** un proyecto propio, **cuando** lo guarda y lo vuelve a abrir, **entonces** recupera los bloques y el reto.
**Prueba vinculada:** [CP-041](../05-pruebas/plan-pruebas.md).

### HU-014-CA-02
**Dado** dos guardados sobre la misma versión, **cuando** ambos llegan al servidor, **entonces** solo se acepta uno y el otro recibe un conflicto.
**Prueba vinculada:** [CP-042](../05-pruebas/plan-pruebas.md).

### HU-014-CA-03
**Dado** un proyecto de otra cuenta, **cuando** intenta abrirlo o guardarlo, **entonces** el sistema lo rechaza.
**Prueba vinculada:** [CP-043](../05-pruebas/plan-pruebas.md).

## Notas técnicas

- Necesidad y componente: consultar la fila de RF-042 en [trazabilidad.md](../01-requerimientos/trazabilidad.md).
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
