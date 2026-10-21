import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  asistenciaApi,
  type EstudianteAsistenciaDto,
  type AsistenciaSaveDto,
} from '../../api/asistencia.api';
import { cursoApi, type CursoListadoDto } from '../../api/curso.api';
import { empleadoApi, type InstructorDto } from '../../api/empleado.api';

const OPCIONES_ASISTENCIA = [
  { value: 'P', label: 'Presente', color: 'bg-green-100 text-green-800 border-green-300' },
  { value: 'A', label: 'Ausente', color: 'bg-red-100 text-red-800 border-red-300' },
  { value: 'E', label: 'Excusa', color: 'bg-blue-100 text-blue-800 border-blue-300' },
  { value: 'T', label: 'Tardanza', color: 'bg-amber-100 text-amber-800 border-amber-300' },
  { value: 'M', label: 'Media Pres.', color: 'bg-purple-100 text-purple-800 border-purple-300' },
  { value: 'N', label: 'No Laborable', color: 'bg-gray-100 text-gray-800 border-gray-300' },
];

export default function AsistenciaPage() {
  const navigate = useNavigate();

  // Filtros
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0]);
  const [idInstructor, setIdInstructor] = useState<number>(0);
  const [idCurso, setIdCurso] = useState<number>(0);
  const [idDetalleCurso, setIdDetalleCurso] = useState<number | null>(null);

  // Estado de datos
  const [estudiantes, setEstudiantes] = useState<EstudianteAsistenciaDto[]>([]);
  const [idAsistenciaActual, setIdAsistenciaActual] = useState<number>(0);

  // ✅ Selects corregidos
  const [instructores, setInstructores] = useState<InstructorDto[]>([]);
  const [cursos, setCursos] = useState<CursoListadoDto[]>([]);
  const [loadingCursos, setLoadingCursos] = useState(false);

  // Estado de UI
  const [loading, setLoading] = useState(false);
  const [loadingSelects, setLoadingSelects] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // 1️⃣ Cargar instructores al montar el componente
  useEffect(() => {
    const cargarInstructores = async () => {
      setLoadingSelects(true);
      try {
        const instructoresRes = await empleadoApi.getInstructores();
        setInstructores(instructoresRes.data);
      } catch (err) {
        console.error('Error cargando instructores:', err);
        setError('⚠️ Error al cargar la lista de instructores');
      } finally {
        setLoadingSelects(false);
      }
    };
    cargarInstructores();
  }, []);

  // 2️⃣ Cargar cursos CUANDO cambia el instructor seleccionado
  useEffect(() => {
    if (idInstructor <= 0) {
      setCursos([]);
      setIdCurso(0);
      return;
    }

    const cargarCursosPorInstructor = async () => {
      setLoadingCursos(true);
      setIdCurso(0); // Resetear curso seleccionado
      try {
        const cursosRes = await cursoApi.getByInstructor(idInstructor);
        setCursos(cursosRes.data);
      } catch (err) {
        console.error('Error cargando cursos del instructor:', err);
        setError('⚠️ Error al cargar los cursos del instructor seleccionado');
        setCursos([]);
      } finally {
        setLoadingCursos(false);
      }
    };

    cargarCursosPorInstructor();
  }, [idInstructor]);

  // 3️⃣ Auto-carga al cambiar curso o fecha (con debounce de 300ms)
  useEffect(() => {
    if (idCurso <= 0 || idInstructor <= 0 || !fecha) return;
    const timeoutId = setTimeout(async () => {
      await cargarAsistenciaAutomatica();
    }, 300);
    return () => clearTimeout(timeoutId);
  }, [fecha, idCurso, idInstructor, idDetalleCurso]);

  const cargarAsistenciaAutomatica = async () => {
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const idExistente = await asistenciaApi.getExistingId({
        fecha, idCurso, idDetalleCurso, idInstructor,
      });

      if (idExistente && idExistente > 0) {
        setIdAsistenciaActual(idExistente);
        const { data } = await asistenciaApi.getEstudiantes({
          idAsistencia: idExistente, fecha, idCurso, idDetalleCurso, idInstructor,
        });
        setEstudiantes(data);
        setSuccess('📋 Asistencia previamente registrada cargada. Puedes modificarla.');
      } else {
        setIdAsistenciaActual(0);
        const { data } = await asistenciaApi.getEstudiantes({
          idAsistencia: 0, fecha, idCurso, idDetalleCurso, idInstructor,
        });
        setEstudiantes(data);
        setSuccess('');
      }
    } catch (err: any) {
      console.error('Error en auto-carga:', err);
      setError(err.response?.data?.message || 'Error al cargar la lista de estudiantes');
      setEstudiantes([]);
    } finally {
      setLoading(false);
    }
  };

  const handleCargar = async () => {
    if (idInstructor <= 0) {
      setError('⚠️ Debes seleccionar un instructor');
      return;
    }
    if (idCurso <= 0) {
      setError('⚠️ Debes seleccionar un curso');
      return;
    }
    await cargarAsistenciaAutomatica();
  };

  const handleMarcarAsistencia = (index: number, valor: string) => {
    setEstudiantes(prev => {
      const nuevos = [...prev];
      nuevos[index] = { ...nuevos[index], asistencia: valor };
      return nuevos;
    });
  };

  const handleGuardar = async () => {
    if (idCurso <= 0 || idInstructor <= 0 || !fecha) {
      setError('⚠️ Completa todos los campos requeridos');
      return;
    }

    const sinMarcar = estudiantes.filter(e => !e.asistencia);
    if (sinMarcar.length > 0) {
      if (!window.confirm(`Hay ${sinMarcar.length} estudiantes sin asistencia. Se marcarán como "Ausente" (A). ¿Continuar?`)) {
        return;
      }
    }

    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const payload: AsistenciaSaveDto = {
        idAsistencia: idAsistenciaActual > 0 ? idAsistenciaActual : null,
        fecha, 
        idcurso: idCurso, 
        iddetalle_Curso: idDetalleCurso || 0,
        idinstructor: idInstructor,
        detalles: estudiantes.map(e => ({
          iddetalle: e.iddetalle ?? 0,
          idestudiante: e.idestudiante,
          asistencia: e.asistencia || 'A'
        }))
      };

      const { data } = await asistenciaApi.saveAsistencia(payload);
      setIdAsistenciaActual(data.idAsistencia);

      const nombreCurso = cursos.find(c => c.idcurso === idCurso)?.curso || 'el curso';
      const fechaFormateada = new Date(fecha).toLocaleDateString('es-DO', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
      });
      setSuccess(`✅ ¡Asistencia registrada! ${estudiantes.length} estudiantes para ${nombreCurso} del ${fechaFormateada}.`);
      
      await cargarAsistenciaAutomatica();
    } catch (err: any) {
      const errorMsg = err.response?.data?.errors
        ? Object.values(err.response.data.errors).flat().join(', ')
        : (err.response?.data?.message || err.message || 'Error al guardar');
      setError(`⚠️ ${errorMsg}`);
    } finally {
      setSaving(false);
    }
  };

  const getOpcionColor = (valor: string) =>
    OPCIONES_ASISTENCIA.find(o => o.value === valor)?.color || 'bg-gray-50 text-gray-600 border-gray-200';

  if (loadingSelects) {
    return (
      <div className="p-12 text-center text-gray-500">
        <div className="animate-spin text-3xl inline-block mb-2">⏳</div>
        <br />Cargando datos del sistema...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-amber-50 py-4 px-3">
      <div className="max-w-7xl mx-auto space-y-4">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-800 to-emerald-700 rounded-xl shadow-md overflow-hidden">
          <div className="px-6 py-4 flex justify-between items-center">
            <div>
              <h1 className="text-xl font-bold text-white">📋 Toma de Asistencia</h1>
              <p className="text-emerald-100 text-xs">
                Selecciona un instructor para ver sus cursos asignados
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => navigate('/educacion/asistencia-reporte')}
                className="px-4 py-2 bg-amber-500 text-white text-xs font-bold rounded-lg hover:bg-amber-600 shadow"
              >
                📊 Reporte
              </button>
            </div>
          </div>
        </div>

        {/* Filtros */}
        <div className="bg-white rounded-xl shadow border border-gray-100 p-4">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">Fecha</label>
              <input 
                type="date" 
                value={fecha} 
                onChange={(e) => setFecha(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none" 
              />
            </div>
            
            {/* 1️⃣ INSTRUCTOR PRIMERO */}
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">
                Instructor <span className="text-red-500">*</span>
              </label>
              <select 
                value={idInstructor} 
                onChange={(e) => setIdInstructor(parseInt(e.target.value))}
                className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none bg-white"
              >
                <option value={0}>-- Seleccionar Instructor --</option>
                {instructores.map(i => (
                  <option key={i.idempleado} value={i.idempleado}>
                    {i.nombreCompleto}
                  </option>
                ))}
              </select>
            </div>

            {/* 2️⃣ CURSO DESPUÉS (filtrado por instructor) */}
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">
                Curso <span className="text-red-500">*</span>
              </label>
              <select 
                value={idCurso} 
                onChange={(e) => setIdCurso(parseInt(e.target.value))}
                disabled={idInstructor <= 0 || loadingCursos}
                className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none bg-white disabled:bg-gray-100 disabled:cursor-not-allowed"
              >
                <option value={0}>
                  {idInstructor <= 0 
                    ? '-- Selecciona un instructor primero --' 
                    : loadingCursos 
                      ? 'Cargando cursos...' 
                      : '-- Seleccionar Curso --'}
                </option>
                {cursos.map(c => (
                  <option key={c.idcurso} value={c.idcurso}>
                    {c.codigo} - {c.curso}
                  </option>
                ))}
              </select>
              {idInstructor > 0 && !loadingCursos && cursos.length === 0 && (
                <p className="text-[9px] text-red-500 mt-1">
                  Este instructor no tiene cursos asignados
                </p>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">Sección (Opcional)</label>
              <input 
                type="number" 
                value={idDetalleCurso || ''}
                onChange={(e) => setIdDetalleCurso(e.target.value ? parseInt(e.target.value) : null)}
                placeholder="ID Detalle"
                disabled={idCurso <= 0}
                className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none disabled:bg-gray-100" 
              />
            </div>
            <button 
              onClick={handleCargar} 
              disabled={loading || idInstructor <= 0 || idCurso <= 0}
              className="w-full px-4 py-2 bg-emerald-600 text-white text-xs font-bold rounded-lg hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1"
            >
              {loading ? <span className="animate-spin">⏳</span> : '🔄'} Cargar Lista
            </button>
          </div>
        </div>

        {/* Mensajes */}
        {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs text-center">⚠️ {error}</div>}
        {success && <div className="p-3 bg-green-50 border border-green-200 text-green-700 rounded-lg text-xs text-center">{success}</div>}

        {/* Tabla de Asistencia */}
        {estudiantes.length > 0 && (
          <div className="bg-white rounded-xl shadow border border-gray-100 overflow-hidden">
            {idAsistenciaActual > 0 && (
              <div className="bg-amber-50 border-b border-amber-200 px-4 py-2">
                <div className="flex items-center gap-2 text-xs text-amber-800">
                  <span className="font-semibold">✏️ Modo Edición:</span>
                  <span>Estás modificando una asistencia previamente registrada.</span>
                </div>
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-gray-50 text-gray-700 uppercase text-[10px]">
                  <tr>
                    <th className="px-3 py-3 text-left w-16">Código</th>
                    <th className="px-3 py-3 text-left">Estudiante</th>
                    <th className="px-3 py-3 text-center w-48">Estado de Asistencia</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {estudiantes.map((est, index) => (
                    <tr key={est.idestudiante} className="hover:bg-gray-50 transition-colors">
                      <td className="px-3 py-2 font-mono font-bold text-emerald-700">{est.codigo}</td>
                      <td className="px-3 py-2 font-semibold text-gray-900">{est.estudiante}</td>
                      <td className="px-3 py-2">
                        <select 
                          value={est.asistencia}
                          onChange={(e) => handleMarcarAsistencia(index, e.target.value)}
                          className={`w-full px-2 py-1.5 text-xs font-bold rounded-lg border outline-none transition-colors cursor-pointer ${getOpcionColor(est.asistencia)}`}
                        >
                          <option value="">-- Seleccionar --</option>
                          {OPCIONES_ASISTENCIA.map(op => (
                            <option key={op.value} value={op.value}>{op.label}</option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-between items-center">
              <span className="text-[10px] text-gray-500">
                Total: <strong>{estudiantes.length}</strong> |
                Marcados: <strong className="text-emerald-600">{estudiantes.filter(e => e.asistencia).length}</strong>
              </span>
              <button 
                onClick={handleGuardar} 
                disabled={saving || estudiantes.length === 0}
                className="px-6 py-2 bg-emerald-600 text-white text-xs font-bold rounded-lg hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm flex items-center gap-2"
              >
                {saving ? <span className="animate-spin">⏳</span> : '💾'}
                {saving ? 'Guardando...' : (idAsistenciaActual > 0 ? 'Actualizar Asistencia' : 'Guardar Asistencia')}
              </button>
            </div>
          </div>
        )}

        {/* Estado vacío */}
        {!loading && estudiantes.length === 0 && !error && (
          <div className="bg-white rounded-xl shadow border border-gray-100 p-12 text-center">
            <div className="text-4xl mb-3 opacity-30">📋</div>
            <p className="text-sm text-gray-500">
              {idInstructor <= 0 
                ? 'Selecciona un instructor para comenzar' 
                : idCurso <= 0 
                  ? 'Selecciona un curso del instructor' 
                  : 'La lista de estudiantes se cargará automáticamente'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}