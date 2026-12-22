# Voltio — App de campo (PWA offline)

Aplicación web instalable para técnicos de soporte ISP. Permite generar tickets de falla, llevar el control de materiales usados (sumados automáticamente por día, semana o mes y enlazados a cada ticket) y consultar el historial de fallas por período.

Todo funciona **sin conexión** y los datos se guardan **solo en el dispositivo**.

## Funcionalidad

- **Bienvenida y equipo**: onboarding en dos pasos. La presentación explica qué hace Voltio y, al empezar, se configuran los nombres de los dos técnicos de la cuadrilla; esos nombres se usan como valor inicial del campo Técnicos en cada ticket nuevo.
- **Inicio (nuevo ticket)**: formulario con pegado de texto crudo (WhatsApp, logs o el reporte que genera Voltio) y botón **Extraer datos**. Antes de aplicar nada se abre una hoja de revisión donde eliges qué campos aplicar. El borrador se autoguarda (localStorage) y sobrevive cierres o recargas.
- **Materiales usados**: hoja inferior con búsqueda sin tildes, los materiales más usados primero, incremento con un toque, steppers grandes, cantidad editable y alta manual de códigos fuera del catálogo (solo para ese ticket).
- **Guardar y copiar**: el ticket se guarda primero en IndexedDB y luego se abre una pantalla de éxito con la vista previa del reporte, **Copiar texto** y **Nuevo ticket**. Si IndexedDB falla, no se muestra como guardado. El reporte es texto plano listo para WhatsApp, sin emojis, con secciones solo si tienen contenido y separador final `----------------`.
- **Materiales (pestaña)**: agregado automático por **Día / Semana / Mes** (la semana empieza el lunes), navegación de períodos, totales separados por **Unidades** y **Metros**, detalle desplegable con acceso directo a cada ticket de origen y exportación a CSV segura frente a fórmulas.
- **Historial (pestaña)**: agrupado por fecha, filtros **Día / Semana / Mes / Todo**, búsqueda por ticket, cliente, contrato, falla, observación, técnico y materiales. El detalle permite copiar, editar y eliminar con opción de **Deshacer** durante unos segundos.
- **Edición**: carga el ticket en el formulario, conserva `createdAt` y actualiza `updatedAt` y los agregados de materiales.
- **Ajustes**: nombres de la cuadrilla (Técnico 1 y Técnico 2), tipos de falla, catálogo de materiales, diagnóstico de respaldo (último respaldo y cambios pendientes), exportación/importación JSON y migración opcional desde la versión anterior. La importación descarga antes una copia automática de los datos actuales y reemplaza todo en una única transacción IndexedDB.
- **Accesibilidad y campo**: foco atrapado y restaurado en diálogos, fondo inerte, cierre con Escape y botón atrás, controles con semántica y objetivos táctiles de 44–48 px, contraste verificado, respeto a `prefers-reduced-motion`.
- **PWA**: manifest con iconos, atajos (Nuevo, Historial, Materiales) y `share_target`; service worker con precache y **actualización avisada**: cuando hay una versión nueva aparece un aviso y el técnico decide cuándo aplicarla. Se comprueba al recuperar conexión y cada hora. El registro del service worker se hace en tiempo ocioso y las pantallas secundarias se cargan bajo demanda (todos los chunks quedan precacheados para uso sin conexión).
- **Diseño**: sistema sobrio y minimalista; IBM Plex Sans para la interfaz e IBM Plex Mono para códigos y datos (ambas autoalojadas), papel cálido con tinta casi negra y un único acento verde profundo. Iconos de Phosphor. Sin sombras decorativas ni degradados: superficies planas, líneas finas y jerarquía por peso y tamaño.

## Stack

Vite + Preact + TypeScript + `@preact/signals` + `idb` (IndexedDB) + `vite-plugin-pwa`. CSS propio con tokens y fuentes autoalojadas. Pruebas unitarias con Vitest.

## Desarrollo

Requiere Node 20+ (si `node` no está en el `PATH`, en este equipo está en `~/.local/node/bin`):

```bash
export PATH="$HOME/.local/node/bin:$PATH"
npm ci
npm run dev          # servidor de desarrollo
npm run typecheck    # solo TypeScript
npm test             # pruebas unitarias (Vitest)
npm run test:watch   # pruebas en modo observación
npm run build        # typecheck + build a dist/
npm run preview      # sirve dist/ en http://127.0.0.1:4173
```

## Despliegue

- Publica el contenido de `dist/` en cualquier hosting estático con **HTTPS** (o usa `npm run preview` en local).
- La app usa rutas relativas y funciona en la raíz del dominio o en un subdirectorio. Para un subdirectorio define `VITE_BASE` en el build, por ejemplo `VITE_BASE=/voltio/ npm run build`; el manifest, el precache y el fallback de navegación se ajustan a esa base.
- `public/_headers` incluye una CSP estricta (sin scripts inline, sin conexiones a terceros) y cabeceras de seguridad para Netlify / Cloudflare Pages. Si usas otro hosting, replica esas cabeceras. Si publicas bajo un subdirectorio, ajusta las rutas `/sw.js` y `/assets/*` de ese archivo.
- En Android/Chrome: menú → **Instalar aplicación** (también aparece un botón en Ajustes cuando el navegador lo permite). En iPhone/iPad: **Compartir → Añadir a pantalla de inicio**; la app muestra esa guía.
- La primera visita necesita conexión; después abre y funciona sin red. Al publicar una versión nueva, la app avisa y aplica la actualización cuando el usuario lo decide (guardando antes borrador y ajustes).

## Datos y respaldo

- **IndexedDB `voltio-db` (versión 2)**: almacenes `tickets` (con índice `by-createdAt`), `settings` y `meta` (fecha y huella del último respaldo).
- **Borrador**: `localStorage['voltio.draft.v1']` (se guarda con debounce y al ocultar/cerrar la página; se limpia al guardar o cancelar).
- **Respaldo**: Ajustes → *Exportar respaldo* genera `voltio-respaldo-AAAA-MM-DD.json` con validación de tamaño, versión, campos y duplicados al importar. *Importar respaldo* pide confirmación, descarga `voltio-antes-de-importar-…json` con los datos actuales y luego reemplaza tickets, ajustes y metadatos de forma atómica.
- **Migración opcional**: si existen datos de la app anterior en `localStorage` (`fieldtech.history`, `fieldtech.usage-v1`), Ajustes muestra *Migrar datos anteriores* y evita duplicar tickets ya migrados.

## Personalización

- **Tipos de falla** y **catálogo de materiales**: los valores por defecto (12 tipos de falla de ejemplo y el catálogo de 24 materiales de la versión anterior) están en `src/lib/defaults.ts`. También se pueden editar desde **Ajustes** sin tocar código.
- Los iconos de la app están en `public/icons/` (192, 512, maskable y apple-touch-icon). El manifest se define en `vite.config.ts`.
- Los colores y tipografías se controlan con los tokens de `src/styles/global.css`.

## Estructura

```
src/
  lib/        lógica pura y pruebas: parse, report, dates, aggregate, backup,
              legacy, db, defaults, download, dialog, install, lazy
  state/      store global (signals), borrador, historial de navegación, PWA
  screens/    TicketForm, MaterialsScreen, HistoryScreen
  components/ Header, BottomNav, Logo, Toasts, Welcome, UpdateBanner,
              MaterialModal, ParseReview, TicketDetail, SettingsScreen, Icons
  styles/     global.css (sistema visual “instrumento de campo”)
public/       _headers, iconos y favicons
.github/      workflow de CI (typecheck, tests, build y presupuesto de bundle)
```
