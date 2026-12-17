# Documentación de Funcionalidades — Frontend (Tourist-Places / TingoGo)

Este documento recopila de forma exhaustiva todas las funcionalidades que ofrece el Frontend de la plataforma turística **Tourist-Places (TingoGo)**, diferenciando claramente entre:

- **✅ Implementado (Conectado al Backend):** Funcionalidad operativa e integrada con la API REST.
- **⚠️ Implementado Parcialmente / Solo Frontend (Mock o `localStorage`):** Interfaz y/o lógica local disponible, pero con datos ficticios, persistencia únicamente local o desconectada de otros módulos/API.
- **❌ No Implementado / Pendiente:** Funcionalidades anunciadas en la interfaz, previstas por la arquitectura o faltantes para completar el flujo real.

---

## 1. Visión General y Arquitectura

| Aspecto | Detalle |
| :--- | :--- |
| **Framework** | Angular `^21.0.0` (Standalone Components + Lazy Loading por rutas) |
| **Estilos e Iconografía** | Bootstrap `^5.3.8`, Bootstrap Icons `^1.13.1`, SCSS |
| **Visualización de Datos** | ECharts `^6.1.0` (usado en Analítica de Itinerarios y Publicidad) + barras CSS en Dashboard |
| **API Base configurada** | `https://localhost:7099/api` (`src/environment/environment.ts`) |
| **Pruebas** | Vitest `^4.0.8` (solo plantilla base en `src/app/app.spec.ts`) |

### Mapa de Rutas

| Ruta | Módulo / Componente | Layout | Protección |
| :--- | :--- | :--- | :--- |
| `/` | `HomePage` (Catálogo público) | `MainLayout` | Pública |
| `/detail/:id` | `DetailPage` (Detalle de destino y reseñas) | `MainLayout` | Pública |
| `/itinerary` | `ItineraryPage` (Planificador de viaje) | `MainLayout` | Pública |
| `/admin/login` | `LoginPage` (Acceso administrativo) | Sin layout | Pública |
| `/admin/dashboard` | `DashboardPage` (KPIs y resumen) | `AdminLayout` | `adminAuthGuard` |
| `/admin/workers` | `WorkersPage` (CRUD de trabajadores) | `AdminLayout` | `adminAuthGuard` |
| `/admin/place` | `PlacePage` (Listado de lugares) | `AdminLayout` | `adminAuthGuard` |
| `/admin/place/new-place` | `NewPlacePage` (Registrar lugar) | `AdminLayout` | `adminAuthGuard` |
| `/admin/place/edit/:id` | `EditPlacePage` (Editar lugar) | `AdminLayout` | `adminAuthGuard` |
| `/admin/place/detail/:id` | `DetailPlacePage` (Vista previa admin) | `AdminLayout` | `adminAuthGuard` |
| `/admin/reviews` | `ReviewsPage` (Moderación de reseñas) | `AdminLayout` | `adminAuthGuard` |
| `/admin/itinerary` | `ItineraryPage` Admin (Analítica de itinerarios) | `AdminLayout` | `adminAuthGuard` |
| `/admin/publicity` | `PublicityPage` (Publicidad y patrocinadores) | `AdminLayout` | `adminAuthGuard` |
| `/admin/configuration` | `ConfigurationPage` (Portada y fondo de login) | `AdminLayout` | `adminAuthGuard` |
| `/**` | Redirección comodín a `/` | — | — |

---

## 2. Resumen Ejecutivo del Estado por Módulo

| Módulo | Vista / Ruta | Estado Global | Conexión Backend |
| :--- | :--- | :---: | :--- |
| **Portal Público — Inicio** | `/` | ⚠️ Parcial | Catálogo, filtros y hero conectados; publicidad y botón de itinerario son mock |
| **Portal Público — Detalle** | `/detail/:id` | ⚠️ Parcial | Info y envío de reseñas conectados; negocios cercanos mock y sin carga directa por ID |
| **Portal Público — Mi Itinerario** | `/itinerary` | ⚠️ Solo Frontend | Sin API; persistencia en `localStorage` con datos semilla y sponsors mock |
| **Admin — Login y Seguridad** | `/admin/login` | ⚠️ Parcial | Login/Logout conectados; falta interceptor JWT, RBAC y recuperar contraseña |
| **Admin — Dashboard** | `/admin/dashboard` | ✅ Implementado | Conectado a `GET /api/Dashboard/metrics` (detalles menores estáticos en header) |
| **Admin — Trabajadores** | `/admin/workers` | ✅ Implementado | CRUD completo y resumen conectados a `/api/Auth/*` |
| **Admin — Lugares Turísticos** | `/admin/place/*` | ✅ Implementado | CRUD completo conectado a `/api/Places/*` (con detalles menores pendientes) |
| **Admin — Moderación de Reseñas** | `/admin/reviews` | ✅ Implementado | Listado, filtros, aprobación y rechazo conectados a `/api/Review/*` |
| **Admin — Configuración** | `/admin/configuration` | ✅ Implementado | Carga y guardado de portada y fondo login conectados a `/api/Configuration/*` |
| **Admin — Analítica de Itinerarios** | `/admin/itinerary` | ❌ Solo Maqueta (Mock) | Sin servicio ni endpoints; 6 registros hardcodeados |
| **Admin — Publicidad y Negocios** | `/admin/publicity` | ❌ Solo Prototipo (Mock) | CRUD únicamente en memoria; sin API ni sincronización con el portal público |

---

## 3. Portal Público (Turistas)

### 3.1. Layout Principal y Barra de Navegación (`MainLayout`, `NavbarComponent`)

- **✅ Implementado:**
  - Estructura fija superior (`navbar fixed-top`) con marca `TOURIST`.
  - Enlace directo al planificador de viaje (`/itinerary` — *"Mi Itinerario"*).
  - Enlace de acceso al inicio de sesión administrativo (`/admin/login`).
- **❌ No Implementado / Pendiente:**
  - Enlaces de búsqueda rápida y bolsa/favoritos están comentados en `navbar.component.html`.
  - El logo usa `href="#"` en lugar de `routerLink="/"` para regresar al inicio sin recargar/alterar el hash.
  - No muestra contador de destinos guardados en *"Mi Itinerario"*.
  - No existe pie de página (`footer`) institucional con información de contacto o redes sociales.
  - No existe registro/inicio de sesión para turistas (todo el portal público es anónimo).

---

### 3.2. Página de Inicio / Catálogo Turístico (`HomePage` — `/`)

#### ✅ Funcionalidades Implementadas (Conectadas al Backend)
- **Hero dinámico:** Carga título principal (`titleMain`), subtítulo (`subtitle`) e imagen de fondo (`urlImageMain`) desde `GET /api/Configuration`, con textos e imagen de respaldo (`img/selva3.png`).
- **Buscador reactivo:** Campo de búsqueda con antirrebote (`debounceTime(350)` y `distinctUntilChanged()`) más botón manual *"Buscar"*, consultando `GET /api/Places/tourist-list`.
- **Filtro dinámico por categorías:** Carga categorías desde `GET /api/Places/categories` y permite filtrar por categoría específica o ver *"Todos"*.
- **Catálogo paginado de destinos:** Muestra tarjetas responsivas (9 atractivos por página) con imagen principal, categoría, nombre y ubicación, estado de carga (`spinner`), estado vacío y controles de paginación (*Anteriores / Siguientes*).
- **Navegación al detalle:** Al hacer clic en una tarjeta navega a `/detail/:id` enviando el objeto completo en `router state`.

#### ⚠️ Funcionalidades Parciales / Mock
- **Carrusel automático de publicidad patrocinada:** Renderiza un carrusel Bootstrap con cambio cada 4.5 s e indicadores, y botón funcional de contacto vía WhatsApp (`https://wa.me/51...`). Sin embargo, los 3 anuncios (`anunciosPublicitarios`) están **hardcodeados** en `home.page.ts` y no provienen del backend ni del módulo `/admin/publicity`.
- **Botón y Modal *"Agregar a mi Itinerario"*:** Cada tarjeta abre un modal Bootstrap para elegir el día (opciones fijas: Día 1 a Día 4), pero al confirmar (`confirmarAgregarItinerario()`) **solo muestra un `alert()`**; no guarda el destino en `localStorage` ni en backend, ni lo agrega a la vista `/itinerary`.

#### ❌ Funcionalidades No Implementadas / Pendientes
- **Sistema de Favoritos:** Existen los métodos `toggleFavorito`, `esFavorito` y el `Set` `favoritosLocales` en `home.page.ts`, pero no están enlazados en el HTML ni persisten en almacenamiento local o backend.
- **Conexión real de publicidad:** Consumir campañas activas con alcance global desde el backend.
- **Integración real con el planificador de itinerarios:** Guardar el destino seleccionado en el día correspondiente del itinerario activo y leer dinámicamente la cantidad de días configurados por el usuario.

---

### 3.3. Detalle del Atractivo Turístico (`DetailPage` — `/detail/:id`)

#### ✅ Funcionalidades Implementadas (Conectadas al Backend)
- **Visualización completa del destino:** Hero con fotografía principal, botón *"Regresar"*, categoría, nombre, ubicación, reseña descriptiva, galería de fotografías, bloque de recomendaciones y chips de actividades disponibles.
- **Panel lateral de información de visita:** Horario de atención, tarifas diferenciadas (adultos y niños) y botón directo a Google Maps (`linkGoogleMaps`).
- **Sección de reseñas de la comunidad:** Botón *"Ver Reseñas"* con desplazamiento suave (`scrollIntoView`), listado de comentarios con calificación en estrellas y mensaje cuando no hay opiniones.
- **Publicación de nuevas opiniones:** Formulario con nombre opcional (por defecto *"Turista Anónimo"*), selector interactivo de 1 a 5 estrellas y caja de comentario, conectado a `POST /api/Places/add-comment` con actualización inmediata en pantalla.

#### ⚠️ Funcionalidades Parciales / Mock
- **Sección *"Negocios Cercanos a este Destino"*:** Muestra 3 tarjetas de comercios con botón de chat por WhatsApp funcional y enlace *"Anúnciate aquí"*. Sin embargo, la lista `negociosCercanos` está **100% hardcodeada** en `detail.page.ts` (se muestran siempre los mismos 3 comercios sin importar el destino visitado) y el enlace *"Anúnciate aquí"* apunta a un número fijo (`51987654321`).

#### ❌ Funcionalidades No Implementadas / Pendientes
- **Carga directa por URL (`GET /api/Places/{id}`):** Si un usuario accede directamente a `/detail/5` (por ejemplo, desde un enlace compartido) o recarga la página sin `history.state`, el componente no consulta el backend y redirige automáticamente a `/`.
- **Estado dinámico del destino:** El badge del panel lateral muestra el texto fijo *"Abierto al Público"* en lugar de leer `destinoSeleccionado.destinationState`.
- **Botón *"Agregar a mi Itinerario"*:** No existe en la página de detalle.
- **Renderizado estructurado de recomendaciones:** `recommendations` está tipado como `string[]`, pero se interpola directamente (`{{ destinoSeleccionado.recommendations }}`) en lugar de iterarse como lista.
- **Visor ampliado (Lightbox) de galería:** Las imágenes de la galería no tienen zoom ni carrusel al hacer clic.
- **Nota sobre moderación en reseñas:** Al enviar un comentario nuevo, se inserta inmediatamente en la lista local (`comments.unshift(...)`) aunque en el backend las reseñas pasan por flujo de moderación (`Pendiente` -> `Aprobado`); falta indicar al turista si su opinión quedó pendiente de aprobación.

---

### 3.4. Planificador *"Mi Itinerario de Viaje"* (`ItineraryPage` — `/itinerary`)

#### ⚠️ Funcionalidades Implementadas en Frontend (Solo `localStorage` + Datos Mock)
- **Configuración global del viaje:** Edición del título del itinerario y selección de `Fecha Inicio` y `Fecha Fin`, sincronizando automáticamente la cantidad de días (con límite de 15 días) y mostrando fechas formateadas (`es-PE`) en cada pestaña.
- **Gestión de días:** Seleccionar día activo, añadir nuevos días y eliminar días (con renumeración automática y validación de mínimo 1 día).
- **Gestión de atractivos por día:** Visualización ordenada, edición de horarios exactos (`startTime` y `endTime`), eliminación de atractivos y alerta inteligente cuando un día acumula 4 o más atractivos.
- **Interacción Drag & Drop:**
  - Reordenar atractivos dentro del mismo día.
  - Mover atractivos a otro día arrastrando la tarjeta sobre las pestañas de días (validando duplicados).
  - Arrastrar hoteles y restaurantes desde el panel lateral hacia la zona de logística diaria.
- **Logística diaria (Hospedaje y Alimentación):** Campos editables para Hotel, Desayuno, Almuerzo y Cena, botones rápidos de asignación (menú desplegable para restaurantes y botón *"Usar"* para hoteles) y botón *"Aplicar a Todos"* para replicar el hotel en todos los días del viaje.
- **Cálculo de presupuesto:** Suma de entradas del día activo y cálculo del presupuesto total estimado del viaje (entradas + S/. 100 estimados por noche con hotel + S/. 60 diarios estimados en comidas).
- **Integración con Google Maps:** Botón *"Ver Ruta en Maps"* que construye y abre una ruta multipunto (`https://www.google.com/maps/dir/...`) con todos los destinos del día activo.
- **Persistencia local:** Guardado automático en `localStorage` bajo la clave `tingogo_user_itinerary_mock`, inicializado con un itinerario semilla de ejemplo (*Cueva de las Lechuzas*).

#### ❌ Funcionalidades No Implementadas / Pendientes
- **Persistencia en Backend:** No existe servicio HTTP ni endpoints para guardar, recuperar, compartir o sincronizar itinerarios del turista en base de datos, ni registro de telemetría para alimentar la analítica de `/admin/itinerary`.
- **Integración con el catálogo de destinos:** No se pueden agregar destinos reales desde `HomePage` ni desde un buscador interno de atractivos en `/itinerary`.
- **Directorio patrocinado dinámico:** `hotelesDisponibles` (2 hoteles) y `restaurantesDisponibles` (3 restaurantes) están **hardcodeados**; no se sincronizan con `/admin/publicity` ni con el backend.
- **Persistencia de fechas:** `startDate` y `endDate` no se guardan en el modelo de `localStorage`, por lo que se reinician a la fecha actual al recargar.
- **Cálculo real de costos de alojamiento/alimentación:** El presupuesto usa montos fijos estimados (S/. 100/noche y S/. 60/día) en vez de precios reales o configurables por el usuario.
- **Corrección de impresión/exportación PDF:**
  - El botón *"Imprimir Día Actual"* (`modoImpresionCompleto = false`) termina imprimiendo **todos los días** porque las reglas `@media print` ocultan `.no-print` y muestran `.print-container` (que itera todos los días).
  - Al pulsar *"Imprimir Todo el Viaje"* (`modoImpresionCompleto = true`), la bandera no vuelve a `false` después de `window.print()`, dejando oculta la vista normal de edición hasta recargar o pulsar el otro botón.
- **Compartir itinerario:** No existe opción para exportar enlace compartible o enviar resumen por WhatsApp.

---

## 4. Panel Administrativo (`/admin`)

### 4.1. Autenticación, Seguridad y Layout (`LoginPage`, `adminAuthGuard`, `AdminLayout`, `SidebarComponent`)

#### ✅ Funcionalidades Implementadas
- **Inicio de sesión administrativo (`/admin/login`):** Formulario reactivo con validación de correo y contraseña (mín. 6 caracteres), fondo dinámico desde `GET /api/Configuration`, consumo de `POST /api/Auth/login`, guardado de `token`, `userName` y `userRole` en `localStorage`, redirección a `/admin/dashboard` y manejo de mensajes de error.
- **Protección básica de rutas:** `adminAuthGuard` bloquea el acceso a `/admin/*` si no existe `token` en `localStorage` y redirige a `/admin/login`.
- **Layout administrativo responsivo:** Barra lateral (`SidebarComponent`) fija en escritorio y desplegable con botón hamburguesa + overlay en móvil/tablet.
- **Cierre de sesión:** Consume `POST /api/Auth/logout`, limpia `token`, `userName` y `userRole` de `localStorage` y redirige a `/admin/login` (incluso si falla la petición al servidor).

#### ❌ Funcionalidades No Implementadas / Pendientes
- **Recuperación de contraseña:** El enlace *"¿Olvidó su contraseña?"* en `login.page.html` apunta a `href="#"` sin flujo ni vista implementada.
- **HTTP Interceptor para JWT:** No existe ningún `HttpInterceptor` en `app.config.ts` ni en los servicios para inyectar automáticamente el encabezado `Authorization: Bearer <token>` en las peticiones hacia la API, ni para interceptar respuestas `401 Unauthorized` / `403 Forbidden`.
- **Validación de vigencia del token:** `adminAuthGuard` únicamente comprueba que `localStorage.getItem('token')` no esté vacío; no valida expiración (`exp`) ni formato del JWT.
- **Control de acceso basado en roles (RBAC):** Aunque el backend maneja roles (`Super Administrador`, `Editor de Contenido`, `Personal de Soporte`) y se guarda `userRole`, el frontend no restringe menús ni rutas según el rol.
- **Perfil dinámico en el Sidebar:** El bloque de usuario del footer de `sidebar.component.html` muestra textos estáticos (*"Administrador"*, *"admin@tingogo.com"*, avatar *"A"*) en lugar de leer el usuario autenticado.
- **Redirección inversa en Login:** Si un administrador ya está autenticado y entra a `/admin/login`, no redirige automáticamente al dashboard.

---

### 4.2. Dashboard Administrativo (`DashboardPage` — `/admin/dashboard`)

#### ✅ Funcionalidades Implementadas (Conectadas al Backend)
- **Métricas KPI en tiempo real:** Consumo consolidado de `GET /api/Dashboard/metrics` mostrando:
  1. Lugares Totales.
  2. Trabajadores.
  3. Reseñas Aprobadas.
  4. Reseñas Por Moderar.
- **Gráfico de reseñas por lugar:** Gráfico de barras proporcionales en CSS calculado dinámicamente sobre `chartData`, con tooltip al pasar el cursor y etiquetas truncadas.
- **Operaciones rápidas:** Accesos directos a *"Agregar Nuevo Lugar"* (`/admin/place/new-place`) y *"Dar de alta a Administrador"* (`/admin/workers`).
- **Tabla de reseñas pendientes:** Listado de opiniones pendientes de aprobación con enlace directo al módulo de moderación (`/admin/reviews`).

#### ❌ Funcionalidades No Implementadas / Pendientes
- **Encabezado dinámico:** La fecha en la esquina superior derecha está hardcodeada como *"Julio 2026"* y el saludo muestra *"Admin"* en vez del nombre real del trabajador logueado.
- **Acciones inline y filtros:** No permite aprobar/rechazar reseñas directamente desde el dashboard, ni filtrar métricas por rango de fechas, ni exportar reportes.

---

### 4.3. Gestión de Trabajadores (`WorkersPage` + Modales — `/admin/workers`)

#### ✅ Funcionalidades Implementadas (Conectadas al Backend)
- **Tarjetas resumen por rol:** Carga contadores de Super Administradores, Editores de Contenido y Personal de Soporte, además de los catálogos maestros de roles y estados (`GET /api/Auth/summary`).
- **Tabla paginada con búsqueda y filtros:** Búsqueda por nombre, correo o DNI; filtros por rol y estado; paginación (10 registros por página) vía `GET /api/Auth/list`.
- **Registrar trabajador (`NewWorkerModalComponent`):** Formulario con nombre, DNI (máx. 8 caracteres), rol dinámico, correo y contraseña temporal (`POST /api/Auth/register`).
- **Editar trabajador (`EditWorkerModalComponent`):** Edición de nombre, DNI, rol, correo y estado (`PUT /api/Auth/update`).
- **Eliminar trabajador (`DeleteWorkerModalComponent`):** Modal de confirmación destructiva con borrado permanente (`DELETE /api/Auth/delete/{id}`).

#### ❌ Funcionalidades No Implementadas / Pendientes
- **Cambio/restablecimiento de contraseña:** El modal de edición no incluye campo para cambiar contraseña (envía `password: ""` según comentario explícito en `edit-worker-modal.component.ts`).
- **Botón rápido de activar/suspender cuenta:** El método `alternarEstadoTrabajador()` está programado en `workers.page.ts`, pero no tiene botón en la tabla (el cambio de estado solo es accesible abriendo el modal de edición).
- **Antirrebote (debounce) y notificaciones visuales:** La búsqueda dispara una petición por cada tecla presionada (sin `debounceTime`), y los errores/éxitos del CRUD no muestran feedback visual en pantalla (solo `console.error`).
- **Detalle individual de trabajador:** El servicio expone `getUserDetails(id)` (`GET /api/Auth/details/{id}`), pero no se utiliza en la interfaz.

---

### 4.4. Gestión de Lugares Turísticos (`PlacePage`, `NewPlacePage`, `EditPlacePage`, `DetailPlacePage`)

#### ✅ Funcionalidades Implementadas (Conectadas al Backend)
- **Listado administrativo (`/admin/place`):**
  - Grilla paginada (6 lugares/página) conectada a `GET /api/Places/list`.
  - Búsqueda reactiva con debounce (350 ms), filtro por categoría dinámica (`GET /api/Places/categories`) y filtro por estado (`Abierto al Público` / `Cerrado Temporalmente`).
  - Acciones por tarjeta: Ver detalle, Editar y Eliminar con modal (`DeleteModalComponent` -> `DELETE /api/Places/delete/{id}`).
- **Registro de nuevo lugar (`/admin/place/new-place`):**
  - Formulario completo: título, ciudad/distrito, categoría, días de atención, hora apertura/cierre (convertidas a formato 12h AM/PM), descripción, recomendaciones, tarifas adulto/niño y estado de disponibilidad (`POST /api/Places/register`).
  - **Gestión dinámica de actividades:** Agregar/eliminar actividades personalizadas tipo chips (con prevención de duplicados).
  - **Galería multimedia:** Carga múltiple de imágenes convertidas a Base64 (el backend las sube a ImgBB), indicador de *"Portada"* en la primera foto y eliminación individual.
  - **Asistente de geolocalización con Google Maps:** Abre Google Maps centrado en Tingo María, escucha el evento `focus` para capturar automáticamente el enlace del portapapeles, extrae coordenadas `@lat,lng` vía RegEx y renderiza vista previa en `<iframe>`.
- **Edición de lugar (`/admin/place/edit/:id`):**
  - Carga datos existentes (incluyendo parseo inverso de horarios 12h a inputs `time` 24h, actividades, galería y mapa) y guarda actualizaciones vía `PUT /api/Places/update`.
- **Vista previa administrativa (`/admin/place/detail/:id`):**
  - Galería interactiva con visor principal y miniaturas seleccionables, reseña, actividades, recomendaciones, tarifario, horario, estado de visibilidad, mapa embebido y acceso directo a edición.

#### ⚠️ Limitaciones y Funcionalidades Pendientes
- **Rating y opiniones hardcodeados en el listado:** En `place.page.html`, todas las tarjetas muestran el valor fijo `4.8 (15 opiniones)` sin datos reales del backend.
- **Carga por ID poco escalable en Editar y Detalle:** Tanto `EditPlacePage` como `DetailPlacePage` cargan `getPagedPlaces({ pageNumber: 1, pageSize: 100 })` y buscan con `.find()` en memoria en lugar de consumir un endpoint `GET /api/Places/{id}` (fallaría si existen más de 100 lugares).
- **Nombre del lugar ausente en modal de borrado:** `DeleteModalComponent` recibe `@Input() placeName`, pero no lo muestra en `delete-modal.component.html`.
- **CRUD de Categorías de Lugares:** No existe interfaz para crear, editar o eliminar categorías turísticas (solo lectura).
- **Mejoras de formulario pendientes:**
  - Falta estado de carga (`guardando`) y deshabilitación del botón de guardar en `NewPlacePage` y `EditPlacePage` (riesgo de envíos duplicados).
  - No permite reordenar imágenes ni elegir cuál foto es la portada sin borrar las anteriores.
  - Sin validación de tamaño máximo o tipo MIME al seleccionar imágenes.
  - Los enlaces acortados de Google Maps (`maps.app.goo.gl`) se guardan, pero no generan vista previa en el `<iframe>`.
  - Validaciones de formulario mínimas (solo valida que existan `title` e `idCategory`).

---

### 4.5. Moderación de Reseñas (`ReviewsPage` — `/admin/reviews`)

#### ✅ Funcionalidades Implementadas (Conectadas al Backend)
- **Pestañas por estado:** Alternancia entre reseñas `Pendientes` y `Aprobadas` con contador total de la pestaña activa.
- **Búsqueda y paginación:** Buscador con debounce (350 ms) por turista o lugar y paginación (5 reseñas por página) conectada a `GET /api/Review/list`.
- **Aprobación de reseñas:** Botón *"Aprobar"* para reseñas en estado pendiente (`PUT /api/Review/approve/{id}`), con indicador de procesamiento y actualización inmediata de la lista.
- **Rechazo / Eliminación de reseñas:** Modal personalizado de confirmación con borrado definitivo en base de datos (`DELETE /api/Review/reject/{id}`).

#### ❌ Funcionalidades No Implementadas / Pendientes
- **Filtros avanzados:** No permite filtrar por lugar turístico específico ni por calificación (1 a 5 estrellas).
- **Acciones masivas:** No permite seleccionar varias reseñas para aprobarlas o rechazarlas en lote.
- **Respuesta administrativa o auditoría:** No permite responder públicamente a un comentario ni consultar un historial de reseñas rechazadas (el rechazo elimina físicamente el registro).

---

### 4.6. Análisis de Itinerarios (`ItineraryPage` Admin — `/admin/itinerary`)

#### ⚠️ Qué ofrece actualmente (100% Mock / Maqueta Visual)
- **Gráfico comparativo anual (ECharts):** Gráfico de barras horizontales comparando cuántas veces fue añadido cada atractivo a itinerarios en 2025 vs 2026 (responsivo al redimensionamiento de ventana).
- **Tabla analítica con buscador local:** Muestra ID, nombre, categoría, costo de entrada, total 2025 y barra de progreso/tendencia 2026 para 6 destinos ficticios, con filtro en memoria por nombre o categoría.

#### ❌ Funcionalidades No Implementadas / Pendientes
- **Integración total con Backend:** No existe `ItineraryAnalyticsService` ni endpoints en la API; los 6 registros (`placesData`) son estáticos.
- **Filtros y exportación:** Falta selector de año/rango de fechas, filtro por categoría, paginación y exportación de reportes (CSV/Excel/PDF).
- **Visualización de itinerarios creados:** No permite auditar itinerarios reales generados por usuarios ni métricas de duración promedio de viaje o presupuesto promedio.

---

### 4.7. Gestión de Publicidad y Negocios (`PublicityPage` — `/admin/publicity`)

#### ⚠️ Qué ofrece actualmente (Prototipo CRUD 100% en Memoria / Sin Persistencia)
- **KPIs dinámicos en memoria:** Total de patrocinadores, ingresos mensuales activos (suma de cuotas de negocios activos), solicitudes pendientes y campañas activas.
- **Gráfico de distribución por categoría (ECharts):** Gráfico de dona que se actualiza en vivo al crear o eliminar negocios en memoria.
- **Tabla de anunciantes con buscador local:** Filtra en memoria por nombre de negocio, categoría o propietario, mostrando alcance (`Global` o `Por Atractivo`), contacto WhatsApp, cuota mensual y estado (`Activo`, `Pendiente`, `Suspendido`).
- **Flujo completo de modales en memoria:**
  1. Modal **Crear / Editar** negocio (con campo condicional *"Atractivo Turístico Asociado"* cuando el alcance es `Por Atractivo`).
  2. Modal **Ver Detalle** (ficha del patrocinador con enlace directo a WhatsApp del propietario).
  3. Modal **Confirmación** para aprobar solicitud pendiente, suspender/reactivar campaña o eliminar registro.

#### ❌ Funcionalidades No Implementadas / Pendientes
- **Persistencia en Backend:** No existe servicio HTTP ni endpoints API; todos los cambios se pierden al recargar la página.
- **Sincronización real con el Portal Público:** Aunque la interfaz muestra un badge *"Sistema de sincronización con itinerarios activo"*, **no existe ninguna conexión real** con:
  - El carrusel de anuncios en `HomePage` (`/`).
  - Los negocios cercanos en `DetailPage` (`/detail/:id`).
  - El directorio arrastrable de hoteles y restaurantes en `ItineraryPage` (`/itinerary`).
- **Campos comerciales faltantes para publicar en el portal:** El formulario actual no solicita imagen/banner del negocio, título promocional, subtítulo/descripción corta, dirección física, distancia al atractivo, rango de precios ni calificación (datos que sí muestran las tarjetas del portal público).
- **Catálogos dinámicos:** Tanto `categories` como `touristPlaces` están hardcodeados en `publicity.page.ts` en lugar de cargarse desde la API (`PlaceService`).
- **Paginación, filtros avanzados y gestión de pagos:** Falta paginación de tabla, filtros por estado/categoría/alcance, fecha de vencimiento de campaña e historial de facturación/pagos.

---

### 4.8. Configuración del Sistema (`ConfigurationPage` — `/admin/configuration`)

#### ✅ Funcionalidades Implementadas (Conectadas al Backend)
- **Carga de parámetros globales:** Consume `GET /api/Configuration`.
- **Tarjeta 1 — Portada Principal (Landing):** Edición de título principal, subtítulo e imagen de fondo con previsualización inmediata en Base64 y guardado independiente mediante `POST /api/Configuration/save-hero`.
- **Tarjeta 2 — Fondo de Inicio de Sesión:** Selección de imagen con previsualización en Base64 y guardado independiente mediante `POST /api/Configuration/save-login-bg`.
- **Feedback personalizado:** Modal propio de éxito, advertencia y error (en reemplazo de `alert()`).

#### ❌ Funcionalidades No Implementadas / Pendientes
- **Validación de archivos en cliente:** Los textos indican límites recomendados (*Máx. 2MB* / *Máx. 3MB* y resolución `1920x1080px`), pero no se valida el peso ni las dimensiones del archivo antes de enviarlo en Base64.
- **Parámetros globales adicionales:** No permite configurar el número oficial de WhatsApp de TingoGo (usado en el gancho comercial *"Anúnciate aquí"*), datos de contacto, redes sociales ni modo mantenimiento.

---

## 5. Mapa de Endpoints API (Consumidos vs. Faltantes)

### 5.1. Endpoints Actualmente Consumidos por el Frontend

| Servicio Frontend | Método y Endpoint | Estado de Uso |
| :--- | :--- | :--- |
| `TouristPlaceService` | `GET /api/Places/tourist-list` | ✅ En uso (`HomePage`) |
| `TouristPlaceService` | `POST /api/Places/add-comment` | ✅ En uso (`DetailPage`) |
| `PlaceService` | `GET /api/Places/categories` | ✅ En uso (`HomePage`, `PlacePage`, `NewPlacePage`, `EditPlacePage`) |
| `PlaceService` | `GET /api/Places/list` | ✅ En uso (`PlacePage`, `EditPlacePage`, `DetailPlacePage`) |
| `PlaceService` | `POST /api/Places/register` | ✅ En uso (`NewPlacePage`) |
| `PlaceService` | `PUT /api/Places/update` | ✅ En uso (`EditPlacePage`) |
| `PlaceService` | `DELETE /api/Places/delete/{id}` | ✅ En uso (`PlacePage`) |
| `AuthenticationService` | `POST /api/Auth/login` | ✅ En uso (`LoginPage`) |
| `AuthenticationService` | `POST /api/Auth/logout` | ✅ En uso (`SidebarComponent`) |
| `AuthenticationService` | `GET /api/Auth/summary` | ✅ En uso (`WorkersPage`) |
| `AuthenticationService` | `GET /api/Auth/list` | ✅ En uso (`WorkersPage`) |
| `AuthenticationService` | `POST /api/Auth/register` | ✅ En uso (`WorkersPage`) |
| `AuthenticationService` | `PUT /api/Auth/update` | ✅ En uso (`WorkersPage`) |
| `AuthenticationService` | `DELETE /api/Auth/delete/{id}` | ✅ En uso (`WorkersPage`) |
| `AuthenticationService` | `GET /api/Auth/details/{id}` | ⚠️ Definido en servicio, sin uso en UI |
| `ReviewService` | `GET /api/Review/list` | ✅ En uso (`ReviewsPage`) |
| `ReviewService` | `PUT /api/Review/approve/{id}` | ✅ En uso (`ReviewsPage`) |
| `ReviewService` | `DELETE /api/Review/reject/{id}` | ✅ En uso (`ReviewsPage`) |
| `DashboardService` | `GET /api/Dashboard/metrics` | ✅ En uso (`DashboardPage`) |
| `ConfigurationService` | `GET /api/Configuration` | ✅ En uso (`HomePage`, `LoginPage`, `ConfigurationPage`) |
| `ConfigurationService` | `POST /api/Configuration/save-hero` | ✅ En uso (`ConfigurationPage`) |
| `ConfigurationService` | `POST /api/Configuration/save-login-bg` | ✅ En uso (`ConfigurationPage`) |

### 5.2. Servicios / Endpoints Faltantes en el Frontend para Completar los Módulos Pendientes

1. **Detalle individual de atractivo:** `GET /api/Places/{id}` (para carga directa en `/detail/:id`, `/admin/place/detail/:id` y `/admin/place/edit/:id`).
2. **Módulo de Publicidad y Negocios Patrocinados:** CRUD administrativo (`/api/Publicity` o `/api/Sponsors`) y consulta pública filtrada por alcance (`Global` para Home, `Por Atractivo` para Detalle, y Hoteles/Restaurantes para Itinerario).
3. **Módulo de Itinerarios:** Persistencia/compartición de itinerarios públicos y registro/consulta de analíticas de inclusión en itinerarios para `/admin/itinerary`.
4. **Recuperación de contraseña:** Solicitud y restablecimiento de clave para el flujo *"¿Olvidó su contraseña?"*.
5. **Gestión de Categorías:** CRUD de categorías de atractivos turísticos (opcional si se desea administrar desde el panel).

---

## 6. Aspectos Transversales y Deuda Técnica Identificada

- **Seguridad HTTP y Sesión:** Falta implementar un interceptor funcional (`HttpInterceptorFn`) para adjuntar el Bearer Token y manejar sesiones expiradas (`401`), así como validación de expiración de JWT y guardias por rol (RBAC).
- **Activos estáticos faltantes:** El código referencia imágenes de respaldo que no existen en la carpeta `public/`:
  - `assets/img/placeholder.jpg` (referenciada en `home.page.html`, `detail.page.html`, `place.page.html` y `detail-place.page.html`).
  - `img/portada2.jpg` (fallback en `login.page.ts`).
  - Actualmente solo existen `public/favicon.ico` y `public/img/selva3.png`.
- **Modelos sin uso o duplicados:**
  - `src/app/features/home/models/destination.model.ts` y `src/app/features/home/models/nearby-business.model.ts` no están siendo importados por los componentes activos (en `detail.page.ts` se declaró una interfaz local `NearbyBusiness` diferente).
  - `PagedResultDto<T>` está duplicado en `authentication.model.ts` y `place.model.ts`.
- **Configuración de entornos:** Solo existe `src/environment/environment.ts` apuntando a `https://localhost:7099/api`; no hay archivo de entorno de producción (`environment.prod.ts`) ni `fileReplacements` configurado en `angular.json`.
- **Pruebas automatizadas:** No existen pruebas unitarias ni E2E para páginas, componentes o servicios; `src/app/app.spec.ts` conserva la prueba por defecto generada por Angular CLI (`"Hello, Tourist-Places-FrontEnd"`).
- **Consistencia de notificaciones e idioma:**
  - `src/index.html` tiene `<html lang="en">` y `<title>TouristPlacesFrontEnd</title>` en lugar de español y marca oficial.
  - Coexisten `alert()`/`confirm()` nativos del navegador (`HomePage`, `DetailPage`, `ItineraryPage`, `WorkersPage`, `NewPlacePage`, `EditPlacePage`, `ReviewsPage`) junto a modales personalizados (`ConfigurationPage`, `ReviewsPage`, `PublicityPage`).
