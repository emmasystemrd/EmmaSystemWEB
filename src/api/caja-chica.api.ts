import apiClient from './client';

// DTO para Caja Chica
export interface CajaChicaDto {
  idcajachica: number;
  codigo: string;
  fecha: string;
  concepto: string;
  ingreso: number;
  egreso?: number;
  saldo_anterior: number;
  saldo_nuevo: number;
  descripcion?: string;
  usuario_id: number;
  estado: string;
}

export interface CajaChicaSaveDto {
  codigo?: string;
  fecha: string;
  concepto: string;
  ingreso: number;
  egreso?: number;
  saldo_anterior: number;
  descripcion?: string;
}

// API Services para Caja Chica
export const cajaChicaApi = {
  // Listar todas las cajas chicas
  getAll: () => apiClient.get<CajaChicaDto[]>('/caja-chica'),

  // Obtener caja chica por ID
  getById: (id: number) => apiClient.get<CajaChicaDto>('/caja-chica/' + id),

  // Crear nueva caja chica
  create: (data: CajaChicaSaveDto) =>
    apiClient.post<{ message: string; idCajaChica: number }>('/caja-chica', data),

  // Actualizar caja chica
  update: (id: number, data: CajaChicaSaveDto) =>
    apiClient.put(`/caja-chica/${id}`, data),

  // Eliminar caja chica
  delete: (id: number) => apiClient.delete(`/caja-chica/${id}`),
};