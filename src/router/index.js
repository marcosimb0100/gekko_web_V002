import AppLayout from '@/layout/AppLayout.vue';
import { createRouter, createWebHistory } from 'vue-router';
import permisoRutas from './permisosRutas';
import permisosArchivos from './permisosArchivos';
import { registrarPantallaActual } from '@/helpers/socket';

const router = createRouter({
    history: createWebHistory(),
    routes: [
        {
            path: '/archivos/acceso', name: 'archivos_acceso', meta: { archivos: true },
            component: () => import('../views/nube/portal/AccesoArchivos.vue')
        },
        {
            path: '/archivos/:enlace', name: 'archivos_enlace', meta: { archivos: true }, beforeEnter: permisosArchivos,
            component: () => import('../views/nube/portal/PortalArchivos.vue')
        },
        {
            path: '/archivos', name: 'archivos_portal', meta: { archivos: true }, beforeEnter: permisosArchivos,
            component: () => import('../views/nube/portal/PortalArchivos.vue')
        },
        {
            path: '/alta-personal/:token',
            name: 'alta_personal_publica',
            meta: { altaPublica: true },
            component: () => import(/* webpackChunkName: "alta_personal_publica" */ '../views/recursos_humanos/alta_publica/AltaPublica.vue')
        },
        {
            path: '/compartido/:token',
            name: 'archivo_compartido',
            component: () => import(/* webpackChunkName: "archivo_compartido" */ '../views/nube/compartido/Compartido.vue')
        },
        {
            path: '/:pathMatch(.*)*',
            name: 'notfound',
            component: () => import(/* webpackChunkName: "notfound" */ '../views/NotFound.vue')
        },
        {
            path: '/acceso',
            name: 'acceso',
            component: () => import(/* webpackChunkName: "acceso" */ '../views/acceso/Acceso.vue')
        },

        // =====================================================
        // ACCESO CLIENTE - SIN LAYOUT
        // =====================================================

        {
            path: '/clientes/acceso/:clientId',
            name: 'cliente_acceso',
            component: () => import('../views/clientes_solicitudes/acceso/AccesoCliente.vue')
        },

        {
            path: '/clientes/portal/:clientId',
            name: 'cliente_portal',
            component: () => import('../views/clientes_solicitudes/portal/PortalCliente.vue')
        },

        {
            path: '/clientes/portal/:clientId/conceptos',
            name: 'cliente_conceptos',
            component: () => import('../views/clientes_solicitudes/conceptos/ConceptosCliente.vue')
        },

        {
            path: '/clientes/portal/:clientId/cif',
            name: 'cliente_cif',
            component: () => import('../views/clientes_solicitudes/cif/CifCliente.vue')
        },

        {
            path: '/clientes/portal/:clientId/solicitud',
            name: 'cliente_solicitud',
            component: () => import('../views/clientes_solicitudes/solicitud/SolicitudCliente.vue')
        },

        {
            path: '/',
            redirect: '/acceso',
            name: 'app',
            component: AppLayout,
            children: [

                // Juridico: estructura inicial, con el mismo acceso por rutas.
                {
                    path: '/juridico/tablero',
                    name: 'juridico_tablero',
                    beforeEnter: permisoRutas,
                    component: () => import('../views/juridico/tablero/Tablero.vue')
                },
                {
                    path: '/juridico/solicitudes',
                    name: 'juridico_solicitudes',
                    beforeEnter: permisoRutas,
                    component: () => import('../views/juridico/solicitudes/Solicitudes.vue')
                },
                {
                    path: '/juridico/expedientes',
                    name: 'juridico_expedientes',
                    beforeEnter: permisoRutas,
                    component: () => import('../views/juridico/expedientes/Expedientes.vue')
                },
                {
                    path: '/juridico/agenda',
                    name: 'juridico_agenda',
                    beforeEnter: permisoRutas,
                    component: () => import('../views/juridico/agenda/Agenda.vue')
                },
                {
                    path: '/juridico/configuracion/tipos_asunto',
                    name: 'juridico_configuracion_tipos_asunto',
                    beforeEnter: permisoRutas,
                    component: () => import('../views/juridico/configuracion/tipos_asunto/TiposAsunto.vue')
                },
                {
                    path: '/juridico/configuracion/etapas',
                    name: 'juridico_configuracion_etapas',
                    beforeEnter: permisoRutas,
                    component: () => import('../views/juridico/configuracion/etapas/Etapas.vue')
                },
                {
                    path: '/juridico/configuracion/tipos_actuacion',
                    name: 'juridico_configuracion_tipos_actuacion',
                    beforeEnter: permisoRutas,
                    component: () => import('../views/juridico/configuracion/tipos_actuacion/TiposActuacion.vue')
                },
                {
                    path: '/principal',
                    name: 'bienvenida_principal',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "bienvenida_principal" */ '../views/inicio/principal/Principal.vue')
                },

                {
                    path: '/configuracion/usuarios',
                    name: 'configuracion_usuarios',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "configuracion_usuarios" */ '../views/configuracion/usuarios/Usuarios.vue')
                },
                {
                    path: '/configuracion/seguimiento_usuarios',
                    name: 'configuracion_seguimiento_usuarios',
                    beforeEnter: permisoRutas,
                    component: () => import('../views/configuracion/seguimiento_usuarios/SeguimientoUsuarios.vue')
                },
                {
                    path: '/configuracion/perfiles',
                    name: 'configuracion_perfiles',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "configuracion_perfiles" */ '../views/configuracion/perfiles/Perfiles.vue')
                },
                {
                    path: '/configuracion/menus',
                    name: 'configuracion_menus',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "configuracion_menus" */ '../views/configuracion/menus/Menus.vue')
                },
                {
                    path: '/configuracion/reiniciar_datos',
                    name: 'configuracion_reiniciar_datos',
                    beforeEnter: permisoRutas,
                    component: () => import('../views/configuracion/reiniciar_datos/ReiniciarDatos.vue')
                },
                {
                    path: '/configuracion/contpaq_net',
                    name: 'configuracion_contpaq_net',
                    beforeEnter: permisoRutas,
                    component: () => import('../views/configuracion/contpaq_net/ContpaqNet.vue')
                },
                {
                    path: '/configuracion/tareas_programadas',
                    name: 'configuracion_tareas_programadas',
                    beforeEnter: permisoRutas,
                    component: () => import('../views/configuracion/tareas_programadas/TareasProgramadas.vue')
                },
                {
                    path: '/configuracion/asignar_perfil',
                    name: 'configuracion_asignar_perfil',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "configuracion_asignar_perfil" */ '../views/configuracion/asignar_perfil/AsignarPerfil.vue')
                },
                {
                    path: '/configuracion/correo_notificaciones',
                    name: 'configuracion_correo_notificaciones',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "configuracion_correo_notificaciones" */ '../views/configuracion/correo_notificaciones/CorreoNotificaciones.vue')
                },

                {
                    path: '/catalogos/empresas_folios',
                    name: 'catalogos_empresas_folios',
                    beforeEnter: permisoRutas,
                    component: () => import('../views/catalogos/empresas_folios/EmpresasFolios.vue')
                },
                {
                    path: '/catalogos/empresas',
                    name: 'catalogos_empresas',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "catalogos_empresas" */ '../views/catalogos/empresas/Empresas.vue')
                },
                {
                    path: '/catalogos/promotores',
                    name: 'catalogos_promotores',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "catalogos_promotores" */ '../views/catalogos/promotores/Promotores.vue')
                },
                {
                    path: '/catalogos/clientes',
                    name: 'catalogos_clientes',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "catalogos_clientes" */ '../views/catalogos/clientes/Clientes.vue')
                },
                {
                    path: '/catalogos/proveedores',
                    name: 'catalogos_proveedores',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "catalogos_proveedores" */ '../views/catalogos/proveedores/Proveedores.vue')
                },
                {
                    path: '/catalogos/impuestos',
                    name: 'catalogos_impuestos',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "catalogos_impuestos" */ '../views/catalogos/impuestos/Impuestos.vue')
                },
                {
                    path: '/catalogos/catalogo_sat',
                    name: 'catalogos_catalogo_sat',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "catalogos_catalogo_sat" */ '../views/catalogos/catalogo_sat/CatalogoSat.vue')
                },
                {
                    path: '/catalogos/parametros_dinamicos',
                    name: 'catalogos_parametros_dinamicos',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "catalogos_parametros_dinamicos" */ '../views/catalogos/parametros_dinamicos/ParametrosDinamicos.vue')
                },

                {
                    path: '/operaciones/mesa_control',
                    name: 'operaciones_mesa_control',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "operaciones_mesa_control" */ '../views/operaciones/mesa_control/MesaControl.vue')
                },
                {
                    path: '/operaciones/notas',
                    name: 'operaciones_notas',
                    beforeEnter: permisoRutas,
                    component: () => import('../views/operaciones/notas/NotasPagina.vue')
                },
                {
                    path: '/operaciones/cancelaciones',
                    name: 'operaciones_cancelaciones',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "operaciones_cancelaciones" */ '../views/operaciones/cancelaciones/Cancelaciones.vue')
                },

                {
                    path: '/operaciones/solicitud_detallada',
                    name: 'operaciones_solicitud_detallada',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "operaciones_solicitud_detallada" */ '../views/operaciones/solicitud_detallada/SolicitudDetallada.vue')
                },
                {
                    path: '/operaciones/solicitud_masiva',
                    name: 'operaciones_solicitud_masiva',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "operaciones_solicitud_masiva" */ '../views/operaciones/solicitud_masiva/SolicitudMasiva.vue')
                },
                {
                    path: '/operaciones/solicitud_pago',
                    name: 'operaciones_solicitud_pago',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "operaciones_solicitud_pago" */ '../views/operaciones/solicitud_pago/SolicitudPago.vue')
                },
                {
                    path: '/operaciones/solicitud_pago_masivo',
                    name: 'operaciones_solicitud_pago_masivo',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "operaciones_solicitud_pago_masivo" */ '../views/operaciones/solicitud_pago_masivo/SolicitudPagoMasivo.vue')
                },

                {
                    path: '/administrador_cfdi/parametros/empresas_consultar',
                    name: 'administrador_cfdi_parametros_empresas_consultar',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "administrador_cfdi_parametros_empresas_consultar" */ '../views/administrador_cfdi/parametros/empresas_consultar/EmpresasConsultar.vue')
                },
                {
                    path: '/administrador_cfdi/parametros/conexion_ssh_sat',
                    name: 'administrador_cfdi_parametros_conexion_ssh_sat',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "administrador_cfdi_parametros_conexion_ssh_sat" */ '../views/administrador_cfdi/parametros/conexion_ssh_sat/ConexionSshSat.vue')
                },
                {
                    path: '/administrador_cfdi/operaciones_cfdi/solicitud_sat',
                    name: 'administrador_cfdi_operaciones_cfdi_solicitud_sat',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "administrador_cfdi_operaciones_cfdi_solicitud_sat" */ '../views/administrador_cfdi/operaciones_cfdi/solicitud_sat/SolicitudSat.vue')
                },
                {
                    path: '/administrador_cfdi/operaciones_cfdi/carga_masiva_cfdi',
                    name: 'administrador_cfdi_operaciones_cfdi_carga_masiva_cfdi',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "administrador_cfdi_operaciones_cfdi_carga_masiva_cfdi" */ '../views/administrador_cfdi/operaciones_cfdi/carga_masiva_cfdi/CargaMasivaCfdi.vue')
                },
                {
                    path: '/administrador_cfdi/operaciones_cfdi/sat_portal',
                    name: 'administrador_cfdi_operaciones_cfdi_sat_portal',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "administrador_cfdi_operaciones_cfdi_sat_portal" */ '../views/administrador_cfdi/operaciones_cfdi/sat_portal/SatPortal.vue')
                },
                {
                    path: '/administrador_cfdi/operaciones_cfdi/consultas_sat',
                    name: 'administrador_cfdi_operaciones_cfdi_consultas_sat',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "administrador_cfdi_operaciones_cfdi_consultas_sat" */ '../views/administrador_cfdi/operaciones_cfdi/consultas_sat/ConsultasSat.vue')
                },
                {
                    path: '/administrador_cfdi/operaciones_cfdi/lista_69b',
                    name: 'administrador_cfdi_operaciones_cfdi_lista_69b',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "administrador_cfdi_operaciones_cfdi_lista_69b" */ '../views/administrador_cfdi/operaciones_cfdi/lista_69b/Lista69B.vue')
                },
                {
                    path: '/administrador_cfdi/operaciones_cfdi/conciliacion_cfdi_bancaria',
                    name: 'administrador_cfdi_operaciones_cfdi_conciliacion_cfdi_bancaria',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "administrador_cfdi_operaciones_cfdi_conciliacion_cfdi_bancaria" */ '../views/administrador_cfdi/operaciones_cfdi/conciliacion_cfdi_bancaria/ConciliacionCfdiBancaria.vue')
                },

                {
                    path: '/administrador_cfdi/reportes_cfdi/cfdis',
                    name: 'administrador_cfdi_reportes_cfdi_cfdis',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "administrador_cfdi_reportes_cfdi_cfdis" */ '../views/administrador_cfdi/reportes_cfdi/cfdis/Cfdis.vue')
                },
                {
                    path: '/administrador_cfdi/reportes_cfdi/complementos_pagos',
                    name: 'administrador_cfdi_reportes_cfdi_complementos_pagos',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "administrador_cfdi_reportes_cfdi_complementos_pagos" */ '../views/administrador_cfdi/reportes_cfdi/complementos_pagos/ComplementosPagos.vue')
                },
                {
                    path: '/administrador_cfdi/reportes_cfdi/cfdis_cancelados',
                    name: 'administrador_cfdi_reportes_cfdi_cfdis_cancelados',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "administrador_cfdi_reportes_cfdi_cfdis_cancelados" */ '../views/administrador_cfdi/reportes_cfdi/cfdis_cancelados/CfdisCancelados.vue')
                },
                {
                    path: '/administrador_cfdi/reportes_cfdi/facturas',
                    name: 'administrador_cfdi_reportes_cfdi_facturas',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "administrador_cfdi_reportes_cfdi_facturas" */ '../views/administrador_cfdi/reportes_cfdi/facturas/Facturas.vue')
                },
                {
                    path: '/administrador_cfdi/reportes_cfdi/pagos',
                    name: 'administrador_cfdi_reportes_cfdi_pagos',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "administrador_cfdi_reportes_cfdi_pagos" */ '../views/administrador_cfdi/reportes_cfdi/pagos/Pagos.vue')
                },
                {
                    path: '/administrador_cfdi/reportes_cfdi/conciliacion',
                    name: 'administrador_cfdi_reportes_cfdi_conciliacion',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "administrador_cfdi_reportes_cfdi_conciliacion" */ '../views/administrador_cfdi/reportes_cfdi/conciliacion/Conciliacion.vue')
                },

                {
                    path: '/finanzas/solicitudes/solicitud',
                    name: 'finanzas_solicitudes_solicitud',
                    beforeEnter: permisoRutas,
                    component: () => import('../views/finanzas/solicitudes/solicitud/Solicitud.vue')
                },
                { path: '/finanzas/solicitudes/mesa', name: 'finanzas_mesa_solicitudes', beforeEnter: permisoRutas, component: () => import('../views/finanzas/solicitudes/mesa/MesaSolicitudes.vue') },
                {
                    path: '/finanzas/efectivo/saldos_iniciales',
                    alias: '/finanzas/efectivo/cajas',
                    name: 'finanzas_efectivo_saldos_iniciales',
                    beforeEnter: permisoRutas,
                    component: () => import('../views/finanzas/efectivo/cajas/Cajas.vue')
                },

                {
                    path: '/finanzas/efectivo/movimientos',
                    name: 'finanzas_efectivo_movimientos',
                    beforeEnter: permisoRutas,
                    component: () => import('../views/finanzas/efectivo/movimientos/MovimientosCaja.vue')
                },

                {
                    path: '/finanzas/efectivo/cortes',
                    name: 'finanzas_efectivo_cortes',
                    beforeEnter: permisoRutas,
                    component: () => import('../views/finanzas/efectivo/cortes/CortesCaja.vue')
                },

                {
                    path: '/finanzas/efectivo/recibos',
                    name: 'finanzas_efectivo_recibos',
                    beforeEnter: permisoRutas,
                    component: () => import('../views/finanzas/efectivo/recibos/Recibos.vue')
                },

                {
                    path: '/finanzas/reportes/configuracion',
                    name: 'finanzas_reportes_configuracion',
                    beforeEnter: permisoRutas,
                    component: () => import('../views/finanzas/reportes/configuracion/ConfiguracionReportes.vue')
                },
                {
                    path: '/finanzas/tablero',
                    name: 'finanzas_tablero',
                    beforeEnter: permisoRutas,
                    component: () => import('../views/finanzas/tablero/Tablero.vue')
                },
                {
                    path: '/finanzas/pagos_programados',
                    name: 'finanzas_pagos_programados',
                    beforeEnter: permisoRutas,
                    component: () => import('../views/finanzas/pagos_programados/PagosProgramados.vue')
                },
                {
                    path: '/finanzas/pagos',
                    name: 'finanzas_pagos',
                    beforeEnter: permisoRutas,
                    component: () => import('../views/finanzas/pagos/Pagos.vue')
                },

                {
                    path: '/bancos/layouts',
                    name: 'bancos_layouts',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "bancos_layouts" */ '../views/finanzas/bancos/layouts/Layouts.vue')
                },

                {
                    path: '/bancos/estados_cuenta',
                    name: 'bancos_estados_cuenta',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "bancos_estados_cuenta" */ '../views/finanzas/bancos/carga/Carga.vue')
                },

                {
                    path: '/bancos/movimientos',
                    name: 'bancos_movimientos',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "bancos_movimientos" */ '../views/finanzas/bancos/movimientos/Movimientos.vue')
                },

                {
                    path: '/bancos/historial_cargas',
                    name: 'bancos_historial_cargas',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "bancos_historial_cargas" */ '../views/finanzas/bancos/historial/Historial.vue')
                },

                {
                    path: '/bancos/exportar_conciliacion',
                    name: 'bancos_exportar_conciliacion',
                    component: () => import(/* webpackChunkName: "bancos_exportar_conciliacion" */ '../views/finanzas/bancos/conciliacion/Conciliacion.vue')
                },

                {
                    path: '/bancos/conceptos_conciliacion',
                    name: 'bancos_conceptos_conciliacion',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "bancos_conceptos_conciliacion" */ '../views/finanzas/bancos/conceptos_conciliacion/ConceptosConciliacion.vue')
                },

                { path: '/contabilidad/tablero', name: 'contabilidad_tablero', beforeEnter: permisoRutas, component: () => import('../views/contabilidad/tablero/Tablero.vue') },
                { path: '/contabilidad/cuentas_contables', name: 'contabilidad_cuentas_contables', beforeEnter: permisoRutas, component: () => import('../views/contabilidad/cuentas_contables/CuentasContables.vue') },
                { path: '/contabilidad/polizas', name: 'contabilidad_polizas', beforeEnter: permisoRutas, component: () => import('../views/contabilidad/polizas/Polizas.vue') },
                { path: '/contabilidad/periodos', name: 'contabilidad_periodos', beforeEnter: permisoRutas, component: () => import('../views/contabilidad/periodos/Periodos.vue') },
                { path: '/contabilidad/cierres', name: 'contabilidad_cierres', beforeEnter: permisoRutas, component: () => import('../views/contabilidad/cierres/Cierres.vue') },
                { path: '/reportes/cuentas_por_cobrar', name: 'reportes_cuentas_por_cobrar', beforeEnter: permisoRutas, component: () => import('../views/reportes/cuentas_por_cobrar/CuentasPorCobrar.vue') },
                { path: '/reportes/cuentas_por_pagar', name: 'reportes_cuentas_por_pagar', beforeEnter: permisoRutas, component: () => import('../views/reportes/cuentas_por_pagar/CuentasPorPagar.vue') },
                { path: '/reportes/cfdi_sin_poliza', name: 'reportes_cfdi_sin_poliza', beforeEnter: permisoRutas, component: () => import('../views/reportes/cfdi_sin_poliza/CfdiSinPoliza.vue') },
                { path: '/reportes/contabilidad/balanza_comprobacion', name: 'reportes_contabilidad_balanza_comprobacion', beforeEnter: permisoRutas, component: () => import('../views/reportes/contabilidad/balanza_comprobacion/BalanzaComprobacion.vue') },
                { path: '/reportes/contabilidad/auxiliares', name: 'reportes_contabilidad_auxiliares', beforeEnter: permisoRutas, component: () => import('../views/reportes/contabilidad/auxiliares/Auxiliares.vue') },
                { path: '/reportes/contabilidad/balance_general', name: 'reportes_contabilidad_balance_general', beforeEnter: permisoRutas, component: () => import('../views/reportes/contabilidad/balance_general/BalanceGeneral.vue') },
                { path: '/reportes/contabilidad/estado_resultados', name: 'reportes_contabilidad_estado_resultados', beforeEnter: permisoRutas, component: () => import('../views/reportes/contabilidad/estado_resultados/EstadoResultados.vue') },
                {
                    path: '/reportes/reportes_dinamicos',
                    name: 'reportes_dinamicos',
                    beforeEnter: permisoRutas,
                    component: () => import('../views/reportes/reportes_dinamicos/ReportesDinamicos.vue')
                },
                {
                    path: '/reportes/contabilidad_fac',
                    name: 'reportes_contabilidad_fac',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "reportes_contabilidad_fac" */ '../views/reportes/contabilidad_fac/ContabilidadFac.vue')
                },

                {
                    path: '/reportes/dashBoard_facturacion',
                    name: 'reportes_dashBoard_facturacion',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "reportes_dashBoard_facturacion" */ '../views/reportes/dashboard_facturacion/DashboardFacturacion.vue')
                },

                {
                    path: '/reportes/conceptos_facturados',
                    name: 'reportes_conceptos_facturados',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "reportes_conceptos_facturados" */ '../views/reportes/conceptos_facturacion/ConceptosFacturacion.vue')
                },

                {
                    path: '/mdcapital/prestamos_activos',
                    name: 'mdcapital_prestamos_activos',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "mdcapital_prestamos_activos" */ '../views/mdcapital/prestamos_activos/PrestamosActivos.vue')
                },

                {
                    path: '/recursos_humanos/catalogo_rh',
                    name: 'recursos_humanos_catalogo_rh',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "recursos_humanos_catalogo_rh" */ '../views/recursos_humanos/catalogo_rh/CatalogoRh.vue')
                },

                {
                    path: '/recursos_humanos/alta_personal',
                    name: 'recursos_humanos_alta_personal',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "recursos_humanos_alta_personal" */ '../views/recursos_humanos/alta_personal/AltaPersonal.vue')
                },

                {
                    path: '/recursos_humanos/mesa_control',
                    name: 'recursos_humanos_mesa_control',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "recursos_humanos_mesa_control" */ '../views/recursos_humanos/mesa_control/MesaControl.vue')
                },

                {
                    path: '/recursos_humanos/empleados',
                    name: 'recursos_humanos_empleados',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "recursos_humanos_empleados" */ '../views/recursos_humanos/empleados/Empleados.vue')
                },
                {
                    path: '/recursos_humanos/captura_sueldos',
                    name: 'recursos_humanos_captura_sueldos',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "recursos_humanos_captura_sueldos" */ '@/views/recursos_humanos/captura_sueldos/CapturaSueldos.vue')
                },

                {
                    path: '/nube/conflictos',
                    name: 'nube_conflictos',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "nube_conflictos" */ '../views/nube/conflictos/Conflictos.vue')
                },
                {
                    path: '/nube/dispositivos',
                    name: 'nube_dispositivos',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "nube_dispositivos" */ '../views/nube/dispositivos/Dispositivos.vue')
                },
                {
                    path: '/nube/configuracion',
                    name: 'nube_configuracion',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "nube_configuracion" */ '../views/nube/configuracion/Configuracion.vue')
                },
                {
                    path: '/nube/permisos',
                    name: 'nube_permisos',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "nube_permisos" */ '../views/nube/permisos/Permisos.vue')
                },
                {
                    path: '/nube/kiosco',
                    name: 'nube_kiosco',
                    beforeEnter: permisoRutas,
                    component: () => import(/* webpackChunkName: "nube_kiosco" */ '../views/nube/kiosco/Kiosco.vue')
                }
            ]
        }
    ]
});

router.afterEach((to, from, failure) => {
    if (!failure) registrarPantallaActual(['archivos_portal', 'archivos_enlace'].includes(to.name) ? '/nube/kiosco' : to.matched.some((registro) => registro.name === 'app') ? to.path : '');
});

export default router;
