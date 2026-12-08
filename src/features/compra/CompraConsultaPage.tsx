import CompraEstadoDgii from './CompraEstadoDgii';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { compraApi, type CompraConsulta } from '../../api/compra.api';

const importe = new Intl.NumberFormat('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function CompraConsultaPage() {
  const { id } = useParams();
  const [compra, setCompra] = useState<CompraConsulta>();
  const [error, setError] = useState('');

  useEffect(() => {
    const abort = new AbortController();
    setCompra(undefined);
    setError('');
    compraApi.consultar(Number(id), abort.signal)
      .then(({ data }) => { if (!abort.signal.aborted) setCompra(data); })
      .catch(() => { if (!abort.signal.aborted) setError('No se pudo consultar la compra.'); });
    return () => abort.abort();
  }, [id]);

  return (
    <main className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-amber-50 p-3">
      <div className="mx-auto max-w-7xl space-y-3">
        <header className="flex items-center justify-between rounded-xl bg-gradient-to-r from-emerald-800 to-emerald-700 p-4 text-white">
          <h1 className="font-bold">Compra {compra?.encabezado.NCF ?? id}</h1>
          <nav className="flex gap-4 text-sm"><Link className="underline" to="/compras">Volver al listado</Link>{compra && <Link className="underline" to={`/compras/${id}/editar`}>Editar</Link>}{compra && <Link className="underline" to={`/compras/${id}/imprimir`}>Imprimir</Link>}</nav>
        </header>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
        {!compra && !error && <p role="status">Cargando compra…</p>}
        {compra && /^E(?:41|43|47)[0-9]{10}$/.test(compra.encabezado.NCF) && <CompraEstadoDgii id={Number(id)} />}
        {compra && (
          <section className="overflow-hidden rounded-xl border border-emerald-100 bg-white">
            <dl className="grid gap-3 p-4 sm:grid-cols-4">
              <div><dt>Documento proveedor</dt><dd>{compra.encabezado.Num_Documento}</dd></div>
              <div><dt>Fecha</dt><dd>{compra.encabezado.Fecha.slice(0, 10)}</dd></div>
              <div><dt>Subtotal</dt><dd>{importe.format(compra.encabezado.Subtotal)}</dd></div>
              <div><dt>ITBIS</dt><dd>{importe.format(compra.encabezado.ITBIS)}</dd></div>
            </dl>
            {compra.detalles.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-emerald-700 text-white"><tr>
                    <th className="p-3">Artículo</th><th className="p-3">Medida</th>
                    <th className="p-3 text-right">Cantidad</th><th className="p-3 text-right">Costo</th>
                    <th className="p-3 text-right">ITBIS</th><th className="p-3 text-right">Importe</th>
                  </tr></thead>
                  <tbody className="divide-y divide-emerald-100">
                    {compra.detalles.map((linea, index) => (
                      <tr key={index}>
                        <td className="p-3">{linea.Descripcion}</td>
                        <td className="p-3">{linea.Medida}</td>
                        <td className="p-3 text-right">{linea.Cantidad}</td>
                        <td className="p-3 text-right">{importe.format(linea.Precio_Compra)}</td>
                        <td className="p-3 text-right">{importe.format(linea.ITBIS)}</td>
                        <td className="p-3 text-right">{importe.format(linea.Importe)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
