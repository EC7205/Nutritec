# NutriTec Celaya

Aplicación web para la gestión de citas con el nutriólogo del Tecnológico de Celaya.

## Tecnologías
- HTML, CSS y JavaScript (vanilla)
- Supabase (Auth + base de datos)

## Ejecutar en local
1. Instala Node.js.
2. Ejecuta el servidor estático:
   ```
   node server.js
   ```
3. Abre en el navegador: `http://localhost:3000`

## Desplegar en línea (GitHub Pages)
1. Sube este repositorio a GitHub.
2. En el repositorio, ve a **Settings → Pages**.
3. En **Build and deployment**, selecciona **Deploy from a branch**.
4. Elige la rama `main` y la carpeta `/ (root)`.
5. Guarda. GitHub publicará el sitio en `https://<usuario>.github.io/<repo>/`.

> Nota: La app usa Supabase desde el navegador. Asegúrate de que el dominio de GitHub Pages esté permitido en la configuración de Supabase (Authentication → URL Configuration).

## Supabase
- Ejecuta el archivo `supabase.sql` en el SQL Editor de Supabase para crear las tablas y políticas RLS.
- Las credenciales públicas están en `js/supabase.js`.