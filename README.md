# RoboKids_Academy
RoboKids Academy es una plataforma educativa STEM que integra programación por bloques y textual, simulación, kits de robótica, aprendizaje interactivo, gestión académica y un sistema de metas y recompensas para desarrollar competencias tecnológicas y científicas.

## Acceso de desarrollo local (HU-001)

En zsh, configura la cuenta de prueba e inicia la API. La contraseña se introduce con entrada oculta.

```zsh
export RK_EMAIL=docente@example.test
read -rs 'RK_PASSWORD?Contraseña de prueba: '
echo
RK_PASSWORD="$RK_PASSWORD" node src/server.mjs
unset RK_PASSWORD
```

En otra terminal, inicia el frontend con `npm run dev`. La API escucha en localhost:3001. Para comprobar una cuenta deshabilitada, inicia la API con `RK_DISABLED=true`. Las sesiones caducan a las ocho horas o a los siete días si seleccionas «Recordar mi sesión». Reiniciar la API cierra todas las sesiones.

### HU-002 · Permisos de la cuenta local

Antes de iniciar la API, ejecuta `export RK_ROLE=profesor RK_GROUPS_FILE=examples/groups.json` para usar los grupos de ejemplo. Con la cuenta docente@example.test aparecerá Robótica. El rol predeterminado es estudiante. La consulta docente exige sesión vigente, rol profesor y coincidencia con el correo docente del grupo. La configuración se carga al iniciar el servidor.
