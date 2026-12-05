# Frontend de PlayTico

Interfaz multipágina creada con HTML, CSS y JavaScript. Vite se utiliza únicamente como servidor de desarrollo y herramienta de compilación.

```bash
npm install
npm run dev
```

La API se configura con `VITE_API_URL`. El valor predeterminado es `http://localhost:3000/api`.

Las pantallas muestran datos de demostración cuando una ruta funcional todavía no existe. Los módulos de JavaScript separan la interfaz de las llamadas HTTP para poder sustituir los datos de demostración conforme se implementen los casos de uso del backend.
