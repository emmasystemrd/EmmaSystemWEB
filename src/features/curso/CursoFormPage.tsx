import { useState, useEffect, type ChangeEvent } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  cursoApi,
  type CursoSaveDto
} from '../../api/curso.api';
import {
  empleadoApi,
  type InstructorDto
} from '../../api/empleado.api';

const initialForm: CursoSaveDto = {
  codigo: '',
  curso: '',
  descripcion: '',
  nivel: '',
  horario: '',
  valor_Inscripcion: 0,
  valor_Mensual: 0,
  fecha_Inicio: null,
  fecha_Final: null,
  cupo_Maximo: 10,
  idinstructor: 0,
  estado: 'A',
  detalles: [],
};

export default function CursoFormPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const isEditing = Boolean(id);

  const [form, setForm] =
    useState<CursoSaveDto>(initialForm);

  const [instructores, setInstructores] =
    useState<InstructorDto[]>([]);

  const [niveles, setNiveles] =
    useState<string[]>([]);

  const [nivelSeleccionado, setNivelSeleccionado] =
    useState('');

  const [nivelOtro, setNivelOtro] =
    useState('');

  const [loading, setLoading] =
    useState(false);

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState('');

  const [success, setSuccess] =
    useState('');

  useEffect(() => {
    const cargarDatos = async () => {
      setLoading(true);
      setError('');

      try {
        const [
          instRes,
          nivelesRes
        ] = await Promise.all([
          empleadoApi.getInstructores(),
          cursoApi.getNiveles()
        ]);

        setInstructores(instRes.data);
        setNiveles(nivelesRes.data);

        if (isEditing && id) {
          const { data } =
            await cursoApi.getById(
              parseInt(id)
            );

          const nivelExiste =
            nivelesRes.data.some(
              nivel =>
                nivel.toLowerCase() ===
                data.nivel.toLowerCase()
            );

          setForm({
            codigo: data.codigo,
            curso: data.curso,
            descripcion: data.descripcion,
            nivel: data.nivel,
            horario: data.horario,
            valor_Inscripcion:
              data.valor_Inscripcion,
            valor_Mensual:
              data.valor_Mensual,

            fecha_Inicio:
              data.fecha_Inicio
                ? String(
                    data.fecha_Inicio
                  ).split('T')[0]
                : null,

            fecha_Final:
              data.fecha_Final
                ? String(
                    data.fecha_Final
                  ).split('T')[0]
                : null,

            cupo_Maximo:
              data.cupo_Maximo,

            idinstructor:
              data.idinstructor,

            estado:
              data.estado,

            detalles:
              data.detalles || [],
          });

          if (nivelExiste) {
            setNivelSeleccionado(
              data.nivel
            );
            setNivelOtro('');
          } else {
            setNivelSeleccionado('OTRO');
            setNivelOtro(data.nivel);
          }

        } else {
          const seqRes =
            await cursoApi.getSecuencia();

          setForm(prev => ({
            ...prev,
            codigo:
              `CUR${String(
                seqRes.data
              ).padStart(4, '0')}`,
          }));

          if (
            nivelesRes.data.length > 0
          ) {
            setNivelSeleccionado(
              nivelesRes.data[0]
            );

            setForm(prev => ({
              ...prev,
              nivel:
                nivelesRes.data[0]
            }));
          }
        }

      } catch (err: any) {
        setError(
          err.response?.data?.message ||
          'Error al cargar datos'
        );
      } finally {
        setLoading(false);
      }
    };

    cargarDatos();
  }, [id, isEditing]);

  const handleChange = (
    e: ChangeEvent<
      HTMLInputElement |
      HTMLSelectElement |
      HTMLTextAreaElement
    >
  ) => {
    const {
      name,
      value
    } = e.target;

    setForm(prev => ({
      ...prev,
      [name]:
        [
          'cupo_Maximo',
          'idinstructor'
        ].includes(name)
          ? parseInt(value) || 0
          : value
    }));
  };

  const handleNivelChange = (
    e: ChangeEvent<HTMLSelectElement>
  ) => {
    const value = e.target.value;

    setNivelSeleccionado(value);

    if (value === 'OTRO') {
      setNivelOtro('');

      setForm(prev => ({
        ...prev,
        nivel: ''
      }));
    } else {
      setNivelOtro('');

      setForm(prev => ({
        ...prev,
        nivel: value
      }));
    }
  };

  const handleNivelOtroChange = (
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const value = e.target.value;

    setNivelOtro(value);

    setForm(prev => ({
      ...prev,
      nivel: value
    }));
  };

  const agregarDetalle = () => {
    setForm(prev => ({
      ...prev,
      detalles: [
        ...prev.detalles,
        { nombre: '' }
      ]
    }));
  };

  const actualizarDetalle = (
    index: number,
    nombre: string
  ) => {
    setForm(prev => {
      const nuevos = [
        ...prev.detalles
      ];

      nuevos[index] = {
        ...nuevos[index],
        nombre
      };

      return {
        ...prev,
        detalles: nuevos
      };
    });
  };

  const eliminarDetalle = (
    index: number
  ) => {
    setForm(prev => ({
      ...prev,
      detalles:
        prev.detalles.filter(
          (_, i) => i !== index
        )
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
      if (!form.codigo.trim()) {
        throw new Error(
          'El código es obligatorio'
        );
      }

      if (!form.curso.trim()) {
        throw new Error(
          'El nombre del curso es obligatorio'
        );
      }

      if (!form.nivel.trim()) {
        throw new Error(
          'Debe seleccionar o escribir un nivel'
        );
      }

      if (form.idinstructor <= 0) {
        throw new Error(
          'Debe seleccionar un instructor'
        );
      }

      if (
        form.fecha_Inicio &&
        form.fecha_Final &&
        form.fecha_Final <
          form.fecha_Inicio
      ) {
        throw new Error(
          'La fecha final no puede ser menor que la fecha de inicio'
        );
      }

      const datosEnviar: CursoSaveDto = {
        ...form,
        nivel: form.nivel.trim(),
        detalles:
          form.detalles.filter(
            d =>
              d.nombre.trim() !== ''
          )
      };

      if (isEditing) {
        await cursoApi.update(
          parseInt(id!),
          datosEnviar
        );

        setSuccess(
          '✅ Curso actualizado correctamente'
        );
      } else {
        await cursoApi.create(
          datosEnviar
        );

        setSuccess(
          '✅ Curso creado correctamente'
        );
      }

      setTimeout(
        () => navigate('/cursos'),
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
                  ? '✏️ Editar Curso'
                  : '➕ Nuevo Curso'}
              </h1>

              <p className="text-emerald-100 text-xs">
                {isEditing
                  ? 'Modifica los datos del curso'
                  : 'Registra un nuevo curso en el sistema'}
              </p>

            </div>

            <button
              onClick={() =>
                navigate('/cursos')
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

        <form
          onSubmit={handleSubmit}
          className="space-y-4"
        >

          <div className="bg-white rounded-xl shadow border border-gray-100 p-5">

            <h3 className="text-sm font-bold text-emerald-800 pb-2 border-b mb-4">
              📋 Información Básica
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">
                  Código{' '}
                  <span className="text-red-500">
                    *
                  </span>
                </label>

                <input
                  type="text"
                  name="codigo"
                  value={form.codigo}
                  onChange={handleChange}
                  required
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">
                  Nombre del Curso{' '}
                  <span className="text-red-500">
                    *
                  </span>
                </label>

                <input
                  type="text"
                  name="curso"
                  value={form.curso}
                  onChange={handleChange}
                  required
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none"
                />
              </div>

              <div className="md:col-span-2">

                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">
                  Descripción
                </label>

                <textarea
                  name="descripcion"
                  value={form.descripcion}
                  onChange={handleChange}
                  rows={2}
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none resize-none"
                />

              </div>

              <div>

                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">
                  Nivel{' '}
                  <span className="text-red-500">
                    *
                  </span>
                </label>

                <select
                  value={nivelSeleccionado}
                  onChange={handleNivelChange}
                  required
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none bg-white"
                >

                  <option value="">
                    -- Seleccione un nivel --
                  </option>

                  {niveles.map(nivel => (
                    <option
                      key={nivel}
                      value={nivel}
                    >
                      {nivel}
                    </option>
                  ))}

                  <option value="OTRO">
                    ➕ Otro
                  </option>

                </select>

              </div>

              {nivelSeleccionado ===
                'OTRO' && (
                <div>

                  <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">
                    Especifique el nivel{' '}
                    <span className="text-red-500">
                      *
                    </span>
                  </label>

                  <input
                    type="text"
                    value={nivelOtro}
                    onChange={
                      handleNivelOtroChange
                    }
                    required
                    placeholder="Ej: Técnico, Profesional, Especializado..."
                    className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none"
                  />

                </div>
              )}

              <div>

                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">
                  Horario
                </label>

                <input
                  type="text"
                  name="horario"
                  value={form.horario}
                  onChange={handleChange}
                  placeholder="Ej: Lunes y Miércoles 6-8PM"
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none"
                />

              </div>

            </div>

          </div>

          <div className="bg-white rounded-xl shadow border border-gray-100 p-5">

            <h3 className="text-sm font-bold text-emerald-800 pb-2 border-b mb-4">
              📅 Fechas, Cupo y Asignación
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">

              <div>

                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">
                  Fecha de Inicio
                </label>

                <input
                  type="date"
                  name="fecha_Inicio"
                  value={
                    form.fecha_Inicio || ''
                  }
                  onChange={handleChange}
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none"
                />

              </div>

              <div>

                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">
                  Fecha Final
                </label>

                <input
                  type="date"
                  name="fecha_Final"
                  value={
                    form.fecha_Final || ''
                  }
                  onChange={handleChange}
                  min={
                    form.fecha_Inicio ||
                    undefined
                  }
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none"
                />

              </div>

              <div>

                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">
                  Cupo Máximo
                </label>

                <input
                  type="number"
                  name="cupo_Maximo"
                  value={form.cupo_Maximo}
                  onChange={handleChange}
                  min="1"
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none font-mono"
                />

              </div>

              <div>

                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">
                  Instructor{' '}
                  <span className="text-red-500">
                    *
                  </span>
                </label>

                <select
                  name="idinstructor"
                  value={
                    form.idinstructor
                  }
                  onChange={handleChange}
                  required
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none bg-white"
                >

                  <option value={0}>
                    -- Seleccione un instructor --
                  </option>

                  {instructores.map(inst => (
                    <option
                      key={
                        inst.idempleado
                      }
                      value={
                        inst.idempleado
                      }
                    >
                      {inst.nombreCompleto} (
                      {inst.numDoc})
                    </option>
                  ))}

                </select>

              </div>

              <div>

                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">
                  Estado
                </label>

                <select
                  name="estado"
                  value={form.estado}
                  onChange={handleChange}
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none bg-white"
                >

                  <option value="A">
                    ✅ Activo
                  </option>

                  <option value="I">
                    ⏸️ Inactivo
                  </option>

                </select>

              </div>

            </div>

          </div>

          <div className="bg-white rounded-xl shadow border border-gray-100 p-5">

            <div className="flex justify-between items-center pb-2 border-b mb-4">

              <h3 className="text-sm font-bold text-emerald-800">
                📚 Temario del Curso
              </h3>

              <button
                type="button"
                onClick={
                  agregarDetalle
                }
                className="px-3 py-1.5 bg-emerald-600 text-white text-[10px] font-bold rounded-lg hover:bg-emerald-700"
              >
                ➕ Agregar Tema
              </button>

            </div>

            {form.detalles.length ===
            0 ? (

              <div className="text-center py-8 text-gray-400 text-xs">

                <div className="text-3xl mb-2">
                  📖
                </div>

                No hay temas agregados. Haz clic en
                "Agregar Tema" para comenzar.

              </div>

            ) : (

              <div className="space-y-2">

                {form.detalles.map(
                  (detalle, index) => (

                    <div
                      key={index}
                      className="flex items-center gap-2 bg-gray-50 rounded-lg p-2"
                    >

                      <span className="text-xs font-bold text-emerald-700 w-8 text-center">
                        {index + 1}.
                      </span>

                      <input
                        type="text"
                        value={
                          detalle.nombre
                        }
                        onChange={e =>
                          actualizarDetalle(
                            index,
                            e.target.value
                          )
                        }
                        placeholder={`Tema ${
                          index + 1
                        }`}
                        className="flex-1 px-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none"
                      />

                      <button
                        type="button"
                        onClick={() =>
                          eliminarDetalle(
                            index
                          )
                        }
                        className="p-1.5 text-red-600 hover:text-red-800"
                        title="Eliminar"
                      >
                        🗑️
                      </button>

                    </div>

                  )
                )}

              </div>

            )}

          </div>

          <div className="flex justify-end gap-2">

            <button
              type="button"
              onClick={() =>
                navigate('/cursos')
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
                ? '💾 Actualizar Curso'
                : '💾 Guardar Curso'}
            </button>

          </div>

        </form>

      </div>

    </div>
  );
}