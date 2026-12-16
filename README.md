# To-Do List · Habit Tracker

Aplicación de productividad hecha con **React 19** y **Vite**, con estética oscura inspirada en Liquid Glass de Apple.
Tiene dos secciones: una **To-Do List** y un **Habit Tracker**.

## Requisitos

- [Node.js](https://nodejs.org/) 20.19 o superior

## Puesta en marcha

```bash
npm install     # instala las dependencias (solo la primera vez)
npm run dev     # arranca el servidor de desarrollo
```

```bash
npm run build   # genera la versión de producción en /dist
npm run preview # sirve la versión de producción en local
```

## Funcionalidades

**To-Do List**
- Crear, editar, completar y eliminar tareas, con categoría, prioridad y fecha límite
- Filtros por estado y categoría, y búsqueda
- Racha diaria (streak) con calendario semanal, historial mensual y récords
- Gráfico *Productivity*: semanal, mensual y anual, comparación con el periodo anterior y tendencia (Overall / Tasks / Habits)

**Habit Tracker**
- Hábitos diarios con nombre, icono y color personalizables
- Un check por día; el reinicio diario no borra el historial
- Calendario de actividad por hábito (estilo contribuciones de GitHub)
- Racha actual, mejor racha, total de días y porcentaje de cumplimiento
- Eliminar archiva el hábito y conserva su historial (se puede restaurar)

**Interfaz**
- Cabecera tipo Dynamic Island
- Diseño responsive pensado también para móvil
- Animaciones suaves que respetan `prefers-reduced-motion`

## PWA (app instalable)

- `public/manifest.webmanifest`: nombre, colores, modo standalone, iconos y accesos directos.
- `public/sw.js`: Service Worker (solo en producción). Red primero para la página, caché para los archivos con hash; funciona sin conexión y nunca sirve una versión antigua si hay internet. No toca los datos.
- Para instalarla hace falta servirla por **HTTPS** (por ejemplo en Vercel, Netlify o GitHub Pages).

## Datos

Todo se guarda en el navegador (`localStorage`), con claves separadas:

| Clave | Contenido |
| --- | --- |
| `todo.tasks` | Tareas |
| `todo.streak.log` / `todo.streak.meta` | Registro de la racha de tareas |
| `todo.habits` | Hábitos |
| `todo.habits.log` | Registros diarios de cada hábito |

## Estructura

```
src/
├── App.jsx                 # secciones y composición general
├── index.css               # sistema de diseño y estilos
├── components/
│   ├── Header.jsx          # Dynamic Island y título de tareas
│   ├── TaskForm / TaskItem / TaskList / FilterBar
│   ├── streak/             # tarjeta de racha
│   ├── analytics/          # gráfico Productivity
│   ├── habits/             # Habit Tracker
│   └── ui/                 # Select, DatePicker, Popover, Segmented, Sheet
├── hooks/                  # useTasks, useStreak, useHabits, useSection, useToday…
└── utils/                  # fechas, rachas, estadísticas y hábitos (lógica pura)
```

## Sincronización entre dispositivos (Supabase)

- Proyecto de Supabase: **Productivity Hub**. Tabla `public.user_data`: una fila por colección
  (tareas, hábitos, rutinas, retos, Coins, notas y learnings del Knowledge Hub…) y usuario, con el mismo JSON que usa `localStorage`.
- Seguridad: RLS activado; cada usuario solo puede leer y modificar sus propias filas.
- La app sigue funcionando sin cuenta y sin conexión (`localStorage` es la base). Con sesión
  iniciada (Ajustes → Cuenta y sincronización), los cambios se suben ~0,8 s después y llegan
  al resto de dispositivos en tiempo real.
- Si dos dispositivos cambian lo mismo a la vez (p. ej. sin conexión), se combinan sin perder
  datos (`src/sync/merge.js`).
- La conexión está en `src/sync/config.js` (la clave publicable es pública por diseño).
- La apariencia y la sección abierta son preferencias de cada dispositivo y no se sincronizan.
