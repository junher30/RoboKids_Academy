# Plan de pruebas — RoboKids Academy

**Estado:** Incompleto · **Versión documental:** 0.1.0

Incluye los casos de HU-001 a HU-018. Los marcados «No implementado» o «No ejecutado» siguen abiertos.

Automatización: `RoboKids-Academy-api/tests/`, contra PostgreSQL real, y `RoboKids-Academy-web/tests/`. «Manual» indica verificación en navegador.

| CP | Criterio | Preparación | Acción | Resultado esperado |
|---|---|---|---|---|
| CP-001 | HU-001-CA-01 | Cuenta habilitada | Iniciar sesión y consultar `/v1/me` | 200; sesión asociada con la cuenta; cookie HttpOnly y SameSite |
| CP-002 | HU-001-CA-02 | Cuenta existente y correo inexistente | Iniciar sesión con datos incorrectos | 401 con respuesta idéntica en ambos casos |
| CP-003 | HU-001-CA-03 | Cuenta deshabilitada | Iniciar sesión con contraseña correcta | 401; ninguna sesión creada. Una sesión previa deja de ser válida |
| CP-004 | HU-002-CA-01 | Sesión de estudiante | Consultar actividades y crear un grupo como docente | 403; datos sin cambios |
| CP-005 | HU-002-CA-02 | Profesor con grupo propio | Consultar las actividades | 200; solo actividades de ese grupo |
| CP-006 | HU-002-CA-03 | Profesor ajeno; visitante sin sesión | Acceder directamente a la API | 403 y 401, respectivamente |
| CP-007 | HU-003-CA-01 | Profesor | Crear un grupo | 201; aparece en su panel |
| CP-008 | HU-003-CA-02 | Nombre vacío o largo | Crear | 400 y mensaje; no se crea |
| CP-009 | HU-003-CA-03 | Grupo ajeno | Leer y modificar | 403 |
| CP-010 | HU-004-CA-01 | Kit publicado | Asignar, también a la vez | Una asignación, visible al estudiante |
| CP-011 | HU-004-CA-02 | Kit en borrador | Asignar | 400 con el motivo |
| CP-012 | HU-004-CA-03 | Grupo ajeno | Asignar | 403 |
| CP-013 | HU-005-CA-01 | Kit publicado | Abrir el catálogo | Título y marcador visual |
| CP-014 | HU-005-CA-02 | Kit en borrador | Consultar catálogo y versión | No aparece; 404 |
| CP-015 | HU-005-CA-03 | Sin kits | Abrir el catálogo | Estado vacío. **No ejecutado** |
| CP-016 | HU-006-CA-01 | Etapas creadas fuera de orden | Consultar el kit | Orden correcto |
| CP-017 | HU-006-CA-02 | Etapa publicada | Seleccionarla | Contenido e identificador |
| CP-018 | HU-006-CA-03 | Kit incompleto | Publicarlo | Bloqueo. **No implementado en la API nueva** |
| CP-019 | HU-007-CA-01 | Kit asignado | Crear actividad | 201; vinculada al kit |
| CP-020 | HU-007-CA-02 | Faltan datos | Crear | 400; no se crea |
| CP-021 | HU-007-CA-03 | Estudiante | Crear por API | 403 |
| CP-022 | HU-008-CA-01 | Actividad de archivo | Entregar archivo | **No implementado en la API nueva** |
| CP-023 | HU-008-CA-02 | Actividad asignada | Entregar enlace, incluso simultáneamente | Una sola entrega |
| CP-024 | HU-008-CA-03 | Enlace no admitido | Entregar | 400 y explicación |
| CP-025 | HU-008-CA-04 | Actividad de otro estudiante | Entregar | 403 |
| CP-026 | HU-009-CA-01 | Entrega del grupo propio | Consultar el grupo | Evidencia visible |
| CP-027 | HU-009-CA-02 | Entrega del grupo propio | Guardar retroalimentación | Asociada a entrega y profesor |
| CP-028 | HU-009-CA-03 | Entrega de grupo ajeno | Leer y evaluar | 403 |
| CP-029 | HU-010-CA-01 | Actividad propia | Definir meta dos veces a la vez | 201 y 409 |
| CP-030 | HU-010-CA-02 | Meta sin condición | Activarla | 400; no se crea |
| CP-031 | HU-010-CA-03 | Estudiante o profesor ajeno | Definir meta | 403 |
| CP-032 | HU-011-CA-01 | Entrega sin validar | Consultar metas | Pendiente |
| CP-033 | HU-011-CA-02 | Meta y entrega | Validar | Meta alcanzada |
| CP-034 | HU-011-CA-03 | Meta alcanzada | Repetir la validación | Un solo cumplimiento |
| CP-035 | HU-012-CA-01 | Meta con insignia | Validar | Insignia del estudiante |
| CP-036 | HU-012-CA-02 | Meta pendiente | Consultar recompensas | Sin insignia |
| CP-037 | HU-012-CA-03 | Insignia otorgada | Diez validaciones simultáneas | Una sola adjudicación |
| CP-038 | HU-012-CA-04 | Insignia otorgada | Consultar «Mis logros» | Insignia propia visible |
| CP-039 | HU-013-CA-01 | Proyecto propio | Arrastrar «avanzar» bajo el inicio | Python equivalente (manual) |
| CP-040 | HU-013-CA-02 | Cambios sin guardar | Cambiar de sección | Se pide confirmación (manual) |
| CP-041 | HU-014-CA-01 | Proyecto propio | Guardar y reabrir | Contenido recuperado (API y manual) |
| CP-042 | HU-014-CA-02 | Dos guardados simultáneos | Enviar la misma versión | 200 y 409 |
| CP-043 | HU-014-CA-03 | Proyecto ajeno | Abrir y guardar | 404 |
| CP-044 | HU-015-CA-01 | Solución de cada reto | Ejecutar | Éxito |
| CP-045 | HU-015-CA-02 | Choque, ciclo, recursión o bloque desconocido | Ejecutar | Se detiene con mensaje |
| CP-046 | HU-016-CA-01 | Kit con armado | Colocar piezas y reabrir | Avance conservado (API y manual) |
| CP-047 | HU-016-CA-02 | Pieza errónea o avance imposible | Registrar | Mensaje en la web; 400 en la API |
| CP-048 | HU-017-CA-01 | Etapa publicada | Marcar dos veces y desmarcar | Avance consistente y propio |
| CP-049 | HU-017-CA-02 | Borrador o profesor | Marcar | 404 y 403 |
| CP-050 | HU-018-CA-01 | Estudiante habilitado | Vincular dos veces y retirar | Acceso correcto; entregas conservadas |
| CP-051 | HU-018-CA-02 | Correo no válido para el grupo | Vincular | 404 |

## Verificaciones de RNF asociadas

- RNF-001: la contraseña se almacena como Argon2id.
- RNF-013: crear una meta y validar entregas a la vez no pierde ni duplica logros.
- RNF-014: cada adjudicación deja un evento de auditoría.
- RNF-002: los fallos sucesivos y simultáneos quedan limitados.

> PENDIENTE: aprobar los umbrales de RNF-001 y RNF-002; los valores del código son provisionales y configurables cuando procede.
