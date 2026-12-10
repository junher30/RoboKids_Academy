-- Fase 2, académico: asignaturas, periodos, cursos, carga académica, actividades evaluativas, notas parciales,
-- logros, recomendaciones y plan de actividades. La nota de un periodo no se guarda: es el promedio ponderado
-- de sus actividades evaluativas, así nunca queda desalineada.

CREATE TABLE asignatura (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre varchar(80) NOT NULL UNIQUE,
  area varchar(80)
);

CREATE TABLE periodo (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  anio integer NOT NULL,
  numero integer NOT NULL CHECK (numero BETWEEN 1 AND 6),
  nombre varchar(40) NOT NULL,
  inicio date NOT NULL,
  fin date NOT NULL,
  cerrado boolean NOT NULL DEFAULT false,
  UNIQUE (anio, numero),
  CHECK (inicio <= fin)
);

CREATE TABLE curso (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre varchar(40) NOT NULL UNIQUE,
  director_id uuid REFERENCES usuario(id) ON DELETE SET NULL
);

-- Un estudiante está en un solo curso.
CREATE TABLE matricula (
  estudiante_id uuid PRIMARY KEY REFERENCES usuario(id) ON DELETE CASCADE,
  curso_id uuid NOT NULL REFERENCES curso(id) ON DELETE CASCADE
);
CREATE INDEX matricula_curso_idx ON matricula (curso_id);

-- Carga académica: quién dicta qué asignatura en qué curso.
CREATE TABLE carga (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  curso_id uuid NOT NULL REFERENCES curso(id) ON DELETE CASCADE,
  asignatura_id uuid NOT NULL REFERENCES asignatura(id),
  docente_id uuid NOT NULL REFERENCES usuario(id),
  intensidad integer NOT NULL CHECK (intensidad BETWEEN 1 AND 20),
  UNIQUE (curso_id, asignatura_id)
);
CREATE INDEX carga_docente_idx ON carga (docente_id);

CREATE TABLE item_evaluacion (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  carga_id uuid NOT NULL REFERENCES carga(id) ON DELETE CASCADE,
  periodo_id uuid NOT NULL REFERENCES periodo(id) ON DELETE CASCADE,
  nombre varchar(80) NOT NULL,
  peso integer NOT NULL CHECK (peso BETWEEN 1 AND 100),
  fecha date,
  orden integer NOT NULL DEFAULT 0
);
CREATE INDEX item_evaluacion_carga_periodo_idx ON item_evaluacion (carga_id, periodo_id);

CREATE TABLE nota_parcial (
  item_id uuid NOT NULL REFERENCES item_evaluacion(id) ON DELETE CASCADE,
  estudiante_id uuid NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  valor numeric(2,1) NOT NULL CHECK (valor BETWEEN 1.0 AND 5.0),
  profesor_id uuid NOT NULL REFERENCES usuario(id),
  fecha timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (item_id, estudiante_id)
);
CREATE INDEX nota_parcial_estudiante_idx ON nota_parcial (estudiante_id);

CREATE TABLE logro (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  carga_id uuid NOT NULL REFERENCES carga(id) ON DELETE CASCADE,
  periodo_id uuid NOT NULL REFERENCES periodo(id) ON DELETE CASCADE,
  orden integer NOT NULL DEFAULT 0,
  descripcion varchar(400) NOT NULL
);
CREATE INDEX logro_carga_periodo_idx ON logro (carga_id, periodo_id);

CREATE TABLE recomendacion (
  carga_id uuid NOT NULL REFERENCES carga(id) ON DELETE CASCADE,
  periodo_id uuid NOT NULL REFERENCES periodo(id) ON DELETE CASCADE,
  estudiante_id uuid NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  tipo varchar(10) NOT NULL CHECK (tipo IN ('parcial', 'boletin')),
  texto varchar(600) NOT NULL,
  fecha timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (carga_id, periodo_id, estudiante_id, tipo)
);

CREATE TABLE plan_actividad (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  carga_id uuid NOT NULL REFERENCES carga(id) ON DELETE CASCADE,
  periodo_id uuid NOT NULL REFERENCES periodo(id) ON DELETE CASCADE,
  orden integer NOT NULL DEFAULT 0,
  semanas varchar(40) NOT NULL,
  actividad varchar(200) NOT NULL
);
CREATE INDEX plan_actividad_carga_periodo_idx ON plan_actividad (carga_id, periodo_id);

-- El historial de notas también registra las notas parciales: una fila viene de una revisión de Robótica
-- o de una actividad evaluativa, nunca de las dos.
ALTER TABLE historial_nota ALTER COLUMN evaluacion_id DROP NOT NULL,
  ADD COLUMN item_id uuid REFERENCES item_evaluacion(id) ON DELETE CASCADE,
  ADD COLUMN estudiante_id uuid REFERENCES usuario(id) ON DELETE CASCADE,
  ADD CONSTRAINT historial_nota_origen CHECK ((evaluacion_id IS NULL) <> (item_id IS NULL));

CREATE FUNCTION registrar_cambio_nota_parcial() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    INSERT INTO historial_nota (item_id, estudiante_id, profesor_id, nota_anterior, nota, fecha)
    VALUES (OLD.item_id, OLD.estudiante_id, OLD.profesor_id, OLD.valor, NULL, now());
    RETURN OLD;
  END IF;
  IF TG_OP = 'INSERT' OR NEW.valor IS DISTINCT FROM OLD.valor THEN
    INSERT INTO historial_nota (item_id, estudiante_id, profesor_id, nota_anterior, nota, fecha)
    VALUES (NEW.item_id, NEW.estudiante_id, NEW.profesor_id, CASE WHEN TG_OP = 'UPDATE' THEN OLD.valor END, NEW.valor, NEW.fecha);
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER nota_parcial_historial AFTER INSERT OR UPDATE OF valor OR DELETE ON nota_parcial
  FOR EACH ROW EXECUTE FUNCTION registrar_cambio_nota_parcial();

INSERT INTO permiso (id, codigo) VALUES
  (gen_random_uuid(), 'academico.administrar'), (gen_random_uuid(), 'academico.calificar'), (gen_random_uuid(), 'academico.consultar');
INSERT INTO rol_permiso (rol_id, permiso_id)
  SELECT r.id, p.id FROM rol r CROSS JOIN permiso p
  WHERE p.codigo = 'academico.administrar' AND r.codigo IN ('administrador', 'superadministrador')
     OR p.codigo = 'academico.calificar' AND r.codigo = 'profesor'
     OR p.codigo = 'academico.consultar' AND r.codigo = 'estudiante';
