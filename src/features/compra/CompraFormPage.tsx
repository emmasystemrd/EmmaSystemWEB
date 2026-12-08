import CuentaContableSelector from "../../components/CuentaContableSelector";
import { Search } from 'lucide-react';
import axios from 'axios';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { articuloApi, type ArticuloDto } from '../../api/articulo.api';
import { compraApi, type CompraEdicion, type CompraOpcionesPago, type CompraCatalogosExterior } from '../../api/compra.api';
import { detalleProductoApi, type DetalleProductoDto } from '../../api/detalle-producto.api';
import { cuentasProveedorApi, proveedorApi, type CatalogosProveedor, type ProveedorDto } from '../../api/proveedor.api';

const camposImporte = [
  ['monto_Servicios', 'Servicios'], ['monto_BS', 'Bienes y servicios'],
  ['monto_Bienes', 'Bienes'], ['itbiS_Servicios', 'ITBIS servicios'],
  ['itbiS_BS', 'ITBIS bienes y servicios'], ['itbiS_Bienes', 'ITBIS bienes'],
  ['descuento', 'Descuento'], ['propina_Legal', 'Propina legal'],
  ['isc', 'ISC'], ['otros_IMP', 'Otros impuestos'],
] as const;

const tiposGasto = [
  'Seleccione', 'Gastos de personal', 'Trabajos, suministros y servicios',
  'Arrendamientos', 'Gastos de activos fijos', 'Gastos de representación',
  'Otras deducciones admitidas', 'Gastos financieros', 'Gastos extraordinarios',
  'Costos de venta', 'Adquisiciones de activos', 'Gastos de seguros',
];

const control = 'w-full rounded-lg border border-emerald-200 px-3 py-2 text-sm';
const panel = 'space-y-3 rounded-xl border border-emerald-100 bg-white p-4 shadow-sm';
const dinero = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

type Linea = { iddetalle?: number; idarticulo: number; nombre?: string; medida: string; cantidad: number; precio_Compra: number; p_Itbis: number };

type Ficha = 'bienes' | 'servicios' | 'pagos';

function prefijoNcf(tipo: string, electronico: boolean) {
  if (tipo === '01') return electronico ? 'E31' : 'B01';
  if (tipo === '14') return electronico ? 'E44' : 'B14';
  return '';
}

function completarNcf(valor: string, prefijo: string) {
  const limpio = valor.trim().toUpperCase().replace(/\s/g, '');
  if (!prefijo) return /^\d{1,10}$/.test(limpio) ? limpio.padStart(10, '0') : limpio;
  const coincidencia = limpio.match(/^(B01|E31|B14|E44)?(\d+)$/);
  if (!coincidencia) return limpio;
  const inicio = coincidencia[1] ?? prefijo;
  const largo = inicio.startsWith('E') ? 10 : 8;
  return inicio + coincidencia[2].padStart(largo, '0');
}


function fechaDominicana() {
  const partes = new Intl.DateTimeFormat('en', {
    timeZone: 'America/Santo_Domingo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  return ['year', 'month', 'day'].map(tipo => partes.find(parte => parte.type === tipo)!.value).join('-');
}

const precision = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 8 });
const porcentaje = new Intl.NumberFormat('en-US', { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 });

function NumeroCompra({ valor, cambiar, lectura = false, preciso = false, minimo = 0, maximo,
  etiqueta }: { valor?: number; cambiar: (valor: number) => void; lectura?: boolean; preciso?: boolean;
    minimo?: number; maximo?: number; etiqueta?: string }) {
  const [borrador, setBorrador] = useState<string | null>(null);
  return <input className={control + ' text-right tabular-nums' + (lectura ? ' bg-slate-50' : '')}
    type="text" inputMode="decimal" readOnly={lectura} aria-label={etiqueta}
    value={borrador ?? (valor == null ? '' : (preciso ? precision : dinero).format(valor))}
    onFocus={() => { if (!lectura) setBorrador(valor == null ? '' : String(valor)); }}
    onBlur={() => setBorrador(null)}
    onChange={event => {
      const texto = event.target.value;
      const limpio = texto.replace(/,/g, '');
      if (!/^\d*(?:\.\d*)?$/.test(limpio) || (limpio.split('.')[1]?.length ?? 0) > (preciso ? 8 : 2)) return;
      const numero = Number(limpio || 0);
      if (Number.isFinite(numero)) {
        setBorrador(texto);
        cambiar(numero);
      }
    }}
    aria-invalid={valor !== undefined && (valor < minimo || (maximo !== undefined && valor > maximo)) || undefined} />;
}


function nombrePresentacion(item: DetalleProductoDto & { medidaNombre?: string }) {
  const nombre = item.nombre?.trim();
  const medida = (item.medidaNombre ?? item.medida_nombre)?.trim();
  return [nombre, medida && medida !== nombre ? medida : null].filter(Boolean).join(' · ')
    || 'Presentación ' + item.iddetalle;
}

export default function CompraFormPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [ficha, setFicha] = useState<Ficha>('bienes');
  const [busquedaProveedor, setBusquedaProveedor] = useState('');
  const [buscandoProveedor, setBuscandoProveedor] = useState(false);
  const [cargandoProveedor, setCargandoProveedor] = useState(false);
  const [resultadosProveedor, setResultadosProveedor] = useState<ProveedorDto[]>([]);
  const [busquedaArticulo, setBusquedaArticulo] = useState('');
  const [buscandoArticulo, setBuscandoArticulo] = useState(false);
  const [centro, setCentro] = useState(0);
  const [termino, setTermino] = useState(0);
  const [condicion, setCondicion] = useState<"credito" | "contado">("credito");
  const [gasto, setGasto] = useState(0);
  const [cuenta, setCuenta] = useState('');
  const [tasa, setTasa] = useState(1);
  const [prefijoElectronico, setPrefijoElectronico] = useState(false);
  const [ncf, setNcf] = useState('');
  const [fechaCompra, setFechaCompra] = useState(() => id ? "" : fechaDominicana());
  const [secuencia, setSecuencia] = useState('');
  const [errorSecuencia, setErrorSecuencia] = useState('');
  const seleccionProveedor = useRef<AbortController | null>(null);

  const [tipoNuevo, setTipoNuevo] = useState('');
  const [servicio609, setServicio609] = useState('');
  const [catalogos609, setCatalogos609] = useState<CompraCatalogosExterior>();
  const emisionPropia = ['41', '43', '47'].includes(tipoNuevo);
  const [edicion, setEdicion] = useState<CompraEdicion>();
  const [proveedores, setProveedores] = useState<ProveedorDto[]>([]);
  const [articulos, setArticulos] = useState<ArticuloDto[]>([]);
  const [catalogos, setCatalogos] = useState<CatalogosProveedor>();
  const [presentaciones, setPresentaciones] = useState<DetalleProductoDto[]>([]);
  const [articulo, setArticulo] = useState(0);
  const [tasaArticulo, setTasaArticulo] = useState<{ id: number; valor: number }>();
  const [presentacion, setPresentacion] = useState(0);
  const [estadoPresentaciones, setEstadoPresentaciones] = useState<"pendiente" | "cargando" | "listo" | "error">("pendiente");
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [proveedor, setProveedor] = useState(0);
  const [moneda, setMoneda] = useState(1);
  const [metodo, setMetodo] = useState(1);
  const [idBanco, setIdBanco] = useState(0);
  const [idAvance, setIdAvance] = useState(0);
  const [montoPago, setMontoPago] = useState(0);
  const [retencionItbis, setRetencionItbis] = useState(0);
  const [retencionIsr, setRetencionIsr] = useState(0);
  const [montoAvance, setMontoAvance] = useState(0);
  const [opcionesPago, setOpcionesPago] = useState<CompraOpcionesPago>();
  const [importes, setImportes] = useState<Record<string, number>>({});
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    const abort = new AbortController();
    compraApi.cargarEdicion(Number(id), abort.signal).then(({ data }) => {
      if (abort.signal.aborted) return;
      setProveedor(data.idproveedor);
      setCentro(data.iddepartamento);
      setTermino(data.idtermino);
      setGasto(data.tipo_BS);
      setCuenta(data.cta_Gasto ?? '');
      setTasa(data.tasa);
      setFechaCompra(data.fecha.slice(0, 10));
      setNcf(data.ncf);
      setMoneda(data.idmoneda);
      setLineas(data.detalles);
      setImportes(Object.fromEntries(camposImporte.map(([campo]) => [campo, data[campo]])));
      setEdicion(data);
    }).catch(err => {
      if (abort.signal.aborted) return;
      setError(axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || 'No se pudo cargar la compra.'
        : 'No se pudo cargar la compra.');
    });
    return () => abort.abort();
  }, [id]);

  useEffect(() => {
    const abort = new AbortController();
    Promise.all([proveedorApi.getAll(abort.signal), proveedorApi.catalogos(abort.signal)])
      .then(([lista, opciones]) => {
        if (abort.signal.aborted) return;
        setProveedores(lista.data);
        setCatalogos(opciones.data);

      })
      .catch(() => {
        if (!abort.signal.aborted) setError('No se pudieron cargar los catálogos de Compras.');
      });
    return () => abort.abort();
  }, []);

  useEffect(() => {
    if (!articulo) return;
    let vigente = true;
    articuloApi.getById(articulo)
      .then(({ data }) => {
        if (!vigente) return;
        const tax = data.tax;
        if (typeof tax !== 'number' || !Number.isFinite(tax) || tax < 0 || tax > 100)
          throw new Error('Tasa de ITBIS inválida.');
        setTasaArticulo({ id: articulo, valor: tax > 1 ? tax / 100 : tax });
      })
      .catch(() => {
        if (vigente) setError('No se pudo obtener la tasa de ITBIS del producto. Selecciónelo nuevamente.');
      });
    return () => { vigente = false; };
  }, [articulo]);

  useEffect(() => {
    if (!articulo) return;
    let vigente = true;
    detalleProductoApi.getByArticulo(articulo)
      .then(({ data }) => {
        if (!vigente) return;
        const opciones = data.filter(item => item.iddetalle > 0);
        setPresentaciones(opciones);
        setEstadoPresentaciones('listo');
        if (opciones.length === 1) setPresentacion(opciones[0].iddetalle);
      })
      .catch(() => { if (vigente) setEstadoPresentaciones('error'); });
    return () => { vigente = false; };
  }, [articulo]);

  useEffect(() => {
    if (id || !proveedor || !moneda) return;
    const abort = new AbortController();
    compraApi.opcionesPago(proveedor, moneda, metodo, abort.signal)
      .then(({ data }) => { if (!abort.signal.aborted) setOpcionesPago(data); })
      .catch(() => { if (!abort.signal.aborted) setError('No se pudieron cargar las cuentas y los anticipos.'); });
    return () => abort.abort();
  }, [id, proveedor, moneda, metodo]);

  useEffect(() => {
    if (tipoNuevo !== '47') return;
    const abort = new AbortController();
    compraApi.catalogos609(abort.signal)
      .then(({ data }) => { if (!abort.signal.aborted) setCatalogos609(data); })
      .catch(() => { if (!abort.signal.aborted) setError('No se pudo cargar el catálogo del 609.'); });
    return () => abort.abort();
  }, [tipoNuevo]);

  useEffect(() => {
    const texto = busquedaArticulo.trim();
    if (texto.length < 2 || articulo) return;
    let vigente = true;
    const timer = window.setTimeout(() => {
      articuloApi.searchProducts(texto, 'Producto')
        .then(({ data }) => { if (vigente) setArticulos(data); })
        .catch(() => { if (vigente) setError('No se pudieron buscar los productos.'); });
    }, 250);
    return () => { vigente = false; window.clearTimeout(timer); };
  }, [busquedaArticulo, articulo]);

  useEffect(() => {
    if (!emisionPropia || !fechaCompra) return;
    const abort = new AbortController();
    compraApi.preverSecuencia(tipoNuevo, fechaCompra, abort.signal)
      .then(({ data }) => { if (!abort.signal.aborted) setSecuencia(data.ncf); })
      .catch(err => {
        if (!abort.signal.aborted) setErrorSecuencia(
          axios.isAxiosError<{ message?: string }>(err)
            ? err.response?.data?.message || 'No se pudo consultar la secuencia.'
            : 'No se pudo consultar la secuencia.',
        );
      });
    return () => abort.abort();
  }, [emisionPropia, fechaCompra, tipoNuevo]);

  useEffect(() => () => seleccionProveedor.current?.abort(), []);


  useEffect(() => {
    const texto = busquedaProveedor.trim();
    if (!buscandoProveedor || texto.length < 2) return;
    const abort = new AbortController();
    const timer = window.setTimeout(() => {
      const campo = /^[\d-]+$/.test(texto) ? 'Num_Documento' : 'Razon_Social';
      proveedorApi.buscar(texto, campo, abort.signal)
        .then(({ data }) => { if (!abort.signal.aborted) setResultadosProveedor(data); })
        .catch(() => { if (!abort.signal.aborted) setError('No se pudieron buscar los proveedores.'); });
    }, 250);
    return () => { abort.abort(); window.clearTimeout(timer); };
  }, [buscandoProveedor, busquedaProveedor]);

  const proveedoresVisibles = (busquedaProveedor.trim().length >= 2 ? resultadosProveedor : proveedores).slice(0, 20);

  const calcularBienes = lineas.length > 0 || Boolean(edicion?.detalles.length);
  const importesCompra: Record<string, number> = {
    ...importes,
    ...(calcularBienes ? {
      monto_Bienes: Math.round(lineas.reduce((suma, linea) => suma + linea.cantidad * linea.precio_Compra, 0) * 100) / 100,
      itbiS_Bienes: Math.round(lineas.reduce((suma, linea) => suma + linea.cantidad * linea.precio_Compra * linea.p_Itbis, 0) * 100) / 100,
    } : {}),
  };
  const total = Math.round(camposImporte.reduce(
    (suma, [campo]) => suma + (importesCompra[campo] ?? 0) * (campo === 'descuento' ? -1 : 1), 0,
  ) * 100) / 100;

  const tasaItbis = opcionesPago?.retencionesItbis.find(opcion => opcion.idretencion === retencionItbis)?.porcentaje ?? 0;
  const tasaIsr = opcionesPago?.retencionesIsr.find(opcion => opcion.idretencion === retencionIsr)?.porcentaje ?? 0;
  const baseItbis = (importesCompra.itbiS_Bienes ?? 0) + (importesCompra.itbiS_BS ?? 0) + (importesCompra.itbiS_Servicios ?? 0);
  const baseIsr = (importesCompra.monto_Bienes ?? 0) + (importesCompra.monto_BS ?? 0)
    + (importesCompra.monto_Servicios ?? 0) - (importesCompra.descuento ?? 0);
  const itbisRetenido = Math.round(baseItbis * tasaItbis * 100) / 100;
  const isrRetenido = Math.round(baseIsr * tasaIsr * 100) / 100;
  const saldo = Math.round((total - montoPago - montoAvance - itbisRetenido - isrRetenido) * 100) / 100;
  const contado = edicion?.contado ?? condicion === "contado";
  const anticipo = opcionesPago?.anticipos.find(opcion => opcion.idavance === idAvance);

  async function cambiarProveedor(valor: number) {
    seleccionProveedor.current?.abort();
    const abort = new AbortController();
    seleccionProveedor.current = abort;
    setBuscandoProveedor(false);
    setCargandoProveedor(true);
    setError('');
    try {
      const { data } = await proveedorApi.getById(valor, abort.signal);
      if (abort.signal.aborted) return;
      setProveedor(valor);
      setBusquedaProveedor(data.razon_Social);
      setCentro(data.iddepartamento);
      setTermino(data.idtermino);
      setGasto(data.tipo_BS);
      setCuenta(data.num_Cuenta ?? '');
      cambiarMoneda(data.idmoneda || 1);
      if (data.idmoneda > 1 && data.tasa && data.tasa > 0) setTasa(data.tasa);
      setMetodo([1, 2, 3, 4].includes(data.forma_Pago) ? data.forma_Pago : 1);
      setRetencionItbis(data.retencion_ITBIS || 0);
      setRetencionIsr(data.retencion_ISR || 0);
      if (!id) {
        const original = String(data.comprobante ?? '').trim().toUpperCase();
        const tipo = ({ B01: '01', E31: '01', '31': '01', B14: '14', E44: '14', '44': '14' } as Record<string, string>)[original] ?? original;
        const electronico = Number(data.prefijo) === 1 || ['E31', '31', 'E44', '44'].includes(original);
        setPrefijoElectronico(electronico);
        setTipoNuevo(['01', '14', '00', '41', '43', '47'].includes(tipo) ? tipo : '');
        setNcf(prefijoNcf(tipo, electronico));
        if (tipo !== tipoNuevo) { setSecuencia(''); setErrorSecuencia(''); }
        if (['15', '45', 'B15', 'E45'].includes(original))
          setError('El comprobante gubernamental del proveedor no está habilitado en Compras.');
      }
    } catch {
      if (!abort.signal.aborted) setError('No se pudieron cargar los datos del proveedor.');
    } finally {
      if (!abort.signal.aborted) setCargandoProveedor(false);
    }
  }


  function cambiarMoneda(valor: number) {
    setMoneda(valor);
    setTasa(valor > 1 ? 0 : 1);
    setIdBanco(0);
    setIdAvance(0);
    setMontoAvance(0);
    setOpcionesPago(undefined);
  }

  function elegirArticulo(item: ArticuloDto) {
    setArticulo(item.idarticulo);
    setEstadoPresentaciones("cargando");
    setBusquedaArticulo(item.nombre);
    setPresentaciones([]);
    setPresentacion(0);
    setBuscandoArticulo(false);
  }

  function agregar() {
    const producto = articulos.find(item => item.idarticulo === articulo);
    const detalle = presentaciones.find(item => item.iddetalle === presentacion);
    if (!producto || !detalle || tasaArticulo?.id !== articulo) return;
    setLineas(actuales => [...actuales, {
      idarticulo: detalle.iddetalle,
      nombre: producto.nombre,
      medida: nombrePresentacion(detalle),
      cantidad: 1,
      precio_Compra: detalle.costo,
      p_Itbis: tasaArticulo.valor,
    }]);
  }

  async function guardar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (enviando || cargandoProveedor) return;
    if (!id && contado && saldo !== 0) { setFicha('pagos'); setError('Para una compra al contado, el saldo debe quedar en 0.00.'); return; }
    if (moneda > 1 && tasa <= 0) { setError('Indique una tasa de cambio mayor que cero.'); return; }
    if (lineas.some(linea => linea.cantidad <= 0)) { setFicha('bienes'); setError('La cantidad de cada producto debe ser mayor que cero.'); return; }
    if (anticipo && (montoAvance <= 0 || montoAvance > anticipo.balance_Pendiente)) { setFicha('pagos'); setError('Indique un importe válido para el anticipo.'); return; }
    if (!proveedor || !termino && !contado) { setError('Seleccione el proveedor y el término de pago.'); return; }
    if (!id && montoPago > 0 && metodo > 1 && !idBanco) { setFicha('pagos'); setError('Seleccione la cuenta bancaria.'); return; }
    const datos = new FormData(event.currentTarget);
    const texto = (campo: string) => String(datos.get(campo) ?? '').trim();
    const numero = (campo: string) => Number(texto(campo));
    setError('');
    setEnviando(true);
    try {
      const solicitud = {
        fecha: texto('fecha'), idproveedor: proveedor, contado,
        tipo: edicion?.tipo ?? tipoNuevo, ncf: emisionPropia ? '' : completarNcf(ncf, prefijoNcf(edicion?.tipo ?? tipoNuevo, prefijoElectronico)),
        idtermino: contado ? 1 : termino, compra: true,
        tipo_BS: gasto, descripcion: texto('descripcion'),
        cta_Gasto: cuenta, tipo_ITBIS: numero('tipoITBIS'),
        pais609: edicion?.pais609 ?? texto('pais609'), servicio609: edicion?.servicio609 ?? texto('servicio609'), detalle609: edicion?.detalle609 ?? texto('detalle609'),
        no_Factura: tipoNuevo === '47' ? texto('factura') : edicion?.no_Factura ?? '', iddepartamento: centro,
        idmoneda: moneda, tasa: moneda === 1 ? 1 : tasa,
        ...Object.fromEntries(camposImporte.map(([campo]) => [campo, importesCompra[campo] ?? 0])),
        detalles: lineas,
        anticipo: !id && idAvance && montoAvance > 0 ? { idavance: idAvance, monto: montoAvance } : null,
        pago: !id && (montoPago > 0 || itbisRetenido > 0 || isrRetenido > 0) ? {
          monto: montoPago, metodo: montoPago > 0 ? metodo : 1,
          idbanco: montoPago > 0 && metodo !== 1 ? idBanco : 0, numero: texto('referencia'),
          itbis: itbisRetenido, isr: isrRetenido, idretencionItbis: retencionItbis,
          idretencionIsr: retencionIsr, tasaItbis, tasaIsr,
        } : null,
      };
      if (id) await compraApi.editar(Number(id), solicitud);
      else await compraApi.registrar(solicitud);
      navigate('/compras');
    } catch (err) {
      setError(axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || 'Revisa los datos de la compra.'
        : 'No se pudo registrar la compra.');
    } finally {
      setEnviando(false);
    }
  }

  if (id && (!edicion || !catalogos)) {
    return <main className="p-4"><Link to="/compras">Volver al listado</Link><p role={error ? 'alert' : 'status'}>{error || 'Cargando compra…'}</p></main>;
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-amber-50 p-3">
      <form onSubmit={guardar} onInvalidCapture={event => { const tab = (event.target as HTMLElement).closest<HTMLElement>("[data-ficha]")?.dataset.ficha as Ficha | undefined; if (tab) setFicha(tab); }} className="mx-auto max-w-7xl space-y-3">
        <header className="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-gradient-to-r from-emerald-800 to-emerald-700 px-5 py-3 text-white shadow-lg">
          <h1 className="text-lg font-bold">{id ? 'Editar compra' : 'Nueva compra'}</h1>
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-xs font-semibold">Moneda
              <select className={control + ' text-gray-900'} required value={moneda || ''} onChange={event => cambiarMoneda(Number(event.target.value))}>
                <option value="">Seleccione</option>
                {catalogos?.monedas.map(op => <option key={op.id} value={op.id}>{op.nombre}</option>)}
              </select>
            </label>
            {moneda > 1 && <label className="max-w-36 text-xs font-semibold">Tasa de cambio
              <span className="block text-gray-900"><NumeroCompra valor={tasa || undefined} cambiar={setTasa} minimo={0.00000001} preciso /></span>
            </label>}
            <Link to="/compras" className="px-2 py-2 text-sm underline">Volver al listado</Link>
          </div>
        </header>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
        <section className={panel}>
          <h2 className="font-semibold text-emerald-900">Datos del comprobante</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label>Fecha<input className={control} type="date" name="fecha" min="1753-01-01" value={fechaCompra} onChange={event => { setFechaCompra(event.target.value); setSecuencia(''); setErrorSecuencia(''); }} required /></label>
            <div className="relative sm:col-span-2">
              <label htmlFor="compra-proveedor">Proveedor</label>
              <div className="flex gap-2">
                <input id="compra-proveedor" className={control} placeholder="Nombre, RNC o cédula" autoComplete="off" maxLength={50}
                  value={busquedaProveedor || (!buscandoProveedor ? proveedores.find(p => p.idproveedor === proveedor)?.razon_Social ?? '' : '')}
                  onFocus={() => setBuscandoProveedor(true)}
                  onChange={event => { seleccionProveedor.current?.abort(); setCargandoProveedor(false); setResultadosProveedor([]); setBusquedaProveedor(event.target.value); setBuscandoProveedor(true); setProveedor(0); }}
                  onKeyDown={event => { if (event.key === 'Escape') setBuscandoProveedor(false); if (event.key === 'Enter') event.preventDefault(); }} />
                <button type="button" onClick={() => { setBusquedaProveedor(''); setBuscandoProveedor(!buscandoProveedor); }}
                  className="rounded-lg bg-emerald-700 px-3 text-white" aria-label="Buscar proveedor"><Search size={16} /></button>
              </div>
              {buscandoProveedor && <ul className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-lg border border-emerald-100 bg-white shadow-lg">
                {proveedoresVisibles.map(p =>
                  <li key={p.idproveedor}><button type="button" onClick={() => void cambiarProveedor(p.idproveedor)}
                    className="block w-full px-3 py-2 text-left text-sm hover:bg-emerald-50">
                    {p.razon_Social} <span className="text-xs text-gray-500">{p.num_Documento}</span>
                  </button></li>)}
              </ul>}
            </div>


            <label>Condición
              <select className={control} value={contado ? "contado" : "credito"} disabled={Boolean(id)}
                onChange={event => setCondicion(event.target.value === "contado" ? "contado" : "credito")}>
                <option value="credito">Crédito</option>
                <option value="contado">Contado</option>
              </select>
            </label>
            <label>Término<select className={control} name="idtermino" disabled={contado} required={!contado} value={contado ? 1 : termino || ""} onChange={event => setTermino(Number(event.target.value))}>
              <option value="">Seleccione</option>
              {contado && !catalogos?.terminos.some(op => Number(op.id) === 1) && <option value={1}>Contado</option>}
              {catalogos?.terminos.map(op => <option key={op.id} value={op.id}>{op.nombre}</option>)}
            </select></label>
            <label>Comprobante<select className={control} name="tipo" required disabled={Boolean(id)} value={edicion?.tipo ?? tipoNuevo} onChange={event => { const tipo = event.target.value; setTipoNuevo(tipo); setNcf(prefijoNcf(tipo, prefijoElectronico)); setSecuencia(''); setErrorSecuencia(''); }}>
              <option value="">Seleccione</option>
              <option value="01">Crédito fiscal (B01/E31)</option>
              <option value="14">Regímenes especiales (B14/E44)</option>
              <option value="00">Otro</option>
              <option value="41">Compras electrónico (E41)</option>
              <option value="43">Gastos menores electrónico (E43)</option>
              <option value="47">Pagos al exterior electrónico (E47)</option>
            </select></label>
            {emisionPropia ? <label>Secuencia e-NCF
              <input className={control + ' bg-slate-50'} readOnly value={secuencia} placeholder={fechaCompra ? 'Consultando secuencia…' : 'Seleccione la fecha'} />
              {errorSecuencia && <span role="alert" className="block text-xs text-red-700">{errorSecuencia}</span>}
              {secuencia && <span className="text-xs text-slate-500">Se confirma al guardar.</span>}
            </label> : <label>NCF del proveedor
              <input className={control} name="ncf" value={ncf} maxLength={13} required
                onChange={event => setNcf(event.target.value.toUpperCase())}
                onBlur={() => setNcf(completarNcf(ncf, prefijoNcf(edicion?.tipo ?? tipoNuevo, prefijoElectronico)))}
                onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur(); } }} />
            </label>}


            <label>Centro de costos<select className={control} name="iddepartamento" required value={centro || ""} onChange={event => setCentro(Number(event.target.value))}>
              <option value="">Seleccione</option>
              {catalogos?.departamentos.map(op => <option key={op.id} value={op.id}>{op.nombre}</option>)}
            </select></label>
            <label>Tipo de gasto (606)<select className={control} name="tipoBS" required value={gasto || ""} onChange={event => setGasto(Number(event.target.value))}>
              {tiposGasto.map((tipo, index) => <option key={tipo} value={index || ''}>{tipo}</option>)}
            </select></label>
          </div>
        </section>
        {tipoNuevo === '47' && <section className={panel}>
          <h2 className="font-semibold text-emerald-900">Datos de pagos al exterior (609)</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <label>Factura del proveedor<input className={control} name="factura" defaultValue={edicion?.no_Factura} maxLength={20} /></label>
            <label>País<select className={control} name="pais609" required defaultValue="">
              <option value="">Seleccione</option>
              {catalogos609?.paises.map(pais => <option key={pais.codigo} value={pais.codigo}>{pais.nombre}</option>)}
            </select></label>
            <label>Servicio<select className={control} name="servicio609" required value={servicio609}
              onChange={event => setServicio609(event.target.value)}>
              <option value="">Seleccione</option>
              {catalogos609?.servicios.map(servicio => <option key={servicio.codigo} value={servicio.codigo}>{servicio.nombre}</option>)}
            </select></label>
            <label>Detalle<select className={control} key={servicio609} name="detalle609" required defaultValue="">
              <option value="">Seleccione</option>
              {catalogos609?.detalles.filter(detalle => detalle.servicio === servicio609)
                .map(detalle => <option key={detalle.codigo} value={detalle.codigo}>{detalle.nombre}</option>)}
            </select></label>
          </div>
        </section>}
        <div className="flex flex-wrap gap-1 rounded-xl border border-emerald-100 bg-emerald-50 p-1.5" aria-label="Fichas de compra">
          {([['bienes', 'Bienes'], ['servicios', 'Servicios'], ['pagos', 'Pagos']] as const).map(([valor, titulo]) => (
            <button key={valor} type="button" aria-pressed={ficha === valor} onClick={() => setFicha(valor)}
              className={ficha === valor ? 'rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white' : 'rounded-lg px-4 py-2 text-sm font-semibold text-emerald-800 hover:bg-white'}>
              {titulo}
            </button>
          ))}
        </div>
        <section className={panel} hidden={ficha !== "bienes"} data-ficha="bienes">
          <h2 className="font-semibold text-emerald-900">Detalle de artículos</h2>
          <div className="grid items-end gap-3 sm:grid-cols-3">
            <div className="relative">
              <label htmlFor="compra-articulo">Buscar producto</label>
              <input id="compra-articulo" className={control} value={busquedaArticulo} maxLength={50} autoComplete="off"
                placeholder="Escriba el nombre del producto"
                onFocus={() => setBuscandoArticulo(true)}
                onChange={event => {
                  setBusquedaArticulo(event.target.value); setArticulos([]); setArticulo(0); setTasaArticulo(undefined);
                  setPresentacion(0); setPresentaciones([]); setEstadoPresentaciones("pendiente"); setBuscandoArticulo(true);
                }}
                onKeyDown={event => {
                  if (event.key === 'Escape') setBuscandoArticulo(false);
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    if (articulos.length === 1 && !articulo) elegirArticulo(articulos[0]);
                    else if (presentacion) agregar();
                  }
                }} />
              {buscandoArticulo && articulos.length > 0 && <ul className="absolute z-10 mt-1 max-h-56 w-full overflow-auto rounded-lg border border-emerald-100 bg-white shadow-lg">
                {articulos.slice(0, 20).map(item => <li key={item.idarticulo}>
                  <button type="button" onClick={() => elegirArticulo(item)} className="block w-full px-3 py-2 text-left text-sm hover:bg-emerald-50">
                    <span className="font-semibold">{item.nombre}</span> <span className="text-xs text-gray-500">{item.codigo}</span>
                  </button>
                </li>)}
              </ul>}
            </div>

            <label>Presentación
              <select className={control + ' bg-white text-gray-900'} value={presentacion}
                disabled={presentaciones.length === 0} onChange={event => setPresentacion(Number(event.target.value))}>
                <option value={0} className="bg-white text-gray-900">{estadoPresentaciones === 'cargando' ? 'Cargando presentaciones…'
                  : estadoPresentaciones === 'error' ? 'Error al cargar presentaciones'
                  : estadoPresentaciones === 'listo' && !presentaciones.length ? 'Artículo sin presentaciones'
                  : articulo ? 'Seleccione una presentación' : 'Seleccione primero un producto'}</option>
                {presentaciones.map(item => <option key={item.iddetalle} value={item.iddetalle} className="bg-white text-gray-900">
                  {nombrePresentacion(item)}
                </option>)}
              </select>
            </label>
            <button type="button" disabled={!presentacion || tasaArticulo?.id !== articulo} className="rounded-lg bg-emerald-700 p-2 text-white disabled:opacity-40" onClick={agregar}>Agregar</button>
          </div>
          {lineas.length > 0 && <div className="overflow-x-auto rounded-lg border border-emerald-100">
            <table className="w-full text-left text-xs">
              <thead className="bg-gradient-to-r from-emerald-700 to-emerald-600 text-white">
                <tr>
                  <th className="px-3 py-2">Producto</th><th className="px-3 py-2">Cantidad</th>
                  <th className="px-3 py-2">Costo unitario</th><th className="px-3 py-2">Tasa ITBIS</th>
                  <th className="px-3 py-2 text-right">Subtotal</th><th className="px-3 py-2">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-100">
                {lineas.map((linea, index) => (
                  <tr key={index} className="even:bg-slate-50">
                    <td className="px-3 py-2"><strong>{linea.nombre || linea.medida}</strong><div>{linea.medida}</div></td>
                    {([['cantidad', 'Cantidad'], ['precio_Compra', 'Costo unitario']] as const).map(([campo, etiqueta]) => (
                      <td key={campo} className="min-w-24 px-2 py-1">
                        <NumeroCompra etiqueta={etiqueta + ' de línea ' + (index + 1)} valor={linea[campo]}
                          preciso minimo={campo === 'cantidad' ? 0.00000001 : 0} cambiar={valor =>
                            setLineas(actuales => actuales.map((actual, posicion) =>
                              posicion === index ? { ...actual, [campo]: valor } : actual))} />
                      </td>
                    ))}
                    <td className="px-3 py-2 text-right tabular-nums" title="Tasa de ITBIS del producto">{porcentaje.format(linea.p_Itbis)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{dinero.format(linea.cantidad * linea.precio_Compra)}</td>
                    <td className="px-3 py-2"><button type="button" className="rounded bg-red-50 px-2 py-1 text-red-700 hover:bg-red-100"
                      onClick={() => setLineas(actuales => actuales.filter((_, posicion) => posicion !== index))}>Quitar</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>}

          <div className="grid gap-3 sm:grid-cols-2">
            {camposImporte.filter(([campo]) => ["monto_Bienes", "itbiS_Bienes"].includes(campo)).map(([campo, etiqueta]) => <label key={campo}>{etiqueta}
              <NumeroCompra lectura={calcularBienes && (campo === "monto_Bienes" || campo === "itbiS_Bienes")} valor={importesCompra[campo]} cambiar={valor => setImportes(actual => ({ ...actual, [campo]: valor }))} />
            </label>)}
          </div>
        </section>
        <section className={panel} hidden={ficha !== "servicios"} data-ficha="servicios">
          <h2 className="font-semibold text-emerald-900">Servicios e impuestos</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label>Tratamiento del ITBIS<select className={control} name="tipoITBIS" defaultValue={edicion?.tipo_ITBIS ?? 0}>
              <option value="0">N/A</option><option value="1">Sujeto a proporcionalidad</option><option value="2">Llevado al costo</option>
            </select></label>
            <div className="sm:col-span-2"><span className="block">Cuenta de gasto / servicio</span><CuentaContableSelector key={proveedor} api={cuentasProveedorApi} value={cuenta} onChange={setCuenta} placeholder="Buscar cuenta de gasto o servicio…" /></div>
            <label className="sm:col-span-2 lg:col-span-4">Descripción de la factura<textarea className={control + " resize-y"} name="descripcion" rows={3} defaultValue={edicion?.descripcion} maxLength={100} placeholder="Escriba el concepto de la factura" /></label>
            {camposImporte.filter(([campo]) => !["monto_Bienes", "itbiS_Bienes"].includes(campo)).map(([campo, etiqueta]) => <label key={campo}>{etiqueta}
              <NumeroCompra lectura={calcularBienes && (campo === "monto_Bienes" || campo === "itbiS_Bienes")} valor={importesCompra[campo]} cambiar={valor => setImportes(actual => ({ ...actual, [campo]: valor }))} />
            </label>)}
          </div>
        </section>
        <section className={panel} hidden={ficha !== "pagos"} data-ficha="pagos">
          <h2 className="font-semibold text-emerald-900">Pagos y retenciones</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">


            {!id && <>
              <label>Monto pagado<NumeroCompra valor={montoPago || undefined} cambiar={setMontoPago} /></label>
              {montoPago > 0 && <>
                <label>Medio de pago<select className={control} value={metodo} onChange={event => {
                  setMetodo(Number(event.target.value)); setIdBanco(0);
                }}>
                  <option value={1}>Efectivo</option><option value={2}>Cheque</option>
                  <option value={3}>Transferencia</option><option value={4}>Tarjeta de crédito</option>
                </select></label>
                {metodo > 1 && <>
                  <label>Cuenta bancaria<select className={control} required value={idBanco || ''} onChange={event => setIdBanco(Number(event.target.value))}>
                    <option value="">Seleccione</option>
                    {opcionesPago?.bancos.map(banco => <option key={banco.idcuenta} value={banco.idcuenta}>{banco.cuenta}</option>)}
                  </select></label>
                  <label>{metodo === 2 ? 'No. de cheque' : 'Referencia'}<input key={metodo} className={control} name="referencia" maxLength={10} required /></label>
                </>}
              </>}
              <label>Retención de ITBIS<select className={control} value={retencionItbis} onChange={event => setRetencionItbis(Number(event.target.value))}>
                <option value={0}>Sin retención</option>
                {opcionesPago?.retencionesItbis.map(opcion => <option key={opcion.idretencion} value={opcion.idretencion}>{opcion.nombre}</option>)}
              </select>{itbisRetenido > 0 && <span className="text-xs">{dinero.format(itbisRetenido)}</span>}</label>
              <label>Retención de ISR<select className={control} value={retencionIsr} onChange={event => setRetencionIsr(Number(event.target.value))}>
                <option value={0}>Sin retención</option>
                {opcionesPago?.retencionesIsr.map(opcion => <option key={opcion.idretencion} value={opcion.idretencion}>{opcion.nombre}</option>)}
              </select>{isrRetenido > 0 && <span className="text-xs">{dinero.format(isrRetenido)}</span>}</label>
              <label>Anticipo<select className={control} value={idAvance} onChange={event => {
                setIdAvance(Number(event.target.value)); setMontoAvance(0);
              }}>
                <option value={0}>Sin anticipo</option>
                {opcionesPago?.anticipos.map(opcion => <option key={opcion.idavance} value={opcion.idavance}>
                  {opcion.codigo} · {dinero.format(opcion.balance_Pendiente)} disponible
                </option>)}
              </select></label>
              {anticipo && <label>Aplicar del anticipo<NumeroCompra valor={montoAvance || undefined} cambiar={setMontoAvance} minimo={0.01} maximo={anticipo.balance_Pendiente} /></label>}
            </>}
          </div>
        </section>
          <div className="flex items-center justify-end gap-5 rounded-xl border bg-white p-3">
            <strong>Total {dinero.format(total)}</strong>{!id && <span>Saldo {dinero.format(saldo)}</span>}
            <button type="submit" disabled={!catalogos || enviando || cargandoProveedor || (emisionPropia && !secuencia) || (!id && saldo < 0)} className="rounded-lg bg-orange-600 px-4 py-2 font-semibold text-white disabled:opacity-50">
              {enviando ? 'Guardando…' : 'Guardar compra'}
            </button>
          </div>
      </form>
    </main>
  );
}
