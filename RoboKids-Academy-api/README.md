# RoboKids-Academy-api

API de RoboKids Academy: identidad, grupos, kits, avance, entregas de enlaces, revisiones, metas, insignias y proyectos de bloques. Requiere Node 24.11 o posterior.

## Desarrollo local

1. `npm ci` y copia `.env.example` como `.env`. Define `SEED_PASSWORD` con una contraseña inventada.
2. `npm run db` en una terminal: inicia PostgreSQL local, sin Docker.
3. En otra: `npm run build`, `npm run migrate`, `npm run seed` y `npm start`.

Cuentas ficticias: `docente@`, `otro@`, `estudiante@`, `admin@` y `deshabilitada@example.test`.

## Pruebas

`npm test` crea un PostgreSQL desechable, aplica las migraciones y ejecuta los casos. Ver `RoboKids-Academy-Doc/05-pruebas/plan-pruebas.md`.

## Contenido

`content/kits.json` contiene kits **de ejemplo**, sin validación pedagógica. `npm run seed` los publica una sola vez como versión 1.

## Pendiente

Las imágenes Docker no se han construido ni probado. Ejecuta `npm run migrate` antes de iniciar cada versión nueva. El contrato está en `RoboKids-Academy-Doc/03-arquitectura/openapi.yaml`.
