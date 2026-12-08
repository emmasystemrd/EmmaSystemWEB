import { type FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { ChevronLeft, ChevronRight, Pencil, Plus, Printer, Search, Trash2 } from 'lucide-react';
import { compraApi, type CompraListado, type CompraPagina } from '../../api/compra.api';

const filtrosIniciales = { campo: 'proveedor', texto: '', desde: '', hasta: '' };
const campos = [
  ['proveedor', 'Proveedor'], ['documento', 'RNC o cédula'], ['ncf', 'NCF / e-NCF'],
  ['factura', 'No. de factura'], ['descripcion', 'Descripción'], ['centro', 'Centro de costos'],
] as const;
const importe = new Intl.NumberFormat('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fecha = new Intl.DateTimeFormat('es-DO', { timeZone: 'UTC' });
const control = 'w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-emerald-500';
const etiqueta = 'mb-1 block text-[11px] font-semibold uppercase tracking-wide text-gray-700';
const botonPagina = 'rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-emerald-50 disabled:opacity-50';
const paginaVacia: CompraPagina = { registros: [], total: 0, pagina: 1 };

function claseEstado(estado: string) {
  switch (estado.toUpperCase()) {
    case 'ACEPTADO':
    case 'ACEPTADO CONDICIONAL': return 'bg-green-100 text-green-800';
    case 'ENVIANDO':
    case 'EN PROCESO': return 'bg-blue-100 text-blue-800';
    case 'RECHAZADO':
    case 'ERROR': return 'bg-red-100 text-red-800';
    default: return 'bg-amber-100 text-amber-800';
  }
}

export default function CompraListPage() {
  const [formulario, setFormulario] = useState(filtrosIniciales);
  const [filtros, setFiltros] = useState(filtrosIniciales);
  const [pagina, setPagina] = useState(1);
  const [porPagina, setPorPagina] = useState(25);
  const [resultado, setResultado] = useState(paginaVacia);
  const [revision, setRevision] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [errorFechas, setErrorFechas] = useState('');
  const [errorAnulacion, setErrorAnulacion] = useState('');
  const [anulando, setAnulando] = useState<number | null>(null);
  const totalPaginas = Math.max(1, Math.ceil(resultado.total / porPagina));
  const desdeRegistro = resultado.registros.length ? (resultado.pagina - 1) * porPagina + 1 : 0;
  const hastaRegistro = desdeRegistro ? desdeRegistro + resultado.registros.length - 1 : 0;
  const primeraPagina = Math.max(1, Math.min(resultado.pagina - 2, totalPaginas - 4));
  const paginas = Array.from({ length: Math.min(5, totalPaginas) }, (_, i) => primeraPagina + i);

  useEffect(() => {
    const controller = new AbortController();
    setCargando(true);
    setError('');
    compraApi.buscarListado({ ...filtros, pagina, porPagina }, controller.signal)
      .then(({ data }) => { if (!controller.signal.aborted) setResultado(data); })
      .catch(() => { if (!controller.signal.aborted) setError('No se pudieron cargar las compras.'); })
      .finally(() => { if (!controller.signal.aborted) setCargando(false); });
    return () => controller.abort();
  }, [filtros, pagina, porPagina, revision]);

  function buscar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (formulario.desde && formulario.hasta && formulario.desde > formulario.hasta) {
      setErrorFechas('La fecha desde debe ser anterior o igual a la fecha hasta.');
      return;
    }
    setErrorFechas('');
    setPagina(1);
    setFiltros({ ...formulario, texto: formulario.texto.trim() });
  }

  function limpiar() {
    setErrorFechas('');
    setPagina(1);
    setFormulario(filtrosIniciales);
    setFiltros(filtrosIniciales);
  }

  async function anular(compra: CompraListado) {
    if (anulando !== null || !window.confirm('¿Anular la compra ' + compra.ncf + '?')) return;
    setAnulando(compra.idcompra);
    setErrorAnulacion('');
    try {
      await compraApi.anular(compra.idcompra);
      setRevision(actual => actual + 1);
    } catch (err) {
      const mensaje = axios.isAxiosError<{ message?: string }>(err) ? err.response?.data?.message : undefined;
      setErrorAnulacion(mensaje || 'No se pudo anular la compra.');
    } finally {
      setAnulando(null);
    }
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-amber-50 px-3 py-2">
      <div className="mx-auto max-w-7xl space-y-3">
        <header className="flex items-center justify-between gap-3 rounded-xl bg-gradient-to-r from-emerald-800 to-emerald-700 px-5 py-3 text-white shadow-lg">
          <h1 className="text-lg font-bold">Compras</h1>
          <Link to="/compras/nueva" className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold hover:bg-orange-600">
            <Plus size={16} aria-hidden="true" /> Nueva compra
          </Link>
        </header>

        <form onSubmit={buscar} className="rounded-xl border border-emerald-100 bg-gradient-to-r from-emerald-50 to-yellow-50 p-4 shadow-sm">
          <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <label><span className={etiqueta}>Buscar por</span>
              <select className={control} value={formulario.campo} onChange={e => setFormulario({ ...formulario, campo: e.target.value })}>
                {campos.map(([valor, nombre]) => <option key={valor} value={valor}>{nombre}</option>)}
              </select>
            </label>
            <label><span className={etiqueta}>Texto</span>
              <input className={control} maxLength={120} placeholder="Buscar…" value={formulario.texto} onChange={e => setFormulario({ ...formulario, texto: e.target.value })} />
            </label>
            <label><span className={etiqueta}>Fecha desde</span>
              <input className={control} type="date" value={formulario.desde} onChange={e => setFormulario({ ...formulario, desde: e.target.value })} />
            </label>
            <label><span className={etiqueta}>Fecha hasta</span>
              <input className={control} type="date" value={formulario.hasta} onChange={e => setFormulario({ ...formulario, hasta: e.target.value })} />
            </label>
            <div className="flex gap-2 xl:justify-end">
              <button type="button" onClick={limpiar} className={botonPagina}>Limpiar</button>
              <button className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800">
                <Search size={14} aria-hidden="true" /> Buscar
              </button>
            </div>
          </div>
          {errorFechas && <p role="alert" className="mt-2 text-xs text-red-700">{errorFechas}</p>}
        </form>

        {errorAnulacion && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{errorAnulacion}</p>}
        <section className="overflow-hidden rounded-xl border border-emerald-100 bg-white shadow-sm" aria-busy={cargando}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 bg-gray-50 px-4 py-2 text-xs text-gray-600">
            <div aria-live="polite">{cargando ? 'Cargando compras…' : error ? 'Listado no disponible' : <>
              Mostrando <strong className="text-emerald-700">{desdeRegistro} - {hastaRegistro}</strong> de <strong className="text-emerald-700">{resultado.total}</strong> registros
            </>}</div>
            <label className="flex items-center gap-2">Mostrar:
              <select className="rounded-lg border border-gray-200 bg-white px-2 py-1" value={porPagina} onChange={e => {
                setPagina(1);
                setPorPagina(Number(e.target.value));
              }}>
                {[10, 25, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}
              </select> por página
            </label>
          </div>
          {error && !cargando && <p role="alert" className="p-4 text-sm text-red-700">{error}</p>}
          {!error && !cargando && (
            <div className="overflow-x-auto">
              <table className="w-full whitespace-nowrap text-left text-xs">
                <thead className="bg-gradient-to-r from-emerald-700 to-emerald-600 text-white">
                  <tr>
                    <th scope="col" className="px-3 py-2.5">Fecha</th><th scope="col" className="px-3 py-2.5">Proveedor</th>
                    <th scope="col" className="px-3 py-2.5">NCF / e-NCF</th><th scope="col" className="px-3 py-2.5">Moneda</th>
                    <th scope="col" className="px-3 py-2.5 text-right">ITBIS</th><th scope="col" className="px-3 py-2.5 text-right">Total</th>
                    <th scope="col" className="px-3 py-2.5">Estado DGII</th><th scope="col" className="px-3 py-2.5">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {resultado.registros.map(compra => {
                    const ruta = '/compras/' + compra.idcompra;
                    const puedeEditar = compra.tipo === '01' || compra.tipo === '14';
                    return (
                      <tr key={compra.idcompra} className="even:bg-slate-50/70 hover:bg-emerald-50">
                        <td className="px-3 py-2">{fecha.format(new Date(compra.fecha.slice(0, 10) + 'T00:00:00Z'))}</td>
                        <td className="px-3 py-2"><span className="font-semibold text-gray-800">{compra.razon_Social}</span><div className="text-gray-500">{compra.num_Documento}</div></td>
                        <td className="px-3 py-2"><Link className="font-mono font-medium text-emerald-800 hover:underline" to={ruta}>{compra.ncf}</Link></td>
                        <td className="px-3 py-2">{compra.abreviatura}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{importe.format(compra.itbis)}</td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums">{importe.format(compra.total)}</td>
                        <td className="px-3 py-2">{compra.estadoEcf ? <span className={'rounded-full px-2 py-1 font-medium ' + claseEstado(compra.estadoEcf)}>{compra.estadoEcf}</span> : '—'}</td>
                        <td className="px-3 py-2">
                          <div className="flex gap-1.5">
                            {puedeEditar && <Link to={ruta + '/editar'} title="Modificar" aria-label={'Modificar ' + compra.ncf}
                              className="rounded bg-blue-50 p-1.5 text-blue-700 hover:bg-blue-100"><Pencil size={14} aria-hidden="true" /></Link>}
                            <Link to={ruta + '/imprimir'} title="Imprimir" aria-label={'Imprimir ' + compra.ncf}
                              className="rounded bg-purple-50 p-1.5 text-purple-700 hover:bg-purple-100"><Printer size={14} aria-hidden="true" /></Link>
                            <button type="button" title="Anular" aria-label={'Anular ' + compra.ncf} disabled={anulando !== null}
                              className="rounded bg-red-50 p-1.5 text-red-700 hover:bg-red-100 disabled:opacity-50"
                              onClick={() => void anular(compra)}><Trash2 size={14} aria-hidden="true" /></button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {resultado.registros.length === 0 && <tr><td colSpan={8} className="p-5 text-center text-gray-600">No se encontraron compras.</td></tr>}
                </tbody>
              </table>
            </div>
          )}
          {!error && !cargando && totalPaginas > 1 && (
            <nav aria-label="Paginación de compras" className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 bg-gray-50 px-4 py-3">
              <span className="text-xs text-gray-600">Página {resultado.pagina} de {totalPaginas}</span>
              <div className="flex flex-wrap items-center gap-1">
                <button type="button" className={botonPagina + ' inline-flex items-center'} disabled={resultado.pagina === 1}
                  onClick={() => setPagina(resultado.pagina - 1)}><ChevronLeft size={14} aria-hidden="true" /> Anterior</button>
                {paginas.map(n => <button type="button" key={n} className={n === resultado.pagina
                  ? 'rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white' : botonPagina}
                  aria-current={n === resultado.pagina ? 'page' : undefined} onClick={() => setPagina(n)}>{n}</button>)}
                <button type="button" className={botonPagina + ' inline-flex items-center'} disabled={resultado.pagina === totalPaginas}
                  onClick={() => setPagina(resultado.pagina + 1)}>Siguiente <ChevronRight size={14} aria-hidden="true" /></button>
              </div>
            </nav>
          )}
        </section>
      </div>
    </main>
  );
}