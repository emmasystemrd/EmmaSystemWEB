import client from './client';

export interface CompraListado {
  tipo?: string | null;
  estadoEcf?: string | null;
  idcompra: number;
  fecha: string;
  ncf: string;
  razon_Social: string;
  num_Documento: string;
  abreviatura: string;
  subtotal: number;
  itbis: number;
  total: number;
}

export interface CompraConsulta {
  encabezado: { NCF: string; Num_Documento: string; Fecha: string; Subtotal: number; ITBIS: number };
  detalles: { Descripcion: string; Medida: string; Cantidad: number; Precio_Compra: number; ITBIS: number; Importe: number }[];
}

export interface CompraEdicion {
  fecha: string;
  idproveedor: number;
  contado: boolean;
  tipo: string;
  ncf: string;
  idtermino: number;
  tipo_BS: number;
  tipo_ITBIS: number;
  descripcion: string;
  cta_Gasto: string;
  no_Factura: string;
  pais609: string;
  servicio609: string;
  detalle609: string;
  iddepartamento: number;
  idmoneda: number;
  tasa: number;
  monto_Servicios: number;
  monto_Bienes: number;
  monto_BS: number;
  itbiS_Servicios: number;
  itbiS_Bienes: number;
  itbiS_BS: number;
  descuento: number;
  propina_Legal: number;
  isc: number;
  otros_IMP: number;
  detalles: { iddetalle: number; idarticulo: number; nombre: string; medida: string; cantidad: number; precio_Compra: number; p_Itbis: number }[];
}
export interface CompraImpresion {
  encabezado: CompraConsulta['encabezado'] & {
    Razon_Social: string; num_documento: string; Direccion: string; Contado: string;
    Termino: string; Abreviatura: string; Descripcion: string; Descuento: number;
    Total: number; Propina_Legal?: number; ISC?: number; Otros_IMP?: number;
  };
  detalles: CompraConsulta['detalles'];
  empresa: { nombre: string; rnc: string; direccion: string; telefono: string; logo?: string };
  urlTimbre?: string;
}

export interface CompraRetencion {
  idretencion: number;
  nombre: string;
  porcentaje: number;
}

export interface CompraOpcionesPago {
  retencionesItbis: CompraRetencion[];
  retencionesIsr: CompraRetencion[];
  bancos: { idcuenta: number; cuenta: string; idmoneda: number }[];
  anticipos: { idavance: number; codigo: string; balance_Pendiente: number }[];
}

export interface CompraCatalogosExterior {
  paises: { codigo: string; nombre: string }[];
  servicios: { codigo: string; nombre: string }[];
  detalles: { codigo: string; nombre: string; servicio: string }[];
}

export interface CompraEstadoEcf {
  ncf: string;
  estadoEcf: string | null;
  puedeActualizar: boolean;
  puedeEnviar?: boolean;
  message?: string | null;
}

export interface CompraPagina { registros: CompraListado[]; total: number; pagina: number }

export const compraApi = {
  preverSecuencia: (tipo: string, fecha: string, signal: AbortSignal) => client.get<{ ncf: string }>("/compra/secuencia", { params: { tipo, fecha }, signal }),
  buscarListado: (params: { campo: string; texto: string; desde: string; hasta: string; pagina: number; porPagina: number }, signal: AbortSignal) =>
    client.get<CompraPagina>('/compra/listado', {
      params: { ...params, desde: params.desde || undefined, hasta: params.hasta || undefined }, signal,
    }),

  estadoEcf: (id: number, signal: AbortSignal) => client.get<CompraEstadoEcf>('/compra/' + id + '/estado-ecf', { signal }),
  enviarEcf: (id: number) => client.post<CompraEstadoEcf>("/compra/" + id + "/enviar-ecf"),
  sincronizarEcf: (id: number) => client.post<CompraEstadoEcf>('/compra/' + id + '/sincronizar-ecf'),


  catalogos609: (signal: AbortSignal) => client.get<CompraCatalogosExterior>('/compra/catalogos-609', { signal }),
  opcionesPago: (proveedor: number, moneda: number, metodo: number, signal: AbortSignal) =>
    client.get<CompraOpcionesPago>('/compra/opciones-pago', { params: { proveedor, moneda, metodo }, signal }),
  impresion: (id: number, signal: AbortSignal) => client.get<CompraImpresion>(`/compra/${id}/impresion`, { signal }),
  cargarEdicion: (id: number, signal: AbortSignal) => client.get<CompraEdicion>(`/compra/${id}/edicion`, { signal }),
  editar: (id: number, compra: Record<string, unknown>) => client.put(`/compra/${id}`, compra),
  consultar: (id: number, signal?: AbortSignal) => client.get<CompraConsulta>(`/compra/${id}`, { signal }),
  registrar: (compra: Record<string, unknown>) => client.post<{ idcompra: number }>('/compra', compra),
  anular: (id: number) => client.delete(`/compra/${id}`),
  listar: (signal?: AbortSignal) => client.get<CompraListado[]>('/compra', { signal }),
};