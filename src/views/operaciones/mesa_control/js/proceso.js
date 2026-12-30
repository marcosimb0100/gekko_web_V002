import { FilterMatchMode } from '@primevue/core/api';

import { useToast } from 'primevue/usetoast';

import { computed, ref, watch, onBeforeUnmount } from 'vue';
import { estadoSocket } from '../../../../helpers/socket';

import { useStore } from 'vuex';

import * as XLSX from 'xlsx';
import usePostproceso from './postproceso';

const useProceso = (modoNotas = false) => {
    const store = useStore();
    const postproceso = usePostproceso({ obtenerFiltros: () => ({ fecha_inicial: handleFechaApi(fechaInicial.value), fecha_final: handleFechaApi(fechaFinal.value), company_id: String(empresaFiltro.value || '') }) });
    let vistaActiva = true;
    let mesaPendiente = false, actualizandoMesa = false, timerMesa = null;
    let ultimaActualizacion = 0;
    const handleContextoMesa = () => JSON.stringify([fechaInicial.value, fechaFinal.value, tipoSolicitudFiltro.value, estatusFiltro.value, empresaFiltro.value]);
    const handleProgramarMesa = () => {
        mesaPendiente = true;
        if (!vistaActiva || timerMesa || actualizandoMesa) return;
        timerMesa = setTimeout(handleActualizarMesaTiempoReal, Math.max(800, 3000 - (Date.now() - ultimaActualizacion)));
    };
    const handleActualizarMesaTiempoReal = async () => {
        timerMesa = null;
        if (!vistaActiva || !mesaPendiente) return;
        // No reemplazar filas mientras el usuario confirma o edita una solicitud.
        if (cargandoSolicitudes.value || cargandoErroresTimbrado.value || procesandoMasivo.value || procesandoErrorTimbrado.value || dialogDetalle.value || dialogRechazo.value || dialogRechazoMasivo.value || dialogEditarConceptos.value || dialogResolverError.value) {
            handleProgramarMesa();
            return;
        }
        if (!fechaInicial.value || !fechaFinal.value || fechaInicial.value > fechaFinal.value) return;
        mesaPendiente = false;
        actualizandoMesa = true;
        ultimaActualizacion = Date.now();
        try {
            await Promise.all([handleRecargarSolicitudes(true), handleCargarDashboard(true), handleCargarErroresTimbrado(true)]);
        } finally {
            actualizandoMesa = false;
            if (vistaActiva && mesaPendiente) handleProgramarMesa();
        }
    };
    watch(() => estadoSocket.revisionMesa, handleProgramarMesa);
    watch(() => estadoSocket.revisionConexion, handleProgramarMesa);
    onBeforeUnmount(() => {
        vistaActiva = false;
        mesaPendiente = false;
        clearTimeout(timerMesa);
    });

    const toast = useToast();

    // ============================================================

    // FECHAS

    // ============================================================

    const ahora = new Date();

    const fechaActual = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());

    const fechaInicial = ref(new Date(ahora.getFullYear(), ahora.getMonth(), 1));

    const fechaFinal = ref(new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()));

    // ============================================================

    // FILTROS

    // ============================================================

    const tipoSolicitudFiltro = ref('facturas');

    const estatusFiltro = ref(modoNotas ? 'timbrada' : 'pendiente');

    const empresaFiltro = ref('');

    // ============================================================

    // TABLA

    // ============================================================

    const solicitudes = ref([]);

    const cargandoSolicitudes = ref(false);

    // ============================================================

    // SELECCION FACTURAS PENDIENTES

    // ============================================================

    const facturasSeleccionadas = ref([]);

    const procesandoMasivo = ref(false);

    const dialogRechazoMasivo = ref(false);

    const motivoRechazoMasivo = ref('');

    // ============================================================

    // DASHBOARD

    // ============================================================

    const dashboardEnEspera = ref(null);
    const resumenEnEspera = computed(() => {
        if (!dashboardEnEspera.value) return null;
        const empresas = dashboardEnEspera.value.filter((item) => !empresaFiltro.value || String(item.company_id) === String(empresaFiltro.value));
        return empresas.reduce((suma, item) => ({ facturas: suma.facturas + Number(item.facturas || 0), complementos: suma.complementos + Number(item.complementos || 0), total: suma.total + Number(item.total || 0) }), {
            facturas: 0,
            complementos: 0,
            total: 0
        });
    });
    const dashboardFacturasPendientes = ref([]);
    const dashboardNotas = ref([]);

    const dashboardFacturasTimbradas = ref([]);

    const dashboardComplementosPendientes = ref([]);

    const dashboardComplementosTimbrados = ref([]);

    const erroresTimbrado = ref({ facturas: 0, complementos: 0 });
    const dialogListadoErrores = ref(false);
    const solicitudesConError = ref([]);
    const cargandoListadoErrores = ref(false);
    const busquedaErrores = ref('');
    const tipoListadoErrores = ref('facturas');
    const solicitudesConErrorFiltradas = computed(() => {
        const texto = busquedaErrores.value.trim().toLowerCase();
        if (!texto) return solicitudesConError.value;
        return solicitudesConError.value.filter((item) =>
            [item.created_at, item.compania, item.cliente, item.factura_serie, item.factura_folio, item.uuid, item.error_timbrado].some((valor) =>
                String(valor ?? '')
                    .toLowerCase()
                    .includes(texto)
            )
        );
    });
    const cargandoErroresTimbrado = ref(false);
    const procesandoErrorTimbrado = ref(false);
    const dialogResolverError = ref(false);
    const solicitudErrorSeleccionada = ref(null);
    const accionErrorSeleccionada = ref('');
    const motivoErrorTimbrado = ref('');
    const resumenErroresTimbrado = computed(() => (tipoSolicitudFiltro.value === 'facturas' ? erroresTimbrado.value.facturas : erroresTimbrado.value.complementos));

    // ============================================================

    // BUSCADOR

    // ============================================================

    const filtros = ref({
        global: {
            value: null,

            matchMode: FilterMatchMode.CONTAINS
        }
    });

    // ============================================================

    // DIALOGS

    // ============================================================

    const dialogDetalle = ref(false);

    const dialogRechazo = ref(false);

    const dialogEditarConceptos = ref(false);

    const solicitudDetalle = ref(null);

    const motivoRechazo = ref('');

    const dialogPdf = ref(false);

    const pdfUrl = ref('');

    const pdfNombre = ref('');

    const pdfCargando = ref(false);

    // ============================================================

    // CONCEPTOS

    // ============================================================

    const conceptosEditables = ref([]);

    const conceptosDisponibles = ref([]);

    const solicitudEditando = ref(null);

    const conceptoNuevoId = ref('');

    const cantidadNuevo = ref('');

    const valorUnitarioNuevo = ref('');

    // ============================================================

    // CATALOGOS

    // ============================================================

    const tiposSolicitud = [
        {
            label: 'Facturas',

            value: 'facturas'
        },

        {
            label: 'Complementos de pago',

            value: 'complementos_pago'
        },
        { label: 'Notas', value: 'notas' }
    ];

    const estatusSolicitud = [
        {
            label: 'Pendientes',

            value: 'pendiente'
        },

        {
            label: 'Timbradas',

            value: 'timbrada'
        },
        { label: 'Error de timbrado', value: 'error_timbrado' }
    ];

    // ============================================================

    // TOTAL REGISTRO

    // ============================================================

    const handleObtenerTotal = (item) => {
        if (!item) {
            return 0;
        }

        return Number(item.montoTotal ?? item.total ?? item.monto_total_pagos ?? item.monto ?? 0);
    };

    // ============================================================

    // SELECCION

    // ============================================================

    const mostrarSeleccionFacturas = computed(() => {
        return tipoSolicitudFiltro.value === 'facturas' && estatusFiltro.value === 'pendiente';
    });

    const cantidadFacturasSeleccionadas = computed(() => {
        return facturasSeleccionadas.value.length;
    });

    const totalFacturasSeleccionadas = computed(() => {
        return facturasSeleccionadas.value.reduce((total, item) => {
            return total + handleObtenerTotal(item);
        }, 0);
    });

    const handleLimpiarSeleccionFacturas = () => {
        facturasSeleccionadas.value = [];
    };

    // ============================================================

    // FECHA API

    // ============================================================

    const handleFechaApi = (fecha) => {
        if (!fecha) {
            return '';
        }

        const value = fecha instanceof Date ? fecha : new Date(fecha);

        const anio = value.getFullYear();

        const mes = String(value.getMonth() + 1).padStart(2, '0');

        const dia = String(value.getDate()).padStart(2, '0');

        return `${anio}-${mes}-${dia}`;
    };

    // ============================================================

    // PARAMETROS FECHA

    // ============================================================

    const handleParametrosFecha = () => {
        const parametros = new URLSearchParams();

        parametros.append('fecha_inicial', handleFechaApi(fechaInicial.value));

        parametros.append('fecha_final', handleFechaApi(fechaFinal.value));

        return parametros.toString();
    };

    // ============================================================

    // VALIDAR FECHAS

    // ============================================================

    const handleValidarFechas = () => {
        if (!fechaInicial.value || !fechaFinal.value) {
            toast.add({
                severity: 'warn',

                summary: 'Notificación',

                detail: 'Selecciona la fecha ' + 'inicial y final.',

                life: 3000
            });

            return false;
        }

        if (fechaInicial.value > fechaFinal.value) {
            toast.add({
                severity: 'warn',

                summary: 'Notificación',

                detail: 'La fecha inicial ' + 'no puede ser mayor ' + 'a la fecha final.',

                life: 3000
            });

            return false;
        }

        return true;
    };

    // ============================================================

    // ENDPOINT

    // ============================================================

    const handleEndpointSolicitudes = () => {
        if (tipoSolicitudFiltro.value === 'notas') return '/solicitud_detallada/notas';
        if (estatusFiltro.value === 'error_timbrado') return '/solicitud_detallada/errores_timbrado';
        if (tipoSolicitudFiltro.value === 'facturas') {
            return estatusFiltro.value === 'timbrada' ? '/solicitud_detallada/timbradas' : '/solicitud_detallada/pendientes';
        }

        return estatusFiltro.value === 'timbrada' ? '/solicitud_detallada/complementos_pago/timbradas' : '/solicitud_detallada/complementos_pago/pendientes';
    };

    // ============================================================

    // RESPUESTA SOLICITUDES

    // ============================================================

    const handleObtenerSolicitudesRespuesta = (respuesta) => {
        if (respuesta?.estatus !== 200) {
            return [];
        }

        return respuesta?.datos?.solicitudes ?? [];
    };

    // ============================================================

    // CONSULTAR TABLA

    // ============================================================

    const handleRecargarSolicitudes = async (silencioso = false) => {
        silencioso = silencioso === true;
        const contexto = handleContextoMesa();
        if (!handleValidarFechas()) {
            return;
        }

        cargandoSolicitudes.value = true;

        try {
            const parametros = new URLSearchParams(handleParametrosFecha());
            if (tipoSolicitudFiltro.value === 'notas') parametros.set('estatus', estatusFiltro.value);
            else if (estatusFiltro.value === 'error_timbrado') {
                parametros.set('tipo_solicitud', tipoSolicitudFiltro.value === 'facturas' ? 'factura' : 'complemento_pago');
                if (empresaFiltro.value) parametros.set('company_id', String(empresaFiltro.value));
            }
            const direccion = handleEndpointSolicitudes() + '?' + parametros.toString();

            const res = await store.dispatch(silencioso ? 'api/apiGetTokenSinCargando' : 'api/apiGetToken', {
                direccion
            });

            if (!vistaActiva || contexto !== handleContextoMesa()) return;
            if (silencioso && res.estatus !== 200) return;
            if (res.estatus === 200) {
                solicitudes.value = res.datos?.solicitudes ?? [];
                if (silencioso) {
                    const filas = new Map(solicitudes.value.map((fila) => [fila._id, fila]));
                    facturasSeleccionadas.value = facturasSeleccionadas.value.filter((fila) => filas.has(fila._id)).map((fila) => filas.get(fila._id));
                }
            } else {
                solicitudes.value = [];

                toast.add({
                    severity: 'error',

                    summary: 'Notificación',

                    detail: res.mensaje || 'No fue posible consultar las solicitudes.',

                    life: 3000
                });
            }
        } catch (error) {
            if (!vistaActiva || silencioso) return;
            console.error('ERROR CONSULTANDO SOLICITUDES:', error);

            solicitudes.value = [];

            toast.add({
                severity: 'error',

                summary: 'Notificación',

                detail: 'Ocurrió un error al consultar ' + 'las solicitudes.',

                life: 3000
            });
        } finally {
            cargandoSolicitudes.value = false;
        }
    };

    // ============================================================

    // DASHBOARD

    // ============================================================

    // El endpoint de resumen devuelve contadores, NO el detalle de las solicitudes.
    const handleCargarErroresTimbrado = async (silencioso = false) => {
        silencioso = silencioso === true;
        const contexto = handleContextoMesa();
        if (!handleValidarFechas()) return;
        cargandoErroresTimbrado.value = true;
        if (!silencioso) erroresTimbrado.value = { facturas: 0, complementos: 0 };
        try {
            const parametros = new URLSearchParams(handleParametrosFecha());
            if (empresaFiltro.value) parametros.set('company_id', String(empresaFiltro.value));
            const res = await store.dispatch(silencioso ? 'api/apiGetTokenSinCargando' : 'api/apiGetToken', {
                direccion: '/solicitud_detallada/resumen_errores_timbrado?' + parametros.toString()
            });
            if (!vistaActiva || contexto !== handleContextoMesa()) return;
            if (res?.estatus !== 200) throw new Error(res?.mensaje || 'Error al consultar los errores de timbrado');
            const datos = res?.datos || {};
            erroresTimbrado.value = {
                facturas: Number(datos.facturas || 0),
                complementos: Number(datos.complementos || 0)
            };
        } catch (error) {
            if (!vistaActiva || silencioso) return;
            console.error('ERROR RESUMEN TIMBRADO:', error);
            toast.add({ severity: 'warn', summary: 'Error de timbrado', detail: 'No se pudo consultar el contador de errores.', life: 3500 });
        } finally {
            cargandoErroresTimbrado.value = false;
        }
    };

    const handleCargarDashboard = async (silencioso = false) => {
        silencioso = silencioso === true;
        const contexto = handleContextoMesa();
        if (!handleValidarFechas()) {
            return;
        }

        const parametros = handleParametrosFecha();

        try {
            const [facturasPendientes, facturasTimbradas, complementosPendientes, complementosTimbrados, enEspera, notas] = await Promise.all([
                store.dispatch(silencioso ? 'api/apiGetTokenSinCargando' : 'api/apiGetToken', {
                    direccion: '/solicitud_detallada/pendientes' + '?' + parametros
                }),

                store.dispatch(silencioso ? 'api/apiGetTokenSinCargando' : 'api/apiGetToken', {
                    direccion: '/solicitud_detallada/timbradas' + '?' + parametros
                }),

                store.dispatch(silencioso ? 'api/apiGetTokenSinCargando' : 'api/apiGetToken', {
                    direccion: '/solicitud_detallada/' + 'complementos_pago/pendientes' + '?' + parametros
                }),

                store.dispatch(silencioso ? 'api/apiGetTokenSinCargando' : 'api/apiGetToken', {
                    direccion: '/solicitud_detallada/' + 'complementos_pago/timbradas' + '?' + parametros
                }),
                store.dispatch(silencioso ? 'api/apiGetTokenSinCargando' : 'api/apiGetToken', { direccion: '/solicitud_detallada/resumen_en_espera_timbrado?' + parametros }),
                store.dispatch('api/apiGetTokenSinCargando', { direccion: '/solicitud_detallada/notas?' + parametros })
            ]);

            if (!vistaActiva || contexto !== handleContextoMesa()) return;
            if (silencioso && [facturasPendientes, facturasTimbradas, complementosPendientes, complementosTimbrados, enEspera, notas].some((res) => res?.estatus !== 200)) return;
            dashboardEnEspera.value = enEspera?.estatus === 200 && Array.isArray(enEspera.datos?.empresas) ? enEspera.datos.empresas : null;
            dashboardNotas.value = handleObtenerSolicitudesRespuesta(notas);
            dashboardFacturasPendientes.value = handleObtenerSolicitudesRespuesta(facturasPendientes);

            dashboardFacturasTimbradas.value = handleObtenerSolicitudesRespuesta(facturasTimbradas);

            dashboardComplementosPendientes.value = handleObtenerSolicitudesRespuesta(complementosPendientes);

            dashboardComplementosTimbrados.value = handleObtenerSolicitudesRespuesta(complementosTimbrados);
        } catch (error) {
            if (!vistaActiva || silencioso) return;
            console.error('ERROR DASHBOARD:', error);
            dashboardEnEspera.value = null;

            dashboardFacturasPendientes.value = [];
            dashboardNotas.value = [];

            dashboardFacturasTimbradas.value = [];

            dashboardComplementosPendientes.value = [];

            dashboardComplementosTimbrados.value = [];
        }
    };

    // ============================================================

    // FILTRAR EMPRESA

    // ============================================================

    const handleFiltrarEmpresa = (registros) => {
        if (!empresaFiltro.value) {
            return registros;
        }

        return registros.filter((item) => String(item.company_id) === String(empresaFiltro.value));
    };

    // ============================================================

    // DASHBOARD COMPUTED

    // ============================================================

    const resumenDashboard = computed(() => {
        const facturasPendientes = handleFiltrarEmpresa(dashboardFacturasPendientes.value);

        const facturasTimbradas = handleFiltrarEmpresa(dashboardFacturasTimbradas.value);

        const complementosPendientes = handleFiltrarEmpresa(dashboardComplementosPendientes.value);

        const complementosTimbrados = handleFiltrarEmpresa(dashboardComplementosTimbrados.value);

        const facturas = [...facturasPendientes, ...facturasTimbradas];

        const complementos = [...complementosPendientes, ...complementosTimbrados];

        const notas = handleFiltrarEmpresa(dashboardNotas.value);
        const notasTimbradas = notas.filter(({ estatus }) => estatus === 'timbrada');
        const ingresos = notasTimbradas.filter(({ tipo_de_comprobante }) => tipo_de_comprobante === 'I');
        const egresos = notasTimbradas.filter(({ tipo_de_comprobante }) => tipo_de_comprobante === 'E');
        const sumar = (notas) => notas.reduce((total, nota) => total + handleObtenerTotal(nota), 0);
        const pendientes = [...facturasPendientes, ...complementosPendientes, ...notas.filter(({ estatus }) => estatus === 'pendiente')];

        const todos = [...facturas, ...complementos];

        const importe = todos.reduce((total, item) => {
            return total + handleObtenerTotal(item);
        }, 0);

        return {
            pendientes: pendientes.length,

            facturas: facturas.length,

            complementos: complementos.length,

            total: todos.length + notas.length,
            notas: notasTimbradas.length,
            notasIngreso: ingresos.length,
            notasEgreso: egresos.length,
            importeNotasIngreso: sumar(ingresos),
            importeNotasEgreso: sumar(egresos),
            notasEnEspera: notas.filter(({ estatus }) => estatus === 'aceptada').length,
            notasError: notas.filter(({ estatus }) => estatus === 'error_timbrado').length,

            importe
        };
    });

    // ============================================================

    // EMPRESAS

    // ============================================================

    const empresasFiltro = computed(() => {
        const todos = [...dashboardFacturasPendientes.value, ...dashboardFacturasTimbradas.value, ...dashboardComplementosPendientes.value, ...dashboardComplementosTimbrados.value, ...dashboardNotas.value, ...(dashboardEnEspera.value || [])];

        const empresas = todos

            .filter((item) => item.company_id && item.compania)

            .map((item) => ({
                _id: item.company_id,

                nombre: item.compania
            }));

        return empresas.filter((item, index, array) => index === array.findIndex((empresa) => String(empresa._id) === String(item._id))).sort((a, b) => a.nombre.localeCompare(b.nombre));
    });

    // ============================================================

    // SOLICITUDES FILTRADAS

    // ============================================================

    const solicitudesFiltradas = computed(() => {
        return handleFiltrarEmpresa(solicitudes.value);
    });

    // ============================================================

    // EXPORTABLES

    // ============================================================

    const solicitudesExportables = computed(() => {
        const registros = solicitudesFiltradas.value;

        const busqueda = String(filtros.value?.global?.value ?? '')
            .trim()

            .toLowerCase();

        if (!busqueda) {
            return registros;
        }

        const campos = ['created_at', 'cliente', 'compania', 'uso_cfdi', 'banco', 'cuenta_banco', 'estatus', 'factura_serie', 'factura_folio', 'uuid'];

        return registros.filter((item) =>
            campos.some((campo) =>
                String(item?.[campo] ?? '')
                    .toLowerCase()

                    .includes(busqueda)
            )
        );
    });

    // ============================================================

    // TITULO TABLA

    // ============================================================

    const tituloTabla = computed(() => {
        if (tipoSolicitudFiltro.value === 'notas') return 'Notas ' + (estatusSolicitud.find(({ value }) => value === estatusFiltro.value)?.label || '');
        const tipo = tipoSolicitudFiltro.value === 'facturas' ? 'Facturas' : 'Complementos';

        const estatus = estatusFiltro.value === 'timbrada' ? 'timbrados' : 'pendientes';

        return `${tipo} ${estatus}`;
    });

    // ============================================================

    // MONEY

    // ============================================================

    const handleMoney = (valor) => {
        return new Intl.NumberFormat('es-MX', {
            style: 'currency',

            currency: 'MXN',

            minimumFractionDigits: 2,

            maximumFractionDigits: 2
        }).format(Number(valor ?? 0));
    };

    // ============================================================

    // CAMBIAR TIPO

    // ============================================================

    const handleCargarListadoErrores = async () => {
        if (!handleValidarFechas()) return;
        cargandoListadoErrores.value = true;
        try {
            const parametros = new URLSearchParams(handleParametrosFecha());
            parametros.set('tipo_solicitud', tipoListadoErrores.value === 'facturas' ? 'factura' : 'complemento_pago');
            if (empresaFiltro.value) parametros.set('company_id', String(empresaFiltro.value));
            const res = await store.dispatch('api/apiGetToken', {
                direccion: '/solicitud_detallada/errores_timbrado?' + parametros.toString()
            });
            if (res?.estatus !== 200) throw new Error(res?.mensaje || 'No se pudieron consultar los errores.');
            solicitudesConError.value = res?.datos?.solicitudes ?? [];
        } catch (error) {
            solicitudesConError.value = [];
            toast.add({ severity: 'error', summary: 'Errores de timbrado', detail: error?.message || 'Error al consultar registros.', life: 4000 });
        } finally {
            cargandoListadoErrores.value = false;
        }
    };

    const handleSeleccionarErroresTimbrado = async () => {
        if (tipoSolicitudFiltro.value === 'notas') {
            estatusFiltro.value = 'error_timbrado';
            await handleCambiarEstatus();
            return;
        }
        if (!handleValidarFechas()) return;
        tipoListadoErrores.value = tipoSolicitudFiltro.value;
        busquedaErrores.value = '';
        dialogListadoErrores.value = true;
        await handleCargarListadoErrores();
    };

    const handleAbrirResolverError = (solicitud, accion) => {
        if (!solicitud?._id || !['pendiente', 'rechazada'].includes(accion)) return;
        solicitudErrorSeleccionada.value = solicitud;
        accionErrorSeleccionada.value = accion;
        motivoErrorTimbrado.value = '';
        dialogResolverError.value = true;
    };

    const handleCerrarResolverError = () => {
        if (procesandoErrorTimbrado.value) return;
        dialogResolverError.value = false;
        solicitudErrorSeleccionada.value = null;
        accionErrorSeleccionada.value = '';
        motivoErrorTimbrado.value = '';
    };

    const handleConfirmarResolverError = async () => {
        const solicitud = solicitudErrorSeleccionada.value;
        const accion = accionErrorSeleccionada.value;
        if (!solicitud?._id || !['pendiente', 'rechazada'].includes(accion) || procesandoErrorTimbrado.value) return;
        if (accion === 'rechazada' && !motivoErrorTimbrado.value.trim()) {
            toast.add({ severity: 'warn', summary: 'Motivo requerido', detail: 'Indica el motivo del rechazo.', life: 3500 });
            return;
        }
        procesandoErrorTimbrado.value = true;
        try {
            const res = await store.dispatch('api/apiPutToken', {
                direccion: '/solicitud_detallada/errores_timbrado/resolver',
                datosJson: {
                    solicitud_id: solicitud._id,
                    tipo_solicitud: tipoListadoErrores.value === 'facturas' ? 'factura' : 'complemento_pago',
                    accion,
                    motivo: motivoErrorTimbrado.value.trim()
                }
            });
            if (res?.estatus !== 200) throw new Error(res?.mensaje || 'No fue posible actualizar el estatus.');
            dialogResolverError.value = false;
            solicitudErrorSeleccionada.value = null;
            motivoErrorTimbrado.value = '';
            toast.add({ severity: 'success', summary: 'Solicitud actualizada', detail: res?.mensaje || 'Estatus actualizado correctamente.', life: 3500 });
            await Promise.all([handleCargarListadoErrores(), handleCargarDashboard(), handleCargarErroresTimbrado()]);
        } catch (error) {
            toast.add({ severity: 'error', summary: 'Error', detail: error?.message || 'No se pudo cambiar el estatus.', life: 4000 });
        } finally {
            procesandoErrorTimbrado.value = false;
        }
    };

    const handleCambiarTipoSolicitud = async () => {
        empresaFiltro.value = '';

        filtros.value.global.value = null;

        handleLimpiarSeleccionFacturas();

        await Promise.all([handleRecargarSolicitudes(), handleCargarErroresTimbrado()]);
    };

    // ============================================================

    // CAMBIAR ESTATUS

    // ============================================================

    const handleCambiarEstatus = async () => {
        filtros.value.global.value = null;

        handleLimpiarSeleccionFacturas();

        await handleRecargarSolicitudes();
    };

    // ============================================================

    // CAMBIAR EMPRESA

    // ============================================================

    const handleCambiarEmpresa = async () => {
        handleLimpiarSeleccionFacturas();
        await handleCargarErroresTimbrado();
    };

    // ============================================================

    // TARJETA TIPO

    // ============================================================

    const handleSeleccionarTipoResumen = async (tipo) => {
        tipoSolicitudFiltro.value = tipo;

        await handleCambiarTipoSolicitud();
    };

    // ============================================================

    // CONSULTAR

    // ============================================================

    const handleConsultar = async () => {
        if (!handleValidarFechas()) {
            return;
        }

        empresaFiltro.value = '';

        filtros.value.global.value = null;

        handleLimpiarSeleccionFacturas();

        await Promise.all([handleRecargarSolicitudes(), handleCargarDashboard(), handleCargarErroresTimbrado()]);
    };

    // ============================================================

    // LIMPIAR

    // ============================================================

    const handleLimpiarFiltroCompleto = async () => {
        const hoy = new Date();

        tipoSolicitudFiltro.value = 'facturas';

        estatusFiltro.value = 'pendiente';

        fechaInicial.value = new Date(hoy.getFullYear(), hoy.getMonth(), 1);

        fechaFinal.value = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());

        empresaFiltro.value = '';

        filtros.value.global.value = null;

        handleLimpiarSeleccionFacturas();

        await Promise.all([handleRecargarSolicitudes(), handleCargarDashboard(), handleCargarErroresTimbrado()]);
    };

    // ============================================================

    // ESTATUS

    // ============================================================

    const handleNombreEstatus = (estatus) => {
        const valor = String(estatus ?? '').toLowerCase();

        if (valor === 'error_timbrado') return 'Error de timbrado';
        if (valor === 'timbrada') {
            return 'Timbrada';
        }

        if (valor === 'rechazada') {
            return 'Rechazada';
        }

        if (valor === 'aceptada' || valor === 'pendiente') {
            return 'Pendiente';
        }

        return estatus || '-';
    };

    const handleClaseEstatus = (estatus) => {
        const valor = String(estatus ?? '').toLowerCase();
        if (valor === 'error_timbrado') return 'error_timbrado';

        if (valor === 'timbrada') {
            return 'timbrada';
        }

        if (valor === 'rechazada') {
            return 'rechazada';
        }

        return 'pendiente';
    };

    // ============================================================

    // DETALLE

    // ============================================================

    const handleAbrirDetalle = (rowData) => {
        solicitudDetalle.value = rowData;

        dialogDetalle.value = true;
    };

    const handleCerrarDetalle = () => {
        solicitudDetalle.value = null;

        dialogDetalle.value = false;
    };

    // ============================================================

    // RECHAZO

    // ============================================================

    const handleAbrirRechazo = (rowData) => {
        solicitudDetalle.value = rowData;

        motivoRechazo.value = '';

        dialogRechazo.value = true;
    };

    const handleCerrarRechazo = () => {
        solicitudDetalle.value = null;

        motivoRechazo.value = '';

        dialogRechazo.value = false;
    };

    // ============================================================

    // ACEPTAR

    // ============================================================

    const handleAceptarSolicitud = async (rowData) => {
        const direccion = tipoSolicitudFiltro.value === 'complementos_pago' ? '/solicitud_detallada/complementos_pago/aceptar' : '/solicitud_detallada/aceptar';

        const res = await store.dispatch('api/apiPutToken', {
            direccion,

            datosJson: {
                solicitud_id: rowData._id
            }
        });

        if (res.estatus !== 200) {
            toast.add({
                severity: 'error',

                summary: 'Notificación',

                detail: res.mensaje,

                life: 3000
            });

            return;
        }

        toast.add({
            severity: 'success',

            summary: 'Notificación',

            detail: res.mensaje,

            life: 3000
        });

        handleLimpiarSeleccionFacturas();

        await Promise.all([handleRecargarSolicitudes(), handleCargarDashboard(), handleCargarErroresTimbrado()]);
    };

    // ============================================================

    // RECHAZAR

    // ============================================================

    const handleRechazarSolicitud = async () => {
        if (!solicitudDetalle.value?._id) {
            return;
        }

        if (!motivoRechazo.value.trim()) {
            toast.add({
                severity: 'warn',

                summary: 'Notificación',

                detail: 'Escribe el motivo.',

                life: 3000
            });

            return;
        }

        const direccion = tipoSolicitudFiltro.value === 'complementos_pago' ? '/solicitud_detallada/complementos_pago/rechazar' : '/solicitud_detallada/rechazar';

        const res = await store.dispatch('api/apiPutToken', {
            direccion,

            datosJson: {
                solicitud_id: solicitudDetalle.value._id,

                motivo: motivoRechazo.value.trim()
            }
        });

        if (res.estatus !== 200) {
            toast.add({
                severity: 'error',

                summary: 'Notificación',

                detail: res.mensaje,

                life: 3000
            });

            return;
        }

        handleCerrarRechazo();

        handleLimpiarSeleccionFacturas();

        toast.add({
            severity: 'success',

            summary: 'Notificación',

            detail: res.mensaje,

            life: 3000
        });

        await Promise.all([handleRecargarSolicitudes(), handleCargarDashboard(), handleCargarErroresTimbrado()]);
    };

    // ============================================================
    // PROCESO MASIVO - FACTURAR / RECHAZAR
    //
    // Reutiliza los endpoints individuales actuales.
    // No requiere cambios en la API.
    // ============================================================

    const handleAceptarSolicitudesMasivo = async () => {
        if (!facturasSeleccionadas.value.length || procesandoMasivo.value) {
            return;
        }

        const seleccionadas = [...facturasSeleccionadas.value];

        let correctas = 0;
        let errores = 0;

        procesandoMasivo.value = true;

        try {
            for (const solicitud of seleccionadas) {
                try {
                    const res = await store.dispatch('api/apiPutToken', {
                        direccion: '/solicitud_detallada/aceptar',
                        datosJson: {
                            solicitud_id: solicitud._id
                        }
                    });

                    if (res?.estatus === 200) {
                        correctas += 1;
                    } else {
                        errores += 1;

                        console.error('ERROR FACTURANDO SOLICITUD:', solicitud._id, res?.mensaje || res);
                    }
                } catch (error) {
                    errores += 1;

                    console.error('ERROR FACTURANDO SOLICITUD:', solicitud._id, error);
                }
            }

            toast.add({
                severity: errores > 0 ? 'warn' : 'success',
                summary: 'Proceso masivo finalizado',
                detail: `Procesadas: ${seleccionadas.length}. ` + `Correctas: ${correctas}. ` + `Con error: ${errores}.`,
                life: errores > 0 ? 7000 : 4000
            });

            handleLimpiarSeleccionFacturas();

            await Promise.all([handleRecargarSolicitudes(), handleCargarDashboard(), handleCargarErroresTimbrado()]);
        } finally {
            procesandoMasivo.value = false;
        }
    };

    const handleAbrirRechazoMasivo = () => {
        if (!facturasSeleccionadas.value.length || procesandoMasivo.value) {
            return;
        }

        motivoRechazoMasivo.value = '';
        dialogRechazoMasivo.value = true;
    };

    const handleCerrarRechazoMasivo = () => {
        if (procesandoMasivo.value) {
            return;
        }

        motivoRechazoMasivo.value = '';
        dialogRechazoMasivo.value = false;
    };

    const handleRechazarSolicitudesMasivo = async () => {
        if (!facturasSeleccionadas.value.length || procesandoMasivo.value) {
            return;
        }

        const motivo = motivoRechazoMasivo.value.trim();

        if (!motivo) {
            toast.add({
                severity: 'warn',
                summary: 'Notificación',
                detail: 'Escribe el motivo de rechazo.',
                life: 3000
            });

            return;
        }

        const seleccionadas = [...facturasSeleccionadas.value];

        let correctas = 0;
        let errores = 0;

        procesandoMasivo.value = true;

        try {
            for (const solicitud of seleccionadas) {
                try {
                    const res = await store.dispatch('api/apiPutToken', {
                        direccion: '/solicitud_detallada/rechazar',
                        datosJson: {
                            solicitud_id: solicitud._id,
                            motivo
                        }
                    });

                    if (res?.estatus === 200) {
                        correctas += 1;
                    } else {
                        errores += 1;

                        console.error('ERROR RECHAZANDO SOLICITUD:', solicitud._id, res?.mensaje || res);
                    }
                } catch (error) {
                    errores += 1;

                    console.error('ERROR RECHAZANDO SOLICITUD:', solicitud._id, error);
                }
            }

            dialogRechazoMasivo.value = false;
            motivoRechazoMasivo.value = '';

            toast.add({
                severity: errores > 0 ? 'warn' : 'success',
                summary: 'Proceso masivo finalizado',
                detail: `Procesadas: ${seleccionadas.length}. ` + `Rechazadas: ${correctas}. ` + `Con error: ${errores}.`,
                life: errores > 0 ? 7000 : 4000
            });

            handleLimpiarSeleccionFacturas();

            await Promise.all([handleRecargarSolicitudes(), handleCargarDashboard(), handleCargarErroresTimbrado()]);
        } finally {
            procesandoMasivo.value = false;
        }
    };

    // ============================================================

    // DESCARGAR BLOB

    // ============================================================

    const handleDescargarBlob = async (direccion, nombreArchivo, direccionTimbrada = null) => {
        let res = await store.dispatch('api/apiGetblob', {
            direccion
        });

        let actualizarEstado = false;
        if (res.estatus === 409 && res.datos?.codigo === 'CFDI_YA_TIMBRADO' && direccionTimbrada) {
            res = await store.dispatch('api/apiGetblob', { direccion: direccionTimbrada });
            actualizarEstado = true;
        }

        if (res.estatus !== 200 || !res.data) {
            toast.add({
                severity: 'error',

                summary: 'Notificación',

                detail: res.mensaje || 'No fue posible descargar el archivo.',

                life: 3000
            });

            return;
        }

        const url = window.URL.createObjectURL(res.data);

        const link = document.createElement('a');

        link.href = url;

        link.download = nombreArchivo;

        document.body.appendChild(link);

        link.click();

        link.remove();

        window.URL.revokeObjectURL(url);
        if (actualizarEstado) await handleConsultar();
    };

    // ============================================================

    // ARCHIVO

    // ============================================================

    const handleDescargarArchivo = async (rowData) => {
        if (!rowData.tiene_archivo) {
            return;
        }

        await handleDescargarBlob('/solicitud_detallada/archivo/' + rowData._id, rowData.archivo_adjunto?.nombre_original || rowData.archivo_adjunto?.nombre_guardado || 'archivo_adjunto');
    };

    // ============================================================

    // XML

    // ============================================================

    const handleDescargarXml = async (rowData) => {
        const complemento = tipoSolicitudFiltro.value === 'complementos_pago';

        const timbrada = rowData.estatus === 'timbrada' || (!complemento && !!rowData.uuid) || estatusFiltro.value === 'timbrada';

        let direccion = '';

        let nombre = '';

        if (complemento) {
            direccion = timbrada ? '/solicitud_detallada/' + 'complementos_pago/' + `cfdi_timbrado/${rowData._id}` : '/solicitud_detallada/' + 'complementos_pago/' + `cfdi/${rowData._id}`;

            nombre = timbrada ? `CP-${rowData.factura_folio || rowData._id}.xml` : `complemento_pago_${rowData.uuid || rowData._id}.xml`;
        } else {
            direccion = timbrada ? `/solicitud_detallada/cfdi_timbrado/${rowData._id}` : `/solicitud_detallada/cfdi/${rowData._id}`;

            nombre = timbrada ? `F-${rowData.factura_folio || rowData._id}.xml` : `cfdi_${rowData.uuid || rowData._id}.xml`;
        }

        await handleDescargarBlob(direccion, nombre, !complemento && !timbrada ? `/solicitud_detallada/cfdi_timbrado/${rowData._id}` : null);
    };

    // ============================================================

    // PDF

    // ============================================================

    const handleDescargarPdf = async (rowData) => {
        const complemento = tipoSolicitudFiltro.value === 'complementos_pago';

        const timbrada = estatusFiltro.value === 'timbrada';

        let direccion = '';

        let nombre = '';

        if (complemento) {
            direccion = timbrada ? '/solicitud_detallada/' + 'complementos_pago/' + `pdf_timbrado/${rowData._id}` : '/solicitud_detallada/' + 'complementos_pago/' + `pdf/${rowData._id}`;

            nombre = timbrada ? `CP-${rowData.factura_folio || rowData._id}.pdf` : `complemento_pago_${rowData.uuid || rowData._id}.pdf`;
        } else {
            direccion = timbrada ? `/solicitud_detallada/pdf_timbrado/${rowData._id}` : `/solicitud_detallada/pdf/${rowData._id}`;

            nombre = timbrada ? `F-${rowData.factura_folio || rowData._id}.pdf` : `factura_${rowData.uuid || rowData._id}.pdf`;
        }

        await handleDescargarBlob(direccion, nombre);
    };

    // ============================================================

    // CONCEPTOS

    // ============================================================

    const normalizarTasa = (tasa) => {
        const valor = Number(tasa) || 0;

        return valor > 1 ? valor / 100 : valor;
    };

    const recalcularConcepto = (concepto) => {
        const cantidad = Number(concepto.cantidad || 0);

        const valorUnitario = Number(concepto.valor_unitario || 0);

        const importe = Number((cantidad * valorUnitario).toFixed(4));

        const traslado = (concepto.impuestos?.traslado ?? []).map((impuesto) => {
            const tasa = normalizarTasa(impuesto.tasa);

            return {
                ...impuesto,

                base: importe,

                tasa,

                importe: Number((importe * tasa).toFixed(4))
            };
        });

        const retencion = (concepto.impuestos?.retencion ?? []).map((impuesto) => {
            const tasa = normalizarTasa(impuesto.tasa);

            return {
                ...impuesto,

                base: importe,

                tasa,

                importe: Number((importe * tasa).toFixed(4))
            };
        });

        const totalTraslados = traslado.reduce(
            (total, item) => total + Number(item.importe || 0),

            0
        );

        const totalRetenciones = retencion.reduce(
            (total, item) => total + Number(item.importe || 0),

            0
        );

        return {
            ...concepto,

            cantidad,

            valor_unitario: valorUnitario,

            importe,

            impuestos: {
                traslado,

                retencion
            },

            total_traslados: totalTraslados,

            total_retenciones: totalRetenciones,

            total: Number((importe + totalTraslados - totalRetenciones).toFixed(4))
        };
    };

    const handleCambiarConceptoEditable = (index, campo, value) => {
        conceptosEditables.value[index] = recalcularConcepto({
            ...conceptosEditables.value[index],

            [campo]: value
        });
    };

    const handleEliminarConceptoEditable = (index) => {
        conceptosEditables.value.splice(index, 1);
    };

    const handleEditarConceptos = async (rowData) => {
        solicitudEditando.value = rowData;

        conceptosEditables.value = (rowData.conceptos ?? []).map((item) => ({
            ...item
        }));

        const res = await store.dispatch('api/apiGetToken', {
            direccion: '/solicitud_detallada/' + `conceptos/${rowData.client_id}/${rowData.company_id}`
        });

        conceptosDisponibles.value = res.estatus === 200 ? (res.datos?.conceptos ?? []) : [];

        conceptoNuevoId.value = '';

        cantidadNuevo.value = '';

        valorUnitarioNuevo.value = '';

        dialogEditarConceptos.value = true;
    };

    const handleObtenerDatosPdf = (rowData) => {
        const complemento = tipoSolicitudFiltro.value === 'complementos_pago';

        const timbrada = estatusFiltro.value === 'timbrada';

        let direccion = '';

        let nombre = '';

        if (complemento) {
            direccion = timbrada ? `/solicitud_detallada/complementos_pago/pdf_timbrado/${rowData._id}` : `/solicitud_detallada/complementos_pago/pdf/${rowData._id}`;

            nombre = timbrada ? `CP-${rowData.factura_folio || rowData._id}.pdf` : `complemento_pago_${rowData.uuid || rowData._id}.pdf`;
        } else {
            direccion = timbrada ? `/solicitud_detallada/pdf_timbrado/${rowData._id}` : `/solicitud_detallada/pdf/${rowData._id}`;

            nombre = timbrada ? `F-${rowData.factura_folio || rowData._id}.pdf` : `factura_${rowData.uuid || rowData._id}.pdf`;
        }

        return {
            direccion,

            nombre
        };
    };

    const handleVisualizarPdf = async (rowData) => {
        if (!rowData?._id) {
            return;
        }

        if (pdfUrl.value) {
            window.URL.revokeObjectURL(pdfUrl.value);

            pdfUrl.value = '';
        }

        const { direccion, nombre } = handleObtenerDatosPdf(rowData);

        pdfNombre.value = nombre;

        pdfCargando.value = true;

        dialogPdf.value = true;

        try {
            const res = await store.dispatch('api/apiGetblob', {
                direccion
            });

            if (res.estatus !== 200 || !res.data) {
                toast.add({
                    severity: 'error',

                    summary: 'Notificación',

                    detail: res.mensaje || 'No fue posible visualizar el PDF.',

                    life: 3000
                });

                handleCerrarPdf();

                return;
            }

            const blobPdf =
                res.data.type === 'application/pdf'
                    ? res.data
                    : new Blob([res.data], {
                          type: 'application/pdf'
                      });

            pdfUrl.value = window.URL.createObjectURL(blobPdf);
        } catch (error) {
            console.error('Error al visualizar PDF:', error);

            toast.add({
                severity: 'error',

                summary: 'Notificación',

                detail: 'No fue posible visualizar el PDF.',

                life: 3000
            });

            handleCerrarPdf();
        } finally {
            pdfCargando.value = false;
        }
    };

    const handleCerrarPdf = () => {
        dialogPdf.value = false;

        if (pdfUrl.value) {
            window.URL.revokeObjectURL(pdfUrl.value);
        }

        pdfUrl.value = '';

        pdfNombre.value = '';

        pdfCargando.value = false;
    };

    const handleDescargarPdfVisualizado = () => {
        if (!pdfUrl.value) {
            return;
        }

        const link = document.createElement('a');

        link.href = pdfUrl.value;

        link.download = pdfNombre.value || 'documento.pdf';

        document.body.appendChild(link);

        link.click();

        link.remove();
    };

    const handleAgregarConceptoEditable = () => {
        const concepto = conceptosDisponibles.value.find((item) => item._id === conceptoNuevoId.value);

        if (!concepto) {
            toast.add({
                severity: 'warn',

                summary: 'Notificación',

                detail: 'Selecciona un concepto.',

                life: 3000
            });

            return;
        }

        const cantidad = Number(cantidadNuevo.value);

        const valorUnitario = Number(valorUnitarioNuevo.value);

        if (cantidad <= 0 || valorUnitario <= 0) {
            toast.add({
                severity: 'warn',

                summary: 'Notificación',

                detail: 'Cantidad y valor unitario ' + 'deben ser mayores a 0.',

                life: 3000
            });

            return;
        }

        conceptosEditables.value.push(
            recalcularConcepto({
                ...concepto,

                concepto_id: concepto._id,

                cantidad,

                valor_unitario: valorUnitario,

                descuento: 0
            })
        );

        conceptoNuevoId.value = '';

        cantidadNuevo.value = '';

        valorUnitarioNuevo.value = '';
    };

    const handleGuardarConceptosEditados = async () => {
        if (!solicitudEditando.value?._id || !conceptosEditables.value.length) {
            return;
        }

        const subtotal = conceptosEditables.value.reduce(
            (total, item) => total + Number(item.importe || 0),

            0
        );

        const traslados = conceptosEditables.value.reduce(
            (total, item) => total + Number(item.total_traslados || 0),

            0
        );

        const retenciones = conceptosEditables.value.reduce(
            (total, item) => total + Number(item.total_retenciones || 0),

            0
        );

        const total = subtotal + traslados - retenciones;

        const res = await store.dispatch('api/apiPutToken', {
            direccion: '/solicitud_detallada/actualizar_conceptos',

            datosJson: {
                solicitud_id: solicitudEditando.value._id,

                conceptos: conceptosEditables.value,

                subtotal,

                traslados,

                retenciones,

                total
            }
        });

        if (res.estatus !== 200) {
            return;
        }

        dialogEditarConceptos.value = false;

        handleLimpiarSeleccionFacturas();

        await Promise.all([handleRecargarSolicitudes(), handleCargarDashboard(), handleCargarErroresTimbrado()]);
    };

    // ============================================================

    // EXCEL

    // ============================================================

    const handleExportarExcel = () => {
        if (!solicitudesExportables.value.length) {
            return;
        }

        const datos = solicitudesExportables.value.map((item, index) => ({
            '#': index + 1,

            Fecha: item.created_at || '',

            Tipo: tipoSolicitudFiltro.value === 'facturas' ? 'Factura' : 'Complemento de pago',

            Estatus: handleNombreEstatus(item.estatus),

            Empresa: item.compania || '',

            Cliente: item.cliente || '',

            'Uso CFDI': item.uso_cfdi || '',

            Serie: item.factura_serie || '',

            Folio: item.factura_folio || '',

            UUID: item.uuid || '',

            Total: handleObtenerTotal(item),

            Banco: item.banco || '',

            Cuenta: item.cuenta_banco || '',

            CLABE: item.clabe_banco || ''
        }));

        const worksheet = XLSX.utils.json_to_sheet(datos);

        worksheet['!cols'] = [{ wch: 6 }, { wch: 20 }, { wch: 22 }, { wch: 14 }, { wch: 35 }, { wch: 35 }, { wch: 16 }, { wch: 10 }, { wch: 12 }, { wch: 40 }, { wch: 16 }, { wch: 20 }, { wch: 22 }, { wch: 22 }];

        const workbook = XLSX.utils.book_new();

        XLSX.utils.book_append_sheet(workbook, worksheet, 'Solicitudes');

        XLSX.writeFile(workbook, `${tipoSolicitudFiltro.value}_` + `${estatusFiltro.value}_` + `${handleFechaApi(fechaInicial.value)}_` + `${handleFechaApi(fechaFinal.value)}` + '.xlsx');
    };

    // ============================================================

    // INIT

    // ============================================================

    const handleInit = async () => {
        tipoSolicitudFiltro.value = 'facturas';

        estatusFiltro.value = modoNotas ? 'timbrada' : 'pendiente';

        handleLimpiarSeleccionFacturas();

        await Promise.all([handleRecargarSolicitudes(), handleCargarDashboard(), handleCargarErroresTimbrado()]);
    };

    handleInit();

    // ============================================================

    // RETURN

    // ============================================================

    return {
        ...postproceso,
        handleProgramarMesa,
        fechaActual,

        fechaInicial,

        fechaFinal,

        tipoSolicitudFiltro,

        estatusFiltro,

        empresaFiltro,

        tiposSolicitud,

        estatusSolicitud,

        empresasFiltro,

        solicitudes,

        solicitudesFiltradas,

        solicitudesExportables,

        resumenEnEspera,
        resumenDashboard,
        resumenErroresTimbrado,
        dialogListadoErrores,
        solicitudesConErrorFiltradas,
        cargandoListadoErrores,
        busquedaErrores,
        tipoListadoErrores,
        procesandoErrorTimbrado,
        dialogResolverError,
        solicitudErrorSeleccionada,
        accionErrorSeleccionada,
        motivoErrorTimbrado,
        cargandoErroresTimbrado,

        filtros,

        cargandoSolicitudes,

        tituloTabla,

        solicitudDetalle,

        dialogDetalle,

        dialogRechazo,

        dialogEditarConceptos,

        motivoRechazo,

        conceptosEditables,

        conceptosDisponibles,

        solicitudEditando,

        conceptoNuevoId,

        cantidadNuevo,

        valorUnitarioNuevo,

        // SELECCION

        facturasSeleccionadas,

        mostrarSeleccionFacturas,

        cantidadFacturasSeleccionadas,

        totalFacturasSeleccionadas,

        procesandoMasivo,

        dialogRechazoMasivo,

        motivoRechazoMasivo,

        // FUNCIONES

        handleFechaApi,

        handleMoney,

        handleObtenerTotal,

        handleConsultar,
        handleSeleccionarErroresTimbrado,
        handleCargarListadoErrores,
        handleAbrirResolverError,
        handleCerrarResolverError,
        handleConfirmarResolverError,

        handleRecargarSolicitudes,

        handleCambiarTipoSolicitud,

        handleCambiarEstatus,

        handleCambiarEmpresa,

        handleSeleccionarTipoResumen,

        handleLimpiarFiltroCompleto,

        handleNombreEstatus,

        handleClaseEstatus,

        handleAbrirDetalle,

        handleCerrarDetalle,

        handleAbrirRechazo,

        handleCerrarRechazo,

        handleAceptarSolicitud,

        handleRechazarSolicitud,

        handleAceptarSolicitudesMasivo,

        handleAbrirRechazoMasivo,

        handleCerrarRechazoMasivo,

        handleRechazarSolicitudesMasivo,

        handleDescargarArchivo,

        handleDescargarXml,

        handleDescargarPdf,

        handleEditarConceptos,

        handleCambiarConceptoEditable,

        handleEliminarConceptoEditable,

        handleAgregarConceptoEditable,

        handleGuardarConceptosEditados,

        dialogPdf,

        pdfNombre,

        pdfCargando,

        pdfUrl,

        handleVisualizarPdf,

        handleCerrarPdf,

        handleDescargarPdfVisualizado,

        handleExportarExcel
    };
};

export default useProceso;
