-- Horario general de clases por curso (salón). Cada bloque es una asignatura de la carga académica del curso,
-- así el bloque sabe su curso, su asignatura y su docente. Lo registra la administración; lo consultan los
-- estudiantes del curso y sus docentes. Reemplaza los horarios por grupo de Robótica, cuyos datos se conservan
-- en la tabla grupo, pero ya no se proponen ni se autorizan.

CREATE TABLE horario_clase (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  carga_id uuid NOT NULL REFERENCES carga(id) ON DELETE CASCADE,
  -- 1 = lunes … 6 = sábado.
  dia smallint NOT NULL CHECK (dia BETWEEN 1 AND 6),
  inicio varchar(5) NOT NULL CHECK (inicio ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  fin varchar(5) NOT NULL CHECK (fin ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  CHECK (inicio < fin)
);
CREATE INDEX horario_clase_carga_idx ON horario_clase (carga_id);

-- Proponer y autorizar horarios de grupos ya no existen: el horario lo registra quien administra lo académico.
DELETE FROM usuario_permiso WHERE permiso_id IN (SELECT id FROM permiso WHERE codigo IN ('horarios.proponer', 'horarios.autorizar'));
DELETE FROM rol_permiso WHERE permiso_id IN (SELECT id FROM permiso WHERE codigo IN ('horarios.proponer', 'horarios.autorizar'));
DELETE FROM permiso WHERE codigo IN ('horarios.proponer', 'horarios.autorizar');
