-- CreateEnum
CREATE TYPE "ModalidadActividad" AS ENUM ('enlace');

-- AlterTable
ALTER TABLE "actividad" ADD COLUMN "modalidad" "ModalidadActividad" NOT NULL DEFAULT 'enlace';

-- Una misma versión se asigna una sola vez a cada destinatario (nulo: todo el grupo).
CREATE UNIQUE INDEX "asignacion_destinatario_key" ON "asignacion" ("grupo_id", "version_kit_id", "estudiante_id")
  NULLS NOT DISTINCT WHERE "version_kit_id" IS NOT NULL;
