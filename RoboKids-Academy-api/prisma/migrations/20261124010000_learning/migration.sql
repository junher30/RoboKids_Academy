-- CreateEnum
CREATE TYPE "EstadoPublicacion" AS ENUM ('borrador', 'publicado');

-- AlterTable
ALTER TABLE "asignacion" ADD COLUMN     "estudiante_id" UUID,
ADD COLUMN     "version_kit_id" UUID;

-- CreateTable
CREATE TABLE "membresia_grupo" (
    "id" UUID NOT NULL,
    "grupo_id" UUID NOT NULL,
    "estudiante_id" UUID NOT NULL,

    CONSTRAINT "membresia_grupo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kit" (
    "id" UUID NOT NULL,
    "codigo" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "categoria" TEXT NOT NULL,
    "nivel" TEXT NOT NULL,

    CONSTRAINT "kit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "version_kit" (
    "id" UUID NOT NULL,
    "kit_id" UUID NOT NULL,
    "numero" INTEGER NOT NULL,
    "estado_publicacion" "EstadoPublicacion" NOT NULL DEFAULT 'borrador',
    "objetivos" TEXT NOT NULL,
    "armado" JSONB,

    CONSTRAINT "version_kit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "etapa" (
    "id" UUID NOT NULL,
    "version_kit_id" UUID NOT NULL,
    "orden" INTEGER NOT NULL,
    "tipo" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "contenido" TEXT NOT NULL,

    CONSTRAINT "etapa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "material" (
    "id" UUID NOT NULL,
    "version_kit_id" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "cantidad" INTEGER NOT NULL,
    "funcion" TEXT NOT NULL,
    "seguridad" TEXT,

    CONSTRAINT "material_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "entrega" (
    "id" UUID NOT NULL,
    "actividad_id" UUID NOT NULL,
    "estudiante_id" UUID NOT NULL,
    "enlace" TEXT NOT NULL,
    "enviada_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "entrega_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "progreso_etapa" (
    "estudiante_id" UUID NOT NULL,
    "etapa_id" UUID NOT NULL,
    "actualizado_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "progreso_etapa_pkey" PRIMARY KEY ("estudiante_id","etapa_id")
);

-- CreateTable
CREATE TABLE "progreso_armado" (
    "estudiante_id" UUID NOT NULL,
    "version_kit_id" UUID NOT NULL,
    "pasos" INTEGER NOT NULL,
    "actualizado_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "progreso_armado_pkey" PRIMARY KEY ("estudiante_id","version_kit_id")
);

-- CreateTable
CREATE TABLE "proyecto" (
    "id" UUID NOT NULL,
    "estudiante_id" UUID NOT NULL,
    "tipo" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "proyecto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "version_proyecto" (
    "id" UUID NOT NULL,
    "proyecto_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "contenido" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "version_proyecto_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "membresia_grupo_estudiante_id_idx" ON "membresia_grupo"("estudiante_id");

-- CreateIndex
CREATE UNIQUE INDEX "membresia_grupo_grupo_id_estudiante_id_key" ON "membresia_grupo"("grupo_id", "estudiante_id");

-- CreateIndex
CREATE UNIQUE INDEX "kit_codigo_key" ON "kit"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "version_kit_kit_id_numero_key" ON "version_kit"("kit_id", "numero");

-- CreateIndex
CREATE UNIQUE INDEX "etapa_version_kit_id_orden_key" ON "etapa"("version_kit_id", "orden");

-- CreateIndex
CREATE INDEX "material_version_kit_id_idx" ON "material"("version_kit_id");

-- CreateIndex
CREATE UNIQUE INDEX "entrega_actividad_id_estudiante_id_key" ON "entrega"("actividad_id", "estudiante_id");

-- CreateIndex
CREATE INDEX "proyecto_estudiante_id_idx" ON "proyecto"("estudiante_id");

-- CreateIndex
CREATE UNIQUE INDEX "version_proyecto_proyecto_id_version_key" ON "version_proyecto"("proyecto_id", "version");

-- AddForeignKey
ALTER TABLE "membresia_grupo" ADD CONSTRAINT "membresia_grupo_grupo_id_fkey" FOREIGN KEY ("grupo_id") REFERENCES "grupo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membresia_grupo" ADD CONSTRAINT "membresia_grupo_estudiante_id_fkey" FOREIGN KEY ("estudiante_id") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "version_kit" ADD CONSTRAINT "version_kit_kit_id_fkey" FOREIGN KEY ("kit_id") REFERENCES "kit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "etapa" ADD CONSTRAINT "etapa_version_kit_id_fkey" FOREIGN KEY ("version_kit_id") REFERENCES "version_kit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material" ADD CONSTRAINT "material_version_kit_id_fkey" FOREIGN KEY ("version_kit_id") REFERENCES "version_kit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asignacion" ADD CONSTRAINT "asignacion_version_kit_id_fkey" FOREIGN KEY ("version_kit_id") REFERENCES "version_kit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asignacion" ADD CONSTRAINT "asignacion_estudiante_id_fkey" FOREIGN KEY ("estudiante_id") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entrega" ADD CONSTRAINT "entrega_actividad_id_fkey" FOREIGN KEY ("actividad_id") REFERENCES "actividad"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entrega" ADD CONSTRAINT "entrega_estudiante_id_fkey" FOREIGN KEY ("estudiante_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "progreso_etapa" ADD CONSTRAINT "progreso_etapa_estudiante_id_fkey" FOREIGN KEY ("estudiante_id") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "progreso_etapa" ADD CONSTRAINT "progreso_etapa_etapa_id_fkey" FOREIGN KEY ("etapa_id") REFERENCES "etapa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "progreso_armado" ADD CONSTRAINT "progreso_armado_estudiante_id_fkey" FOREIGN KEY ("estudiante_id") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "progreso_armado" ADD CONSTRAINT "progreso_armado_version_kit_id_fkey" FOREIGN KEY ("version_kit_id") REFERENCES "version_kit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proyecto" ADD CONSTRAINT "proyecto_estudiante_id_fkey" FOREIGN KEY ("estudiante_id") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "version_proyecto" ADD CONSTRAINT "version_proyecto_proyecto_id_fkey" FOREIGN KEY ("proyecto_id") REFERENCES "proyecto"("id") ON DELETE CASCADE ON UPDATE CASCADE;


INSERT INTO "permiso" ("id", "codigo") VALUES (gen_random_uuid(), 'aprendizaje.participar');
INSERT INTO "rol_permiso" ("rol_id", "permiso_id")
  SELECT r."id", p."id" FROM "rol" r, "permiso" p
  WHERE r."codigo" = 'estudiante' AND p."codigo" = 'aprendizaje.participar';
