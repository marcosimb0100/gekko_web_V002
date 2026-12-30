<template>
    <Encabezado :titulo="modoNotas ? 'Notas' : 'Mesa de Control'" :subtitulo="modoNotas ? 'Selecciona una factura timbrada para abrir la captura' : 'Administración de solicitudes'" icono="pi pi-gauge">
        <LiberarFolio v-if="!modoNotas" @liberado="handleProgramarMesa" />
        <Button label="Procesar CFDI timbrados" icon="pi pi-cloud-upload" outlined @click="handleAbrirPostproceso" />
    </Encabezado>
    <Dialog v-model:visible="mostrarPostproceso" modal header="Procesar CFDI timbrados" :style="{ width: '42rem', maxWidth: '95vw' }" class="mesa-postproceso-dialog">
        <div class="mesa-postproceso">
            <Message v-if="errorPostproceso" severity="error" :closable="false">{{ errorPostproceso }}</Message>
            <p>Guarda el desglose de los CFDI ya timbrados en Mongo y envía sus documentos por SSH cuando la conexión esté habilitada. No vuelve a timbrar.</p>
            <div v-if="filtrosPostproceso" class="mesa-postproceso-filtros"><strong>Fechas de la Mesa: {{ filtrosPostproceso.fecha_inicial }} al {{ filtrosPostproceso.fecha_final }}</strong><span>{{ filtrosPostproceso.company_id ? 'Solo la empresa seleccionada' : 'Todas las empresas' }} · Facturas y complementos de pago timbrados</span><small>Se usa la fecha de la solicitud, igual que en la consulta de la Mesa. El estado y el tipo del listado no cambian esta selección.</small></div>
            <small>{{ estadoPostproceso.facturas || 0 }} facturas y {{ estadoPostproceso.complementos || 0 }} complementos disponibles en estas fechas. Los CFDI ya procesados se omiten.</small>
            <Message v-if="estadoPostproceso.filtros_trabajo && estadoPostproceso.trabajo_id" severity="info" :closable="false">{{ postprocesoActivo ? 'Trabajo en curso' : 'Resultado del último lote' }}: {{ estadoPostproceso.filtros_trabajo.fecha_inicial }} al {{ estadoPostproceso.filtros_trabajo.fecha_final }}. {{ estadoPostproceso.filtros_trabajo.company_id ? 'Solo la empresa seleccionada al iniciar.' : 'Todas las empresas.' }}</Message>
            <div class="mesa-postproceso-resumen"><div><small>Timbrados por procesar</small><strong>{{ estadoPostproceso.pendientes || 0 }}</strong></div><div><small>Completados del lote</small><strong>{{ estadoPostproceso.completados || 0 }}</strong></div><div><small>Con error</small><strong>{{ estadoPostproceso.errores || 0 }}</strong></div></div>
            <Tag :value="postprocesoActivo ? 'Procesando' : estadoPostproceso.estado === 'finalizado' ? 'Lote terminado' : estadoPostproceso.estado === 'interrumpido' ? 'Interrumpido' : estadoPostproceso.estado === 'error' ? 'Error' : 'Listo para iniciar'" :severity="postprocesoActivo ? 'info' : estadoPostproceso.errores || ['error', 'interrumpido'].includes(estadoPostproceso.estado) ? 'warn' : 'success'" />
            <ProgressBar v-if="postprocesoActivo || estadoPostproceso.total" :value="estadoPostproceso.porcentaje || 0" />
            <small v-if="estadoPostproceso.total">{{ estadoPostproceso.revisados || 0 }} de {{ estadoPostproceso.total }} revisados. {{ estadoPostproceso.en_otro_proceso || 0 }} tomados por otro proceso o no disponibles.</small>
            <Message v-if="estadoPostproceso.mensaje" :severity="estadoPostproceso.errores || estadoPostproceso.estado === 'error' ? 'warn' : 'info'" :closable="false">{{ estadoPostproceso.mensaje }}</Message>
            <small>Procesa hasta 500 CFDI timbrados del rango por lote. Conserva la estructura de carpetas y los nombres de XML y PDF configurados para SSH. Puedes cerrar esta ventana o cambiar de pantalla; el trabajo sigue en la API. Si la API se reinicia, los pendientes se conservan y podrás reintentarlos.</small>
        </div>
        <template #footer><Button label="Cerrar" outlined @click="mostrarPostproceso = false" /><Button label="Actualizar" icon="pi pi-refresh" outlined :loading="consultandoPostproceso" @click="handleConsultarPostproceso" /><Button label="Iniciar procesamiento" icon="pi pi-play" :loading="iniciandoPostproceso" :disabled="postprocesoActivo || iniciandoPostproceso || consultandoPostproceso || !!errorPostproceso || !estadoPostproceso.pendientes" @click="handleIniciarPostproceso" /></template>
    </Dialog>

    <div class="card panel-control">
        <!-- =====================================================

             DASHBOARD

        ====================================================== -->

        <div class="resumen-grid">
            <!-- PENDIENTES -->

            <div class="resumen-card resumen-pendientes">
                <div class="resumen-icono">
                    <font-icon :icon="['fas', 'clock']" />
                </div>

                <div class="resumen-info">
                    <span class="resumen-label"> Pendientes </span>

                    <strong class="resumen-numero">
                        {{ resumenDashboard.pendientes }}
                    </strong>

                    <span class="resumen-descripcion"> Por atender </span>
                </div>
            </div>

            <div class="resumen-card resumen-en-espera" :title="resumenEnEspera ? resumenEnEspera.facturas + ' facturas y ' + resumenEnEspera.complementos + ' complementos y ' + resumenDashboard.notasEnEspera + ' notas por timbrar' : 'No se pudo consultar el contador'">
                <div class="resumen-icono"><i class="pi pi-send" /></div>
                <div class="resumen-info">
                    <span class="resumen-label">Por timbrar</span>
                    <strong class="resumen-numero">{{ resumenEnEspera ? resumenEnEspera.total + resumenDashboard.notasEnEspera : '—' }}</strong>
                    <span class="resumen-descripcion">{{ resumenEnEspera ? (resumenEnEspera.total + resumenDashboard.notasEnEspera > 0 ? 'Aceptadas sin timbre' : 'Sin solicitudes') : 'Sin datos disponibles' }}</span>
                </div>
            </div>

            <!-- FACTURAS -->

            <button
                type="button"
                class="resumen-card resumen-card-click resumen-facturas"
                :class="{
                    activo: tipoSolicitudFiltro === 'facturas'
                }"
                @click="handleSeleccionarTipoResumen('facturas')"
            >
                <div class="resumen-icono">
                    <font-icon :icon="['fas', 'file-invoice']" />
                </div>

                <div class="resumen-info">
                    <span class="resumen-label"> Facturas </span>

                    <strong class="resumen-numero">
                        {{ resumenDashboard.facturas }}
                    </strong>

                    <span class="resumen-descripcion"> CFDI de ingreso </span>
                </div>
            </button>

            <!-- COMPLEMENTOS -->

            <button
                type="button"
                class="resumen-card resumen-card-click resumen-complementos"
                :class="{
                    activo: tipoSolicitudFiltro === 'complementos_pago'
                }"
                @click="handleSeleccionarTipoResumen('complementos_pago')"
            >
                <div class="resumen-icono">
                    <font-icon :icon="['fas', 'money-check-dollar']" />
                </div>

                <div class="resumen-info">
                    <span class="resumen-label"> Complementos </span>

                    <strong class="resumen-numero">
                        {{ resumenDashboard.complementos }}
                    </strong>

                    <span class="resumen-descripcion"> Complementos de pago </span>
                </div>
            </button>

            <!-- TOTAL -->

            <button type="button" class="resumen-card resumen-card-click resumen-complementos" :class="{ activo: tipoSolicitudFiltro === 'notas' }" @click="tipoSolicitudFiltro = 'notas'; handleCambiarTipoSolicitud()">
                <div class="resumen-icono"><i class="pi pi-file-edit" /></div>
                <div class="resumen-info">
                    <span class="resumen-label">Notas timbradas</span>
                    <strong class="resumen-numero">{{ resumenDashboard.notas }}</strong>
                    <span class="resumen-descripcion">{{ resumenDashboard.notasIngreso }} ingresos / {{ resumenDashboard.notasEgreso }} egresos</span>
                    <span class="resumen-descripcion">Neto {{ handleMoney(resumenDashboard.importeNotasIngreso - resumenDashboard.importeNotasEgreso) }}</span>
                </div>
            </button>

            <div class="resumen-card resumen-total">
                <div class="resumen-icono">
                    <font-icon :icon="['fas', 'file-circle-check']" />
                </div>

                <div class="resumen-info">
                    <span class="resumen-label"> Total solicitudes </span>

                    <strong class="resumen-numero">
                        {{ resumenDashboard.total }}
                    </strong>

                    <span class="resumen-descripcion"> Facturas + complementos + notas </span>
                </div>
            </div>

            <!-- IMPORTE -->

            <div class="resumen-card resumen-importe">
                <div class="resumen-icono">
                    <font-icon :icon="['fas', 'dollar-sign']" />
                </div>

                <div class="resumen-info">
                    <span class="resumen-label"> Importe total </span>

                    <strong class="resumen-numero resumen-numero-moneda">
                        {{ handleMoney(resumenDashboard.importe) }}
                    </strong>

                    <span class="resumen-descripcion"> Periodo consultado </span>
                </div>
            </div>
            <!-- ERROR DE TIMBRADO: SEGUN TIPO, FECHAS Y EMPRESA -->
            <div
                class="resumen-card resumen-error-timbrado resumen-card-click"
                :class="{ activo: dialogListadoErrores }"
                role="button"
                tabindex="0"
                aria-label="Mostrar solicitudes con error de timbrado"
                @click="handleSeleccionarErroresTimbrado"
                @keydown.enter.prevent="handleSeleccionarErroresTimbrado"
                @keydown.space.prevent="handleSeleccionarErroresTimbrado"
            >
                <div class="resumen-icono">
                    <font-icon :icon="['fas', 'triangle-exclamation']" />
                </div>
                <div class="resumen-info">
                    <span class="resumen-label">Error de timbrado</span>
                    <strong class="resumen-numero">{{ cargandoErroresTimbrado ? '…' : (tipoSolicitudFiltro === 'notas' ? resumenDashboard.notasError : resumenErroresTimbrado) }}</strong>
                    <span class="resumen-descripcion">{{ tipoSolicitudFiltro === 'notas' ? 'Notas con error' : (tipoSolicitudFiltro === 'facturas' ? 'Facturas con error' : 'Complementos con error') }}</span>
                </div>
            </div>
        </div>

        <!-- =====================================================

             PERIODO

        ====================================================== -->

        <div class="periodo-consulta">
            <div class="periodo-icono">
                <i class="pi pi-calendar"></i>
            </div>

            <div class="periodo-texto">
                <span> Periodo consultado </span>

                <strong>
                    {{ handleFechaApi(fechaInicial) }}

                    al

                    {{ handleFechaApi(fechaFinal) }}
                </strong>
            </div>
        </div>

        <!-- =====================================================

             FILTROS

        ====================================================== -->

        <div class="panel-filtros">
            <div class="filtros-grid">
                <!-- TIPO -->

                <div class="campo-filtro">
                    <label> Tipo de solicitud </label>

                    <Dropdown v-model="tipoSolicitudFiltro" :options="tiposSolicitud" optionLabel="label" optionValue="value" class="w-full" @change="handleCambiarTipoSolicitud" />
                </div>

                <!-- ESTATUS -->

                <div class="campo-filtro">
                    <label> Estatus </label>

                    <Dropdown v-model="estatusFiltro" :options="estatusSolicitud" optionLabel="label" optionValue="value" class="w-full" @change="handleCambiarEstatus" />
                </div>

                <!-- FECHA INICIAL -->

                <div class="campo-filtro">
                    <label> Fecha inicial </label>

                    <DatePicker v-model="fechaInicial" dateFormat="dd/mm/yy" showIcon iconDisplay="input" :maxDate="fechaFinal" class="w-full" />
                </div>

                <!-- FECHA FINAL -->

                <div class="campo-filtro">
                    <label> Fecha final </label>

                    <DatePicker v-model="fechaFinal" dateFormat="dd/mm/yy" showIcon iconDisplay="input" :minDate="fechaInicial" :maxDate="fechaActual" class="w-full" />
                </div>

                <!-- EMPRESA -->

                <div class="campo-filtro">
                    <label> Empresa emisora </label>

                    <Dropdown v-model="empresaFiltro" :options="empresasFiltro" optionLabel="nombre" optionValue="_id" placeholder="Todas las empresas" showClear filter class="w-full" @change="handleCambiarEmpresa" />
                </div>

                <!-- CONSULTAR -->

                <div class="campo-boton">
                    <Button icon="pi pi-search" label="Consultar" :loading="cargandoSolicitudes" @click="handleConsultar" />
                </div>

                <!-- LIMPIAR -->

                <div class="campo-boton">
                    <Button icon="pi pi-filter-slash" label="Limpiar" severity="secondary" outlined @click="handleLimpiarFiltroCompleto" />
                </div>
            </div>

            <!-- =================================================

                 BUSCADOR / EXCEL

            ================================================== -->

            <div class="filtros-secundarios">
                <div class="resultado-periodo">
                    <i class="pi pi-info-circle"></i>

                    <span>
                        {{ solicitudesExportables.length }}

                        registro(s)
                    </span>
                </div>

                <div class="acciones-secundarias">
                    <IconField iconPosition="left" class="buscador-tabla">
                        <InputIcon>
                            <i class="pi pi-search" />
                        </InputIcon>

                        <InputText v-model="filtros.global.value" placeholder="Buscar solicitud..." class="w-full" />
                    </IconField>

                    <Button severity="success" label="Excel" :disabled="!solicitudesExportables.length" @click="handleExportarExcel">
                        <template #icon>
                            <font-icon :icon="['fas', 'file-excel']" class="mr-2" />
                        </template>
                    </Button>
                </div>
            </div>
        </div>

        <!-- =====================================================

             TITULO TABLA

        ====================================================== -->

        <div class="barra-tabla">
            <div class="barra-tabla-izquierda">
                <div class="indicador-estatus">
                    <span class="indicador-punto" :class="estatusFiltro"></span>

                    <span>
                        {{ tituloTabla }}
                    </span>
                </div>

                <span class="contador-tabla">
                    {{ solicitudesExportables.length }}

                    registros
                </span>
            </div>

            <div class="tipo-actual">
                <font-icon :icon="tipoSolicitudFiltro === 'facturas' ? ['fas', 'file-invoice'] : ['fas', 'money-check-dollar']" />

                {{ tipoSolicitudFiltro === 'notas' ? 'Notas' : (tipoSolicitudFiltro === 'facturas' ? 'Facturas' : 'Complementos de pago') }}
            </div>
        </div>

        <!-- =====================================================

             RESUMEN SELECCION

             SOLO FACTURAS PENDIENTES

        ====================================================== -->

        <div v-if="mostrarSeleccionFacturas && cantidadFacturasSeleccionadas > 0" class="resumen-seleccion">
            <div class="resumen-seleccion-info">
                <div class="resumen-seleccion-icono">
                    <font-icon :icon="['fas', 'square-check']" />
                </div>

                <div class="resumen-seleccion-texto">
                    <span>Facturas seleccionadas</span>

                    <strong>
                        {{ cantidadFacturasSeleccionadas }}
                    </strong>
                </div>
            </div>

            <div class="resumen-seleccion-derecha">
                <div class="resumen-seleccion-acciones">
                    <Button label="Facturar" icon="pi pi-check" severity="success" size="small" :loading="procesandoMasivo" :disabled="procesandoMasivo" @click="handleAceptarSolicitudesMasivo" />

                    <Button label="Rechazar" icon="pi pi-times" severity="danger" size="small" :loading="procesandoMasivo" :disabled="procesandoMasivo" @click="handleAbrirRechazoMasivo" />
                </div>

                <div class="resumen-seleccion-total">
                    <span>Total seleccionado</span>

                    <strong>
                        {{ handleMoney(totalFacturasSeleccionadas) }}
                    </strong>
                </div>
            </div>
        </div>

        <!-- =====================================================

             TABLA

        ====================================================== -->

        <div class="contenedor-tabla">
            <DataTable
                v-model:filters="filtros"
                v-model:selection="facturasSeleccionadas"
                :value="solicitudesFiltradas"
                dataKey="_id"
                :globalFilterFields="['created_at', 'cliente', 'compania', 'uso_cfdi', 'banco', 'cuenta_banco', 'estatus', 'factura_serie', 'factura_folio', 'uuid']"
                paginator
                :rows="100"
                :rowsPerPageOptions="[50, 100, 125, 150, 200]"
                scrollable
                scrollHeight="45vh"
                size="small"
                stripedRows
                rowHover
                :loading="cargandoSolicitudes"
                tableClass="tabla-control"
                class="tabla-encabezados tabla-mesa-control"
                :class="{ 'tabla-timbradas-compacta': estatusFiltro === 'timbrada' }"
            >
                <!-- VACIO -->

                <template #empty>
                    <div class="tabla-vacia">
                        <font-icon :icon="['fas', 'inbox']" class="tabla-vacia-icono" />

                        <strong> No se encontraron solicitudes </strong>

                        <span> No existen registros para el periodo seleccionado. </span>
                    </div>
                </template>

                <!-- =================================================

                     CHECK

                     SOLO FACTURAS PENDIENTES

                ================================================== -->

                <Column v-if="mostrarSeleccionFacturas" selectionMode="multiple" headerClass="col-seleccion" bodyClass="col-seleccion" headerStyle="width:3rem" bodyStyle="width:3rem" />

                <template v-if="estatusFiltro !== 'timbrada'">
                <!-- FECHA -->

                <Column
                    field="created_at"
                    header="Fecha"
                    headerClass="

                        encabezado-columna

                        col-mobile-hide

                    "
                    bodyClass="

                        col-no-wrap

                        col-mobile-hide

                    "
                    style="min-width: 145px"
                />

                <!-- EMPRESA -->

                <Column field="compania" header="Empresa emisora" headerClass="encabezado-columna" bodyClass="col-no-wrap" style="min-width: 210px" />

                <!-- CLIENTE -->

                <Column field="cliente" header="Cliente" headerClass="encabezado-columna" bodyClass="col-no-wrap" style="min-width: 210px" />

                <!-- USO CFDI -->

                <Column
                    field="uso_cfdi"
                    header="Uso CFDI"
                    headerClass="

                        encabezado-columna

                        col-mobile-hide

                    "
                    bodyClass="

                        col-no-wrap

                        col-mobile-hide

                    "
                    style="min-width: 110px"
                />

                <!-- CONCEPTOS -->

                <Column
                    v-if="tipoSolicitudFiltro === 'facturas'"
                    field="cantidad_conceptos"
                    header="Conceptos"
                    headerClass="

                        encabezado-columna

                        col-mobile-hide

                    "
                    bodyClass="

                        col-no-wrap

                        col-centro

                        col-mobile-hide

                    "
                    style="min-width: 90px"
                />

                <!-- DOCUMENTOS -->

                <Column
                    v-if="tipoSolicitudFiltro === 'complementos_pago'"
                    field="cantidad_documentos"
                    header="Documentos"
                    headerClass="

                        encabezado-columna

                        col-mobile-hide

                    "
                    bodyClass="

                        col-no-wrap

                        col-centro

                        col-mobile-hide

                    "
                    style="min-width: 100px"
                />

                </template>
                <template v-else>
                    <Column header="Comprobante" headerClass="encabezado-columna" style="width: 28%">
                        <template #body="{ data }">
                            <div class="mesa-celda-timbrada">
                                <strong>{{ data.factura_serie || 'Sin serie' }} / {{ data.factura_folio || 'Sin folio' }}</strong>
                                <span class="mesa-uuid" :title="data.uuid">{{ data.uuid || 'Sin UUID' }}</span>
                                <small>{{ data.created_at }}</small>
                            </div>
                        </template>
                    </Column>
                    <Column header="Empresa emisora / cliente" headerClass="encabezado-columna" style="width: 27%">
                        <template #body="{ data }">
                            <div class="mesa-celda-timbrada">
                                <strong>{{ data.compania }}</strong>
                                <span>{{ data.cliente }}</span>
                            </div>
                        </template>
                    </Column>
                    <Column header="Datos CFDI" headerClass="encabezado-columna" style="width: 11%">
                        <template #body="{ data }">
                            <div class="mesa-celda-timbrada">
                                <span>Uso: {{ data.uso_cfdi || '?' }}</span>
                                <small>{{ tipoSolicitudFiltro === 'complementos_pago' ? data.cantidad_documentos : data.cantidad_conceptos }} {{ tipoSolicitudFiltro === 'complementos_pago' ? 'documentos' : 'conceptos' }}</small>
                            </div>
                        </template>
                    </Column>
                </template>

                <!-- TOTAL -->

                <Column
                    header="Total"
                    headerClass="encabezado-columna"
                    bodyClass="

                        col-no-wrap

                        col-numero

                    "
                    style="min-width: 120px"
                >
                    <template #body="slotProps">
                        {{ handleMoney(handleObtenerTotal(slotProps.data)) }}
                    </template>
                </Column>

                <!-- ESTATUS -->

                <Column header="Estatus" headerClass="encabezado-columna" bodyClass="col-no-wrap" style="min-width: 115px">
                    <template #body="slotProps">
                        <span class="estatus-chip" :class="handleClaseEstatus(slotProps.data.estatus)">
                            <font-icon :icon="slotProps.data.estatus === 'timbrada' ? ['fas', 'circle-check'] : ['fas', 'clock']" />

                            {{ handleNombreEstatus(slotProps.data.estatus) }}
                        </span>
                        <small class="mesa-registrado-por" :title="slotProps.data.registrado_por || 'Sin registro de usuario'">
                            {{ slotProps.data.registrado_por || 'Sin registro de usuario' }}
                        </small>
                    </template>
                </Column>

                <Column v-if="tipoSolicitudFiltro === 'notas'" header="Tipo y relación" headerClass="encabezado-columna" bodyClass="col-no-wrap">
                    <template #body="{ data }">
                        {{ data.tipo_de_comprobante === 'E' ? 'Egreso' : 'Ingreso' }} · {{ data.tipo_relacion }}
                    </template>
                </Column>
                <Column v-if="tipoSolicitudFiltro === 'notas'" header="CFDI relacionados" headerClass="encabezado-columna">
                    <template #body="{ data }"><span class="break-all">{{ data.uuids_relacionados?.join(', ') }}</span></template>
                </Column>

                <!-- OPCIONES -->

                <Column v-if="tipoSolicitudFiltro !== 'notas'" header="Opciones" headerClass="encabezado-columna" bodyClass="col-opciones" style="min-width: 230px">
                    <template #body="slotProps">
                        <div class="acciones-tabla">
                            <!-- VER -->

                            <Button size="small" severity="info" v-tooltip.top="'Ver detalle'" @click="handleAbrirDetalle(slotProps.data)">
                                <font-icon :icon="['fas', 'eye']" />
                            </Button>

                            <!-- ARCHIVO -->

                            <Button v-if="slotProps.data.tiene_archivo" size="small" severity="secondary" v-tooltip.top="'Descargar archivo'" @click="handleDescargarArchivo(slotProps.data)">
                                <font-icon :icon="['fas', 'download']" />
                            </Button>

                            <!-- XML -->

                            <Button size="small" severity="help" v-tooltip.top="'Descargar XML'" @click="handleDescargarXml(slotProps.data)">
                                <font-icon :icon="['fas', 'file-code']" />
                            </Button>

                            <!-- PDF -->

                            <Button size="small" severity="warn" v-tooltip.top="'Descargar PDF'" @click="handleDescargarPdf(slotProps.data)">
                                <font-icon :icon="['fas', 'file-pdf']" />
                            </Button>

                            <!-- VISUALIZAR PDF -->

                            <Button size="small" class="btn-pdf-preview" v-tooltip.top="'Visualizar PDF'" @click="handleVisualizarPdf(slotProps.data)">
                                <font-icon :icon="['fas', 'magnifying-glass']" />
                            </Button>

                            <Button v-if="estatusFiltro === 'timbrada' && tipoSolicitudFiltro === 'facturas' && slotProps.data.uuid" size="small" outlined icon="pi pi-file-edit" aria-label="Crear nota de crédito" v-tooltip.top="'Crear nota de crédito'" @click="facturaParaNota = slotProps.data" />

                            <!-- ACCIONES DE ERROR DE TIMBRADO -->
                            <template v-if="estatusFiltro === 'error_timbrado'">
                                <Button size="small" severity="success" v-tooltip.top="'Regresar a pendiente'" :disabled="procesandoErrorTimbrado" @click="handleAbrirResolverError(slotProps.data, 'pendiente')">
                                    <font-icon :icon="['fas', 'rotate-left']" />
                                </Button>
                                <Button size="small" severity="danger" v-tooltip.top="'Rechazar solicitud'" :disabled="procesandoErrorTimbrado" @click="handleAbrirResolverError(slotProps.data, 'rechazada')">
                                    <font-icon :icon="['fas', 'xmark']" />
                                </Button>
                            </template>

                            <!-- ACCIONES PENDIENTES -->

                            <template v-if="estatusFiltro === 'pendiente'">
                                <!-- ACEPTAR -->

                                <Button size="small" severity="success" v-tooltip.top="'Aceptar'" @click="handleAceptarSolicitud(slotProps.data)">
                                    <font-icon :icon="['fas', 'check']" />
                                </Button>

                                <!-- RECHAZAR -->

                                <Button size="small" severity="danger" v-tooltip.top="'Rechazar'" @click="handleAbrirRechazo(slotProps.data)">
                                    <font-icon :icon="['fas', 'xmark']" />
                                </Button>

                                <!-- EDITAR FACTURA -->

                                <Button v-if="tipoSolicitudFiltro === 'facturas'" size="small" severity="contrast" v-tooltip.top="'Editar conceptos'" @click="handleEditarConceptos(slotProps.data)">
                                    <font-icon :icon="['fas', 'pen-to-square']" />
                                </Button>
                            </template>
                        </div>
                    </template>
                </Column>
            </DataTable>
        </div>
    </div>

    <!-- ==========================================================

         DIALOG DETALLE

    =========================================================== -->

    <Dialog
        v-model:visible="dialogDetalle"
        modal
        header="Detalle de solicitud"
        :style="{
            width: '86vw'
        }"
        :breakpoints="{
            '1200px': '92vw',

            '768px': '96vw'
        }"
        class="dialog-detalle"
    >
        <div v-if="solicitudDetalle" class="detalle-solicitud">
            <div class="detalle-datos">
                <div class="detalle-item">
                    <span class="detalle-label"> Cliente </span>

                    <span class="detalle-valor">
                        {{ solicitudDetalle.cliente || '-' }}
                    </span>
                </div>

                <div class="detalle-item">
                    <span class="detalle-label"> Empresa emisora </span>

                    <span class="detalle-valor">
                        {{ solicitudDetalle.compania || '-' }}
                    </span>
                </div>

                <div class="detalle-item">
                    <span class="detalle-label"> Uso CFDI </span>

                    <span class="detalle-valor">
                        {{ solicitudDetalle.uso_cfdi || '-' }}
                    </span>
                </div>

                <!-- SERIE / FOLIO SOLO TIMBRADA -->

                <div v-if="estatusFiltro === 'timbrada'" class="detalle-item">
                    <span class="detalle-label"> Serie / Folio </span>

                    <span class="detalle-valor">
                        {{ solicitudDetalle.factura_serie || '-' }}

                        -

                        {{ solicitudDetalle.factura_folio || '-' }}
                    </span>
                </div>

                <div class="detalle-item">
                    <span class="detalle-label"> Banco </span>

                    <span class="detalle-valor">
                        {{ solicitudDetalle.banco || '-' }}

                        <span v-if="solicitudDetalle.cuenta_banco">
                            -

                            {{ solicitudDetalle.cuenta_banco }}
                        </span>
                    </span>
                </div>

                <div class="detalle-item">
                    <span class="detalle-label"> CLABE </span>

                    <span class="detalle-valor">
                        {{ solicitudDetalle.clabe_banco || '-' }}
                    </span>
                </div>

                <div class="detalle-item">
                    <span class="detalle-label"> Fecha </span>

                    <span class="detalle-valor">
                        {{ solicitudDetalle.created_at || '-' }}
                    </span>
                </div>

                <!-- UUID SOLO TIMBRADA -->

                <div v-if="estatusFiltro === 'timbrada' && solicitudDetalle.uuid" class="detalle-item detalle-item-amplio">
                    <span class="detalle-label"> UUID </span>

                    <span class="detalle-valor detalle-uuid">
                        {{ solicitudDetalle.uuid }}
                    </span>
                </div>
            </div>

            <!-- =====================================================

                 CONCEPTOS FACTURA

            ====================================================== -->

            <div v-if="tipoSolicitudFiltro === 'facturas'" class="detalle-seccion">
                <div class="detalle-seccion-titulo">
                    <font-icon :icon="['fas', 'list']" />

                    Conceptos
                </div>

                <DataTable
                    :value="solicitudDetalle.conceptos ?? []"
                    size="small"
                    stripedRows
                    scrollable
                    scrollHeight="300px"
                    class="tabla-detalle"
                    tableStyle="

                        min-width:

                        80rem

                    "
                >
                    <template #empty> Sin conceptos. </template>

                    <Column field="prod_serv" header="Clave SAT" />

                    <Column field="descripcion" header="Descripción" style="min-width: 320px" />

                    <Column field="clave_unidad" header="Clave Unidad" />

                    <Column field="unidad" header="Unidad" />

                    <Column field="cantidad" header="Cantidad" />

                    <Column header="Valor Unitario">
                        <template #body="slotProps">
                            {{ handleMoney(slotProps.data.valor_unitario) }}
                        </template>
                    </Column>

                    <Column header="Importe">
                        <template #body="slotProps">
                            {{ handleMoney(slotProps.data.importe) }}
                        </template>
                    </Column>

                    <Column header="Total">
                        <template #body="slotProps">
                            {{ handleMoney(slotProps.data.total) }}
                        </template>
                    </Column>
                </DataTable>
            </div>

            <!-- =====================================================

                 DOCUMENTOS COMPLEMENTO

            ====================================================== -->

            <div v-if="tipoSolicitudFiltro === 'complementos_pago'" class="detalle-seccion">
                <div class="detalle-seccion-titulo">
                    <font-icon :icon="['fas', 'file-invoice-dollar']" />

                    Documentos relacionados
                </div>

                <DataTable :value="solicitudDetalle.facturas ?? []" size="small" stripedRows scrollable scrollHeight="300px" class="tabla-detalle">
                    <template #empty> Sin documentos relacionados. </template>

                    <Column field="uuid" header="UUID" />

                    <Column field="num_parcialidad" header="Parcialidad" />

                    <Column header="Saldo anterior">
                        <template #body="slotProps">
                            {{ handleMoney(slotProps.data.imp_saldo_ant) }}
                        </template>
                    </Column>

                    <Column header="Importe pagado">
                        <template #body="slotProps">
                            {{ handleMoney(slotProps.data.imp_pagado) }}
                        </template>
                    </Column>

                    <Column header="Saldo insoluto">
                        <template #body="slotProps">
                            {{ handleMoney(slotProps.data.imp_saldo_insoluto) }}
                        </template>
                    </Column>
                </DataTable>
            </div>

            <!-- PIE -->

            <div class="detalle-pie">
                <div class="detalle-acciones">
                    <Button v-if="solicitudDetalle.tiene_archivo" label="Archivo adjunto" severity="secondary" outlined @click="handleDescargarArchivo(solicitudDetalle)" />

                    <Button label="XML CFDI" severity="help" outlined @click="handleDescargarXml(solicitudDetalle)" />

                    <Button label="PDF" severity="warn" outlined @click="handleDescargarPdf(solicitudDetalle)" />
                </div>

                <div class="detalle-totales">
                    <template v-if="tipoSolicitudFiltro === 'facturas'">
                        <div class="total-renglon">
                            <span> Subtotal </span>

                            <strong>
                                {{ handleMoney(solicitudDetalle.subtotal) }}
                            </strong>
                        </div>

                        <div class="total-renglon">
                            <span> Traslados </span>

                            <strong>
                                {{ handleMoney(solicitudDetalle.traslados) }}
                            </strong>
                        </div>

                        <div class="total-renglon">
                            <span> Retenciones </span>

                            <strong>
                                {{ handleMoney(solicitudDetalle.retenciones) }}
                            </strong>
                        </div>
                    </template>

                    <div class="total-separador"></div>

                    <div class="total-renglon total-final">
                        <span> Total </span>

                        <strong>
                            {{ handleMoney(handleObtenerTotal(solicitudDetalle)) }}
                        </strong>
                    </div>
                </div>
            </div>
        </div>
    </Dialog>

    <!-- ==========================================================
         RECHAZO MASIVO
    =========================================================== -->

    <Dialog v-model:visible="dialogRechazoMasivo" modal header="Rechazar solicitudes seleccionadas" :style="{ width: '460px' }" :breakpoints="{ '600px': '95vw' }" :closable="!procesandoMasivo">
        <div class="rechazo-contenido">
            <div class="rechazo-masivo-resumen">
                Se rechazarán
                <strong>{{ cantidadFacturasSeleccionadas }}</strong>
                solicitudes por un total de
                <strong>{{ handleMoney(totalFacturasSeleccionadas) }}</strong
                >.
            </div>

            <label>Motivo de rechazo</label>

            <Textarea v-model="motivoRechazoMasivo" rows="4" autoResize class="w-full" :disabled="procesandoMasivo" placeholder="Escribe el motivo de rechazo" />
        </div>

        <template #footer>
            <Button label="Cancelar" severity="secondary" outlined :disabled="procesandoMasivo" @click="handleCerrarRechazoMasivo" />

            <Button label="Rechazar seleccionadas" icon="pi pi-times" severity="danger" :loading="procesandoMasivo" @click="handleRechazarSolicitudesMasivo" />
        </template>
    </Dialog>

    <!-- ==========================================================

         RECHAZO

    =========================================================== -->

    <Dialog
        v-model:visible="dialogRechazo"
        modal
        header="Rechazar solicitud"
        :style="{
            width: '420px'
        }"
        :breakpoints="{
            '600px': '95vw'
        }"
    >
        <div class="rechazo-contenido">
            <label> Motivo de rechazo </label>

            <Textarea
                v-model="motivoRechazo"
                rows="4"
                autoResize
                placeholder="

                    Escribe el motivo de rechazo

                "
            />
        </div>

        <template #footer>
            <Button label="Cancelar" severity="secondary" outlined @click="handleCerrarRechazo" />

            <Button label="Rechazar" severity="danger" @click="handleRechazarSolicitud" />
        </template>
    </Dialog>

    <!-- LISTADO DE ERRORES: SOLO SE ABRE DESDE LA FICHA ROJA -->
    <Dialog v-model:visible="dialogListadoErrores" modal maximizable header="Solicitudes con error de timbrado" :style="{ width: '92vw', maxWidth: '1450px' }" :breakpoints="{ '960px': '98vw' }">
        <div class="modal-errores-toolbar">
            <div>
                <strong>{{ tipoListadoErrores === 'facturas' ? 'Facturas con error' : 'Complementos con error' }}</strong>
                <span class="modal-errores-contador">{{ solicitudesConErrorFiltradas.length }} registro(s)</span>
            </div>
            <div class="modal-errores-controles">
                <InputText v-model="busquedaErrores" placeholder="Buscar por empresa, cliente, folio o error..." class="modal-errores-busqueda" />
                <Button label="Actualizar" icon="pi pi-refresh" outlined :loading="cargandoListadoErrores" @click="handleCargarListadoErrores" />
            </div>
        </div>
        <DataTable
            :value="solicitudesConErrorFiltradas"
            dataKey="_id"
            paginator
            :rows="20"
            :rowsPerPageOptions="[10, 20, 50, 100]"
            scrollable
            scrollHeight="55vh"
            size="small"
            stripedRows
            rowHover
            :loading="cargandoListadoErrores"
            class="tabla-encabezados tabla-mesa-control"
        >
            <template #empty><div class="tabla-vacia">No hay solicitudes con error de timbrado para los filtros consultados.</div></template>
            <Column field="created_at" header="Fecha" style="min-width: 155px" />
            <Column field="compania" header="Empresa emisora" style="min-width: 190px" />
            <Column field="cliente" header="Cliente" style="min-width: 190px" />
            <Column field="factura_serie" header="Serie" style="min-width: 75px" />
            <Column field="factura_folio" header="Folio" style="min-width: 90px" />
            <Column header="Importe" style="min-width: 120px">
                <template #body="slotProps">{{ handleMoney(handleObtenerTotal(slotProps.data)) }}</template>
            </Column>
            <Column header="Estatus" style="min-width: 125px">
                <template #body><span class="modal-errores-estatus">Error de timbrado</span></template>
            </Column>
            <Column header="Detalle del error" style="min-width: 220px">
                <template #body="slotProps"
                    ><span class="modal-errores-mensaje">{{ slotProps.data.error_timbrado || 'Sin detalle disponible' }}</span></template
                >
            </Column>
            <Column header="Acciones" style="min-width: 205px">
                <template #body="slotProps">
                    <div class="modal-errores-acciones">
                        <Button label="Pendiente" size="small" severity="success" outlined :disabled="procesandoErrorTimbrado" @click="handleAbrirResolverError(slotProps.data, 'pendiente')" />
                        <Button label="Rechazar" size="small" severity="danger" outlined :disabled="procesandoErrorTimbrado" @click="handleAbrirResolverError(slotProps.data, 'rechazada')" />
                    </div>
                </template>
            </Column>
        </DataTable>
        <template #footer><Button label="Cerrar" severity="secondary" outlined @click="dialogListadoErrores = false" /></template>
    </Dialog>

    <!-- RESOLVER ERROR DE TIMBRADO -->
    <Dialog v-model:visible="dialogResolverError" modal :closable="!procesandoErrorTimbrado" :header="accionErrorSeleccionada === 'pendiente' ? 'Regresar a pendiente' : 'Rechazar solicitud con error'" :style="{ width: '480px', maxWidth: '95vw' }">
        <p v-if="accionErrorSeleccionada === 'pendiente'">¿Confirmas que deseas regresar esta solicitud a pendiente? Volverá al flujo normal de autorización.</p>
        <div v-else class="rechazo-contenido">
            <label for="motivo-error-timbrado">Motivo de rechazo *</label>
            <Textarea id="motivo-error-timbrado" v-model="motivoErrorTimbrado" rows="4" autoResize class="w-full" placeholder="Escribe el motivo del rechazo" />
        </div>
        <template #footer>
            <Button label="Cancelar" severity="secondary" outlined :disabled="procesandoErrorTimbrado" @click="handleCerrarResolverError" />
            <Button
                :label="accionErrorSeleccionada === 'pendiente' ? 'Regresar a pendiente' : 'Rechazar'"
                :severity="accionErrorSeleccionada === 'pendiente' ? 'success' : 'danger'"
                :loading="procesandoErrorTimbrado"
                @click="handleConfirmarResolverError"
            />
        </template>
    </Dialog>

    <!-- ==========================================================

         EDITAR CONCEPTOS

    =========================================================== -->

    <Dialog
        v-model:visible="dialogEditarConceptos"
        modal
        header="Editar conceptos"
        :style="{
            width: '90vw'
        }"
        :breakpoints="{
            '1000px': '95vw',

            '600px': '98vw'
        }"
    >
        <div class="editar-conceptos">
            <div class="nuevo-concepto-card">
                <div class="nuevo-concepto-titulo">
                    <font-icon :icon="['fas', 'plus']" />

                    Agregar concepto
                </div>

                <div class="nuevo-concepto-grid">
                    <div class="campo-edicion campo-concepto">
                        <label> Concepto </label>

                        <Dropdown v-model="conceptoNuevoId" :options="conceptosDisponibles" optionValue="_id" optionLabel="descripcion" placeholder="Selecciona concepto" filter class="w-full" />
                    </div>

                    <div class="campo-edicion">
                        <label> Cantidad </label>

                        <InputText v-model="cantidadNuevo" keyfilter="num" class="w-full" />
                    </div>

                    <div class="campo-edicion">
                        <label> Valor unitario </label>

                        <InputText v-model="valorUnitarioNuevo" keyfilter="money" class="w-full" />
                    </div>

                    <Button icon="pi pi-plus" severity="success" @click="handleAgregarConceptoEditable" />
                </div>
            </div>

            <DataTable
                :value="conceptosEditables"
                size="small"
                stripedRows
                scrollable
                scrollHeight="330px"
                class="tabla-detalle"
                tableStyle="

                    min-width:

                    85rem

                "
            >
                <Column field="prod_serv" header="Clave SAT" />

                <Column field="descripcion" header="Descripción" style="min-width: 280px" />

                <Column field="clave_unidad" header="Clave Unidad" />

                <Column field="unidad" header="Unidad" />

                <Column header="Cantidad" style="min-width: 120px">
                    <template #body="slotProps">
                        <InputText :modelValue="slotProps.data.cantidad" keyfilter="num" class="w-full" @update:modelValue="handleCambiarConceptoEditable(slotProps.index, 'cantidad', $event)" />
                    </template>
                </Column>

                <Column header="Valor unitario" style="min-width: 150px">
                    <template #body="slotProps">
                        <InputText :modelValue="slotProps.data.valor_unitario" keyfilter="money" class="w-full" @update:modelValue="handleCambiarConceptoEditable(slotProps.index, 'valor_unitario', $event)" />
                    </template>
                </Column>

                <Column header="Importe">
                    <template #body="slotProps">
                        {{ handleMoney(slotProps.data.importe) }}
                    </template>
                </Column>

                <Column header="Total">
                    <template #body="slotProps">
                        {{ handleMoney(slotProps.data.total) }}
                    </template>
                </Column>

                <Column header="Acciones" style="width: 90px">
                    <template #body="slotProps">
                        <Button icon="pi pi-trash" severity="danger" rounded text @click="handleEliminarConceptoEditable(slotProps.index)" />
                    </template>
                </Column>
            </DataTable>

            <div class="editar-conceptos-footer">
                <Button label="Cancelar" severity="secondary" outlined @click="dialogEditarConceptos = false" />

                <Button label="Guardar cambios" icon="pi pi-save" @click="handleGuardarConceptosEditados" />
            </div>
        </div>
    </Dialog>

    <Dialog
        v-model:visible="dialogPdf"
        modal
        :header="pdfNombre || 'Visualizar PDF'"
        :style="{ width: '94vw' }"
        :breakpoints="{
            '1200px': '96vw',

            '768px': '98vw'
        }"
        :draggable="false"
        :closable="true"
        class="dialog-pdf"
        @hide="handleCerrarPdf"
    >
        <div class="visor-pdf">
            <div v-if="pdfCargando" class="visor-pdf-cargando">
                <ProgressSpinner style="width: 52px; height: 52px" strokeWidth="4" />

                <span>Cargando PDF...</span>
            </div>

            <iframe v-else-if="pdfUrl" :src="pdfUrl" class="visor-pdf-frame" :title="pdfNombre || 'Vista previa del PDF'"></iframe>

            <div v-else class="visor-pdf-vacio">
                <font-icon :icon="['fas', 'file-pdf']" />

                <span>No fue posible cargar el PDF.</span>
            </div>
        </div>

        <template #footer>
            <Button label="Cerrar" severity="secondary" outlined @click="handleCerrarPdf" />

            <Button label="Descargar PDF" icon="pi pi-download" severity="warn" :disabled="!pdfUrl || pdfCargando" @click="handleDescargarPdfVisualizado" />
        </template>
    </Dialog>
    <Notas :factura="facturaParaNota" @cerrar="facturaParaNota = null" />
</template>

<script>
import LiberarFolio from './LiberarFolio.vue';
import Encabezado from '../../../components/encabezado/Encabezado.vue';

import { ref } from 'vue';
import Notas from '../notas/Notas.vue';
import proceso from './js/proceso.js';

export default {
    name: 'PanelControl',

    props: { modoNotas: Boolean },

    components: {
        LiberarFolio,
        Encabezado,
        Notas
    },

    setup(props) {
        return {
            facturaParaNota: ref(null),
            ...proceso(props.modoNotas)
        };
    }
};
</script>

<style scoped>
@import './css/estilo.css';
</style>
