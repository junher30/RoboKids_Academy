# Changelog

## [Sin publicar]

### Agregado

- Inicio interactivo: el robot reacciona al tocarlo (cabeza, cuerpo o brazos) y las letras se arrastran, se apilan y se empujan. Si se desordenan y vuelven a formar KIDS, el robot celebra. En el celular, inclinarlo hace resbalar las letras y sacudirlo las desordena y desarma al robot, que se vuelve a armar solo; en iPhone se activa con un botón.
- Rama `prueba-de-venta`: sitio de demostración con una cuenta por rol en un colegio ficticio, siempre en segundo periodo. Ver [despliegue-venta.md](despliegue-venta.md).
- Importar estudiantes: la administración sube una lista CSV (nombre, código, curso y correo opcional), revisa los errores y crea todas las cuentas a la vez, con matrícula y una clave distinta para cada uno. Las fichas con los datos de entrada se imprimen por curso; solo la superadministración puede reimprimirlas y queda en el historial.
- Los estudiantes pueden entrar con su código del colegio; el correo es opcional para ellos.
- Matrícula por curso, con mover varios estudiantes o un curso completo. Cuentas por páginas, búsqueda sin tildes y buscador de personas en los mensajes.
- Límite de intentos de entrada por conexión: de 100 a 1000 cada 15 minutos, porque un colegio comparte la misma conexión. Los límites por cuenta no cambian.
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
- Taller 3D en Robótica, aparte del armado 3D de cada kit (que se conserva): construir figuras con formas básicas (caja, cilindro, esfera, cono, pirámide, cuña y aro) sobre un plano de 200 × 200 mm; mover, girar y escalar con manijas o con medidas exactas, agrupar y desagrupar, duplicar, color, deshacer y rehacer, atajos de teclado y descarga en STL. Cada modelo se guarda como proyecto con versiones.
- Académico (fase 2) con datos reales para todas las cuentas: asignaturas, periodos (con cierre y reapertura), cursos con director, matrícula, carga académica, actividades evaluativas con peso, notas parciales, nota del periodo como promedio ponderado, logros, recomendaciones parciales y de boletín, y plan de actividades. El docente solo ve y califica las asignaturas que dicta, en los cursos donde las dicta; el director de curso consulta, sin editar, todas las asignaturas de su curso; el estudiante consulta todas las de su curso; la administración arma la estructura en «Estructura académica» y consulta todas las notas. El historial de notas incluye las notas parciales.
- Insignias propias de RoboKids en «Logros» y en el inicio del estudiante: seis diseños vectoriales (velocidad, energía, invento, código, taller y robot) con escudo biselado, alas de placas y cinta, solo con colores de la paleta. El diseño sale del nombre que escribe el profesor; las metas pendientes muestran el mismo diseño en gris.
- Insignias del colegio en «Logros» y en el inicio del estudiante: catorce diseños con laurel (excelencia, destacado, responsable, superación, constancia y nueve por asignatura). Se calculan de las notas reales de los periodos cerrados; las que faltan explican cómo ganarlas. Solo las ve el estudiante.
- «Reconocimientos»: la administración y la superadministración entregan insignias a los docentes (ocho diseños con estrellas), con un motivo opcional, y las pueden retirar. Desde el menú de Administración o el perfil del docente. El docente las ve en su inicio y en «Logros», y cada entrega o retiro queda en el historial.
- «Mis insignias» pasa al comienzo del inicio del estudiante.
- Submenú en «Logros»: «Mis logros» y «Todas las insignias y cómo ganarlas», con cada insignia, cómo se gana y si ya se tiene. El estudiante ve las suyas; docentes y administración, también los reconocimientos para docentes.
- `npm run credentials`: claves aleatorias para las cuentas de administrador y superadministrador, guardadas solo como hash.
- Horario general de clases por curso (salón), en «Horario de clases»: la administración busca el grado y registra cada clase (asignatura y docente de la carga, día y horas), sin cruces en el curso ni clases simultáneas del mismo docente. El estudiante ve el de su curso; el docente, el de los cursos donde dicta o que dirige, con sus clases resaltadas, y «Mi semana». Reemplaza los horarios de grupo de Robótica: se retiran del menú de Robótica, junto con proponer y autorizar horarios.
- Boletines e informes parciales imprimibles con notas reales, solo para la administración: por curso, periodo y estudiante o todo el curso. Desaparecen del menú de estudiantes y docentes.
- «Credenciales» y «Clave del perfil» en «Cuentas y permisos», solo para la superadministración: ve el correo y la clave de cada cuenta por debajo de su nivel, y puede definir una clave nueva. El acceso sigue verificándose con el hash Argon2id; además se guarda una copia cifrada (AES-256-GCM, llave `CREDENTIALS_KEY` fuera de la base) para consultarla. Cada consulta queda en el historial. Las cuentas existentes guardan su copia la próxima vez que entran.
- Mensajería real en «Bandeja de Entrada» para todas las cuentas: recibidos, enviados, mensajes sin leer, nuevo mensaje y respuesta en el mismo hilo. Regla de comunicación aplicada por la API: el estudiante escribe solo a docentes y administración; el docente, a administración y estudiantes; la administración, a docentes y estudiantes. No hay mensajes entre personas del mismo tipo de cuenta (el superadministrador cuenta como administración). Una cuenta silenciada lee pero no envía, y no se escribe a cuentas deshabilitadas. Las cuentas de demostración traen mensajes de ejemplo en la base.
- Comunicación, asistencia, reportes y gobierno escolar con datos reales para todas las cuentas; se retira la plataforma simulada:
  - Tareas: el docente las envía al curso donde dicta; el estudiante confirma la lectura y entrega un enlace, también tarde; el docente ve quién leyó y entregó.
  - Circulares numeradas por año, para todos, estudiantes o docentes, con confirmación de lectura. Las publica la administración.
  - Agenda: eventos del colegio o de un curso, junto con las fechas de tareas y evaluaciones.
  - Fallas por clase, que registra el docente; excusas por día, que envía el estudiante y revisa el director del curso o la administración. Las fallas salen en el boletín.
  - Horario de atención de cada docente, sin cruces con sus clases.
  - Elecciones de personero, procurador y contralor: candidatos, votación secreta de un voto por estudiante, resultados al cerrar y avance de las propuestas.
  - Reportes, reportes parciales y panel de control con las notas, fallas, tareas y mensajes de la base.
- Foto de perfil para todas las cuentas. La de estudiantes y docentes aparece cuando la administración la autoriza en «Fotos por autorizar».

### Cambiado

- Estudiantes y docentes ya no pueden cambiar su clave; la restablece la administración. «Cambiar Clave» queda solo para la administración.
- «IA y Mecatrónica» pasa a llamarse «Robótica» en menús, textos e identificadores. Notas y Logros salen de su menú: viven en la plataforma escolar (Académico → Notas y Logros), con las notas de los kits y las insignias. Los enlaces viejos `/panel/notas` y `/panel/logros` redirigen allí.
- Los datos académicos de las cuentas de demostración pasan de generarse en el navegador a la base. Los boletines, reportes y el panel de control (aún simulados) leen esas notas de la base.
- Versión Tecnischool CEA: escudo y colores de ceaschool.edu.co (azul marino, azul rey y amarillo), menú lateral azul con «IA y Mecatrónica» (Kits, Horarios, Bloques, Python, Actividades y Logros) y la plataforma escolar como próxima entrega, con sus 24 apartados en categorías, cada uno con ícono y descripción. Escudo de CEA redibujado en vector, también como ícono de la pestaña. En el acceso, el título «CEA» y el águila del colegio en 3D con estilo de ilustración, buzo azul y amarillo y el pulgar arriba; brazos con plumaje en capas, puño dentado en la muñeca y plumas de ala.
- Kits Pinta Bot (Pre-jardín), Ant Bot y Crocodrile Bot (Transición), FAN (Tercero) y Robot Line (Quinto), con cuento, videos, fotos, piezas, armado 3D y guía docente. Reemplazan a Robot Race, Compactor, el Crocodrile Bot anterior y los kits de ejemplo.
- La guía docente de un kit ya no se envía a las cuentas de estudiante.
- Programación por bloques al estilo Scratch: categorías por color, bandera verde, bocadillo, sonidos, esperar, por siempre, detener todo y número al azar.
- Armado 3D al estilo Tinkercad: plano de trabajo, bandeja de piezas con miniaturas, arrastre, cubo de vistas e inspector.
- Horario semanal por sesiones (día, hora y lugar), con validación de cruces y autorización.
- Logo nuevo animado y sin fondo, iconos del sitio y encabezado azul.
- Inicio de sesión: escena 3D con la mascota, que responde al formulario, errores por campo y aviso de mayúsculas.
- Interfaz web: jerarquía, navegación móvil, pestañas del profesor y movimiento con opción reducida.
- Matriz de trazabilidad, RF, modelo de datos, API y arquitectura para RF-001 y RF-002.

### Corregido

- El boletín simulado de la rama 2.0 aún mostraba el escudo y el nombre de CEA; ahora usa el logo de RoboKids Academy.
- En el menú, «Notas» ya no queda marcada al abrir «Notas parciales».
- Enlaces de los ADR 001 a 004.
