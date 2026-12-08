import type { ProveedorDto } from '../../api/proveedor.api';
import ProveedorBusqueda from './ProveedorBusqueda';

export default function ProveedorSelector({ onSeleccionar }: { onSeleccionar: (p: ProveedorDto) => void }) {
  return (
    <ProveedorBusqueda acciones={p => (
      <button type="button" className="text-emerald-700" onClick={() => onSeleccionar(p)}>Seleccionar</button>
    )} />
  );
}
