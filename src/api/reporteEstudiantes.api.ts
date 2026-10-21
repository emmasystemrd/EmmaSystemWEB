import apiClient from './client';

export interface EstudianteReporteDto {
  idEstudiante: number;
  codigo: string;
  estudiante: string;
  num_Documento: string;
  telefono: string;
  celular: string;
  email: string;
  fecha_Nacimiento: string | null;
  sexo: string;
  provincia: string | null;
  municipio: string | null;
  sector: string | null;
  tutor: string | null;
  parentesco: string;
  estadoEstudianteDescripcion: string;
  estadoEstudiante: string;
  estadoInscripcionDescripcion: string | null;
  estadoInscripcion: string | null;
  nombreCurso: string | null;
}

export const reporteEstudiantesApi = {
  getReporte: (params: {
    texto?: string;
    estadoEstudiante?: string | null;
    idCurso?: number | null;
    estadoInscripcion?: string | null;
  }) => {
    const query = new URLSearchParams();
    if (params.texto) query.append('texto', params.texto);
    if (params.estadoEstudiante) query.append('estadoEstudiante', params.estadoEstudiante);
    if (params.idCurso) query.append('idCurso', String(params.idCurso));
    if (params.estadoInscripcion) query.append('estadoInscripcion', params.estadoInscripcion);
    return apiClient.get<EstudianteReporteDto[]>(`/reportes/estudiantes?${query.toString()}`);
  },
};