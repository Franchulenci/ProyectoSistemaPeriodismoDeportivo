# Conectar el front de Matchpoint (Blazor) con la API

Esta guía asume el proyecto **Blazor Web App (.NET 8)** de Matchpoint. La API tiene que estar corriendo (`npm start`) en `http://localhost:3000`.

## 1. Registrar el cliente HTTP

En `Program.cs`, antes de `builder.Build()`:

```csharp
builder.Services.AddHttpClient("MatchpointApi", cliente =>
{
    cliente.BaseAddress = new Uri("http://localhost:3000/");
});

builder.Services.AddScoped<MatchpointApi>();
```

> Si más adelante pasás a **Blazor WebAssembly**, el navegador llama a la API directo: la API ya trae CORS habilitado (`src/middlewares/cors.js`).

## 2. Modelos (los nombres coinciden con el JSON de la API)

Creá `Models/ApiModelos.cs`:

```csharp
namespace Matchpoint.Models;

public record Equipo(int IdEquipo, string Nombre, string? Escudo, string Pais, string? Ciudad, string? Formacion);

public record Jugador(int IdJugador, int IdEquipo, string Equipo, string Nombre, string? Posicion,
                      int? Numero, string? FechaNacimiento, string? Nacionalidad);

public record Partido(int IdPartido, int IdLocal, string Local, int IdVisitante, string Visitante,
                      string Fecha, string? Estadio, string Estado, int? GolesLocal, int? GolesVisitante);

public record Evento(int IdEvento, int IdPartido, int IdEquipo, string Equipo, int? IdJugador,
                     string? Jugador, string Tipo, int Minuto, string? Descripcion);

public record Nota(int IdNota, int? IdPartido, string Titulo, string Contenido, string? Autor, string Fecha);

public record Articulo(int IdArticulo, int? IdNota, int? IdPartido, string Titulo, string Contenido,
                      string FechaGeneracion);

public record FilaPosiciones(int IdEquipo, string Nombre, int PJ, int PG, int PE, int PP,
                             int GF, int GC, int DG, int Pts);

public record Goleador(int IdJugador, string Jugador, string Equipo, int Goles);

public record Estadisticas(JsonElement Resumen, List<FilaPosiciones> TablaPosiciones, List<Goleador> Goleadores);
```
(Agregá `using System.Text.Json;` arriba.)

## 3. Servicio que habla con la API

Creá `Services/MatchpointApi.cs`:

```csharp
using System.Net.Http.Json;
using Matchpoint.Models;

namespace Matchpoint.Services;

public class MatchpointApi
{
    private readonly HttpClient _http;

    public MatchpointApi(IHttpClientFactory fabrica) => _http = fabrica.CreateClient("MatchpointApi");

    // Lecturas
    public Task<List<Equipo>?> EquiposAsync() => _http.GetFromJsonAsync<List<Equipo>>("equipos");
    public Task<List<Jugador>?> JugadoresAsync(int? idEquipo = null) =>
        _http.GetFromJsonAsync<List<Jugador>>(idEquipo is null ? "jugadores" : $"jugadores?idEquipo={idEquipo}");
    public Task<List<Partido>?> PartidosAsync(string? estado = null) =>
        _http.GetFromJsonAsync<List<Partido>>(estado is null ? "partidos" : $"partidos?estado={estado}");
    public Task<List<Evento>?> EventosAsync(int idPartido) =>
        _http.GetFromJsonAsync<List<Evento>>($"eventos?idPartido={idPartido}");
    public Task<List<Nota>?> NotasAsync() => _http.GetFromJsonAsync<List<Nota>>("notas");
    public Task<List<Articulo>?> ArticulosAsync() => _http.GetFromJsonAsync<List<Articulo>>("articulos");
    public Task<Estadisticas?> EstadisticasAsync() => _http.GetFromJsonAsync<Estadisticas>("estadisticas");

    // Escrituras: devuelven true si la API respondió 2xx
    public async Task<bool> CrearEquipoAsync(string nombre, string pais, string? ciudad = null)
    {
        var r = await _http.PostAsJsonAsync("equipos", new { nombre, pais, ciudad });
        return r.IsSuccessStatusCode;
    }

    public async Task<bool> CrearPartidoAsync(int idLocal, int idVisitante, DateTime fecha, string? estadio = null)
    {
        var r = await _http.PostAsJsonAsync("partidos", new
        {
            idLocal,
            idVisitante,
            fecha = fecha.ToString("yyyy-MM-ddTHH:mm:ss"),
            estadio
        });
        return r.IsSuccessStatusCode;
    }

    public async Task<bool> RegistrarEventoAsync(int idPartido, int idEquipo, int? idJugador, string tipo, int minuto)
    {
        var r = await _http.PostAsJsonAsync("eventos", new { idPartido, idEquipo, idJugador, tipo, minuto });
        return r.IsSuccessStatusCode;
    }

    public async Task<bool> CrearNotaAsync(int? idPartido, string titulo, string contenido, string? autor)
    {
        var r = await _http.PostAsJsonAsync("notas", new { idPartido, titulo, contenido, autor });
        return r.IsSuccessStatusCode;
    }

    public async Task<Articulo?> GenerarArticuloAsync(int idNota)
    {
        var r = await _http.PostAsJsonAsync("articulos/generar", new { idNota });
        return r.IsSuccessStatusCode ? await r.Content.ReadFromJsonAsync<Articulo>() : null;
    }
}
```

`GetFromJsonAsync` ignora mayúsculas y minúsculas, así que `IdEquipo` del JSON se mapea a `IdEquipo` del record sin configurar nada. `PostAsJsonAsync` manda las propiedades en camelCase (`idLocal`, `idVisitante`...), que es lo que espera la API.

## 4. Usarlo en una página

Ejemplo: `Components/Pages/Equipos.razor`

```razor
@page "/equipos"
@rendermode InteractiveServer
@using Matchpoint.Models
@using Matchpoint.Services
@inject MatchpointApi Api

<h3>Equipos</h3>

@if (equipos is null)
{
    <p>Cargando...</p>
}
else
{
    <table class="table">
        <thead><tr><th>Nombre</th><th>País</th><th>Ciudad</th><th>Formación</th></tr></thead>
        <tbody>
        @foreach (var e in equipos)
        {
            <tr><td>@e.Nombre</td><td>@e.Pais</td><td>@e.Ciudad</td><td>@e.Formacion</td></tr>
        }
        </tbody>
    </table>
}

@code {
    private List<Equipo>? equipos;

    protected override async Task OnInitializedAsync() => equipos = await Api.EquiposAsync();
}
```

Agregá `@using Matchpoint.Models` y `@using Matchpoint.Services` también en `Components/_Imports.razor` para no repetirlos (reemplazá `Matchpoint` por el namespace real de tu proyecto).

## 5. Qué pantalla usa qué endpoint

| Pantalla del menú | Endpoints |
|---|---|
| Partidos (próximos, minuto a minuto, alineaciones) | `GET /partidos`, `GET /eventos?idPartido=`, `POST /eventos`, `GET /jugadores?idEquipo=` |
| Equipos | `GET /equipos`, `POST /equipos`, `PUT /equipos/{id}` |
| Jugadores | `GET /jugadores`, `POST /jugadores` |
| Notas | `GET /notas`, `POST /notas`, `PUT /notas/{id}`, `DELETE /notas/{id}` |
| Artículos | `GET /articulos`, `POST /articulos/generar` |
| Estadísticas | `GET /estadisticas`, `GET /predicciones/{idPartido}` |

## 6. Errores comunes

- **Connection refused / No se puede conectar:** la API no está corriendo o el puerto del `Uri` no coincide con el `PORT` del `.env`.
- **Los datos vienen vacíos:** revisá que el JSON coincida con el record (por ejemplo `Pais` sin tilde).
- **La API responde 400:** el cuerpo tiene un dato inválido. En `r.Content.ReadAsStringAsync()` viene el detalle de qué campo falló.
