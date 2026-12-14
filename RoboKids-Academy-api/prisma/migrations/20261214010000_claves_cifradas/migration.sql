-- Copia cifrada (AES-256-GCM) de la clave de cada cuenta, para que la superadministración pueda consultarla.
-- La llave no está en la base. El inicio de sesión sigue usando solo password_hash (Argon2id).
-- Las cuentas existentes la obtienen la próxima vez que entran o cuando se define una clave nueva.
ALTER TABLE usuario ADD COLUMN clave_cifrada text;
