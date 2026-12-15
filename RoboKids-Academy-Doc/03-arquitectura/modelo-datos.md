# Modelo de datos — RoboKids Academy

**Estado:** Propuesto · **Versión documental:** 0.3.0  
**Alcance:** Modelo lógico inicial para RF-001 a RF-050. Las entidades y sus nombres no constituyen migraciones aprobadas.

## 1. Fuente canónica

Los conceptos de negocio definidos en [RF.md](../01-requerimientos/RF.md) se representan en este diccionario y en el ER editable [modelo-er.mmd](../04-diagramas/modelo-er.mmd). Esta es la **fuente de verdad del modelo**; otros archivos lo enlazan, sin mantener copias del diccionario.

> PENDIENTE: definir identificación institucional, política de datos personales, cardinalidades finas, claves compuestas, tipos definitivos y retención. Los identificadores internos se proponen UUID.

## 2. ER inicial

```mermaid
erDiagram
 USUARIO ||--o{ MEMBRESIA_GRUPO : pertenece
 GRUPO ||--o{ MEMBRESIA_GRUPO : contiene
 CURSO ||--o{ GRUPO : organiza
 KIT ||--o{ VERSION_KIT : versiona
 VERSION_KIT ||--o{ ETAPA : comprende
 VERSION_KIT ||--o{ RECURSO : contiene
 VERSION_KIT ||--o{ MATERIAL : enumera
 VERSION_KIT ||--o{ COMPETENCIA_KIT : define
 COMPETENCIA ||--o{ COMPETENCIA_KIT : participa
 GRUPO ||--o{ ASIGNACION : recibe
 VERSION_KIT ||--o{ ASIGNACION : asignada
 ASIGNACION ||--o{ ACTIVIDAD : contiene
 USUARIO ||--o{ ENTREGA : presenta
 ACTIVIDAD ||--o{ ENTREGA : recibe
 ENTREGA ||--o{ EVIDENCIA : adjunta
 ENTREGA ||--o{ EVALUACION : evalua
 USUARIO ||--o{ PROGRESO : registra
 ASIGNACION ||--o{ PROGRESO : registra
 META ||--o{ PROGRESO_META : sigue
 USUARIO ||--o{ PROGRESO_META : alcanza
 META ||--o{ REGLA_RECOMPENSA : concede
 RECOMPENSA ||--o{ REGLA_RECOMPENSA : define
 REGLA_RECOMPENSA ||--o{ ADJUDICACION : genera
 USUARIO ||--o{ ADJUDICACION : recibe
 USUARIO ||--o{ PROYECTO : posee
 PROYECTO ||--o{ VERSION_PROYECTO : versiona
 PROYECTO ||--o{ EJECUCION : ejecuta
 USUARIO ||--o{ EVENTO_AUDITORIA : realiza
```

> PENDIENTE: la asignación individual, autorías y vínculos de actividad a resultados de aprendizaje exigirán tablas puente adicionales en la especificación física.

## 3. Diccionario lógico mínimo

| Entidad | Clave / campos propuestos | Responsabilidad y RF |
|---|---|---|
| `Usuario` | `id`, `nombre`, `email` (opcional si hay código), `codigo` (único), `password_hash`, `estado`, `created_at` | Cuentas y perfiles: RF-001, 003, 005, 006 |
| `Rol`, `Permiso`, `UsuarioRol` | `id`, `codigo`, claves de asociación | RBAC: RF-002 |
| `TokenRecuperacion` | `id`, `usuario_id`, `token_hash`, `expira_at`, `usado_at` | Recuperación: RF-004 |
| `RolPermiso` | `rol_id`, `permiso_id` | Permisos de cada rol: RF-002 |
| `Sesion` | `token_hash`, `usuario_id`, `expira_at` | Sesiones revocables: RF-001 |
| `IntentoAcceso` | `id`, `email`, `ip`, `created_at` | Límite de intentos: RNF-002 |
| `Curso` | `id`, `nombre`, `estado` | Cursos: RF-009 |
| `Grupo` | `id`, `curso_id`, `profesor_id`, `nombre` | Grupos: RF-007, 008 |
| `MembresiaGrupo` | `id`, `grupo_id`, `estudiante_id`, `estado` | Matrícula/vinculación: RF-008 |
| `Kit` | `id`, `codigo`, `titulo`, `categoria`, `nivel`, `estado` | Catálogo, filtros y gestión: RF-011, 012, 020, 049 |
| `VersionKit` | `id`, `kit_id`, `numero`, `estado_publicacion`, `objetivos`, `narrativa` | Contenido y publicación: RF-013, 020, 021, 022 |
| `Etapa` | `id`, `version_kit_id`, `orden`, `tipo`, `contenido` | Saberes previos, fundamentación, construcción, experimentación: RF-013 a 018 |
| `Material` | `id`, `version_kit_id`, `nombre`, `funcion`, `seguridad`, `cantidad` | Componentes y medidas: RF-016 |
| `Recurso` | `id`, `version_kit_id`, `etapa_id?`, `tipo`, `uri`, `visibilidad`, `titulo` | Manuales, documentos, video YouTube, gestión: RF-023, 024, 025 |
| `Competencia` | `id`, `nombre`, `descripcion` | Competencias STEM: RF-019 |
| `ResultadoAprendizaje` | `id`, `codigo`, `descripcion`, `criterio_evidencia` | Resultados de aprendizaje: RF-019 |
| `CompetenciaKit`, `ResultadoKit` | claves de asociación | Kit ↔ competencia/resultado: RF-019 |
| `Asignacion` | `id`, `version_kit_id`, `grupo_id?`, `estudiante_id?`, `profesor_id`, `fecha` | Asignación de experiencias: RF-010 |
| `Actividad` | `id`, `asignacion_id`, `tipo`, `instrucciones`, `fecha_limite`, `estado` | Creación y asignación: RF-026, 027 |
| `ActividadDestinatario` | `id`, `actividad_id`, `grupo_id?`, `estudiante_id?` | Destinatarios por grupo/estudiante: RF-027 |
| `Cuestionario`, `Pregunta`, `Opcion`, `Respuesta` | `id`, claves de relación, `contenido` | Quizzes y respuestas: RF-030 |
| `Entrega` | `id`, `actividad_id`, `estudiante_id`, `estado`, `idempotency_key`, `enviada_at` | Entregas: RF-028, RNF-015 |
| `Evidencia` | `id`, `entrega_id`, `tipo`, `ubicacion_privada_o_url`, `mime` | Adjuntos, fotos, videos/enlaces: RF-028 |
| `Evaluacion` | `id`, `entrega_id`, `profesor_id`, `calificacion?`, `retroalimentacion`, `fecha` | Revisión/calificación: RF-029, 031 |
| `Progreso` | `id`, `estudiante_id`, `asignacion_id`, `etapa_id?`, `estado`, `actualizado_at` | Progreso y reporte: RF-032, 033 |
| `Meta` | `id`, `nombre`, `condicion`, `actividad_id?`, `resultado_id?` | Metas educativas: RF-034 |
| `ProgresoMeta` | `id`, `estudiante_id`, `meta_id`, `estado`, `validada_at`, `evidencia_id?` | Cumplimiento y vistas: RF-035, 038 |
| `Recompensa` | `id`, `tipo`, `nombre`, `puntos_xp?`, `insignia_id?`, `nivel_id?` | Recompensas XP, insignias y niveles: RF-036, 038-040, 050 |
| `ReglaRecompensa` | `id`, `meta_id`, `recompensa_id`, `unica`, `vigencia` | Condiciones de adjudicación: RF-036, 037 |
| `Adjudicacion` | `id`, `regla_id`, `estudiante_id`, `hito_clave`, `idempotency_key`, `otorgada_at` | Otorgamiento no duplicado: RF-036, 037; RNF-013 |
| `Insignia`, `Nivel` | `id`, `codigo`, `criterio` | Insignias y niveles: RF-040, 050 |
| `Proyecto` | `id`, `estudiante_id`, `tipo`, `titulo`, `estado` | Proyectos bloques/Python: RF-041, 042, 044, 046 |
| `VersionProyecto` | `id`, `proyecto_id`, `contenido`, `version`, `lenguaje` | Edición/guardado: RF-042, 046 |
| `Ejecucion` | `id`, `proyecto_id`, `version_id`, `estado`, `salida_limitada`, `iniciada_at`, `terminada_at` | Ejecución controlada: RF-043, 045 |
| `EscenarioSimulacion`, `SimulacionProyecto` | `id`, `tipo`, `configuracion`, `proyecto_id` | Simulación/integración: RF-047, 048 |
| `EventoAuditoria` | `id`, `actor_id`, `accion`, `entidad`, `entidad_id`, `fecha`, `detalle_minimo` | RNF-014 |

## 4. Reglas de integridad y privacidad

- `VersionKit(kit_id, numero)` única; versión publicada es inmutable o requiere nueva versión.
- `MembresiaGrupo(grupo_id, estudiante_id)` única para membresía activa según política.
- `Adjudicacion` con índice único por clave de adjudicación acordada; nunca otorgar XP dos veces por el mismo hito si la regla es única.
- `Entrega` usa clave de idempotencia por estudiante/actividad/operación; política de reenvío por definir.
- Las referencias a archivos deben exigir autorización por solicitud; no guardar archivos binarios en tablas académicas.
- Las calificaciones nunca se infieren directamente de los puntos XP.

> PENDIENTE: aprobar invariantes, normalización, índices, tipos de archivos y soporte para versiones históricas en informes.

## 5. Estado físico

Migraciones de `RoboKids-Academy-api`: `20261124000000_identity`, `20261124010000_learning`, `20261124020000_rewards` y `20261124030000_classroom`.

- `Progreso` se divide en `ProgresoEtapa` y `ProgresoArmado`.
- `VersionKit.armado` guarda los pasos del modelo 3D como JSON.
- Los modelos del Taller 3D se guardan como `Proyecto` de tipo `modelo3d`: piezas con forma, posición, giro, medidas (mm), color y grupo. La API valida formas, límites (±300 mm) y hasta 200 piezas.
- Académico (fase 2): `asignatura`, `periodo` (cerrado congela sus datos), `curso` (con director), `matricula` (un curso por estudiante), `carga` (curso + asignatura + docente + intensidad), `item_evaluacion` (peso 1 a 100), `nota_parcial` (1,0 a 5,0), `logro`, `recomendacion` (parcial o boletín) y `plan_actividad`. La nota del periodo no se guarda: es el promedio ponderado de las actividades calificadas. `historial_nota` registra por disparador tanto las revisiones de Robótica como las notas parciales.
- Mensajería: `mensaje` (remitente, destinatario, asunto, cuerpo, `respuesta_a_id` para el hilo y `leido_at`). Quién puede escribir a quién lo valida la API según el tipo de cuenta (estudiante, docente o administración): solo entre tipos distintos.
- `reconocimiento`: insignia que la administración entrega a un docente (`docente_id`, `otorgado_por`, `tipo`, `motivo` opcional, `fecha`). Las insignias del colegio del estudiante no se guardan: se calculan de sus notas.
- `usuario.clave_cifrada`: copia AES-256-GCM de la clave, solo para que la superadministración la consulte; la llave no está en la base y el acceso usa solo `password_hash`.
- Comunicación: `tarea` (de una carga, con fecha de entrega), `tarea_estudiante` (lectura y enlace entregado), `circular` (numerada por año, con audiencia), `circular_lectura` y `evento_agenda` (sin curso = todo el colegio).
- Asistencia: `falla` (carga, estudiante y fecha; una clase perdida), `excusa` (estudiante y día; pendiente, aceptada o rechazada) y `horario_atencion`. Los días de inasistencia no se guardan: se calculan de las fallas.
- Gobierno escolar: `eleccion` (una por año y cargo; en preparación, abierta o cerrada), `candidato` (con su total de votos), `propuesta` (con avance) y `votante`. El voto es secreto: `votante` no guarda por quién ni cuándo se votó.
- `foto_perfil`: hasta dos por persona, la vigente y la que espera autorización o fue rechazada. La imagen se guarda en la base.
- Horario de clases: `horario_clase` (carga, día 1 = lunes a 6 = sábado, inicio y fin HH:MM). La API impide cruces dentro del curso y clases simultáneas del mismo docente. `grupo.horario`, `propuesta` y `solicitud` (horarios de Robótica) quedan sin uso; los permisos `horarios.proponer` y `horarios.autorizar` se retiraron.
- `Evidencia` todavía no existe: `Entrega.enlace` guarda el enlace.
- `Adjudicacion` es única por regla y estudiante. Una actividad admite una meta; no se puede retirar una validación con meta alcanzada.
- `Actividad.modalidad` solo admite `enlace`. Una versión de kit se asigna una vez por destinatario; el índice `asignacion_destinatario_key` se define en SQL porque Prisma no expresa `NULLS NOT DISTINCT`.
- Faltan cursos, recursos, competencias, cuestionarios, XP y niveles, y los campos de fecha y estado de actividades.
