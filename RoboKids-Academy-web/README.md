# RoboKids-Academy-web

Interfaz web de RoboKids Academy: acceso, panel según el rol, kits, armado 3D, programación por bloques y actividades.

## Desarrollo local

Inicia antes `RoboKids-Academy-api`. Después ejecuta `npm ci` y `npm run dev`, y abre <http://127.0.0.1:3100>.

`npm test` comprueba el contraste de la paleta y el intérprete de bloques y `npm run build` los tipos y la compilación.

## Colores

La paleta de marca se define solo en `src/app/globals.css`: azul para el inicio de sesión (CTA), rojo para botones principales, púrpura para hover y estados activos, amarillo y naranja para acentos, carbón para texto, gris y blanco para superficies. El texto blanco sobre rojo debe ser grande y en negrita.

## Acceso, bloques y armado

`src/login` contiene el formulario y la escena 3D, que se carga aparte.

`src/code` contiene el editor, los retos y el intérprete; `src/assembly`, el visor 3D, que dibuja los pasos recibidos de la API.

## Pendiente

El logo se recortó de una imagen con fondo; falta el archivo vectorial. Es claro y debe usarse sobre azul. La imagen Docker no se ha construido ni probado.
