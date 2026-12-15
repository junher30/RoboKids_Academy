# RoboKids Academy 2.0: estado actual y cómo funciona

Fecha de corte: 15 de diciembre de 2026 · Rama: `RoboKids_Academic_2.0`.

## 1. Qué es

Una plataforma con dos partes en la misma aplicación:

- **Robótica**: kits de aula con armado 3D, programación por bloques y en Python, un Taller 3D para modelar figuras y actividades que el docente revisa y califica.
- **Plataforma escolar**: lo académico del colegio (notas, logros, recomendaciones, plan), mensajería, tareas, circulares, asistencia, reportes y gobierno escolar.

Además, un área de **Administración** para cuentas, permisos, estructura académica, horarios e historial.

## 2. Arquitectura

| Parte | Tecnología | Carpeta | Puerto local |
|---|---|---|---|
| API | NestJS + Prisma 7 sobre PostgreSQL | `RoboKids-Academy-api` | 3101 |
| Web | Next.js 16 (React) | `RoboKids-Academy-web` | 3100 |
| Base de datos | PostgreSQL embebido para desarrollo | `RoboKids-Academy-api/.pgdata` | 55432 |
| Documentación | Markdown | `RoboKids-Academy-Doc` | — |

- La web llama a la API en `/v1/...`; la sesión va en una cookie (`rk_session`) y la API la valida en cada solicitud.
- **Toda regla de acceso vive en la API.** La web solo oculta lo que no corresponde; si alguien fuerza una llamada, la API la rechaza.
- Las migraciones son SQL en `prisma/migrations`, en orden: identidad, aprendizaje, recompensas, aula, horarios, contenido de kits, notas, administración, académico, mensajes, horario de clases, claves cifradas, reconocimientos y vida escolar.

## 3. Roles y permisos

Hay cuatro roles. Cada rol trae permisos, y la administración puede otorgar permisos extra a una persona.

| Permiso | Estudiante | Docente | Administrador | Superadministrador |
|---|:-:|:-:|:-:|:-:|
| Usar kits, bloques, Python, Taller 3D y actividades | ✔ | | | |
| Crear grupos, revisar entregas, poner notas de Robótica, metas e insignias | | ✔ | | |
| Consultar sus notas escolares | ✔ | | | |
| Calificar sus asignaturas escolares | | ✔ | | |
| Armar la estructura académica | | | ✔ | ✔ |
| Ver el horario de clases de sus cursos | ✔ | ✔ | ✔ | ✔ |
| Registrar horarios de clase e imprimir boletines | | | ✔ | ✔ |
| Entregar y retirar reconocimientos a docentes | | | ✔ | ✔ |
| Publicar circulares, administrar elecciones | | | ✔ | ✔ |
| Autorizar fotos de perfil de cuentas por debajo de su nivel | | | ✔ | ✔ |
| Ver las credenciales (correo y clave) y definir la clave de un perfil | | | | ✔ |
| Ver, crear, editar, silenciar y suspender cuentas; otorgar permisos | | | ✔ | ✔ |
| Ver el historial de notas y acciones | | | | ✔ |

**Jerarquía de gestión de cuentas:** solo se gestiona a quien está por debajo. El administrador gestiona docentes y estudiantes; el superadministrador además gestiona administradores y es el único que otorga permisos administrativos. Nadie se gestiona a sí mismo.

## 4. Robótica

| Apartado | Cómo funciona |
|---|---|
| **Kits** | Catálogo de proyectos de aula (por ejemplo «Robot Line»). Cada kit tiene etapas, materiales, objetivos y guía docente. El avance por etapa se guarda. |
| **Armado 3D del kit** | En `/panel/kits/:id/armado`: el estudiante arma el robot pieza por pieza sobre una escena 3D siguiendo las instrucciones; el avance queda guardado. Botones «Abrir armado 3D» y «Practicar en el armado 3D». |
| **Bloques** | Programación por bloques con escenario y retos; los proyectos se guardan con versiones. |
| **Python** | Lecciones y editor de Python con intérprete en el navegador. |
| **Taller 3D** | Modelado libre estilo Tinkercad: caja, cilindro, esfera, cono, pirámide, cuña y aro sobre un plano de 200 × 200 mm. Mover, girar y escalar con manijas o medidas exactas; agrupar, duplicar, color, deshacer/rehacer, atajos y descarga en STL. Se guarda como proyecto `modelo3d` (máx. 200 piezas, ±300 mm). |
| **Actividades** | El docente asigna un kit a un grupo y crea actividades; el estudiante entrega un enlace; el docente revisa, retroalimenta y pone nota de 1,0 a 5,0. Las metas cumplidas otorgan insignias. |

## 5. Plataforma escolar

### 5.1 Académico (datos reales)

Apartados: Notas, Notas parciales, Logros, Recomendaciones del boletín, Recomendaciones parciales y Plan de actividad académica.

**Cómo se arma (lo hace la administración en «Estructura académica»):**

1. **Asignaturas** (Matemáticas, Lenguaje…).
2. **Periodos** del año, con fechas. Un periodo se puede **cerrar** (congela notas) y solo la administración lo **reabre**.
3. **Cursos o grados** (por ejemplo «3.° A»), cada uno con su **director de curso**.
4. **Matrícula**: qué estudiantes están en cada curso (un estudiante, un curso).
5. **Carga académica**: curso + asignatura + docente + intensidad horaria. Esto es lo que define **qué clase da cada profesor y en qué grado**.

**Quién ve y edita qué:**

| Quién | Ve | Edita |
|---|---|---|
| Estudiante | Todas las asignaturas de su curso | Nada |
| Docente | Solo las asignaturas que dicta, en los cursos donde las dicta | Esas mismas |
| Director de curso | Todas las asignaturas de su curso | Solo las que él dicta |
| Administración | Todo | La estructura; no califica |

**Cómo califica el docente:** en su planilla crea actividades evaluativas con un peso (1 a 100), pone notas de 1,0 a 5,0 por estudiante y escribe logros, recomendaciones (parcial y de boletín) y el plan de actividades del periodo.

**Nota del periodo:** no se guarda; se calcula siempre como el promedio ponderado de las actividades calificadas, a un decimal. Así nunca queda desalineada.

**Historial:** la base de datos registra cada cambio de nota (de Robótica y escolar) con quién, cuándo, valor anterior y nuevo. Lo consulta el superadministrador.

Si la administración necesita corregir una nota de un periodo cerrado, lo reabre y la corrige el docente: cada cambio tiene un responsable claro.

### 5.2 Mensajería (datos reales)

«Bandeja de Entrada», para todas las cuentas: recibidos, enviados, contador de sin leer, nuevo mensaje y respuesta en el mismo hilo.

**Regla de comunicación (la aplica la API):**

| Cuenta | Puede escribir a |
|---|---|
| Estudiante | Docentes y administración |
| Docente | Administración y estudiantes |
| Administración (incluye superadministrador) | Docentes y estudiantes |

- No hay mensajes entre personas del mismo tipo (estudiante–estudiante, docente–docente, administrativo–administrativo).
- Solo quien envía y quien recibe ven un mensaje.
- Una cuenta **silenciada** lee, pero no envía. No se escribe a cuentas deshabilitadas.

### 5.3 Horario de clases (datos reales)

Un horario general por curso (salón). Cada clase es una asignatura de la carga académica del curso, así que ya sabe su docente.

| Quién | Qué ve | Qué hace |
|---|---|---|
| Administración | Busca cualquier grado y ve su horario | Agrega y quita clases (día, hora de inicio y fin) |
| Docente | El horario de los cursos donde dicta o que dirige, con sus clases resaltadas, y «Mi semana» con todas sus clases | Solo consulta |
| Estudiante | El horario de su curso | Solo consulta |

La API no permite dos clases a la misma hora en un curso ni que un docente tenga dos clases a la vez en cursos distintos. Al registrar se ve cuántas clases lleva cada asignatura frente a su intensidad horaria. Los horarios de grupo de Robótica ya no se usan.

### 5.4 Boletines e informes parciales (datos reales, solo administración)

La administración elige curso, periodo y un estudiante o todo el curso, y los imprime (uno por página). El boletín muestra nota, desempeño, logros y recomendación de boletín por asignatura; el informe parcial, actividades calificadas, nota parcial y recomendación parcial. Estudiantes y docentes no ven estos apartados. El boletín incluye las fallas.

### 5.5 Otros apartados reales

- **Cambiar Clave**: solo la administración y la superadministración; cierra las demás sesiones abiertas. Estudiantes y docentes no cambian su clave: la restablece la administración.

### 5.6 Comunicación (datos reales)

| Apartado | Estudiante | Docente | Administración |
|---|---|---|---|
| **Enviar tareas** | Entrega un enlace y lo puede corregir; después de la fecha queda como «tarde» | Envía tareas a los cursos donde dicta y ve las entregas; puede borrar las que no tienen entregas | Consulta |
| **Control de lectura** | Marca como leída | Ve quién falta por leer las suyas | Ve todas |
| **Circulares** | Lee y confirma | Lee y confirma | Publica, retira y ve quién falta |
| **Agenda virtual** | Consulta | Anota eventos en los cursos donde dicta o que dirige | Anota para todo el colegio o un curso |

La agenda suma sola las fechas de entrega de las tareas y las evaluaciones con fecha. «Panel de control» resume lo de cada tipo de cuenta.

### 5.7 Asistencia (datos reales)

- Una **falla** es una clase perdida. La registra el docente de la asignatura, hasta el día de hoy y solo si el periodo no está cerrado.
- Una **inasistencia** es un día con al menos una falla. El estudiante envía el motivo y lo acepta o rechaza el director del curso o la administración.
- El director y la administración ven todas las fallas del curso; otro docente, solo las de sus asignaturas.
- El boletín muestra las fallas del periodo por asignatura, con o sin excusa.
- **Horario de atención**: cada docente registra el suyo; la administración, el de cualquiera.

### 5.8 Gobierno escolar (datos reales)

La administración prepara la elección del año, agrega candidatos y propuestas, y abre y cierra la votación. El estado solo avanza: una votación cerrada no se reabre. Vota cada estudiante matriculado, una vez. El voto es secreto: se guarda quién votó y, aparte, cuántos votos tiene cada candidato. Los resultados se ven al cerrar, también para la administración. Después se registra el avance de las propuestas de quien ganó.

### 5.9 Reportes (datos reales)

Comparación de promedios entre periodos, fallas y asignaturas por reforzar (por debajo de 3,5, valor de ejemplo que cada colegio debe definir). El estudiante ve lo suyo; el docente, sus asignaturas o todo el curso que dirige; la administración, cualquier curso.

### 5.10 Foto de perfil

Todas las cuentas pueden subir una foto (JPG, PNG o WebP); el navegador la recorta y la reduce a 320 px, sin metadatos. La de la administración queda de inmediato. La de estudiantes y docentes espera en «Fotos por autorizar»; mientras tanto sigue la anterior. Un estudiante no puede ver la foto de otro estudiante.

## 6. Administración

| Apartado | Para qué |
|---|---|
| **Importar estudiantes** | Lista CSV con nombre, código, curso y correo opcional. Primero una revisión con los errores; nada se crea hasta confirmar, y es todo o nada. Los códigos que ya existen se omiten, así la misma lista sirve con estudiantes nuevos. Cada cuenta recibe una clave como `robot-luna-482`. Al final se imprimen fichas por curso. Límite: 2.000 por lista. |
| **Cuentas y permisos** | Crear cuentas con clave temporal, editar, asignar rol, otorgar permisos extra, silenciar y suspender (cierra sus sesiones), restablecer la clave. La superadministración además ve las credenciales (correo y clave) de cada cuenta por debajo de su nivel y puede definir una clave nueva; cada consulta queda en el historial. |
| **Estructura académica** | Asignaturas, periodos (cerrar/reabrir), cursos con director, matrícula y carga académica. |
| **Horarios de clase** | Buscar un grado y registrar su horario. |
| **Fotos por autorizar** | Autorizar o rechazar las fotos de perfil de estudiantes y docentes. |
| **Historial** | Solo superadministrador: cambios de nota y acciones administrativas (crear, editar, silenciar, cerrar y reabrir periodos…). |

## 7. Seguridad

- El inicio de sesión verifica la contraseña con su hash **Argon2id**.
- Para que la superadministración pueda consultarlas, cada contraseña tiene además una **copia cifrada** (AES-256-GCM). La llave va en `CREDENTIALS_KEY` (en desarrollo se crea sola en `RoboKids-Academy-api/.llave-credenciales-local`, ignorada por git) y nunca en la base: quien robe solo la base no puede leerlas. Si la llave se pierde, las copias dejan de poder leerse y hay que definir claves nuevas. Las cuentas que existían antes guardan su copia la próxima vez que entran.
- Las contraseñas nunca van en el código ni en los registros.
- Sesiones con token aleatorio; en la base solo se guarda su hash.
- Límite de intentos de inicio de sesión por cuenta, por IP y por la pareja cuenta+IP.
- `npm run credentials` genera claves aleatorias para administrador y superadministrador y las escribe en `RoboKids-Academy-api/.credenciales-locales.txt` (solo legible por tu usuario, ignorado por git). En consola solo se muestran los correos.
- Las cuentas ficticias no se crean en producción.

## 8. Cómo ponerlo en marcha

Desde `RoboKids-Academy-api` (cada proceso en su propia terminal):

```bash
npm run db
```
```bash
npm run build && npm run migrate
```
```bash
npm run seed
```
```bash
npm run credentials
```
```bash
npm start
```

Desde `RoboKids-Academy-web`:

```bash
npm run dev
```

`npm run seed` necesita `SEED_PASSWORD` en `.env` y no duplica datos si se ejecuta de nuevo. Como restablece la clave de las cuentas de administración, ejecuta siempre después `npm run credentials`.

## 9. Cuentas de prueba

| Cuenta | Rol | Clave |
|---|---|---|
| `admin@example.test` | Administrador | En `.credenciales-locales.txt` |
| `superadmin@example.test` | Superadministrador | En `.credenciales-locales.txt` |
| `estudiante.demo@example.test` | Estudiante (Sofía Herrera, 3.° A) | `SEED_PASSWORD` |
| `profesor.demo@example.test` | Docente (Carlos Ramírez, director de 3.° A) | `SEED_PASSWORD` |
| `docente@example.test`, `otro@example.test` | Docentes | `SEED_PASSWORD` |
| `estudiante@example.test` | Estudiante | `SEED_PASSWORD` |

Las cuentas de demostración traen un curso 3.° A con 10 asignaturas y sus docentes, 4 periodos (el primero cerrado, el segundo en curso), notas, logros, recomendaciones, plan, mensajes, tareas, circulares, agenda, fallas, excusas y elecciones de ejemplo (la de contralor, con la votación abierta).

## 10. Pruebas automáticas

- API: `npm test` en `RoboKids-Academy-api` (70 pruebas: identidad, aprendizaje, recompensas, aula, administración, académico con horario de clases, mensajes, vida escolar e importación de estudiantes). Cada archivo corre sobre su propia base temporal.
- Web: `npm test` en `RoboKids-Academy-web` (39 pruebas, incluido el modelo del Taller 3D).

## 11. Pasar de año

En «Estructura académica → Matrícula» se mueve un curso completo a otro. Hay que imprimir antes los boletines: las notas quedan con el curso anterior y los boletines usan la matrícula actual. Conviene empezar por el grado más alto y dejar sin marcar a quienes repiten.

## 12. Lo que falta

1. Mensajería: historial para el superadministrador, moderación y avisos por correo o notificación.
2. Archivos adjuntos en tareas, circulares y excusas (hoy las entregas son enlaces).
3. Cuentas para familias.
4. Documentación: historias de usuario de académico, mensajería y vida escolar; estimaciones y responsables.
5. Producción: despliegue, base gestionada, respaldos y HTTPS.
