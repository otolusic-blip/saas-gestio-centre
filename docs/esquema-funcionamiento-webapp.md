# Esquema de funcionamiento de la webApp

## Arquitectura general

```mermaid
flowchart LR
    U[Usuario en navegador] -->|HTTP y navegación| N[Next.js]
    N --> P[Páginas y componentes de servidor]
    N --> A[Rutas API y Server Actions]
    P --> PR[Prisma Client]
    A --> PR
    PR -->|DATABASE_URL| DB[(PostgreSQL)]

    P -->|Datos consultados| C[AppShell cliente]
    C -->|Navegación y eventos de UI| N

    N --> AUTH[NextAuth: credenciales y sesión JWT]
    AUTH --> PR
```

## Inicio de sesión y carga de la aplicación

```mermaid
sequenceDiagram
    actor Usuario
    participant Web as Navegador / Next.js
    participant Login as API /api/login
    participant Auth as NextAuth
    participant Prisma
    participant DB as PostgreSQL

    Usuario->>Web: Introduce correo y contraseña
    Web->>Login: POST con credenciales
    Login->>Prisma: Busca cuenta, membresías y espacios
    Prisma->>DB: Consulta
    DB-->>Prisma: Cuenta y contextos disponibles
    Prisma-->>Login: Datos de la cuenta
    Login->>Login: bcrypt compara la contraseña

    alt Hay varios espacios
        Login-->>Web: Solicita elegir centro o espacio
        Usuario->>Web: Selecciona contexto
        Web->>Login: Reenvía credenciales y contexto
    end

    Login->>Auth: signIn(credentials, contexto)
    Auth->>Prisma: Valida cuenta y acceso
    Prisma->>DB: Consulta cuenta y relaciones
    DB-->>Auth: Datos necesarios
    Auth->>Auth: Comprueba contraseña y crea claims JWT
    Auth-->>Web: Sesión autenticada

    Web->>Auth: Solicita página protegida
    Auth-->>Web: Sesión, rol y contexto
    Web->>Prisma: Consulta datos de la página
    Prisma->>DB: Consulta o modificación
    DB-->>Web: Resultado
    Web-->>Usuario: Página renderizada
```

## Relaciones principales de la base de datos

```mermaid
erDiagram
    COMPTE_USUARI ||--o{ USUARI : "tiene membresías"
    CENTRE ||--o{ USUARI : "incluye"
    USUARI ||--o| DOCENT : "perfil"
    USUARI ||--o| ALUMNE : "perfil"

    CENTRE ||--o{ GRUP : "organiza"
    CENTRE ||--o{ MATERIA : "define"
    CENTRE ||--o{ ALUMNE : "matricula"
    CENTRE ||--o{ DOCENT : "incluye"
    GRUP ||--o{ ALUMNE : "agrupa"
    GRUP }o--o{ MATERIA : "ofrece"
    DOCENT }o--o{ MATERIA : "imparte"

    COMPTE_USUARI ||--o| ESPAI_PERSONAL : "puede tener"
    ESPAI_PERSONAL ||--o{ ESDEVENIMENT_PERSONAL : "agenda"
    ESPAI_PERSONAL ||--o{ QUADERN_PERSONAL : "cuadernos"
    QUADERN_PERSONAL ||--o{ ALUMNE_PERSONAL : "alumnos"
    QUADERN_PERSONAL ||--o{ AVALUACIO_PERSONAL : "evaluaciones"
    AVALUACIO_PERSONAL ||--o{ NOTA_PERSONAL : "notas"
    ALUMNE_PERSONAL ||--o{ NOTA_PERSONAL : "recibe"

    CENTRE ||--o{ ESDEVENIMENT_CENTRE : "agenda"
    ESDEVENIMENT_CENTRE ||--o{ ASSIGNACIO_ESDEVENIMENT : "asignaciones"
    USUARI ||--o{ ASSIGNACIO_ESDEVENIMENT : "recibe"
```

## Lectura rápida

- El navegador se comunica con Next.js; no accede directamente a PostgreSQL.
- Las páginas de servidor, rutas API y Server Actions acceden a datos usando Prisma.
- NextAuth valida credenciales y conserva el rol y el contexto activo en una sesión JWT.
- `CompteUsuari` es la identidad global. `Usuari` vincula esa cuenta con un centro y su rol.
- Los datos de centros, espacios personales y plataforma se consultan según el contexto activo.
