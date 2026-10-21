import apiClient from './client';

// DTO para Compra (registro de compra/ingreso)
export interface CompraDto {
  idcompra: number;
  codigo: string;
  fecha: string;
  proveedor_id: number;
  proveedor_razon_social: string;
  proveedor_num_documento: string;
  tipo_comprobante: string;
  num_comprobante: string;
  subtotal: number;
  descuento: number;
  itbis: number;
  total: number;
  estado: string;
  fecha_contabilizacion?: string;
  observaciones?: string;
  usuario_id: number;
  detalles?: CompraDetalleDto[];
}

export interface CompraDetalleDto {
  idcompra_detalle: number;
  idcompra: number;
  idarticulo: number;
  codigo_barras?: string;
  nombre: string;
  medida?: string;
  cantidad: number;
  precio_unitario: number;
  descuento: number;
  itbis: number;
  subtotal: number;
}

export interface CompraSaveDto {
  codigo?: string;
  fecha: string;
  proveedor_id: number;
  tipo_comprobante: string;
  num_comprobante: string;
  observaciones?: string;
  fecha_contabilizacion?: string;
}

// API Services para Compras
export const compraApi = {
  // Listar todas las compras
  getAll: () => apiClient.get<CompraDto[]>('/compra'),

  // Obtener compra por ID
  getById: (id: number) => apiClient.get<CompraDto>(`/compra/${id}`),

  // Crear nueva compra
  create: (data: CompraSaveDto) => apiClient.post<{ message: string; idCompra: number }>('/compra', data),

  // Actualizar compra
  update: (id: number, data: CompraSaveDto) =>
    apiClient.put(`/compra/${id}`, data),

  // Eliminar compra
  delete: (id: number) => apiClient.delete(`/compra/${id}`),

  // Obtener detalles de una compra
  getDetalles: (idCompra: number) =>
    apiClient.get<CompraDetalleDto[]>(`/compra/${idCompra}/detalles`),

  // Agregar detalle a compra
  addDetalle: (idCompra: number, dto: CompraDetalleDto) =>
    apiClient.post<{ message: string }>(
      `/compra/${idCompra}/detalles`,
      dto
    ),

  // Eliminar detalle
  deleteDetalle: (idCompra: number, idDetalle: number) =>
    apiClient.delete(`/compra/${idCompra}/detalles/${idDetalle}`),
};