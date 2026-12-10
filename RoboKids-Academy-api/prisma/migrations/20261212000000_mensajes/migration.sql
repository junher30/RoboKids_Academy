-- Mensajería escolar entre personas. Quién puede escribir a quién lo decide la API según el rol:
-- estudiantes con docentes y administración; docentes con administración y estudiantes; administración con
-- docentes y estudiantes. Nunca entre personas del mismo tipo de cuenta.

CREATE TABLE mensaje (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  remitente_id uuid NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  destinatario_id uuid NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  -- La respuesta conserva el hilo: apunta al mensaje que contesta.
  respuesta_a_id uuid REFERENCES mensaje(id) ON DELETE SET NULL,
  asunto varchar(120) NOT NULL CHECK (length(btrim(asunto)) > 0),
  cuerpo varchar(4000) NOT NULL CHECK (length(btrim(cuerpo)) > 0),
  leido_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (remitente_id <> destinatario_id)
);

CREATE INDEX mensaje_destinatario_idx ON mensaje (destinatario_id, created_at DESC);
CREATE INDEX mensaje_remitente_idx ON mensaje (remitente_id, created_at DESC);
