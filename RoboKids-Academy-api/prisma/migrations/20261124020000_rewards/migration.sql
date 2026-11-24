-- CreateEnum
CREATE TYPE "CondicionMeta" AS ENUM ('validacion_docente');

-- CreateEnum
CREATE TYPE "TipoRecompensa" AS ENUM ('insignia');

-- CreateTable
CREATE TABLE "evaluacion" (
    "id" UUID NOT NULL,
    "entrega_id" UUID NOT NULL,
    "profesor_id" UUID NOT NULL,
    "retroalimentacion" TEXT NOT NULL,
    "validada" BOOLEAN NOT NULL,
    "fecha" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "evaluacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meta" (
    "id" UUID NOT NULL,
    "actividad_id" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "condicion" "CondicionMeta" NOT NULL,

    CONSTRAINT "meta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "progreso_meta" (
    "estudiante_id" UUID NOT NULL,
    "meta_id" UUID NOT NULL,
    "validada_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "progreso_meta_pkey" PRIMARY KEY ("estudiante_id","meta_id")
);

-- CreateTable
CREATE TABLE "recompensa" (
    "id" UUID NOT NULL,
    "tipo" "TipoRecompensa" NOT NULL,
    "nombre" TEXT NOT NULL,

    CONSTRAINT "recompensa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "regla_recompensa" (
    "id" UUID NOT NULL,
    "meta_id" UUID NOT NULL,
    "recompensa_id" UUID NOT NULL,

    CONSTRAINT "regla_recompensa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "adjudicacion" (
    "id" UUID NOT NULL,
    "regla_id" UUID NOT NULL,
    "estudiante_id" UUID NOT NULL,
    "otorgada_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "adjudicacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evento_auditoria" (
    "id" UUID NOT NULL,
    "actor_id" UUID NOT NULL,
    "accion" TEXT NOT NULL,
    "entidad" TEXT NOT NULL,
    "entidad_id" UUID NOT NULL,
    "fecha" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evento_auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "evaluacion_entrega_id_key" ON "evaluacion"("entrega_id");

-- CreateIndex
CREATE UNIQUE INDEX "meta_actividad_id_key" ON "meta"("actividad_id");

-- CreateIndex
CREATE UNIQUE INDEX "adjudicacion_regla_id_estudiante_id_key" ON "adjudicacion"("regla_id", "estudiante_id");

-- CreateIndex
CREATE INDEX "evento_auditoria_entidad_entidad_id_idx" ON "evento_auditoria"("entidad", "entidad_id");

-- AddForeignKey
ALTER TABLE "evaluacion" ADD CONSTRAINT "evaluacion_entrega_id_fkey" FOREIGN KEY ("entrega_id") REFERENCES "entrega"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluacion" ADD CONSTRAINT "evaluacion_profesor_id_fkey" FOREIGN KEY ("profesor_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meta" ADD CONSTRAINT "meta_actividad_id_fkey" FOREIGN KEY ("actividad_id") REFERENCES "actividad"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "progreso_meta" ADD CONSTRAINT "progreso_meta_estudiante_id_fkey" FOREIGN KEY ("estudiante_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "progreso_meta" ADD CONSTRAINT "progreso_meta_meta_id_fkey" FOREIGN KEY ("meta_id") REFERENCES "meta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "regla_recompensa" ADD CONSTRAINT "regla_recompensa_meta_id_fkey" FOREIGN KEY ("meta_id") REFERENCES "meta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "regla_recompensa" ADD CONSTRAINT "regla_recompensa_recompensa_id_fkey" FOREIGN KEY ("recompensa_id") REFERENCES "recompensa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "adjudicacion" ADD CONSTRAINT "adjudicacion_regla_id_fkey" FOREIGN KEY ("regla_id") REFERENCES "regla_recompensa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "adjudicacion" ADD CONSTRAINT "adjudicacion_estudiante_id_fkey" FOREIGN KEY ("estudiante_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evento_auditoria" ADD CONSTRAINT "evento_auditoria_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


INSERT INTO "permiso" ("id", "codigo") VALUES (gen_random_uuid(), 'entregas.revisar'), (gen_random_uuid(), 'metas.definir');
INSERT INTO "rol_permiso" ("rol_id", "permiso_id")
  SELECT r."id", p."id" FROM "rol" r, "permiso" p
  WHERE r."codigo" = 'profesor' AND p."codigo" IN ('entregas.revisar', 'metas.definir');
