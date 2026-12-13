# Guía de uso de AffKeep

También disponible en: [English](USER_GUIDE.md) · [Русский](USER_GUIDE.ru.md)

## Instalación

Descarga el instalador para tu sistema desde
[Releases](https://github.com/underprojects/affkeep/releases/latest).

- **Windows:** `AffKeep_x.y.z_x64-setup.exe`. El instalador pregunta si
  instalar solo para ti o para todos los usuarios, te deja elegir la carpeta y
  en la última página ofrece crear un acceso directo en el escritorio.
  Windows SmartScreen puede avisar de un editor desconocido: pulsa
  **Más información → Ejecutar de todas formas**.
- **macOS:** `aarch64.dmg` para Apple Silicon (M1 y posteriores), `x64.dmg`
  para Intel. La primera vez, haz clic derecho en la aplicación y elige
  **Abrir**.
- **Linux:** `.deb` (Ubuntu, Debian, Mint), `.rpm` (Fedora, openSUSE) o el
  `.AppImage` portátil. Con el AppImage, usa **Ajustes → Recordatorios →
  Acceso directo en el escritorio → Crear** para añadir AffKeep al menú de
  aplicaciones y al escritorio.

Para cambiar el idioma: **Ajustes → Apariencia → Idioma → Español**.

## Primeros pasos

1. **Crea tu bóveda.** La primera vez, elige una contraseña maestra (mínimo 8
   caracteres; lo mejor es una frase larga). Cifra todos tus datos en este
   ordenador. No se puede recuperar, así que guárdala bien y haz una copia de
   seguridad (Ajustes → Copia de seguridad).
2. **Añade una red de afiliados.** Pulsa **+ Añadir red** y rellena lo que
   sepas. Solo el nombre es obligatorio.
3. **Mira la pantalla Dinero en camino** cada vez que abras la aplicación, o
   espera al recordatorio diario.

## Importar desde una hoja de cálculo

Si tienes tus redes en Google Sheets o Excel, impórtalas en lugar de
escribirlas a mano:

1. Guarda la hoja como CSV. Google Sheets: **Archivo → Descargar → Valores
   separados por comas**. Excel: **Archivo → Guardar como → CSV UTF-8**.
   Funcionan tanto comas como punto y coma.
2. En AffKeep: **Redes → Importar desde CSV** (también en la pantalla
   principal mientras no tengas redes) → **Elegir archivo CSV**.
3. Revisa **Asignar columnas**. AffKeep deduce cada columna por su encabezado
   (nombres en inglés y ruso como `Name`, `Login`, `Threshold`). Corrige
   cualquier columna con el desplegable o márcala como *ignorar*. Solo el
   nombre de la red es obligatorio.
4. Elige qué hacer con las redes que ya existen (mismo nombre): **omitirlas**
   o **rellenar sus campos vacíos y añadir enlaces nuevos** (los valores
   existentes nunca se sobrescriben).
5. Revisa el resumen (nuevas, actualizar, omitir, errores). Las filas con
   errores aparecen con su número de línea y no se importan. Pulsa
   **Importar**.
6. **Borra el archivo CSV** después y vacía la papelera: no está cifrado y
   puede contener contraseñas.

¿Dudas sobre el formato? Pulsa **Descargar plantilla** en la ventana de
importación o usa [import-template.csv](import-template.csv). Columnas: Name
(nombre), Login URL (página de acceso), Login (usuario), Password
(contraseña), Affiliate link (enlace de afiliado), Link label (etiqueta),
Payout days (días de pago, p. ej. `1, 15`), Manual request (`yes`/`no`),
Threshold (pago mínimo), Balance (saldo), Currency (moneda), Payout period
(plazo de pago), Hold days (retención), Payout methods (métodos de pago),
Notes (notas). Las redes importadas reciben un calendario mensual con esos
días (el día 1 si está vacío) y los recordatorios empiezan hoy.

## Qué contiene la ficha de una red

| Campo | Para qué sirve |
| --- | --- |
| URL de la página de acceso | `https://` ya viene escrito: pega o escribe el resto. Si escribes una dirección sin `https://`, AffKeep lo añade. Abre la página de acceso de la red en tu navegador. |
| Usuario, Contraseña | Se guardan cifrados. Botones de copiar; las contraseñas copiadas se borran del portapapeles a los 30 segundos. Usa **Generar** para una contraseña segura. |
| Mis enlaces de afiliado | Tus propios enlaces con una etiqueta, una nota (dónde los usas) y un botón **Copiar**. |
| El pago se solicita manualmente | Activado para redes que guardan el dinero en tu saldo hasta que lo pides. Desactivado para redes que pagan automáticamente. |
| Calendario de recordatorios | Los días en que puedes (o quieres) solicitar un pago: mensual en días concretos (p. ej. `1, 15`; `31` = último día del mes), semanal, cada N días o ninguno. |
| Recordar a partir de | Los días de pago anteriores a esta fecha se ignoran. |
| Retención (días) | Como referencia: cuánto tiempo retiene la red las ganancias nuevas. |
| Pago mínimo | Importe mínimo que paga la red. |
| Saldo actual | Introdúcelo a mano cuando revises la red. Determina el estado **Acumulando** / **Listo para solicitar**. |
| Paga en (días tras la solicitud) | Cuánto suele tardar la red en pagar tras una solicitud. Determina el estado **Atrasado**. Déjalo vacío si no quieres controlarlo. Las redes nuevas empiezan con 14 días; revisa las condiciones de la red y ajústalo. |

## Estados de los pagos

Cada día de pago de cada red tiene un estado. Los colores son los mismos en
todas partes: la pantalla principal, el calendario y la ficha de la red.

| Estado | Color | Significado | Qué hacer |
| --- | --- | --- | --- |
| **Próximo** | gris | El día de pago está en el futuro. | Nada todavía. |
| **Acumulando** | gris | Ha llegado el día de pago, pero el saldo que introdujiste está por debajo del mínimo. | Nada. Actualiza el saldo cuando revises la red. |
| **Listo para solicitar** | ámbar | Ha llegado el día de pago y se ha alcanzado el mínimo (o no has introducido saldo). También aparece en cuanto el saldo alcanza el mínimo, aunque no sea día de pago. | Entra en la red, solicita el pago y pulsa **Solicitado**. |
| **Solicitado** | azul | Has solicitado el pago (o la red paga automáticamente) y aún no ha pasado el plazo de pago. La ficha muestra la fecha en que se espera el dinero. | Espera. Cuando llegue el dinero, pulsa **Recibido** e introduce el importe. |
| **Recibido** | verde | El dinero ha llegado. | Nada. Cuenta en «Recibido este mes». |
| **Atrasado** | rojo | Ha pasado el plazo de pago desde tu solicitud y no has marcado el pago como recibido. | Revisa la red y tu monedero. Si el dinero no está, contacta con tu mánager en la red. |

En el historial y el calendario aparecen dos estados grises más:

- **Omitido** (pulsaste **Omitir**): por ejemplo, decidiste dejar crecer el
  saldo.
- **Pasado por alto**: un día de pago antiguo que nunca atendiste. Cuando
  pasan varios días de pago sin acción, solo el último aparece como Listo para
  solicitar, porque el saldo se acumula y una sola solicitud lo cubre.

### Cómo funciona la lógica

```
día de pago en el futuro ............................ Próximo
llega el día de pago
  ├─ hay saldo y está por debajo del mínimo ......... Acumulando
  └─ en otro caso ................................... Listo para solicitar
pulsas Solicitado
  ├─ hoy ≤ fecha de solicitud + plazo de pago ....... Solicitado
  └─ hoy > fecha de solicitud + plazo de pago ....... Atrasado
pulsas Recibido ..................................... Recibido
```

En las redes que pagan automáticamente no hay nada que solicitar: el día de
pago el estado pasa directamente a **Solicitado**, y a **Atrasado** si el
dinero no llega dentro del plazo de pago.

Al pulsar **Solicitado**, el saldo actual que introdujiste se usa como importe
del pago y el saldo vuelve a 0. Puedes cambiar el importe después pulsando el
pago en el historial de la red.

**Deshacer** quita el estado que pusiste y devuelve el día de pago a su estado
automático.

## Calendario

Cada día muestra cuántos pagos tiene y una barra de colores dividida por
estado (rojo atrasado, ámbar listo, azul solicitado, verde recibido, gris el
resto), así que incluso 30 redes que pagan el día 15 se leen bien. Pulsa un
día para abrir su lista a la derecha, agrupada por estado. Marca los pagos que
hayas solicitado (o **Seleccionar todo**) y pulsa **Marcar seleccionados como
solicitados** para actualizarlos de una vez.

## Recordatorios

Una vez al día (después de la hora fijada en Ajustes, las 10:00 por defecto)
AffKeep muestra una notificación de escritorio cuando algo requiere atención:
pagos Listos para solicitar y pagos que pasaron a Atrasado. Los recordatorios
siguen funcionando con la aplicación en la bandeja del sistema y la bóveda
bloqueada; para ello solo se guardan sin cifrar fechas y cantidades, nunca
nombres de redes, enlaces ni importes. Puedes desactivarlo en Ajustes.

## Dónde se guardan tus datos

Todo lo que introduces (redes, usuarios, contraseñas, enlaces, pagos) se
guarda en un único archivo cifrado, `vault.akv`, creado al establecer tu
contraseña maestra. A su lado está `vault.akv.bak`, la versión anterior, que
se guarda automáticamente.

| Sistema | Carpeta predeterminada |
| --- | --- |
| Windows | `C:\Users\<tú>\AppData\Roaming\org.onlinemm.affkeep` |
| macOS | `~/Library/Application Support/org.onlinemm.affkeep` |
| Linux | `~/.local/share/org.onlinemm.affkeep` |

**Ajustes → Archivo de la bóveda → Mostrar en la carpeta** abre esa carpeta
con el archivo seleccionado. **Mover la bóveda** pone el archivo en la carpeta
que elijas (por ejemplo, un disco externo o cifrado) y a partir de entonces
AffKeep lo abre desde allí; **Volver a la carpeta predeterminada** lo
devuelve. Si la carpeta elegida no está disponible al iniciar AffKeep (el
disco está desconectado), la pantalla de bloqueo lo indica y ofrece
reintentar.

No abras el mismo archivo de bóveda en dos ordenadores a la vez: gana el
último que guarde. Los ajustes y las fechas de recordatorio se guardan aparte,
en la carpeta predeterminada, y no son secretos.

Desinstalar AffKeep conserva tu bóveda, salvo que marques **Eliminar los
datos de la aplicación** en el desinstalador de Windows. Aun así, haz antes
una copia de seguridad.

## Consejos de seguridad

- La bóveda se bloquea tras 5 minutos de inactividad y al cerrar la ventana a
  la bandeja. Puedes cambiarlo en Ajustes.
- Haz una copia cifrada (Ajustes → Copia de seguridad → Exportar) y guárdala
  en otro disco o en la nube. Para restaurarla hace falta la contraseña
  maestra de esa copia.
- El modo sin conexión desactiva todas las conexiones a internet
  (comprobación de actualizaciones y actualización de Herramientas
  recomendadas).

Consulta [SECURITY.md](../SECURITY.md) para saber cómo funciona el cifrado.
