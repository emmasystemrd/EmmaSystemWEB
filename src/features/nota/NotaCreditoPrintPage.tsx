import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { isAxiosError } from 'axios';
import apiClient from '../../api/client';
import { empresaApi } from '../../api/empresa.api';
import { useAuthStore } from '../../store/authStore';

interface ImpresionNota {
  nota: {
    ncf: string;
    ncf_Modificado: string;
    fecha: string;
    tipo: string;
    razon_Social: string;
    num_Documento?: string;
    descripcion?: string;
    razon_Modificacion?: string;
    moneda?: string;
    subtotal: number;
    itbis: number;
    total: number;
    retencion_Itbis: number;
    retencion_Isr: number;
    totalNeto: number;
    estadoEcf?: string;
  };
  empresa: { nombre: string; rnc: string; direccion: string; email: string };
  renglones: { iddetalle: number; producto: string; medida: string; cantidad: number; precio_Venta: number; p_Itbis: number }[];
  urlQr?: string;
  codigoSeguridad?: string;
  fechaFirma?: string;
}

const monto = new Intl.NumberFormat('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const cantidad = new Intl.NumberFormat('es-DO', { maximumFractionDigits: 8 });

export default function NotaCreditoPrintPage() {
  const { id } = useParams();
  const idEmpresa = useAuthStore(s => s.user?.idempresa) ?? 1;
  const [datos, setDatos] = useState<ImpresionNota | null>(null);
  const [logo, setLogo] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const control = new AbortController();
    apiClient.get<ImpresionNota>('/notas-credito-clientes/' + id + '/impresion', { signal: control.signal })
      .then(({ data }) => setDatos(data))
      .catch(err => {
        if (!control.signal.aborted) setError(isAxiosError<{ message?: string }>(err)
          ? err.response?.data?.message ?? 'No se pudo cargar la nota de crédito.'
          : 'No se pudo cargar la nota de crédito.');
      });
    empresaApi.getLogo(idEmpresa)
      .then(({ data }) => { if (!control.signal.aborted && data?.logo) setLogo('data:image/png;base64,' + data.logo); })
      .catch(() => { /* El encabezado también se puede imprimir sin logotipo. */ });
    return () => control.abort();
  }, [id, idEmpresa]);

  const nota = datos?.nota;
  const electronica = nota?.tipo?.trim() === '34';
  const totales: [string, number][] = nota ? [
    ['Subtotal', nota.subtotal], ['ITBIS', nota.itbis], ['Total de la nota', nota.total],
    ...(nota.retencion_Itbis ? [['Retención ITBIS', nota.retencion_Itbis] as [string, number]] : []),
    ...(nota.retencion_Isr ? [['Retención ISR', nota.retencion_Isr] as [string, number]] : []),
    ...(nota.retencion_Itbis || nota.retencion_Isr ? [['Total después de retenciones', nota.totalNeto] as [string, number]] : []),
  ] : [];

  return (
    <main className="min-h-screen bg-gray-100 py-4">
      <style>{`@media print {
        body:has(#nota-hoja) { background: white !important; }
        body:has(#nota-hoja) * { visibility: hidden; }
        #nota-hoja, #nota-hoja * { visibility: visible !important; }
        #nota-hoja { position: absolute; inset: 0 auto auto 0; width: 100%; max-width: none; margin: 0; box-shadow: none; }
        #nota-hoja thead { display: table-header-group; }
        #nota-hoja tr, #nota-timbre { break-inside: avoid; }
      }`}</style>
      <div className="mx-auto mb-4 flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 print:hidden">
        <Link className="rounded-lg bg-gray-200 px-4 py-2 text-sm font-semibold text-gray-800" to="/clientes/notas-credito">Volver al listado</Link>
        <button type="button" className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-bold text-white disabled:opacity-50"
          disabled={!datos} onClick={() => window.print()}>Imprimir nota de crédito</button>
      </div>
      {error && <p className="mx-auto max-w-4xl rounded bg-red-50 p-3 text-red-800" role="alert">{error}</p>}
      {!error && !datos && <p className="mx-auto max-w-4xl p-4" role="status">Cargando nota de crédito…</p>}
      {datos && nota && (
        <article id="nota-hoja" className="mx-auto max-w-4xl bg-white p-6 text-sm text-gray-800 shadow-lg sm:p-8">
          <header className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b-2 border-emerald-100 pb-4">
            <div className="flex max-w-full items-start gap-4">
              {logo && <img alt="Logo de la empresa" src={logo} className="h-20 w-20 object-contain" />}
              <div>
                <p className="text-lg font-bold">{datos.empresa.nombre}</p>
                <p>RNC {datos.empresa.rnc}</p><p>{datos.empresa.direccion}</p>
                {datos.empresa.email && <p>{datos.empresa.email}</p>}
              </div>
            </div>
            <div className="rounded-lg bg-emerald-50 p-3">
              <h1 className="font-bold uppercase text-emerald-900">{electronica ? 'Nota de crédito electrónica' : 'Nota de crédito fiscal'}</h1>
              <p className="font-semibold">{nota.ncf}</p>
              <p>Fecha {nota.fecha.slice(0, 10).split('-').reverse().join('/')}</p>
              {electronica && <p>Estado DGII {nota.estadoEcf ?? 'PENDIENTE'}</p>}
            </div>
          </header>
          <dl className="mb-5 grid grid-cols-2 gap-3 rounded-lg border border-gray-100 p-3">
            <div><dt className="font-semibold">Cliente</dt><dd>{nota.razon_Social}</dd></div>
            <div><dt className="font-semibold">Factura de origen</dt><dd>{nota.ncf_Modificado}</dd></div>
            {nota.num_Documento && <div><dt className="font-semibold">RNC o cédula</dt><dd>{nota.num_Documento}</dd></div>}
            {nota.moneda && <div><dt className="font-semibold">Moneda</dt><dd>{nota.moneda}</dd></div>}
            {nota.razon_Modificacion && <div className="col-span-2"><dt className="font-semibold">Motivo</dt><dd>{nota.razon_Modificacion}</dd></div>}
          </dl>
          {nota.descripcion && <p className="mb-4">{nota.descripcion}</p>}
          <table className="mb-5 w-full text-sm">
            <thead className="bg-emerald-50 text-emerald-900"><tr>
              <th className="p-2 text-left" scope="col">Descripción</th><th className="p-2 text-left" scope="col">Medida</th>
              <th className="p-2 text-right" scope="col">Cantidad</th><th className="p-2 text-right" scope="col">Precio</th>
              <th className="p-2 text-right" scope="col">ITBIS</th><th className="p-2 text-right" scope="col">Importe</th>
            </tr></thead>
            <tbody>{datos.renglones.map(l => <tr className="border-b border-gray-100" key={l.iddetalle}>
              <td className="p-2">{l.producto}</td><td className="p-2">{l.medida}</td>
              <td className="p-2 text-right">{cantidad.format(l.cantidad)}</td>
              <td className="p-2 text-right">{monto.format(l.precio_Venta)}</td>
              <td className="p-2 text-right">{cantidad.format(l.p_Itbis * 100)}%</td>
              <td className="p-2 text-right">{monto.format(l.cantidad * l.precio_Venta)}</td>
            </tr>)}</tbody>
          </table>
          <dl className="ml-auto max-w-sm space-y-2 rounded-lg border border-emerald-100 p-3 tabular-nums">
            {totales.map(([etiqueta, valor], i) => <div key={etiqueta}
              className={'flex justify-between gap-4 ' + (i === totales.length - 1 ? 'border-t border-emerald-100 pt-2 font-bold text-emerald-900' : '')}>
              <dt>{etiqueta}</dt><dd>{monto.format(valor)}</dd>
            </div>)}
          </dl>
          {electronica && <footer id="nota-timbre" className="mt-6 border-t border-gray-100 pt-4">
            {datos.urlQr ? <div className="flex items-center gap-4">
              <QRCodeSVG value={datos.urlQr} size={110} marginSize={2} title="Consulta del timbre de la nota de crédito" />
              <div className="text-xs">
                <p><strong>Código de seguridad</strong> {datos.codigoSeguridad}</p>
                <p><strong>Fecha de firma</strong> {datos.fechaFirma}</p>
              </div>
            </div> : <p className="text-xs text-gray-600">Timbre electrónico no disponible.</p>}
          </footer>}
        </article>
      )}
    </main>
  );
}
