import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { mensajeProveedor, proveedorApi } from '../../api/proveedor.api';
import type { ProveedorDto } from '../../api/proveedor.api';
import ProveedorBusqueda from './ProveedorBusqueda';
import ProveedorSelector from './ProveedorSelector';

export default function ProveedorListPage() {
  const navigate = useNavigate();
  const [seleccionando, setSeleccionando] = useState(false);
  const [error, setError] = useState('');
  const [eliminando, setEliminando] = useState(false);
  const [revision, setRevision] = useState(0);

  async function eliminar(p: ProveedorDto) {
    if (!window.confirm(`¿Eliminar a ${p.razon_Social}?`)) return;
    setEliminando(true);
    setError('');
    try {
      await proveedorApi.delete(p.idproveedor);
      setRevision(x => x + 1);
    } catch (e) {
      setError(mensajeProveedor(e));
    } finally {
      setEliminando(false);
    }
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-amber-50 px-3 py-2">
      <div className="mx-auto max-w-7xl space-y-2">
      <header className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-gradient-to-r from-emerald-800 to-emerald-700 px-4 py-2 shadow-md">
        <h1 className="text-lg font-bold text-white">Proveedores</h1>
        <Link className="rounded-lg bg-orange-500 px-3 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-orange-600" to="/proveedores/nuevo">Nuevo proveedor</Link>
      </header>
      {error && <p role="alert" className="rounded-lg border-l-4 border-red-500 bg-red-50 p-2 text-xs text-red-700">{error}</p>}
      <button className="rounded border px-3 py-2" type="button" onClick={() => setSeleccionando(x => !x)}>
        {seleccionando ? 'Cerrar selector' : 'Abrir selector'}
      </button>
      {seleccionando ? <ProveedorSelector onSeleccionar={p => navigate('/proveedores/editar/' + p.idproveedor)} /> :
      <ProveedorBusqueda revision={revision} acciones={p => (
        <div className="flex justify-end gap-1.5">
          <Link className="rounded-md bg-blue-50 px-2 py-1 text-xs text-blue-700 hover:bg-blue-100" to={`/proveedores/editar/${p.idproveedor}`}>Editar</Link>
          <button type="button" className="rounded-md bg-red-50 px-2 py-1 text-xs text-red-700 hover:bg-red-100" disabled={eliminando} onClick={() => void eliminar(p)}>Eliminar</button>
        </div>
      )} />}
      </div>
    </main>
  );
}
