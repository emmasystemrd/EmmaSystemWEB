import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { isAxiosError } from 'axios';
import apiClient from '../../api/client';
import { ventaApi } from '../../api/venta.api';

const lista = '/clientes/notas-credito';
const campo = 'w-full rounded-lg border border-gray-200 px-3 py-2 focus:ring-2 focus:ring-emerald-500';

interface Cabecera {
  ncf: string;
  ncfOrigen: string;
  fecha: string;
  descripcion: string | null;
  ajusteBase: number;
  ajusteItbis: number;
  retencionItbis: number;
  retencionIsr: number;
}
interface Linea {
  id: number;
  idArticulo: number;
  producto: string | null;
  medida: string;
  cantidad: number;
  precio: number;
  tasa: number;
}
interface DatosEdicion { cabecera: Cabecera; lineas: Linea[] }
interface Factura { id: number; fecha: string; cliente: string; tipoNota: string; lineas: Linea[] }
type Producto = Omit<Linea, 'id' | 'cantidad'>;

const tituloSeccion = 'border-b border-emerald-100 pb-2 text-sm font-bold text-emerald-800';
const moneda = new Intl.NumberFormat('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const redondear = (valor: number) => Math.sign(valor) * Math.round((Math.abs(valor) + Number.EPSILON) * 100) / 100;

const importes = [
  ['ajusteBase', 'Ajuste de base'],
  ['ajusteItbis', 'Ajuste de ITBIS'],
  ['retencionItbis', 'Retención ITBIS'],
  ['retencionIsr', 'Retención ISR'],
] as const;

function mensaje(error: unknown) {
  return isAxiosError<{ message?: string }>(error)
    ? error.response?.data?.message ?? 'No se pudo completar la operación.'
    : 'No se pudo completar la operación.';
}

export default function NotaCreditoNuevaPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const endpoint = '/notas-credito-clientes';
  const url = id ? endpoint + '/' + id : endpoint;
  const [datos, setDatos] = useState<DatosEdicion | null>(null);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [guardado, setGuardado] = useState('');
  const [ncf, setNcf] = useState('');
  const [factura, setFactura] = useState<Factura | null>(null);
  const [tipo, setTipo] = useState('04');
  const [codigo, setCodigo] = useState(3);
  const [razon, setRazon] = useState('');
  const [texto, setTexto] = useState('');
  const [productos, setProductos] = useState<Producto[]>([]);
  const [buscando, setBuscando] = useState(false);
  const siguiente = useRef(-1);
  const [itbisIncluido, setItbisIncluido] = useState<boolean | null>(null);

  useEffect(() => {
    let activo = true;
    ventaApi.getConfiguracionItbis().then(({ data }) => {
      if (activo) setItbisIncluido(data.incluido);
    }).catch(() => { /* El guardado calcula los importes en la API. */ });
    return () => { activo = false; };
  }, []);

  const baseLinea = (linea: Linea) => linea.cantidad * linea.precio / (itbisIncluido ? 1 + linea.tasa : 1);
  const base = redondear(datos?.lineas.reduce((suma, linea) => suma + baseLinea(linea), 0) ?? 0);
  const impuesto = redondear(datos?.lineas.reduce((suma, linea) => suma + baseLinea(linea) * linea.tasa, 0) ?? 0);
  const total = base + impuesto + (datos?.cabecera.ajusteBase ?? 0) + (datos?.cabecera.ajusteItbis ?? 0);
  const retenciones = (datos?.cabecera.retencionItbis ?? 0) + (datos?.cabecera.retencionIsr ?? 0);

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    apiClient.get<DatosEdicion>(url + '/edicion', { signal: controller.signal })
      .then(({ data }) => setDatos({ ...data, cabecera: { ...data.cabecera, fecha: data.cabecera.fecha.slice(0, 10) } }))
      .catch(error => {
        if (!controller.signal.aborted) setError(mensaje(error));
      });
    return () => controller.abort();
  }, [id, url]);

  function actualizarCabecera<T extends keyof Cabecera>(clave: T, valor: Cabecera[T]) {
    setDatos(actual => actual && { ...actual, cabecera: { ...actual.cabecera, [clave]: valor } });
  }

  function actualizarLinea(idLinea: number, campo: 'cantidad' | 'precio' | 'tasa', valor: number) {
    setDatos(actual => actual && {
      ...actual, lineas: actual.lineas.map(l => l.id === idLinea ? { ...l, [campo]: valor } : l),
    });
  }

  async function buscarFactura(evento: FormEvent) {
    evento.preventDefault();
    if (ocupado || !ncf.trim()) return;
    setOcupado(true);
    setError('');
    try {
      const { data } = await apiClient.get<Factura>(endpoint + '/factura', { params: { ncf: ncf.trim() } });
      setFactura(data);
      setTipo(data.tipoNota);
      setCodigo(3);
      setDatos({
        cabecera: {
          ncf: '', ncfOrigen: ncf.trim(), fecha: new Intl.DateTimeFormat('sv-SE', {
            timeZone: 'America/Santo_Domingo',
          }).format(new Date()),
          descripcion: '', ajusteBase: 0, ajusteItbis: 0, retencionItbis: 0, retencionIsr: 0,
        },
        lineas: [],
      });
    } catch (error) {
      setError(mensaje(error));
    } finally {
      setOcupado(false);
    }
  }

  async function buscarProductos() {
    if (buscando || texto.trim().length < 2) return;
    setBuscando(true);
    setError('');
    try {
      const { data } = await apiClient.get<Producto[]>(endpoint + '/productos', { params: { texto: texto.trim() } });
      setProductos(data);
      if (data.length === 0) setError('No se encontraron productos.');
    } catch (error) {
      setProductos([]);
      setError(mensaje(error));
    } finally {
      setBuscando(false);
    }
  }

  function agregar(producto: Producto) {
    const linea = { ...producto, cantidad: 1, id: siguiente.current-- };
    setDatos(actual => actual && { ...actual, lineas: [...actual.lineas, linea] });
    setProductos([]);
    setTexto('');
  }

  function copiarFactura() {
    if (!factura) return;
    const lineas = factura.lineas.filter(l => l.idArticulo > 0 && l.cantidad > 0)
      .map(l => ({ ...l, id: siguiente.current-- }));
    setDatos(actual => actual && { ...actual, lineas });
    setCodigo(1);
  }

  async function guardar(evento: FormEvent) {
    evento.preventDefault();
    if (!datos || guardado || ocupado) return;
    setError('');
    setOcupado(true);
    try {
      const lineas = datos.lineas.map(l => ({ ...l, id: Math.max(l.id, 0) }));
      if (id) {
        await apiClient.put(url, { ...datos.cabecera, lineas });
        navigate(lista, { replace: true, state: { avisoNota: 'Nota actualizada.' } });
      } else {
        const { data } = await apiClient.post<{ id: number; ncf: string }>(url, {
          ...datos.cabecera, lineas, idVenta: factura?.id, tipo, codigoModificacion: codigo, razon: razon.trim(),
        });
        const registro = 'Nota ' + data.ncf + ' registrada.';
        setGuardado(registro);
        if (tipo === '34') {
          setGuardado(registro + ' Firmando y enviando a la DGII…');
          try {
            const { data: resultado } = await apiClient.post<{ estado?: string; mensaje?: string }>(
              endpoint + '/' + data.id + '/firmar-enviar'
            );
            navigate(lista, { replace: true, state: { avisoNota: [registro, resultado.estado, resultado.mensaje].filter(Boolean).join(' · ') } });
          } catch (errorEnvio) {
            navigate(lista, { replace: true, state: {
              avisoNota: registro + ' No se confirmó el envío. ' + mensaje(errorEnvio) + ' Abre el detalle para consultar el estado.',
            } });
          }
        } else {
          navigate(lista, { replace: true, state: { avisoNota: registro } });
        }
      }
    } catch (error) {
      setError(mensaje(error));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-amber-50 p-3">
      <div className="mx-auto max-w-7xl space-y-3">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gradient-to-r from-emerald-800 to-emerald-700 p-5 text-white shadow-lg">
          <h1 className="text-2xl font-bold">{id ? 'Editar nota de crédito ' + (datos?.cabecera.ncf ?? '') : 'Nueva nota de crédito'}</h1>
          <Link className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-emerald-800" to={lista}>Volver al listado</Link>
        </header>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">{error}</p>}
        {id && !datos && !error && <p role="status">Cargando nota…</p>}
        {!id && !guardado && <form className="space-y-2 rounded-xl border border-emerald-100 bg-white p-4 shadow-md" onSubmit={buscarFactura}>
          <h2 className={tituloSeccion}>Datos generales</h2>
          <label className="block text-sm font-semibold" htmlFor="ncf-origen">NCF de la factura de origen</label>
          <div className="flex flex-wrap gap-2">
            <input id="ncf-origen" className={campo + ' max-w-xs'} value={ncf} maxLength={13} required
              disabled={ocupado} onChange={e => { setNcf(e.target.value); setFactura(null); setDatos(null); }} />
            <button type="submit" disabled={ocupado} className="rounded-lg bg-emerald-700 px-4 py-2 text-white">Buscar factura</button>
          </div>
          {factura && <p className="text-sm text-gray-700"><strong>Cliente</strong> {factura.cliente}</p>}
        </form>}
        {guardado && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-emerald-900">{guardado}</p>}
        {datos && !guardado && (
          <form onSubmit={guardar} className="space-y-3">
            <section className="space-y-3 rounded-xl border border-emerald-100 bg-white p-4 shadow-md">
            <h2 className={tituloSeccion}>{id ? 'Datos generales' : 'Datos de la nota'}</h2>
            {id && <p className="text-sm"><strong>Factura de origen</strong> {datos.cabecera.ncfOrigen}</p>}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label>Fecha<input className={campo} required type="date" value={datos.cabecera.fecha}
                onChange={e => actualizarCabecera('fecha', e.target.value)} /></label>
              {!id && <>
                <label>Comprobante<select className={campo} value={tipo} onChange={e => setTipo(e.target.value)}>
                  <option value="04">B04</option><option value="34">E34</option>
                </select></label>
                <label>Motivo<select className={campo} value={codigo} onChange={e => setCodigo(Number(e.target.value))}>
                  <option value={1}>Anulación total</option><option value={2}>Corrección de texto</option>
                  <option value={3}>Corrección de montos</option>
                </select></label>
                <label>Razón<input className={campo} required maxLength={90} value={razon} onChange={e => setRazon(e.target.value)} /></label>
              </>}
            </div>
            </section>
            <section className="space-y-3 rounded-xl border border-emerald-100 bg-white p-4 shadow-md">
            <h2 className={tituloSeccion}>Productos devueltos</h2>
            <div className="flex flex-wrap items-end gap-2">
              {factura && <button type="button" className="rounded-lg bg-emerald-50 px-3 py-2 text-emerald-800"
                disabled={ocupado || !factura.lineas.length} onClick={copiarFactura}>Copiar renglones de la factura</button>}
              <label>Producto por código o nombre<input className={campo} maxLength={50} value={texto}
                onChange={e => setTexto(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void buscarProductos(); } }} /></label>
              <button type="button" className="rounded-lg bg-emerald-50 px-3 py-2 text-emerald-800"
                disabled={ocupado || buscando || texto.trim().length < 2}
                onClick={() => void buscarProductos()}>{buscando ? 'Buscando…' : 'Buscar producto'}</button>
            </div>
            {productos.length > 0 && <ul className="max-h-52 overflow-y-auto rounded-lg border border-emerald-100">
              {productos.map(p => <li key={p.idArticulo} className="flex justify-between gap-2 border-b border-emerald-100 p-2">
                <span>{p.producto} · {p.medida}</span>
                <button type="button" className="rounded bg-emerald-50 px-2 py-1 text-emerald-800"
                  onClick={() => agregar(p)} disabled={ocupado}>Agregar</button>
              </li>)}
            </ul>}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-emerald-700 text-white"><tr>
                  {['Producto', 'Medida', 'Cantidad', 'Precio unitario', 'ITBIS (%)', 'Importe', 'Acciones'].map(titulo =>
                    <th key={titulo} scope="col" className="p-2">{titulo}</th>)}
                </tr></thead>
                <tbody>{datos.lineas.map(l => (
                  <tr key={l.id} className="border-t border-emerald-100">
                    <td className="p-2">{l.producto ?? l.idArticulo}</td><td className="p-2">{l.medida}</td>
                    <td className="p-2"><input aria-label="Cantidad" className={campo} type="number" required
                      min="0.00000001" step="0.00000001" value={l.cantidad}
                      onChange={e => actualizarLinea(l.id, 'cantidad', Number(e.target.value))} /></td>
                    <td className="p-2"><input aria-label="Precio" className={campo} type="number" required
                      min="0" step="0.00000001" value={l.precio}
                      onChange={e => actualizarLinea(l.id, 'precio', Number(e.target.value))} /></td>
                    <td className="p-2"><input aria-label="ITBIS (%)" className={campo} type="number" required
                      min="0" max="100" step="0.1" value={Number((l.tasa * 100).toFixed(1))}
                      onChange={e => actualizarLinea(l.id, 'tasa', Number(e.target.value) / 100)} /></td>
                    <td className="whitespace-nowrap p-2 tabular-nums">{moneda.format(l.cantidad * l.precio)}</td>
                    <td className="p-2"><button type="button" className="rounded bg-red-50 px-2 py-1 text-red-800"
                      onClick={() => setDatos(actual => actual && { ...actual, lineas: actual.lineas.filter(x => x.id !== l.id) })}>Quitar</button></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
            </section>
            <div className="grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              <section className="space-y-3 rounded-xl border border-emerald-100 bg-white p-4 shadow-md">
                <h2 className={tituloSeccion}>Descuentos y retenciones</h2>
                <div className="grid gap-3 sm:grid-cols-2">
              <label>Descripción<input className={campo} maxLength={256} value={datos.cabecera.descripcion ?? ''}
                onChange={e => actualizarCabecera('descripcion', e.target.value)} /></label>
              {importes.map(([clave, etiqueta]) => (
                <label key={clave}>{etiqueta}<input className={campo} type="number" step="0.01" required
                  min={clave.startsWith('retencion') ? 0 : undefined} value={datos.cabecera[clave]}
                  onChange={e => actualizarCabecera(clave, Number(e.target.value))} /></label>
              ))}
                </div>
              </section>
              <section className="space-y-3 rounded-xl border border-emerald-100 bg-white p-4 shadow-md">
                <h2 className={tituloSeccion}>Totales de la nota</h2>
                {itbisIncluido === null ? <p className="text-sm text-gray-600">Los totales se calculan al guardar.</p> :
                  <dl className="space-y-2 text-sm tabular-nums">
                    {([
                      ['Subtotal de productos', base], ['ITBIS de productos', impuesto],
                      ['Ajuste de base', datos.cabecera.ajusteBase], ['Ajuste de ITBIS', datos.cabecera.ajusteItbis],
                      ['Total de la nota', total], ['Retenciones', retenciones],
                      ['Total después de retenciones', total - retenciones],
                    ] as const).map(([etiqueta, valor], indice, filas) => (
                      <div key={etiqueta} className={indice === filas.length - 1
                        ? 'flex justify-between gap-3 border-t border-emerald-100 pt-2 font-bold text-emerald-800'
                        : 'flex justify-between gap-3'}>
                        <dt>{etiqueta}</dt><dd>{moneda.format(valor)}</dd>
                      </div>
                    ))}
                  </dl>}
              </section>
            </div>
            <footer className="flex justify-end gap-3 rounded-xl border border-emerald-100 bg-white p-3 shadow-md">
            <Link className="rounded-lg bg-gray-100 px-4 py-2 font-semibold text-gray-700" to={lista}>Cancelar</Link>
            <button className="rounded-lg bg-emerald-700 px-4 py-2 font-semibold text-white disabled:opacity-50"
              type="submit" disabled={ocupado}>{ocupado ? 'Guardando…' : id ? 'Guardar cambios' : 'Guardar nota'}</button>
            </footer>
          </form>
        )}
      </div>
    </main>
  );
}
