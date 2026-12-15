-- Fases 3 a 6: comunicación, asistencia, gobierno escolar y foto de perfil.

-- Comunicación
CREATE TABLE tarea (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  carga_id uuid NOT NULL REFERENCES carga(id) ON DELETE CASCADE,
  titulo varchar(120) NOT NULL,
  detalle varchar(2000) NOT NULL,
  entrega date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tarea_carga_idx ON tarea (carga_id, entrega);
-- Lectura y entrega de cada estudiante. Entregar implica haber leído.
CREATE TABLE tarea_estudiante (
  tarea_id uuid NOT NULL REFERENCES tarea(id) ON DELETE CASCADE,
  estudiante_id uuid NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  leida_at timestamptz NOT NULL DEFAULT now(),
  enlace varchar(2000),
  entregada_at timestamptz,
  PRIMARY KEY (tarea_id, estudiante_id),
  CHECK ((enlace IS NULL) = (entregada_at IS NULL))
);
CREATE INDEX tarea_estudiante_estudiante_idx ON tarea_estudiante (estudiante_id);

CREATE TABLE circular (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  anio smallint NOT NULL,
  numero smallint NOT NULL,
  titulo varchar(120) NOT NULL,
  cuerpo varchar(4000) NOT NULL,
  audiencia varchar(12) NOT NULL CHECK (audiencia IN ('todos', 'estudiantes', 'docentes')),
  autor_id uuid NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (anio, numero)
);
CREATE TABLE circular_lectura (
  circular_id uuid NOT NULL REFERENCES circular(id) ON DELETE CASCADE,
  usuario_id uuid NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  fecha timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (circular_id, usuario_id)
);

-- Agenda: eventos del colegio (sin curso) o de un curso. Tareas y evaluaciones ya tienen su fecha en otras tablas.
CREATE TABLE evento_agenda (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fecha date NOT NULL,
  titulo varchar(120) NOT NULL,
  curso_id uuid REFERENCES curso(id) ON DELETE CASCADE,
  autor_id uuid NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT
);
CREATE INDEX evento_agenda_fecha_idx ON evento_agenda (fecha);

-- Asistencia: una falla es una clase perdida. La inasistencia es el día con al menos una falla; su excusa va aparte.
CREATE TABLE falla (
  carga_id uuid NOT NULL REFERENCES carga(id) ON DELETE CASCADE,
  estudiante_id uuid NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  fecha date NOT NULL,
  PRIMARY KEY (carga_id, estudiante_id, fecha)
);
CREATE INDEX falla_estudiante_idx ON falla (estudiante_id, fecha);
CREATE TABLE excusa (
  estudiante_id uuid NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  fecha date NOT NULL,
  motivo varchar(200) NOT NULL,
  estado varchar(10) NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'aceptada', 'rechazada')),
  PRIMARY KEY (estudiante_id, fecha)
);
CREATE TABLE horario_atencion (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  docente_id uuid NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  dia smallint NOT NULL CHECK (dia BETWEEN 1 AND 6),
  inicio varchar(5) NOT NULL,
  fin varchar(5) NOT NULL,
  lugar varchar(80) NOT NULL,
  CHECK (inicio < fin)
);

-- Gobierno escolar. El voto es secreto: se guarda quién votó y, aparte, cuántos votos tiene cada candidato.
CREATE TABLE eleccion (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  anio smallint NOT NULL,
  cargo varchar(12) NOT NULL CHECK (cargo IN ('personero', 'procurador', 'contralor')),
  estado varchar(12) NOT NULL DEFAULT 'preparacion' CHECK (estado IN ('preparacion', 'abierta', 'cerrada')),
  votos_blanco integer NOT NULL DEFAULT 0,
  cerrada_at timestamptz,
  UNIQUE (anio, cargo)
);
CREATE TABLE candidato (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  eleccion_id uuid NOT NULL REFERENCES eleccion(id) ON DELETE CASCADE,
  estudiante_id uuid NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  votos integer NOT NULL DEFAULT 0,
  UNIQUE (eleccion_id, estudiante_id)
);
CREATE TABLE propuesta (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidato_id uuid NOT NULL REFERENCES candidato(id) ON DELETE CASCADE,
  texto varchar(160) NOT NULL,
  orden smallint NOT NULL,
  avance smallint NOT NULL DEFAULT 0 CHECK (avance BETWEEN 0 AND 100)
);
CREATE TABLE votante (
  eleccion_id uuid NOT NULL REFERENCES eleccion(id) ON DELETE CASCADE,
  estudiante_id uuid NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  PRIMARY KEY (eleccion_id, estudiante_id)
);

-- Foto de perfil: la vigente y, a la vez, una que espera autorización o fue rechazada.
CREATE TABLE foto_perfil (
  usuario_id uuid NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  vigente boolean NOT NULL,
  rechazada boolean NOT NULL DEFAULT false,
  imagen bytea NOT NULL,
  tipo varchar(20) NOT NULL,
  fecha timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (usuario_id, vigente),
  CHECK (NOT (vigente AND rechazada))
);
