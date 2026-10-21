import apiClient from './client';

export interface InstructorDto {
  idempleado: number;
  nombreCompleto: string;
  numDoc: string;
}

export const empleadoApi = {
  getInstructores: () =>
    apiClient.get<InstructorDto[]>('/empleados/instructores'),
};