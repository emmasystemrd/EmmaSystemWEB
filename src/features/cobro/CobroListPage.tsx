import { createPortal } from 'react-dom';
import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { cobroApi, type CobroListadoDto, type CobroReciboDto } from '../../api/cobro.api';
//import { useAuthStore } from '../../store/authStore';

type VistaMode = 'normales' | 'avances';

// ═══ Constantes de paginación ═══
const PAGE_SIZES = [10, 25, 50, 100];
const DEFAULT_PAGE_SIZE = 25;
const FILTROS_INICIALES = { fecha1: '', fecha2: '', texto: '', columna: 'cl.Razon_Social' };

function monedaRecibo(monto: number, moneda: string | null) {
  const valor = monto.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return moneda ? `${moneda === 'DOP' ? 'RD$' : moneda} ${valor}` : valor;
}

export default function CobroListPage() {
  //const { user } = useAuthStore();
  const navigate = useNavigate();
  //const idEmpresa = user?.idempresa ?? 1;

  // ═══ Estados principales ═══
  const [vista, setVista] = useState<VistaMode>('normales');
  const [cobros, setCobros] = useState<CobroListadoDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // ═══ Estados de paginación ═══
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  // ═══ Estados de filtros ═══
  const [filters, setFilters] = useState(FILTROS_INICIALES);
  const [filtrosAplicados, setFiltrosAplicados] = useState(FILTROS_INICIALES);
  const [recibo, setRecibo] = useState<CobroReciboDto | null>(null);
  const [cargandoRecibo, setCargandoRecibo] = useState(false);

  // ═══ Calcular totales de páginas ═══
  useEffect(() => {
    setTotalPages(Math.ceil(totalItems / pageSize) || 1);
  }, [totalItems, pageSize]);

  // ═══ Cargar datos ═══
  useEffect(() => {
    let vigente = true;

    const cargarDatos = async () => {
      setLoading(true);
      setError('');
      try {
        const { fecha1, fecha2, texto, columna } = filtrosAplicados;
        const params = {
          columna,
          isFecha: Boolean(fecha1 && fecha2),
          fecha1: fecha1 || undefined,
          fecha2: fecha2 || undefined,
          texto: texto.trim(),
          adjunto: 0,
        };
        const { data } = vista === 'normales'
          ? await cobroApi.search(params)
          : await cobroApi.searchAvances(params);
        if (!vigente) return;
        setCobros(data);
        setTotalItems(data.length);
      } catch {
        if (!vigente) return;
        setCobros([]);
        setTotalItems(0);
        setError('Error al consultar los cobros.');
      } finally {
        if (vigente) setLoading(false);
      }
    };

    void cargarDatos();
    return () => { vigente = false; };
  }, [vista, filtrosAplicados]);

  const [anulando, setAnulando] = useState(false);
  const [anchoRecibo, setAnchoRecibo] = useState<'carta' | '80mm'>('carta');

  const anularCobro = async (cobro: CobroListadoDto) => {
    if (anulando || !window.confirm(`¿Desea anular el recibo ${cobro.codigo}?`)) return;
    setAnulando(true);
    setError('');
    try {
      await cobroApi.delete(cobro.idcobro);
      setCurrentPage(1);
      setFiltrosAplicados(actuales => ({ ...actuales }));
    } catch (error) {
      const respuesta = error as { response?: { status?: number; data?: { message?: string } } };
      setError(respuesta.response?.status === 403
        ? 'No tiene permiso para anular este recibo.'
        : respuesta.response?.data?.message || 'No se pudo anular el recibo.');
    } finally {
      setAnulando(false);
    }
  };

  const abrirRecibo = async (id: number) => {
    setCargandoRecibo(true);
    setError('');
    try {
      const { data } = await cobroApi.getRecibo(id);
      setRecibo(data);
    } catch {
      setError('No se pudo abrir el recibo de cobro.');
    } finally {
      setCargandoRecibo(false);
    }
  };

  // ═══ Estadísticas dinámicas ═══
  const stats = useMemo(() => {
    const total = cobros.length;
    const montoTotal = cobros.reduce((sum, c) => sum + (c.valor || 0), 0);
    const totalPendiente = cobros.reduce((sum, c) => sum + (c.pendiente || 0), 0);

    return { total, montoTotal, totalPendiente };
  }, [cobros]);

  // ═══ Formateadores ═══
  const formatMoney = (value: number | null | undefined): string => {
    if (value == null || isNaN(value)) return 'RD$ 0.00';
    return new Intl.NumberFormat('es-DO', {
      style: 'currency',
      currency: 'DOP',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  };

  const formatDate = (date: string) => {
    if (!date) return '-';
    return new Date(date).toLocaleDateString('es-DO', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  };

  // ═══ Handlers de búsqueda y filtros ═══
  const handleSearch = () => {
    setCurrentPage(1);
    setFiltrosAplicados({ ...filters });
  };

  const handleClearFilters = () => {
    setFilters(FILTROS_INICIALES);
    setCurrentPage(1);
    setFiltrosAplicados({ ...FILTROS_INICIALES });
  };

  const cambiarVista = (nuevaVista: VistaMode) => {
    setCurrentPage(1);
    setVista(nuevaVista);
  };

  const handlePageSizeChange = (newSize: number) => {
    setPageSize(newSize);
    setCurrentPage(1);
  };

  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage);
    }
  };

  // ═══ Generar números de página ═══
  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    const maxVisible = 5;

    if (totalPages <= maxVisible) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      if (currentPage <= 3) {
        for (let i = 1; i <= 4; i++) pages.push(i);
        pages.push('...');
        pages.push(totalPages);
      } else if (currentPage >= totalPages - 2) {
        pages.push(1);
        pages.push('...');
        for (let i = totalPages - 3; i <= totalPages; i++) pages.push(i);
      } else {
        pages.push(1);
        pages.push('...');
        for (let i = currentPage - 1; i <= currentPage + 1; i++) pages.push(i);
        pages.push('...');
        pages.push(totalPages);
      }
    }
    return pages;
  };

  const rangoInicio = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const rangoFin = Math.min(currentPage * pageSize, totalItems);

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-amber-50 py-2 px-3">
      {recibo && createPortal(
        <div id="cobro-recibo" role="dialog" aria-modal="true" aria-labelledby="cobro-recibo-titulo"
          className="fixed inset-0 z-50 overflow-y-auto bg-black/50 p-4">
          <style>{`@media print {
            body > :not(#cobro-recibo), #cobro-recibo .recibo-acciones { display: none !important; }
            #cobro-recibo { position: static; background: white; overflow: visible; padding: 0; }
            #cobro-recibo article[data-formato="80mm"] { max-width: 76mm; padding: 2mm; font-size: 10pt; }
          }`}</style>
          <article data-formato={anchoRecibo} className="mx-auto max-w-2xl rounded-lg bg-white p-6 text-gray-900">
            <div className="recibo-acciones mb-4 flex flex-wrap items-center justify-end gap-3">
              <label>
                Formato
                <select className="ml-2 rounded border p-2" value={anchoRecibo}
                  onChange={event => setAnchoRecibo(event.target.value === '80mm' ? '80mm' : 'carta')}>
                  <option value="carta">Carta</option>
                  <option value="80mm">Térmico 80 mm</option>
                </select>
              </label>
              <button type="button" autoFocus onClick={() => setRecibo(null)} className="rounded border px-3 py-2">Cerrar</button>
              <button type="button" onClick={() => window.print()} className="rounded bg-emerald-800 px-3 py-2 text-white">Imprimir</button>
            </div>
            <h2 id="cobro-recibo-titulo" className="text-xl font-bold">Recibo {recibo.codigo}</h2>
            <p>{formatDate(recibo.fecha)} · {recibo.cliente}</p>
            {recibo.no_Cuota > 0 && <p>Cuota {recibo.no_Cuota}</p>}
            {recibo.estado && recibo.estado !== 'A' && <p>Estado: {recibo.estado}</p>}
            {recibo.tasa != null && <p>Tasa registrada: {recibo.tasa.toLocaleString('es-DO')}</p>}
            <dl className="my-4 space-y-1">
              {([
                ['Efectivo', recibo.efectivo],
                ['Cheque', recibo.cheque],
                ['Transferencia', recibo.transferencia],
                ['Tarjeta', recibo.tarjeta],
                ['Devuelta', recibo.devuelta],
              ] as const).filter(([, monto]) => monto !== 0).map(([nombre, monto]) => (
                <div className="flex justify-between" key={nombre}>
                  <dt>{nombre}{nombre === 'Transferencia' && recibo.referencia ? ` · Ref. ${recibo.referencia}` : ''}</dt>
                  <dd>{monedaRecibo(monto, recibo.moneda)}</dd>
                </div>
              ))}
              <div className="flex justify-between border-t pt-2 font-bold">
                <dt>Total recibido</dt><dd>{monedaRecibo(recibo.totalRecibido, recibo.moneda)}</dd>
              </div>
            </dl>
            {!!recibo.detalles.length && (
              <table className="w-full text-sm">
                <thead><tr><th className="text-left">Documento</th><th className="text-right">Monto aplicado</th></tr></thead>
                <tbody>{recibo.detalles.map((detalle, index) => (
                  <tr className="border-t" key={`${detalle.iddocumento}-${index}`}>
                    <td>{detalle.factura || `#${detalle.iddocumento}`}</td>
                    <td className="text-right">{monedaRecibo(detalle.monto, detalle.moneda)}</td>
                  </tr>
                ))}</tbody>
              </table>
            )}
          </article>
        </div>, document.body)}
      <div className="max-w-7xl mx-auto space-y-3">

        {/* ═══ HEADER ═══ */}
        <div className="bg-gradient-to-r from-emerald-800 to-emerald-700 rounded-xl shadow-lg overflow-hidden">
          <div className="px-5 py-4 flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-white flex items-center gap-2">
                <span>💰</span> Gestión de Cobros
              </h1>
              <p className="text-emerald-100 text-sm mt-0.5">Administra los cobros y avances de clientes</p>
            </div>
            <button
              onClick={() => navigate('/clientes/cobros/nuevo')}
              className="px-5 py-2.5 bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold rounded-lg shadow-lg transition-all hover:shadow-xl transform hover:-translate-y-0.5 flex items-center gap-2"
            >
              <span className="text-lg">➕</span>
              Nuevo Cobro
            </button>
          </div>
        </div>

        {/* ═══ TARJETAS ESTADÍSTICAS ═══ */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="bg-gradient-to-br from-emerald-600 to-emerald-700 text-white rounded-xl p-4 shadow-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs opacity-90 uppercase font-semibold">Total Registros</p>
                <p className="text-2xl font-bold mt-1">{stats.total}</p>
              </div>
              <div className="text-3xl opacity-50">📊</div>
            </div>
          </div>
          <div className="bg-gradient-to-br from-blue-500 to-blue-600 text-white rounded-xl p-4 shadow-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs opacity-90 uppercase font-semibold">Monto Total Cobrado</p>
                <p className="text-2xl font-bold mt-1">{formatMoney(stats.montoTotal)}</p>
              </div>
              <div className="text-3xl opacity-50">💵</div>
            </div>
          </div>
          <div className="bg-gradient-to-br from-orange-500 to-amber-500 text-white rounded-xl p-4 shadow-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs opacity-90 uppercase font-semibold">Balance Pendiente</p>
                <p className="text-2xl font-bold mt-1">{formatMoney(stats.totalPendiente)}</p>
              </div>
              <div className="text-3xl opacity-50">⚖️</div>
            </div>
          </div>
        </div>

        {/* ═══ FILTROS ═══ */}
        <div className="bg-white rounded-xl shadow-md border border-emerald-100 overflow-hidden">
          <div className="bg-gradient-to-r from-emerald-50 to-yellow-50 px-4 py-2 border-b border-emerald-100">
            <h2 className="text-sm font-bold text-emerald-800 flex items-center gap-2">
              <span className="w-1 h-4 bg-orange-500 rounded-full"></span>
              🔍 Filtros de Búsqueda
            </h2>
          </div>
          <div className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase tracking-wide mb-1">
                  Buscar por
                </label>
                <select
                  value={filters.columna}
                  onChange={(e) => setFilters(prev => ({ ...prev, columna: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-gray-200 text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition"
                >
                  <option value="cl.Razon_Social">Cliente</option>
                  <option value="c.Codigo">Código Cobro</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase tracking-wide mb-1">
                  Texto
                </label>
                <input
                  type="text"
                  placeholder="Buscar..."
                  value={filters.texto}
                  onChange={(e) => setFilters(prev => ({ ...prev, texto: e.target.value }))}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-gray-200 text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase tracking-wide mb-1">
                  Fecha Desde
                </label>
                <input
                  type="date"
                  value={filters.fecha1}
                  onChange={(e) => setFilters(prev => ({ ...prev, fecha1: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-gray-200 text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase tracking-wide mb-1">
                  Fecha Hasta
                </label>
                <input
                  type="date"
                  value={filters.fecha2}
                  onChange={(e) => setFilters(prev => ({ ...prev, fecha2: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-gray-200 text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition"
                />
              </div>

              <div className="flex gap-2 justify-end">
                <button
                  onClick={handleClearFilters}
                  className="px-4 py-2 text-xs font-semibold text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-all"
                >
                  🗑️ Limpiar
                </button>
                <button
                  onClick={handleSearch}
                  disabled={loading}
                  className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-50 flex items-center gap-2 transition-all shadow-sm hover:shadow"
                >
                  {loading ? (
                    <>
                      <span className="animate-spin w-3 h-3 border-2 border-white border-t-transparent rounded-full"></span>
                      Buscando...
                    </>
                  ) : (
                    <>🔍 Buscar</>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ═══ TABS Y TABLA ═══ */}
        <div className="bg-white rounded-xl shadow-md border border-emerald-100 overflow-hidden">
          <div className="border-b border-gray-100 px-4 flex items-center justify-between flex-wrap gap-2">
            <div className="flex gap-2">
              <button
                onClick={() => cambiarVista('normales')}
                className={`py-3 px-5 text-xs font-bold border-b-2 transition-all ${
                  vista === 'normales'
                    ? 'border-emerald-500 text-emerald-600 bg-emerald-50'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
              >
                📋 Cobros Normales
                <span className="ml-2 px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded-full text-[10px]">
                  {totalItems}
                </span>
              </button>
              <button
                onClick={() => cambiarVista('avances')}
                className={`py-3 px-5 text-xs font-bold border-b-2 transition-all ${
                  vista === 'avances'
                    ? 'border-orange-500 text-orange-600 bg-orange-50'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
              >
                ⏳ Avances de Cliente
                <span className="ml-2 px-2 py-0.5 bg-orange-100 text-orange-700 rounded-full text-[10px]">
                  {totalItems}
                </span>
              </button>
            </div>
          </div>

          {error && (
            <div className="m-4 p-3 bg-red-50 border-l-4 border-red-500 rounded-lg text-xs text-red-700 flex items-center gap-2">
              <span className="text-lg">⚠️</span>
              <span>{error}</span>
            </div>
          )}

          {/* ═══ VISTA: LISTADO ═══ */}
          <div className="overflow-x-auto">
            {loading ? (
              <div className="p-12 text-center">
                <div className="inline-block animate-spin w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full"></div>
                <p className="text-gray-500 text-sm mt-3">Cargando cobros...</p>
              </div>
            ) : cobros.length === 0 ? (
              <div className="p-12 text-center text-gray-500">
                <div className="text-5xl mb-3">📭</div>
                <p className="text-sm font-medium">No hay cobros registrados</p>
                <p className="text-xs mt-1">Intenta ajustar los filtros o crea un nuevo cobro</p>
              </div>
            ) : (
              <>
                {/* Controles de paginación superior */}
                <div className="px-4 py-2 bg-gray-50 border-b border-gray-100 flex items-center justify-between flex-wrap gap-2">
                  <div className="text-xs text-gray-600">
                    Mostrando <span className="font-bold text-emerald-700">{rangoInicio}</span> -
                    <span className="font-bold text-emerald-700">{rangoFin}</span> de
                    <span className="font-bold text-emerald-700"> {totalItems}</span> registros
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-gray-600">Mostrar:</label>
                    <select
                      value={pageSize}
                      onChange={(e) => handlePageSizeChange(Number(e.target.value))}
                      className="px-2 py-1 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none"
                    >
                      {PAGE_SIZES.map(size => (
                        <option key={size} value={size}>{size}</option>
                      ))}
                    </select>
                    <span className="text-xs text-gray-600">por página</span>
                  </div>
                </div>

                <table className="w-full text-xs">
                  <thead className="bg-gradient-to-r from-emerald-700 to-emerald-600 text-white">
                    <tr>
                      <th className="px-3 py-3 text-left font-semibold">Fecha</th>
                      <th className="px-3 py-3 text-left font-semibold">Código</th>
                      <th className="px-3 py-3 text-left font-semibold">Cliente</th>
                      <th className="px-3 py-3 text-right font-semibold">Monto</th>
                      <th className="px-3 py-3 text-right font-semibold">Pendiente</th>
                      <th className="px-3 py-3 text-center font-semibold">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {cobros.slice((currentPage - 1) * pageSize, rangoFin).map((c, idx) => (
                      <tr
                        key={c.idcobro}
                        className={`hover:bg-emerald-50 transition-colors ${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}`}
                      >
                        <td className="px-3 py-3 text-gray-700">{formatDate(c.fecha)}</td>
                        <td className="px-3 py-3">
                          <span className="font-mono font-bold text-emerald-700">{c.codigo}</span>
                        </td>
                        <td className="px-3 py-3 font-medium text-gray-800">{c.razon_Social}</td>
                        <td className="px-3 py-3 text-right font-mono font-bold text-green-700 text-sm">
                          {formatMoney(c.valor)}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-red-600">
                          {formatMoney(c.pendiente)}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex justify-center gap-1">
                            <button
                              onClick={() => navigate(`/clientes/cobros/${c.idcobro}/editar`)}
                              className="p-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded transition-colors"
                              title="Editar"
                            >
                              ✏️
                            </button>
                            {vista === 'avances' && c.pendiente > 0 && (
                              <button type="button" className="rounded bg-emerald-50 p-1.5 text-emerald-800"
                                onClick={() => navigate(`/clientes/cobros/nuevo?avanceId=${c.idcobro}`)}>
                                Aplicar
                              </button>
                            )}
                            <button
                              disabled={cargandoRecibo}
                              onClick={() => void abrirRecibo(c.idcobro)}
                              className="p-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded transition-colors"
                              title="Imprimir"
                            >
                              🖨️
                            </button>
                            <button
                              type="button"
                              disabled={anulando}
                              onClick={() => void anularCobro(c)}
                              className="rounded bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                            >
                              Anular
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* ═══ PAGINACIÓN INFERIOR ═══ */}
                {totalPages > 1 && (
                  <div className="px-4 py-3 bg-gray-50 border-t border-gray-100 flex items-center justify-between flex-wrap gap-2">
                    <div className="text-xs text-gray-600">
                      Página <span className="font-bold text-emerald-700">{currentPage}</span> de{' '}
                      <span className="font-bold text-emerald-700">{totalPages}</span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handlePageChange(currentPage - 1)}
                        disabled={currentPage === 1 || loading}
                        className="px-3 py-1.5 text-xs font-medium bg-white border border-gray-200 rounded-lg hover:bg-emerald-50 hover:border-emerald-300 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                      >
                        ◀ Anterior
                      </button>

                      {getPageNumbers().map((page, idx) => (
                        <button
                          key={idx}
                          onClick={() => typeof page === 'number' && handlePageChange(page)}
                          disabled={page === '...' || loading}
                          className={`min-w-[32px] px-2 py-1.5 text-xs font-medium rounded-lg transition-all ${
                            page === currentPage
                              ? 'bg-emerald-600 text-white shadow-sm'
                              : page === '...'
                              ? 'bg-transparent text-gray-400 cursor-default'
                              : 'bg-white border border-gray-200 hover:bg-emerald-50 hover:border-emerald-300'
                          }`}
                        >
                          {page}
                        </button>
                      ))}

                      <button
                        onClick={() => handlePageChange(currentPage + 1)}
                        disabled={currentPage === totalPages || loading}
                        className="px-3 py-1.5 text-xs font-medium bg-white border border-gray-200 rounded-lg hover:bg-emerald-50 hover:border-emerald-300 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                      >
                        Siguiente ▶
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* ═══ FOOTER ═══ */}
        <div className="text-center text-xs text-gray-500 py-2">
          💡 Tip: Presiona <kbd className="px-1.5 py-0.5 bg-gray-100 rounded border border-gray-300 text-[10px]">Enter</kbd> en el campo de búsqueda para buscar rápidamente
        </div>
      </div>
    </div>
  );
}