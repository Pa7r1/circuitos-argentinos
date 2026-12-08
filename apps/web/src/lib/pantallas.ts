/*
 * Cargadores de las pantallas diferidas, en un módulo aparte de `main.tsx` para
 * que el mapa pueda adelantar la descarga de la ficha sin importar el punto de
 * entrada (eso sería una dependencia circular).
 *
 * Solo el mapa va en el paquete inicial: es lo primero que ve todo el mundo. El
 * resto baja al entrar, y la ficha antes, apenas se toca un pin.
 */
export const cargarFicha = () => import('../features/circuit-detail/CircuitPage');
export const cargarRestablecer = () => import('../features/auth/RestablecerPage');
export const cargarTerminos = () => import('../features/legal/TerminosPage');
export const cargarPrivacidad = () => import('../features/legal/PrivacidadPage');
export const cargarProponer = () => import('../features/proponer/ProponerPage');
export const cargarAdmin = () => import('../features/admin/AdminPage');
