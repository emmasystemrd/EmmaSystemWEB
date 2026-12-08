import { useEffect, useState } from 'react';
import axios from 'axios';
import { compraApi, type CompraEstadoEcf } from '../../api/compra.api';

export default function CompraEstadoDgii({ id }: { id: number }) {
  const [estado, setEstado] = useState<CompraEstadoEcf>();
  const [error, setError] = useState('');
  const [consultando, setConsultando] = useState(false);

  useEffect(() => {
    const abort = new AbortController();
    setError('');
    setEstado(undefined);
    compraApi.estadoEcf(id, abort.signal)
      .then(({ data }) => { if (!abort.signal.aborted) setEstado(data); })
      .catch(() => { if (!abort.signal.aborted) setError('No se pudo cargar el estado electrónico.'); });
    return () => abort.abort();
  }, [id]);

  async function operar(enviar: boolean) {
    setConsultando(true);
    setError('');
    try {
      const { data } = await (enviar ? compraApi.enviarEcf(id) : compraApi.sincronizarEcf(id));
      setEstado(data);
    } catch (err) {
      setError(axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || 'No se pudo consultar DGII.'
        : 'No se pudo consultar DGII.');
    } finally {
      setConsultando(false);
    }
  }

  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-100 bg-white p-4 text-sm">
      <p role="status">Estado DGII <strong>{estado ? estado.estadoEcf || 'Sin registro electrónico' : error ? 'No disponible' : 'Cargando…'}</strong></p>
      {estado?.puedeActualizar && (
        <button type="button" className="rounded-lg bg-emerald-700 px-3 py-1.5 text-white disabled:opacity-50"
          disabled={consultando} onClick={() => void operar(false)}>
          {consultando ? 'Consultando…' : 'Consultar DGII'}
        </button>
      )}
      {estado?.puedeEnviar && (
        <button type="button" className="rounded-lg bg-emerald-700 px-3 py-1.5 text-white disabled:opacity-50"
          disabled={consultando} onClick={() => {
            if (window.confirm('¿Enviar este comprobante firmado a DGII?')) void operar(true);
          }}>
          {consultando ? 'Procesando…' : 'Enviar a DGII'}
        </button>
      )}
      {estado?.message && <p className="w-full text-gray-700">{estado.message}</p>}
      {error && <p role="alert" className="w-full text-red-700">{error}</p>}
    </section>
  );
}
