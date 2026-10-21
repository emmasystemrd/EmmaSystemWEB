import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { proveedorApi, type ProveedorDto } from '../../api/proveedor.api';

export default function ProveedorSelector() {
  const navigate = useNavigate();
  const [proveedores, setProveedores] = useState<ProveedorDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');

  useEffect(() => {
    const loadProveedores = async () => {
      setLoading(true);
      try {
        const { data } = await proveedorApi.getAll();
        setProveedores(data || []);
      } catch (err: any) {
        console.error('Error al cargar proveedores:', err);
        setError('No se pudieron cargar los proveedores');
      } finally {
        setLoading(false);
      }
    };
    loadProveedores();
  }, []);

  useEffect(() => {
    if (busqueda.trim()) {
      const term = busqueda.toLowerCase();
      setProveedores(prev =>
        prev.filter(p =>
          p.codigo.toLowerCase().includes(term) ||
          p.razon_Social.toLowerCase().includes(term) ||
          p.nombre_Comercial.toLowerCase().includes(term)
        )
      );
    }
  }, [busqueda]);

  const handleSeleccionar = (proveedor: ProveedorDto) => {
    navigate(`/proveedores/editar/${proveedor.idproveedor}`);
  };

  const handleEliminar = async (id: number, nombre: string) => {
    if (!confirm(`¿Eliminar al proveedor "${nombre}"?`)) return;
    try {
      await proveedorApi.delete(id);
      setProveedores(prev => prev.filter(p => p.idproveedor !== id));
    } catch (err: any) {
      alert(`Error al eliminar: ${err.message || 'Intente nuevamente'}`);
    }
  };

  const formatMoney = (value: number | null | undefined): string => {
    if (value == null || isNaN(value)) return '0.00';
    return new Intl.NumberFormat('es-DO', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-emerald-100 p-4">
      <div className="flex items-center gap-2 mb-3">
        <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input
          type="text"
          placeholder="Buscar proveedor..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          className="w-full pl-8 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition"
        />
      </div>

      {error && (
        <div className="bg-red-50 border-l-4 border-red-500 rounded-lg p-2 text-xs text-red-700 mb-3">
          ⚠️ {error}
        </div>
      )}

      {loading ? (
        <div className="text-center py-8">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-emerald-200 border-t-emerald-600 mb-3" />
          <p className="text-sm text-gray-500">Cargando proveedores...</p>
        </div>
      ) : proveedores.length === 0 ? (
        <div className="text-center py-8">
          <p className="text-sm text-gray-500">No hay proveedores registrados</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gradient-to-r from-emerald-50 to-yellow-50 border-b border-emerald-100">
              <tr>
                <th className="px-3 py-2 text-left text-xs font-semibold text-emerald-800">Código</th>
                <th className="px-3 py-2 text-left text-xs font-semibold text-emerald-800">Razón Social</th>
                <th className="px-3 py-2 text-left text-xs font-semibold text-emerald-800">Doc.</th>
                <th className="px-3 py-2 text-right text-xs font-semibold text-emerald-800">Balance</th>
                <th className="px-3 py-2 text-center text-xs font-semibold text-emerald-800">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {proveedores.map((p) => (
                <tr key={p.idproveedor} className="hover:bg-orange-50/60 transition-colors">
                  <td className="px-3 py-2 font-mono text-xs text-gray-900">{p.codigo}</td>
                  <td className="px-3 py-2 text-xs text-gray-600">
                    <div className="font-medium text-gray-800">{p.razon_Social}</div>
                    <div className="text-[10px] text-gray-400">{p.nombre_Comercial}</div>
                  </td>
                  <td className="px-3 py-2 text-xs font-mono text-gray-600">{p.num_Documento}</td>
                  <td className="px-3 py-2 text-right text-xs font-medium text-emerald-700">
                    {formatMoney(p.balance)}
                  </td>
                  <td className="px-3 py-2 text-center text-right">
                    <button
                      onClick={() => handleSeleccionar(p)}
                      className="p-1 rounded bg-emerald-600 text-white text-xs hover:bg-emerald-700 transition"
                      title="Seleccionar proveedor"
                    >
                      ✓
                    </button>
                    <button
                      onClick={() => handleEliminar(p.idproveedor, p.razon_Social)}
                      className="p-1 rounded bg-red-50 text-red-600 hover:bg-red-100 transition"
                      title="Eliminar proveedor"
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}