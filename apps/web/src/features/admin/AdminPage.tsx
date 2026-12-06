import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import type { AdminCircuitDetail, AdminCircuitListItem, CircuitStatus } from '@circuitos/shared';
import { Button, ButtonLink } from '../../components/Button';
import { Field } from '../../components/Field';
import { Modal } from '../../components/Modal';
import { useToast } from '../../components/Toast';
import { api, mensajeParaPersona, RequestError } from '../../lib/api';
import { circuitKeys, useAdminCircuits, useAdminStats } from '../../lib/queries';
import { clearSession } from '../../lib/session';
import { useSession } from '../../lib/use-session';
import { CircuitForm } from './CircuitForm';
import { ArchivarModal } from './components/ArchivarModal';
import { BorrarModal } from './components/BorrarModal';
import { FilaCircuito } from './components/FilaCircuito';
import { LoginForm } from './components/LoginForm';
import { RechazarModal } from './components/RechazarModal';
import { Resumen } from './components/Resumen';
import { SinPermisos } from './components/SinPermisos';

/*
 * Orden de las pestañas: primero lo que está vivo en el mapa, después lo que
 * espera una decisión, después lo retirado, y al final los dos estados de paso.
 * «Ver todos» no es un estado: va detrás de un separador, porque mezclado con
 * los demás se leía como un sexto estado llamado «Todos».
 */
const FILTROS: CircuitStatus[] = ['published', 'propuesto', 'archived', 'draft', 'rechazado'];

/** En una pestaña se cuenta un conjunto, así que van en plural. */
const FILTRO_LABEL: Record<CircuitStatus, string> = {
  published: 'Publicados',
  propuesto: 'Propuestas',
  archived: 'Archivados',
  draft: 'Borradores',
  rechazado: 'Rechazados',
};

/**
 * Filas por página. La API admite hasta 100, pero cada circuito es una tarjeta
 * con dos renglones y una botonera: de a veinte, la página entra en dos o tres
 * pantallas de teléfono y los controles de paginación quedan al alcance.
 */
const POR_PAGINA = 20;

export function AdminPage() {
  const session = useSession();
  const [modal, setModal] = useState<{ editing?: AdminCircuitDetail } | null>(null);
  // si el formulario tiene algo escrito, el modal deja de cerrarse solo
  const [sucio, setSucio] = useState(false);
  // el confirm() del navegador se ve distinto en cada sistema, no se puede
  // traducir ni estilar, y aparecía en medio de una interfaz cuidada
  const [porArchivar, setPorArchivar] = useState<AdminCircuitListItem | null>(null);
  const [porRechazar, setPorRechazar] = useState<AdminCircuitListItem | null>(null);
  const [porBorrar, setPorBorrar] = useState<AdminCircuitListItem | null>(null);
  // el panel abre en lo que está publicado: es el estado del que se parte para
  // trabajar, y «todos» de entrada mezclaba borradores y rechazos con el mapa real
  const [filtro, setFiltro] = useState<CircuitStatus | 'todos'>('published');
  const [busqueda, setBusqueda] = useState('');
  const [pagina, setPagina] = useState(0);
  const queryClient = useQueryClient();
  const toast = useToast();

  const esAdmin = session?.user.role === 'admin';
  const { data: stats } = useAdminStats(!!esAdmin);
  /*
   * El texto que se manda al servidor va con retardo respecto del que se escribe.
   * Sin esto cada tecla dispara un pedido, y en el teléfono de quien administra
   * eso son diez llamadas para escribir «Chilecito». 300 ms es lo que tarda una
   * pausa entre palabras.
   */
  const [busquedaAplicada, setBusquedaAplicada] = useState('');
  useEffect(() => {
    const t = setTimeout(() => {
      setBusquedaAplicada(busqueda.trim());
      setPagina(0);
    }, 300);
    return () => clearTimeout(t);
  }, [busqueda]);

  const { data, isPending, isError, error } = useAdminCircuits(!!esAdmin, {
    limit: POR_PAGINA,
    offset: pagina * POR_PAGINA,
    estado: filtro === 'todos' ? undefined : filtro,
    q: busquedaAplicada || undefined,
  });
  const enPagina = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPaginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  /**
   * Lo que espera una decisión tuya. Sale de los contadores y no de la lista:
   * con la lista paginada, contar sobre lo que llegó daría «los propuestos de
   * esta página», que es un número sin significado.
   */
  const pendientes = stats?.propuesto ?? 0;

  /*
   * La búsqueda la resuelve el servidor con `?q=`, así que lo que llega ya está
   * filtrado y `total` es el total de lo que coincide. Antes esto filtraba en el
   * cliente sobre la página cargada: con la paginación en el servidor eso pasó a
   * buscar solo entre veinte, y un resultado vacío se leía como «no existe».
   */
  const visibles = enPagina;

  /** Cambiar de filtro o de texto arranca de nuevo: la página 4 de otra cosa no existe. */
  const cambiarFiltro = (f: CircuitStatus | 'todos') => {
    setFiltro(f);
    setPagina(0);
  };

  /*
   * Si la última página se queda sin filas —se archivó, se rechazó o se borró lo
   * que había— el offset queda apuntando fuera del total y la lista sale vacía
   * sin ninguna explicación. Se retrocede a la última que sí existe.
   */
  useEffect(() => {
    if (data && pagina >= totalPaginas) setPagina(totalPaginas - 1);
  }, [data, pagina, totalPaginas]);

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: CircuitStatus }) =>
      status === 'archived' ? api.admin.archive(id) : api.admin.update(id, { status }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: circuitKeys.all });
      void queryClient.invalidateQueries({ queryKey: circuitKeys.adminList });
      void queryClient.invalidateQueries({ queryKey: circuitKeys.adminStats });
    },
    onError: (e) => toast(mensajeParaPersona(e)),
  });

  /** De qué fila es el cambio de estado que está en curso, si hay alguno. */
  const cambiando = statusMutation.isPending ? statusMutation.variables.id : null;

  /*
   * Borrar la sesión es un efecto sobre un store externo, así que no puede pasar
   * durante el render: en StrictMode el render corre dos veces y se ejecutaba dos
   * veces. Va acá arriba con el resto de los hooks porque debajo hay returns
   * tempranos, y un hook después de un return condicional no es un hook.
   */
  const sesionVencida =
    isError && error instanceof RequestError && [401, 403].includes(error.statusCode);
  useEffect(() => {
    if (sesionVencida) clearSession();
  }, [sesionVencida]);

  if (!session) return <LoginForm />;
  if (!esAdmin) return <SinPermisos nombre={session.user.name} />;
  if (sesionVencida) return <LoginForm />;

  async function abrirEdicion(item: AdminCircuitListItem) {
    try {
      setSucio(false);
      setModal({ editing: await api.admin.detail(item.id) });
    } catch {
      toast('No se pudo cargar el circuito');
    }
  }

  return (
    <div className="min-h-full">
      {/* barra de la aplicación: fija arriba, para no perder la salida al scrollear */}
      <header className="flotante sticky top-0 z-10 rounded-none">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-2">
          <h1 className="titulo text-lg">Administración</h1>
          <div className="flex items-center gap-1">
            <ButtonLink to="/" variante="ghost" tamano="sm">
              Ver mapa
            </ButtonLink>
            <Button variante="secondary" tamano="sm" onClick={() => clearSession()}>
              Salir
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl p-4">
        <Resumen data={stats} />

        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Field
              label="Buscar circuito"
              id="buscar"
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por nombre…"
            />
          </div>
          {/* única acción primaria de la pantalla */}
          <Button
            variante="primary"
            onClick={() => {
              setSucio(false);
              setModal({});
            }}
            className="shrink-0"
          >
            <span aria-hidden="true">+</span> Nuevo circuito
          </Button>
        </div>

        {/* se envuelve en vez de desbordarse: seis pestañas no entran en un
            teléfono, y un carrusel horizontal esconde las últimas sin avisar */}
        <div
          className="mb-4 flex flex-wrap items-center gap-1 rounded-xl bg-white/8 p-1 ring-1 ring-white/10"
          role="group"
          aria-label="Filtrar por estado"
        >
          {FILTROS.map((f) => (
            <button
              key={f}
              onClick={() => cambiarFiltro(f)}
              aria-pressed={filtro === f}
              className={`min-h-9 rounded-md px-3 text-sm font-medium transition-colors duration-[var(--duracion-rapida)] ease-suave ${
                filtro === f
                  ? 'bg-white/15 text-white shadow-card'
                  : 'text-white/60 hover:text-white'
              }`}
            >
              {FILTRO_LABEL[f]}
              {f === 'propuesto' && pendientes > 0 && (
                <span className="ml-1.5 rounded-full bg-brand-700 px-1.5 py-0.5 text-xs font-bold text-white tabular-nums">
                  {pendientes}
                </span>
              )}
            </button>
          ))}
          <span aria-hidden="true" className="mx-1 h-5 w-px shrink-0 bg-white/15" />
          <button
            onClick={() => cambiarFiltro('todos')}
            aria-pressed={filtro === 'todos'}
            className={`min-h-9 rounded-md px-3 text-sm font-medium transition-colors duration-[var(--duracion-rapida)] ease-suave ${
              filtro === 'todos'
                ? 'bg-white/15 text-white shadow-card'
                : 'text-white/60 hover:text-white'
            }`}
          >
            Ver todos
          </button>
        </div>

        {isPending && (
          <div className="space-y-2" aria-busy="true">
            <div className="skeleton h-24 w-full" />
            <div className="skeleton h-24 w-full" />
          </div>
        )}
        {isError && (
          <p className="rounded-xl border border-red-400/30 bg-red-500/12 p-3 text-red-200">
            No se pudo cargar el listado.
          </p>
        )}
        {!isPending && visibles.length === 0 && (
          <div className="tarjeta px-4 py-10 text-center">
            <p className="font-medium text-white/80">
              {busquedaAplicada
                ? `Ningún circuito coincide con «${busquedaAplicada}».`
                : filtro === 'todos'
                  ? 'Todavía no hay circuitos.'
                  : `No hay circuitos en «${FILTRO_LABEL[filtro]}».`}
            </p>
            <p className="mt-1 text-sm text-white/55">
              {busquedaAplicada
                ? filtro === 'todos'
                  ? 'Probá con otro texto o borralo para ver la lista entera.'
                  : `Buscá en «Ver todos»: puede estar en otro estado.`
                : filtro === 'todos'
                  ? 'Cargá el primero con su archivo GPX y quedará listo para publicar.'
                  : 'Probá con otro estado o mirá «Ver todos».'}
            </p>
          </div>
        )}

        <ul className="space-y-2">
          {visibles.map((item) => (
            <FilaCircuito
              key={item.id}
              item={item}
              ocupada={cambiando === item.id}
              onCambiarEstado={(status) => statusMutation.mutate({ id: item.id, status })}
              onEditar={() => void abrirEdicion(item)}
              onRechazar={() => setPorRechazar(item)}
              onBorrar={() => setPorBorrar(item)}
              onArchivar={() => setPorArchivar(item)}
            />
          ))}
        </ul>

        {/* mientras hay una sola página no ocupa lugar: no hay nada que decidir */}
        {totalPaginas > 1 && (
          <nav
            className="mt-4 flex items-center justify-between gap-3"
            aria-label="Paginación del listado"
          >
            <Button
              variante="secondary"
              tamano="sm"
              disabled={pagina === 0}
              onClick={() => setPagina((p) => Math.max(0, p - 1))}
            >
              <span aria-hidden="true">←</span> Anterior
            </Button>
            {/* aria-live: quien navega con lector se entera de que cambió la página,
                que si no es un cambio silencioso en medio de la lista */}
            <p className="text-sm text-white/65 tabular-nums" aria-live="polite">
              Página {pagina + 1} de {totalPaginas}
              <span className="hidden sm:inline"> · {total} circuitos</span>
            </p>
            <Button
              variante="secondary"
              tamano="sm"
              disabled={pagina >= totalPaginas - 1}
              onClick={() => setPagina((p) => p + 1)}
            >
              Siguiente <span aria-hidden="true">→</span>
            </Button>
          </nav>
        )}

        {porBorrar && (
          <BorrarModal
            item={porBorrar}
            onClose={() => setPorBorrar(null)}
            onHecho={() => {
              setPorBorrar(null);
              void queryClient.invalidateQueries({ queryKey: circuitKeys.all });
              void queryClient.invalidateQueries({ queryKey: circuitKeys.adminList });
              void queryClient.invalidateQueries({ queryKey: circuitKeys.adminStats });
              toast('Circuito borrado para siempre', 'success');
            }}
          />
        )}

        {porRechazar && (
          <RechazarModal
            item={porRechazar}
            onClose={() => setPorRechazar(null)}
            onHecho={() => {
              setPorRechazar(null);
              void queryClient.invalidateQueries({ queryKey: circuitKeys.adminList });
              void queryClient.invalidateQueries({ queryKey: circuitKeys.adminStats });
              toast('Propuesta rechazada', 'success');
            }}
          />
        )}

        {porArchivar && (
          <ArchivarModal
            item={porArchivar}
            onClose={() => setPorArchivar(null)}
            onConfirmar={() => statusMutation.mutate({ id: porArchivar.id, status: 'archived' })}
          />
        )}

        {modal && (
          <Modal
            title={modal.editing ? `Editar: ${modal.editing.name}` : 'Nuevo circuito'}
            onClose={() => setModal(null)}
            size="lg"
            // en cuanto hay algo cargado, un clic al aire deja de tirar el formulario
            cierreExterno={!sucio}
          >
            <CircuitForm
              editing={modal.editing}
              onSucio={() => setSucio(true)}
              onDone={() => setModal(null)}
            />
          </Modal>
        )}
      </main>
    </div>
  );
}
