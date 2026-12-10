# Changelog

## [Sin publicar]

### Agregado

- ADR-005 (stack del MVP), plan de pruebas CP-001 a CP-006 y OpenAPI de identidad.
- Implementación de HU-001 y HU-002 en `RoboKids-Academy-api` y `RoboKids-Academy-web`.
- Área de estudiante: kits, avance, armado 3D, programación por bloques y entrega de enlaces (HU-005, 006 y 008 parciales; HU-013 a HU-017).
- Revisión docente, metas, insignias y auditoría (HU-009 a HU-012).
- Grupos, vinculación de estudiantes, asignación de kits y creación de actividades (HU-003, 004, 007 y 018).
- Nota de 1,0 a 5,0 en cada revisión, visible para el estudiante; página «Notas» con el promedio del estudiante y la planilla de cada grupo para el profesor.
- Perfiles de demostración a mitad de año (`profesor.demo@example.test` y `estudiante.demo@example.test`): dos grupos con compañeros, entregas, notas, metas, insignias y avance en los kits.
- Plataforma escolar simulada para las cuentas de demostración (fecha de referencia: 10 de junio): los 24 apartados muestran datos ficticios de estudiante o de profesor, como notas por asignatura y periodo, notas parciales, logros, recomendaciones, fallas, inasistencias, horarios, mensajes, circulares, agenda, tareas, gobierno escolar, boletines imprimibles y reportes. Las demás cuentas siguen viendo el aviso de próxima entrega.
- Rama RoboKids_Academic_2.0: el trabajo más reciente con la identidad original de RoboKids Academy (mascota robot, logo, iconos de la app, título y paleta roja, azul, púrpura, naranja y amarilla). La versión de Tecnischool CEA sigue en su propia rama.
- Administración (fase 1): «Cuentas y permisos» para crear y editar cuentas con clave temporal, otorgar permisos a una persona además de los de su rol, silenciar (entra, pero no envía mensajes) y suspender (no entra y se cierran sus sesiones). El administrador gestiona docentes y estudiantes; el superadministrador también a los administrativos y es el único que otorga permisos de administración.
- «Historial» para el superadministrador: cada cambio de nota (lo registra la base de datos) y cada acción de administración, con quién y cuándo. El de mensajes llega con la fase de comunicación.
- «Cambiar Clave» funciona con datos reales para todas las cuentas y cierra las demás sesiones abiertas.
- «Notas» en el menú de IA y Mecatrónica, y resumen de notas en el inicio del estudiante.

### Cambiado

- Versión Tecnischool CEA: escudo y colores de ceaschool.edu.co (azul marino, azul rey y amarillo), menú lateral azul con «IA y Mecatrónica» (Kits, Horarios, Bloques, Python, Actividades y Logros) y la plataforma escolar como próxima entrega, con sus 24 apartados en categorías, cada uno con ícono y descripción. Escudo de CEA redibujado en vector, también como ícono de la pestaña. En el acceso, el título «CEA» y el águila del colegio en 3D con estilo de ilustración, buzo azul y amarillo y el pulgar arriba; brazos con plumaje en capas, puño dentado en la muñeca y plumas de ala.
- Kits reales Robot Race, Compactor y Crocodrile Bot, con fotos, videos, piezas y guía docente; los kits de ejemplo pasan a borrador.
- Programación por bloques al estilo Scratch: categorías por color, bandera verde, bocadillo, sonidos, esperar, por siempre, detener todo y número al azar.
- Armado 3D al estilo Tinkercad: plano de trabajo, bandeja de piezas con miniaturas, arrastre, cubo de vistas e inspector.
- Horario semanal por sesiones (día, hora y lugar), con validación de cruces y autorización.
- Logo nuevo animado y sin fondo, iconos del sitio y encabezado azul.
- Inicio de sesión: escena 3D con la mascota, que responde al formulario, errores por campo y aviso de mayúsculas.
- Interfaz web: jerarquía, navegación móvil, pestañas del profesor y movimiento con opción reducida.
- Matriz de trazabilidad, RF, modelo de datos, API y arquitectura para RF-001 y RF-002.

### Corregido

- Enlaces de los ADR 001 a 004.
