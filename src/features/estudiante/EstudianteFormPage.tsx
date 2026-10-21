import { useState, useEffect, type ChangeEvent } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { estudianteApi, type EstudianteSaveDto } from '../../api/estudiante.api';
import { ubicacionApi, type ProvinciaDto, type MunicipioDto, type SectorDto, type NacionalidadDto } from '../../api/ubicacion.api';
import type { TutorBusquedaDto } from '../../api/cliente.api';
import TutorSearchModal from './TutorSearchModal';

interface TutorSeleccionado {
  idcliente: number;
  nombre: string;
  documento: string;
  telefono: string;
}

const calcularEdad = (fecha: string): number | null => {
    if (!fecha) return null;

    const nac = new Date(fecha + 'T00:00:00');
    if (isNaN(nac.getTime())) return null;

    const hoy = new Date();
    let edad = hoy.getFullYear() - nac.getFullYear();
    const mes = hoy.getMonth() - nac.getMonth();

    if (mes < 0 || (mes === 0 && hoy.getDate() < nac.getDate())) {
        edad--;
    }

    return edad;
};

const esMayorDeEdad = (fecha: string): boolean => {
    const edad = calcularEdad(fecha);
    return edad !== null && edad >= 18;
};

const initialForm: EstudianteSaveDto = {
  codigo: '', nombres: '', apellido1: '', apellido2: '', sexo: 'M',
  foto: null, tipo_Doc: 1, num_Documento: '', lugar_Nacimiento: null, // ✅ null en lugar de ''
  telefono: '', celular: '', nacionalidad: null, fecha_Nacimiento: '',
  tipo_Sangre: '', email: '', direccion: '', provincia: null,
  municipio: null, sector: null, alergico: 'Ninguna', medicamentos_que_usa: 'Ninguno',
  idcliente: null, parentesco: null, estado: 'A'
};

export default function EstudianteFormPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEditing = Boolean(id);
  const [form, setForm] = useState<EstudianteSaveDto>(initialForm);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [fotoPreview, setFotoPreview] = useState<string>('');

  const [provincias, setProvincias] = useState<ProvinciaDto[]>([]);
  const [municipios, setMunicipios] = useState<MunicipioDto[]>([]);
  const [sectores, setSectores] = useState<SectorDto[]>([]);
  const [nacionalidades, setNacionalidades] = useState<NacionalidadDto[]>([]);
  const [tutorSeleccionado, setTutorSeleccionado] = useState<TutorSeleccionado | null>(null);
  const [modalTutorAbierto, setModalTutorAbierto] = useState(false);

    useEffect(() => {
    const cargarDatosIniciales = async () => {
      try {
        const [provRes, nacRes] = await Promise.all([
          ubicacionApi.getProvincias(),
          ubicacionApi.getNacionalidades(),
        ]);
        setProvincias(provRes.data);
        setNacionalidades(nacRes.data);
      } catch (err) {
        console.error('Error cargando datos iniciales', err);
      }
    };
    cargarDatosIniciales();
  }, []);

  useEffect(() => {
    if (!isEditing) return;
    let cancelado = false;

    const cargarEstudiante = async () => {
      setLoading(true);
      try {
        const idEst = parseInt(id!);
        const { data } = await estudianteApi.getById(idEst);

        const [munRes, secRes] = await Promise.all([
          data.provincia ? ubicacionApi.getMunicipios(data.provincia) : Promise.resolve(null),
          data.municipio ? ubicacionApi.getSectores(data.municipio) : Promise.resolve(null),
        ]);
        if (cancelado) return;

        setMunicipios(munRes?.data ?? []);
        setSectores(secRes?.data ?? []);

        const idTutor = data.idcliente && data.idcliente > 0 ? data.idcliente : null;
        setTutorSeleccionado(
          idTutor
            ? {
                idcliente: idTutor,
                nombre: data.tutor_Nombre || data.codigo_Padre || `Tutor #${idTutor}`,
                documento: data.tutor_Documento || '',
                telefono: data.tutor_Telefono || '',
              }
            : null
        );

        setForm({
          ...initialForm,
          ...data,
          idcliente: idTutor,
          fecha_Nacimiento: data.fecha_Nacimiento ? String(data.fecha_Nacimiento).split('T')[0] : '',
        });

        if (data.tieneFoto) {
          const res = await estudianteApi.getFoto(idEst);
          if (!cancelado) setFotoPreview(`data:image/jpeg;base64,${res.data.foto}`);
        }
      } catch (err: any) {
        if (!cancelado) setError(err.response?.data?.message || 'Error al cargar');
      } finally {
        if (!cancelado) setLoading(false);
      }
    };

    cargarEstudiante();
    return () => { cancelado = true; };
  }, [id, isEditing]);

  const mayorDeEdad = esMayorDeEdad(form.fecha_Nacimiento || '');

  const cambiarProvincia = (value: string) => {
    const idProv = value === '' ? null : parseInt(value);
    setForm(prev => ({ ...prev, provincia: idProv, municipio: null, sector: null }));
    setSectores([]);
    if (idProv) {
      ubicacionApi.getMunicipios(idProv)
        .then(res => setMunicipios(res.data))
        .catch(() => setMunicipios([]));
    } else {
      setMunicipios([]);
    }
  };

  const cambiarMunicipio = (value: string) => {
    const idMun = value === '' ? null : parseInt(value);
    setForm(prev => ({ ...prev, municipio: idMun, sector: null }));
    if (idMun) {
      ubicacionApi.getSectores(idMun)
        .then(res => setSectores(res.data))
        .catch(() => setSectores([]));
    } else {
      setSectores([]);
    }
  };

  const seleccionarTutor = (t: TutorBusquedaDto) => {
    setTutorSeleccionado({
      idcliente: t.idcliente,
      nombre: t.razon_Social || t.nombre_Comercial || `Tutor #${t.idcliente}`,
      documento: t.num_Documento || '',
      telefono: t.telefono || '',
    });
    setForm(prev => ({ ...prev, idcliente: t.idcliente }));
    setModalTutorAbierto(false);
  };

  const quitarTutor = () => {
    setTutorSeleccionado(null);
    setForm(prev => ({ ...prev, idcliente: null }));
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;

    if (name === 'provincia') { cambiarProvincia(value); return; }
    if (name === 'municipio') { cambiarMunicipio(value); return; }

    if (name === 'fecha_Nacimiento' && esMayorDeEdad(value) && form.tipo_Doc === 3) {
      setForm(prev => ({ ...prev, fecha_Nacimiento: value, tipo_Doc: 1 }));
      return;
    }

    setForm(prev => ({
      ...prev,
      [name]: ['tipo_Doc', 'nacionalidad', 'lugar_Nacimiento', 'sector', 'idcliente', 'parentesco'].includes(name)
        ? (value === '' ? null : parseInt(value))
        : value
    }));
  };

  const handleFotoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      setFotoPreview(base64String);
      setForm(prev => ({ ...prev, foto: base64String.split(',')[1] }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');

    try {
        if (!form.nombres.trim() || !form.apellido1.trim()) {
            throw new Error('Nombres y Apellidos son obligatorios');
        }

        if (mayorDeEdad && form.tipo_Doc === 3) {
            throw new Error('El estudiante mayor de edad no puede tener Acta de Nacimiento. Seleccione Cédula o Pasaporte.');
        }

        if (mayorDeEdad && (form.tipo_Doc === 1 || form.tipo_Doc === 2) && !form.num_Documento.trim()) {
            throw new Error('El número de documento es obligatorio para estudiantes mayores de edad.');
        }

        const payload = {
            ...form,
            fecha_Nacimiento: form.fecha_Nacimiento || null
        };

        if (isEditing) {
            await estudianteApi.update(parseInt(id!), payload);
            setSuccess('✅ Estudiante actualizado correctamente');
        } else {
            await estudianteApi.create(payload);
            setSuccess('✅ Estudiante registrado correctamente');
        }

        setTimeout(() => navigate('/educacion/estudiantes'), 1500);
    } catch (err: any) {
        const data = err.response?.data;
        const msg =
            data?.message ||
            (data?.errors
                ? Object.values(data.errors).flat().join(' ')
                : err.message || 'Error al guardar');

        setError(msg);
    } finally {
        setSaving(false);
    }
};

  if (loading) return <div className="p-12 text-center text-gray-500">Cargando...</div>;

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-amber-50 py-4 px-3">
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="bg-gradient-to-r from-emerald-800 to-emerald-700 rounded-xl shadow-md overflow-hidden">
          <div className="px-6 py-4 flex justify-between items-center">
            <div>
              <h1 className="text-xl font-bold text-white">{isEditing ? '✏️ Editar Estudiante' : '➕ Nuevo Estudiante'}</h1>
              <p className="text-emerald-100 text-xs">{isEditing ? 'Modifica los datos del estudiante' : 'Registra un nuevo estudiante en el sistema'}</p>
            </div>
            <button onClick={() => navigate('/educacion/estudiantes')} className="px-4 py-2 bg-white text-emerald-700 text-xs font-bold rounded-lg hover:bg-emerald-50 shadow">
              ← Volver
            </button>
          </div>
        </div>

        {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs text-center">⚠️ {error}</div>}
        {success && <div className="p-3 bg-green-50 border border-green-200 text-green-700 rounded-lg text-xs text-center animate-bounce">{success}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Sección 1: Datos Personales */}
          <div className="bg-white rounded-xl shadow border border-gray-100 p-5">
            <h3 className="text-sm font-bold text-emerald-800 pb-2 border-b mb-4">👤 Datos Personales</h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="md:col-span-1 flex flex-col items-center">
                <div className="w-32 h-32 rounded-full border-2 border-dashed border-gray-300 flex items-center justify-center bg-gray-50 overflow-hidden mb-2">
                  {fotoPreview ? <img src={fotoPreview} alt="Preview" className="w-full h-full object-cover" /> : <span className="text-gray-400 text-xs text-center">Sin foto</span>}
                </div>
                <label className="cursor-pointer px-3 py-1.5 bg-emerald-50 text-emerald-700 text-[10px] font-bold rounded-lg hover:bg-emerald-100 border border-emerald-200">
                  📷 Subir Foto
                  <input type="file" accept="image/*" onChange={handleFotoChange} className="hidden" />
                </label>
              </div>
              <div className="md:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">Nombres <span className="text-red-500">*</span></label>
                  <input type="text" name="nombres" value={form.nombres} onChange={handleChange} required className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">Primer Apellido <span className="text-red-500">*</span></label>
                  <input type="text" name="apellido1" value={form.apellido1} onChange={handleChange} required className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">Segundo Apellido</label>
                  <input type="text" name="apellido2" value={form.apellido2} onChange={handleChange} className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">Sexo</label>
                  <select name="sexo" value={form.sexo} onChange={handleChange} className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none bg-white">
                    <option value="M">Masculino</option>
                    <option value="F">Femenino</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">Fecha de Nacimiento</label>
                  <input type="date" name="fecha_Nacimiento" value={form.fecha_Nacimiento || ''} onChange={handleChange} className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">Nacionalidad</label>
                  <select name="nacionalidad" value={form.nacionalidad || ''} onChange={handleChange} className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none bg-white">
                    <option value="">Seleccionar</option>
                    {nacionalidades.map(n => <option key={n.idnacionalidad} value={n.idnacionalidad}>{n.nacionalidad}</option>)}
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Sección 2: Documento y Contacto */}
          <div className="bg-white rounded-xl shadow border border-gray-100 p-5">
            <h3 className="text-sm font-bold text-emerald-800 pb-2 border-b mb-4">📄 Documento y Contacto</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">Tipo Documento</label>
                <select
    name="tipo_Doc"
    value={form.tipo_Doc}
    onChange={handleChange}
    className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none bg-white"
>
    <option value={1}>Cédula</option>
    <option value={2}>Pasaporte</option>
    <option value={3} disabled={mayorDeEdad}>Acta de Nacimiento</option>
</select>

{mayorDeEdad && form.tipo_Doc === 3 && (
    <p className="text-[10px] text-red-600 mt-1">
        Mayor de edad: debe seleccionar Cédula o Pasaporte.
    </p>
)}
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">Número de Documento</label>
                <input type="text" name="num_Documento" value={form.num_Documento} onChange={handleChange} className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none font-mono" />
              </div>
              {/* ✅ CAMBIO: Lugar de Nacimiento ahora es SELECT de Provincias */}
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">Lugar de Nacimiento (Provincia)</label>
                <select
                  name="lugar_Nacimiento"
                  value={form.lugar_Nacimiento || ''}
                  onChange={handleChange}
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none bg-white"
                >
                  <option value="">-- Seleccionar Provincia --</option>
                  {provincias.map(p => (
                    <option key={`nac-${p.idprovincia}`} value={p.idprovincia}>
                      {p.provincia}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">Teléfono</label>
                <input type="text" name="telefono" value={form.telefono} onChange={handleChange} className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none font-mono" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">Celular</label>
                <input type="text" name="celular" value={form.celular} onChange={handleChange} className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none font-mono" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">Email</label>
                <input type="email" name="email" value={form.email} onChange={handleChange} className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none" />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">Dirección</label>
                <input type="text" name="direccion" value={form.direccion} onChange={handleChange} className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none" />
              </div>
            </div>
          </div>

          {/* Sección: Ubicación */}
          <div className="bg-white rounded-xl shadow border border-gray-100 p-5">
            <h3 className="text-sm font-bold text-emerald-800 pb-2 border-b mb-4">📍 Ubicación</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">Provincia</label>
                <select name="provincia" value={form.provincia || ''} onChange={handleChange} className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none bg-white">
                  <option value="">Seleccionar</option>
                  {provincias.map(p => <option key={p.idprovincia} value={p.idprovincia}>{p.provincia}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">Municipio</label>
                <select name="municipio" value={form.municipio || ''} onChange={handleChange} disabled={!form.provincia} className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none bg-white disabled:bg-gray-100">
                  <option value="">Seleccionar</option>
                  {municipios.map(m => <option key={m.idmunicipio} value={m.idmunicipio}>{m.municipio}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">Sector</label>
                <select name="sector" value={form.sector || ''} onChange={handleChange} disabled={!form.municipio} className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none bg-white disabled:bg-gray-100">
                  <option value="">Seleccionar</option>
                  {sectores.map(s => <option key={s.idsector} value={s.idsector}>{s.sector}</option>)}
                </select>
              </div>
            </div>
          </div>

          {/* Sección 3: Salud y Tutor */}
          <div className="bg-white rounded-xl shadow border border-gray-100 p-5">
            <h3 className="text-sm font-bold text-emerald-800 pb-2 border-b mb-4">🏥 Salud y Tutor</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">Alergico a</label>
                <input type="text" name="alergico" value={form.alergico} onChange={handleChange} className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none" placeholder="Ej: Penicilina, Maní..." />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">Medicamentos que usa</label>
                <input type="text" name="medicamentos_que_usa" value={form.medicamentos_que_usa} onChange={handleChange} className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none" placeholder="Ej: Ninguno, Inhalador..." />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">Tipo de Sangre</label>
                <select name="tipo_Sangre" value={form.tipo_Sangre} onChange={handleChange} className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none bg-white">
                  <option value="">Seleccionar</option>
                  <option value="A+">A+</option><option value="A-">A-</option>
                  <option value="B+">B+</option><option value="B-">B-</option>
                  <option value="AB+">AB+</option><option value="AB-">AB-</option>
                  <option value="O+">O+</option><option value="O-">O-</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">Estado</label>
                <select name="estado" value={form.estado} onChange={handleChange} className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none bg-white">
                  <option value="A">✅ Activo</option>
                  <option value="I">⏸️ Inactivo</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">Tutor / Padre (Cliente)</label>
                <div className="flex items-stretch gap-2">
                  <div className="flex-1 px-3 py-2 text-xs border border-gray-200 rounded-lg bg-gray-50 min-h-[34px] flex items-center">
                    {tutorSeleccionado ? (
                      <div className="flex flex-col">
                        <span className="font-semibold text-gray-900">{tutorSeleccionado.nombre}</span>
                        <span className="text-[10px] text-gray-500 font-mono">
                          Cédula: {tutorSeleccionado.documento || '-'} · Tel: {tutorSeleccionado.telefono || '-'}
                        </span>
                      </div>
                    ) : (
                      <span className="text-gray-400">-- Sin tutor asignado --</span>
                    )}
                  </div>
                  <button type="button" onClick={() => setModalTutorAbierto(true)}
                    className="px-3 py-2 bg-emerald-600 text-white text-[11px] font-bold rounded-lg hover:bg-emerald-700 whitespace-nowrap">
                    🔍 {tutorSeleccionado ? 'Cambiar' : 'Buscar tutor'}
                  </button>
                  {tutorSeleccionado && (
                    <button type="button" onClick={quitarTutor}
                      className="px-3 py-2 bg-gray-200 text-gray-700 text-[11px] font-bold rounded-lg hover:bg-gray-300 whitespace-nowrap">
                      ✕ Quitar
                    </button>
                  )}
                </div>
                <TutorSearchModal
                  open={modalTutorAbierto}
                  onClose={() => setModalTutorAbierto(false)}
                  onSelect={seleccionarTutor}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">Parentesco</label>
                <select name="parentesco" value={form.parentesco || ''} onChange={handleChange} className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none bg-white">
                  <option value="">Seleccionar</option>
                  <option value={1}>Padre</option>
                  <option value={2}>Madre</option>
                  <option value={3}>Tutor Legal</option>
                  <option value={4}>Abuelo/a</option>
                  <option value={5}>Otro</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => navigate('/educacion/estudiantes')} className="px-6 py-2 bg-gray-200 text-gray-700 text-xs font-bold rounded-lg hover:bg-gray-300">Cancelar</button>
            <button type="submit" disabled={saving} className="px-6 py-2 bg-emerald-600 text-white text-xs font-bold rounded-lg hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed shadow">
              {saving ? '⏳ Guardando...' : isEditing ? '💾 Actualizar Estudiante' : '💾 Guardar Estudiante'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}