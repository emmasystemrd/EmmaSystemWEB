import { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { proveedorApi, type ProveedorSaveDto } from '../../api/proveedor.api';
import { useAuthStore } from '../../store/authStore';

export default function ProveedorFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const idEmpresa = user?.idempresa ?? 1;
  const esEdicion = !!id;

  const toPercentage = (value: number | null | undefined): number => {
    if (value == null) return 0;
    return Math.round(value * 100);
  };

  const toDecimal = (percent: number): number => {
    return parseFloat((percent / 100).toFixed(4));
  };

  const [form, setForm] = useState<ProveedorSaveDto>({
    codigo: '',
    razon_Social: '',
    nombre_Comercial: '',
    tipo: 1,
    tipo_Id: 1,
    num_Documento: '',
    fecha_Nacimiento: new Date().toISOString().split('T')[0],
    direccion: '',
    telefono: '',
    email: '',
    tipo_B_S: 1,
    retencion_ITBIS: 18,
    retencion_ISR: 10,
    limite: 0,
    balance: 0,
    fecha1: new Date().toISOString().split('T')[0],
    num_Cuenta: '',
    plazo: 30,
    descuento: 0,
    forma_Pago: 1,
    comentario: '',
    idprovincia: 1,
    idmunicipio: 1,
    idsector: 1,
    ruta: '',
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const isInitializedRef = useRef(false);

  useEffect(() => {
    if (!isInitializedRef.current) {
      if (esEdicion && id) {
        loadProveedor(parseInt(id));
      }
      isInitializedRef.current = true;
    }
  }, [id, esEdicion]);

  const loadProveedor = async (idProveedor: number) => {
    setLoading(true);
    try {
      const { data } = await proveedorApi.getById(idProveedor);
      setForm({
        codigo: data.codigo || '',
        razon_Social: data.razon_Social || '',
        nombre_Comercial: data.nombre_Comercial || '',
        tipo: data.tipo ?? 1,
        tipo_Id: data.tipo_Id ?? 1,
        num_Documento: data.num_Documento || '',
        fecha_Nacimiento: data.fecha_Nacimiento || new Date().toISOString().split('T')[0],
        direccion: data.direccion || '',
        telefono: data.telefono || '',
        email: data.email || '',
        tipo_B_S: data.tipo_B_S ?? 1,
        retencion_ITBIS: data.retencion_ITBIS ?? 18,
        retencion_ISR: data.retencion_ISR ?? 10,
        limite: data.limite ?? 0,
        balance: data.balance ?? 0,
        fecha1: data.fecha1 || new Date().toISOString().split('T')[0],
        num_Cuenta: data.num_Cuenta || '',
        plazo: data.plazo ?? 30,
        descuento: data.descuento ?? 0,
        forma_Pago: data.forma_Pago ?? 1,
        comentario: data.comentario || '',
        idprovincia: data.idprovincia ?? 1,
        idmunicipio: data.idmunicipio ?? 1,
        idsector: data.idsector ?? 1,
        ruta: data.ruta || '',
      });
    } catch (err: any) {
      console.error('Error al cargar proveedor:', err);
      setError('No se pudieron cargar los datos del proveedor');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      if (esEdicion && id) {
        await proveedorApi.update(parseInt(id), form);
      } else {
        await proveedorApi.create(form);
      }

      setSuccess(esEdicion ? '✅ Proveedor actualizado correctamente' : '✅ Proveedor guardado correctamente');
      setTimeout(() => navigate('/proveedores'), 1500);
    } catch (err: any) {
      console.error('Error al guardar:', err);
      const serverMsg = err.response?.data?.message || err.response?.data?.title;
      setError(serverMsg || err.message || 'Error al guardar el proveedor');
    } finally {
      setLoading(false);
    }
  };

  if (loading && esEdicion) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-50 via-white to-amber-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-emerald-200 border-t-emerald-600 mx-auto mb-3" />
          <p className="text-sm text-gray-500">Cargando proveedor...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-amber-50 py-4 px-4">
      <div className="max-w-7xl mx-auto space-y-4">

        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-800 to-emerald-700 rounded-xl shadow-md overflow-hidden">
          <div className="px-5 py-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-lg font-bold text-white flex items-center gap-2">
                {esEdicion ? '✏️ Editar Proveedor' : '👤 Nuevo Proveedor'}
              </h1>
              <p className="text-emerald-100 text-xs">Complete la información del proveedor</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => navigate('/proveedores')}
                className="px-4 py-2 text-xs font-semibold text-emerald-700 bg-white rounded-lg hover:bg-gray-50 transition shadow">
                ← Cancelar
              </button>
              <button form="proveedor-form" type="submit" disabled={loading}
                className="px-4 py-2 text-xs font-bold text-white bg-orange-500 rounded-lg hover:bg-orange-600 transition shadow disabled:opacity-50 flex items-center gap-1.5">
                {loading ? (
                  <>
                    <div className="animate-spin h-3 w-3 border-2 border-white border-t-transparent rounded-full" />
                    Guardando...
                  </>
                ) : '💾 Guardar'}
              </button>
            </div>
          </div>
        </div>

        {/* Mensajes */}
        {error && (
          <div className="bg-red-50 border-l-4 border-red-500 rounded-lg p-3 text-sm text-red-700 shadow-sm flex items-center justify-between">
            <span>⚠️ {error}</span>
            <button onClick={() => setError('')} className="text-red-400 hover:text-red-600">✕</button>
          </div>
        )}
        {success && (
          <div className="bg-emerald-50 border-l-4 border-emerald-500 rounded-lg p-3 text-sm text-emerald-700 shadow-sm">
            {success}
          </div>
        )}

        <form id="proveedor-form" onSubmit={handleSubmit} className="space-y-4">

          {/* Información General */}
          <div className="bg-white rounded-xl shadow-md border border-emerald-100 overflow-hidden">
            <div className="bg-gradient-to-r from-emerald-50 to-yellow-50 px-4 py-2.5 border-b border-emerald-100">
              <h3 className="text-sm font-bold text-emerald-800 flex items-center gap-2">
                <span className="w-1.5 h-5 bg-orange-500 rounded-full"></span>
                📋 Información General
              </h3>
            </div>
            <div className="p-4 space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Código *</label>
                  <input type="text" required value={form.codigo}
                    onChange={(e) => setForm({ ...form, codigo: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition"
                    placeholder="Auto" />
                  <p className="text-[10px] text-gray-400 mt-0.5">Auto-generado</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Razón Social *</label>
                  <input type="text" required value={form.razon_Social}
                    onChange={(e) => setForm({ ...form, razon_Social: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition"
                    placeholder="Ej: Distribuidora del Norte SRL" />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Nombre Comercial *</label>
                  <input type="text" required value={form.nombre_Comercial}
                    onChange={(e) => setForm({ ...form, nombre_Comercial: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition"
                    placeholder="Ej: Distribuidora del Norte" />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Tipo *</label>
                  <select required value={form.tipo}
                    onChange={(e) => setForm({ ...form, tipo: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-emerald-500 outline-none transition">
                    <option value={1}>Nacional</option>
                    <option value={2}>Extranjero</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Tipo ID *</label>
                  <select required value={form.tipo_Id}
                    onChange={(e) => setForm({ ...form, tipo_Id: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-emerald-500 outline-none transition">
                    <option value={1}>Cedula</option>
                    <option value={2}>RNC</option>
                    <option value={3}>Pasaporte</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Doc. Número *</label>
                  <input type="text" required value={form.num_Documento}
                    onChange={(e) => setForm({ ...form, num_Documento: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition"
                    placeholder="000-0000-000" />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Fecha Nacimiento</label>
                  <input type="date" value={form.fecha_Nacimiento}
                    onChange={(e) => setForm({ ...form, fecha_Nacimiento: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition" />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">ITBIS Retención %</label>
                  <input type="number" min="0" max="100" value={form.retencion_ITBIS}
                    onChange={(e) => setForm({ ...form, retencion_ITBIS: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition" />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">ISR Retención %</label>
                  <input type="number" min="0" max="100" value={form.retencion_ISR}
                    onChange={(e) => setForm({ ...form, retencion_ISR: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition" />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Limite Crédito</label>
                  <input type="number" step="0.01" value={form.limite}
                    onChange={(e) => setForm({ ...form, limite: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition" />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Dias Plazo Pago</label>
                  <input type="number" value={form.plazo}
                    onChange={(e) => setForm({ ...form, plazo: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition" />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Descuento %</label>
                  <input type="number" step="0.01" value={form.descuento}
                    onChange={(e) => setForm({ ...form, descuento: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition" />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Forma Pago</label>
                  <select value={form.forma_Pago}
                    onChange={(e) => setForm({ ...form, forma_Pago: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-emerald-500 outline-none transition">
                    <option value={1">Contado</option>
                    <option value={2">Credito 30 dias</option>
                    <option value={3">Credito 60 dias</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Direccion *</label>
                <textarea required value={form.direccion}
                  onChange={(e) => setForm({ ...form, direccion: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition resize-none"
                  placeholder="Direccion completa del proveedor" />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Telefono *</label>
                  <input type="tel" required value={form.telefono}
                    onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition"
                    placeholder="+1 809-555-0000" />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Email *</label>
                  <input type="email" required value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition"
                    placeholder="contacto@proveedor.com" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Comentario</label>
                <textarea value={form.comentario}
                  onChange={(e) => setForm({ ...form, comentario: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition resize-none"
                  placeholder="Comentarios adicionales..." />
              </div>
            </div>
          </div>

          {/* Cuentas y Rutas */}
          <div className="bg-white rounded-xl shadow-md border border-emerald-100 overflow-hidden">
            <div className="bg-gradient-to-r from-emerald-50 to-yellow-50 px-4 py-2.5 border-b border-emerald-100">
              <h3 className="text-sm font-bold text-emerald-800 flex items-center gap-2">
                <span className="w-1.5 h-5 bg-orange-500 rounded-full"></span>
                📍 Datos Adicionales
              </h3>
            </div>
            <div className="p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Provincia</label>
                <select value={form.idprovincia}
                  onChange={(e) => setForm({ ...form, idprovincia: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-emerald-500 outline-none transition">
                  <option value={1">Santo Domingo</option>
                  <option value={2">Santiago</option>
                  <option value={3">La Vega</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Municipio</label>
                <select value={form.idmunicipio}
                  onChange={(e) => setForm({ ...form, idmunicipio: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-emerald-500 outline-none transition">
                  <option value={1">Santo Domingo Oeste</option>
                  <option value={2">Santo Domingo Este</option>
                  <option value={3">Santo Domingo Norte</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Sector</label>
                <select value={form.idsector}
                  onChange={(e) => setForm({ ...form, idsector: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-emerald-500 outline-none transition">
                  <option value={1">General</option>
                  <option value={2">Primario</option>
                  <option value={3">Secundario</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Ruta/Archivo</label>
                <input type="text" value={form.ruta}
                  onChange={(e) => setForm({ ...form, ruta: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition"
                  placeholder="Ruta a documento fiscal" />
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}