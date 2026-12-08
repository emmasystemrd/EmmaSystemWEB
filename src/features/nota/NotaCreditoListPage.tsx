import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { isAxiosError } from 'axios';
import type { FormEvent } from 'react';
import apiClient from '../../api/client';

interface NotaCredito {
  iddevolucion: number;
  fecha: string;
  razon_Social: string | null;
  tipo: string | null;
  estadoEcf?: string | null;
  ncf: string | null;
  ncf_Modificado: string | null;
  subtotal: number | null;
  itbis: number | null;
  monto_Descuentos: number | null;
  itbis_Descuentos: number | null;
  retencion_Itbis: number;
  retencion_Isr: number;
  total: number | null;
  totalNeto: number | null;
  razon_Modificacion: string | null;
  descripcion: string | null;
}

interface Renglon {
  iddetalle: number;
  producto: string | null;
  medida: string | null;
  cantidad: number;
  precio_Venta: number;
  p_Itbis: number;
}

const endpoint = '/notas-credito-clientes';
const formato = new Intl.NumberFormat('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const monto = (valor: number | null) => valor === null ? '—' : formato.format(valor);
const estiloCampo = 'w-full rounded-lg border border-gray-200 bg-white px-3 py-2 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500';
const estiloCelda = 'px-3 py-2';

const tarjetas = [
  { filtro: 'todas', titulo: 'Total NC', color: 'from-emerald-600 to-emerald-700' },
  { filtro: 'aceptado', titulo: 'Aceptados', color: 'from-green-500 to-green-600' },
  { filtro: 'proceso', titulo: 'En proceso', color: 'from-yellow-500 to-orange-500' },
  { filtro: 'rechazado', titulo: 'Rechazados', color: 'from-red-500 to-red-600' },
  { filtro: 'pendiente', titulo: 'Pendientes', color: 'from-blue-500 to-blue-600' },
] as const;
type Filtro = typeof tarjetas[number]['filtro'];

function estadoDgii(nota: NotaCredito) {
  if (nota.tipo?.trim() !== '34') return { filtro: null, texto: '—', color: 'bg-gray-100 text-gray-600' };
  const estado = nota.estadoEcf?.trim().toUpperCase() || 'PENDIENTE';
  if (estado === 'ACEPTADO' || estado === 'ACEPTADO CONDICIONAL')
    return { filtro: 'aceptado', texto: estado, color: 'bg-green-100 text-green-800' };
  if (estado === 'EN PROCESO')
    return { filtro: 'proceso', texto: estado, color: 'bg-yellow-100 text-yellow-900' };
  if (estado === 'RECHAZADO')
    return { filtro: 'rechazado', texto: estado, color: 'bg-red-100 text-red-800' };
  return { filtro: 'pendiente', texto: estado === 'NO_ENVIADO' ? 'PENDIENTE' : estado, color: 'bg-blue-100 text-blue-800' };
}

export default function NotaCreditoListPage() {
  const { state } = useLocation();
  const avisoNota = typeof state?.avisoNota === 'string' ? state.avisoNota : '';
  const [filtroDgii, setFiltroDgii] = useState<Filtro>('todas');
  const [filtros, setFiltros] = useState({ texto: '', desde: '', hasta: '' });
  const [consulta, setConsulta] = useState(filtros);
  const [notas, setNotas] = useState<NotaCredito[]>([]);
  const [seleccion, setSeleccion] = useState<NotaCredito | null>(null);
  const [renglones, setRenglones] = useState<Renglon[]>([]);
  const [error, setError] = useState('');
  const [errorDetalle, setErrorDetalle] = useState('');
  const [anulando, setAnulando] = useState(false);
  const [procesandoE34, setProcesandoE34] = useState(false);
  const [mensajeE34, setMensajeE34] = useState('');
  const [mensajeAnulacion, setMensajeAnulacion] = useState('');
  const [cargando, setCargando] = useState(true);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    apiClient.get<NotaCredito[]>(endpoint, {
      signal: controller.signal,
      params: {
        texto: consulta.texto.trim() || undefined,
        desde: consulta.desde || undefined,
        hasta: consulta.hasta || undefined,
      },
    })
      .then(({ data }) => setNotas(data))
      .catch(() => {
        if (!controller.signal.aborted) setError('No se pudieron consultar las notas de crédito.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setCargando(false);
      });
    return () => controller.abort();
  }, [consulta]);

  const visibles = filtroDgii === 'todas' ? notas : notas.filter(nota => estadoDgii(nota).filtro === filtroDgii);
  const id = seleccion?.iddevolucion;
  useEffect(() => {
    if (id === undefined) return;
    const controller = new AbortController();
    apiClient.get<Renglon[]>(endpoint + '/' + id + '/renglones', { signal: controller.signal })
      .then(({ data }) => setRenglones(data))
      .catch(() => {
        if (!controller.signal.aborted) setErrorDetalle('No se pudieron cargar los renglones.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setCargandoDetalle(false);
      });
    return () => controller.abort();
  }, [id]);

  function buscar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSeleccion(null);
    setNotas([]);
    setError('');
    setCargando(true);
    setConsulta({ ...filtros });
  }

  function ver(nota: NotaCredito) {
    if (nota.iddevolucion === id) return;
    setRenglones([]);
    setErrorDetalle('');
    setCargandoDetalle(true);
    setSeleccion(nota);
  }

  async function ejecutarE34(nota: NotaCredito, accion: 'firmar-enviar' | 'sincronizar-estado-ecf') {
    if (procesandoE34) return;
    if (accion === 'firmar-enviar' &&
        !window.confirm('¿Firmar y enviar ' + nota.ncf + ' a la DGII?')) return;

    setProcesandoE34(true);
    setMensajeE34('');
    try {
      const url = endpoint + '/' + nota.iddevolucion;
      const respuesta = await apiClient.post<{ estadoEcf?: string; mensaje?: string }>(url + '/' + accion);
      const { data } = await apiClient.get<{ estadoEcf?: string; trackId?: string }>(url + '/estado-ecf');
      const estado = data.estadoEcf ?? respuesta.data.estadoEcf;
      setNotas(actuales => actuales.map(item => item.iddevolucion === nota.iddevolucion
        ? { ...item, estadoEcf: estado } : item));
      setSeleccion(actual => actual?.iddevolucion === nota.iddevolucion ? { ...actual, estadoEcf: estado } : actual);
      setMensajeE34([nota.ncf, estado, respuesta.data.mensaje]
        .filter(Boolean).join(' · '));
    } catch (error) {
      setMensajeE34(isAxiosError<{ message?: string }>(error)
        ? error.response?.data?.message ?? 'No se pudo procesar el E34. Consulta el estado antes de reintentar.'
        : 'No se pudo procesar el E34.');
    } finally {
      setProcesandoE34(false);
    }
  }

  async function anular(nota: NotaCredito) {
    if (anulando || !window.confirm('¿Anular la nota ' + nota.ncf + '?')) return;

    setAnulando(true);
    setMensajeAnulacion('');
    try {
      await apiClient.delete(endpoint + '/' + nota.iddevolucion);
      setNotas(actuales => actuales.filter(item => item.iddevolucion !== nota.iddevolucion));
      setSeleccion(actual => actual?.iddevolucion === nota.iddevolucion ? null : actual);
      setMensajeAnulacion('Nota de crédito anulada.');
    } catch (error) {
      setMensajeAnulacion(isAxiosError<{ message?: string }>(error)
        ? error.response?.data?.message ?? 'No se pudo anular la nota.'
        : 'No se pudo anular la nota.');
    } finally {
      setAnulando(false);
    }
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-amber-50 px-3 py-2">
      <div className="mx-auto max-w-7xl space-y-3">
        {!seleccion && <>
        <header className="overflow-hidden rounded-xl bg-gradient-to-r from-emerald-800 to-emerald-700 px-5 py-4 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-bold text-white">Notas de crédito de clientes</h1>
            <Link className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-bold text-white hover:bg-orange-600"
              to="/clientes/notas-credito/nueva">Nueva nota</Link>
          </div>
        </header>
        {avisoNota && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">{avisoNota}</p>}
        <div aria-label="Filtrar notas por estado DGII" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {tarjetas.map(({ filtro, titulo, color }) => (
            <button key={filtro} type="button" aria-pressed={filtroDgii === filtro}
              className={'rounded-xl bg-gradient-to-br p-4 text-left text-white shadow-lg ' + color
                + (filtroDgii === filtro ? ' ring-2 ring-emerald-800 ring-offset-2' : '')}
              onClick={() => setFiltroDgii(filtro)}>
              <span className="block text-xs font-semibold uppercase">{titulo}</span>
              <span className="block text-2xl font-bold">{filtro === 'todas' ? notas.length
                : notas.filter(nota => estadoDgii(nota).filtro === filtro).length}</span>
            </button>
          ))}
        </div>
        <section className="overflow-hidden rounded-xl border border-emerald-100 bg-white shadow-md">
          <h2 className="flex items-center gap-2 border-b border-emerald-100 bg-gradient-to-r from-emerald-50 to-yellow-50 px-4 py-2 text-sm font-bold text-emerald-900">
            <span aria-hidden="true" className="h-4 w-1 rounded-full bg-orange-500" />
            Filtros
          </h2>
          <form className="grid items-end gap-3 p-4 text-xs sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]" onSubmit={buscar}>
              <label className="grid min-w-0 gap-1 font-semibold text-gray-700">Cliente, NCF o factura
                <input className={estiloCampo} maxLength={50} value={filtros.texto}
                  onChange={e => setFiltros({ ...filtros, texto: e.target.value })} />
              </label>
              <label className="grid min-w-0 gap-1 font-semibold text-gray-700">Desde
                <input className={estiloCampo} type="date" min="1753-01-01" max={filtros.hasta || '9999-12-31'}
                  value={filtros.desde} onChange={e => setFiltros({ ...filtros, desde: e.target.value })} />
              </label>
              <label className="grid min-w-0 gap-1 font-semibold text-gray-700">Hasta
                <input className={estiloCampo} type="date" min={filtros.desde || '1753-01-01'} max="9999-12-31"
                  value={filtros.hasta} onChange={e => setFiltros({ ...filtros, hasta: e.target.value })} />
              </label>
            <button className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white shadow-sm transition hover:bg-emerald-700" type="submit">
              Buscar
            </button>
          </form>
        </section>
        <section aria-labelledby="notas-listado" className="overflow-hidden rounded-xl border border-emerald-100 bg-white shadow-md">
          <h2 id="notas-listado" className="border-b border-emerald-100 bg-gradient-to-r from-emerald-50 to-yellow-50 px-4 py-2 text-sm font-bold text-emerald-900">
            Listado de notas
          </h2>
          {cargando && <p className="p-4 text-sm text-gray-600" role="status">Cargando notas de crédito…</p>}
          {error && <p className="m-3 rounded-lg border-l-4 border-red-500 bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}
          {mensajeAnulacion && <p className="m-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900" role="status">{mensajeAnulacion}</p>}
          {!cargando && !error && visibles.length === 0 && <p className="p-4 text-sm text-gray-600">No hay notas para los filtros seleccionados.</p>}
          {visibles.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gradient-to-r from-emerald-700 to-emerald-600 text-white"><tr>
                  {['Fecha', 'Cliente', 'Nota', 'Factura de origen', 'Total de la nota', 'Estado DGII', 'Acciones'].map(titulo =>
                    <th key={titulo} scope="col" className={estiloCelda}>{titulo}</th>)}
                </tr></thead>
                <tbody>{visibles.map(nota => {
                  const estado = estadoDgii(nota);
                  return (
                  <tr key={nota.iddevolucion} className="border-t border-emerald-50 even:bg-gray-50/50 hover:bg-emerald-50">
                    <td className={estiloCelda}>{nota.fecha.slice(0, 10).split('-').reverse().join('/')}</td>
                    <td className={estiloCelda}>{nota.razon_Social}</td>
                    <td className={estiloCelda}>{nota.ncf}</td>
                    <td className={estiloCelda}>{nota.ncf_Modificado}</td>
                    <td className={estiloCelda + " whitespace-nowrap font-semibold tabular-nums"}>{monto(nota.total)}</td>
                    <td className={estiloCelda}>
                      <span className={'whitespace-nowrap rounded px-2 py-1 text-xs font-semibold ' + estado.color}>{estado.texto}</span>
                    </td>
                    <td className={estiloCelda}>
                      <div className="flex items-center gap-2">
                      <button className="whitespace-nowrap rounded bg-emerald-50 px-2 py-1 font-semibold text-emerald-800 hover:bg-emerald-100" type="button" onClick={() => ver(nota)}>
                        Ver detalle
                      </button>
                      <Link className="rounded bg-gray-100 px-2 py-1 font-semibold text-gray-700 hover:bg-gray-200"
                        to={'/clientes/notas-credito/' + nota.iddevolucion + '/imprimir'}>Imprimir</Link>
                      </div>
                    </td>
                  </tr>
                  );
                })}</tbody>
              </table>
            </div>
          )}
        </section>
        </>}
        {seleccion && (
          <section className="space-y-3 rounded-xl border border-emerald-100 bg-white p-4 shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-100 pb-3">
              <h1 className="text-xl font-bold text-emerald-900">Nota de crédito {seleccion.ncf}</h1>
              <div className="flex gap-3">
              {(seleccion.tipo?.trim() === '04' || seleccion.tipo?.trim() === '34') && (
                <Link className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                  to={'/clientes/notas-credito/' + seleccion.iddevolucion + '/editar'}>Editar nota</Link>
              )}
              {seleccion.tipo?.trim() === '34' && (
                <>
                  <button type="button" disabled={procesandoE34} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                    onClick={() => void ejecutarE34(seleccion, 'firmar-enviar')}>Firmar y enviar</button>
                  <button type="button" disabled={procesandoE34} className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 disabled:opacity-50"
                    onClick={() => void ejecutarE34(seleccion, 'sincronizar-estado-ecf')}>Actualizar estado DGII</button>
                </>
              )}
                {(seleccion.tipo?.trim() === '04' || seleccion.tipo?.trim() === '34') && (
                  <button type="button" disabled={anulando} className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                    onClick={() => void anular(seleccion)}>
                    {anulando ? 'Anulando…' : 'Anular nota'}
                  </button>
                )}
                <button type="button" className="rounded-lg bg-gray-100 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-200" onClick={() => setSeleccion(null)}>Volver al listado</button>
              </div>
            </div>
            {mensajeE34 && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">{mensajeE34}</p>}
            <h2 className="border-b border-emerald-100 pb-2 text-sm font-bold text-emerald-800">Datos generales</h2>
            <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div><dt className="font-semibold">Cliente</dt><dd>{seleccion.razon_Social}</dd></div>
              <div><dt className="font-semibold">Factura de origen</dt><dd>{seleccion.ncf_Modificado}</dd></div>
              <div><dt className="font-semibold">Fecha</dt><dd>{seleccion.fecha.slice(0, 10).split('-').reverse().join('/')}</dd></div>
              {seleccion.razon_Modificacion && <div><dt className="font-semibold">Motivo</dt><dd>{seleccion.razon_Modificacion}</dd></div>}
            </dl>
            {seleccion.descripcion && <p className="text-sm">{seleccion.descripcion}</p>}
            <h2 className="border-b border-emerald-100 pb-2 text-sm font-bold text-emerald-800">Productos devueltos</h2>
            {cargandoDetalle && <p className="p-4 text-sm text-gray-600" role="status">Cargando renglones…</p>}
            {errorDetalle && <p className="m-3 rounded-lg border-l-4 border-red-500 bg-red-50 p-3 text-sm text-red-800" role="alert">{errorDetalle}</p>}
            {!cargandoDetalle && !errorDetalle && renglones.length === 0 && <p>Esta nota no tiene renglones.</p>}
            {renglones.length > 0 && <div className="overflow-x-auto"><table className="w-full text-left text-xs">
              <thead className="bg-gradient-to-r from-emerald-700 to-emerald-600 text-white"><tr>
                {['Producto', 'Medida', 'Cantidad', 'Precio unitario', 'Tasa ITBIS'].map(titulo =>
                  <th key={titulo} scope="col" className={estiloCelda}>{titulo}</th>)}
              </tr></thead>
              <tbody>{renglones.map(renglon => (
                <tr key={renglon.iddetalle} className="border-t border-emerald-50 even:bg-gray-50/50 hover:bg-emerald-50">
                  <td className={estiloCelda}>{renglon.producto}</td>
                  <td className={estiloCelda}>{renglon.medida}</td>
                  <td className={estiloCelda}>{renglon.cantidad}</td>
                  <td className={estiloCelda}>{monto(renglon.precio_Venta)}</td>
                  <td className={estiloCelda}>{formato.format(renglon.p_Itbis * 100)} %</td>
                </tr>
              ))}</tbody>
            </table></div>}
            <h2 className="border-b border-emerald-100 pb-2 text-sm font-bold text-emerald-800">Totales de la nota</h2>
            <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {([
                ['Subtotal con descuentos', seleccion.subtotal], ['ITBIS con descuentos', seleccion.itbis],
                ['Monto de descuentos', seleccion.monto_Descuentos], ['ITBIS de descuentos', seleccion.itbis_Descuentos],
                ['Retención ITBIS', seleccion.retencion_Itbis], ['Retención ISR', seleccion.retencion_Isr],
                ['Total de la nota', seleccion.total], ['Total después de retenciones', seleccion.totalNeto],
              ] as const).map(([etiqueta, valor]) => (
                <div key={etiqueta} className="rounded-lg border border-emerald-100 bg-emerald-50/50 p-3">
                  <dt className="text-xs text-gray-700">{etiqueta}</dt>
                  <dd className="text-sm font-bold tabular-nums text-emerald-900">{monto(valor)}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>
    </main>
  );
}
