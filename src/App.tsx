import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { lazy, Suspense } from 'react';

// Layouts y Autenticación
import SelectCompanyPage from './features/auth/SelectCompanyPage';
import LoginEmpresaPage from './features/auth/LoginEmpresaPage';
import RegisterPage from './features/auth/RegisterPage';
import LoginPage from './features/auth/LoginPage';
import ProtectedRoute from './components/layout/ProtectedRoute';
import AppLayout from './components/layout/AppLayout';
import DashboardPage from './features/dashboard/DashboardPage';

// Módulo: Clientes
import ClienteListPage from './features/clientes/ClienteListPage';
import ProveedorListPage from './features/proveedor/ProveedorListPage';
import ProveedorFormPage from './features/proveedor/ProveedorFormPage';
import ClienteFormPage from './features/clientes/ClienteFormPage';

// Módulo: Artículos e Inventario
import CategoriaListPage from './features/categoria/categoriaListPage';
import MedidaListPage from './features/medida/medidaListPage';
import DepartamentoListPage from './features/departamento/departamentoListPage';
import ArticuloListPage from './features/articulo/articuloListPage';
import ArticuloFormPage from './features/articulo/articuloFormPage';

// Módulo: Configuración
import TerminoListPage from './features/Termino/TerminoListPage';
import TerminoFormPage from './features/Termino/TerminoFormPage';

// Cotizacion
import CotizacionListPage from './features/cotizacion/cotizacionListPage';
import CotizacionFormPage from './features/cotizacion/cotizacionFormPage';

// Lazy loading para componentes pesados
const VentaFormPage = lazy(() => import('./features/venta/VentaFormPage'));
const VentaListPage = lazy(() => import('./features/venta/VentaListPage'));
const CompraFormPage = lazy(() => import('./features/compra/CompraFormPage'));
const CompraImpresionPage = lazy(() => import('./features/compra/CompraImpresionPage'));
const CompraConsultaPage = lazy(() => import('./features/compra/CompraConsultaPage'));
const CompraListPage = lazy(() => import('./features/compra/CompraListPage'));
// Lazy loading para componentes pesados
const CobroFormPage = lazy(() => import('./features/cobro/CobroFormPage'));
const CobroListPage = lazy(() => import('./features/cobro/CobroListPage'));
const NotaCreditoNuevaPage = lazy(() => import('./features/nota/NotaCreditoNuevaPage'));
const NotaCreditoPrintPage = lazy(() => import('./features/nota/NotaCreditoPrintPage'));
const NotaCreditoListPage = lazy(() => import('./features/nota/NotaCreditoListPage'));
import VentaReportPage from './features/venta/VentaReportPage';
import ArticuloReportPage from './features/articulo/ArticuloReportPage';
import VentaDepartamentoReportPage from './features/reportes/VentaDepartamentoReportPage';
import UtilidadProductoReportPage from './features/reportes/UtilidadProductoReportPage';
import ComisionVentaReportPage from './features/reportes/ComisionVentaReportPage';
import ComisionProductoReportPage from './features/reportes/ComisionProductoReportPage';
import CotizacionReportPage from './features/reportes/CotizacionReportPage';
import PedidoReportPage from './features/reportes/PedidoReportPage';
import ConduceReportPage from './features/reportes/ConduceReportPage';

//Reporte de Clientes
import SaldosAntiguedadReportPage from './features/reportes/SaldosAntiguedadReportPage';
import MovimientoClienteReportPage from './features/reportes/MovimientoClienteReportPage';
import RecibosCobroReportPage from './features/reportes/RecibosCobroReportPage';
import EstadoCuentaReportPage from './features/reportes/EstadoCuentaReportPage';

import EstudiantesReportPage from './features/reportes/EstudiantesReportPage';


const CotizacionPrintPage = lazy(() => import('./pages/CotizacionPrintPage'));
const FacturaPrintPage = lazy(() => import('./pages/FacturaPrintPage'));
const AsistenciaReportPage = lazy(() => import('./features/asistencia/AsistenciaReportPage'));

// Pedido
import PedidoListPage from './features/pedido/pedidoListPage';
import PedidoFormPage from './features/pedido/pedidoFormPage';

// Conduce
import ConduceListPage from './features/conduce/conduceListPage';
import ConduceFormPage from './features/conduce/conduceFormPage';

import ENcfListPage from './features/configuracion/ENcfListPage';
import ConfiguracionPage from './features/configuracion/ConfiguracionPage';
import ConsultaDgiiPage from './features/configuracion/consultadgii';

// Educación
import CursoFormPage from './features/curso/CursoFormPage';
import CursoListPage from './features/curso/CursoListPage';
import EstudianteListPage from './features/estudiante/EstudianteListPage';
import EstudianteFormPage from './features/estudiante/EstudianteFormPage';
import InscripcionListPage from './features/inscripcion/InscripcionListPage';
import InscripcionFormPage from './features/inscripcion/InscripcionFormPage';
import AsistenciaPage from './features/asistencia/AsistenciaPage';
import CalificarCursoPage from './features/calificacion/CalificarCursoPage';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* === Rutas Públicas === */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/select-company" element={<SelectCompanyPage />} />
        <Route path="/login-empresa" element={<LoginEmpresaPage />} />
        <Route path="/registro" element={<RegisterPage />} />

        {/* === Rutas Protegidas === */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            
            {/* Dashboard */}
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/" element={<Navigate to="/dashboard" replace />} />

            {/* Módulo: Clientes */}
            <Route path="/clientes" element={<ClienteListPage />} />
            <Route path="/proveedores" element={<ProveedorListPage />} />
            <Route path="/proveedores/nuevo" element={<ProveedorFormPage key="nuevo" />} />
            <Route path="/proveedores/editar/:id" element={<ProveedorFormPage key="editar" />} />
            <Route path="/clientes/nuevo" element={<ClienteFormPage />} />
            <Route path="/clientes/editar/:id" element={<ClienteFormPage />} />

            {/* Módulo: Artículos e Inventario */}
            <Route path="/productos" element={<ArticuloListPage />} />
            <Route path="/productos/nuevo" element={<ArticuloFormPage />} />
            <Route path="/productos/editar/:id" element={<ArticuloFormPage />} />
            
            {/* Sub-módulos de Inventario */}
            <Route path="/categoria" element={<CategoriaListPage />} />
            <Route path="/medida" element={<MedidaListPage />} />
            <Route path="/centros-costos" element={<DepartamentoListPage />} />

            {/* Módulo: Configuración */}
            <Route path="/terminos" element={<TerminoListPage />} />
            <Route path="/terminos/nuevo" element={<TerminoFormPage />} />
            <Route path="/terminos/editar/:id" element={<TerminoFormPage />} />

            {/* Módulo: Ventas - Cotizaciones */}
            <Route path="/cotizaciones" element={<CotizacionListPage />} />
            <Route path="/cotizaciones/nueva" element={<CotizacionFormPage />} />
            <Route path="/cotizaciones/editar/:id" element={<CotizacionFormPage />} />

            {/* Módulo: Ventas - Pedidos */}
            <Route path="/pedidos" element={<PedidoListPage />} />
            <Route path="/pedidos/nuevo" element={<PedidoFormPage />} />
            <Route path="/pedidos/editar/:id" element={<PedidoFormPage />} />

            {/* Módulo: Ventas - Conduces */}
            <Route path="/conduces" element={<ConduceListPage />} />
            <Route path="/conduces/nuevo" element={<ConduceFormPage />} />
            <Route path="/conduces/editar/:id" element={<ConduceFormPage />} />

            {/* ✅ CORRECTO: Suspense DENTRO del element */}
            <Route path="/compras/:id/editar" element={<Suspense fallback={<p>Cargando compra…</p>}><CompraFormPage /></Suspense>} />
            <Route path="/compras/nueva" element={<Suspense fallback={<p>Cargando compra…</p>}><CompraFormPage /></Suspense>} />
            <Route path="/compras/:id/imprimir" element={<Suspense fallback={<p>Cargando comprobante…</p>}><CompraImpresionPage /></Suspense>} />
            <Route path="/compras/:id" element={<Suspense fallback={<p>Cargando compra…</p>}><CompraConsultaPage /></Suspense>} />
            <Route path="/compras" element={<Suspense fallback={<p>Cargando compras…</p>}><CompraListPage /></Suspense>} />
            <Route path="/ventas" element={
              <Suspense fallback={<div className="p-8 text-center">Cargando ventas...</div>}>
                <VentaListPage />
              </Suspense>
            } />
            <Route path="/ventas/nueva" element={
              <Suspense fallback={<div className="p-8 text-center">Cargando...</div>}>
                <VentaFormPage />
              </Suspense>
            } />
            <Route path="/ventas/:id/editar" element={
              <Suspense fallback={<div className="p-8 text-center">Cargando...</div>}>
                <VentaFormPage />
              </Suspense>
            } />

                        {/* ✅ CORRECTO: Suspense DENTRO del element */}
            <Route path="/clientes/notas-credito/nueva" element={
              <Suspense fallback={<div className="p-8 text-center">Cargando nota de crédito...</div>}>
                <NotaCreditoNuevaPage />
              </Suspense>
            } />
            <Route path="/clientes/notas-credito/:id/editar" element={
              <Suspense fallback={<div className="p-8 text-center">Cargando nota de crédito...</div>}>
                <NotaCreditoNuevaPage key="editar-nota" />
              </Suspense>
            } />
            <Route path="/clientes/notas-credito/:id/imprimir" element={
              <Suspense fallback={<div className="p-8 text-center">Cargando impresión...</div>}>
                <NotaCreditoPrintPage />
              </Suspense>
            } />
            <Route path="/clientes/notas-credito" element={
              <Suspense fallback={<div className="p-8 text-center">Cargando notas de crédito...</div>}>
                <NotaCreditoListPage />
              </Suspense>
            } />
            <Route path="/clientes/cobros" element={
              <Suspense fallback={<div className="p-8 text-center">Cargando cobros...</div>}>
                <CobroListPage />
              </Suspense>
            } />
            <Route path="/clientes/cobros/nuevo" element={
              <Suspense fallback={<div className="p-8 text-center">Cargando...</div>}>
                <CobroFormPage />
              </Suspense>
            } />
            <Route path="/clientes/cobros/:id/editar" element={
              <Suspense fallback={<div className="p-8 text-center">Cargando...</div>}>
                <CobroFormPage />
              </Suspense>
            } />

            {/* Rutas de Impresión - Protegidas y Lazy Loaded */}
            <Route path="/cotizaciones/:id/imprimir/:tipo" element={
              <Suspense fallback={<div className="p-8 text-center">Cargando impresión...</div>}>
                <CotizacionPrintPage />
              </Suspense>
            } />
            <Route path="/conduces/:id/imprimir/:tipo" element={
              <Suspense fallback={<div className="p-8 text-center">Cargando impresión...</div>}>
                <CotizacionPrintPage />
              </Suspense>
            } />
            <Route path="/ventas/:noFactura/imprimir" element={
              <Suspense fallback={<div className="p-8 text-center">Cargando impresión...</div>}>
                <FacturaPrintPage />
              </Suspense>
            } />
            <Route path="/educacion/asistencia-reporte" element={
  <Suspense fallback={<div className="p-8 text-center">Cargando reporte...</div>}>
    <AsistenciaReportPage />
  </Suspense>
} />

            <Route path="/reporte/ventas/comprobante" element={
  <Suspense fallback={<div className="p-8 text-center">Cargando reporte...</div>}>
    <VentaReportPage />
  </Suspense>
} />
<Route path="/reporte/ventas/articulos-vendidos" element={
  <Suspense fallback={<div className="p-8 text-center">Cargando reporte...</div>}>
    <ArticuloReportPage />
  </Suspense>
} />

<Route path="/reporte/ventas/centro-costos" element={
  <Suspense fallback={<div className="p-8 text-center">Cargando reporte...</div>}>
    <VentaDepartamentoReportPage />
  </Suspense>
} />

<Route path="/reporte/ventas/utilidad-producto" element={
  <Suspense fallback={<div className="p-8 text-center">Cargando reporte...</div>}>
    <UtilidadProductoReportPage />
  </Suspense>
} />

<Route path="/reporte/ventas/comision-vendedor" element={
  <Suspense fallback={<div className="p-8 text-center">Cargando reporte...</div>}>
    <ComisionVentaReportPage />
  </Suspense>
} />

<Route path="/reporte/ventas/comision-producto" element={
<Suspense fallback={<div className="p-8 text-center">Cargando reporte...</div>}>
 <ComisionProductoReportPage />
</Suspense>
} />

<Route path="/reporte/ventas/cotizaciones" element={
<Suspense fallback={<div className="p-8 text-center">Cargando reporte...</div>}>
 <CotizacionReportPage />
</Suspense>
} />

<Route path="/reporte/ventas/pedidos" element={
<Suspense fallback={<div className="p-8 text-center">Cargando reporte...</div>}>
 <PedidoReportPage   />
</Suspense>
} />

<Route path="/reporte/ventas/conduces" element={
<Suspense fallback={<div className="p-8 text-center">Cargando reporte...</div>}>
 <ConduceReportPage />
</Suspense>
} />

<Route path="/reportes/clientes/saldos-antiguedad" element={
<Suspense fallback={<div className="p-8 text-center">Cargando reporte...</div>}>
 <SaldosAntiguedadReportPage />
</Suspense>
} />

<Route path="/reportes/clientes/movimientos-cliente" element={
<Suspense fallback={<div className="p-8 text-center">Cargando reporte...</div>}>
 <MovimientoClienteReportPage />
</Suspense>
} />

<Route path="/reportes/clientes/recibo-cobros" element={
<Suspense fallback={<div className="p-8 text-center">Cargando reporte...</div>}>
 <RecibosCobroReportPage />
</Suspense>
} />

<Route path="/educacion/listado-estudiantes" element={
<Suspense fallback={<div className="p-8 text-center">Cargando reporte...</div>}>
 <EstudiantesReportPage />
</Suspense>
} />

<Route path="/reportes/clientes/estado-cuenta" element={
<Suspense fallback={<div className="p-8 text-center">Cargando reporte...</div>}>
 <EstadoCuentaReportPage />
</Suspense>
} />

            {/* Configuración DGII */}
            <Route path="/agregar-ncf" element={<ENcfListPage />} />
            <Route path="/configuracion" element={<ConfiguracionPage />} />
            <Route path="/consulta-rnc" element={<ConsultaDgiiPage />} />
            
            {/* Módulo: Educación */}
            <Route path="/cursos" element={<CursoListPage />} />
            <Route path="/cursos/nuevo" element={<CursoFormPage />} />
            <Route path="/cursos/editar/:id" element={<CursoFormPage />} />

            <Route path="/educacion/estudiantes" element={<EstudianteListPage />} />
            <Route path="/educacion/estudiantes/nuevo" element={<EstudianteFormPage />} />
            <Route path="/educacion/estudiantes/editar/:id" element={<EstudianteFormPage />} />
            
            <Route path="/educacion/inscripciones" element={<InscripcionListPage />} />
            <Route path="/educacion/inscripciones/nueva" element={<InscripcionFormPage />} />
            <Route path="/educacion/inscripciones/editar/:id" element={<InscripcionFormPage />} />
            
            <Route path="/educacion/asistencias" element={<AsistenciaPage />} />
            <Route path="/educacion/calificar" element={<CalificarCursoPage />} />
          </Route>
        </Route>

        {/* === Fallback: Redirección por defecto === */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
