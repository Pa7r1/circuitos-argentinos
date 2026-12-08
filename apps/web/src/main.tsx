import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import ReactDOM from 'react-dom/client';
import {
  createBrowserRouter,
  createRoutesFromElements,
  Outlet,
  Route,
  RouterProvider,
} from 'react-router-dom';
import { AvisoActualizacion } from './components/AvisoActualizacion';
import { LimiteDeError } from './components/LimiteDeError';
import { ToastProvider } from './components/Toast';
import { RequestError } from './lib/api';
import { vigilarChunksAusentes } from './lib/recarga-por-chunk';
import { registrarServiceWorker } from './lib/registrar-sw';
import {
  cargarAdmin,
  cargarFicha,
  cargarPrivacidad,
  cargarProponer,
  cargarRestablecer,
  cargarTerminos,
} from './lib/pantallas';
import { MapPage } from './features/map/MapPage';
import { NoEncontrado } from './features/NoEncontrado';
import './index.css';

// todo menos el mapa se carga al entrar, para no pesar en su arranque (ver lib/pantallas.ts)
const CircuitPage = React.lazy(() => cargarFicha().then((m) => ({ default: m.CircuitPage })));
const RestablecerPage = React.lazy(() =>
  cargarRestablecer().then((m) => ({ default: m.RestablecerPage })),
);
const TerminosPage = React.lazy(() => cargarTerminos().then((m) => ({ default: m.TerminosPage })));
const PrivacidadPage = React.lazy(() =>
  cargarPrivacidad().then((m) => ({ default: m.PrivacidadPage })),
);
const ProponerPage = React.lazy(() => cargarProponer().then((m) => ({ default: m.ProponerPage })));
const AdminPage = React.lazy(() => cargarAdmin().then((m) => ({ default: m.AdminPage })));

/*
 * Antes de montar nada: la vigilancia de chunks tiene que estar puesta antes del
 * primer import diferido, y el registro del service worker es lo que convierte
 * una publicación nueva en un aviso en pantalla en vez de una pestaña zombi.
 */
vigilarChunksAusentes();
registrarServiceWorker();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // los 4xx son respuestas legítimas (el 401 del peaje, un slug que no existe):
      // reintentarlas solo suma demora. Los cortes de red y los 5xx sí se reintentan,
      // porque la API del plan gratuito puede estar despertando.
      retry: (intentos, error) => {
        if (error instanceof RequestError && error.statusCode < 500) return false;
        return intentos < 2;
      },
      refetchOnWindowFocus: false,
    },
  },
});

/*
 * Router de datos y no <BrowserRouter>: es el único modo en que React Router hace
 * caso a `viewTransition` en los enlaces. Con <BrowserRouter> la prop se ignoraba
 * en silencio y la transición entre el mapa y la ficha nunca se disparaba.
 *
 * El límite de error va DENTRO del layout: el router de datos tiene su propio
 * límite por ruta, y sin esto un fallo de pantalla mostraba el error genérico de
 * React Router en vez del "Volver a cargar" de la app.
 */
function Layout() {
  return (
    <LimiteDeError>
      <React.Suspense fallback={<div className="p-6 text-center">Cargando…</div>}>
        <Outlet />
      </React.Suspense>
    </LimiteDeError>
  );
}

const router = createBrowserRouter(
  createRoutesFromElements(
    <Route element={<Layout />}>
      <Route path="/" element={<MapPage />} />
      <Route path="/circuitos/:slug" element={<CircuitPage />} />
      <Route path="/restablecer" element={<RestablecerPage />} />
      <Route path="/proponer" element={<ProponerPage />} />
      <Route path="/terminos" element={<TerminosPage />} />
      <Route path="/privacidad" element={<PrivacidadPage />} />
      <Route path="/admin" element={<AdminPage />} />
      {/*
        Comodín. Sin esta ruta, una dirección inexistente no encontraba nada
        que pintar y la pantalla quedaba en blanco: parecía la app rota y no
        una página que no existe.
      */}
      <Route path="*" element={<NoEncontrado />} />
    </Route>,
  ),
);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        {/* por dentro del ToastProvider y del aviso de actualización: si lo que
            falla es una pantalla, el botón de "Volver a cargar" tiene que seguir
            estando, y el aviso de versión nueva también */}
        <RouterProvider router={router} />
        <AvisoActualizacion />
      </ToastProvider>
    </QueryClientProvider>
  </React.StrictMode>,
);
