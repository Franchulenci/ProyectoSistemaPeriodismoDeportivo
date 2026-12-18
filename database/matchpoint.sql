-- =====================================================================
-- MATCHPOINT - SISTEMA DE GESTIÓN DE COBERTURA FUTBOLÍSTICA
-- Script de base de datos para SQL SERVER
--
-- CÓMO USARLO (en SSMS):
--   1) Si ya tenés tu base creada, cambiá "MatchPoint" por su nombre en las
--      dos primeras secciones y en el .env (DB_DATABASE).
--   2) Ejecutá todo el script. Se puede correr más de una vez: no pisa nada.
--   3) La tabla EQUIPOS respeta la que ya tenías (IdEquipo, Nombre, Escudo,
--      País, Ciudad, Formacion). Si ya existe, no se toca.
--   4) Al final hay DATOS DE EJEMPLO (opcionales) para probar rápido.
-- =====================================================================

IF DB_ID(N'MatchPoint') IS NULL
    CREATE DATABASE MatchPoint;
GO

USE MatchPoint;
GO

-- =====================================================================
-- TABLAS
-- =====================================================================

IF OBJECT_ID(N'dbo.Equipos', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Equipos (
        IdEquipo    INT IDENTITY(1,1) NOT NULL,
        Nombre      NVARCHAR(100) NOT NULL,
        Escudo      NVARCHAR(255) NULL,
        [País]      NVARCHAR(50)  NOT NULL,
        Ciudad      NVARCHAR(100) NULL,
        Formacion   NVARCHAR(20)  NULL,
        CONSTRAINT PK_Equipos PRIMARY KEY (IdEquipo)
    );
END
GO

IF OBJECT_ID(N'dbo.Jugadores', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Jugadores (
        IdJugador        INT IDENTITY(1,1) NOT NULL,
        IdEquipo         INT NOT NULL,
        Nombre           NVARCHAR(100) NOT NULL,
        Posicion         NVARCHAR(20) NULL,
        Numero           INT NULL,
        FechaNacimiento  DATE NULL,
        Nacionalidad     NVARCHAR(50) NULL,
        CONSTRAINT PK_Jugadores PRIMARY KEY (IdJugador),
        CONSTRAINT FK_Jugadores_Equipos FOREIGN KEY (IdEquipo) REFERENCES dbo.Equipos (IdEquipo),
        CONSTRAINT CK_Jugadores_Posicion CHECK (Posicion IN (N'Arquero', N'Defensor', N'Mediocampista', N'Delantero')),
        CONSTRAINT CK_Jugadores_Numero CHECK (Numero BETWEEN 1 AND 99)
    );
END
GO

IF OBJECT_ID(N'dbo.Partidos', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Partidos (
        IdPartido       INT IDENTITY(1,1) NOT NULL,
        IdLocal         INT NOT NULL,
        IdVisitante     INT NOT NULL,
        Fecha           DATETIME2(0) NOT NULL,
        Estadio         NVARCHAR(100) NULL,
        Estado          NVARCHAR(20) NOT NULL CONSTRAINT DF_Partidos_Estado DEFAULT (N'Programado'),
        GolesLocal      INT NULL,
        GolesVisitante  INT NULL,
        CONSTRAINT PK_Partidos PRIMARY KEY (IdPartido),
        CONSTRAINT FK_Partidos_Local FOREIGN KEY (IdLocal) REFERENCES dbo.Equipos (IdEquipo),
        CONSTRAINT FK_Partidos_Visitante FOREIGN KEY (IdVisitante) REFERENCES dbo.Equipos (IdEquipo),
        CONSTRAINT CK_Partidos_Equipos CHECK (IdLocal <> IdVisitante),
        CONSTRAINT CK_Partidos_Estado CHECK (Estado IN (N'Programado', N'En juego', N'Finalizado', N'Suspendido')),
        CONSTRAINT CK_Partidos_Goles CHECK (ISNULL(GolesLocal, 0) >= 0 AND ISNULL(GolesVisitante, 0) >= 0)
    );
END
GO

IF OBJECT_ID(N'dbo.Eventos', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Eventos (
        IdEvento     INT IDENTITY(1,1) NOT NULL,
        IdPartido    INT NOT NULL,
        IdEquipo     INT NOT NULL,
        IdJugador    INT NULL,
        Tipo         NVARCHAR(20) NOT NULL,
        Minuto       INT NOT NULL,
        Descripcion  NVARCHAR(255) NULL,
        CONSTRAINT PK_Eventos PRIMARY KEY (IdEvento),
        CONSTRAINT FK_Eventos_Partidos FOREIGN KEY (IdPartido) REFERENCES dbo.Partidos (IdPartido) ON DELETE CASCADE,
        CONSTRAINT FK_Eventos_Equipos FOREIGN KEY (IdEquipo) REFERENCES dbo.Equipos (IdEquipo),
        CONSTRAINT FK_Eventos_Jugadores FOREIGN KEY (IdJugador) REFERENCES dbo.Jugadores (IdJugador),
        CONSTRAINT CK_Eventos_Tipo CHECK (Tipo IN (N'Gol', N'Penal', N'Gol en contra', N'Amarilla', N'Roja', N'Cambio')),
        CONSTRAINT CK_Eventos_Minuto CHECK (Minuto BETWEEN 0 AND 130)
    );
END
GO

IF OBJECT_ID(N'dbo.Notas', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Notas (
        IdNota     INT IDENTITY(1,1) NOT NULL,
        IdPartido  INT NULL,
        Titulo     NVARCHAR(150) NOT NULL,
        Contenido  NVARCHAR(MAX) NOT NULL,
        Autor      NVARCHAR(100) NULL,
        Fecha      DATETIME2(0) NOT NULL CONSTRAINT DF_Notas_Fecha DEFAULT (SYSDATETIME()),
        CONSTRAINT PK_Notas PRIMARY KEY (IdNota),
        CONSTRAINT FK_Notas_Partidos FOREIGN KEY (IdPartido) REFERENCES dbo.Partidos (IdPartido)
    );
END
GO

IF OBJECT_ID(N'dbo.Articulos', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Articulos (
        IdArticulo       INT IDENTITY(1,1) NOT NULL,
        IdNota           INT NULL,
        IdPartido        INT NULL,
        Titulo           NVARCHAR(200) NOT NULL,
        Contenido        NVARCHAR(MAX) NOT NULL,
        FechaGeneracion  DATETIME2(0) NOT NULL CONSTRAINT DF_Articulos_Fecha DEFAULT (SYSDATETIME()),
        CONSTRAINT PK_Articulos PRIMARY KEY (IdArticulo),
        CONSTRAINT FK_Articulos_Notas FOREIGN KEY (IdNota) REFERENCES dbo.Notas (IdNota),
        CONSTRAINT FK_Articulos_Partidos FOREIGN KEY (IdPartido) REFERENCES dbo.Partidos (IdPartido)
    );
END
GO

-- =====================================================================
-- DATOS DE EJEMPLO (OPCIONAL - nombres y resultados inventados)
-- =====================================================================

INSERT INTO Equipos (Nombre, Escudo, [País], Ciudad, Formacion)
SELECT v.Nombre, NULL, v.Pais, v.Ciudad, v.Formacion
FROM (VALUES
    (N'River Plate',    N'Argentina', N'Buenos Aires', N'4-3-3'),
    (N'Boca Juniors',   N'Argentina', N'Buenos Aires', N'4-4-2'),
    (N'Racing Club',    N'Argentina', N'Avellaneda',   N'4-3-3'),
    (N'Independiente',  N'Argentina', N'Avellaneda',   N'4-4-2'),
    (N'San Lorenzo',    N'Argentina', N'Buenos Aires', N'4-2-3-1'),
    (N'Estudiantes',    N'Argentina', N'La Plata',     N'4-4-2')
) AS v (Nombre, Pais, Ciudad, Formacion)
WHERE NOT EXISTS (SELECT 1 FROM Equipos e WHERE e.Nombre = v.Nombre);
GO

INSERT INTO Jugadores (IdEquipo, Nombre, Posicion, Numero, Nacionalidad)
SELECT e.IdEquipo, v.Nombre, v.Posicion, v.Numero, N'Argentina'
FROM (VALUES
    (N'River Plate',   N'Nicolás Herrera',    N'Delantero',     9),
    (N'River Plate',   N'Julián Paredes',     N'Mediocampista', 10),
    (N'Boca Juniors',  N'Franco Ledesma',     N'Delantero',     9),
    (N'Boca Juniors',  N'Lucas Benítez',      N'Mediocampista', 8),
    (N'Racing Club',   N'Maximiliano Cardozo', N'Delantero',    11),
    (N'Racing Club',   N'Agustín Molina',     N'Mediocampista', 5),
    (N'Independiente', N'Gonzalo Sosa',       N'Delantero',     9),
    (N'Independiente', N'Facundo Ibarra',     N'Defensor',      4),
    (N'San Lorenzo',   N'Matías Vega',        N'Delantero',     7),
    (N'San Lorenzo',   N'Santiago Luna',      N'Mediocampista', 6),
    (N'Estudiantes',   N'Joaquín Peralta',    N'Delantero',     10),
    (N'Estudiantes',   N'Bruno Medina',       N'Defensor',      3)
) AS v (Equipo, Nombre, Posicion, Numero)
INNER JOIN Equipos e ON e.Nombre = v.Equipo
WHERE NOT EXISTS (SELECT 1 FROM Jugadores j WHERE j.Nombre = v.Nombre);
GO

-- Partidos, eventos y notas de ejemplo (solo si todavía no hay partidos cargados)
IF NOT EXISTS (SELECT 1 FROM Partidos)
BEGIN
    DECLARE @River INT = (SELECT TOP 1 IdEquipo FROM Equipos WHERE Nombre = N'River Plate');
    DECLARE @Boca INT = (SELECT TOP 1 IdEquipo FROM Equipos WHERE Nombre = N'Boca Juniors');
    DECLARE @Racing INT = (SELECT TOP 1 IdEquipo FROM Equipos WHERE Nombre = N'Racing Club');
    DECLARE @Indep INT = (SELECT TOP 1 IdEquipo FROM Equipos WHERE Nombre = N'Independiente');
    DECLARE @SanLo INT = (SELECT TOP 1 IdEquipo FROM Equipos WHERE Nombre = N'San Lorenzo');
    DECLARE @Estu INT = (SELECT TOP 1 IdEquipo FROM Equipos WHERE Nombre = N'Estudiantes');

    DECLARE @Herrera INT = (SELECT TOP 1 IdJugador FROM Jugadores WHERE Nombre = N'Nicolás Herrera');
    DECLARE @Paredes INT = (SELECT TOP 1 IdJugador FROM Jugadores WHERE Nombre = N'Julián Paredes');
    DECLARE @Ledesma INT = (SELECT TOP 1 IdJugador FROM Jugadores WHERE Nombre = N'Franco Ledesma');
    DECLARE @Benitez INT = (SELECT TOP 1 IdJugador FROM Jugadores WHERE Nombre = N'Lucas Benítez');
    DECLARE @Cardozo INT = (SELECT TOP 1 IdJugador FROM Jugadores WHERE Nombre = N'Maximiliano Cardozo');
    DECLARE @Sosa INT = (SELECT TOP 1 IdJugador FROM Jugadores WHERE Nombre = N'Gonzalo Sosa');
    DECLARE @Vega INT = (SELECT TOP 1 IdJugador FROM Jugadores WHERE Nombre = N'Matías Vega');
    DECLARE @Luna INT = (SELECT TOP 1 IdJugador FROM Jugadores WHERE Nombre = N'Santiago Luna');
    DECLARE @Peralta INT = (SELECT TOP 1 IdJugador FROM Jugadores WHERE Nombre = N'Joaquín Peralta');
    DECLARE @Medina INT = (SELECT TOP 1 IdJugador FROM Jugadores WHERE Nombre = N'Bruno Medina');

    DECLARE @P1 INT, @P2 INT, @P3 INT, @P4 INT, @P5 INT, @P6 INT;

    -- 1) River 2 - 1 Boca
    INSERT INTO Partidos (IdLocal, IdVisitante, Fecha, Estadio, Estado, GolesLocal, GolesVisitante)
    VALUES (@River, @Boca, '2026-11-02T21:00:00', N'Estadio Monumental', N'Finalizado', 2, 1);
    SET @P1 = SCOPE_IDENTITY();

    INSERT INTO Eventos (IdPartido, IdEquipo, IdJugador, Tipo, Minuto) VALUES
        (@P1, @River, @Herrera, N'Gol', 15),
        (@P1, @Boca,  @Ledesma, N'Gol', 40),
        (@P1, @Boca,  @Benitez, N'Amarilla', 55),
        (@P1, @River, @Paredes, N'Gol', 78);

    -- 2) Racing 1 - 1 Independiente
    INSERT INTO Partidos (IdLocal, IdVisitante, Fecha, Estadio, Estado, GolesLocal, GolesVisitante)
    VALUES (@Racing, @Indep, '2026-11-02T19:00:00', N'Estadio Cilindro', N'Finalizado', 1, 1);
    SET @P2 = SCOPE_IDENTITY();

    INSERT INTO Eventos (IdPartido, IdEquipo, IdJugador, Tipo, Minuto) VALUES
        (@P2, @Racing, @Cardozo, N'Gol', 22),
        (@P2, @Indep,  @Sosa,    N'Gol', 67);

    -- 3) San Lorenzo 0 - 2 Estudiantes
    INSERT INTO Partidos (IdLocal, IdVisitante, Fecha, Estadio, Estado, GolesLocal, GolesVisitante)
    VALUES (@SanLo, @Estu, '2026-11-09T17:00:00', N'Nuevo Gasómetro', N'Finalizado', 0, 2);
    SET @P3 = SCOPE_IDENTITY();

    INSERT INTO Eventos (IdPartido, IdEquipo, IdJugador, Tipo, Minuto) VALUES
        (@P3, @Estu,  @Peralta, N'Gol', 30),
        (@P3, @SanLo, @Luna,    N'Roja', 70),
        (@P3, @Estu,  @Peralta, N'Gol', 81);

    -- 4) Boca 3 - 0 Racing
    INSERT INTO Partidos (IdLocal, IdVisitante, Fecha, Estadio, Estado, GolesLocal, GolesVisitante)
    VALUES (@Boca, @Racing, '2026-11-16T21:30:00', N'La Bombonera', N'Finalizado', 3, 0);
    SET @P4 = SCOPE_IDENTITY();

    INSERT INTO Eventos (IdPartido, IdEquipo, IdJugador, Tipo, Minuto) VALUES
        (@P4, @Boca, @Ledesma, N'Gol', 10),
        (@P4, @Boca, @Ledesma, N'Gol', 35),
        (@P4, @Boca, @Benitez, N'Penal', 60);

    -- 5) Independiente 1 - 2 River
    INSERT INTO Partidos (IdLocal, IdVisitante, Fecha, Estadio, Estado, GolesLocal, GolesVisitante)
    VALUES (@Indep, @River, '2026-11-23T20:00:00', N'Libertadores de América', N'Finalizado', 1, 2);
    SET @P5 = SCOPE_IDENTITY();

    INSERT INTO Eventos (IdPartido, IdEquipo, IdJugador, Tipo, Minuto) VALUES
        (@P5, @Indep, @Sosa,    N'Gol', 12),
        (@P5, @River, @Herrera, N'Gol', 44),
        (@P5, @River, @Herrera, N'Gol', 89);

    -- 6) Estudiantes 2 - 2 San Lorenzo
    INSERT INTO Partidos (IdLocal, IdVisitante, Fecha, Estadio, Estado, GolesLocal, GolesVisitante)
    VALUES (@Estu, @SanLo, '2026-11-30T18:00:00', N'Estadio UNO', N'Finalizado', 2, 2);
    SET @P6 = SCOPE_IDENTITY();

    INSERT INTO Eventos (IdPartido, IdEquipo, IdJugador, Tipo, Minuto) VALUES
        (@P6, @Estu,  @Peralta, N'Gol', 5),
        (@P6, @SanLo, @Vega,    N'Gol', 33),
        (@P6, @SanLo, @Vega,    N'Gol', 52),
        (@P6, @Estu,  @Medina,  N'Gol', 90);

    -- Próximos partidos (sin goles todavía)
    INSERT INTO Partidos (IdLocal, IdVisitante, Fecha, Estadio, Estado)
    VALUES
        (@River, @Racing, '2026-12-20T20:00:00', N'Estadio Monumental', N'Programado'),
        (@Boca,  @Estu,   '2026-12-21T18:30:00', N'La Bombonera', N'Programado');

    -- Notas de cobertura
    INSERT INTO Notas (IdPartido, Titulo, Contenido, Autor) VALUES
        (@P1, N'River se quedó con el clásico',
              N'Con goles de Herrera y Paredes, River dio vuelta el partido y mantuvo la ventaja en el Monumental. Boca descontó en el primer tiempo pero no pudo en el cierre.',
              N'Redacción'),
        (@P4, N'Boca goleó en La Bombonera',
              N'Ledesma anotó dos veces y Benítez convirtió de penal para una victoria sin discusión sobre Racing.',
              N'Redacción');
END
GO

PRINT 'Base MatchPoint lista.';
GO
