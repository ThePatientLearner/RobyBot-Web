# Web de RobyBot

Página de presentación y descarga de RobyBot. Es estática: HTML, CSS y JavaScript sin dependencias ni compilación.

## Cómo funciona

- **Última versión.** `main.js` pregunta a la API pública de GitHub por la última versión de `ThePatientLearner/Robby-descargas` (el mismo repositorio que usa el actualizador de la app) y rellena el número, la fecha, el tamaño y los enlaces. Publicar una versión nueva de la app actualiza la web sola; no hay que tocar nada aquí. Si GitHub no responde, los botones llevan a la página de versiones.
- **Aviso al descargar.** Al pulsar una descarga se abre un aviso con los pasos de instalación y el botón de apoyo.
- **Aportaciones.** El selector abre PayPal para una aportación puntual en euros. `config.js` contiene solo el identificador público del comercio (`paypalMerchant`).

## Verla en local

```
python3 -m http.server 8765
```

y abrir <http://127.0.0.1:8765>. Para ver el aviso de descarga sin descargar nada: `?aviso=mac` o `?aviso=win`.

## Publicarla

Está publicada en dos sitios, con el mismo contenido:

- Firebase Hosting: <https://robybot.web.app> (sitio `robybot` del proyecto `net-worth-5f6fa`, aparte de finanfocus.com). Se sube con `firebase deploy --only hosting`.
- GitHub Pages: <https://thepatientlearner.github.io/RobyBot-Web/>. Se publica sola al hacer push a `main`.

### Otros alojamientos

Vale cualquier alojamiento de archivos estáticos (GitHub Pages, Netlify, Cloudflare Pages…): se sube la carpeta tal cual.
Al publicarla, cambia `og:image` en `index.html` por la dirección completa de `assets/app-1x.jpg`.

## Archivos

- `index.html`: contenido. `styles.css`: diseño. `main.js`: descargas, aviso y animaciones. `config.js`: enlaces.
- `assets/`: tipografías (Instrument Sans y JetBrains Mono, licencia OFL), icono y captura real de la app.
