import { useEffect, useId, useState, type ChangeEventHandler } from 'react';
import { cobroApi, type CuentaTransferenciaDto } from '../api/cobro.api';

interface Props {
  value: number | null;
  onChange: ChangeEventHandler<HTMLSelectElement>;
  monedaCobro: number;
  requerida: boolean;
  soloLectura?: boolean;
  onMonedaCuentaChange?: (idMoneda: number | null) => void;
}

export default function CuentaTransferenciaSelect({
  value, onChange, monedaCobro, requerida, soloLectura = false, onMonedaCuentaChange,
}: Props) {
  const id = useId();
  const [cuentas, setCuentas] = useState<CuentaTransferenciaDto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let vigente = true;
    cobroApi.getCuentasTransferencia()
      .then(({ data }) => { if (vigente) setCuentas(data); })
      .catch(() => { if (vigente) setError('No se pudieron cargar las cuentas bancarias.'); })
      .finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, []);

  const compatibles = cuentas.filter(c => c.idmoneda === 1 || c.idmoneda === monedaCobro);
  const seleccionValida = compatibles.some(c => c.idcuenta === Number(value));
  const opciones = soloLectura ? cuentas : compatibles;

  return (
    <div>
      <label htmlFor={id} className="block text-[11px] font-semibold uppercase text-gray-700">
        Cuenta de transferencia
      </label>
      <select id={id} name="banco_transf"
        value={(soloLectura || seleccionValida) ? value || '' : ''}
        onChange={event => {
          const cuenta = opciones.find(c => c.idcuenta === Number(event.target.value));
          onMonedaCuentaChange?.(cuenta?.idmoneda ?? null);
          onChange(event);
        }}
        required={requerida && !soloLectura} disabled={soloLectura}
        className="w-full rounded-lg border border-gray-200 px-2 py-1.5 text-xs">
        <option value="">{cargando ? 'Cargando cuentas…' : 'Seleccionar cuenta bancaria'}</option>
        {soloLectura && !!value && !cuentas.some(c => c.idcuenta === Number(value)) && (
          <option value={value}>Cuenta #{value}</option>
        )}
        {opciones.map(c => (
          <option key={c.idcuenta} value={c.idcuenta}>
            {[c.banco, c.descripcion, c.ultimosDigitos && `•••• ${c.ultimosDigitos}`, c.moneda].filter(Boolean).join(' · ')}
          </option>
        ))}
      </select>
      {error && <p role="status" className="text-xs text-red-600">{error}</p>}
      {!cargando && !error && !soloLectura && compatibles.length === 0 && (
        <p className="text-xs text-gray-600">No hay cuentas activas para esta moneda.</p>
      )}
    </div>
  );
}
