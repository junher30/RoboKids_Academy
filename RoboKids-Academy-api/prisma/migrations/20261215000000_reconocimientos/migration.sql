-- Reconocimientos que la administración entrega a los docentes. El tipo es el diseño de la insignia.
CREATE TABLE reconocimiento (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  docente_id uuid NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  otorgado_por uuid NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
  tipo varchar(30) NOT NULL,
  motivo varchar(160),
  fecha timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reconocimiento_docente_idx ON reconocimiento (docente_id, fecha DESC);
