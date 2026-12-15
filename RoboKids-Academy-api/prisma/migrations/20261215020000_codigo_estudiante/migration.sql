-- Los estudiantes pueden entrar con su código del colegio; el correo pasa a ser opcional para ellos.
ALTER TABLE usuario ALTER COLUMN email DROP NOT NULL;
ALTER TABLE usuario ADD COLUMN codigo varchar(20) UNIQUE CHECK (codigo ~ '^[A-Z0-9-]{3,20}$');
ALTER TABLE usuario ADD CONSTRAINT usuario_acceso_check CHECK (email IS NOT NULL OR codigo IS NOT NULL);
