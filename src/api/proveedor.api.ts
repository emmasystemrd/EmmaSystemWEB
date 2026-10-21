import apiClient from './client';

// DTO para Proveedor (respuesta de la API)
export interface ProveedorDto {
  idproveedor: number;
  codigo: string;
  razon_Social: string;
  nombre_Comercial: string;
  tipo: number;
  tipo_Id: number;
  num_Documento: string;
  fecha_Nacimiento: string;
  direccion: string;
  telefono: string;
  email: string;
  tipo_B_S: number;
  retencion_ITBIS: number;
  retencion_ISR: number;
  limite: number;
  balance: number;
  fecha1: string;
  num_Cuenta: string;
  plazo: number;
  descuento: number;
  forma_Pago: number;
  comentario: string;
  idprovincia: number;
  idmunicipio: number;
  idsector: number;
  ruta: string;
}

// DTO para guardar/actualizar Proveedor
export interface ProveedorSaveDto {
  codigo?: string;
  razon_Social: string;
  nombre_Comercial: string;
  tipo: number;
  tipo_Id: number;
  num_Documento: string;
  fecha_Nacimiento: string;
  direccion: string;
  telefono: string;
  email: string;
  tipo_B_S: number;
  retencion_ITBIS: number;
  retencion_ISR: number;
  limite: number;
  balance: number;
  fecha1: string;
  num_Cuenta: string;
  plazo: number;
  descuento: number;
  forma_Pago: number;
  comentario: string;
  idprovincia: number;
  idmunicipio: number;
  idsector: number;
  ruta: string;
}

export const proveedorApi = {
  // Listar todos los proveedores
  getAll: () => apiClient.get<ProveedorDto[]>('/proveedor'),

  // Buscar proveedores por texto
  buscar: (texto: string) =>
    apiClient.get<ProveedorDto[]>(
      `/proveedor/buscar?texto=${encodeURIComponent(texto)}`
    ),

  // Obtener proveedor por ID
  getById: (id: number) =>
    apiClient.get<ProveedorDto>(`/proveedor/${id}`),

  // Crear nuevo proveedor
  create: (data: ProveedorSaveDto) => apiClient.post('/proveedor', data),

  // Actualizar proveedor existente
  update: (id: number, data: ProveedorSaveDto) =>
    apiClient.put(`/proveedor/${id}`, data),

  // Eliminar proveedor
  delete: (id: number) => apiClient.delete(`/proveedor/${id}`),
};