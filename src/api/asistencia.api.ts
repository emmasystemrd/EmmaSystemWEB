import apiClient from './client';

// ═══════════════════════════════════════════════════════════════
// DTOs
// ═══════════════════════════════════════════════════════════════
export interface EstudianteAsistenciaDto {
  iddetalle: number | null;
  idestudiante: number;
  codigo: string;
  estudiante: string;
  asistencia: string; // "P", "A", "E", "T", "M", "N" o ""
}

export interface DetalleAsistenciaSaveDto {
  iddetalle: number;
  idestudiante: number;
  asistencia: string;
}

export interface AsistenciaSaveDto {
  idAsistencia: number | null;
  fecha: string;
  idcurso: number;
  iddetalle_Curso: number | null;
  idlogin?: number;
  idinstructor: number;
  detalles: DetalleAsistenciaSaveDto[];
}

export interface AsistenciaMatrixDto {
  estudiante: string;
  sexo: string;
  edad: number;
  telefono: string;
  dia_1: string | null;
  dia_2: string | null;
  dia_3: string | null;
  dia_4: string | null;
  dia_5: string | null;
  dia_6: string | null;
  dia_7: string | null;
  dia_8: string | null;
  dia_9: string | null;
  dia_10: string | null;
  dia_11: string | null;
  dia_12: string | null;
  dia_13: string | null;
  dia_14: string | null;
  dia_15: string | null;
  dia_16: string | null;
  dia_17: string | null;
  dia_18: string | null;
  dia_19: string | null;
  dia_20: string | null;
  dia_21: string | null;
  dia_22: string | null;
  dia_23: string | null;
  dia_24: string | null;
  dia_25: string | null;
  dia_26: string | null;
  dia_27: string | null;
  dia_28: string | null;
  dia_29: string | null;
  dia_30: string | null;
  dia_31: string | null;
}

export interface AsistenciaFormularioDto {
  institucion: string;
  logoBase64: string;
  disciplina: string;
  docente: string;
  dias: string;
  horario: string;
  mes: string;
  año: number;
  fechasSemanas: string[];
  estudiantes: AsistenciaSemanalDto[];
}

export interface AsistenciaSemanalDto {
  no: number;
  alumno: string;
  edad: number;
  genero: string;
  s1_P: number;
  s1_A: number;
  s1_E: number;
  s1_T: number;
  s2_P: number;
  s2_A: number;
  s2_E: number;
  s2_T: number;
  s3_P: number;
  s3_A: number;
  s3_E: number;
  s3_T: number;
  s4_P: number;
  s4_A: number;
  s4_E: number;
  s4_T: number;
  s5_P: number;
  s5_A: number;
  s5_E: number;
  s5_T: number;
  total_P: number;
}

// ✅ NUEVO: DTO para Reporte Filtrado
export interface AsistenciaReporteFiltradoDto {
  estudiante: string;
  sexo: string;
  edad: number;
  telefono: string;
  curso: string;
  instructor: string;
  fechaAsistencia: string;
  asistencia: string;
}

// ═══════════════════════════════════════════════════════════════
// API CLIENT
// ═══════════════════════════════════════════════════════════════
export const asistenciaApi = {
  getEstudiantes: (params: {
    idAsistencia: number;
    fecha: string;
    idCurso: number;
    idDetalleCurso: number | null;
    idInstructor: number;
  }) => {
    const query = new URLSearchParams({
      idAsistencia: String(params.idAsistencia),
      fecha: params.fecha,
      idCurso: String(params.idCurso),
      idInstructor: String(params.idInstructor),
    });
    if (params.idDetalleCurso) {
      query.append('idDetalleCurso', String(params.idDetalleCurso));
    }
    return apiClient.get<EstudianteAsistenciaDto[]>(`/asistencias/estudiantes?${query.toString()}`);
  },

  saveAsistencia: (data: AsistenciaSaveDto) =>
    apiClient.post<{ idAsistencia: number; message: string }>('/asistencias', data),

  getMatrix: (params: {
    fecha1: string;
    fecha2: string;
    idCurso: number;
    idDetalleCurso: number | null;
    idInstructor: number;
  }) => {
    const query = new URLSearchParams({
      fecha1: params.fecha1,
      fecha2: params.fecha2,
      idCurso: String(params.idCurso),
      idInstructor: String(params.idInstructor),
    });
    if (params.idDetalleCurso) {
      query.append('idDetalleCurso', String(params.idDetalleCurso));
    }
    return apiClient.get<AsistenciaMatrixDto[]>(`/asistencias/matrix?${query.toString()}`);
  },

  getExistingId: async (params: {
    fecha: string;
    idCurso: number;
    idDetalleCurso: number | null;
    idInstructor: number;
  }): Promise<number | null> => {
    const { data } = await apiClient.get<number | null>('/asistencias/existing-id', {
      params: {
        fecha: params.fecha,
        idCurso: params.idCurso,
        idDetalleCurso: params.idDetalleCurso || 0,
        idInstructor: params.idInstructor,
      }
    });
    return data;
  },

  getAsistenciaSemanal: (params: {
    fecha1: string;
    fecha2: string;
    idCurso: number;
    idDetalleCurso: number | null;
    idInstructor: number;
  }) =>
    apiClient.get<AsistenciaFormularioDto>('/asistencias/semanal', {
      params: {
        fecha1: params.fecha1,
        fecha2: params.fecha2,
        idCurso: params.idCurso,
        idDetalleCurso: params.idDetalleCurso || 0,
        idInstructor: params.idInstructor,
      }
    }),

  // ✅ NUEVO: Reporte Filtrado
  getReporteFiltrado: (params: {
    fecha1: string;
    fecha2: string;
    idCurso?: number | null;
    idInstructor?: number | null;
    idEstudiante?: number | null;
  }) => {
    const query = new URLSearchParams({
      fecha1: params.fecha1,
      fecha2: params.fecha2,
    });
    if (params.idCurso) query.append('idCurso', String(params.idCurso));
    if (params.idInstructor) query.append('idInstructor', String(params.idInstructor));
    if (params.idEstudiante) query.append('idEstudiante', String(params.idEstudiante));
    return apiClient.get<AsistenciaReporteFiltradoDto[]>(`/asistencias/reporte?${query.toString()}`);
  },
};