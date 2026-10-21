import apiClient from './client';

// DTO para Nota de Débito/Crédito
export interface NotaDto {
  idnota: number;
  codigo: string;
  fecha: string;
  tipo: 'D' | 'C'; // D = Débito, C = Crédito
  proveedor_id: number;
  proveedor_razon_social: string;
  proveedor_num_documento: string;
  tipo_comprobante_original: string;
  num_comprobante_original: string;
  motivo: string;
  monto: number;
  itbis: number;
  total: number;
  estado: string;
  fecha_emision?: string;
  observaciones?: string;
  usuario_id: number;
}

export interface NotaSaveDto {
  codigo?: string;
  fecha: string;
  tipo: 'D' | 'C';
  proveedor_id: number;
  tipo_comprobante_original: string;
  num_comprobante_original: string;
  motivo: string;
  monto: number;
  observaciones?: string;
}

// API Services para Notas de Débito/Crédito
export const notaApi = {
  // Listar todas las notas
  getAll: () => apiClient.get<NotaDto[]>('/nota'),

  // Obtener nota por ID
  getById: (id: number) => apiClient.get<NotaDto>(`/nota/${id}`),

  // Crear nueva nota
  create: (data: NotaSaveDto) => apiClient.post<{ message: string; idNota: number }>('/nota', data),

  // Actualizar nota
  update: (id: number, data: NotaSaveDto) =>
    apiClient.put(`/nota/${id}`, data),

  // Eliminar nota
  delete: (id: number) => apiClient.delete(`/nota/${id}`),
};