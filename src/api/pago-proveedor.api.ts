import apiClient from './client';

// DTO para Pago a Proveedor
export interface PagoProveedorDto {
  idpagoproveedor: number;
  codigo: string;
  fecha: string;
  proveedor_id: number;
  proveedor_razon_social: string;
  proveedor_num_documento: string;
  monto: number;
  moneda: string;
  tipo_pago: string;
  num_transferencia?: string;
  num_cheque?: string;
  banco?: string;
  referencia?: string;
  observaciones?: string;
  usuario_id: number;
}

export interface PagoProveedorSaveDto {
  codigo?: string;
  fecha: string;
  proveedor_id: number;
  monto: number;
  tipo_pago: string;
  num_transferencia?: string;
  num_cheque?: string;
  banco?: string;
  referencia?: string;
  observaciones?: string;
}

// API Services para Pagos a Proveedores
export const pagoProveedorApi = {
  // Listar todos los pagos a proveedores
  getAll: () => apiClient.get<PagoProveedorDto[]>('/pago-proveedor'),

  // Obtener pago por ID
  getById: (id: number) => apiClient.get<PagoProveedorDto>(`/pago-proveedor/${id}`),

  // Crear nuevo pago
  create: (data: PagoProveedorSaveDto) =>
    apiClient.post<{ message: string; idPagoProveedor: number }>('/pago-proveedor', data),

  // Actualizar pago
  update: (id: number, data: PagoProveedorSaveDto) =>
    apiClient.put(`/pago-proveedor/${id}`, data),

  // Eliminar pago
  delete: (id: number) => apiClient.delete(`/pago-proveedor/${id}`),
};