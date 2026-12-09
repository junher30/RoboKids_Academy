ALTER TABLE grupo ADD COLUMN horario text, ADD COLUMN propuesta text, ADD COLUMN solicitud uuid, ADD COLUMN solicitante uuid REFERENCES usuario(id);
INSERT INTO rol (id,codigo) VALUES (gen_random_uuid(),'superadministrador');
INSERT INTO permiso (id,codigo) VALUES (gen_random_uuid(),'horarios.ver'),(gen_random_uuid(),'horarios.proponer'),(gen_random_uuid(),'horarios.autorizar');
INSERT INTO rol_permiso (rol_id,permiso_id)
SELECT r.id,p.id FROM rol r CROSS JOIN permiso p
WHERE (p.codigo='horarios.ver' AND r.codigo IN ('administrador','superadministrador','profesor','estudiante'))
OR (p.codigo='horarios.proponer' AND r.codigo='administrador')
OR (p.codigo='horarios.autorizar' AND r.codigo='superadministrador');
