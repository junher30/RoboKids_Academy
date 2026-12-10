# RoboKids-Academy-api

API de RoboKids Academy: identidad, grupos, kits, avance, entregas de enlaces, revisiones, metas, insignias y proyectos de bloques. Requiere Node 24.11 o posterior.

## Desarrollo local

1. `npm ci` y copia `.env.example` como `.env`. Define `SEED_PASSWORD` con una contraseña inventada.
2. `npm run db` en una terminal: inicia PostgreSQL local, sin Docker.
3. En otra: `npm run build`, `npm run migrate`, `npm run seed` y `npm start`.

Cuentas ficticias: `docente@`, `otro@`, `estudiante@`, `admin@` y `deshabilitada@example.test`. La semilla también crea las cuentas de demostración (`profesor.demo@` y `estudiante.demo@example.test`) con su curso 3.° A, asignaturas, periodos, notas parciales, logros, recomendaciones y plan en la base (`src/demo-academic.ts`).

## Credenciales de administración

`npm run credentials` (después de `npm run build`) genera una clave aleatoria de 18 caracteres para `admin@example.test` (administrador) y `superadmin@example.test` (superadministrador). Crea la cuenta si no existe, le agrega el rol si le falta y cierra sus sesiones abiertas. Para otras cuentas: `npm run credentials -- correo:rol correo:rol`.

- **En la base** solo se guarda el hash Argon2id de cada clave (`usuario.password_hash`), como con cualquier cuenta.
- **La clave en claro** se escribe una sola vez en `.credenciales-locales.txt`, en esta carpeta, con permisos `600` (solo tu usuario lo lee). El archivo está en `.gitignore`. La consola y los registros muestran solo los correos y la ruta, nunca las claves.
- Volver a ejecutarlo invalida las claves anteriores. Cuando las hayas guardado en tu gestor de contraseñas, borra el archivo.
- No está pensado para producción: allí cada persona fija su clave con «Cambiar Clave» después de recibir una temporal.

## Pruebas

`npm test` crea un PostgreSQL desechable, aplica las migraciones y ejecuta los casos. Ver `RoboKids-Academy-Doc/05-pruebas/plan-pruebas.md`.

## Contenido

`content/kits.json` contiene kits **de ejemplo**, sin validación pedagógica. `npm run seed` los publica una sola vez como versión 1.

## Pendiente

Las imágenes Docker no se han construido ni probado. Ejecuta `npm run migrate` antes de iniciar cada versión nueva. El contrato está en `RoboKids-Academy-Doc/03-arquitectura/openapi.yaml`.
