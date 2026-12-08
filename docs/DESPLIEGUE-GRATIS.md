# Despliegue sin costo: Cloudflare + Render + Neon

Es la configuración que corre hoy en producción. Cada pieza usa el plan gratuito de su
proveedor y ninguna pide tarjeta.

```
navegador ──► Worker de Cloudflare   (apps/web: assets estáticos + cron)
                    │
                    └── /api/v1 ──► Render, Web Service con Docker   (apps/api)
                                          │
                                          └──► Neon, PostgreSQL 16 + PostGIS
```

| Pieza        | Plan gratuito | Límite que importa                             |
| ------------ | ------------- | ---------------------------------------------- |
| Neon (base)  | Free, 0,5 GB  | se cobra por tiempo despierta, no por consulta |
| Render (API) | Free, 512 MB  | se duerme a los 15 minutos sin tráfico         |
| Cloudflare   | Workers Free  | 100.000 pedidos por día                        |

> Ningún valor real va en este archivo ni en el repo. Las connection strings, tokens y
> contraseñas se cargan en el panel de cada proveedor o en los secrets de GitHub.

## Paso 1 — Base de datos en Neon

1. En [neon.com](https://neon.com), crear un proyecto. Región: **AWS South America
   (São Paulo)**, la más cercana a Argentina.
2. Copiar la _connection string_ del panel. Tiene esta forma:

   ```
   postgresql://<usuario>:<password>@<host>.sa-east-1.aws.neon.tech/neondb?sslmode=require
   ```

3. PostGIS se habilita solo con la primera migración (`CREATE EXTENSION postgis`).

## Paso 2 — Esquema y datos iniciales

Desde la máquina local, apuntando a Neon:

```bash
DATABASE_URL='<connection string de Neon>' pnpm --filter api db:migrate
DATABASE_URL='<connection string de Neon>' pnpm --filter api db:seed
```

La API **no migra al arrancar**: cada cambio de esquema que llegue a `main` exige repetir el
`db:migrate` contra Neon, antes o justo después del deploy.

## Paso 3 — Secretos de la API

```bash
pnpm --filter api hash-password '<password del admin>'   # → ADMIN_PASSWORD_HASH
openssl rand -hex 32                                    # → JWT_SECRET
```

Sobre la cuenta de administrador:

- En el día a día se entra a `/admin` con el email y la contraseña de una cuenta de la tabla
  `users` con `role = 'admin'`. Para darle permisos a una cuenta ya registrada:

  ```sql
  UPDATE users SET role = 'admin' WHERE email = '<email>';
  ```

- `ADMIN_USER` y `ADMIN_PASSWORD_HASH` son la **vía de rescate**, sin interfaz:
  `POST /api/v1/auth/admin/login` devuelve un token de administrador aunque la base no tenga
  ninguno. No se borra sin dejar otra forma de recuperar el acceso.

## Paso 4 — API en Render

1. En [render.com](https://render.com): _New_ → **Web Service** → conectar el repositorio.
2. Configuración:

   | Campo           | Valor                                                    |
   | --------------- | -------------------------------------------------------- |
   | Language        | **Docker**                                               |
   | Branch          | `main`                                                   |
   | Region          | `Oregon (US West)` (Render no tiene región sudamericana) |
   | Root Directory  | **vacío**                                                |
   | Dockerfile Path | `./apps/api/Dockerfile`                                  |
   | Instance Type   | **Free**                                                 |

   > **Root Directory tiene que quedar vacío.** El Dockerfile necesita `pnpm-lock.yaml`,
   > `pnpm-workspace.yaml` y `packages/shared`, que están en la raíz del repo.

3. Variables de entorno:

   | Clave                 | Valor                                                     |
   | --------------------- | --------------------------------------------------------- |
   | `DATABASE_URL`        | la connection string de Neon                              |
   | `JWT_SECRET`          | la salida de `openssl rand -hex 32`                       |
   | `ADMIN_USER`          | usuario de la vía de rescate                              |
   | `ADMIN_PASSWORD_HASH` | el hash del paso 3, **sin comillas** (empieza con `$2b$`) |
   | `CORS_ORIGIN`         | el origen de la web (paso 6)                              |
   | `NODE_ENV`            | `production`                                              |

   > Las comillas simples alrededor del hash son **solo** para el `.env` local, donde las
   > necesita docker compose. En el panel de Render se pega sin comillas.

   > **Una variable en blanco no es lo mismo que una ausente.** Render guarda `''` cuando el
   > campo queda vacío; la API lo trata como ausente (`vacioEsIndefinido` en `config.ts`),
   > pero conviene no dejar variables vacías.

4. El auto-deploy de Render redespliega la API en cada push a `main`.

## Paso 5 — Web en Cloudflare Workers

La configuración vive en `apps/web/wrangler.jsonc`: un Worker que sirve los assets del
build en modo SPA (para que los enlaces del tipo `/circuitos/<slug>` abran directo) y que
además corre un cron.

El despliegue lo hace GitHub Actions (`.github/workflows/deploy-web.yml`), no la
integración de Git del panel de Cloudflare, que no disparaba los builds.

1. En Cloudflare: _Manage account_ → **Account API tokens** → crear un token con el permiso
   **Workers Scripts: Edit**, sin vencimiento ni filtro de IP (un token que vence hace fallar
   los despliegues meses después, sin motivo aparente).
2. En GitHub → _Settings_ → _Secrets and variables_ → _Actions_:

   | Secret                  | Valor                                            |
   | ----------------------- | ------------------------------------------------ |
   | `CLOUDFLARE_API_TOKEN`  | el token del punto anterior                      |
   | `CLOUDFLARE_ACCOUNT_ID` | el id de la cuenta (aparece en la URL del panel) |

3. La URL de la API **no es un secreto**: viaja dentro del JavaScript que descarga cualquier
   visitante. Va en el workflow y se puede reemplazar con una _variable_ del repo llamada
   `VITE_API_URL`. Se incrusta al compilar, por eso el workflow corta si la URL no quedó en
   el bundle: sin ella el mapa queda vacío sin ningún error a la vista.
4. Dominio propio: en el Worker → _Settings_ → _Domains & Routes_ → **Custom domain**.
   Cloudflare crea el registro DNS y el certificado.

Cada push a `main` que toque `apps/web`, `packages/shared` o el lockfile publica el sitio.

## Paso 6 — Conectar las dos puntas

1. En Render, `CORS_ORIGIN` con el origen de la web, sin barra final. Admite varios
   separados por coma (por ejemplo el dominio propio y la dirección `.workers.dev`).
2. Recorrer el sitio: mapa con los pines, registro, ficha de un circuito, descarga del GPX
   y entrada a `/admin`.

## Que la API no se duerma

Render Free duerme el servicio tras 15 minutos sin tráfico, y despertarlo tarda hasta un
minuto. El mismo Worker de la web tiene un **Cron Trigger** cada 10 minutos
(`apps/web/worker/index.ts`) que pide `/api/v1/health`.

- El health **no toca la base** a propósito: Neon Free se cobra por estar despierta.
- Render Free da 750 horas por mes y por workspace: alcanza para **una** API encendida todo
  el mes, no para dos.
- En local se prueba con `wrangler dev --test-scheduled` y `GET /__scheduled`.

## Fotos y GPX

Se guardan en la base, en columnas binarias, así que sobreviven a cualquier despliegue. Las
fotos se redimensionan en el navegador antes de subirse (1600 px, calidad 0,8) para entrar
en el límite de 5 MB del multipart.

## Si el plan gratuito no alcanza

[DEPLOY.md](DEPLOY.md) describe la alternativa con servidor propio: API y base en un VPS con
Docker Compose, Caddy y backups.
