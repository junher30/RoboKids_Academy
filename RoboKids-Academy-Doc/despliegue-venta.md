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

## Publicar en un servidor con Docker

**Qué contratar:** un servidor virtual (VPS) con Ubuntu 24.04, 2 GB de memoria o más (mejor 4 GB), 20 GB de disco y una IP pública. Y un dominio o subdominio, por ejemplo `demo.micolegio.com`.

1. **Dominio:** crea un registro DNS tipo `A` que apunte a la IP del servidor.
2. **Puertos:** deja abiertos solo 22, 80 y 443.
3. **Docker:** instálalo en el servidor con la [guía oficial para Ubuntu](https://docs.docker.com/engine/install/ubuntu/). Incluye Compose.
4. **Dominio en las claves:** en tu Mac, escribe `DOMINIO=demo.micolegio.com` en `.env.venta`.
5. **Enviar el código y las claves**, desde la carpeta de esta rama en tu Mac. Solo viaja lo que está en un commit. Cambia `USUARIO@IP`:

```bash
git archive prueba-de-venta | ssh USUARIO@IP 'mkdir -p robokids && tar x -C robokids'
```

```bash
scp -p .env.venta USUARIO@IP:robokids/.env.venta
```

6. **Encender** (la primera vez tarda varios minutos):

```bash
ssh USUARIO@IP 'cd robokids && docker compose -f compose.venta.yml --env-file .env.venta --profile https up -d --build'
```

Caddy obtiene y renueva solo el certificado HTTPS, si el dominio ya apunta al servidor. La API y la base no quedan abiertas a internet. Al arrancar se aplican las migraciones y, si la base está vacía, se crea el colegio.

**Actualizar:** repite el envío del código y el último paso. Los datos se conservan.

### Servidor que ya tiene nginx

Es el caso del servidor actual, que aloja otros sitios. El código está en `/opt/robokids-venta` y la web queda en `127.0.0.1:3100`; no se enciende Caddy. El sitio de nginx es `/etc/nginx/sites-available/robokids-venta` y certbot renueva su certificado. Publicado el 15 de diciembre de 2026 en <https://pruebas.gregorioprojects.com>. No modificar los otros sitios del servidor.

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

- Respaldos: no hacen falta aquí, porque los datos se vuelven a crear.
