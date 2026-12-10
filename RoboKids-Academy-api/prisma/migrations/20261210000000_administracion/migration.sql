-- Silenciar: la cuenta entra, pero no puede enviar mensajes. Suspender usa el estado «deshabilitado».
ALTER TABLE usuario ADD COLUMN silenciado boolean NOT NULL DEFAULT false;

-- Permisos otorgados a una persona, además de los de su rol.
CREATE TABLE usuario_permiso (
  usuario_id uuid NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  permiso_id uuid NOT NULL REFERENCES permiso(id),
  otorgado_por uuid NOT NULL REFERENCES usuario(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (usuario_id, permiso_id)
);

-- Un dato corto que aclara la acción (por ejemplo, el permiso otorgado).
ALTER TABLE evento_auditoria ADD COLUMN detalle varchar(120);

-- Cada cambio de nota queda registrado, venga de donde venga.
CREATE TABLE historial_nota (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  evaluacion_id uuid NOT NULL REFERENCES evaluacion(id) ON DELETE CASCADE,
  profesor_id uuid NOT NULL REFERENCES usuario(id),
  nota_anterior numeric(2,1),
  nota numeric(2,1),
  fecha timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX historial_nota_evaluacion_idx ON historial_nota (evaluacion_id);
CREATE INDEX historial_nota_fecha_idx ON historial_nota (fecha);

CREATE FUNCTION registrar_cambio_nota() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.nota IS NOT NULL OR TG_OP = 'UPDATE' AND NEW.nota IS DISTINCT FROM OLD.nota THEN
    INSERT INTO historial_nota (evaluacion_id, profesor_id, nota_anterior, nota, fecha)
    VALUES (NEW.id, NEW.profesor_id, CASE WHEN TG_OP = 'UPDATE' THEN OLD.nota END, NEW.nota, NEW.fecha);
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER evaluacion_historial_nota AFTER INSERT OR UPDATE OF nota ON evaluacion
  FOR EACH ROW EXECUTE FUNCTION registrar_cambio_nota();

-- Las notas que ya existían entran como su primer registro.
INSERT INTO historial_nota (evaluacion_id, profesor_id, nota, fecha)
  SELECT id, profesor_id, nota, fecha FROM evaluacion WHERE nota IS NOT NULL;

INSERT INTO permiso (id, codigo) VALUES
  (gen_random_uuid(), 'usuarios.ver'), (gen_random_uuid(), 'usuarios.administrar'),
  (gen_random_uuid(), 'usuarios.silenciar'), (gen_random_uuid(), 'usuarios.suspender'),
  (gen_random_uuid(), 'permisos.otorgar'), (gen_random_uuid(), 'historial.ver');
INSERT INTO rol_permiso (rol_id, permiso_id)
  SELECT r.id, p.id FROM rol r CROSS JOIN permiso p
  WHERE r.codigo IN ('administrador', 'superadministrador')
    AND p.codigo IN ('usuarios.ver', 'usuarios.administrar', 'usuarios.silenciar', 'usuarios.suspender', 'permisos.otorgar')
  OR r.codigo = 'superadministrador' AND p.codigo = 'historial.ver';
