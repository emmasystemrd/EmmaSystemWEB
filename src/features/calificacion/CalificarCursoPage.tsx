// emmasystem-web/src/features/calificacion/CalificarCursoPage.tsx  (REEMPLAZAR COMPLETO)
import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { saveAs } from 'file-saver';
import { calificacionApi, type EstudianteCalificacionDto } from '../../api/calificacion.api';
import { cursoApi, type CursoListadoDto } from '../../api/curso.api';
import { empresaApi, type EmpresaDto } from '../../api/empresa.api';
import { useAuthStore } from '../../store/authStore';

interface EstadoDef {
  value: string;
  nombre: string;
  icon: string;
  color: string;
  pdf: [number, number, number];
  xlsxBg: string;
  xlsxFg: string;
}

const ESTADOS: EstadoDef[] = [
  { value: 'A', nombre: 'Activa', icon: '✅', color: 'bg-green-100 text-green-800 border-green-300', pdf: [22, 101, 52], xlsxBg: 'FFDCFCE7', xlsxFg: 'FF166534' },
  { value: 'D', nombre: 'Desertor', icon: '🚫', color: 'bg-red-100 text-red-800 border-red-300', pdf: [153, 27, 27], xlsxBg: 'FFFEE2E2', xlsxFg: 'FF991B1B' },
  { value: 'R', nombre: 'Retiro Formal', icon: '📤', color: 'bg-amber-100 text-amber-800 border-amber-300', pdf: [146, 64, 14], xlsxBg: 'FFFEF3C7', xlsxFg: 'FF92400E' },
  { value: 'C', nombre: 'Aprobado Certificado', icon: '🎓', color: 'bg-blue-100 text-blue-800 border-blue-300', pdf: [30, 64, 175], xlsxBg: 'FFDBEAFE', xlsxFg: 'FF1E40AF' },
];

const etiqueta = (e: EstadoDef) => `${e.icon} ${e.nombre}`;
const fmtFecha = (d: string | null) => (d ? new Date(d).toLocaleDateString('es-DO') : '-');

export default function CalificarCursoPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const idEmpresa = user?.idempresa ?? 1;

  const [cursos, setCursos] = useState<CursoListadoDto[]>([]);
  const [idCursoSeleccionado, setIdCursoSeleccionado] = useState<number>(0);
  const [inscripciones, setInscripciones] = useState<EstudianteCalificacionDto[]>([]);
  const [filtroEstado, setFiltroEstado] = useState<string>('T');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exportando, setExportando] = useState<'excel' | 'pdf' | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [empresa, setEmpresa] = useState<EmpresaDto | null>(null);
  const [logoUrl, setLogoUrl] = useState('');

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

  useEffect(() => {
    const cargarEmpresa = async () => {
      try {
        const empRes = await empresaApi.getById(idEmpresa);
        setEmpresa(empRes.data);
        const logoRes = await empresaApi.getLogo(idEmpresa);
        if (logoRes.data?.logo) setLogoUrl(`data:image/png;base64,${logoRes.data.logo}`);
      } catch (err) {
        console.error('Error cargando empresa:', err);
      }
    };
    cargarEmpresa();
  }, [idEmpresa]);

  const handleCargarEstudiantes = async () => {
    if (idCursoSeleccionado <= 0) {
      setError('⚠️ Debes seleccionar un curso');
      return;
    }
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const { data } = await calificacionApi.getEstudiantesByCurso(idCursoSeleccionado);
      setInscripciones(data);
      if (data.length === 0) setError('No hay inscripciones activas en este curso.');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Error al cargar inscripciones');
    } finally {
      setLoading(false);
    }
  };

  const handleCambiarEstado = async (idInscripcion: number, nuevoEstado: string, nombreEstudiante: string) => {
    const def = ESTADOS.find(e => e.value === nuevoEstado);
    const estadoLabel = def ? etiqueta(def) : nuevoEstado;
    if (!window.confirm(`¿Estás seguro de cambiar el estado de la inscripción de "${nombreEstudiante}" a "${estadoLabel}"?\n\nEsto NO afecta al estudiante en otros cursos.`)) {
      return;
    }
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await calificacionApi.actualizarEstadoInscripcion({ idInscripcion, nuevoEstado });
      setSuccess(`✅ Inscripción de "${nombreEstudiante}" actualizada a "${estadoLabel}"`);
      await handleCargarEstudiantes();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Error al actualizar estado');
    } finally {
      setSaving(false);
    }
  };

  const conteo = useMemo(() => {
    const c: Record<string, number> = { T: inscripciones.length };
    ESTADOS.forEach(e => { c[e.value] = 0; });
    inscripciones.forEach(i => { c[i.estadoInscripcion] = (c[i.estadoInscripcion] ?? 0) + 1; });
    return c;
  }, [inscripciones]);

  const visibles = useMemo(
    () => (filtroEstado === 'T' ? inscripciones : inscripciones.filter(i => i.estadoInscripcion === filtroEstado)),
    [inscripciones, filtroEstado]
  );

  const defEstado = (valor: string) => ESTADOS.find(e => e.value === valor);
  const getEstadoColor = (valor: string) => defEstado(valor)?.color || 'bg-gray-100 text-gray-800 border-gray-300';

  const cursoActual = cursos.find(c => c.idcurso === idCursoSeleccionado);
  const nombreCurso = inscripciones[0]?.nombreCurso || cursoActual?.curso || 'Curso';
  const filtroNombre = filtroEstado === 'T' ? 'Todos' : (defEstado(filtroEstado)?.nombre ?? filtroEstado);

  const nombreArchivo = (ext: string) => {
    const base = `Calificaciones_${cursoActual?.codigo ?? nombreCurso}_${filtroNombre}_${new Date().toISOString().split('T')[0]}`;
    return `${base.replace(/[^\w\-]+/g, '_')}.${ext}`;
  };

  // ─── EXCEL ───
  const exportarExcel = async () => {
    if (visibles.length === 0) return;
    setExportando('excel');
    try {
      const { default: ExcelJS } = await import('exceljs');
      const wb = new ExcelJS.Workbook();
      wb.creator = empresa?.nombre || 'EmmaSystem';
      wb.created = new Date();

      const ws = wb.addWorksheet('Calificaciones', {
        views: [{ state: 'frozen', ySplit: 5 }],
        pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
      });
      ws.columns = [
        { key: 'codigo', width: 12 },
        { key: 'estudiante', width: 38 },
        { key: 'documento', width: 18 },
        { key: 'telefono', width: 16 },
        { key: 'fecha', width: 18 },
        { key: 'estado', width: 26 },
      ];
      const ultimaCol = 6;

      ws.mergeCells(1, 1, 1, ultimaCol);
      ws.getCell(1, 1).value = empresa?.nombre || 'Reporte de Calificaciones';
      ws.getCell(1, 1).font = { bold: true, size: 14, color: { argb: 'FF065F46' } };

      ws.mergeCells(2, 1, 2, ultimaCol);
      ws.getCell(2, 1).value = `Calificaciones de Inscripciones — ${nombreCurso}`;
      ws.getCell(2, 1).font = { bold: true, size: 11 };

      ws.mergeCells(3, 1, 3, ultimaCol);
      ws.getCell(3, 1).value = `Filtro de estado: ${filtroNombre}  |  Registros: ${visibles.length}`;
      ws.getCell(3, 1).font = { size: 10, color: { argb: 'FF4B5563' } };

      ws.mergeCells(4, 1, 4, ultimaCol);
      ws.getCell(4, 1).value = `Generado el ${new Date().toLocaleString('es-DO')}`;
      ws.getCell(4, 1).font = { size: 9, italic: true, color: { argb: 'FF6B7280' } };

      const encabezados = ['Código', 'Estudiante', 'Documento', 'Teléfono', 'Fecha Inscripción', 'Estado'];
      const header = ws.getRow(5);
      encabezados.forEach((t, i) => {
        const cell = header.getCell(i + 1);
        cell.value = t;
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF065F46' } };
        cell.alignment = { vertical: 'middle', horizontal: i === 1 ? 'left' : 'center' };
        cell.border = { bottom: { style: 'thin', color: { argb: 'FF064E3B' } } };
      });
      header.height = 22;

      const borde = { style: 'thin' as const, color: { argb: 'FFE5E7EB' } };
      visibles.forEach((ins, idx) => {
        const row = ws.getRow(6 + idx);
        const def = defEstado(ins.estadoInscripcion);
        const valores = [
          ins.codigo,
          ins.estudiante,
          ins.num_Documento,
          ins.telefono,
          fmtFecha(ins.fechaInscripcion),
          def?.nombre ?? ins.estadoDescripcion,
        ];
        valores.forEach((v, i) => {
          const cell = row.getCell(i + 1);
          cell.value = v ?? '';
          cell.numFmt = '@';
          cell.alignment = { vertical: 'middle', horizontal: i === 1 ? 'left' : 'center' };
          cell.border = { top: borde, bottom: borde, left: borde, right: borde };
          if (idx % 2 === 1) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0FDF4' } };
        });
        if (def) {
          const c = row.getCell(6);
          c.font = { bold: true, color: { argb: def.xlsxFg } };
          c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: def.xlsxBg } };
        }
      });

      ws.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5 + visibles.length, column: ultimaCol } };

      const buffer = await wb.xlsx.writeBuffer();
      saveAs(
        new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
        nombreArchivo('xlsx')
      );
    } catch (err) {
      console.error('Error exportando Excel:', err);
      setError('No se pudo generar el archivo Excel');
    } finally {
      setExportando(null);
    }
  };

  // ─── PDF ───
  const exportarPdf = async () => {
    if (visibles.length === 0) return;
    setExportando('pdf');
    try {
      const { default: jsPDF } = await import('jspdf');
      const doc = new jsPDF('portrait', 'mm', 'letter');
      const W = doc.internal.pageSize.getWidth();
      const H = doc.internal.pageSize.getHeight();
      const M = 12;
      const ROW_H = 7;

      const cols = [
        { t: 'Código', w: 16 },
        { t: 'Estudiante', w: 58 },
        { t: 'Documento', w: 26 },
        { t: 'Teléfono', w: 24 },
        { t: 'Inscripción', w: 24 },
        { t: 'Estado', w: 40 },
      ];

      const ajustar = (txt: string, ancho: number) => {
        const t = txt ?? '';
        if (doc.getTextWidth(t) <= ancho) return t;
        let s = t;
        while (s.length > 1 && doc.getTextWidth(s + '...') > ancho) s = s.slice(0, -1);
        return s + '...';
      };

      const dibujarHeaderTabla = (y: number) => {
        doc.setFillColor(6, 95, 70);
        doc.rect(M, y, W - 2 * M, 8, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        let x = M;
        cols.forEach(c => { doc.text(c.t, x + 2, y + 5.3); x += c.w; });
        return y + 8;
      };

      // Encabezado del documento
      let y = M;
      let xTexto = M;
      if (logoUrl) {
        try { doc.addImage(logoUrl, 'PNG', M, y, 18, 18); xTexto = M + 22; } catch { /* sin logo */ }
      }
      doc.setTextColor(6, 78, 59);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text(empresa?.nombre || 'Empresa', xTexto, y + 6);
      doc.setTextColor(75, 85, 99);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      if (empresa?.rnc) doc.text(`RNC: ${empresa.rnc}`, xTexto, y + 11);
      if (empresa?.direccion) doc.text(ajustar(empresa.direccion, W - M - xTexto), xTexto, y + 15.5);
      if (empresa?.telefono) doc.text(`Tel: ${empresa.telefono}`, xTexto, y + 20);

      y += 26;
      doc.setDrawColor(209, 213, 219);
      doc.line(M, y, W - M, y);
      y += 7;

      doc.setTextColor(17, 24, 39);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.text('CALIFICACIONES DE INSCRIPCIONES', W / 2, y, { align: 'center' });
      y += 6;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.text(ajustar(`Curso: ${nombreCurso}`, W - 2 * M), W / 2, y, { align: 'center' });
      y += 5.5;
      doc.setFontSize(8.5);
      doc.setTextColor(75, 85, 99);
      doc.text(`Filtro: ${filtroNombre}   |   Registros: ${visibles.length}`, W / 2, y, { align: 'center' });
      y += 4.5;
      const resumen = ESTADOS.map(e => `${e.nombre}: ${conteo[e.value] ?? 0}`).join('   ·   ');
      doc.text(resumen, W / 2, y, { align: 'center' });
      y += 6;

      y = dibujarHeaderTabla(y);

      doc.setFontSize(8);
      visibles.forEach((ins, idx) => {
        if (y + ROW_H > H - 18) {
          doc.addPage();
          y = M;
          y = dibujarHeaderTabla(y);
          doc.setFontSize(8);
        }
        if (idx % 2 === 1) {
          doc.setFillColor(240, 253, 244);
          doc.rect(M, y, W - 2 * M, ROW_H, 'F');
        }
        doc.setTextColor(31, 41, 55);
        doc.setFont('helvetica', 'normal');
        let x = M;
        const celdas = [ins.codigo, ins.estudiante, ins.num_Documento, ins.telefono, fmtFecha(ins.fechaInscripcion)];
        celdas.forEach((v, i) => {
          if (i === 0) doc.setFont('helvetica', 'bold'); else doc.setFont('helvetica', 'normal');
          doc.text(ajustar(String(v ?? ''), cols[i].w - 4), x + 2, y + 4.7);
          x += cols[i].w;
        });

        const def = defEstado(ins.estadoInscripcion);
        const [r, g, b] = def?.pdf ?? [75, 85, 99];
        doc.setFillColor(r, g, b);
        doc.circle(x + 3.2, y + ROW_H / 2, 1.2, 'F');
        doc.setTextColor(r, g, b);
        doc.setFont('helvetica', 'bold');
        doc.text(ajustar(def?.nombre ?? ins.estadoDescripcion, cols[5].w - 8), x + 6, y + 4.7);

        doc.setDrawColor(229, 231, 235);
        doc.line(M, y + ROW_H, W - M, y + ROW_H);
        y += ROW_H;
      });

      // Pie de página
      const total = doc.getNumberOfPages();
      for (let p = 1; p <= total; p++) {
        doc.setPage(p);
        doc.setDrawColor(209, 213, 219);
        doc.line(M, H - 12, W - M, H - 12);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(107, 114, 128);
        doc.text(`Generado el ${new Date().toLocaleString('es-DO')}`, M, H - 7);
        doc.text(`Página ${p} de ${total}`, W - M, H - 7, { align: 'right' });
      }

      doc.save(nombreArchivo('pdf'));
    } catch (err) {
      console.error('Error exportando PDF:', err);
      setError('No se pudo generar el archivo PDF');
    } finally {
      setExportando(null);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-amber-50 py-4 px-3">
      <div className="max-w-7xl mx-auto space-y-4">
        <div className="bg-gradient-to-r from-emerald-800 to-emerald-700 rounded-xl shadow-md overflow-hidden">
          <div className="px-6 py-4 flex justify-between items-center">
            <div>
              <h1 className="text-xl font-bold text-white">📝 Calificar Inscripciones</h1>
              <p className="text-emerald-100 text-xs">Cambia el estado de las inscripciones (Desertor, Retiro, Aprobado) sin afectar al estudiante en otros cursos</p>
            </div>
            <button onClick={() => navigate(-1)}
              className="px-4 py-2 bg-white text-emerald-700 text-xs font-bold rounded-lg hover:bg-emerald-50 shadow">
              ← Volver
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow border border-gray-100 p-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
            <div className="md:col-span-2">
              <label className="block text-[11px] font-semibold text-gray-700 uppercase mb-1">Seleccionar Curso</label>
              <select
                value={idCursoSeleccionado}
                onChange={(e) => { setIdCursoSeleccionado(parseInt(e.target.value)); setFiltroEstado('T'); }}
                className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-emerald-500 outline-none bg-white">
                <option value={0}>-- Seleccionar Curso --</option>
                {cursos.map(c => <option key={c.idcurso} value={c.idcurso}>{c.codigo} - {c.curso}</option>)}
              </select>
            </div>
            <button onClick={handleCargarEstudiantes} disabled={loading || idCursoSeleccionado <= 0}
              className="w-full px-4 py-2 bg-emerald-600 text-white text-xs font-bold rounded-lg hover:bg-emerald-700 disabled:opacity-50">
              {loading ? '⏳ Cargando...' : '📋 Cargar Inscripciones'}
            </button>
          </div>
        </div>

        {error && <div role="alert" className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs text-center">⚠️ {error}</div>}
        {success && <div role="status" className="p-3 bg-green-50 border border-green-200 text-green-700 rounded-lg text-xs text-center">{success}</div>}

        {inscripciones.length > 0 && (
          <div className="bg-white rounded-xl shadow border border-gray-100 overflow-hidden">
            <div className="px-4 py-3 bg-gray-50 border-b flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <p className="text-xs text-gray-600">
                Curso: <strong>{nombreCurso}</strong> | Mostrando <strong>{visibles.length}</strong> de <strong>{inscripciones.length}</strong> inscripciones
              </p>
              <div className="flex gap-2">
                <button type="button" onClick={exportarExcel} disabled={visibles.length === 0 || exportando !== null}
                  className="px-4 py-2 bg-green-600 text-white text-xs font-bold rounded-lg hover:bg-green-700 disabled:opacity-50 shadow">
                  {exportando === 'excel' ? '⏳ Generando...' : `📊 Excel (${visibles.length})`}
                </button>
                <button type="button" onClick={exportarPdf} disabled={visibles.length === 0 || exportando !== null}
                  className="px-4 py-2 bg-red-600 text-white text-xs font-bold rounded-lg hover:bg-red-700 disabled:opacity-50 shadow">
                  {exportando === 'pdf' ? '⏳ Generando...' : `📄 PDF (${visibles.length})`}
                </button>
              </div>
            </div>

            <div role="group" aria-label="Filtrar por estado" className="px-4 py-3 border-b flex flex-wrap gap-2">
              <button type="button" aria-pressed={filtroEstado === 'T'} onClick={() => setFiltroEstado('T')}
                className={`px-3 py-1.5 text-[11px] font-bold rounded-full border transition ${
                  filtroEstado === 'T'
                    ? 'bg-emerald-700 text-white border-emerald-700 shadow'
                    : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                }`}>
                Todos ({conteo.T})
              </button>
              {ESTADOS.map(e => (
                <button key={e.value} type="button" aria-pressed={filtroEstado === e.value}
                  onClick={() => setFiltroEstado(e.value)}
                  className={`px-3 py-1.5 text-[11px] font-bold rounded-full border transition ${e.color} ${
                    filtroEstado === e.value ? 'ring-2 ring-offset-1 ring-emerald-600 shadow' : 'opacity-80 hover:opacity-100'
                  }`}>
                  {etiqueta(e)} ({conteo[e.value] ?? 0})
                </button>
              ))}
            </div>

            {visibles.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm text-gray-500 mb-3">No hay inscripciones con el estado seleccionado.</p>
                <button type="button" onClick={() => setFiltroEstado('T')}
                  className="px-4 py-2 bg-emerald-600 text-white text-xs font-bold rounded-lg hover:bg-emerald-700">
                  Ver todas
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50 text-gray-700 uppercase text-[10px]">
                    <tr>
                      <th className="px-3 py-3 text-left">Código</th>
                      <th className="px-3 py-3 text-left">Estudiante</th>
                      <th className="px-3 py-3 text-left">Documento</th>
                      <th className="px-3 py-3 text-left">Teléfono</th>
                      <th className="px-3 py-3 text-center">Estado Actual</th>
                      <th className="px-3 py-3 text-center">Cambiar Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {visibles.map((ins) => (
                      <tr key={ins.idInscripcion} className="hover:bg-gray-50">
                        <td className="px-3 py-2 font-mono font-bold text-emerald-700">{ins.codigo}</td>
                        <td className="px-3 py-2 font-semibold text-gray-900">{ins.estudiante}</td>
                        <td className="px-3 py-2 font-mono">{ins.num_Documento}</td>
                        <td className="px-3 py-2 font-mono">{ins.telefono}</td>
                        <td className="px-3 py-2 text-center">
                          <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border ${getEstadoColor(ins.estadoInscripcion)}`}>
                            {ins.estadoDescripcion}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex gap-1 justify-center flex-wrap">
                            {ESTADOS.filter(e => e.value !== ins.estadoInscripcion).map(estado => (
                              <button key={estado.value}
                                onClick={() => handleCambiarEstado(ins.idInscripcion, estado.value, ins.estudiante)}
                                disabled={saving}
                                className={`px-2 py-1 text-[9px] font-bold rounded border ${estado.color} hover:opacity-80 disabled:opacity-50`}
                                title={etiqueta(estado)}>
                                {etiqueta(estado)}
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {!loading && inscripciones.length === 0 && !error && (
          <div className="bg-white rounded-xl shadow border border-gray-100 p-12 text-center">
            <div className="text-4xl mb-3 opacity-30">📝</div>
            <p className="text-sm text-gray-500">Selecciona un curso y haz clic en "Cargar Inscripciones"</p>
          </div>
        )}
      </div>
    </div>
  );
}