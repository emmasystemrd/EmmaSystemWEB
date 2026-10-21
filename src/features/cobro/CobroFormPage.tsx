import { useState, useEffect, useMemo, type FormEvent, type ChangeEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { cobroApi, type CobroSaveDto, type DetalleCobroSaveDto, type DetalleCobroDto, type AvanceClienteSaveDto } from '../../api/cobro.api';
import { clienteApi, type ClienteDto, type RetencionDto } from '../../api/cliente.api';
import ClienteSelector from '../../components/ClienteSelector';

// ═══ Estado del formulario de Cobro ═══
interface CobroFormState {
  efectivo: number;
  cheque: number;
  banco_ck: number | null;
  num_ck: string;
  transferencia: number;
  banco_transf: number | null;
  ref_transf: string;
  tarjeta: number;
  tipo_tarjeta: number | null;
  ref_tarjeta: string;
  retencion_isr: number;
  retencion_itbis: number;
  id_retencion_itbis: number | null;
  id_retencion_isr: number | null;
}

const initialCobroState: CobroFormState = {
  efectivo: 0, cheque: 0, banco_ck: null, num_ck: '',
  transferencia: 0, banco_transf: null, ref_transf: '',
  tarjeta: 0, tipo_tarjeta: null, ref_tarjeta: '',
  retencion_isr: 0, retencion_itbis: 0,
  id_retencion_itbis: null, id_retencion_isr: null,
};

type TipoCobroMode = 'normal' | 'avance';

export default function CobroFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const esEdicion = !!id;

  // ═══ Estados principales ═══
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0]);
  const [tipoCobro, setTipoCobro] = useState<TipoCobroMode>('normal');
  const [clienteSeleccionado, setClienteSeleccionado] = useState<ClienteDto | null>(null);
  const [showClienteSelector, setShowClienteSelector] = useState(false);

  // ═══ Estados del cobro ═══
  const [cobroData, setCobroData] = useState<CobroFormState>(initialCobroState);
  const [documentosPendientes, setDocumentosPendientes] = useState<DetalleCobroDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [codigoOriginal, setCodigoOriginal] = useState<string>('');

  // ═══ Estados para dropdowns ═══
  const [retencionesItbis, setRetencionesItbis] = useState<RetencionDto[]>([]);
  const [retencionesIsr, setRetencionesIsr] = useState<RetencionDto[]>([]);

  // ═══ Cargar datos base (Retenciones) ═══
  useEffect(() => {
    const cargarDatos = async () => {
      try {
        const [retItbisRes, retIsrRes] = await Promise.all([
          clienteApi.getRetencionesItbis(),
          clienteApi.getRetencionesIsr(),
        ]);
        setRetencionesItbis(retItbisRes.data);
        setRetencionesIsr(retIsrRes.data);
      } catch (err) {
        console.error('Error cargando retenciones:', err);
      }
    };
    cargarDatos();
  }, []);

  // ═══ Cargar documentos pendientes cuando cambia el cliente ═══
  useEffect(() => {
    if (!clienteSeleccionado || tipoCobro !== 'normal') {
      setDocumentosPendientes([]);
      return;
    }

    const cargarDocumentos = async () => {
      try {
        const response = await cobroApi.getDetalles(0, clienteSeleccionado.idcliente, fecha);
        setDocumentosPendientes(response.data);
      } catch (err) {
        console.error('Error cargando documentos pendientes:', err);
        setDocumentosPendientes([]);
      }
    };
    cargarDocumentos();
  }, [clienteSeleccionado, fecha, tipoCobro]);

  // ═══ Cargar cobro si es edición ═══
  useEffect(() => {
    if (!esEdicion || !id) return;

    const cargarCobro = async () => {
      setLoading(true);
      try {
        const response = await cobroApi.getById(parseInt(id));
        const data = response.data;

        setFecha(data.fecha?.split('T')[0] ?? '');
        setCodigoOriginal(data.codigo || '');
        setTipoCobro(data.esAvance ? 'avance' : 'normal');
        
        const clientesRes = await clienteApi.buscarActivos('');
        const cliente = clientesRes.data.find((c: ClienteDto) => c.idcliente === data.idcliente);
        if (cliente) setClienteSeleccionado(cliente);

        setCobroData({
          efectivo: data.efectivo || 0,
          cheque: data.cheque || 0,
          banco_ck: data.banco_Ck,
          num_ck: data.num_Ck || '',
          transferencia: data.transferencia || 0,
          banco_transf: data.banco_Transf,
          ref_transf: data.ref_Transf || '',
          tarjeta: data.tarjeta || 0,
          tipo_tarjeta: data.tipo_Tarjeta,
          ref_tarjeta: data.ref_Tarjeta || '',
          retencion_isr: data.retencion_ISR || 0,
          retencion_itbis: data.retencion_ITBIS || 0,
          id_retencion_itbis: null,
          id_retencion_isr: null,
        });

        if (data.detalles && data.detalles.length > 0) {
          setDocumentosPendientes(data.detalles.map((d: DetalleCobroDto) => ({
            ...d,
            seleccionar: true,
            pago: d.monto,
          })));
        }
      } catch (err: any) {
        setError(err.response?.data?.message || 'Error al cargar el cobro');
      } finally {
        setLoading(false);
      }
    };
    cargarCobro();
  }, [id, esEdicion]);

  // ═══ Cálculos automáticos ═══
  const calculos = useMemo(() => {
    const documentosSeleccionados = documentosPendientes.filter(d => d.seleccionar);
    const totalDocumentos = documentosSeleccionados.reduce((sum, d) => sum + (d.saldo || 0), 0);
    const totalAplicado = documentosSeleccionados.reduce((sum, d) => sum + (d.pago || 0), 0);

    const totalMetodosPago = cobroData.efectivo + cobroData.cheque + cobroData.transferencia + cobroData.tarjeta;
    const totalRetenciones = cobroData.retencion_isr + cobroData.retencion_itbis;
    const totalCobrado = totalMetodosPago + totalRetenciones;

    // ✅ CORREGIDO: la diferencia debe compararse contra el saldo real de los documentos
    // (totalDocumentos), no contra "totalAplicado" (que excluye la porción cubierta por
    // retención). Comparar contra totalAplicado generaba una "devuelta" fantasma igual
    // al monto de la retención cada vez que un cobro incluía retenciones.
    const diferencia = totalDocumentos - totalCobrado;
    const balance = diferencia > 0 ? diferencia : 0;
    const devuelta = diferencia < 0 ? Math.abs(diferencia) : 0;

    return {
      totalDocumentos: parseFloat(totalDocumentos.toFixed(2)),
      totalAplicado: parseFloat(totalAplicado.toFixed(2)),
      totalMetodosPago: parseFloat(totalMetodosPago.toFixed(2)),
      totalRetenciones: parseFloat(totalRetenciones.toFixed(2)),
      totalCobrado: parseFloat(totalCobrado.toFixed(2)),
      balance: parseFloat(balance.toFixed(2)),
      devuelta: parseFloat(devuelta.toFixed(2)),
    };
  }, [documentosPendientes, cobroData]);

  // ═══ Calcular montos de retención ═══
  useEffect(() => {
    const retItbisSel = retencionesItbis.find(r => r.idretencion === cobroData.id_retencion_itbis);
    const retIsrSel = retencionesIsr.find(r => r.idretencion === cobroData.id_retencion_isr);
    const totalDocumentosSeleccionados = calculos.totalDocumentos;

    const nuevaRetItbis = retItbisSel ? totalDocumentosSeleccionados * retItbisSel.porcentaje : 0;
    const nuevaRetIsr = retIsrSel ? totalDocumentosSeleccionados * retIsrSel.porcentaje : 0;

    setCobroData(prev => ({
      ...prev,
      retencion_itbis: parseFloat(nuevaRetItbis.toFixed(2)),
      retencion_isr: parseFloat(nuevaRetIsr.toFixed(2)),
    }));
  }, [cobroData.id_retencion_itbis, cobroData.id_retencion_isr, calculos.totalDocumentos, retencionesItbis, retencionesIsr]);

  // ═══ Handlers ═══
  const handleCobroChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setCobroData(prev => ({
      ...prev,
      [name]: name === 'id_retencion_itbis' || name === 'id_retencion_isr'
        ? (value === '' ? null : Number(value))
        : ['banco_ck', 'banco_transf', 'tipo_tarjeta'].includes(name)
          ? (value === '' ? null : Number(value))
          : Number(value) || 0
    }));
  };

  const handleDocumentoChange = (index: number, field: keyof DetalleCobroDto, value: any) => {
    setDocumentosPendientes(prev => {
      const newDocs = [...prev];
      
      if (field === 'pago') {
        const montoNumerico = parseFloat(value) || 0;
        const saldoDisponible = newDocs[index].saldo || 0;
        
        if (montoNumerico > saldoDisponible) {
          alert(`⚠️ El monto no puede exceder el saldo pendiente de RD$${saldoDisponible.toFixed(2)}`);
          newDocs[index] = { ...newDocs[index], pago: saldoDisponible };
          return newDocs;
        }
        
        if (montoNumerico < 0) {
          alert('⚠️ El monto no puede ser negativo.');
          newDocs[index] = { ...newDocs[index], pago: 0 };
          return newDocs;
        }
      }
      
      newDocs[index] = { ...newDocs[index], [field]: value };
      
      if (field === 'seleccionar' && !value) {
        newDocs[index].pago = 0;
      } else if (field === 'seleccionar' && value) {
        newDocs[index].pago = newDocs[index].saldo;
      }
      
      return newDocs;
    });
  };

  const handleClienteSelect = (cliente: ClienteDto) => {
    setClienteSeleccionado(cliente);
    setCobroData(prev => ({
      ...prev,
      id_retencion_itbis: cliente.retencion_ITBIS ?? null,
      id_retencion_isr: cliente.retencion_ISR ?? null,
    }));
    setShowClienteSelector(false);
  };

  const handleRemoveCliente = () => {
    setClienteSeleccionado(null);
    setDocumentosPendientes([]);
    setCobroData(initialCobroState);
  };

  const formatMoney = (v: number) =>
    new Intl.NumberFormat('es-DO', { style: 'currency', currency: 'DOP' }).format(v);

  // ═══ FUNCIÓN AUXILIAR: Calcular retenciones proporcionales por documento ═══
  const calcularRetencionesProporcionales = (
    documentos: DetalleCobroDto[],
    totalRetencionISR: number,
    totalRetencionITBIS: number
  ): DetalleCobroSaveDto[] => {
    const totalSaldos = documentos.reduce((sum, d) => sum + (d.saldo || 0), 0);

    if (totalSaldos === 0) {
      return documentos.map(d => ({
        iddetalle: d.iddetalle || 0,
        iddocumento: d.iddocumento,
        balance: d.saldo,
        p_descuento: d.p_descuento || 0,
        descuento: d.descuento || 0,
        idretencion_ITBIS: 0,
        idretencion_ISR: 0,
        p_isr: 0,
        p_itr: 0,
        isr: 0,
        itr: 0,
        interes: d.interes || 0,
        cargos: d.cargos || 0,
        monto: d.pago,
      }));
    }

    let isrAcumulado = 0;
    let itrAcumulado = 0;

    return documentos.map((d, index) => {
      const proporcion = (d.saldo || 0) / totalSaldos;
      let isrDocumento = Math.round(totalRetencionISR * proporcion * 100) / 100;
      let itrDocumento = Math.round(totalRetencionITBIS * proporcion * 100) / 100;

      if (index === documentos.length - 1) {
        isrDocumento = Math.round((totalRetencionISR - isrAcumulado) * 100) / 100;
        itrDocumento = Math.round((totalRetencionITBIS - itrAcumulado) * 100) / 100;
      } else {
        isrAcumulado += isrDocumento;
        itrAcumulado += itrDocumento;
      }

      return {
        iddetalle: d.iddetalle || 0,
        iddocumento: d.iddocumento,
        balance: d.saldo,
        p_descuento: d.p_descuento || 0,
        descuento: d.descuento || 0,
        idretencion_ITBIS: 0,
        idretencion_ISR: 0,
        p_isr: totalRetencionISR > 0 ? (isrDocumento / (d.saldo || 1)) : 0,
        p_itr: totalRetencionITBIS > 0 ? (itrDocumento / (d.saldo || 1)) : 0,
        isr: isrDocumento,
        itr: itrDocumento,
        interes: d.interes || 0,
        cargos: d.cargos || 0,
        monto: d.pago,
      };
    });
  };

  // ═══ SUBMIT ═══
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    
    if (!clienteSeleccionado) return alert('⚠️ Selecciona un cliente');
    if (calculos.totalCobrado === 0) return alert('⚠️ Registra al menos un método de pago o retención');

    if (tipoCobro === 'normal') {
      const documentosSeleccionados = documentosPendientes.filter(d => d.seleccionar && d.pago > 0);
      
      if (documentosSeleccionados.length === 0) {
        return alert('⚠️ Selecciona al menos un documento para aplicar el cobro');
      }

      if (calculos.totalAplicado > calculos.totalDocumentos) {
        return alert(`⚠️ El monto aplicado (RD$${calculos.totalAplicado.toFixed(2)}) excede el saldo total de los documentos (RD$${calculos.totalDocumentos.toFixed(2)}).`);
      }
      const documentoExcedido = documentosSeleccionados.find(d => d.pago > d.saldo);
      if (documentoExcedido) {
        return alert(`⚠️ El documento ${documentoExcedido.detalle} tiene un monto aplicado (RD$${documentoExcedido.pago.toFixed(2)}) mayor a su saldo (RD$${documentoExcedido.saldo.toFixed(2)}).`);
      }

      // ✅ CORREGIDO: comparar el total cobrado (métodos de pago + retenciones) contra
      // el saldo real de los documentos seleccionados (totalDocumentos), no contra
      // totalAplicado — consistente con el cálculo corregido de "calculos".
      const diferencia = Math.abs(calculos.totalCobrado - calculos.totalDocumentos);
      if (diferencia > 0.01 && calculos.devuelta === 0 && calculos.balance === 0) {
        return alert(`⚠️ El total cobrado (RD$${calculos.totalCobrado.toFixed(2)}) no coincide con el saldo de los documentos (RD$${calculos.totalDocumentos.toFixed(2)}).`);
      }
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const codigoCobro = esEdicion
        ? codigoOriginal
        : `${tipoCobro === 'avance' ? 'AC' : 'RC'}-${Date.now().toString().slice(-7)}`;

      if (tipoCobro === 'avance') {
        const avancePayload: AvanceClienteSaveDto = {
          codigo: codigoCobro,
          fecha: fecha,
          idcliente: clienteSeleccionado.idcliente,
          efectivo: cobroData.efectivo,
          cheque: cobroData.cheque,
          banco_Ck: cobroData.banco_ck,
          num_Ck: cobroData.num_ck,
          transferencia: cobroData.transferencia,
          banco_Transf: cobroData.banco_transf,
          ref_Transf: cobroData.ref_transf,
          tarjeta: cobroData.tarjeta,
          tipo_Tarjeta: cobroData.tipo_tarjeta,
          ref_Tarjeta: cobroData.ref_tarjeta,
        };

        if (esEdicion && id) {
          await cobroApi.updateAvance(parseInt(id), avancePayload);
        } else {
          await cobroApi.createAvance(avancePayload);
        }
        setSuccess('✅ Avance de cliente registrado correctamente');
      } else {
        const documentosSeleccionados = documentosPendientes.filter(d => d.seleccionar && d.pago > 0);

        const detallesCobro: DetalleCobroSaveDto[] = calcularRetencionesProporcionales(
          documentosSeleccionados,
          cobroData.retencion_isr,
          cobroData.retencion_itbis
        ).map((det) => ({
          ...det,
          idretencion_ITBIS: cobroData.id_retencion_itbis ?? 0,
          idretencion_ISR: cobroData.id_retencion_isr ?? 0,
        }));

        const cobroPayload: CobroSaveDto = {
          codigo: codigoCobro,
          no_Cuota: 0,
          fecha: fecha,
          idcliente: clienteSeleccionado.idcliente,
          balance: calculos.totalAplicado,
          descuento: 0,
          retencion_ITBIS: cobroData.retencion_itbis,
          retencion_ISR: cobroData.retencion_isr,
          efectivo: cobroData.efectivo,
          cheque: cobroData.cheque,
          banco_Ck: cobroData.banco_ck,
          num_Ck: cobroData.num_ck,
          transferencia: cobroData.transferencia,
          banco_Transf: cobroData.banco_transf,
          ref_Transf: cobroData.ref_transf,
          tarjeta: cobroData.tarjeta,
          tipo_Tarjeta: cobroData.tipo_tarjeta,
          ref_Tarjeta: cobroData.ref_tarjeta,
          devuelta: calculos.devuelta,
          detalles: detallesCobro,
        };

        if (esEdicion && id) {
          await cobroApi.update(parseInt(id), cobroPayload);
        } else {
          await cobroApi.create(cobroPayload);
        }
        setSuccess('✅ Cobro registrado correctamente');
      }

      setTimeout(() => navigate('/cobros'), 2000);
    } catch (err: any) {
      console.error('⛔ Error al guardar:', err);
      setError(err.response?.data?.message || 'Error al guardar el cobro');
    } finally {
      setLoading(false);
    }
  };

  if (loading && esEdicion) {
    return <div className="p-8 text-center text-gray-500">Cargando cobro...</div>;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-amber-50 py-2 px-3">
      <div className="max-w-7xl mx-auto space-y-3">
        {/* HEADER */}
        <div className="bg-gradient-to-r from-emerald-800 to-emerald-700 rounded-xl shadow-md overflow-hidden">
          <div className="px-4 py-3 flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-white">
                {esEdicion ? '✏️ Editar Cobro' : '➕ Nuevo Cobro'}
              </h1>
              <p className="text-emerald-100 text-xs">Registra un cobro o avance de cliente</p>
            </div>
            <button
              onClick={() => navigate('/cobros')}
              className="px-3 py-1.5 text-xs bg-white text-emerald-700 rounded-lg hover:bg-emerald-50"
            >
              ← Volver
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {error && (
            <div className="p-2 bg-red-50 border-l-4 border-red-500 rounded text-xs text-red-700">
              ⚠️ {error}
            </div>
          )}
          {success && (
            <div className="p-2 bg-green-50 border-l-4 border-green-500 rounded text-xs text-green-700">
              ✅ {success}
            </div>
          )}

          {/* INFORMACIÓN GENERAL */}
          <div className="bg-white rounded-xl shadow-md border border-emerald-100 p-4">
            <h3 className="text-sm font-bold text-emerald-800 mb-3 pb-1 border-b border-emerald-100">
              📋 Información General
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-0.5">
                  Fecha <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-0.5">
                  Cliente <span className="text-red-500">*</span>
                  {clienteSeleccionado && (
                    <button
                      type="button"
                      onClick={handleRemoveCliente}
                      className="ml-2 text-[10px] text-red-600 hover:text-red-800 underline"
                    >
                      Quitar
                    </button>
                  )}
                </label>
                <div className="flex gap-1">
                  <input
                    type="text"
                    required
                    value={
                      clienteSeleccionado
                        ? `${clienteSeleccionado.codigo} - ${clienteSeleccionado.razon_Social || clienteSeleccionado.nombre_Comercial}`
                        : ''
                    }
                    readOnly
                    placeholder="Haga clic en 🔍 para buscar cliente"
                    className="flex-1 min-w-0 px-2 py-1.5 text-xs border border-gray-200 rounded-lg bg-gray-50 cursor-pointer"
                    onClick={() => setShowClienteSelector(true)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowClienteSelector(true)}
                    className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors flex items-center justify-center"
                    title="Buscar cliente"
                  >
                    🔍
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-0.5">
                  Tipo de Cobro <span className="text-red-500">*</span>
                </label>
                <select
                  required
                  value={tipoCobro}
                  onChange={(e) => setTipoCobro(e.target.value as TipoCobroMode)}
                  disabled={esEdicion}
                  className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 bg-white disabled:bg-gray-100"
                >
                  <option value="normal">💰 Cobro Normal (Aplicar a Facturas)</option>
                  <option value="avance">⏳ Avance de Cliente (Sin Factura)</option>
                </select>
              </div>
            </div>
          </div>

          {/* DOCUMENTOS PENDIENTES */}
          {tipoCobro === 'normal' && (
            <div className="bg-white rounded-xl shadow-md border border-emerald-100 p-4">
              <h3 className="text-sm font-bold text-blue-800 mb-3 pb-1 border-b border-blue-100">
                📄 Documentos Pendientes del Cliente
              </h3>
              {documentosPendientes.length === 0 ? (
                <div className="p-6 text-center text-gray-500 text-xs">
                  {clienteSeleccionado 
                    ? 'No hay documentos pendientes para este cliente.' 
                    : 'Selecciona un cliente para ver sus documentos pendientes.'}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-blue-50 text-blue-800">
                      <tr>
                        <th className="px-2 py-2 text-left">
                          <input
                            type="checkbox"
                            checked={documentosPendientes.every(d => d.seleccionar)}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setDocumentosPendientes(prev => prev.map(d => ({ ...d, seleccionar: checked, pago: checked ? d.saldo : 0 })));
                            }}
                          />
                        </th>
                        <th className="px-2 py-2 text-left">NCF / Factura</th>
                        <th className="px-2 py-2 text-left">Fecha</th>
                        <th className="px-2 py-2 text-right">Saldo</th>
                        <th className="px-2 py-2 text-right">Monto a Aplicar</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {documentosPendientes.map((doc, idx) => (
                        <tr key={doc.iddetalle} className={doc.seleccionar ? 'bg-green-50' : ''}>
                          <td className="px-2 py-2">
                            <input
                              type="checkbox"
                              checked={doc.seleccionar}
                              onChange={(e) => handleDocumentoChange(idx, 'seleccionar', e.target.checked)}
                            />
                          </td>
                          <td className="px-2 py-2 font-mono font-bold text-emerald-700">{doc.detalle}</td>
                          <td className="px-2 py-2 text-gray-600">{new Date(doc.fecha).toLocaleDateString()}</td>
                          <td className="px-2 py-2 text-right font-mono text-red-600">{formatMoney(doc.saldo)}</td>
                          <td className="px-2 py-2 text-right">
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              max={doc.saldo}
                              value={doc.pago}
                              disabled={!doc.seleccionar}
                              onChange={(e) => handleDocumentoChange(idx, 'pago', parseFloat(e.target.value) || 0)}
                              className="w-24 px-2 py-1 text-xs border border-gray-200 rounded text-right font-mono disabled:bg-gray-100"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-blue-50 font-bold">
                      <tr>
                        <td colSpan={3} className="px-2 py-2 text-right">Total Seleccionado:</td>
                        <td className="px-2 py-2 text-right font-mono text-blue-700">{formatMoney(calculos.totalAplicado)}</td>
                        <td></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* MÉTODOS DE PAGO */}
          <div className="bg-white rounded-xl shadow-md border border-emerald-100 p-4">
            <h3 className="text-sm font-bold text-blue-800 mb-3 pb-1 border-b border-blue-100">
              💵 Métodos de Pago
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-0.5">Efectivo</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  name="efectivo"
                  value={cobroData.efectivo}
                  onChange={handleCobroChange}
                  className="w-full px-2 py-1.5 text-xs border border-green-200 bg-green-50 rounded-lg focus:ring-1 focus:ring-green-500 outline-none text-right font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-0.5">Cheque</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  name="cheque"
                  value={cobroData.cheque}
                  onChange={handleCobroChange}
                  className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none text-right font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-0.5">Banco Cheque</label>
                <select
                  name="banco_ck"
                  value={cobroData.banco_ck || ''}
                  onChange={handleCobroChange}
                  className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none bg-white"
                >
                  <option value="">Seleccionar...</option>
                  <option value="1">APAP</option>
                  <option value="2">BANCO DE RESERVAS</option>
                  <option value="3">BANCO POPULAR</option>
                  <option value="4">BHD LEÓN</option>
                  <option value="5">BANCO DEL PROGRESO</option>
                  <option value="6">BANCO SANTA CRUZ</option>
                  <option value="7">BANCO CARIBE</option>
                  <option value="8">BANCO ADEMI</option>
                  <option value="9">BANCO PROMERICA</option>
                  <option value="10">BANCO ADOPEM</option>
                  <option value="11">BANCAMERICA</option>
                  <option value="12">SCOTIABANK</option>
                  <option value="13">OTRO</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-0.5">No. Cheque</label>
                <input
                  type="text"
                  name="num_ck"
                  value={cobroData.num_ck}
                  onChange={handleCobroChange}
                  placeholder="Ej: 12345"
                  className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-0.5">Transferencia</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  name="transferencia"
                  value={cobroData.transferencia}
                  onChange={handleCobroChange}
                  className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none text-right font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-0.5">Banco Transf.</label>
                <select
                  name="banco_transf"
                  value={cobroData.banco_transf || ''}
                  onChange={handleCobroChange}
                  className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none bg-white"
                >
                  <option value="">Seleccionar...</option>
                  <option value="1">APAP</option>
                  <option value="2">BANCO DE RESERVAS</option>
                  <option value="3">BANCO POPULAR</option>
                  <option value="4">BHD LEÓN</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-0.5">Ref. Transferencia</label>
                <input
                  type="text"
                  name="ref_transf"
                  value={cobroData.ref_transf}
                  onChange={handleCobroChange}
                  placeholder="Ej: TRF-2026-001"
                  className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-0.5">Tarjeta</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  name="tarjeta"
                  value={cobroData.tarjeta}
                  onChange={handleCobroChange}
                  className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none text-right font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-0.5">Tipo Tarjeta</label>
                <select
                  name="tipo_tarjeta"
                  value={cobroData.tipo_tarjeta || ''}
                  onChange={handleCobroChange}
                  className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none bg-white"
                >
                  <option value="">Seleccionar...</option>
                  <option value="1">Mastercard</option>
                  <option value="2">Visa</option>
                  <option value="3">American Express</option>
                  <option value="4">Amex</option>
                  <option value="5">Otra</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-0.5">Ref. Tarjeta / Voucher</label>
                <input
                  type="text"
                  name="ref_tarjeta"
                  value={cobroData.ref_tarjeta}
                  onChange={handleCobroChange}
                  placeholder="Ej: VOUCH-001"
                  className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none font-mono"
                />
              </div>
            </div>
          </div>

          {/* RETENCIONES */}
          <div className="bg-red-50 border border-red-200 rounded-xl p-4">
            <h3 className="text-sm font-bold text-red-800 mb-3 pb-1 border-b border-red-100">
              📋 Retenciones
            </h3>
            {esEdicion ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="bg-white rounded-lg p-3 border border-red-200">
                  <label className="block text-[11px] font-semibold text-red-700 uppercase mb-1">Retención ITBIS Aplicada</label>
                  <p className="text-lg font-bold text-red-800 font-mono">{formatMoney(cobroData.retencion_itbis)}</p>
                  <p className="text-[10px] text-gray-500 mt-1">ℹ️ No se puede modificar en edición</p>
                </div>
                <div className="bg-white rounded-lg p-3 border border-red-200">
                  <label className="block text-[11px] font-semibold text-red-700 uppercase mb-1">Retención ISR Aplicada</label>
                  <p className="text-lg font-bold text-red-800 font-mono">{formatMoney(cobroData.retencion_isr)}</p>
                  <p className="text-[10px] text-gray-500 mt-1">ℹ️ No se puede modificar en edición</p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-red-700 uppercase mb-0.5">Retención ITBIS</label>
                  <select
                    name="id_retencion_itbis"
                    value={cobroData.id_retencion_itbis ?? ''}
                    onChange={handleCobroChange}
                    className="w-full px-2 py-1.5 text-xs border border-red-200 bg-white rounded-lg focus:ring-1 focus:ring-red-500 outline-none"
                  >
                    <option value="">Sin retención</option>
                    {retencionesItbis.map(r => (
                      <option key={r.idretencion} value={r.idretencion}>
                        {r.nombre} ({(r.porcentaje * 100).toFixed(2)}%)
                      </option>
                    ))}
                  </select>
                  {cobroData.retencion_itbis > 0 && (
                    <p className="text-[10px] text-red-600 mt-1 font-mono">Monto: {formatMoney(cobroData.retencion_itbis)}</p>
                  )}
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-red-700 uppercase mb-0.5">Retención ISR</label>
                  <select
                    name="id_retencion_isr"
                    value={cobroData.id_retencion_isr ?? ''}
                    onChange={handleCobroChange}
                    className="w-full px-2 py-1.5 text-xs border border-red-200 bg-white rounded-lg focus:ring-1 focus:ring-red-500 outline-none"
                  >
                    <option value="">Sin retención</option>
                    {retencionesIsr.map(r => (
                      <option key={r.idretencion} value={r.idretencion}>
                        {r.nombre} ({(r.porcentaje * 100).toFixed(2)}%)
                      </option>
                    ))}
                  </select>
                  {cobroData.retencion_isr > 0 && (
                    <p className="text-[10px] text-red-600 mt-1 font-mono">Monto: {formatMoney(cobroData.retencion_isr)}</p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* RESUMEN */}
          <div className="bg-gradient-to-br from-blue-50 to-emerald-50 border border-blue-200 rounded-xl p-4">
            <h3 className="text-sm font-bold text-blue-800 mb-3 pb-1 border-b border-blue-200">
              📊 Resumen de Cobro
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              {tipoCobro === 'normal' && (
                <>
                  <div className="bg-white rounded-lg p-2 border border-gray-200">
                    <p className="text-[10px] text-gray-600 uppercase">Total Documentos</p>
                    <p className="text-lg font-bold text-gray-900 font-mono">{formatMoney(calculos.totalDocumentos)}</p>
                  </div>
                  <div className="bg-white rounded-lg p-2 border border-green-200">
                    <p className="text-[10px] text-gray-600 uppercase">Total Aplicado</p>
                    <p className="text-lg font-bold text-green-700 font-mono">{formatMoney(calculos.totalAplicado)}</p>
                  </div>
                </>
              )}
              <div className="bg-white rounded-lg p-2 border border-green-200">
                <p className="text-[10px] text-gray-600 uppercase">Métodos de Pago</p>
                <p className="text-lg font-bold text-green-700 font-mono">{formatMoney(calculos.totalMetodosPago)}</p>
              </div>
              <div className="bg-white rounded-lg p-2 border border-red-200">
                <p className="text-[10px] text-gray-600 uppercase">Retenciones</p>
                <p className="text-lg font-bold text-red-700 font-mono">{formatMoney(calculos.totalRetenciones)}</p>
              </div>
              <div className="bg-white rounded-lg p-2 border border-blue-200">
                <p className="text-[10px] text-gray-600 uppercase">Total Cobrado</p>
                <p className="text-lg font-bold text-blue-700 font-mono">{formatMoney(calculos.totalCobrado)}</p>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-blue-200 flex justify-end gap-6">
              {calculos.balance > 0 && (
                <div className="text-right">
                  <p className="text-[10px] text-red-600 uppercase font-bold">Balance Pendiente</p>
                  <p className="text-2xl font-bold text-red-600 font-mono">{formatMoney(calculos.balance)}</p>
                </div>
              )}
              {calculos.devuelta > 0 && (
                <div className="text-right">
                  <p className="text-[10px] text-emerald-600 uppercase font-bold">Devuelta / Cambio</p>
                  <p className="text-2xl font-bold text-emerald-600 font-mono">{formatMoney(calculos.devuelta)}</p>
                </div>
              )}
            </div>
          </div>

          {/* BOTONES */}
          <div className="bg-white rounded-xl shadow-md border border-emerald-100 p-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => navigate('/cobros')}
              className="px-4 py-2 text-xs font-medium text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2 text-xs font-bold text-white bg-orange-500 rounded-lg hover:bg-orange-600 disabled:opacity-50 shadow-sm flex items-center gap-2"
            >
              {loading ? 'Guardando...' : esEdicion ? 'Actualizar Cobro' : '💾 Guardar Cobro'}
            </button>
          </div>
        </form>

        <ClienteSelector
          isOpen={showClienteSelector}
          onClose={() => setShowClienteSelector(false)}
          onSelect={handleClienteSelect}
        />
      </div>
    </div>
  );
}