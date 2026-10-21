import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { clienteApi, type TutorBusquedaDto } from '../../api/cliente.api';

interface Props {
  open: boolean;
  onClose: () => void;
  onSelect: (tutor: TutorBusquedaDto) => void;
}

export default function TutorSearchModal({ open, onClose, onSelect }: Props) {
  const [texto, setTexto] = useState('');
  const [resultados, setResultados] = useState<TutorBusquedaDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const reqId = useRef(0);

  useEffect(() => {
    if (!open) return;
    setTexto('');
    setResultados([]);
    setError('');
    setLoading(false);
    const t = setTimeout(() => inputRef.current?.focus(), 50);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const id = ++reqId.current;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const { data } = await clienteApi.buscarTutores(texto.trim());
        if (id === reqId.current) setResultados(data);
      } catch (err: any) {
        if (id === reqId.current) {
          setResultados([]);
          setError(err.response?.data?.message || 'Error al buscar tutores');
        }
      } finally {
        if (id === reqId.current) setLoading(false);
      }
    }, texto ? 350 : 0);
    return () => clearTimeout(timer);
  }, [open, texto]);

  if (!open) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutor-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="w-full max-w-3xl bg-white rounded-xl shadow-xl overflow-hidden">
        <div className="px-5 py-3 bg-gradient-to-r from-emerald-800 to-emerald-700 flex items-center justify-between">
          <h2 id="tutor-modal-title" className="text-sm font-bold text-white">🔍 Buscar Tutor / Padre</h2>
          <button type="button" onClick={onClose} aria-label="Cerrar"
            className="text-white/80 hover:text-white text-lg leading-none">✕</button>
        </div>

        <div className="p-4 space-y-3">
          <input
            ref={inputRef}
            type="text"
            inputMode="search"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }}
            placeholder="Cédula, nombre, código o teléfono..."
            aria-label="Buscar tutor"
            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none"
          />

          <div className="flex items-center justify-between text-[11px] text-gray-500">
            <span>{loading ? 'Buscando...' : `${resultados.length} resultado(s)`}</span>
            {texto && (
              <button type="button" onClick={() => setTexto('')} className="text-emerald-700 font-semibold hover:underline">
                Limpiar
              </button>
            )}
          </div>

          {error && (
            <div className="p-2 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs text-center">{error}</div>
          )}

          <div className="border border-gray-100 rounded-lg overflow-hidden">
            <div className="max-h-[50vh] overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="bg-gray-50 text-gray-700 uppercase text-[10px] sticky top-0">
                  <tr>
                    <th className="px-3 py-2 text-left">Código</th>
                    <th className="px-3 py-2 text-left">Nombre</th>
                    <th className="px-3 py-2 text-left">Cédula</th>
                    <th className="px-3 py-2 text-left">Teléfono</th>
                    <th className="px-3 py-2 text-center"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {!loading && resultados.length === 0 ? (
                    <tr><td colSpan={5} className="p-6 text-center text-gray-500">No se encontraron tutores activos</td></tr>
                  ) : (
                    resultados.map((t) => (
                      <tr key={t.idcliente} className="hover:bg-emerald-50 cursor-pointer"
                        onDoubleClick={() => onSelect(t)}>
                        <td className="px-3 py-2 font-mono font-bold text-emerald-700">{t.codigo}</td>
                        <td className="px-3 py-2 font-semibold text-gray-900">{t.razon_Social}</td>
                        <td className="px-3 py-2 font-mono">{t.num_Documento}</td>
                        <td className="px-3 py-2 font-mono">{t.telefono}</td>
                        <td className="px-3 py-2 text-center">
                          <button type="button" onClick={() => onSelect(t)}
                            className="px-3 py-1 bg-emerald-600 text-white text-[10px] font-bold rounded-lg hover:bg-emerald-700">
                            Seleccionar
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}