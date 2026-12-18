<div align="center">

# API - Sistema de Gestión de Cobertura Futbolística (Matchpoint)

</div>

Base URL: `http://localhost:3000` · Formato: JSON · Fechas: `YYYY-MM-DDTHH:mm:ss`

Los `PUT` son parciales: los campos que no se envían se mantienen. Errores: `400` datos inválidos, `404` no existe, `409` conflicto (relaciones o reglas), `500` error interno. Todos los errores responden `{ "error": "...", "detalles": [...] }`.

## Endpoints pedidos

| Endpoint | Método | Descripción |
|-----------|-----------|-----------|
| /partidos | GET | Obtiene el listado de partidos (filtros `?estado=` y `?idEquipo=`) |
| /partidos | POST | Registra un nuevo partido |
| /partidos/{id} | PUT | Modifica un partido existente |
| /partidos/{id} | DELETE | Elimina un partido |
| /equipos | GET | Obtiene los equipos registrados (filtros `?pais=` y `?nombre=`) |
| /equipos | POST | Registra un nuevo equipo |
| /equipos/{id} | PUT | Modifica un equipo |
| /equipos/{id} | DELETE | Elimina un equipo |
| /notas | GET | Obtiene las notas registradas (filtro `?idPartido=`) |
| /notas | POST | Registra una nueva nota |
| /notas/{id} | PUT | Modifica una nota |
| /notas/{id} | DELETE | Elimina una nota |
| /eventos | GET | Obtiene los eventos de un partido (`?idPartido=`) |
| /eventos | POST | Registra eventos del partido |
| /articulos/generar | POST | Genera artículos desde notas |
| /estadisticas | GET | Obtiene estadísticas básicas |
| /predicciones/{idPartido} | GET | Genera predicciones simples |

## Endpoints extra (los usa el front)

| Endpoint | Método | Descripción |
|-----------|-----------|-----------|
| / | GET | Comprueba que la API está funcionando |
| /equipos/{id} | GET | Un equipo |
| /partidos/{id} | GET | Un partido con los nombres de los equipos |
| /notas/{id} | GET | Una nota |
| /articulos | GET | Lista de artículos generados (`?idPartido=`) |
| /articulos/{id} | GET / DELETE | Un artículo / lo elimina |
| /jugadores | GET / POST | Lista (`?idEquipo=`) / registra jugadores |
| /jugadores/{id} | GET / PUT / DELETE | Un jugador / lo modifica / lo elimina |

## Cuerpos de ejemplo

**POST /equipos**
```json
{ "nombre": "River Plate", "pais": "Argentina", "ciudad": "Buenos Aires", "formacion": "4-3-3", "escudo": "https://..." }
```
Obligatorios: `nombre`, `pais`.

**POST /jugadores**
```json
{ "idEquipo": 1, "nombre": "Nicolás Herrera", "posicion": "Delantero", "numero": 9, "fechaNacimiento": "2000-05-10", "nacionalidad": "Argentina" }
```
Obligatorios: `idEquipo`, `nombre`. Posición: `Arquero | Defensor | Mediocampista | Delantero`.

**POST /partidos**
```json
{ "idLocal": 1, "idVisitante": 2, "fecha": "2026-12-20T21:00:00", "estadio": "Estadio Monumental" }
```
Obligatorios: `idLocal`, `idVisitante`, `fecha`. Opcionales: `estado` (`Programado` por defecto, `En juego`, `Finalizado`, `Suspendido`), `golesLocal`, `golesVisitante`.
Reglas: local y visitante distintos; un partido `Finalizado` necesita los dos goles.

**PUT /partidos/{id}** (ej.: finalizar un partido)
```json
{ "estado": "Finalizado" }
```

**POST /eventos**
```json
{ "idPartido": 1, "idEquipo": 1, "idJugador": 1, "tipo": "Gol", "minuto": 15 }
```
Tipos: `Gol | Penal | Gol en contra | Amarilla | Roja | Cambio`. `idJugador` es opcional y debe pertenecer al equipo.

**Qué impacta en la base de datos** (en una sola transacción): se inserta el evento; si es un gol, se suma al marcador del partido (en un gol en contra suma el rival); y si el partido estaba `Programado` pasa a `En juego`. No se pueden agregar eventos a un partido `Finalizado` (409).

**POST /notas**
```json
{ "idPartido": 1, "titulo": "River se quedó con el clásico", "contenido": "Texto de la nota...", "autor": "Francisco Lencina" }
```
Obligatorios: `titulo`, `contenido`. `idPartido` es opcional.

**POST /articulos/generar**
```json
{ "idNota": 1 }
```
o bien `{ "idPartido": 1 }` para armar un solo artículo con todas las notas del partido. Redacta el título y el cuerpo con el resultado, los goles, las tarjetas y el texto de las notas, y lo guarda en la tabla `Articulos`.

**GET /estadisticas** devuelve `resumen` (totales, goles, promedio, tarjetas), `tablaPosiciones` (PJ, PG, PE, PP, GF, GC, DG, Pts a partir de los partidos finalizados) y `goleadores` (top 10).

**GET /predicciones/{idPartido}** devuelve las probabilidades de local, empate y visitante, el marcador sugerido, los goles esperados y el historial directo entre los equipos. Se calcula con los últimos 5 partidos finalizados de cada equipo y una ventaja de local.

## Eliminaciones y relaciones

- `DELETE /partidos/{id}`: borra sus eventos; las notas y los artículos se conservan sin partido.
- `DELETE /notas/{id}`: los artículos generados se conservan.
- `DELETE /jugadores/{id}`: sus eventos se conservan sin jugador.
- `DELETE /equipos/{id}`: responde `409` si el equipo tiene jugadores, partidos o eventos.
