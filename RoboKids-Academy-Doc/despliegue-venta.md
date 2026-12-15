# Sitio de demostración para ventas

Rama `prueba-de-venta`. Muestra la plataforma con un colegio ficticio en **segundo periodo**: el primero está cerrado con boletines y el segundo tiene notas, pero aún no la evaluación final. Las fechas se calculan el día en que se prepara, así que sirve en cualquier mes.

## Cuentas

| Rol | Persona ficticia | Entra con | Clave en `.env.venta` |
|---|---|---|---|
| Estudiante | Sofía Herrera, 3.° A | `2026001` o `estudiante.demo@example.test` | `CLAVE_ESTUDIANTE` |
| Docente | Carlos Ramírez, director de 3.° A | `profesor.demo@example.test` | `CLAVE_PROFESOR` |
| Administrador | Elena Duarte | `admin@example.test` | `CLAVE_ADMINISTRADOR` |
| Superadministrador | Ricardo Salazar | `superadmin@example.test` | `CLAVE_SUPERADMINISTRADOR` |

Las demás personas del colegio (compañeros y docentes) existen para dar contexto y tienen una clave al azar que nadie conoce.

## Claves

`npm run venta:claves`, en `RoboKids-Academy-api`, crea `.env.venta` en la raíz con claves nuevas. Solo lo puede leer tu usuario y git lo ignora. En el hosting, esos valores van como variables secretas. Nunca van en el código.

## Publicar

Hace falta un servidor con Docker Compose, un dominio y HTTPS delante (la sesión usa una cookie segura: sin HTTPS no se puede entrar).

```bash
docker compose -f compose.venta.yml --env-file .env.venta up -d --build
```

La web queda en `127.0.0.1:3100` del servidor (se cambia con `PUERTO_WEB`); el proxy con HTTPS apunta ahí. La API y la base no quedan expuestas. Al arrancar se aplican las migraciones y, si la base está vacía, se crea el colegio.

## Mantenimiento

| Para | Comando |
|---|---|
| Empezar de nuevo: borra lo que hicieron los visitantes y pone las fechas al día | `docker compose -f compose.venta.yml --env-file .env.venta exec api node dist/src/venta.js --reiniciar` |
| Reponer las cuatro claves, si alguien las cambió | `docker compose -f compose.venta.yml --env-file .env.venta restart api` |

Conviene reiniciar los datos antes de cada presentación y al menos cada dos semanas: las tareas y eventos próximos se vencen. `venta.js` se niega a tocar una base que no sea la de ventas.

## Protecciones

- Aviso «Demostración» en todas las pantallas y en la entrada; los buscadores no lo indexan.
- Base y llaves propias, separadas de cualquier colegio real.
- No cargar datos de estudiantes reales en este sitio.

## Pendiente

- Elegir hosting y dominio.
- Respaldos: no hacen falta aquí, porque los datos se vuelven a crear.
