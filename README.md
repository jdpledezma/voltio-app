# Voltio — App de campo (PWA offline)

Aplicación web instalable para técnicos de soporte ISP. Permite generar tickets de falla, llevar el control de materiales usados (sumados automáticamente por día, semana o mes y enlazados a cada ticket) y consultar el historial de fallas por período.

Todo funciona **sin conexión** y los datos se guardan **solo en el dispositivo**.

## Funcionalidad

- **Inicio (nuevo ticket)**: formulario con pegado de texto crudo y botón **Extraer datos** (reconoce reportes de WhatsApp, formato antiguo con emojis/marcas Unicode y texto tipo tabla). Autoguardado del borrador (localStorage) para no perder lo escrito si se cierra la app.
- **Materiales usados**: selector en hoja inferior con búsqueda sin tildes, incremento/decremento por unidad y cantidad editable. Se pueden añadir códigos desconocidos que ya vinieran en el texto.
- **Generar reporte**: guarda el ticket en IndexedDB y copia al portapapeles un texto plano listo para WhatsApp, **sin emojis**, con secciones solo si tienen contenido y separador final `----------------`. Si el navegador bloquea la copia, el reporte se puede copiar después desde el detalle o el historial.
- **Materiales (pestaña)**: agregado automático por **Día / Semana / Mes** (semana inicia lunes), navegación de períodos, estadísticas, detalle desplegable con enlaces a los tickets que aportaron cada material y exportación a CSV.
- **Historial (pestaña)**: agrupado por fecha, filtros **Todo / Día / Semana / Mes**, búsqueda por texto (ticket, cliente, contrato, falla, materiales) y vista de detalle con reporte completo, edición y eliminación.
- **Edición**: carga el ticket en el formulario, conserva `createdAt` y actualiza `updatedAt` y los agregados de materiales.
- **Ajustes**: nombre del técnico, tipos de falla, catálogo de materiales, respaldo/restauración en JSON y migración opcional desde la versión anterior.
- **PWA**: manifest, iconos, service worker con precache y actualización automática (registro manual vía `virtual:pwa-register`, comprobación de updates cada hora).

## Stack

Vite + Preact + TypeScript + `@preact/signals` + `idb` (IndexedDB) + `vite-plugin-pwa` + Inter variable (autoalojada). CSS propio con tokens de marca Voltio.

## Desarrollo

Requiere Node 20+ (si `node` no está en el `PATH`, en este equipo está en `~/.local/node/bin`):

```bash
export PATH="$HOME/.local/node/bin:$PATH"
npm install
npm run dev        # servidor de desarrollo
npm run build      # typecheck + build a dist/
npm run preview    # sirve dist/ en http://127.0.0.1:4173
npm run typecheck  # solo TypeScript
```

## Instalación y despliegue

- Publica el contenido de `dist/` en cualquier hosting estático con **HTTPS** (o usa `npm run preview` en local).
- En Android/Chrome: menú → **Instalar aplicación** (también aparece un botón de instalación en Ajustes cuando el navegador lo permite).
- Las actualizaciones se toman solas: al detectar un nuevo service worker la app se recarga y reemplaza el precache. En la primera visita hace falta conexión; luego abre y funciona sin red.

## Datos y respaldo

- **IndexedDB `voltio-db`**: almacenes `tickets` y `settings`.
- **Borrador**: `localStorage['voltio.draft.v1']` (se limpia al generar o cancelar).
- **Respaldo**: Ajustes → *Exportar respaldo* genera `voltio-respaldo-AAAA-MM-DD.json`; *Importar respaldo* reemplaza los datos previos tras confirmar.
- **Migración opcional**: si existen datos de la app anterior en `localStorage` (`fieldtech.history`, `fieldtech.usage-v1`), Ajustes muestra *Migrar datos anteriores* y evita duplicar tickets ya migrados.

## Personalización pendiente

- **Tipos de falla** y **catálogo de materiales**: los valores por defecto (12 tipos de falla de ejemplo y el catálogo de 24 materiales de la versión anterior) están en `src/lib/defaults.ts`. También se pueden editar desde **Ajustes** sin tocar código.
- Los iconos de la app están en `public/icons/` (192, 512, maskable y apple-touch-icon).

## Estructura

```
src/
  lib/        lógica pura: parse, report, dates, aggregate, backup, legacy, db, defaults
  state/      store global (signals), borrador, acciones de tickets/ajustes
  screens/    TicketForm, MaterialsScreen, HistoryScreen
  components/ Header, Logo, BottomNav, Toasts, Welcome, MaterialModal, TicketDetail, SettingsScreen, Icons
  styles/     global.css (tokens de marca Voltio)
public/       manifest base, iconos y favicons
```
