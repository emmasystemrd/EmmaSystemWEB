import apiClient from './client';

export interface EstudianteCalificacionDto {
  idInscripcion: number; // ✅ AHORA es por inscripción
  idEstudiante: number;
  codigo: string;
  estudiante: string;
  num_Documento: string;
  telefono: string;
  estadoDescripcion: string;
  estadoInscripcion: string;
  fechaInscripcion: string | null;
  nombreCurso: string;
}

export interface ActualizarEstadoInscripcionDto {
  idInscripcion: number; // ✅ Cambiado de idEstudiante a idInscripcion
  nuevoEstado: string;
}

export const calificacionApi = {
  getEstudiantesByCurso: (idCurso: number) =>
    apiClient.get<EstudianteCalificacionDto[]>(`/calificaciones/curso/${idCurso}`),
  
  actualizarEstadoInscripcion: (data: ActualizarEstadoInscripcionDto) =>
    apiClient.put('/calificaciones/estado', data),
};