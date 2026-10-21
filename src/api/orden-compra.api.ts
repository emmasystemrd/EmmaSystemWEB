import apiClient from './client';

// DTO para Orden de Compra
export interface OrdenCompraDto {
  idordencompra: number;
  codigo: string;
  fecha: string;
  proveedor_id: number;
  proveedor_razon_social: string;
  proveedor_tipo_documento: string;
  proveedor_num_documento: string;
  subtotal: number;
  descuento: number;
  itbis: number;
  total: number;
  estado: string;
  observaciones?: string;
  fecha_entrega?: string;
  condiciones_pago?: string;
  usuario_id: number;
}

export interface OrdenCompraSaveDto {
  codigo?: string;
  fecha: string;
  proveedor_id: number;
  observaciones?: string;
  fecha_entrega?: string;
  condiciones_pago?: string;
}

// DTO para Orden de Compra - Detalle
export interface OrdenCompraDetalleDto {
  idordencompra_detalle: number;
  idordencompra: number;
  idarticulo: number;
  codigo_barras?: string;
  nombre: string;
  cantidad: number;
  precio_unitario: number;
  descuento: number;
  itbis: number;
  subtotal: number;
}

export interface OrdenCompraDetalleSaveDto {
  idarticulo: number;
  codigo_barras?: string;
  cantidad: number;
  precio_unitario: number;
  descuento?: number;
}

// API Services para Órdenes de Compra
export const ordenCompraApi = {
  // Listar todas las órdenes de compra
  getAll: () => apiClient.get<OrdenCompraDto[]>('/orden-compra'),

  // Obtener orden por ID
  getById: (id: number) => apiClient.get<OrdenCompraDto>(`/orden-compra/${id}`),

  // Crear nueva orden de compra
  create: (data: OrdenCompraSaveDto) => apiClient.post<{ message: string; idOrdenCompra: number }>('/orden-compra', data),

  // Actualizar orden de compra
  update: (id: number, data: OrdenCompraSaveDto) =>
    apiClient.put(`/orden-compra/${id}`, data),

  // Eliminar orden de compra
  delete: (id: number) => apiClient.delete(`/orden-compra/${id}`),

  // Obtener detalles de una orden
  getDetalles: (idOrdenCompra: number) =>
    apiClient.get<OrdenCompraDetalleDto[]>(`/orden-compra/${idOrdenCompra}/detalles`),

  // Agregar detalle a orden
  addDetalle: (idOrdenCompra: number, dto: OrdenCompraDetalleSaveDto) =>
    apiClient.post<{ message: string }>(
      `/orden-compra/${idOrdenCompra}/detalles`,
      dto
    ),

  // Eliminar detalle
  deleteDetalle: (idOrdenCompra: number, idDetalle: number) =>
    apiClient.delete(`/orden-compra/${idOrdenCompra}/detalles/${idDetalle}`),
};