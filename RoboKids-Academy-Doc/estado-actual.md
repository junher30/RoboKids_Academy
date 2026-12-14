# RoboKids Academy 2.0: estado actual y cómo funciona

Fecha de corte: 14 de diciembre de 2026 · Rama: `RoboKids_Academic_2.0`.

## 1. Qué es

Una plataforma con dos partes en la misma aplicación:

- **Robótica**: kits de aula con armado 3D, programación por bloques y en Python, un Taller 3D para modelar figuras y actividades que el docente revisa y califica.
- **Plataforma escolar**: lo académico del colegio (notas, logros, recomendaciones, plan), mensajería y, en simulación, el resto de apartados (asistencia, circulares, boletines…).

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
- Las migraciones son SQL en `prisma/migrations`, en orden: identidad, aprendizaje, recompensas, aula, horarios, contenido de kits, notas, administración, académico, mensajes y horario de clases.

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
| Ver las credenciales (correo y clave) y definir la clave de un perfil | | | | ✔ |
| Ver, crear, editar, silenciar y suspender cuentas; otorgar permisos | | | ✔ | ✔ |
| Ver el historial de notas y acciones | | | | ✔ |

**Jerarquía de gestión de cuentas:** solo se gestiona a quien está por debajo. El administrador gestiona docentes y estudiantes; el superadministrador además gestiona administradores y es el único que otorga permisos administrativos. Nadie se gestiona a sí mismo.

## 4. Robótica

| Apartado | Cómo funciona |
|---|---|
| **Kits** | Catálogo de proyectos de aula (por ejemplo «Robot Race»). Cada kit tiene etapas, materiales, objetivos y guía docente. El avance por etapa se guarda. |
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

La administración elige curso, periodo y un estudiante o todo el curso, y los imprime (uno por página). El boletín muestra nota, desempeño, logros y recomendación de boletín por asignatura; el informe parcial, actividades calificadas, nota parcial y recomendación parcial. Estudiantes y docentes no ven estos apartados. Las fallas se agregarán con el módulo de asistencia.

### 5.5 Otros apartados reales

- **Cambiar Clave**: para todas las cuentas; cierra las demás sesiones abiertas.

### 5.6 Apartados simulados

Con datos de ejemplo solo para las cuentas de demostración; las demás cuentas ven «próxima entrega»:

- Comunicación: Panel de control (con mensajes sin leer reales), Agenda virtual, Enviar tareas, Control de lectura de tareas, Circulares.
- Asistencia y horarios: Fallas, Inasistencias, Horario de atención.
- Gobierno escolar: Personero, Procurador, Contralor.
- Boletines y reportes: Reportes y Reportes parciales.

## 6. Administración

| Apartado | Para qué |
|---|---|
| **Cuentas y permisos** | Crear cuentas con clave temporal, editar, asignar rol, otorgar permisos extra, silenciar y suspender (cierra sus sesiones), restablecer la clave. La superadministración además ve las credenciales (correo y clave) de cada cuenta por debajo de su nivel y puede definir una clave nueva; cada consulta queda en el historial. |
| **Estructura académica** | Asignaturas, periodos (cerrar/reabrir), cursos con director, matrícula y carga académica. |
| **Horarios de clase** | Buscar un grado y registrar su horario. |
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

`npm run seed` necesita `SEED_PASSWORD` en `.env` y no duplica datos si se ejecuta de nuevo.

## 9. Cuentas de prueba

| Cuenta | Rol | Clave |
|---|---|---|
| `admin@example.test` | Administrador | En `.credenciales-locales.txt` |
| `superadmin@example.test` | Superadministrador | En `.credenciales-locales.txt` |
| `estudiante.demo@example.test` | Estudiante (Sofía Herrera, 3.° A) | `SEED_PASSWORD` |
| `profesor.demo@example.test` | Docente (Carlos Ramírez, director de 3.° A) | `SEED_PASSWORD` |
| `docente@example.test`, `otro@example.test` | Docentes | `SEED_PASSWORD` |
| `estudiante@example.test` | Estudiante | `SEED_PASSWORD` |

Las cuentas de demostración traen un curso 3.° A con 10 asignaturas y sus docentes, 4 periodos (el primero cerrado, el segundo en curso), notas, logros, recomendaciones, plan y mensajes de ejemplo.

## 10. Pruebas automáticas

- API: `npm test` en `RoboKids-Academy-api` (50 pruebas: identidad, aprendizaje, recompensas, aula, administración, académico con horario de clases y mensajes). Cada archivo corre sobre su propia base temporal.
- Web: `npm test` en `RoboKids-Academy-web` (29 pruebas, incluido el modelo del Taller 3D).

## 11. Lo que falta

1. **Comunicación**: Circulares, Agenda virtual, Enviar tareas y Control de lectura con datos reales.
2. **Asistencia** real (las fallas alimentan el boletín) y horario de atención.
3. **Reportes** reales.
4. **Gobierno escolar**.
5. Mensajería: historial para el superadministrador, moderación y avisos.
6. Documentación: historias de usuario de académico y mensajería; estimaciones y responsables.
7. Producción: despliegue, base gestionada, respaldos y HTTPS.
