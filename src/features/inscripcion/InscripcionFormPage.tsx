import { useState, useEffect, type ChangeEvent } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  inscripcionApi,
  type InscripcionSaveDto
} from '../../api/inscripcion.api';
import {
  estudianteApi,
  type EstudianteBusquedaDto
} from '../../api/estudiante.api';
import {
  cursoApi,
  type CursoListadoDto
} from '../../api/curso.api';
import {
  empleadoApi,
  type InstructorDto
} from '../../api/empleado.api';

const initialForm: InscripcionSaveDto = {
  fecha: new Date().toISOString().split('T')[0],
  idEstudiante: 0,
  idcurso: 0,
  fecha1: null,
  fecha2: null,
  idinstructor: 0,
  isFacturaAutomatica: false,
};

const formatearFecha = (
  fecha: string | null | undefined
): string | null => {
  if (!fecha) return null;
  return String(fecha).split('T')[0];
};

export default function InscripcionFormPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEditing = Boolean(id);

  const [form, setForm] =
    useState<InscripcionSaveDto>(initialForm);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [busquedaEstudiante, setBusquedaEstudiante] =
    useState('');

  const [estudiantesEncontrados, setEstudiantesEncontrados] =
    useState<EstudianteBusquedaDto[]>([]);

  const [estudianteSeleccionado, setEstudianteSeleccionado] =
    useState<EstudianteBusquedaDto | null>(null);

  const [buscandoEstudiante, setBuscandoEstudiante] =
    useState(false);

  const [cursos, setCursos] =
    useState<CursoListadoDto[]>([]);

  const [instructores, setInstructores] =
    useState<InstructorDto[]>([]);

  const [selectError, setSelectError] = useState('');

  useEffect(() => {
    const cargarSelects = async () => {
      setSelectError('');

      try {
        const instructoresRes =
          await empleadoApi.getInstructores();

        setInstructores(
          instructoresRes.data || []
        );
      } catch (err) {
        console.error(
          'Error cargando instructores',
          err
        );

        setSelectError(
          'No se pudieron cargar los instructores.'
        );
      }

      try {
        let cursosData: CursoListadoDto[] = [];

        try {
          const res =
            await cursoApi.searchActivos('');

          cursosData = res.data || [];
        } catch {
          cursosData = [];
        }

        if (cursosData.length === 0) {
          const res =
            await cursoApi.getAll();

          cursosData =
            (res.data || []).filter(
              c => c.estado !== 'E'
            );
        }

        setCursos(cursosData);
      } catch (err) {
        console.error(
          'Error cargando cursos',
          err
        );

        setSelectError(prev =>
          prev
            ? prev +
              ' Tampoco se pudieron cargar los cursos.'
            : 'No se pudieron cargar los cursos.'
        );
      }
    };

    cargarSelects();
  }, []);

  useEffect(() => {
    if (!isEditing) return;

    const cargarInscripcion = async () => {
      setLoading(true);
      setError('');

      try {
        const { data } =
          await inscripcionApi.getById(
            parseInt(id!)
          );

        setForm({
          fecha: data.fecha
            ? String(data.fecha).split('T')[0]
            : new Date()
                .toISOString()
                .split('T')[0],

          idEstudiante:
            data.idestudiante || 0,

          idcurso:
            data.idcurso || 0,

          fecha1:
            formatearFecha(data.fecha1),

          fecha2:
            formatearFecha(data.fecha2),

          idinstructor:
            data.idinstructor || 0,

          isFacturaAutomatica:
            data.isFacturaAutomatica,
        });

        if (data.idestudiante > 0) {
          try {
            const est =
              await estudianteApi.getById(
                data.idestudiante
              );

            setEstudianteSeleccionado({
              idestudiante:
                est.data.idEstudiante,

              codigo:
                est.data.codigo,

              estudiante:
                `${est.data.nombres} ${est.data.apellido1} ${est.data.apellido2}`
                  .trim(),

              num_Documento:
                est.data.num_Documento || '',

              telefono:
                est.data.telefono || '',

              codigo_Padre:
                est.data.codigo_Padre || '',
            });
          } catch {
            setEstudianteSeleccionado({
              idestudiante:
                data.idestudiante,

              codigo:
                data.codigo_Estudiante,

              estudiante: '',

              num_Documento: '',

              telefono: '',

              codigo_Padre: '',
            });
          }
        }
      } catch (err: any) {
        setError(
          err.response?.data?.message ||
          'Error al cargar'
        );
      } finally {
        setLoading(false);
      }
    };

    cargarInscripcion();
  }, [id, isEditing]);

  const handleBuscarEstudiante = async () => {
    if (!busquedaEstudiante.trim()) return;

    setBuscandoEstudiante(true);
    setError('');
    setEstudianteSeleccionado(null);

    try {
      const { data } =
        await estudianteApi.buscarActivos(
          busquedaEstudiante.trim()
        );

      setEstudiantesEncontrados(data);

      if (data.length === 0) {
        setError(
          'No se encontraron estudiantes activos con ese criterio.'
        );
      }
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        'Error al buscar estudiantes'
      );
    } finally {
      setBuscandoEstudiante(false);
    }
  };

  const handleSeleccionarEstudiante = (
    est: EstudianteBusquedaDto
  ) => {
    setEstudianteSeleccionado(est);

    setForm(prev => ({
      ...prev,
      idEstudiante: est.idestudiante,
    }));

    setEstudiantesEncontrados([]);
    setBusquedaEstudiante('');
  };

  const handleSeleccionarCurso = (
    idCurso: number
  ) => {
    const cursoSeleccionado =
      cursos.find(
        curso => curso.idcurso === idCurso
      );

    if (!cursoSeleccionado) {
      setForm(prev => ({
        ...prev,
        idcurso: idCurso,
        fecha1: null,
        fecha2: null,
      }));

      return;
    }

    setForm(prev => ({
      ...prev,
      idcurso: idCurso,
      fecha1: formatearFecha(
        cursoSeleccionado.fecha_Inicio
      ),
      fecha2: formatearFecha(
        cursoSeleccionado.fecha_Final
      ),
    }));
  };

  const handleChange = (
    e: ChangeEvent<
      HTMLInputElement |
      HTMLSelectElement
    >
  ) => {
    const {
      name,
      value,
      type,
    } = e.target;

    if (name === 'idcurso') {
      handleSeleccionarCurso(
        parseInt(value) || 0
      );

      return;
    }

    setForm(prev => ({
      ...prev,
      [name]:
        type === 'checkbox'
          ? (
              e.target as HTMLInputElement
            ).checked
          : [
              'idEstudiante',
              'idinstructor',
            ].includes(name)
            ? parseInt(value) || 0
            : value,
    }));
  };

  const handleSubmit = async (
    e: React.FormEvent
  ) => {
    e.preventDefault();

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      if (form.idEstudiante <= 0) {
        throw new Error(
          'Debes seleccionar un estudiante'
        );
      }

      if (form.idcurso <= 0) {
        throw new Error(
          'Debes seleccionar un curso'
        );
      }

      if (form.idinstructor <= 0) {
        throw new Error(
          'Debes seleccionar un instructor'
        );
      }

      if (isEditing) {
        await inscripcionApi.update(
          parseInt(id!),
          form
        );

        setSuccess(
          '✅ Inscripción actualizada correctamente'
        );
      } else {
        await inscripcionApi.create(form);

        setSuccess(
          '✅ Inscripción registrada correctamente'
        );
      }

      setTimeout(
        () =>
          navigate(
            '/educacion/inscripciones'
          ),
        1500
      );
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        err.message ||
        'Error al guardar'
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-12 text-center text-gray-500">
        Cargando...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-amber-50 py-4 px-3">
      <div className="max-w-5xl mx-auto space-y-4">

        <div className="bg-gradient-to-r from-emerald-800 to-emerald-700 rounded-xl shadow-md overflow-hidden">
          <div className="px-6 py-4 flex justify-between items-center">
            <div>
              <h1 className="text-xl font-bold text-white">
                {isEditing
                  ? '✏️ Editar Inscripción'
                  : '➕ Nueva Inscripción'}
              </h1>

              <p className="text-emerald-100 text-xs">
                {isEditing
                  ? 'Modifica los datos de la inscripción'
                  : 'Registra un nuevo estudiante en un curso'}
              </p>
            </div>

            <button
              onClick={() =>
                navigate(
                  '/educacion/inscripciones'
                )
              }
              className="px-4 py-2 bg-white text-emerald-700 text-xs font-bold rounded-lg hover:bg-emerald-50 shadow"
            >
              ← Volver
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs text-center">
            ⚠️ {error}
          </div>
        )}

        {success && (
          <div className="p-3 bg-green-50 border border-green-200 text-green-700 rounded-lg text-xs text-center animate-bounce">
            {success}
          </div>
        )}

        {selectError && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs text-center">
            ⚠️ {selectError}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="space-y-4"
        >

          <div className="bg-white rounded-xl shadow border border-gray-100 p-5">
            <h3 className="text-sm font-bold text-emerald-800 pb-2 border-b mb-4">
              👤 1. Buscar y Seleccionar Estudiante
            </h3>

            <div className="flex gap-2 mb-4">
              <input
                type="text"
                value={busquedaEstudiante}
                onChange={e =>
                  setBusquedaEstudiante(
                    e.target.value
                  )
                }
                placeholder="Buscar por nombre, código o cédula..."
                className="flex-1 px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none"
                onKeyDown={e =>
                  e.key === 'Enter' &&
                  (
                    e.preventDefault(),
                    handleBuscarEstudiante()
                  )
                }
              />

              <button
                type="button"
                onClick={handleBuscarEstudiante}
                disabled={
                  buscandoEstudiante ||
                  !busquedaEstudiante.trim()
                }
                className="px-4 py-2 bg-blue-600 text-white text-xs font-bold rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {buscandoEstudiante
                  ? '🔍 Buscando...'
                  : '🔍 Buscar'}
              </button>
            </div>

            {estudiantesEncontrados.length > 0 && (
              <div className="border border-gray-200 rounded-lg max-h-48 overflow-y-auto mb-4">
                {estudiantesEncontrados.map(
                  est => (
                    <div
                      key={est.idestudiante}
                      onClick={() =>
                        handleSeleccionarEstudiante(
                          est
                        )
                      }
                      className="p-3 hover:bg-emerald-50 cursor-pointer border-b last:border-b-0 transition-colors"
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-semibold text-gray-900 text-xs">
                            {est.estudiante}
                          </p>

                          <p className="text-[10px] text-gray-500">
                            Código:{' '}
                            <span className="font-mono font-bold">
                              {est.codigo}
                            </span>{' '}
                            | Doc:{' '}
                            <span className="font-mono">
                              {est.num_Documento ||
                                'N/A'}
                            </span>
                          </p>
                        </div>

                        <span className="text-[10px] text-emerald-600 font-bold">
                          Seleccionar →
                        </span>
                      </div>
                    </div>
                  )
                )}
              </div>
            )}

            {estudianteSeleccionado && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">

                <div>
                  <p className="text-[10px] text-gray-500 uppercase font-bold">
                    Código
                  </p>

                  <p className="font-mono font-bold text-emerald-700">
                    {estudianteSeleccionado.codigo}
                  </p>
                </div>

                <div className="md:col-span-2">
                  <p className="text-[10px] text-gray-500 uppercase font-bold">
                    Nombre Completo
                  </p>

                  <p className="font-semibold text-gray-900">
                    {estudianteSeleccionado.estudiante}
                  </p>
                </div>

                <div>
                  <p className="text-[10px] text-gray-500 uppercase font-bold">
                    Documento
                  </p>

                  <p className="font-mono">
                    {estudianteSeleccionado.num_Documento ||
                      'N/A'}
                  </p>
                </div>

                <div>
                  <p className="text-[10px] text-gray-500 uppercase font-bold">
                    Teléfono
                  </p>

                  <p className="font-mono">
                    {estudianteSeleccionado.telefono ||
                      'N/A'}
                  </p>
                </div>

                <div>
                  <p className="text-[10px] text-gray-500 uppercase font-bold">
                    Padre/Tutor
                  </p>

                  <p className="font-mono">
                    {estudianteSeleccionado.codigo_Padre ||
                      'N/A'}
                  </p>
                </div>

              </div>
            )}
          </div>

          <div className="bg-white rounded-xl shadow border border-gray-100 p-5">
            <h3 className="text-sm font-bold text-emerald-800 pb-2 border-b mb-4">
              📚 2. Datos de la Inscripción
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">
                  Curso <span className="text-red-500">*</span>
                </label>

                <select
                  name="idcurso"
                  value={form.idcurso}
                  onChange={handleChange}
                  required
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none bg-white"
                >
                  <option value={0}>
                    {cursos.length === 0
                      ? 'No hay cursos disponibles'
                      : '-- Seleccionar Curso --'}
                  </option>

                  {cursos.map(c => (
                    <option
                      key={c.idcurso}
                      value={c.idcurso}
                    >
                      {c.codigo} - {c.curso} ({c.nivel})
                    </option>
                  ))}
                </select>

                {cursos.length === 0 && (
                  <p className="text-[9px] text-red-500 mt-1">
                    No se cargaron cursos. Revisa datos, permisos o conexión.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">
                  Instructor <span className="text-red-500">*</span>
                </label>

                <select
                  name="idinstructor"
                  value={form.idinstructor}
                  onChange={handleChange}
                  required
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none bg-white"
                >
                  <option value={0}>
                    {instructores.length === 0
                      ? 'No hay instructores disponibles'
                      : '-- Seleccionar Instructor --'}
                  </option>

                  {instructores.map(i => (
                    <option
                      key={i.idempleado}
                      value={i.idempleado}
                    >
                      {i.nombreCompleto} ({i.numDoc})
                    </option>
                  ))}
                </select>

                {instructores.length === 0 && (
                  <p className="text-[9px] text-red-500 mt-1">
                    No se cargaron instructores. Revisa datos, permisos o conexión.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">
                  Fecha de Inscripción <span className="text-red-500">*</span>
                </label>

                <input
                  type="date"
                  name="fecha"
                  value={form.fecha}
                  onChange={handleChange}
                  required
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none"
                />
              </div>

              <div className="flex items-center pt-5">
                <input
                  type="checkbox"
                  id="isFacturaAutomatica"
                  name="isFacturaAutomatica"
                  checked={
                    form.isFacturaAutomatica
                  }
                  onChange={handleChange}
                  className="h-4 w-4 rounded border-gray-300 text-emerald-600"
                />

                <label
                  htmlFor="isFacturaAutomatica"
                  className="ml-2 text-xs font-medium text-gray-700 cursor-pointer"
                >
                  Generar factura automáticamente al inscribir
                </label>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">
                  Fecha de Inicio del Curso
                </label>

                <input
                  type="date"
                  name="fecha1"
                  value={form.fecha1 || ''}
                  onChange={handleChange}
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">
                  Fecha de Fin del Curso
                </label>

                <input
                  type="date"
                  name="fecha2"
                  value={form.fecha2 || ''}
                  onChange={handleChange}
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none"
                />
              </div>

            </div>
          </div>

          <div className="flex justify-end gap-2">

            <button
              type="button"
              onClick={() =>
                navigate(
                  '/educacion/inscripciones'
                )
              }
              className="px-6 py-2 bg-gray-200 text-gray-700 text-xs font-bold rounded-lg hover:bg-gray-300"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2 bg-emerald-600 text-white text-xs font-bold rounded-lg hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed shadow"
            >
              {saving
                ? '⏳ Guardando...'
                : isEditing
                  ? '💾 Actualizar Inscripción'
                  : '💾 Guardar Inscripción'}
            </button>

          </div>

        </form>
      </div>
    </div>
  );
}
