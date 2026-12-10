-- Nota de cada evaluación en la escala colombiana de 1,0 a 5,0. Es opcional: una revisión puede ser solo un comentario.
ALTER TABLE evaluacion ADD COLUMN nota numeric(2,1), ADD CONSTRAINT evaluacion_nota_rango CHECK (nota IS NULL OR nota BETWEEN 1.0 AND 5.0);
