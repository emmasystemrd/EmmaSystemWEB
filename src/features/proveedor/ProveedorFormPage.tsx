import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import CuentaContableSelector from '../../components/CuentaContableSelector';
import { cuentasProveedorApi, mensajeProveedor, proveedorApi } from '../../api/proveedor.api';
import type { CatalogosProveedor, OpcionProveedor, ProveedorSaveDto } from '../../api/proveedor.api';
import { comprobantesFijos, tipos606, tiposProveedor } from './ProveedorBusqueda';

const inicial: ProveedorSaveDto = {
  razon_Social: '', nombre_Comercial: '', tipo: 0, tipo_Id: 0, num_Documento: '',
  direccion: '', telefono: '', telefono2: '', email: '', tipo_BS: 0,
  actividad_Comercial: '', comprobante: '99', prefijo: 0, retencion_ITBIS: 0,
  retencion_ISR: 0, bienes: true, gravado: true, relacionada: false, limite: 0,
  balance: 0, iddepartamento: 0, idtermino: 0, forma_Pago: 0, num_Cuenta: '',
  cuenta_CxP: '', cuenta_Prima: '', idmoneda: 1, tasa: 1, fecha1: '',
};
const numeradas = (nombres: string[], inicio = 1) =>
  nombres.map((nombre, i) => ({ id: String(i + inicio), nombre }));
const estilo = 'w-full rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-xs font-normal normal-case outline-none focus:ring-1 focus:ring-emerald-500 disabled:bg-gray-100';
const labelStyle = 'block text-[11px] font-semibold uppercase tracking-wide text-gray-700';
const pestanas = ['Datos generales', 'Impuestos y condiciones', 'Contabilidad y balance'];

function Cuenta({ titulo, valor, cambiar }: { titulo: string; valor: string; cambiar: (v: string) => void }) {
  return <div>
    <p className={labelStyle}>{titulo}</p>
    <CuentaContableSelector value={valor} onChange={cambiar} api={cuentasProveedorApi}
      placeholder={'Buscar ' + titulo.toLowerCase()} />
  </div>;
}

export default function ProveedorFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState(inicial);
  const [cat, setCat] = useState<CatalogosProveedor | null>(null);
  const [editable, setEditable] = useState(true);
  const [error, setError] = useState('');
  const [pestana, setPestana] = useState(0);
  const [consulta, setConsulta] = useState({ clave: '', mensaje: '', bloqueado: false });
  const consultaActiva = useRef<AbortController | null>(null);
  const documento = (form.num_Documento ?? '').replace(/-/g, '').trim();
  const claveConsulta = [form.tipo, form.tipo_Id, documento].join(':');
  const estadoConsulta = consulta.clave === claveConsulta ? consulta : null;
  const [consultando, setConsultando] = useState(false);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => () => consultaActiva.current?.abort(), [claveConsulta]);

  useEffect(() => {
    const controller = new AbortController();
    async function cargar() {
      try {
        const [{ data }, ficha] = await Promise.all([
          proveedorApi.catalogos(controller.signal),
          id ? proveedorApi.getById(Number(id), controller.signal) : null,
        ]);
        if (controller.signal.aborted) return;
        const valores = ficha?.data;
        setEditable(valores?.editable ?? true);
        setForm(valores ? { ...valores, fecha1: valores.fecha1?.slice(0, 10) ?? '' } : {
          ...inicial, fecha1: data.fechaInicial.slice(0, 10), cuenta_CxP: data.cuentaCxp ?? '',
          iddepartamento: Number(data.departamentos[0]?.id ?? 0),
          idtermino: Number(data.terminos[0]?.id ?? 0),
        });
        setCat(data);
      } catch (e) {
        if (!controller.signal.aborted) setError(mensajeProveedor(e));
      }
    }
    void cargar();
    return () => controller.abort();
  }, [id]);

  const cambio = <K extends keyof ProveedorSaveDto>(campo: K, valor: ProveedorSaveDto[K]) =>
    setForm(actual => ({ ...actual, [campo]: valor }));

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const invalido = Array.from(e.currentTarget.elements).find(
      (campo): campo is HTMLInputElement | HTMLSelectElement =>
        (campo instanceof HTMLInputElement || campo instanceof HTMLSelectElement) && !campo.validity.valid);
    if (invalido) {
      setPestana(Number(invalido.closest('fieldset')?.dataset.pestana ?? 0));
      requestAnimationFrame(() => invalido.reportValidity());
      return;
    }
    if (estadoConsulta?.bloqueado) {
      setPestana(0);
      setError(estadoConsulta.mensaje);
      return;
    }
    setGuardando(true);
    setError('');
    try {
      const datos = { ...form, num_Documento: form.tipo_Id === 1 || form.tipo_Id === 2
        ? documento : form.num_Documento, fecha1: form.fecha1 || null };
      if (id) await proveedorApi.update(Number(id), datos);
      else await proveedorApi.create(datos);
      navigate('/proveedores');
    } catch (e) {
      setError(mensajeProveedor(e));
    } finally {
      setGuardando(false);
    }
  }

  async function consultarDocumento(automatico = false) {
    if (consultando || !documento || automatico && estadoConsulta) return;
    const longitud = form.tipo_Id === 1 ? 9 : form.tipo_Id === 2 ? 11 : 0;
    if (!longitud || form.tipo === 0) return;
    const registrar = (mensaje: string, bloqueado = false) =>
      setConsulta({ clave: claveConsulta, mensaje, bloqueado });
    if (!/^\d+$/.test(documento) || documento.length !== longitud) {
      if (!automatico) registrar('El documento debe contener ' + longitud + ' dígitos.');
      return;
    }
    const practica = /^(\d)\1+$/.test(documento);
    if (practica && !window.confirm('El documento tiene todos sus dígitos iguales. ¿Consultar como documento de práctica?')) {
      registrar('Consulta de práctica omitida.');
      return;
    }

    consultaActiva.current?.abort();
    const controller = new AbortController();
    consultaActiva.current = controller;
    setConsultando(true);
    try {
      const { data } = await proveedorApi.documento(
        documento, form.tipo, form.tipo_Id, practica, controller.signal);
      if (controller.signal.aborted) return;
      const estado = data.estado ? ' · ' + data.estado : '';
      if (data.resultado === 'bloqueado') {
        registrar('La DGII marcó este contribuyente como ' + data.estado + '.', true);
        return;
      }
      if (data.resultado === 'estadoEspecial' &&
          !window.confirm('La DGII reporta el estado ' + (data.estado || 'sin especificar') + '. ¿Desea continuar?')) {
        registrar('Consulta pendiente de confirmación. Vuelve a consultar para continuar.', true);
        return;
      }
      if (data.resultado === 'noEncontrado' || data.resultado === 'noVerificable') {
        const continuar = window.confirm('No fue posible verificar el documento. ¿Desea completar el registro manualmente?');
        registrar(continuar ? 'Registro manual autorizado.' : 'La verificación del documento está pendiente.', !continuar);
        return;
      }
      registrar(data.origen + estado + (practica ? ' · Documento de práctica' : ''));
      if (!practica) {
        setForm(f => ({ ...f,
          razon_Social: data.nombre?.toUpperCase().slice(0, 100) || f.razon_Social,
          nombre_Comercial: (data.nombreComercial || data.nombre)?.toUpperCase().slice(0, 100) || f.nombre_Comercial,
          actividad_Comercial: data.actividadEconomica?.toUpperCase().slice(0, 100) || f.actividad_Comercial,
        }));
      }
    } catch (e) {
      if (!controller.signal.aborted) registrar(mensajeProveedor(e));
    } finally {
      if (consultaActiva.current === controller) setConsultando(false);
    }
  }

  const texto = (campo: keyof ProveedorSaveDto, etiqueta: string, max: number, requerido = false, tipo = 'text') =>
    <label className={labelStyle}>{etiqueta}<input className={estilo} type={tipo} maxLength={max} required={requerido}
      value={String(form[campo] ?? '')} onChange={e => cambio(campo, e.target.value)} /></label>;

  const lista = (campo: keyof ProveedorSaveDto, etiqueta: string, opciones: OpcionProveedor[],
    cambioEspecial?: (valor: string) => void) =>
    <label className={labelStyle}>{etiqueta}
      <select className={estilo} value={String(form[campo] ?? '')}
        onChange={e => cambioEspecial ? cambioEspecial(e.target.value) :
          cambio(campo, campo === 'comprobante' ? e.target.value : Number(e.target.value))}>
        {!opciones.some(o => o.id === String(form[campo])) &&
          <option value={String(form[campo] ?? '')}>{form[campo] || 'Seleccione'}</option>}
        {opciones.map(o => <option key={o.id} value={o.id}>{o.nombre}</option>)}
      </select>
    </label>;

  const numero = (campo: 'limite' | 'balance' | 'tasa', etiqueta: string, bloqueado = false) =>
    <label className={labelStyle}>{etiqueta}<input className={estilo} type="number" step={campo === 'tasa' ? '0.00000001' : '0.01'}
      disabled={bloqueado} value={form[campo] ?? ''}
      onChange={e => cambio(campo, e.target.value === '' && campo === 'tasa' ? null : Number(e.target.value))} /></label>;

  if (!cat) return <main className="p-4"><Link to="/proveedores">Volver</Link>
    <p role={error ? 'alert' : 'status'}>{error || 'Cargando ficha…'}</p></main>;

  const comprobantes = [...comprobantesFijos, ...cat.comprobantes.filter(
    opcion => !comprobantesFijos.some(fija => fija.id === opcion.id))];
  const sinRetencion = { id: '0', nombre: 'Ninguna' };

  return <main className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-amber-50 px-3 py-2">
    <div className="mx-auto max-w-6xl space-y-2">
      <header className="rounded-xl bg-gradient-to-r from-emerald-800 to-emerald-700 px-4 py-2 shadow-md">
        <h1 className="text-lg font-bold text-white">{id ? 'Editar proveedor' : 'Nuevo proveedor'}</h1>
      </header>
      <div className="rounded-xl border border-emerald-100 bg-white shadow-md">
        <nav className="flex gap-4 overflow-x-auto border-b border-gray-100 px-3" aria-label="Secciones de proveedor">
          {pestanas.map((nombre, i) => <button key={nombre} type="button"
            aria-current={i === pestana ? 'step' : undefined} onClick={() => setPestana(i)}
            className={'whitespace-nowrap border-b-2 px-1 py-2 text-xs font-medium ' +
              (i === pestana ? 'border-emerald-600 text-emerald-800' : 'border-transparent text-gray-500')}>
            {nombre}
          </button>)}
        </nav>
        <form className="space-y-3 p-3" onSubmit={guardar} noValidate>
          <fieldset data-pestana="0" className={pestana === 0 ? 'grid gap-2 md:grid-cols-2 lg:grid-cols-3' : 'hidden'} disabled={guardando}>
        {lista('tipo', 'Tipo de contribuyente', numeradas(tiposProveedor), valor => {
          const tipo = Number(valor);
          setForm(f => ({ ...f, tipo, tipo_Id: tipo === 1 ? 1 : tipo === 4 ? 5 : 2 }));
        })}
        {lista('tipo_Id', 'Tipo de documento', numeradas(['RNC', 'Cédula', 'Pasaporte', 'ID tributaria', 'Otro']))}
        <div>
          <label className={labelStyle}>Documento
            <input className={estilo} value={form.num_Documento ?? ''} required
              maxLength={form.tipo_Id === 1 || form.tipo_Id === 2 ? 13 : 11}
              onChange={e => cambio('num_Documento', form.tipo_Id === 1 || form.tipo_Id === 2
                ? e.target.value.replace(/[^0-9]/g, '').slice(0, form.tipo_Id === 1 ? 9 : 11)
                : e.target.value)}
              onBlur={e => {
                if (e.relatedTarget?.id !== 'consultar-documento-proveedor') void consultarDocumento(true);
              }} />
          </label>
          {(form.tipo_Id === 1 || form.tipo_Id === 2) && <button type="button" id="consultar-documento-proveedor"
            className="mt-1 rounded-md bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-800"
            disabled={consultando} onClick={() => void consultarDocumento()}>
            {consultando ? 'Consultando…' : 'Consultar DGII'}
          </button>}
          {estadoConsulta && <p role="status" className={estadoConsulta.bloqueado ? 'text-xs text-red-700' : 'text-xs text-emerald-800'}>{estadoConsulta.mensaje}</p>}
        </div>
        {texto('razon_Social', 'Razón social', 100, true)}
        {texto('nombre_Comercial', 'Nombre comercial', 100)}
        {texto('actividad_Comercial', 'Actividad comercial', 100)}
        {texto('direccion', 'Dirección', 100)}
        {texto('telefono', 'Teléfono', 10, false, 'tel')}
        {texto('telefono2', 'Teléfono 2', 10, false, 'tel')}
        {texto('email', 'Correo electrónico', 50, false, 'email')}
      </fieldset>
      <fieldset data-pestana="1" className={pestana === 1 ? 'grid gap-2 md:grid-cols-2 lg:grid-cols-3' : 'hidden'} disabled={guardando}>
        {lista('tipo_BS', 'Tipo de gasto 606', numeradas(tipos606))}
        {lista('comprobante', 'Comprobante', comprobantes)}
        {lista('prefijo', 'Prefijo', numeradas(['NCF normal', 'NCF electrónico'], 0))}
        {lista('retencion_ITBIS', 'Retención ITBIS', [sinRetencion, ...cat.retencionesItbis])}
        {lista('retencion_ISR', 'Retención ISR', [sinRetencion, ...cat.retencionesIsr])}
        {lista('iddepartamento', 'Departamento', cat.departamentos)}
        {lista('idtermino', 'Término de pago', cat.terminos)}
        {lista('forma_Pago', 'Forma de pago', numeradas(['Seleccione', 'Efectivo', 'Cheque', 'Transferencia', 'Tarjeta de crédito'], 0))}
        {lista('bienes', 'Clase de proveedor', [{ id: 'true', nombre: 'Bienes' }, { id: 'false', nombre: 'Servicios' }],
          valor => cambio('bienes', valor === 'true'))}
        <label><input type="checkbox" checked={form.gravado} onChange={e => cambio('gravado', e.target.checked)} /> Gravado</label>
        <label><input type="checkbox" checked={form.relacionada} onChange={e => cambio('relacionada', e.target.checked)} /> Parte relacionada</label>
      </fieldset>
      <fieldset data-pestana="2" className={pestana === 2 ? 'grid gap-2 md:grid-cols-2 lg:grid-cols-3' : 'hidden'} disabled={guardando}>
        <Cuenta titulo="Cuenta de gasto" valor={form.num_Cuenta ?? ''} cambiar={v => cambio('num_Cuenta', v)} />
        <Cuenta titulo="Cuenta por pagar" valor={form.cuenta_CxP ?? ''} cambiar={v => cambio('cuenta_CxP', v)} />
        <Cuenta titulo="Cuenta prima CxP" valor={form.cuenta_Prima ?? ''} cambiar={v => cambio('cuenta_Prima', v)} />
        {lista('idmoneda', 'Moneda', cat.monedas, valor => {
          const idmoneda = Number(valor);
          setForm(f => ({ ...f, idmoneda, tasa: idmoneda === 1 ? 1 : cat.monedas.find(m => m.id === valor)?.tasa ?? null }));
        })}
        {numero('tasa', 'Tasa de cambio', form.idmoneda === 1)}
        {numero('limite', 'Límite de crédito')}
        {numero('balance', 'Balance inicial', !editable)}
        <label>Fecha inicial<input className={estilo} type="date" value={form.fecha1 ?? ''}
          disabled={!!id} required={!id} onChange={e => cambio('fecha1', e.target.value)} /></label>
        {!editable && <p className="text-sm text-slate-600">El balance inicial está bloqueado por su historial contable.</p>}
      </fieldset>
      {error && <p role="alert" className="rounded-lg border-l-4 border-red-500 bg-red-50 p-2 text-xs text-red-700">{error}</p>}
      <div className="flex gap-3">
        <button type="submit" disabled={guardando || consultando} className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
          {guardando ? 'Guardando…' : 'Guardar'}
        </button>
        <Link className="rounded-lg border border-gray-200 px-4 py-2 text-xs font-semibold text-gray-700" to="/proveedores">Cancelar</Link>
      </div>
        </form>
      </div>
    </div>
  </main>;
}
