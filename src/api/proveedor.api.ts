import axios from 'axios';
import client from './client';
import type { CuentaContableDto } from './cuentacontable.api';

export interface ProveedorDto {
  idproveedor: number;
  tipo: number;
  num_Documento: string;
  razon_Social: string;
  moneda: string;
  balance: number;
}

export interface ProveedorSaveDto {
  razon_Social: string;
  nombre_Comercial: string;
  tipo: number;
  tipo_Id: number;
  num_Documento: string;
  direccion: string;
  telefono: string;
  telefono2: string;
  email: string;
  tipo_BS: number;
  actividad_Comercial: string;
  comprobante: string;
  prefijo: number;
  retencion_ITBIS: number;
  retencion_ISR: number;
  bienes: boolean;
  gravado: boolean;
  relacionada: boolean;
  limite: number;
  balance: number;
  iddepartamento: number;
  idtermino: number;
  forma_Pago: number;
  num_Cuenta: string;
  cuenta_CxP: string;
  cuenta_Prima: string;
  idmoneda: number;
  tasa: number | null;
  fecha1: string | null;
}

export type ProveedorFicha = ProveedorSaveDto & { editable: boolean; idproveedor: number };
export type OpcionProveedor = { id: string; nombre: string; tasa?: number };
export interface CatalogosProveedor {
  departamentos: OpcionProveedor[];
  terminos: OpcionProveedor[];
  retencionesItbis: OpcionProveedor[];
  retencionesIsr: OpcionProveedor[];
  monedas: OpcionProveedor[];
  comprobantes: OpcionProveedor[];
  cuentaCxp: string | null;
  fechaInicial: string;
}

export const proveedorApi = {
  getAll: (signal?: AbortSignal) => client.get<ProveedorDto[]>('/proveedor', { signal }),
  buscar: (texto: string, campo: string, signal?: AbortSignal) =>
    client.get<ProveedorDto[]>('/proveedor/buscar', { params: { texto, campo }, signal }),
  getById: (id: number, signal?: AbortSignal) =>
    client.get<ProveedorFicha>('/proveedor/' + id, { signal }),
  catalogos: (signal?: AbortSignal) => client.get<CatalogosProveedor>('/proveedor/catalogos', { signal }),
  cuenta: (codigo: string) => client.get<{ nombre: string }>('/proveedor/cuenta', { params: { codigo } }),
  documento: (numero: string, tipo: number, tipoDocumento: number, practica: boolean, signal?: AbortSignal) =>
    client.get<{
      resultado: 'encontrado' | 'estadoEspecial' | 'bloqueado' | 'noEncontrado' | 'noVerificable';
      origen: string; nombre: string; nombreComercial: string; actividadEconomica: string; estado: string;
    }>('/proveedor/documento/' + encodeURIComponent(numero), { params: { tipo, tipoDocumento, practica }, signal }),
  create: (data: ProveedorSaveDto) => client.post('/proveedor', data),
  update: (id: number, data: ProveedorSaveDto) => client.put('/proveedor/' + id, data),
  delete: (id: number) => client.delete('/proveedor/' + id),
};

export function mensajeProveedor(error: unknown) {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;
    const errores = Object.values(data?.errors ?? {}).flat().filter(x => typeof x === 'string');
    return errores.join(' ') || data?.message || data?.title || 'No se pudo completar la operación.';
  }
  return 'No se pudo completar la operación.';
}

export const cuentasProveedorApi = {
  buscar: (texto: string) => client.get<CuentaContableDto[]>('/proveedor/cuentas', { params: { texto } }),
  getAll: () => client.get<CuentaContableDto[]>('/proveedor/cuentas'),
};
