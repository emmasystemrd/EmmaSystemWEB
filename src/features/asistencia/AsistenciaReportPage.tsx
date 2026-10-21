import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { asistenciaApi, type AsistenciaMatrixDto } from '../../api/asistencia.api';
import { cursoApi, type CursoListadoDto } from '../../api/curso.api';
import { empleadoApi, type InstructorDto } from '../../api/empleado.api';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

const DIAS = Array.from({ length: 31 }, (_, i) => i + 1);
const LETRAS = ['P', 'A', 'E', 'T', 'M', 'N'] as const;

type Letra = typeof LETRAS[number];
type Conteo = Record<Letra, number> & { total: number };

const conteoInicial = (): Conteo => ({
    P: 0,
    A: 0,
    E: 0,
    T: 0,
    M: 0,
    N: 0,
    total: 0
});

const getDia = (row: AsistenciaMatrixDto, dia: number): string => {
    const value = (row as any)[`dia_${dia}`];
    return value ? String(value).trim().toUpperCase() : '';
};

const contarValores = (valores: string[]): Conteo => {
    const conteo = conteoInicial();

    valores.forEach(valor => {
        if ((LETRAS as readonly string[]).includes(valor)) {
            conteo[valor as Letra]++;
            conteo.total++;
        }
    });

    return conteo;
};

export default function AsistenciaReportPage() {
    const navigate = useNavigate();

    const [fecha1, setFecha1] = useState(() => {
        const d = new Date();
        d.setDate(1);
        return d.toISOString().split('T')[0];
    });

    const [fecha2, setFecha2] = useState(
        () => new Date().toISOString().split('T')[0]
    );

    const [idCurso, setIdCurso] = useState<number>(0);
    const [idInstructor, setIdInstructor] = useState<number>(0);

    const [reporte, setReporte] = useState<AsistenciaMatrixDto[]>([]);
    const [cursos, setCursos] = useState<CursoListadoDto[]>([]);
    const [instructores, setInstructores] = useState<InstructorDto[]>([]);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        const cargarSelects = async () => {
            try {
                const [cursosRes, instructoresRes] = await Promise.all([
                    cursoApi.getAll(),
                    empleadoApi.getInstructores()
                ]);

                setCursos(cursosRes.data);
                setInstructores(instructoresRes.data);
            } catch (err) {
                console.error('Error cargando selects:', err);
            }
        };

        cargarSelects();
    }, []);

    const handleGenerarReporte = async () => {
        if (idCurso <= 0 || idInstructor <= 0) {
            setError('⚠️ Debes seleccionar un curso y un instructor');
            return;
        }

        setLoading(true);
        setError('');

        try {
            const { data } = await asistenciaApi.getMatrix({
                fecha1,
                fecha2,
                idCurso,
                idDetalleCurso: null,
                idInstructor,
            });

            setReporte(data);

            if (data.length === 0) {
                setError(
                    'No se encontraron registros de asistencia con los filtros seleccionados.'
                );
            }
        } catch (err: any) {
            setError(
                err.response?.data?.message ||
                'Error al generar el reporte'
            );
        } finally {
            setLoading(false);
        }
    };

    /*
     * ============================================================
     * DÍAS QUE REALMENTE TIENEN ASISTENCIA
     * ============================================================
     */
    const diasConAsistencia = DIAS.filter(dia =>
        reporte.some(r => getDia(r, dia) !== '')
    );

    /*
     * ============================================================
     * TOTALES POR ESTUDIANTE
     * ============================================================
     */
    const totalesFilas = reporte.map(r =>
        contarValores(DIAS.map(dia => getDia(r, dia)))
    );

    /*
     * ============================================================
     * TOTALES POR DÍA
     * ============================================================
     */
    const totalesDias = DIAS.map(dia =>
        contarValores(reporte.map(r => getDia(r, dia)))
    );

    /*
     * ============================================================
     * TOTAL GENERAL DE ASISTENCIAS
     * ============================================================
     */
    const totalGeneral = contarValores(
        reporte.flatMap(r =>
            DIAS.map(dia => getDia(r, dia))
        )
    );

    /*
     * ============================================================
     * TOTALES POR SEXO
     * ============================================================
     */
    const totalMasculino = reporte.filter(
        r => String(r.sexo || '').trim().toUpperCase() === 'M'
    ).length;

    const totalFemenino = reporte.filter(
        r => String(r.sexo || '').trim().toUpperCase() === 'F'
    ).length;

    const totalEstudiantes = reporte.length;

    /*
     * ============================================================
     * EXPORTAR A EXCEL
     * ============================================================
     */
    const exportarAExcel = () => {
        if (reporte.length === 0) return;

        const wb = XLSX.utils.book_new();

        const excelData: any[] = reporte.map((r, idx) => {
            const row: any = {
                Estudiante: r.estudiante,
                Sexo: r.sexo === 'M' ? 'Masculino' : 'Femenino',
                Edad: r.edad,
                Teléfono: r.telefono
            };

            /*
             * Solo exportar días que tienen asistencia
             */
            diasConAsistencia.forEach(dia => {
                row[`Día ${dia}`] = getDia(r, dia) || '';
            });

            const conteo = totalesFilas[idx];

            LETRAS.forEach(letra => {
                row[letra] = conteo[letra];
            });

            row.Total = conteo.total;

            return row;
        });

        /*
         * ========================================================
         * FILA TOTAL GENERAL
         * ========================================================
         */
        const filaTotalGeneral: any = {
            Estudiante: 'TOTAL GENERAL',
            Sexo: '',
            Edad: '',
            Teléfono: ''
        };

        diasConAsistencia.forEach(dia => {
            const idx = DIAS.findIndex(d => d === dia);

            filaTotalGeneral[`Día ${dia}`] =
                totalesDias[idx].total;
        });

        LETRAS.forEach(letra => {
            filaTotalGeneral[letra] = totalGeneral[letra];
        });

        filaTotalGeneral.Total = totalGeneral.total;

        excelData.push(filaTotalGeneral);

        /*
         * ========================================================
         * FILAS DE TOTALES POR TIPO DE ASISTENCIA
         * ========================================================
         */
        LETRAS.forEach(letra => {
            const fila: any = {
                Estudiante: `TOTAL ${letra}`,
                Sexo: '',
                Edad: '',
                Teléfono: ''
            };

            diasConAsistencia.forEach(dia => {
                const idx = DIAS.findIndex(d => d === dia);

                fila[`Día ${dia}`] =
                    totalesDias[idx][letra];
            });

            LETRAS.forEach(l => {
                fila[l] =
                    l === letra
                        ? totalGeneral[letra]
                        : '';
            });

            fila.Total = totalGeneral[letra];

            excelData.push(fila);
        });

        /*
         * ========================================================
         * TOTALES POR SEXO
         * ========================================================
         */
        excelData.push({
            Estudiante: 'MASCULINO',
            Sexo: '',
            Edad: '',
            Teléfono: '',
            Total: totalMasculino
        });

        excelData.push({
            Estudiante: 'FEMENINO',
            Sexo: '',
            Edad: '',
            Teléfono: '',
            Total: totalFemenino
        });

        excelData.push({
            Estudiante: 'TOTAL ESTUDIANTES',
            Sexo: '',
            Edad: '',
            Teléfono: '',
            Total: totalEstudiantes
        });

        const ws = XLSX.utils.json_to_sheet(excelData);

        XLSX.utils.book_append_sheet(
            wb,
            ws,
            'Reporte Asistencia'
        );

        const buf = XLSX.write(wb, {
            bookType: 'xlsx',
            type: 'array'
        });

        saveAs(
            new Blob([buf], {
                type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            }),
            `Reporte_Asistencia_${fecha1}_${fecha2}.xlsx`
        );
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-amber-50 py-4 px-3">
            <div className="max-w-[98%] mx-auto space-y-4">

                {/* =====================================================
                    ENCABEZADO
                ====================================================== */}
                <div className="bg-gradient-to-r from-emerald-800 to-emerald-700 rounded-xl shadow-md overflow-hidden">
                    <div className="px-6 py-4 flex justify-between items-center">
                        <div>
                            <h1 className="text-xl font-bold text-white">
                                📊 Reporte de Asistencia
                            </h1>

                            <p className="text-emerald-100 text-xs">
                                Matrícula de asistencia por días, edad y totales
                            </p>
                        </div>

                        <button
                            onClick={() =>
                                navigate('/educacion/asistencia')
                            }
                            className="px-4 py-2 bg-white text-emerald-700 text-xs font-bold rounded-lg hover:bg-emerald-50 shadow"
                        >
                            ← Volver a Toma de Asistencia
                        </button>
                    </div>
                </div>

                {/* =====================================================
                    FILTROS
                ====================================================== */}
                <div className="bg-white rounded-xl shadow border border-gray-100 p-4">
                    <h3 className="text-sm font-bold text-emerald-800 pb-2 border-b mb-3">
                        🔍 Filtros del Reporte
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">

                        <div>
                            <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-0.5">
                                Desde
                            </label>

                            <input
                                type="date"
                                value={fecha1}
                                onChange={(e) =>
                                    setFecha1(e.target.value)
                                }
                                className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none"
                            />
                        </div>

                        <div>
                            <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-0.5">
                                Hasta
                            </label>

                            <input
                                type="date"
                                value={fecha2}
                                onChange={(e) =>
                                    setFecha2(e.target.value)
                                }
                                className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none"
                            />
                        </div>

                        <div>
                            <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-0.5">
                                Curso
                            </label>

                            <select
                                value={idCurso}
                                onChange={(e) =>
                                    setIdCurso(
                                        parseInt(e.target.value)
                                    )
                                }
                                className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none bg-white"
                            >
                                <option value={0}>
                                    -- Seleccionar Curso --
                                </option>

                                {cursos.map(c => (
                                    <option
                                        key={c.idcurso}
                                        value={c.idcurso}
                                    >
                                        {c.curso}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-0.5">
                                Instructor
                            </label>

                            <select
                                value={idInstructor}
                                onChange={(e) =>
                                    setIdInstructor(
                                        parseInt(e.target.value)
                                    )
                                }
                                className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none bg-white"
                            >
                                <option value={0}>
                                    -- Seleccionar Instructor --
                                </option>

                                {instructores.map(i => (
                                    <option
                                        key={i.idempleado}
                                        value={i.idempleado}
                                    >
                                        {i.nombreCompleto}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="flex gap-1">
                            <button
                                onClick={handleGenerarReporte}
                                disabled={loading}
                                className="flex-1 px-3 py-1.5 bg-emerald-600 text-white text-xs font-bold rounded-lg hover:bg-emerald-700 disabled:opacity-50"
                            >
                                {loading ? '⏳' : '📊'} Generar
                            </button>
                        </div>
                    </div>
                </div>

                {/* =====================================================
                    ERROR
                ====================================================== */}
                {error && (
                    <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs text-center">
                        ⚠️ {error}
                    </div>
                )}

                {/* =====================================================
                    REPORTE
                ====================================================== */}
                {reporte.length > 0 && (
                    <>
                        {/* =================================================
                            RESUMEN
                        ================================================== */}
                        <div className="flex justify-between items-center gap-3">

                            <div className="flex flex-wrap gap-2">

                                {/* SEXO */}
                                <span className="px-2 py-1 bg-blue-50 border border-blue-200 rounded-lg text-xs font-bold text-blue-700">
                                    Masculino: {totalMasculino}
                                </span>

                                <span className="px-2 py-1 bg-pink-50 border border-pink-200 rounded-lg text-xs font-bold text-pink-700">
                                    Femenino: {totalFemenino}
                                </span>

                                <span className="px-2 py-1 bg-gray-50 border border-gray-200 rounded-lg text-xs font-bold text-gray-700">
                                    Total estudiantes: {totalEstudiantes}
                                </span>

                                {/* ASISTENCIA */}
                                {LETRAS.map(letra => (
                                    <span
                                        key={letra}
                                        className="px-2 py-1 bg-white border border-gray-200 rounded-lg text-xs font-bold"
                                    >
                                        {letra}: {totalGeneral[letra]}
                                    </span>
                                ))}

                                <span className="px-2 py-1 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-bold text-emerald-700">
                                    Total asistencia: {totalGeneral.total}
                                </span>
                            </div>

                            <button
                                onClick={exportarAExcel}
                                className="px-4 py-2 bg-green-600 text-white text-xs font-bold rounded-lg hover:bg-green-700 flex items-center gap-2 shadow"
                            >
                                📊 Exportar Excel
                            </button>
                        </div>

                        {/* =================================================
                            TABLA
                        ================================================== */}
                        <div className="bg-white rounded-xl shadow border border-gray-100 overflow-hidden">
                            <div className="overflow-x-auto">

                                <table className="w-full text-xs min-w-max">

                                    <thead className="bg-gray-50 text-gray-700 uppercase text-[10px]">
                                        <tr>

                                            <th className="px-3 py-3 text-left">
                                                Estudiante
                                            </th>

                                            <th className="px-3 py-3 text-center">
                                                Sexo
                                            </th>

                                            <th className="px-3 py-3 text-center">
                                                Edad
                                            </th>

                                            <th className="px-3 py-3 text-left">
                                                Teléfono
                                            </th>

                                            {/* SOLO DÍAS CON ASISTENCIA */}
                                            {diasConAsistencia.map(dia => (
                                                <th
                                                    key={dia}
                                                    className="px-2 py-3 text-center"
                                                >
                                                    Día {dia}
                                                </th>
                                            ))}

                                            {/* TOTALES DE ASISTENCIA */}
                                            {LETRAS.map(letra => (
                                                <th
                                                    key={letra}
                                                    className="px-2 py-3 text-center"
                                                >
                                                    {letra}
                                                </th>
                                            ))}

                                            <th className="px-2 py-3 text-center">
                                                Total
                                            </th>

                                            {/* SEXO */}
                                            <th className="px-2 py-3 text-center">
                                                M
                                            </th>

                                            <th className="px-2 py-3 text-center">
                                                F
                                            </th>

                                            <th className="px-2 py-3 text-center">
                                                Total Est.
                                            </th>

                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-gray-100">

                                        {reporte.map((r, idx) => {

                                            const esMasculino =
                                                String(r.sexo || '')
                                                    .trim()
                                                    .toUpperCase() === 'M';

                                            const esFemenino =
                                                String(r.sexo || '')
                                                    .trim()
                                                    .toUpperCase() === 'F';

                                            return (
                                                <tr
                                                    key={idx}
                                                    className="hover:bg-gray-50"
                                                >

                                                    <td className="px-3 py-2 font-semibold text-gray-900 whitespace-nowrap">
                                                        {r.estudiante}
                                                    </td>

                                                    <td className="px-3 py-2 text-center">
                                                        {r.sexo || '-'}
                                                    </td>

                                                    <td className="px-3 py-2 text-center">
                                                        {r.edad}
                                                    </td>

                                                    <td className="px-3 py-2 font-mono whitespace-nowrap">
                                                        {r.telefono || '-'}
                                                    </td>

                                                    {/* DÍAS */}
                                                    {diasConAsistencia.map(dia => (
                                                        <td
                                                            key={dia}
                                                            className="px-2 py-2 text-center font-bold"
                                                        >
                                                            {getDia(r, dia) || '-'}
                                                        </td>
                                                    ))}

                                                    {/* TOTALES ASISTENCIA */}
                                                    {LETRAS.map(letra => (
                                                        <td
                                                            key={letra}
                                                            className="px-2 py-2 text-center"
                                                        >
                                                            {totalesFilas[idx][letra]}
                                                        </td>
                                                    ))}

                                                    <td className="px-2 py-2 text-center font-bold">
                                                        {totalesFilas[idx].total}
                                                    </td>

                                                    {/* M */}
                                                    <td className="px-2 py-2 text-center">
                                                        {esMasculino ? 1 : 0}
                                                    </td>

                                                    {/* F */}
                                                    <td className="px-2 py-2 text-center">
                                                        {esFemenino ? 1 : 0}
                                                    </td>

                                                    {/* TOTAL ESTUDIANTE */}
                                                    <td className="px-2 py-2 text-center font-bold">
                                                        1
                                                    </td>

                                                </tr>
                                            );
                                        })}

                                    </tbody>

                                    {/* =================================================
                                        PIE DE TABLA
                                    ================================================== */}
                                    <tfoot className="bg-emerald-50 font-bold">

                                        <tr>

                                            <td
                                                colSpan={4}
                                                className="px-3 py-2 text-right uppercase"
                                            >
                                                Totales
                                            </td>

                                            {/* DÍAS */}
                                            {diasConAsistencia.map(dia => {

                                                const idx =
                                                    DIAS.findIndex(
                                                        d => d === dia
                                                    );

                                                return (
                                                    <td
                                                        key={dia}
                                                        className="px-2 py-2 text-center"
                                                    >
                                                        {totalesDias[idx].total}
                                                    </td>
                                                );
                                            })}

                                            {/* ASISTENCIAS */}
                                            {LETRAS.map(letra => (
                                                <td
                                                    key={letra}
                                                    className="px-2 py-2 text-center"
                                                >
                                                    {totalGeneral[letra]}
                                                </td>
                                            ))}

                                            <td className="px-2 py-2 text-center">
                                                {totalGeneral.total}
                                            </td>

                                            {/* M */}
                                            <td className="px-2 py-2 text-center">
                                                {totalMasculino}
                                            </td>

                                            {/* F */}
                                            <td className="px-2 py-2 text-center">
                                                {totalFemenino}
                                            </td>

                                            {/* TOTAL ESTUDIANTES */}
                                            <td className="px-2 py-2 text-center">
                                                {totalEstudiantes}
                                            </td>

                                        </tr>

                                    </tfoot>

                                </table>
                            </div>
                        </div>
                    </>
                )}

                {/* =====================================================
                    SIN RESULTADOS
                ====================================================== */}
                {!loading &&
                    reporte.length === 0 &&
                    !error && (
                        <div className="bg-white rounded-xl shadow border border-gray-100 p-12 text-center">

                            <div className="text-4xl mb-3 opacity-30">
                                📊
                            </div>

                            <p className="text-sm text-gray-500">
                                Configura los filtros y haz clic en
                                "Generar" para ver el reporte
                            </p>

                        </div>
                    )}

            </div>
        </div>
    );
}