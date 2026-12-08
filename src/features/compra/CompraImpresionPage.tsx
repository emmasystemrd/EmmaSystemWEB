import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { compraApi, type CompraImpresion } from '../../api/compra.api';

const importe = new Intl.NumberFormat('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function CompraImpresionPage() {
  const { id } = useParams();
  const [datos, setDatos] = useState<CompraImpresion>();
  const [error, setError] = useState('');

  useEffect(() => {
    const abort = new AbortController();
    setDatos(undefined);
    setError('');
    compraApi.impresion(Number(id), abort.signal)
      .then(({ data }) => { if (!abort.signal.aborted) setDatos(data); })
      .catch(() => { if (!abort.signal.aborted) setError('No se pudo cargar el comprobante de compra.'); });
    return () => abort.abort();
  }, [id]);

  const compra = datos?.encabezado;
  const total = compra
    ? compra.Total + (compra.Propina_Legal ?? 0) + (compra.ISC ?? 0) + (compra.Otros_IMP ?? 0)
    : 0;

  return (
    <main className="min-h-screen bg-gray-100 p-4 print:bg-white print:p-0">
      <nav className="mx-auto mb-3 flex max-w-4xl justify-between gap-3 print:hidden">
        <Link className="rounded-lg border bg-white px-4 py-2 text-sm" to={`/compras/${id}`}>Volver a la compra</Link>
        <button type="button" disabled={!datos} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm text-white disabled:opacity-40"
          onClick={() => window.print()}>Imprimir</button>
      </nav>
      {error && <p role="alert" className="mx-auto max-w-4xl rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
      {!datos && !error && <p role="status" className="text-center">Cargando comprobante…</p>}
      {datos && compra && (
        <article className="mx-auto max-w-4xl space-y-5 border bg-white p-6 text-gray-900 print:max-w-none print:border-0">
          <header className="flex flex-wrap items-start justify-between gap-4 border-b border-gray-400 pb-4">
            <div className="flex items-start gap-4">
              {datos.empresa.logo && <img className="max-h-20 max-w-28 object-contain" src={`data:image/png;base64,${datos.empresa.logo}`} alt="" />}
              <div>
                <strong className="text-lg">{datos.empresa.nombre}</strong>
                <p>RNC {datos.empresa.rnc}</p>
                <p>{datos.empresa.direccion}</p>
                <p>{datos.empresa.telefono}</p>
              </div>
            </div>
            <div className="text-right">
              <h1 className="text-lg font-bold">{compra.NCF.startsWith('E') ? 'Compra electrónica' : 'Comprobante de compra'}</h1>
              <p className="font-mono">{compra.NCF}</p>
              <p>{compra.Fecha.slice(0, 10)}</p>
            </div>
          </header>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="font-semibold">Proveedor</dt><dd>{compra.Razon_Social}</dd></div>
            <div><dt className="font-semibold">Documento</dt><dd>{compra.num_documento}</dd></div>
            <div><dt className="font-semibold">Dirección</dt><dd>{compra.Direccion}</dd></div>
            <div><dt className="font-semibold">Condición</dt><dd>{compra.Contado === 'Y' ? 'Contado' : compra.Termino || 'Crédito'}</dd></div>
            <div><dt className="font-semibold">Moneda</dt><dd>{compra.Abreviatura}</dd></div>
            {compra.Descripcion && <div><dt className="font-semibold">Descripción</dt><dd>{compra.Descripcion}</dd></div>}
          </dl>
          {datos.detalles.length > 0 && (
            <table className="w-full text-left text-sm">
              <thead className="border-y border-gray-400 bg-gray-100"><tr>
                <th className="p-2">Artículo</th><th className="p-2">Medida</th>
                <th className="p-2 text-right">Cantidad</th><th className="p-2 text-right">Costo</th>
                <th className="p-2 text-right">ITBIS</th><th className="p-2 text-right">Importe</th>
              </tr></thead>
              <tbody className="divide-y divide-gray-200">
                {datos.detalles.map((linea, index) => <tr className="break-inside-avoid" key={index}>
                  <td className="p-2">{linea.Descripcion}</td><td className="p-2">{linea.Medida}</td>
                  <td className="p-2 text-right">{linea.Cantidad}</td><td className="p-2 text-right">{importe.format(linea.Precio_Compra)}</td>
                  <td className="p-2 text-right">{importe.format(linea.ITBIS)}</td><td className="p-2 text-right">{importe.format(linea.Importe)}</td>
                </tr>)}
              </tbody>
            </table>
          )}
          <div className="flex flex-wrap justify-between gap-4 border-t border-gray-400 pt-4">
            {datos.urlTimbre && (
              <a href={datos.urlTimbre} target="_blank" rel="noreferrer" className="space-y-1 text-xs">
                <QRCodeSVG value={datos.urlTimbre} size={112} />
                <span>Verificar en DGII</span>
              </a>
            )}
            <dl className="ml-auto w-full max-w-xs space-y-1 text-sm">
              {([
                ['Subtotal', compra.Subtotal], ['Descuento', compra.Descuento],
                ['ITBIS', compra.ITBIS], ['Propina legal', compra.Propina_Legal],
                ['ISC', compra.ISC], ['Otros impuestos', compra.Otros_IMP],
              ] as const).filter(([etiqueta, monto]) => etiqueta === 'Subtotal' || Boolean(monto)).map(([etiqueta, monto]) => (
                <div key={etiqueta} className="flex justify-between gap-4"><dt>{etiqueta}</dt><dd>{importe.format(monto ?? 0)}</dd></div>
              ))}
              <div className="flex justify-between gap-4 border-t border-gray-400 pt-1 font-bold">
                <dt>Total</dt><dd>{compra.Abreviatura} {importe.format(total)}</dd>
              </div>
            </dl>
          </div>
        </article>
      )}
    </main>
  );
}
