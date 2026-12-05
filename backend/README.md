# Backend de PlayTico

API desarrollada con Node.js y Express para conectar el frontend de PlayTico con los distintos motores de bases de datos.

## Requisitos

- Node.js
- npm
- Acceso a MongoDB Atlas

## Instalación

Desde la carpeta `backend`, instalar las dependencias:

```bash
npm install
```

## Configuración

Si el archivo `.env` todavía no existe, crear una copia del archivo de ejemplo:

```bash
cp -n ../.env.example .env
```

La opción `-n` evita sobrescribir un `.env` existente.

El archivo privado debe tener esta estructura:

```env
NODE_ENV=development
PORT=3000
MONGODB_URI=CONEXION_DE_MONGODB_ATLAS
MONGODB_DB=playtico
FRONTEND_ORIGIN=http://localhost:5173
```

Se deben reemplazar los datos de ejemplo por la conexión que les pasé en whatsapp del URI de MongoDB Atlas.

El archivo `.env`  no debe subirse al repositorio.

## Ejecutar en desarrollo

```bash
npm run dev
```

Este comando reinicia automáticamente el servidor cuando se modifican los archivos utilizados por la aplicación.

## Ejecutar normalmente

```bash
npm start
```

De manera predeterminada, el backend queda disponible en:

```text
http://localhost:3000
```

## Comprobar el servicio

Con el backend ejecutándose:

```bash
curl http://localhost:3000/api/health
```

La respuesta confirma que el backend está activo y que existe conexión con MongoDB:

```json
{
  "status": "ok",
  "service": "playtico-backend",
  "mongodb": "connected",
  "timestamp": "FECHA_EN_UTC"
}
```

Una ruta inexistente devuelve el código HTTP `404`:

```bash
curl -i http://localhost:3000/api/not-found
```

## Comandos de MongoDB

Probar la conexión:

```bash
npm run test:mongodb
```

Crear las colecciones y los índices iniciales:

```bash
npm run init:mongodb
```

Comprobar escritura y lectura mediante un documento temporal:

```bash
npm run test:mongodb-crud
```

## Estructura inicial

```text
backend/
├── scripts/
│   ├── init-mongodb.js
│   ├── test-mongodb.js
│   └── test-mongodb-crud.js
├── src/
│   ├── config/
│   │   └── mongodb.js
│   ├── middleware/
│   │   └── error-handler.js
│   ├── routes/
│   │   └── health.routes.js
│   ├── app.js
│   └── server.js
├── package.json
└── package-lock.json
```

- `src/config`: conexiones con servicios y bases de datos.
- `src/routes`: rutas HTTP de la API.
- `src/middleware`: manejo compartido de solicitudes y errores.
- `src/app.js`: configuración de Express y sus rutas.
- `src/server.js`: conexión con MongoDB e inicio y cierre del servidor.

## Consideraciones

- El frontend se comunicará con el backend, no directamente con las bases de datos.
- Las fechas del backend se mantienen en UTC y el frontend las convertirá a la zona horaria correspondiente.
- CORS permite configurar desde cuál origen podrá el navegador leer las respuestas del backend.
- Las credenciales no deben aparecer en capturas, commits ni mensajes del repositorio.
