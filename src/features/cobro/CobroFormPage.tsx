import { useState, useEffect, useMemo, type FormEvent, type ChangeEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { cobroApi, type CobroSaveDto, type DetalleCobroSaveDto, type DetalleCobroDto, type AvanceClienteSaveDto, type CobroCuotaLinea } from '../../api/cobro.api';
import { ventaApi } from '../../api/venta.api';
import { clienteApi, type ClienteDto, type RetencionDto } from '../../api/cliente.api';
import ClienteSelector from '../../components/ClienteSelector';
import { useAuthStore } from '../../store/authStore';
import CuentaTransferenciaSelect from '../../components/CuentaTransferenciaSelect';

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

type TipoCobroMode = 'normal' | 'avance' | 'cuota';

export default function CobroFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const ventaInicial = Number(params.get('ventaId') ?? 0);
  const avanceInicial = Number(params.get('avanceId') ?? 0);
  const aplicandoAvance = Number.isSafeInteger(avanceInicial) && avanceInicial > 0 && !id;
  const idEmpresa = useAuthStore(state => state.user?.idempresa ?? 1);
  const esEdicion = !!id;

  // ═══ Estados principales ═══
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0]);
  const [tipoCobro, setTipoCobro] = useState<TipoCobroMode>('normal');
  const [clienteSeleccionado, setClienteSeleccionado] = useState<(Pick<ClienteDto, 'idcliente' | 'razon_Social'> & Partial<Pick<ClienteDto, 'codigo' | 'nombre_Comercial'>>) | null>(null);
  const [showClienteSelector, setShowClienteSelector] = useState(false);
  const [documentoInicial, setDocumentoInicial] = useState<number | null>(null);
  const [cargandoVentaInicial, setCargandoVentaInicial] = useState(false);
  const [facturasCuota, setFacturasCuota] = useState<{ idventa1: number; texto: string }[]>([]);
  const [idVentaCuota, setIdVentaCuota] = useState(0);
  const [lineasCuota, setLineasCuota] = useState<CobroCuotaLinea[]>([]);
  const idClienteCuota = clienteSeleccionado?.idcliente;


  // ═══ Estados del cobro ═══
  const [cobroData, setCobroData] = useState<CobroFormState>(initialCobroState);
  const [documentosPendientes, setDocumentosPendientes] = useState<DetalleCobroDto[]>([]);
  const [preferirPesos, setPreferirPesos] = useState(false);
  const [monedaCuentaTransferencia, setMonedaCuentaTransferencia] = useState<number | null>(null);
  const [tasaCobro, setTasaCobro] = useState('');
  const documentosMarcados = documentosPendientes.filter(d => d.seleccionar);
  const monedasSeleccionadas = new Set(documentosMarcados.map(d => d.idmoneda ?? 1));
  const idMonedaDocumento = monedasSeleccionadas.values().next().value ?? 1;
  const codigoDivisa = documentosMarcados.find(d => (d.idmoneda ?? 1) === idMonedaDocumento)?.moneda
    || `Moneda ${idMonedaDocumento}`;
  const cobroEnDivisa = tipoCobro === 'normal' && monedasSeleccionadas.size === 1 && idMonedaDocumento > 1;
  const usaMonedaDeCuenta = cobroEnDivisa && cobroData.transferencia > 0 &&
    !!cobroData.banco_transf && monedaCuentaTransferencia !== null;
  const recibirPesos = usaMonedaDeCuenta ? monedaCuentaTransferencia === 1 : preferirPesos;
  const etiquetaMonedaCobro = cobroEnDivisa && !recibirPesos ? codigoDivisa : 'DOP';
  const etiquetaTransferencia = cobroEnDivisa && cobroData.banco_transf && monedaCuentaTransferencia !== null
    ? (monedaCuentaTransferencia === 1 ? 'DOP' : codigoDivisa)
    : etiquetaMonedaCobro;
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

  useEffect(() => {
    if (esEdicion || !Number.isSafeInteger(ventaInicial) || ventaInicial <= 0) return;
    let vigente = true;
    setCargandoVentaInicial(true);
    setError('');

    const cargarVenta = async () => {
      try {
        const { data: venta } = await ventaApi.getById(idEmpresa, ventaInicial);
        if (!vigente) return;
        const { data: idDocumento } = await cobroApi.getIdDocumento('Venta', venta.ncf);
        if (!vigente) return;
        if (idDocumento <= 0 || !venta.idcliente)
          throw new Error('Documento de la venta no disponible.');
        setDocumentoInicial(idDocumento);
        setClienteSeleccionado({ idcliente: venta.idcliente, razon_Social: venta.nombre_Cliente });
      } catch {
        if (vigente) setError('No se encontró el documento pendiente de la venta.');
      } finally {
        if (vigente) setCargandoVentaInicial(false);
      }
    };

    void cargarVenta();
    return () => { vigente = false; };
  }, [esEdicion, idEmpresa, ventaInicial]);

  useEffect(() => {
    if (!aplicandoAvance) return;
    let vigente = true;
    setCargandoVentaInicial(true);
    void cobroApi.getById(avanceInicial)
      .then(({ data }) => {
        if (!vigente) return;
        if (!data.esAvance || !data.idcliente) {
          setError('El avance seleccionado no está disponible.');
          return;
        }
        setCodigoOriginal(data.codigo || '');
        setClienteSeleccionado({ idcliente: data.idcliente, razon_Social: data.razon_Social });
      })
      .catch(() => { if (vigente) setError('No se pudo consultar el avance.'); })
      .finally(() => { if (vigente) setCargandoVentaInicial(false); });
    return () => { vigente = false; };
  }, [aplicandoAvance, avanceInicial]);

  // ═══ Cargar documentos pendientes cuando cambia el cliente ═══
  useEffect(() => {
    if (esEdicion) return;
    if (!clienteSeleccionado || tipoCobro !== 'normal') {
      setDocumentosPendientes([]);
      return;
    }

    let vigente = true;
    const cargarDocumentos = async () => {
      try {
        const { data } = await cobroApi.getDetalles(0, clienteSeleccionado.idcliente, fecha);
        if (!vigente) return;
        if (documentoInicial === null) {
          setDocumentosPendientes(aplicandoAvance
            ? data.filter(d => (d.idmoneda ?? 1) === 1 && d.saldo > 0)
                .map(d => ({ ...d, seleccionar: false, pago: 0 }))
            : data);
          return;
        }

        const facturaPendiente = data.some(d => d.iddocumento === documentoInicial && d.saldo > 0);
        if (!facturaPendiente) setError('La factura seleccionada no tiene saldo pendiente a la fecha indicada.');
        setDocumentosPendientes(data.map(d => {
          const seleccionar = d.iddocumento === documentoInicial && d.saldo > 0 && !d.monedaInconsistente;
          return { ...d, seleccionar, pago: seleccionar ? d.saldo : 0 };
        }));
      } catch {
        if (!vigente) return;
        setError('No se pudieron cargar los documentos pendientes.');
        setDocumentosPendientes([]);
      }
    };
    void cargarDocumentos();
    return () => { vigente = false; };
  }, [clienteSeleccionado, fecha, tipoCobro, esEdicion, documentoInicial, aplicandoAvance]);

  useEffect(() => {
    setFacturasCuota([]);
    setIdVentaCuota(0);
    if (tipoCobro !== 'cuota' || !idClienteCuota) return;
    let vigente = true;
    void cobroApi.listarFacturasCuota(idClienteCuota)
      .then(({ data }) => { if (vigente) setFacturasCuota(data); })
      .catch(() => { if (vigente) setError('No se pudieron consultar las facturas con cuotas pendientes.'); });
    return () => { vigente = false; };
  }, [idClienteCuota, tipoCobro]);

  useEffect(() => {
    setLineasCuota([]);
    if (tipoCobro !== 'cuota' || !idClienteCuota || !idVentaCuota || !fecha) return;
    let vigente = true;
    setError('');
    void cobroApi.consultarCuota(idVentaCuota, idClienteCuota, fecha)
      .then(({ data }) => {
        if (!vigente) return;
        setLineasCuota(data);
        if (!data.length) setError('La factura no tiene una cuota disponible en pesos.');
      })
      .catch(() => { if (vigente) setError('No se pudo consultar la cuota.'); });
    return () => { vigente = false; };
  }, [idClienteCuota, idVentaCuota, fecha, tipoCobro]);

  // ═══ Cargar cobro si es edición ═══
  useEffect(() => {
    if (!esEdicion || !id) return;
    let vigente = true;

    const cargarCobro = async () => {
      setLoading(true);
      setError('');
      setDocumentosPendientes([]);
      try {
        const response = await cobroApi.getById(parseInt(id));
        if (!vigente) return;
        const data = response.data;
        const fechaCobro = data.fecha?.split('T')[0] ?? '';

        setFecha(fechaCobro);
        setCodigoOriginal(data.codigo || '');
        setTipoCobro(data.esAvance ? 'avance' : 'normal');
        
        setClienteSeleccionado(data.idcliente > 0
          ? { idcliente: data.idcliente, razon_Social: data.razon_Social }
          : null);
        setPreferirPesos((data.idmoneda ?? 1) === 1);
        setTasaCobro(data.tasa == null ? '' : String(data.tasa));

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

        const aplicadas: DetalleCobroDto[] = data.detalles ?? [];
        setDocumentosPendientes(aplicadas);
        if (data.esAvance || !data.idcliente || !fechaCobro) return;

        try {
          const { data: pendientes } = await cobroApi.getDetalles(Number(id), data.idcliente, fechaCobro);
          if (!vigente) return;

          const idsAplicados = new Set(aplicadas.map(documento => documento.iddocumento));
          const nuevas = pendientes
            .filter(documento => documento.saldo > 0 && !idsAplicados.has(documento.iddocumento))
            .map(documento => ({ ...documento, seleccionar: false, pago: 0 }));
          setDocumentosPendientes([...aplicadas, ...nuevas]);
        } catch {
          if (vigente) setError('Se cargaron las facturas aplicadas, pero no se pudieron consultar las pendientes.');
        }
      } catch (err: any) {
        if (vigente) setError(err.response?.data?.message || 'Error al cargar el cobro');
      } finally {
        if (vigente) setLoading(false);
      }
    };
    void cargarCobro();
    return () => { vigente = false; };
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
    const aplicadoEquivalente = totalAplicado * (recibirPesos ? Number(tasaCobro) : 1);
    const diferencia = cobroEnDivisa ? aplicadoEquivalente - totalMetodosPago : totalDocumentos - totalCobrado;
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
  }, [documentosPendientes, cobroData, cobroEnDivisa, recibirPesos, tasaCobro]);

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

    if (name === 'num_ck' || name === 'ref_transf' || name === 'ref_tarjeta') {
      setCobroData(prev => ({ ...prev, [name]: value }));
      return;
    }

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
    setDocumentoInicial(null);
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
  const formatDivisa = (v: number) =>
    `${codigoDivisa} ${v.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const formatDocumento = cobroEnDivisa ? formatDivisa : formatMoney;
  const formatRecibido = cobroEnDivisa && !recibirPesos ? formatDivisa : formatMoney;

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
    if (aplicandoAvance) {
      const facturas = documentosPendientes.filter(d => d.seleccionar);
      if (facturas.length !== 1) {
        setError('Seleccione una sola factura para aplicar el avance completo.');
        return;
      }
      if (!window.confirm(`¿Aplicar el avance completo ${codigoOriginal} a ${facturas[0].detalle}?`)) return;
      setLoading(true);
      setError('');
      try {
        await cobroApi.aplicarAvance(avanceInicial, facturas[0].iddocumento);
        navigate('/clientes/cobros', { replace: true });
      } catch (err) {
        const respuesta = err as { response?: { data?: { message?: string } } };
        setError(respuesta.response?.data?.message || 'No se pudo aplicar el avance.');
      } finally {
        setLoading(false);
      }
      return;
    }
    if ((tipoCobro === 'cuota' ? calculos.totalMetodosPago : calculos.totalCobrado) === 0) return alert('⚠️ Registra al menos un método de pago o retención');

    if (tipoCobro === 'normal') {
      const documentosSeleccionados = documentosPendientes.filter(d => d.seleccionar && d.pago > 0);
      if (documentosSeleccionados.some(d => d.monedaInconsistente))
        return alert('La moneda de la cuenta por cobrar no coincide con la venta.');
      if (monedasSeleccionadas.size > 1) return alert('Selecciona documentos de una sola moneda.');
      if (cobroEnDivisa) {
        const tasa = Number(tasaCobro);
        if (esEdicion) return alert('La edición de cobros en divisa requiere conservar el recibo original.');
        if (!Number.isFinite(tasa) || tasa <= 0) return alert('Indica la tasa de cambio del cobro.');
        if (!recibirPesos && cobroData.efectivo > 0) return alert('Usa cheque, transferencia o tarjeta para recibir divisas.');
        if (calculos.totalRetenciones !== 0) return alert('El cobro en divisa con retenciones queda pendiente.');
        const esperado = Math.round(calculos.totalAplicado * (recibirPesos ? tasa : 1) * 100) / 100;
        if (Math.round(calculos.totalMetodosPago * 100) !== Math.round(esperado * 100))
          return alert('El dinero recibido debe coincidir con el monto aplicado a la tasa indicada.');
      }
      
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
      if (!cobroEnDivisa && diferencia > 0.01 && calculos.devuelta === 0 && calculos.balance === 0) {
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

      if (tipoCobro === 'cuota') {
        if (lineasCuota.length === 0) {
          setError('Seleccione una factura con cuota pendiente.');
          return;
        }
        const montos = new Map<number, number>();
        for (const linea of lineasCuota) {
          const centavos = Math.round(linea.monto * 100);
          montos.set(linea.iddocumento, (montos.get(linea.iddocumento) ?? 0) + centavos);
        }
        const total = Array.from(montos.values()).reduce((suma, monto) => suma + monto, 0);
        const noEfectivo = Math.round(cobroData.cheque * 100) +
          Math.round(cobroData.transferencia * 100) + Math.round(cobroData.tarjeta * 100);
        const recibido = Math.round(cobroData.efectivo * 100) + noEfectivo;
        if (recibido < total || noEfectivo > total) {
          setError('El pago debe cubrir la cuota y solo el efectivo puede generar devuelta.');
          return;
        }

        await cobroApi.create({
          codigo: codigoCobro,
          no_Cuota: lineasCuota[0].no_Cuota,
          fecha,
          idcliente: clienteSeleccionado.idcliente,
          balance: total / 100,
          descuento: 0,
          retencion_ITBIS: 0,
          retencion_ISR: 0,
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
          devuelta: (recibido - total) / 100,
          detalles: Array.from(montos, ([iddocumento, centavos]) => ({
            iddetalle: 0, iddocumento, balance: centavos / 100,
            p_descuento: 0, descuento: 0, idretencion_ITBIS: 0, idretencion_ISR: 0,
            p_isr: 0, p_itr: 0, isr: 0, itr: 0, interes: 0, cargos: 0, monto: centavos / 100,
          })),
        });
      } else if (tipoCobro === 'avance') {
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
          devuelta: cobroEnDivisa ? 0 : calculos.devuelta,
          ...(cobroEnDivisa ? { idmoneda: recibirPesos ? 1 : idMonedaDocumento, tasa: Number(tasaCobro) } : {}),
          detalles: detallesCobro,
        };

        if (esEdicion && id) {
          await cobroApi.update(parseInt(id), cobroPayload);
        } else {
          await cobroApi.create(cobroPayload);
        }
        setSuccess('✅ Cobro registrado correctamente');
      }

      navigate('/clientes/cobros', { replace: true });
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
                {aplicandoAvance ? `Aplicar avance ${codigoOriginal}` : esEdicion ? '✏️ Editar Cobro' : '➕ Nuevo Cobro'}
              </h1>
              <p className="text-emerald-100 text-xs">Registra un cobro o avance de cliente</p>
            </div>
            <button
              onClick={() => navigate('/clientes/cobros')}
              className="px-3 py-1.5 text-xs bg-white text-emerald-700 rounded-lg hover:bg-emerald-50"
            >
              ← Volver
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {tipoCobro === 'normal' && !cobroEnDivisa && (
            <p className="rounded border bg-white px-3 py-2 text-sm">
              Moneda del cobro: {monedasSeleccionadas.size > 1 ? 'selecciona documentos de una sola moneda'
                : documentosMarcados.length === 0 ? 'selecciona una factura' : 'DOP'}
            </p>
          )}
          {cobroEnDivisa && (
            <fieldset className="flex flex-wrap gap-3 rounded border bg-white p-3 text-sm">
              <legend>Moneda del cobro</legend>
              <label>
                Recibir en
                <select className="ml-2 rounded border p-1" value={recibirPesos ? 'DOP' : 'documento'}
                  disabled={usaMonedaDeCuenta}
                  onChange={e => setPreferirPesos(e.target.value === 'DOP')}>
                  <option value="documento">{codigoDivisa} · Moneda de la factura</option>
                  <option value="DOP">Pesos dominicanos</option>
                </select>
              </label>
              <label>
                Tasa (DOP por unidad)
                <input className="ml-2 rounded border p-1" type="number" min="0.00000001" step="0.00000001"
                  required value={tasaCobro} onChange={e => setTasaCobro(e.target.value)} />
              </label>
              <p className="self-end">
                El monto a aplicar se introduce en {codigoDivisa}.
                {usaMonedaDeCuenta && ` La transferencia se registra en ${etiquetaMonedaCobro}, según la cuenta elegida.`}
              </p>
            </fieldset>
          )}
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
                  disabled={aplicandoAvance}
                  onChange={(e) => setFecha(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-0.5">
                  Cliente <span className="text-red-500">*</span>
                  {clienteSeleccionado && !esEdicion && !aplicandoAvance && (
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
                        ? [clienteSeleccionado.codigo, clienteSeleccionado.razon_Social || clienteSeleccionado.nombre_Comercial || `Cliente #${clienteSeleccionado.idcliente}`].filter(Boolean).join(' - ')
                        : ''
                    }
                    readOnly
                    placeholder="Haga clic en 🔍 para buscar cliente"
                    className="flex-1 min-w-0 px-2 py-1.5 text-xs border border-gray-200 rounded-lg bg-gray-50 cursor-pointer"
                    onClick={() => !esEdicion && !aplicandoAvance && setShowClienteSelector(true)}
                  />
                  <button
                    type="button"
                    disabled={esEdicion || aplicandoAvance}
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
                  disabled={esEdicion || aplicandoAvance}
                  className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 bg-white disabled:bg-gray-100"
                >
                  <option value="normal">💰 Cobro Normal (Aplicar a Facturas)</option>
                  {!esEdicion && <option value="cuota">Cobro por cuota</option>}
                  <option value="avance">⏳ Avance de Cliente (Sin Factura)</option>
                </select>
              </div>
            </div>
          </div>

          {tipoCobro === 'cuota' && (
            <section className="rounded-xl bg-white p-4 shadow-md">
              <label className="block text-sm font-semibold">
                Factura con cuota pendiente
                <select className="ml-2 rounded border p-2" value={idVentaCuota}
                  disabled={!idClienteCuota || loading}
                  onChange={event => {
                    setLineasCuota([]);
                    setIdVentaCuota(Number(event.target.value));
                  }}>
                  <option value={0}>Seleccione una factura</option>
                  {facturasCuota.map(factura => (
                    <option key={factura.idventa1} value={factura.idventa1}>{factura.texto}</option>
                  ))}
                </select>
              </label>
              {lineasCuota.length > 0 && (
                <div className="mt-3 text-sm">
                  <p className="font-semibold">Cuota {lineasCuota[0].no_Cuota}</p>
                  <ul>
                    {lineasCuota.map((linea, indice) => (
                      <li key={`${linea.iddocumento}-${indice}`}>
                        {linea.descripcion} · {formatMoney(linea.monto)}
                      </li>
                    ))}
                  </ul>
                  <p className="font-semibold">Total {formatMoney(lineasCuota.reduce((total, linea) => total + linea.monto, 0))}</p>
                </div>
              )}
            </section>
          )}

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
                            disabled={aplicandoAvance}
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
                        <tr key={doc.iddocumento} className={doc.seleccionar ? 'bg-green-50' : ''}>
                          <td className="px-2 py-2">
                            <input
                              type="checkbox"
                              checked={doc.seleccionar}
                              disabled={doc.monedaInconsistente}
                              onChange={(e) => {
                                if (aplicandoAvance) {
                                  const checked = e.target.checked;
                                  setDocumentosPendientes(filas => filas.map((fila, index) => ({
                                    ...fila, seleccionar: checked && index === idx,
                                  })));
                                } else {
                                  handleDocumentoChange(idx, 'seleccionar', e.target.checked);
                                }
                              }}
                            />
                          </td>
                          <td className="px-2 py-2 font-mono font-bold text-emerald-700">{doc.detalle}</td>
                          <td className="px-2 py-2 text-gray-600">{new Date(doc.fecha).toLocaleDateString()}</td>
                          <td className="px-2 py-2 text-right font-mono text-red-600">
                            {doc.monedaInconsistente ? 'Revisar moneda de la cuenta por cobrar'
                              : (doc.idmoneda ?? 1) > 1
                                ? `${doc.moneda || `Moneda ${doc.idmoneda}`} ${doc.saldo.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                                : formatMoney(doc.saldo)}
                          </td>
                          <td className="px-2 py-2 text-right">
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              max={doc.saldo}
                              value={doc.pago}
                              disabled={aplicandoAvance || !doc.seleccionar}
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
                        <td className="px-2 py-2 text-right font-mono text-blue-700">{formatDocumento(calculos.totalAplicado)}</td>
                        <td></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          )}

          {!aplicandoAvance && (
            <>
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
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-0.5">Transferencia ({etiquetaTransferencia})</label>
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
              <CuentaTransferenciaSelect
                value={cobroData.banco_transf}
                onChange={handleCobroChange}
                monedaCobro={cobroEnDivisa ? idMonedaDocumento : 1}
                onMonedaCuentaChange={setMonedaCuentaTransferencia}
                requerida={cobroData.transferencia > 0}
              />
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
          {tipoCobro !== 'cuota' && <div className="bg-red-50 border border-red-200 rounded-xl p-4">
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
          </div>}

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
                    <p className="text-lg font-bold text-gray-900 font-mono">{formatDocumento(calculos.totalDocumentos)}</p>
                  </div>
                  <div className="bg-white rounded-lg p-2 border border-green-200">
                    <p className="text-[10px] text-gray-600 uppercase">Total Aplicado</p>
                    <p className="text-lg font-bold text-green-700 font-mono">{formatDocumento(calculos.totalAplicado)}</p>
                  </div>
                </>
              )}
              <div className="bg-white rounded-lg p-2 border border-green-200">
                <p className="text-[10px] text-gray-600 uppercase">Métodos de Pago</p>
                <p className="text-lg font-bold text-green-700 font-mono">{formatRecibido(calculos.totalMetodosPago)}</p>
              </div>
              <div className="bg-white rounded-lg p-2 border border-red-200">
                <p className="text-[10px] text-gray-600 uppercase">Retenciones</p>
                <p className="text-lg font-bold text-red-700 font-mono">{formatMoney(calculos.totalRetenciones)}</p>
              </div>
              <div className="bg-white rounded-lg p-2 border border-blue-200">
                <p className="text-[10px] text-gray-600 uppercase">Total Cobrado</p>
                <p className="text-lg font-bold text-blue-700 font-mono">{formatRecibido(calculos.totalCobrado)}</p>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-blue-200 flex justify-end gap-6">
              {calculos.balance > 0 && (
                <div className="text-right">
                  <p className="text-[10px] text-red-600 uppercase font-bold">Balance Pendiente</p>
                  <p className="text-2xl font-bold text-red-600 font-mono">{formatRecibido(calculos.balance)}</p>
                </div>
              )}
              {calculos.devuelta > 0 && (
                <div className="text-right">
                  <p className="text-[10px] text-emerald-600 uppercase font-bold">Devuelta / Cambio</p>
                  <p className="text-2xl font-bold text-emerald-600 font-mono">{formatRecibido(calculos.devuelta)}</p>
                </div>
              )}
            </div>
          </div>

            </>
          )}

          {/* BOTONES */}
          <div className="bg-white rounded-xl shadow-md border border-emerald-100 p-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => navigate('/clientes/cobros')}
              className="px-4 py-2 text-xs font-medium text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading || cargandoVentaInicial || (tipoCobro === 'cuota' && lineasCuota.length === 0)}
              className="px-6 py-2 text-xs font-bold text-white bg-orange-500 rounded-lg hover:bg-orange-600 disabled:opacity-50 shadow-sm flex items-center gap-2"
            >
              {loading ? 'Guardando...' : aplicandoAvance ? 'Aplicar avance' : esEdicion ? 'Actualizar Cobro' : '💾 Guardar Cobro'}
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