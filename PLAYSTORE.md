# Publicar en Google Play (PWA → AAB)

## 1. Alojar la web (HTTPS) con la carpeta `deploy/`
Sube **todo el contenido de `deploy/`** a un hosting con HTTPS (GitHub Pages, Netlify o Cloudflare Pages, gratis).
Comprueba en Chrome (F12 → Lighthouse → PWA) que cumple: manifest, service worker, íconos y funciona sin conexión.
La política de privacidad queda en `https://TU-DOMINIO/privacy.html` (pon tu correo en ella).

## 2. Generar el paquete Android (AAB)
Entra en https://www.pwabuilder.com, pega tu URL → "Package for stores" → Android.
- Nombre del paquete: por ejemplo `co.tuempresa.calculadorafv` (no se puede cambiar después).
- Deja que genere la **firma (keystore)** y **guárdala con copia de seguridad**: sin ella no podrás actualizar la app.
- Descarga el `.aab`.

## 3. Enlazar la app con tu dominio (Digital Asset Links)
En Play Console, con "Play App Signing" activo, copia la huella SHA-256 del certificado de firma de la app.
Publica `https://TU-DOMINIO/.well-known/assetlinks.json` con el modelo de `deploy/.well-known-assetlinks.EJEMPLO.json`
(paquete y huella reales). Sin esto, la app mostrará una barra del navegador.

## 4. Play Console
- Cuenta de desarrollador: pago único de 25 USD.
- Crea la app → sube el `.aab` a una pista de **prueba cerrada**.
- Ficha: textos de `FICHA_TIENDA.md`, ícono 512×512 (`deploy/icons/icon-512.png`), gráfico de función 1024×500 (`deploy/icons/feature-graphic-1024x500.png`) y **capturas de pantalla reales** (mínimo 2, tómalas desde tu celular).
- Política de privacidad: la URL del paso 1.
- Seguridad de los datos: declara que **sí recopila** correo electrónico (cuenta), nombre de la empresa y proyectos (contenido del usuario), con cifrado en tránsito y opción de eliminarlos. Revisa cada respuesta con la política de privacidad.
- Eliminación de cuenta: dentro de la app, en «Cuenta de empresa → Eliminar mi cuenta»; enlace web: `https://TU-DOMINIO/eliminar-cuenta.html`.
- Clasificación de contenido y público objetivo: adultos.

## 4b. Si tu cuenta es personal y nueva
Debes hacer una prueba cerrada con al menos 12 testers durante 14 días seguidos antes de pedir producción.
(No aplica a cuentas de organización ni a personales creadas antes del 13-nov-2023.)

## 5. Producción
Cuando cumplas el requisito, solicita acceso a producción. La revisión suele tardar unos días.

## Verifica antes de subir
- Que el nivel de API de destino cumpla lo que exija Play en ese momento (PWABuilder usa uno actual).
- Que la calculadora funcione sin conexión (modo avión).
- Que el aviso "estimación preliminar" siga visible.
