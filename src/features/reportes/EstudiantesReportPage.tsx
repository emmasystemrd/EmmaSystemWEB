import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { reporteEstudiantesApi, type EstudianteReporteDto } from '../../api/reporteEstudiantes.api';
import { cursoApi, type CursoListadoDto } from '../../api/curso.api';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

const ESTADOS_ESTUDIANTE = [
  { value: '', label: 'Todos (Estudiante)' },
  { value: 'A', label: 'Activo' },
  { value: 'I', label: 'Inactivo' },
];

const ESTADOS_INSCRIPCION = [
  { value: '', label: 'Todas (Inscripción)' },
  { value: 'A', label: 'Activa' },
  { value: 'D', label: 'Desertor' },
  { value: 'R', label: 'Retiro Formal' },
  { value: 'C', label: 'Aprobado Certificado' },
];

export default function EstudiantesReportPage() {
  const navigate = useNavigate();
  const [reporte, setReporte] = useState<EstudianteReporteDto[]>([]);
  const [cursos, setCursos] = useState<CursoListadoDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Filtros
  const [texto, setTexto] = useState('');
  const [estadoEstudiante, setEstadoEstudiante] = useState('');
  const [idCurso, setIdCurso] = useState<number | null>(null);
  const [estadoInscripcion, setEstadoInscripcion] = useState('');

  useEffect(() => {
    const cargarCursos = async () => {
      try {
        const { data } = await cursoApi.getAll();
        setCursos(data);
      } catch (err) {
        console.error('Error cargando cursos:', err);
      }
    };
    cargarCursos();
  }, []);

  const handleGenerarReporte = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await reporteEstudiantesApi.getReporte({
        texto,
        estadoEstudiante: estadoEstudiante || null,
        idCurso: idCurso,
        estadoInscripcion: estadoInscripcion || null,
      });
      setReporte(data);
      if (data.length === 0) {
        setError('No se encontraron estudiantes con los filtros seleccionados.');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Error al generar el reporte');
    } finally {
      setLoading(false);
    }
  };

  const exportarAExcel = () => {
    if (reporte.length === 0) return;
    const wb = XLSX.utils.book_new();
    const excelData = reporte.map(r => ({
      'Código': r.codigo,
      'Estudiante': r.estudiante,
      'Documento': r.num_Documento,
      'Teléfono': r.telefono,
      'Celular': r.celular,
      'Email': r.email,
      'Fecha Nacimiento': r.fecha_Nacimiento ? new Date(r.fecha_Nacimiento).toLocaleDateString('es-DO') : '',
      'Sexo': r.sexo,
      'Provincia': r.provincia || '',
      'Municipio': r.municipio || '',
      'Sector': r.sector || '',
      'Tutor': r.tutor || '',
      'Parentesco': r.parentesco,
      'Estado Estudiante': r.estadoEstudianteDescripcion,
      'Curso': r.nombreCurso || '',
      'Estado Inscripción': r.estadoInscripcionDescripcion || '',
    }));
    const ws = XLSX.utils.json_to_sheet(excelData);
    ws['!cols'] = [
      { wch: 10 }, { wch: 35 }, { wch: 15 }, { wch: 12 }, { wch: 12 },
      { wch: 25 }, { wch: 12 }, { wch: 10 }, { wch: 15 }, { wch: 15 },
      { wch: 15 }, { wch: 25 }, { wch: 12 }, { wch: 15 }, { wch: 20 }, { wch: 20 }
    ];
    XLSX.utils.book_append_sheet(wb, ws, 'Reporte Estudiantes');
    const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    saveAs(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
      `Reporte_Estudiantes_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const getEstadoEstudianteColor = (estado: string) => {
    switch (estado) {
      case 'A': return 'bg-green-100 text-green-800';
      case 'I': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getEstadoInscripcionColor = (estado: string | null) => {
    switch (estado) {
      case 'A': return 'bg-green-100 text-green-800';
      case 'D': return 'bg-red-100 text-red-800';
      case 'R': return 'bg-amber-100 text-amber-800';
      case 'C': return 'bg-blue-100 text-blue-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-amber-50 py-4 px-3">
      <div className="max-w-7xl mx-auto space-y-4">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-800 to-emerald-700 rounded-xl shadow-md overflow-hidden">
          <div className="px-6 py-4 flex justify-between items-center">
            <div>
              <h1 className="text-xl font-bold text-white">📊 Reporte de Estudiantes</h1>
              <p className="text-emerald-100 text-xs">Listado con estado del estudiante y estado de inscripción por curso</p>
            </div>
            <button onClick={() => navigate(-1)}
              className="px-4 py-2 bg-white text-emerald-700 text-xs font-bold rounded-lg hover:bg-emerald-50 shadow">
              ← Volver
            </button>
          </div>
        </div>

        {/* Filtros */}
        <div className="bg-white rounded-xl shadow border border-gray-100 p-4">
          <h3 className="text-sm font-bold text-emerald-800 pb-2 border-b mb-3">🔍 Filtros del Reporte</h3>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
            <div>
              <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-0.5">Buscar</label>
              <input type="text" value={texto} onChange={(e) => setTexto(e.target.value)}
                placeholder="Nombre, código, documento..."
                className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none" />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-0.5">Estado Estudiante</label>
              <select value={estadoEstudiante} onChange={(e) => setEstadoEstudiante(e.target.value)}
                className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none bg-white">
                {ESTADOS_ESTUDIANTE.map(e => <option key={e.value} value={e.value}>{e.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-0.5">Curso</label>
              <select value={idCurso || ''} onChange={(e) => setIdCurso(e.target.value ? parseInt(e.target.value) : null)}
                className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none bg-white">
                <option value="">Todos los cursos</option>
                {cursos.map(c => <option key={c.idcurso} value={c.idcurso}>{c.curso}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-0.5">Estado Inscripción</label>
              <select value={estadoInscripcion} onChange={(e) => setEstadoInscripcion(e.target.value)}
                disabled={!idCurso}
                className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none bg-white disabled:bg-gray-100">
                {ESTADOS_INSCRIPCION.map(e => <option key={e.value} value={e.value}>{e.label}</option>)}
              </select>
            </div>
            <div className="flex gap-1">
              <button onClick={handleGenerarReporte} disabled={loading}
                className="flex-1 px-3 py-1.5 bg-emerald-600 text-white text-xs font-bold rounded-lg hover:bg-emerald-700 disabled:opacity-50">
                {loading ? '⏳' : '📊'} Generar
              </button>
            </div>
          </div>
        </div>

        {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs text-center">⚠️ {error}</div>}

        {/* Resultados */}
        {reporte.length > 0 && (
          <>
            <div className="flex justify-between items-center">
              <p className="text-xs text-gray-600">Total: <strong>{reporte.length}</strong> estudiantes</p>
              <button onClick={exportarAExcel}
                className="px-4 py-2 bg-green-600 text-white text-xs font-bold rounded-lg hover:bg-green-700 flex items-center gap-2 shadow">
                📊 Exportar Excel
              </button>
            </div>
            <div className="bg-white rounded-xl shadow border border-gray-100 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50 text-gray-700 uppercase text-[10px]">
                    <tr>
                      <th className="px-3 py-3 text-left">Código</th>
                      <th className="px-3 py-3 text-left">Estudiante</th>
                      <th className="px-3 py-3 text-left">Documento</th>
                      <th className="px-3 py-3 text-left">Teléfono</th>
                      <th className="px-3 py-3 text-left">Provincia</th>
                      <th className="px-3 py-3 text-left">Tutor</th>
                      <th className="px-3 py-3 text-center">Estado Estudiante</th>
                      {idCurso && <th className="px-3 py-3 text-left">Curso</th>}
                      {idCurso && <th className="px-3 py-3 text-center">Estado Inscripción</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {reporte.map((r) => (
                      <tr key={r.idEstudiante} className="hover:bg-gray-50">
                        <td className="px-3 py-2 font-mono font-bold text-emerald-700">{r.codigo}</td>
                        <td className="px-3 py-2 font-semibold text-gray-900">{r.estudiante}</td>
                        <td className="px-3 py-2 font-mono">{r.num_Documento}</td>
                        <td className="px-3 py-2 font-mono">{r.telefono}</td>
                        <td className="px-3 py-2">{r.provincia || '-'}</td>
                        <td className="px-3 py-2">{r.tutor || '-'}</td>
                        <td className="px-3 py-2 text-center">
                          <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${getEstadoEstudianteColor(r.estadoEstudiante)}`}>
                            {r.estadoEstudianteDescripcion}
                          </span>
                        </td>
                        {idCurso && <td className="px-3 py-2">{r.nombreCurso || '-'}</td>}
                        {idCurso && (
                          <td className="px-3 py-2 text-center">
                            <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${getEstadoInscripcionColor(r.estadoInscripcion)}`}>
                              {r.estadoInscripcionDescripcion || '-'}
                            </span>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {!loading && reporte.length === 0 && !error && (
          <div className="bg-white rounded-xl shadow border border-gray-100 p-12 text-center">
            <div className="text-4xl mb-3 opacity-30">📊</div>
            <p className="text-sm text-gray-500">Configura los filtros y haz clic en "Generar" para ver el reporte</p>
          </div>
        )}
      </div>
    </div>
  );
}