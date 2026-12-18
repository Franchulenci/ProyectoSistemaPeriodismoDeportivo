# Matchpoint API

API REST del sistema de gestión de cobertura futbolística **Matchpoint** (periodismo deportivo). Node.js + Express 5 + SQL Server.

El front es un panel web simple incluido en el proyecto (`public/index.html`, en `/panel`). Si más adelante querés usar la aplicación Blazor de Matchpoint, ver [docs/integracion-blazor.md](docs/integracion-blazor.md).

## Puesta en marcha

1. **Base de datos:** abrí `database/matchpoint.sql` en SSMS y ejecutalo completo. Crea las tablas y carga datos de ejemplo (se puede correr más de una vez).
2. **Variables de entorno:** copiá `.env.example` como `.env` y completá el servidor, el puerto, la base, el usuario y la contraseña de tu SQL Server.
3. **Instalar y arrancar:**
   ```bash
   npm install
   npm start
   ```
   Si todo está bien, se ve `✅ Conectado a SQL Server` y `🚀 API Matchpoint corriendo en http://localhost:3000`.
4. **Panel web (el front):** con la API corriendo, abrí **http://localhost:3000/panel**. Tiene una pestaña por módulo (equipos, jugadores, partidos, eventos, notas, artículos, estadísticas y predicciones) con formularios y botones, y a la derecha una consola que muestra la última petición con su respuesta.
5. **Probar con Postman:** importá `postman/Matchpoint API.postman_collection.json` en Postman y ejecutala con el **Runner**: crea datos, prueba todos los endpoints (incluidos los errores) y al final lo borra todo.

> Si SQL Server no acepta la conexión: en *SQL Server Configuration Manager* habilitá TCP/IP, y revisá que el puerto del `.env` sea el que usa tu instancia.

## Estructura

```
src/
  server.js          arranque (conecta a la base y abre el puerto)
  app.js             rutas y middlewares
  config/            conexión a SQL Server
  routes/            URL -> controller
  controllers/       reciben la petición, validan y consultan la base
  services/          lógica más grande: artículos, estadísticas, predicciones
  middlewares/       CORS y manejo central de errores
  utils/             validaciones, redacción de artículos, cálculo de predicciones
public/index.html         panel web de pruebas (front), servido en /panel
database/matchpoint.sql   tablas + datos de ejemplo
postman/                  colección de Postman
docs/                     guía de integración con Blazor
tests/                    pruebas de la lógica (npm test)
```

## Endpoints

La lista completa, con cuerpos de ejemplo y reglas, está en [api_endpoints.md](api_endpoints.md).

## Para mostrar el impacto en la base (examen)

Después de llamar a un endpoint en Postman, ejecutá en SSMS la consulta que corresponda:

```sql
SELECT * FROM Equipos;
SELECT * FROM Partidos ORDER BY IdPartido DESC;
SELECT * FROM Eventos WHERE IdPartido = 1;   -- cambiá el id
SELECT * FROM Notas;
SELECT * FROM Articulos;
```

Un buen recorrido para la demo:

1. `POST /partidos` y `SELECT * FROM Partidos`: el partido aparece `Programado`, sin goles.
2. `POST /eventos` con un gol: en `Partidos` el estado pasa a `En juego` y el marcador cambia solo, y en `Eventos` aparece la fila nueva.
3. `PUT /partidos/{id}` con `{ "estado": "Finalizado" }` y después `GET /estadisticas`: el partido ya suma en la tabla de posiciones.
4. `POST /notas` y `POST /articulos/generar`: aparece el artículo redactado en `Articulos`.
5. `DELETE /partidos/{id}`: se borran sus eventos y el partido.

## Cambios respecto al repo anterior

- Se eliminó `prueba.js`: tenía la IP, el usuario `sa` y la contraseña de SQL Server escritos en el código. **Cambiá esa contraseña** y usá un usuario propio para la API.
- Las rutas ahora coinciden con el documento: `/equipos` en vez de `/api/equipos`.
- Un solo archivo de arranque (`server.js`) y script `npm start`.
- La API espera a conectarse a la base antes de abrir el puerto.
- La columna `País` se devuelve como `Pais` en el JSON (en la base sigue llamándose `País`).
