# ADR-005 — Stack tecnológico del MVP

| Campo | Valor |
|---|---|
| Estado | Aceptado por el responsable del proyecto |
| Fecha | 2026-11-24 |
| Relacionado | [Arquitectura](../arquitectura.md), [RNF](../../01-requerimientos/RNF.md), [RF](../../01-requerimientos/RF.md) |

## Contexto

El prototipo (Vite, Node sin framework y archivos JSON) admite una cuenta por proceso y puede perder escrituras simultáneas.

## Decisión

- `RoboKids-Academy-web`: Next.js, React, TypeScript y Tailwind CSS.
- `RoboKids-Academy-api`: NestJS, Prisma y PostgreSQL.
- Las versiones exactas están en el `package.json` y `package-lock.json` de cada componente.

El prototipo se conserva como referencia hasta migrar HU-003 a HU-012.

## Alternativas

Mantener Vite (menos migración, pero se aparta de la arquitectura propuesta) y mantener JSON (sin transacciones ni concurrencia).

## Consecuencias

Requiere PostgreSQL y migraciones versionadas. Esta decisión no aprueba el resto de los ADR ni el entorno de ejecución de código.

> PENDIENTE: proveedor de despliegue y nombres definitivos de los repositorios remotos.
