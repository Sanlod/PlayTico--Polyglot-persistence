# MongoDB

MongoDB Atlas se utiliza como la base de datos documental de PlayTico.

## Implementación actual

El script de inicialización crea las siguientes colecciones:

- `users`
- `categories`
- `activities`
- `enrollments`
- `reviews`
- `audit_logs`

También crea índices para usuarios, categorías, actividades, ubicaciones geográficas, inscripciones, calificaciones y registros de auditoría administrativa.

## Configuración

La conexión con MongoDB debe configurarse localmente en el archivo `backend/.env`.

Las variables necesarias son:

```env
MONGODB_URI=CONEXION_DE_MONGODB_ATLAS
MONGODB_DB=playtico
```

El archivo `.env` no debe subirse a GitHub porque contiene credenciales privadas.

## Inicializar la base de datos

Desde la carpeta `backend`, ejecutar:

```bash
npm install
npm run init:mongodb
```

El script puede ejecutarse más de una vez. Las colecciones existentes y sus datos se conservan.

## Probar la conexión

```bash
npm run test:mongodb
```

Una conexión correcta muestra:

```text
MongoDB Atlas connection successful: playtico
```
## Prueba de escritura y lectura

La escritura y lectura de datos se comprueba con:

```bash
cd backend
npm run test:mongodb-crud
