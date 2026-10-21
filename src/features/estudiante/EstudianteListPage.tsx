// emmasystem-web/src/features/estudiante/EstudianteListPage.tsx  (REEMPLAZAR COMPLETO)
import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { estudianteApi, type EstudianteListadoDto } from '../../api/estudiante.api';

type SortKey = 'codigo' | 'estudiante' | 'num_Documento' | 'fecha_Nacimiento' | 'telefono' | 'estado';
type SortDir = 'asc' | 'desc';

const COLUMNAS: { key: SortKey; label: string; align: 'left' | 'center' }[] = [
  { key: 'codigo', label: 'Código', align: 'left' },
  { key: 'estudiante', label: 'Estudiante', align: 'left' },
  { key: 'num_Documento', label: 'Documento', align: 'left' },
  { key: 'fecha_Nacimiento', label: 'Fecha Nac.', align: 'left' },
  { key: 'telefono', label: 'Teléfono', align: 'left' },
  { key: 'estado', label: 'Estado', align: 'center' },
];

const collator = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });

const valorOrden = (e: EstudianteListadoDto, key: SortKey): string | number | null => {
  const v = e[key];
  if (key === 'fecha_Nacimiento') {
    if (!v) return null;
    const t = new Date(v).getTime();
    return Number.isNaN(t) ? null : t;
  }
  const s = (v ?? '').toString().trim();
  return s === '' ? null : s;
};

export default function EstudianteListPage() {
  const navigate = useNavigate();
  const [estudiantes, setEstudiantes] = useState<EstudianteListadoDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir } | null>(null);

  const cargarEstudiantes = async (texto: string = busqueda) => {
    setLoading(true);
    setError('');
    try {
      const { data } = texto.trim()
        ? await estudianteApi.search(texto.trim())
        : await estudianteApi.getAll();
      setEstudiantes(data);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Error al cargar estudiantes');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarEstudiantes('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleBuscar = (e: React.FormEvent) => {
    e.preventDefault();
    cargarEstudiantes(busqueda);
  };

  const handleLimpiar = () => {
    setBusqueda('');
    cargarEstudiantes('');
  };

  const handleEliminar = async (id: number, nombre: string) => {
    if (!window.confirm(`¿Estás seguro de eliminar al estudiante "${nombre}"?`)) return;
    try {
      await estudianteApi.delete(id);
      cargarEstudiantes(busqueda);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Error al eliminar');
    }
  };

  const toggleSort = (key: SortKey) => {
    setSort(prev => {
      if (!prev || prev.key !== key) return { key, dir: 'asc' };
      if (prev.dir === 'asc') return { key, dir: 'desc' };
      return null;
    });
  };

  const ordenados = useMemo(() => {
    if (!sort) return estudiantes;
    const factor = sort.dir === 'asc' ? 1 : -1;
    return [...estudiantes].sort((a, b) => {
      const va = valorOrden(a, sort.key);
      const vb = valorOrden(b, sort.key);
      if (va === null && vb === null) return 0;
      if (va === null) return 1;
      if (vb === null) return -1;
      const r = typeof va === 'number' && typeof vb === 'number'
        ? va - vb
        : collator.compare(String(va), String(vb));
      return r * factor;
    });
  }, [estudiantes, sort]);

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('es-DO');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-amber-50 py-4 px-3">
      <div className="max-w-7xl mx-auto space-y-4">

        <div className="bg-gradient-to-r from-emerald-800 to-emerald-700 rounded-xl shadow-md overflow-hidden">
          <div className="px-6 py-4 flex justify-between items-center">
            <div>
              <h1 className="text-xl font-bold text-white">🎓 Gestión de Estudiantes</h1>
              <p className="text-emerald-100 text-xs">Administra la información de los estudiantes</p>
            </div>
            <button
              onClick={() => navigate('/educacion/estudiantes/nuevo')}
              className="px-4 py-2 bg-white text-emerald-700 text-xs font-bold rounded-lg hover:bg-emerald-50 shadow"
            >
              ➕ Nuevo Estudiante
            </button>
          </div>
        </div>

        <form onSubmit={handleBuscar} className="bg-white rounded-xl shadow border border-gray-100 p-4">
          <div className="flex gap-2">
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="🔍 Buscar por nombre, documento, teléfono, padre..."
              aria-label="Buscar estudiantes"
              className="flex-1 px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none"
            />
            <button type="submit" className="px-4 py-2 bg-emerald-600 text-white text-xs font-bold rounded-lg hover:bg-emerald-700">
              Buscar
            </button>
            {busqueda && (
              <button type="button" onClick={handleLimpiar}
                className="px-4 py-2 bg-gray-200 text-gray-700 text-xs font-bold rounded-lg hover:bg-gray-300">
                Limpiar
              </button>
            )}
          </div>
        </form>

        {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs text-center">⚠️ {error}</div>}

        <div className="bg-white rounded-xl shadow border border-gray-100 overflow-hidden">
          <div className="px-4 py-2 bg-gray-50 border-b text-[11px] text-gray-600 flex justify-between">
            <span>Total: <strong>{ordenados.length}</strong> estudiante(s)</span>
            {sort && (
              <button type="button" onClick={() => setSort(null)} className="text-emerald-700 font-semibold hover:underline">
                Quitar orden
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-gray-50 text-gray-700 uppercase text-[10px]">
                <tr>
                  {COLUMNAS.map(col => {
                    const activo = sort?.key === col.key;
                    return (
                      <th
                        key={col.key}
                        scope="col"
                        aria-sort={activo ? (sort!.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                        className={`px-3 py-3 ${col.align === 'center' ? 'text-center' : 'text-left'}`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleSort(col.key)}
                          title={`Ordenar por ${col.label}`}
                          className={`inline-flex items-center gap-1 uppercase font-bold rounded px-1 py-0.5 hover:text-emerald-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500 ${activo ? 'text-emerald-700' : ''}`}
                        >
                          {col.label}
                          <span aria-hidden="true" className={activo ? '' : 'opacity-30'}>
                            {activo ? (sort!.dir === 'asc' ? '▲' : '▼') : '↕'}
                          </span>
                        </button>
                      </th>
                    );
                  })}
                  <th scope="col" className="px-3 py-3 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? (
                  <tr><td colSpan={7} className="p-8 text-center text-gray-500">Cargando...</td></tr>
                ) : ordenados.length === 0 ? (
                  <tr><td colSpan={7} className="p-8 text-center text-gray-500">No se encontraron estudiantes</td></tr>
                ) : (
                  ordenados.map(est => (
                    <tr key={est.idEstudiante} className="hover:bg-gray-50">
                      <td className="px-3 py-2 font-mono font-bold text-emerald-700">{est.codigo}</td>
                      <td className="px-3 py-2 font-semibold text-gray-900">{est.estudiante}</td>
                      <td className="px-3 py-2 font-mono text-gray-600">{est.num_Documento}</td>
                      <td className="px-3 py-2">{formatDate(est.fecha_Nacimiento)}</td>
                      <td className="px-3 py-2 font-mono">{est.telefono}</td>
                      <td className="px-3 py-2 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                          est.estado === 'A' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                        }`}>
                          {est.estado === 'A' ? '● Activo' : '● Inactivo'}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-center space-x-2">
                        <button onClick={() => navigate(`/educacion/estudiantes/editar/${est.idEstudiante}`)}
                          className="text-blue-600 hover:text-blue-800" title="Editar" aria-label={`Editar ${est.estudiante}`}>✏️</button>
                        <button onClick={() => handleEliminar(est.idEstudiante, est.estudiante)}
                          className="text-red-600 hover:text-red-800" title="Eliminar" aria-label={`Eliminar ${est.estudiante}`}>🗑️</button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}