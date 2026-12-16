import { createContext, useContext } from 'react'

// Focus compartido con toda la app: el temporizador y el registro de sesiones.
// Así cualquier tarjeta (learnings, rutinas, tareas) puede empezar un Focus o mostrar
// cuánto tiempo se le ha dedicado, sin pasar datos de componente en componente.
export const FocusContext = createContext(null)
export const useFocus = () => useContext(FocusContext)
