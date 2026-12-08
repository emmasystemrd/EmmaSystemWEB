import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { mensajeProveedor, proveedorApi } from '../../api/proveedor.api';
import type { ProveedorDto } from '../../api/proveedor.api';

export const tiposProveedor = ['Persona jurídica', 'Persona física', 'Proveedor informal', 'Otro'];
export const tipos606 = [
  'Gastos de personal', 'Trabajos, suministros y servicios', 'Arrendamientos',
  'Gastos de activos fijos', 'Representación', 'Otras deducciones admitidas',
  'Gastos financieros', 'Gastos extraordinarios', 'Costo de venta', 'Adquisición de activos', 'Seguros',
];
export const comprobantesFijos = [
  { id: '99', nombre: 'Seleccione un comprobante' }, { id: '01', nombre: 'Crédito fiscal' },
  { id: '14', nombre: 'Regímenes especiales' }, { id: '90', nombre: 'Importación' },
  { id: '00', nombre: 'Otro' },
];

const campos = [
  ['Razon_Social', 'Razón social'], ['Nombre_Comercial', 'Nombre comercial'],
  ['Tipo', 'Tipo de contribuyente'], ['Num_Documento', 'Documento'], ['Direccion', 'Dirección'],
  ['Telefono', 'Teléfono'], ['Telefono2', 'Teléfono 2'], ['Email', 'Correo'],
  ['Actividad_Comercial', 'Actividad comercial'], ['Tipo_BS', 'Tipo de gasto 606'],
  ['Comprobante', 'Comprobante'],
];
const moneda = new Intl.NumberFormat('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

type Props = { acciones: (proveedor: ProveedorDto) => ReactNode; revision?: number };

export default function ProveedorBusqueda({ acciones, revision = 0 }: Props) {
  const [campo, setCampo] = useState('Razon_Social');
  const [texto, setTexto] = useState('');
  const [filas, setFilas] = useState<ProveedorDto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const opciones = campo === 'Tipo' ? tiposProveedor : campo === 'Tipo_BS' ? tipos606 : null;

  useEffect(() => {
    const controller = new AbortController();
    const cargar = async () => {
      setCargando(true);
      setError('');
      try {
        const { data } = texto.trim()
          ? await proveedorApi.buscar(texto.trim(), campo, controller.signal)
          : await proveedorApi.getAll(controller.signal);
        if (!controller.signal.aborted) setFilas(data);
      } catch (e) {
        if (!controller.signal.aborted) setError(mensajeProveedor(e));
      } finally {
        if (!controller.signal.aborted) setCargando(false);
      }
    };
    const timer = window.setTimeout(cargar, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [campo, texto, revision]);

  return (
    <section className="overflow-hidden rounded-xl border border-emerald-100 bg-white shadow-md">
      <div className="flex flex-wrap gap-2 p-3">
        <select aria-label="Buscar por" className="rounded-lg border border-gray-200 px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-emerald-500" value={campo}
          onChange={e => { setCampo(e.target.value); setTexto(''); }}>
          {campos.map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
        </select>
        {opciones ? (
          <select aria-label="Filtro de proveedores" className="rounded-lg border border-gray-200 px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-emerald-500" value={texto}
            onChange={e => setTexto(e.target.value)}>
            <option value="">Todos</option>
            {opciones.map((nombre, i) => <option key={nombre} value={i + 1}>{nombre}</option>)}
          </select>
        ) : (
          <input aria-label="Buscar proveedores" className="rounded-lg border border-gray-200 px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-emerald-500" maxLength={50}
            value={texto} onChange={e => setTexto(e.target.value)} placeholder="Buscar…" />
        )}
      </div>
      {error ? <p role="alert" className="p-3 text-xs text-red-700">{error}</p> : cargando ? <p className="p-3 text-xs text-gray-500">Cargando proveedores…</p> : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-left text-xs">
            <thead className="bg-gradient-to-r from-emerald-50 to-yellow-50 text-emerald-800">
              <tr><th className="p-2">Tipo</th><th>Documento</th><th>Razón social</th>
                <th>Moneda</th><th>Balance</th><th className="pr-3 text-right">Acciones</th></tr>
            </thead>
            <tbody>
              {filas.map(p => (
                <tr key={p.idproveedor} className="border-b border-gray-100 hover:bg-orange-50">
                  <td className="p-2">{tiposProveedor[p.tipo - 1] ?? p.tipo}</td>
                  <td>{p.num_Documento}</td><td>{p.razon_Social}</td>
                  <td>{p.moneda}</td><td>{moneda.format(p.balance)}</td><td className="py-1.5 pr-3">{acciones(p)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="px-3 py-2 text-[10px] text-gray-500">{filas.length ? `Proveedores: ${filas.length}` : 'Sin resultados'}</p>
        </div>
      )}
    </section>
  );
}
