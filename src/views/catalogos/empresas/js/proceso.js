import { FilterMatchMode } from '@primevue/core/api';
import { useToast } from 'primevue/usetoast';
import { computed, reactive, ref, onBeforeUnmount } from 'vue';
import { useStore } from 'vuex';

import { regex_clabe_banco, regex_cuenta_banco } from '../../../../helpers/regex';

const frmEmpresaInit = () => ({
    _id: '',
    tipo_persona: '',
    rfc: '',
    razon_social_nombre_completo: '',
    nombre_empresa: '',
    calle: '',
    numero_ext: '',
    numero_int: '',
    colonia: '',
    poblacion: '',
    municipio: '',
    codigo_postal: '',
    pais: '',
    estado: '',
    correo_electronico: '',
    numero_contacto_principal: '',
    numero_contacto_alterno: '',
    regimen_fiscal: '',
    correo_electronico_agente: '',
    activo: true,

    bancos: [],
    prod_serv: [],

    correos_solicitudes: [],
    correos_factura: [],

    csd: {
        _id: '',
        archivoCer: '',
        archivoKey: '',
        archivo_cer: null,
        archivo_key: null,
        clave: '',
        fecha_vencimiento: '',
        serie: '',
        nombre: '',
        rfc: '',
        certificado: '',
        no_certificado: '',
        tipo_certificado: '',
        activo: false
    },

    fiel: {
        _id: '',
        archivoCer: '',
        archivoKey: '',
        archivo_cer: null,
        archivo_key: null,
        clave: '',
        fecha_vencimiento: '',
        serie: '',
        nombre: '',
        rfc: '',
        certificado: '',
        no_certificado: '',
        tipo_certificado: '',
        descarga_cfdi_sat: false,
        activo: false
    },

    plantillas: [],

    ruta_contpaq: '',

    factura_serie: '',
    factura_folio: 0,

    nota_credito_serie: '',
    nota_credito_folio: 0,
    nota_debito_serie: '',
    nota_debito_folio: 0,

    complemento_pago_serie: '',
    complemento_pago_folio: 0
});

const frmBancoInit = () => ({
    _id: '',
    banco: '',
    clabe_banco: '',
    cuenta_banco: '',
    nombre_hoja: '',
    activo: true
});

const frmConceptoInit = () => ({
    _id: '',

    prod_serv: null,
    descripcion_sat: '',
    descripcion: '',
    cuenta_predial: '',

    clave_unidad: 'E48',
    unidad: 'UNIDAD DE SERVICIO',

    objeto_imp: '02',
    objeto_imp_des: 'Sí objeto de impuesto.',

    num_uso: '0',

    impuestos: {
        traslado: [],
        retencion: []
    },

    tax_transfer_id: '',
    tax_withholding_id: '',

    activo: true
});

const frmCSDInit = () => ({
    archivo_cer: null,
    archivo_key: null,
    clave: '',
    activo: true
});

const frmFIELInit = () => ({
    archivo_cer: null,
    archivo_key: null,
    clave: '',
    descarga_cfdi_sat: false,
    activo: true
});

const frmPlantillaInit = () => ({
    _id: '',
    tipo_plantilla: '',
    archivo: null,
    nombre_archivo: ''
});

const frmCorreoSolicitudInit = () => ({
    _id: '',
    correo_electronico: '',
    activo: true
});

const useProceso = () => {
    const store = useStore();
    const toast = useToast();

    const fechaDepositoCfdi = ref(new Date());

    const depositandoCfdi = ref(false);

    // ------------------------------------------------------------------
    // ESTADO GENERAL
    // ------------------------------------------------------------------

    const mostrarTablaFormulario = ref(false);
    const movimiento = ref('');

    const tablaEmpresas = ref([]);

    const frmEmpresa = reactive(frmEmpresaInit());

    // ------------------------------------------------------------------
    // FILTROS
    // ------------------------------------------------------------------

    const filtros = ref({
        global: {
            value: null,
            matchMode: FilterMatchMode.CONTAINS
        }
    });

    // ------------------------------------------------------------------
    // LOGOS
    // ------------------------------------------------------------------

    const logosEmpresas = reactive({});
    const logosOriginales = reactive({});
    const versionesLogos = new Map(), pendientesLogos = new Set(), erroresLogos = new Set();
    const elementosLogos = new Map(), logosVisibles = new Set();
    let observadorLogos = null, descargasLogos = 0, colaLogos = [], vistaActiva = true;
    const handleProcesarLogos = () => {
        if (!vistaActiva) return;
        while (descargasLogos < 4 && colaLogos.length) {
            const empresa = colaLogos.shift();
            const clave = empresa._id + ':' + empresa.logo_version;
            if (!logosVisibles.has(empresa._id)) { pendientesLogos.delete(clave); continue; }
            descargasLogos++;
            (async () => {
                try {
                    const res = await store.dispatch('api/apiGetblobSinCargando', {
                        direccion: '/companias/logo/' + empresa._id + '?miniatura=1&v=' + encodeURIComponent(empresa.logo_version)
                    });
                    if (!vistaActiva || tablaEmpresas.value.find(item => item._id === empresa._id)?.logo_version !== empresa.logo_version) return;
                    if (res.estatus === 200 && res.data instanceof Blob) {
                        if (logosEmpresas[empresa._id]) URL.revokeObjectURL(logosEmpresas[empresa._id]);
                        logosEmpresas[empresa._id] = URL.createObjectURL(res.data);
                        versionesLogos.set(empresa._id, empresa.logo_version);
                    } else erroresLogos.add(clave);
                } catch { erroresLogos.add(clave); }
                finally {
                    descargasLogos--;
                    pendientesLogos.delete(clave);
                    handleProcesarLogos();
                }
            })();
        }
    };
    const handleEncolarLogo = (empresa) => {
        const clave = empresa._id + ':' + empresa.logo_version;
        if (!vistaActiva || !empresa.tiene_logo || versionesLogos.get(empresa._id) === empresa.logo_version || pendientesLogos.has(clave) || erroresLogos.has(clave)) return;
        pendientesLogos.add(clave); colaLogos.push(empresa); handleProcesarLogos();
    };
    const handleObservarLogo = (elemento, empresa) => {
        const anterior = elementosLogos.get(empresa._id);
        if (!elemento) {
            if (anterior) observadorLogos?.unobserve(anterior.elemento);
            elementosLogos.delete(empresa._id); logosVisibles.delete(empresa._id);
            return;
        }
        if (anterior?.elemento === elemento && anterior.version === empresa.logo_version) return;
        if (anterior) observadorLogos?.unobserve(anterior.elemento);
        elementosLogos.set(empresa._id, { elemento, version: empresa.logo_version, empresa });
        elemento.dataset.empresaLogo = empresa._id;
        if (!empresa.tiene_logo) return;
        if (typeof IntersectionObserver === 'undefined') { logosVisibles.add(empresa._id); handleEncolarLogo(empresa); return; }
        if (!observadorLogos) observadorLogos = new IntersectionObserver((entradas) => {
            entradas.forEach(entrada => {
                const id = entrada.target.dataset.empresaLogo;
                if (!entrada.isIntersecting) { logosVisibles.delete(id); return; }
                logosVisibles.add(id);
                const actual = elementosLogos.get(id);
                if (actual) handleEncolarLogo(actual.empresa);
            });
        }, { rootMargin: '80px', threshold: 0 });
        observadorLogos.observe(elemento);
    };
    onBeforeUnmount(() => {
        vistaActiva = false; colaLogos = [];
        observadorLogos?.disconnect(); elementosLogos.clear();
        Object.values(logosEmpresas).forEach(url => URL.revokeObjectURL(url));
        Object.values(logosOriginales).forEach(url => URL.revokeObjectURL(url));
        if (logoPreview.value) URL.revokeObjectURL(logoPreview.value);
    });

    const logoArchivo = ref(null);
    const logoPreview = ref(null);
    const logoInput = ref(null);

    // ------------------------------------------------------------------
    // CATÁLOGOS
    // ------------------------------------------------------------------

    const catalogoSat = ref(null);

    const catalogoPlantillas = ref([
        {
            label: 'FACTURA',
            value: 'FACTURA'
        },
        {
            label: 'NOTA DE CRÉDITO',
            value: 'NOTA_CREDITO'
        },
        {
            label: 'NOTA DE DÉBITO',
            value: 'NOTA_DEBITO'
        },
        {
            label: 'COMPLEMENTO DE PAGO',
            value: 'COMPLEMENTO_PAGO'
        }
    ]);

    // ------------------------------------------------------------------
    // DIALOGS
    // ------------------------------------------------------------------

    const visibleBanco = ref(false);
    const visibleConcepto = ref(false);
    const visibleAsignarConcepto = ref(false);
    const conceptoAsignacion = ref(null);
    const clientesAsignacion = ref([]);
    const clientesSeleccionados = ref([]);
    const filtroClientesAsignacion = ref('');
    const cargandoClientesAsignacion = ref(false);
    const guardandoAsignacionConcepto = ref(false);
    const visibleCSD = ref(false);
    const visibleFIEL = ref(false);
    const visiblePlantilla = ref(false);

    const visibleConsultaBancos = ref(false);
    const visibleConsultaConceptos = ref(false);

    const empresaConsulta = ref(null);

    // ------------------------------------------------------------------
    // FORMULARIOS DIALOG
    // ------------------------------------------------------------------

    const frmBanco = reactive(frmBancoInit());

    const frmConcepto = reactive(frmConceptoInit());

    const taxTransfers = ref([]);

    const taxWithholdings = ref([]);

    let timeoutBusquedaProdServ = null;

    const frmCSD = reactive(frmCSDInit());

    const frmFIEL = reactive(frmFIELInit());

    const frmPlantilla = reactive(frmPlantillaInit());

    const frmCorreoSolicitud = reactive(frmCorreoSolicitudInit());
    const frmCorreoFactura = reactive(frmCorreoSolicitudInit());

    const regexCorreo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    const indiceBanco = ref(-1);
    const indiceConcepto = ref(-1);

    const listaProdServ = ref([]);
    const valorBuscado = ref(null);

    // ------------------------------------------------------------------
    // CARGAR EMPRESAS
    // ------------------------------------------------------------------

    const handleFechaYmd = (fecha) => {
        if (!fecha) {
            return '';
        }

        const anio = fecha.getFullYear();

        const mes = String(fecha.getMonth() + 1).padStart(2, '0');

        const dia = String(fecha.getDate()).padStart(2, '0');

        return `${anio}-${mes}-${dia}`;
    };

    const handleDepositarCfdiEmpresa = async () => {
        if (!frmEmpresa._id) {
            toast.add({
                severity: 'warn',

                summary: 'Notificación',

                detail: 'No se encontró la empresa seleccionada.',

                life: 3000
            });

            return;
        }

        if (!fechaDepositoCfdi.value) {
            toast.add({
                severity: 'warn',

                summary: 'Notificación',

                detail: 'Seleccione la fecha de los CFDI.',

                life: 3000
            });

            return;
        }

        const fecha = handleFechaYmd(fechaDepositoCfdi.value);

        depositandoCfdi.value = true;

        try {
            const res = await store.dispatch('api/apiPostToken', {
                direccion: '/conexion_ssh_sat/depositar_cfdi_empresa_fecha',

                datosJson: {
                    company_id: frmEmpresa._id,

                    fecha: fecha
                }
            });

            if (res.estatus !== 200) {
                toast.add({
                    severity: 'error',

                    summary: 'Depósito CFDI',

                    detail: res.mensaje,

                    life: 5000
                });

                return;
            }

            const datos = res.datos ?? {};

            toast.add({
                severity: 'success',

                summary: 'Depósito CFDI',

                detail: res.mensaje,

                life: 5000
            });

            console.log('Resultado depósito CFDI:', datos);
        } catch (error) {
            toast.add({
                severity: 'error',

                summary: 'Depósito CFDI',

                detail: 'Ocurrió un error al depositar los CFDI.',

                life: 5000
            });
        } finally {
            depositandoCfdi.value = false;
        }
    };

    const handleCargarEmpresas = async (silencioso = false) => {
        const accion = silencioso ? 'api/apiGetTokenSinCargando' : 'api/apiGetToken';

        const res = await store.dispatch(accion, {
            direccion: `/companias/listado`
        });

        if (res.estatus === 200) {
            if (!vistaActiva) return;
            const anteriores = new Map(tablaEmpresas.value.map(empresa => [empresa._id, empresa.logo_version]));
            const empresas = res.datos?.companias ?? [];
            empresas.forEach(empresa => {
                if (!empresa.tiene_logo || (anteriores.has(empresa._id) && anteriores.get(empresa._id) !== empresa.logo_version)) {
                    if (logosEmpresas[empresa._id]) { URL.revokeObjectURL(logosEmpresas[empresa._id]); delete logosEmpresas[empresa._id]; }
                    if (logosOriginales[empresa._id]) { URL.revokeObjectURL(logosOriginales[empresa._id]); delete logosOriginales[empresa._id]; }
                    versionesLogos.delete(empresa._id);
                }
            });
            tablaEmpresas.value = empresas;
        } else {
            toast.add({
                severity: 'error',
                summary: 'Notificación',
                detail: res.mensaje,
                life: 3000
            });
        }
    };

    const handleVerBancos = async (data) => {
        const resRegistro = await store.dispatch('api/apiGetToken', {
            direccion: `/companias/companias_id/${data._id}`
        });

        if (resRegistro.estatus === 200) {
            empresaConsulta.value = resRegistro?.datos?.compania ?? null;

            visibleConsultaBancos.value = true;
        } else {
            toast.add({
                severity: 'error',
                summary: 'Notificación',
                detail: resRegistro.mensaje,
                life: 3000
            });
        }
    };

    const handleVerConceptos = async (data) => {
        const resRegistro = await store.dispatch('api/apiGetToken', {
            direccion: `/companias/companias_id/${data._id}`
        });

        if (resRegistro.estatus === 200) {
            empresaConsulta.value = resRegistro?.datos?.compania ?? null;

            visibleConsultaConceptos.value = true;
        } else {
            toast.add({
                severity: 'error',
                summary: 'Notificación',
                detail: resRegistro.mensaje,
                life: 3000
            });
        }
    };

    // ------------------------------------------------------------------
    // CARGAR CATÁLOGOS
    // ------------------------------------------------------------------

    const handleCargarCatalogos = async () => {
        const resSat = await store.dispatch('api/apiGetToken', {
            direccion: `/sat/sat_empresa`
        });

        if (resSat.estatus === 200) {
            catalogoSat.value = resSat.datos;
        } else {
            toast.add({
                severity: 'error',
                summary: 'Notificación',
                detail: resSat.mensaje,
                life: 3000
            });
        }
    };

    const handleCargarImpuestos = async () => {
        const res = await store.dispatch('api/apiGetTokenSinCargando', {
            direccion: `/impuestos/`
        });

        if (res.estatus === 200) {
            const impuestos = res.datos?.impuestos ?? [];

            taxTransfers.value = impuestos.filter((item) => item.tipo === 'traslado' && item.activo === true);

            taxWithholdings.value = impuestos.filter((item) => item.tipo === 'retencion' && item.activo === true);
        } else {
            taxTransfers.value = [];
            taxWithholdings.value = [];
        }
    };

    const handleBuscarProdServ = (event) => {
        const query = String(event.query || '').trim();

        clearTimeout(timeoutBusquedaProdServ);

        if (!query) {
            listaProdServ.value = [];
            return;
        }

        timeoutBusquedaProdServ = setTimeout(async () => {
            const res = await store.dispatch('api/apiGetTokenSinCargando', {
                direccion: `/sat/sat_productos_servicios/${encodeURIComponent(query)}`
            });

            if (res.estatus === 200) {
                listaProdServ.value = res.datos?.prod_serv ?? [];
            } else {
                listaProdServ.value = [];
            }
        }, 500);
    };

    const handleCambioValorProdServ = (valor) => {
        valorBuscado.value = valor;

        // Si está escribiendo texto nuevamente,
        // todavía NO tenemos un producto SAT válido.
        if (typeof valor === 'string') {
            frmConcepto.prod_serv = null;
            frmConcepto.descripcion_sat = '';
        }

        if (!valor) {
            frmConcepto.prod_serv = null;
            frmConcepto.descripcion_sat = '';
        }
    };

    const handleSeleccionarProdServ = (event) => {
        const item = event.value;

        if (!item) {
            frmConcepto.prod_serv = null;
            frmConcepto.descripcion_sat = '';

            return;
        }

        valorBuscado.value = item;

        frmConcepto.prod_serv = item;

        frmConcepto.descripcion_sat = item.descripcion ?? '';
    };

    // ------------------------------------------------------------------
    // CARGA INICIAL
    // ------------------------------------------------------------------

    const cargarInicial = async () => {
        await Promise.all([handleCargarEmpresas(), handleCargarCatalogos(), handleCargarImpuestos()]);
    };

    // ------------------------------------------------------------------
    // LOGOS
    // ------------------------------------------------------------------

    const handleCargarLogo = async (id, recargar = false) => {
        if (!id || !vistaActiva) {
            return;
        }

        if (logosOriginales[id] && !recargar) {
            return;
        }

        if (recargar) {
            versionesLogos.delete(id);
            if (logosEmpresas[id]) { URL.revokeObjectURL(logosEmpresas[id]); delete logosEmpresas[id]; }
        }
        if (logosOriginales[id] && recargar) {
            URL.revokeObjectURL(logosOriginales[id]);

            delete logosOriginales[id];
        }

        const res = await store.dispatch('api/apiGetblobSinCargando', {
            direccion: `/companias/logo/${id}`
        });

        if (vistaActiva && res.estatus === 200 && res.data instanceof Blob) {
            logosOriginales[id] = URL.createObjectURL(res.data);
        }
    };

    const handleAbrirLogo = () => {
        logoInput.value?.click();
    };

    const handleSeleccionarLogo = (event) => {
        const archivo = event.target.files?.[0];

        if (!archivo) {
            return;
        }

        const tiposPermitidos = ['image/jpeg', 'image/png'];

        if (!tiposPermitidos.includes(archivo.type)) {
            toast.add({
                severity: 'warn',
                summary: 'Notificación',
                detail: 'Solo se permiten imágenes JPG y PNG.',
                life: 3000
            });

            event.target.value = '';

            return;
        }

        logoArchivo.value = archivo;

        if (logoPreview.value) {
            URL.revokeObjectURL(logoPreview.value);
        }

        logoPreview.value = URL.createObjectURL(archivo);
    };

    // ------------------------------------------------------------------
    // CARGAR EMPRESA EN FORMULARIO
    // ------------------------------------------------------------------

    // const handleCargarEmpresa = (data) => {
    //     const inicial = frmEmpresaInit();

    //     Object.assign(frmEmpresa, inicial, data, {
    //         bancos: data?.bancos ?? [],

    //         prod_serv: data?.prod_serv ?? [],

    //         plantillas: data?.plantillas ?? [],

    //         csd: {
    //             ...inicial.csd,
    //             ...(data?.csd ?? {})
    //         },

    //         fiel: {
    //             ...inicial.fiel,
    //             ...(data?.fiel ?? {})
    //         }
    //     });
    // };

    const handleCargarEmpresa = (data) => {
        const inicial = frmEmpresaInit();

        Object.assign(frmEmpresa, inicial, data, {
            bancos: data?.bancos ?? [],

            prod_serv: data?.prod_serv ?? [],

            correos_solicitudes: data?.correos_solicitudes ?? [],
            correos_factura: data?.correos_factura ?? [],

            plantillas: data?.plantillas ?? [],

            csd: {
                ...inicial.csd,
                ...(data?.csd ?? {})
            },

            fiel: {
                ...inicial.fiel,
                ...(data?.fiel ?? {})
            }
        });
    };

    const handleNuevaEmpresa = async () => {
        try {
            const res = await store.dispatch('api/apiGetToken', {
                direccion: '/companias/validar_limite'
            });

            if (res.estatus !== 200) {
                toast.add({
                    severity: 'warn',
                    summary: 'Límite de empresas',
                    detail: res.mensaje,
                    life: 5000
                });

                return;
            }

            const datos = res.datos ?? {};

            console.log('VALIDACIÓN LÍMITE EMPRESAS:', datos);

            if (datos.puede_crear !== true) {
                toast.add({
                    severity: 'warn',
                    summary: 'Límite de empresas',
                    detail: res.mensaje || 'Ya se alcanzó el límite de empresas permitidas.',
                    life: 5000
                });

                return;
            }

            // Puede crear empresa
            handleMostrarFormulario('N');
        } catch (error) {
            console.error('ERROR VALIDANDO LIMITE DE EMPRESAS:', error);

            toast.add({
                severity: 'error',
                summary: 'Notificación',
                detail: 'No fue posible validar el límite de empresas.',
                life: 4000
            });
        }
    };

    // ------------------------------------------------------------------
    // MOSTRAR FORMULARIO
    // ------------------------------------------------------------------

    const handleMostrarFormulario = async (tipo, data) => {
        if (tipo === 'N') {
            handleLimpiarFormulario();

            movimiento.value = 'N';

            frmEmpresa.activo = true;

            mostrarTablaFormulario.value = true;
        } else if (tipo === 'E') {
            handleLimpiarFormulario();

            movimiento.value = 'E';

            const resRegistro = await store.dispatch('api/apiGetToken', {
                direccion: `/companias/companias_id/${data._id}`
            });

            if (resRegistro.estatus === 200) {
                const empresa = resRegistro?.datos?.compania;

                handleCargarEmpresa(empresa);
                mostrarTablaFormulario.value = true;
                handleCargarLogo(empresa._id);
            } else {
                toast.add({
                    severity: 'error',
                    summary: 'Notificación',
                    detail: resRegistro.mensaje,
                    life: 3000
                });
            }
        } else if (tipo === 'C') {
            mostrarTablaFormulario.value = false;
            movimiento.value = '';

            handleLimpiarFormulario();
        }
    };

    // ------------------------------------------------------------------
    // LIMPIAR FORMULARIO
    // ------------------------------------------------------------------

    const handleLimpiarFormulario = () => {
        resumenSincronizacion.value = null;
        Object.assign(frmEmpresa, frmEmpresaInit());

        // Siempre regresar al día actual
        fechaDepositoCfdi.value = new Date();

        logoArchivo.value = null;

        if (logoPreview.value) {
            URL.revokeObjectURL(logoPreview.value);

            logoPreview.value = null;
        }

        if (logoInput.value) {
            logoInput.value.value = '';
        }
    };

    // ------------------------------------------------------------------
    // FECHAS
    // ------------------------------------------------------------------

    const handleFecha = (fecha) => {
        if (!fecha) {
            return '';
        }

        const date = new Date(fecha);

        return date.toLocaleString('es-MX', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    // ------------------------------------------------------------------
    // FILTROS
    // ------------------------------------------------------------------

    const handleLimpiarFiltro = () => {
        filtros.value.global.value = null;
    };

    // ------------------------------------------------------------------
    // SOLO NÚMEROS
    // ------------------------------------------------------------------

    const soloNumeros = (event) => {
        const teclasPermitidas = ['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];

        if (teclasPermitidas.includes(event.key)) {
            return;
        }

        if (event.ctrlKey || event.metaKey) {
            return;
        }

        if (!/^\d$/.test(event.key)) {
            event.preventDefault();
        }
    };

    // ------------------------------------------------------------------
    // CLABE
    // ------------------------------------------------------------------

    const handleCambioClabe = (valor) => {
        const clabe = String(valor || '')
            .replace(/\D/g, '')
            .slice(0, 18);

        frmBanco.clabe_banco = clabe;

        if (clabe.length < 3) {
            frmBanco.banco = '';
            return;
        }

        const claveBanco = clabe.substring(0, 3);

        const bancoEncontrado = catalogoBancos.value.find((item) => item.clabe_banco === claveBanco);

        frmBanco.banco = bancoEncontrado ? bancoEncontrado.clabe_banco : '';
    };

    // ------------------------------------------------------------------
    // CUENTA BANCO
    // ------------------------------------------------------------------

    const handleCambioCuentaBanco = (valor) => {
        frmBanco.cuenta_banco = String(valor || '')
            .replace(/\D/g, '')
            .slice(0, 12);
    };

    // ------------------------------------------------------------------
    // ESTADOS
    // ------------------------------------------------------------------

    const estadosFiltrados = computed(() => {
        if (!catalogoSat.value || !frmEmpresa.pais) {
            return [];
        }

        return (catalogoSat.value.estado || [])
            .filter((item) => item.pais === frmEmpresa.pais)
            .map((item) => ({
                ...item,

                texto: `${item.estado} - ${item.nombre_estado}`.toUpperCase()
            }));
    });

    // ------------------------------------------------------------------
    // REGIMEN FISCAL
    // ------------------------------------------------------------------

    const regimenFiscalFiltrado = computed(() => {
        if (!catalogoSat.value) {
            return [];
        }

        const lista = catalogoSat.value.regimen_fiscal || [];

        const tipoPersona = (frmEmpresa.tipo_persona || '').toString().trim().toLowerCase();

        if (tipoPersona === 'fisica') {
            return lista
                .filter((item) => item.fisica === true)
                .map((item) => ({
                    ...item,

                    texto: `${item.regimen_fiscal} - ${item.descripcion}`.toUpperCase()
                }));
        }

        if (tipoPersona === 'moral') {
            return lista
                .filter((item) => item.moral === true)
                .map((item) => ({
                    ...item,

                    texto: `${item.regimen_fiscal} - ${item.descripcion}`.toUpperCase()
                }));
        }

        return [];
    });

    // ------------------------------------------------------------------
    // CATÁLOGO BANCOS
    // ------------------------------------------------------------------

    const catalogoBancos = computed(() => {
        return catalogoSat.value?.banco || [];
    });

    // ------------------------------------------------------------------
    // VALIDACIONES BANCO
    // ------------------------------------------------------------------

    const clabeValida = computed(() => {
        if (!frmBanco.clabe_banco) {
            return true;
        }

        return regex_clabe_banco.test(frmBanco.clabe_banco.trim());
    });

    const cuentaBancoValida = computed(() => {
        if (!frmBanco.cuenta_banco) {
            return true;
        }

        return regex_cuenta_banco.test(frmBanco.cuenta_banco.trim());
    });

    const botonGuardarBancoDeshabilitado = computed(() => {
        if (!frmBanco.clabe_banco || !frmBanco.cuenta_banco || !frmBanco.banco) {
            return true;
        }

        if (!clabeValida.value || !cuentaBancoValida.value) {
            return true;
        }

        return false;
    });

    // ------------------------------------------------------------------
    // ETIQUETA PERSONA
    // ------------------------------------------------------------------

    const etiquetaRazonSocial = computed(() => {
        const tipoPersona = (frmEmpresa.tipo_persona || '').toString().trim().toLowerCase();

        if (tipoPersona === 'moral') {
            return 'Razón Social';
        }

        if (tipoPersona === 'fisica') {
            return 'Nombre Completo';
        }

        return 'Razón Social / Nombre Completo';
    });

    // ------------------------------------------------------------------
    // VALIDACIÓN PRINCIPAL
    // ------------------------------------------------------------------

    const sincronizandoConceptos = ref(false);
    const resumenSincronizacion = ref(null);
    const botonGuardarDeshabilitado = computed(() => {
        if (sincronizandoConceptos.value) return true;
        if (
            !frmEmpresa.tipo_persona ||
            !frmEmpresa.rfc.trim() ||
            !frmEmpresa.razon_social_nombre_completo.trim() ||
            !frmEmpresa.calle.trim() ||
            !frmEmpresa.numero_ext.trim() ||
            !frmEmpresa.colonia.trim() ||
            !frmEmpresa.poblacion.trim() ||
            !frmEmpresa.municipio.trim() ||
            !frmEmpresa.codigo_postal.trim() ||
            !frmEmpresa.pais ||
            !frmEmpresa.estado ||
            !frmEmpresa.correo_electronico.trim() ||
            !frmEmpresa.numero_contacto_principal.trim() ||
            !frmEmpresa.regimen_fiscal
        ) {
            return true;
        }

        return false;
    });

    // ------------------------------------------------------------------
    // BANCOS
    // ------------------------------------------------------------------

    const handleNuevoBanco = () => {
        Object.assign(frmBanco, frmBancoInit());

        indiceBanco.value = -1;

        visibleBanco.value = true;
    };

    const handleEditarBanco = (data, index) => {
        Object.assign(frmBanco, frmBancoInit(), data);

        indiceBanco.value = index;

        visibleBanco.value = true;
    };

    const handleGuardarBanco = async () => {
        if (!frmBanco.clabe_banco) {
            toast.add({
                severity: 'warn',
                summary: 'Notificación',
                detail: 'Ingrese la CLABE bancaria.',
                life: 3000
            });

            return;
        }

        if (!clabeValida.value) {
            toast.add({
                severity: 'warn',
                summary: 'Notificación',
                detail: 'La CLABE bancaria debe contener 18 dígitos.',
                life: 3000
            });

            return;
        }

        if (!frmBanco.banco) {
            toast.add({
                severity: 'warn',
                summary: 'Notificación',
                detail: 'No se encontró el banco correspondiente a la CLABE.',
                life: 3000
            });

            return;
        }

        if (!frmBanco.cuenta_banco) {
            toast.add({
                severity: 'warn',
                summary: 'Notificación',
                detail: 'Ingrese la cuenta bancaria.',
                life: 3000
            });

            return;
        }

        if (!cuentaBancoValida.value) {
            toast.add({
                severity: 'warn',
                summary: 'Notificación',
                detail: 'La cuenta bancaria debe contener entre 10 y 12 dígitos.',
                life: 3000
            });

            return;
        }

        const nombreHoja = String(frmBanco.nombre_hoja || '').trim();

        if (nombreHoja.length > 31) {
            toast.add({
                severity: 'warn',
                summary: 'Notificación',
                detail: 'El nombre de la hoja Excel no puede exceder 31 caracteres.',
                life: 3500
            });

            return;
        }

        if (/[\\/:?*\[\]]/.test(nombreHoja)) {
            toast.add({
                severity: 'warn',
                summary: 'Notificación',
                detail: 'El nombre de la hoja Excel contiene caracteres no permitidos.',
                life: 3500
            });

            return;
        }

        const existe = frmEmpresa.bancos.some((item, index) => {
            return index !== indiceBanco.value && (item.clabe_banco === frmBanco.clabe_banco || item.cuenta_banco === frmBanco.cuenta_banco);
        });

        if (existe) {
            toast.add({
                severity: 'warn',
                summary: 'Notificación',
                detail: 'La CLABE o la cuenta bancaria ya están registradas.',
                life: 3000
            });

            return;
        }

        if (nombreHoja) {
            const hojaRepetida = frmEmpresa.bancos.some((item, index) => {
                return (
                    index !== indiceBanco.value &&
                    String(item.nombre_hoja || '')
                        .trim()
                        .toUpperCase() === nombreHoja.toUpperCase()
                );
            });

            if (hojaRepetida) {
                toast.add({
                    severity: 'warn',
                    summary: 'Notificación',
                    detail: 'El nombre de la hoja Excel ya está asignado a otra cuenta bancaria de esta empresa.',
                    life: 4000
                });

                return;
            }
        }

        const registro = {
            ...frmBanco,
            banco: frmBanco.banco.trim().toUpperCase(),
            clabe_banco: frmBanco.clabe_banco.trim(),
            cuenta_banco: frmBanco.cuenta_banco.trim(),
            nombre_hoja: nombreHoja
        };

        /*
         * EMPRESA NUEVA
         * Todavía no existe company_id, por lo que el banco se conserva
         * localmente y se enviará en el POST inicial de la compañía.
         */
        if (!frmEmpresa._id || movimiento.value === 'N') {
            if (indiceBanco.value >= 0) {
                frmEmpresa.bancos.splice(indiceBanco.value, 1, registro);
            } else {
                frmEmpresa.bancos.push(registro);
            }

            visibleBanco.value = false;
            Object.assign(frmBanco, frmBancoInit());
            indiceBanco.value = -1;

            return;
        }

        /*
         * EMPRESA EXISTENTE
         * Se guarda únicamente la sección bancaria. Este endpoint NO toca
         * folios ni ningún otro dato de la compañía.
         */
        const res = await store.dispatch('api/apiPutToken', {
            direccion: `/companias/bancos/${frmEmpresa._id}`,
            datosJson: {
                banco: registro
            }
        });

        if (res.estatus !== 200) {
            toast.add({
                severity: res.estatus === 409 ? 'warn' : 'error',
                summary: 'Notificación',
                detail: res.mensaje || 'No fue posible guardar la cuenta bancaria.',
                life: 4000
            });

            return;
        }

        const bancoGuardado = res.datos?.banco ?? registro;

        if (indiceBanco.value >= 0) {
            frmEmpresa.bancos.splice(indiceBanco.value, 1, bancoGuardado);
        } else {
            frmEmpresa.bancos.push(bancoGuardado);
        }

        toast.add({
            severity: 'success',
            summary: 'Notificación',
            detail: res.mensaje || 'Cuenta bancaria guardada correctamente.',
            life: 3000
        });

        visibleBanco.value = false;
        Object.assign(frmBanco, frmBancoInit());
        indiceBanco.value = -1;
    };

    // ------------------------------------------------------------------
    // CONCEPTOS
    // ------------------------------------------------------------------

    const handleNuevoConcepto = () => {
        Object.assign(frmConcepto, frmConceptoInit());

        valorBuscado.value = null;

        listaProdServ.value = [];

        indiceConcepto.value = -1;

        visibleConcepto.value = true;
    };

    const handleEditarConcepto = (data, index) => {
        Object.assign(frmConcepto, frmConceptoInit(), {
            ...data,

            prod_serv: data?.prod_serv ?? '',

            descripcion_sat: data?.descripcion_sat ?? '',

            descripcion: data?.descripcion ?? '',

            cuenta_predial: data?.cuenta_predial ?? '',

            clave_unidad: data?.clave_unidad ?? 'E48',

            unidad: data?.unidad ?? 'UNIDAD DE SERVICIO',

            objeto_imp: data?.objeto_imp ?? '02',

            objeto_imp_des: data?.objeto_imp_des ?? '',

            num_uso: String(data?.num_uso ?? '0'),

            impuestos: {
                traslado: data?.impuestos?.traslado ?? [],

                retencion: data?.impuestos?.retencion ?? []
            },

            tax_transfer_id: '',

            tax_withholding_id: '',

            activo: data?.activo ?? false
        });

        /*
         * Al editar solamente mostramos
         * la clave/descripción y bloqueamos
         * el AutoComplete.
         */
        valorBuscado.value = data?.descripcion_sat ? `${data.prod_serv} - ${data.descripcion_sat}` : (data?.prod_serv ?? '');

        listaProdServ.value = [];

        indiceConcepto.value = index;

        visibleConcepto.value = true;
    };

    const handleCancelarConcepto = () => {
        visibleConcepto.value = false;

        indiceConcepto.value = -1;

        valorBuscado.value = null;

        listaProdServ.value = [];

        Object.assign(frmConcepto, frmConceptoInit());
    };

    const handleAgregarTaxProdServ = (tipo) => {
        const lista = tipo === 'traslado' ? taxTransfers.value : taxWithholdings.value;

        const idSeleccionado = tipo === 'traslado' ? frmConcepto.tax_transfer_id : frmConcepto.tax_withholding_id;

        if (!idSeleccionado) {
            toast.add({
                severity: 'warn',
                summary: 'Notificación',
                detail: 'Seleccione un impuesto.',
                life: 3000
            });

            return;
        }

        const impuestoSeleccionado = lista.find((item) => item._id === idSeleccionado);

        if (!impuestoSeleccionado) {
            toast.add({
                severity: 'warn',
                summary: 'Notificación',
                detail: 'Impuesto no encontrado.',
                life: 3000
            });

            return;
        }

        const existe = frmConcepto.impuestos[tipo].some((item) => item._id === impuestoSeleccionado._id);

        if (existe) {
            toast.add({
                severity: 'warn',
                summary: 'Notificación',
                detail: 'Este impuesto ya fue agregado.',
                life: 3000
            });

            return;
        }

        frmConcepto.impuestos[tipo].push({
            ...impuestoSeleccionado
        });

        if (tipo === 'traslado') {
            frmConcepto.tax_transfer_id = '';
        } else {
            frmConcepto.tax_withholding_id = '';
        }
    };

    const handleEliminarTaxProdServ = (tipo, taxId) => {
        frmConcepto.impuestos[tipo] = frmConcepto.impuestos[tipo].filter((item) => item._id !== taxId);
    };

    const productoServicioValido = computed(() => {
        // Estamos editando un concepto que ya está
        // en frmEmpresa.prod_serv, aunque todavía no
        // haya sido guardado en Mongo.
        if (indiceConcepto.value >= 0) {
            return !!frmConcepto.prod_serv;
        }

        // Nuevo concepto:
        // debe seleccionar un elemento del AutoComplete.
        return typeof frmConcepto.prod_serv === 'object' && frmConcepto.prod_serv !== null && !!frmConcepto.prod_serv.clave_prod_serv;
    });

    const descripcionConceptoValida = computed(() => {
        return !!(frmConcepto.descripcion || '').trim();
    });

    const claveUnidadValida = computed(() => {
        return !!frmConcepto.clave_unidad;
    });

    const objetoImpValido = computed(() => {
        return !!frmConcepto.objeto_imp;
    });

    const botonGuardarConceptoDeshabilitado = computed(() => {
        if (!productoServicioValido.value) {
            return true;
        }

        if (!descripcionConceptoValida.value) {
            return true;
        }

        if (!claveUnidadValida.value) {
            return true;
        }

        if (!objetoImpValido.value) {
            return true;
        }

        return false;
    });

    const handleGuardarConcepto = () => {
        if (botonGuardarConceptoDeshabilitado.value) {
            toast.add({
                severity: 'warn',
                summary: 'Notificación',
                detail: 'Complete correctamente los campos obligatorios.',
                life: 3000
            });

            return;
        }

        // ------------------------------------------------------------
        // CLAVE PROD / SERV
        // ------------------------------------------------------------

        let claveProdServ = '';
        let descripcionSat = '';

        if (typeof frmConcepto.prod_serv === 'object' && frmConcepto.prod_serv !== null) {
            claveProdServ = frmConcepto.prod_serv?.clave_prod_serv ?? '';

            descripcionSat = frmConcepto.prod_serv?.descripcion ?? '';
        } else {
            // Editando un concepto ya guardado/local
            claveProdServ = frmConcepto.prod_serv ?? '';

            descripcionSat = frmConcepto.descripcion_sat ?? '';
        }

        // ------------------------------------------------------------
        // UNIDAD
        // ------------------------------------------------------------

        const unidad = (catalogoSat.value?.clave_unidad || []).find((item) => item.clave_unidad === frmConcepto.clave_unidad);

        // ------------------------------------------------------------
        // OBJETO IMPUESTO
        // ------------------------------------------------------------

        const objetoImp = (catalogoSat.value?.objeto_imp || []).find((item) => item.objeto_imp === frmConcepto.objeto_imp);

        // ------------------------------------------------------------
        // DESCRIPCION OBJETO IMPUESTO
        // ------------------------------------------------------------

        const descripcionObjetoImp = objetoImp?.descripcion ?? objetoImp?.descripcion_objeto_imp ?? objetoImp?.descripcion_2 ?? '';

        // ------------------------------------------------------------
        // REGISTRO
        // ------------------------------------------------------------

        const registro = {
            _id: frmConcepto._id ?? '',

            prod_serv: claveProdServ,

            descripcion_sat: descripcionSat,

            descripcion: (frmConcepto.descripcion || '').trim().toUpperCase(),

            cuenta_predial: (frmConcepto.cuenta_predial || '').trim().toUpperCase(),

            clave_unidad: frmConcepto.clave_unidad,

            unidad: unidad?.descripcion ?? unidad?.descripcion_2 ?? frmConcepto.unidad ?? '',

            objeto_imp: frmConcepto.objeto_imp,

            objeto_imp_des: descripcionObjetoImp,

            num_uso: String(frmConcepto.num_uso ?? '0'),

            impuestos: {
                traslado: [...(frmConcepto.impuestos?.traslado ?? [])],

                retencion: [...(frmConcepto.impuestos?.retencion ?? [])]
            },

            activo: frmConcepto.activo
        };

        // ------------------------------------------------------------
        // EDITAR
        // ------------------------------------------------------------

        if (indiceConcepto.value >= 0) {
            frmEmpresa.prod_serv.splice(indiceConcepto.value, 1, registro);
        }

        // ------------------------------------------------------------
        // NUEVO
        // ------------------------------------------------------------
        else {
            frmEmpresa.prod_serv.push(registro);
        }

        // ------------------------------------------------------------
        // LIMPIAR
        // ------------------------------------------------------------

        visibleConcepto.value = false;

        indiceConcepto.value = -1;

        valorBuscado.value = null;

        listaProdServ.value = [];

        Object.assign(frmConcepto, frmConceptoInit());
    };

    const handleObjetoImpDesc = (rowData) => {
        if (!rowData?.objeto_imp) {
            return '';
        }

        const objetoImp = (catalogoSat.value?.objeto_imp || []).find((item) => item.objeto_imp === rowData.objeto_imp);

        return objetoImp?.descripcion ?? '';
    };

    // ------------------------------------------------------------------
    // CSD
    // ------------------------------------------------------------------

    const botonVerificarCSDDeshabilitado = computed(() => {
        return !frmCSD.archivo_cer || !frmCSD.archivo_key || !frmCSD.clave?.trim();
    });

    const handleMostrarCSD = () => {
        Object.assign(frmCSD, frmCSDInit(), {
            activo: frmEmpresa.csd?.activo ?? true
        });

        visibleCSD.value = true;
    };

    const handleArchivoCSDCer = (event) => {
        frmCSD.archivo_cer = event.files?.[0] ?? null;
    };

    const handleArchivoCSDKey = (event) => {
        frmCSD.archivo_key = event.files?.[0] ?? null;
    };

    const handleVerificarCSD = async () => {
        if (botonVerificarCSDDeshabilitado.value) {
            toast.add({
                severity: 'warn',
                summary: 'Notificación',
                detail: 'Seleccione los archivos .cer, .key e ingrese la clave.',
                life: 3000
            });

            return;
        }

        try {
            const formData = new FormData();

            formData.append('archivo_cer_csd', frmCSD.archivo_cer);

            formData.append('archivo_key_csd', frmCSD.archivo_key);

            formData.append('clave', frmCSD.clave);

            formData.append('activo', frmCSD.activo ? '1' : '0');

            formData.append('_id', frmEmpresa.csd?._id || '');

            const res = await store.dispatch('api/apiPostTokenFormData', {
                direccion: `/companias/verificarcsd/`,

                formData
            });

            if (res.estatus !== 200) {
                toast.add({
                    severity: 'error',
                    summary: 'CSD',
                    detail: res.mensaje,
                    life: 4000
                });

                return;
            }

            const csdAnterior = {
                ...(frmEmpresa.csd || {})
            };

            Object.assign(frmEmpresa.csd, csdAnterior, res.datos ?? {}, {
                _id: csdAnterior._id || '',

                archivo_cer: frmCSD.archivo_cer,

                archivo_key: frmCSD.archivo_key,

                clave: frmCSD.clave,

                activo: frmCSD.activo
            });

            visibleCSD.value = false;

            toast.add({
                severity: 'success',
                summary: 'CSD',
                detail: 'CSD validado correctamente. Presione Guardar para aplicar los cambios.',
                life: 4000
            });
        } catch (error) {
            console.error('Error verificando CSD:', error);

            toast.add({
                severity: 'error',
                summary: 'CSD',
                detail: 'Ocurrió un error al verificar el sello digital.',
                life: 4000
            });
        }
    };

    // ------------------------------------------------------------------
    // FIEL
    // ------------------------------------------------------------------

    const botonVerificarFIELDeshabilitado = computed(() => {
        return !frmFIEL.archivo_cer || !frmFIEL.archivo_key || !frmFIEL.clave?.trim();
    });

    const handleMostrarFIEL = () => {
        Object.assign(frmFIEL, frmFIELInit(), {
            activo: frmEmpresa.fiel?.activo ?? true,

            descarga_cfdi_sat: frmEmpresa.fiel?.descarga_cfdi_sat ?? false
        });

        visibleFIEL.value = true;
    };

    const handleArchivoFIELCer = (event) => {
        frmFIEL.archivo_cer = event.files?.[0] ?? null;
    };

    const handleArchivoFIELKey = (event) => {
        frmFIEL.archivo_key = event.files?.[0] ?? null;
    };

    const handleVerificarFIEL = async () => {
        if (botonVerificarFIELDeshabilitado.value) {
            toast.add({
                severity: 'warn',
                summary: 'Notificación',
                detail: 'Seleccione los archivos .cer, .key e ingrese la clave.',
                life: 3000
            });

            return;
        }

        const formData = new FormData();

        formData.append('archivo_cer_fiel', frmFIEL.archivo_cer);

        formData.append('archivo_key_fiel', frmFIEL.archivo_key);

        formData.append('clave', frmFIEL.clave);

        formData.append('activo', frmFIEL.activo ? '1' : '0');

        formData.append('_id', frmEmpresa.fiel?._id || '');

        formData.append('fecha_vencimiento', frmEmpresa.fiel?.fecha_vencimiento || '');

        const res = await store.dispatch('api/apiPostTokenFormData', {
            direccion: `/companias/verificarfiel/`,
            formData
        });

        if (res.estatus === 200) {
            Object.assign(frmEmpresa.fiel, res.datos ?? {}, {
                archivo_cer: frmFIEL.archivo_cer,

                archivo_key: frmFIEL.archivo_key,

                clave: frmFIEL.clave,

                descarga_cfdi_sat: frmFIEL.descarga_cfdi_sat,

                activo: frmFIEL.activo
            });

            visibleFIEL.value = false;

            toast.add({
                severity: 'success',
                summary: 'Notificación',
                detail: res.mensaje,
                life: 3000
            });
        } else {
            toast.add({
                severity: 'error',
                summary: 'Notificación',
                detail: res.mensaje,
                life: 3000
            });
        }
    };

    // ------------------------------------------------------------------
    // PLANTILLAS
    // ------------------------------------------------------------------

    const botonGuardarPlantillaDeshabilitado = computed(() => {
        return !frmPlantilla.tipo_plantilla || !frmPlantilla.archivo;
    });

    const handleMostrarPlantillas = () => {
        Object.assign(frmPlantilla, frmPlantillaInit());

        visiblePlantilla.value = true;
    };

    const handleArchivoPlantilla = (event) => {
        const archivo = event.files?.[0] ?? null;

        frmPlantilla.archivo = archivo;

        frmPlantilla.nombre_archivo = archivo?.name ?? '';
    };

    const handleCancelarPlantilla = () => {
        visiblePlantilla.value = false;

        Object.assign(frmPlantilla, frmPlantillaInit());
    };

    const handleGuardarPlantilla = () => {
        if (botonGuardarPlantillaDeshabilitado.value) {
            toast.add({
                severity: 'warn',
                summary: 'Notificación',
                detail: 'Seleccione el tipo de plantilla y el archivo.',
                life: 3000
            });

            return;
        }

        const indice = frmEmpresa.plantillas.findIndex((item) => item.tipo_plantilla === frmPlantilla.tipo_plantilla);

        const plantillaAnterior = indice >= 0 ? frmEmpresa.plantillas[indice] : null;

        const registro = {
            _id: plantillaAnterior?._id ?? '',

            tipo_plantilla: frmPlantilla.tipo_plantilla,

            archivo_html: frmPlantilla.nombre_archivo,

            archivo: frmPlantilla.archivo,

            campo_file: plantillaAnterior?.campo_file ?? `plantilla_${frmPlantilla.tipo_plantilla.toLowerCase()}_${Date.now()}`,

            fecha_creacion: plantillaAnterior?.fecha_creacion ?? null,

            fecha_actualizacion: plantillaAnterior?.fecha_actualizacion ?? null
        };

        if (indice >= 0) {
            frmEmpresa.plantillas.splice(indice, 1, registro);
        } else {
            frmEmpresa.plantillas.push(registro);
        }

        visiblePlantilla.value = false;

        Object.assign(frmPlantilla, frmPlantillaInit());
    };

    // ------------------------------------------------------------------
    // ACTUALIZAR CONCEPTOS
    // ------------------------------------------------------------------

    const handleSincronizarConceptosCfdi = async () => {
        if (sincronizandoConceptos.value || !frmEmpresa._id) return;
        const empresaId = frmEmpresa._id;
        const formularioConceptos = frmEmpresa.prod_serv;
        const clientes = new Set();
        const omitidos = new Map();
        const resumen = { empresaId, conceptos: 0, asignaciones: 0, reactivadas: 0, clientes: 0, cfdi: 0, omitidos: [], parcial: false };
        resumenSincronizacion.value = { ...resumen };
        let cursor = null;
        let hasta = null;
        sincronizandoConceptos.value = true;
        try {
            do {
                const referencias = [...formularioConceptos];
                const conceptos = JSON.parse(JSON.stringify(referencias));
                const res = await store.dispatch('api/apiPostToken', {
                    direccion: `/companias/sincronizar_conceptos_cfdi/${empresaId}`,
                    datosJson: { conceptos, cursor, hasta, asignar_clientes: true }
                });
                if (frmEmpresa._id !== empresaId || frmEmpresa.prod_serv !== formularioConceptos) return;
                if (res.estatus !== 200) throw new Error(res.mensaje || 'No fue posible sincronizar los conceptos.');
                const datos = res.datos ?? {};
                hasta = datos.hasta ?? hasta;
                // Enlazar candidatos importados antes sin reemplazar sus datos editados.
                for (const vinculo of datos.vinculos_formulario ?? []) {
                    const actual = formularioConceptos[vinculo.indice];
                    if (actual && !actual._id && actual === referencias[vinculo.indice] && JSON.stringify(actual) === JSON.stringify(conceptos[vinculo.indice])) {
                        actual._id = vinculo._id;
                    }
                }
                const ids = new Set(formularioConceptos.filter(item => item._id).map(item => String(item._id)));
                for (const concepto of datos.conceptos ?? []) {
                    if (concepto._id && !ids.has(String(concepto._id))) {
                        formularioConceptos.push(concepto);
                        ids.add(String(concepto._id));
                    }
                }
                resumen.conceptos += datos.conceptos_creados ?? 0;
                resumen.asignaciones += datos.asignaciones_creadas ?? 0;
                resumen.reactivadas += datos.asignaciones_reactivadas ?? 0;
                resumen.cfdi += datos.cfdi_revisados ?? 0;
                for (const cliente of datos.clientes_actualizados ?? []) clientes.add(cliente);
                for (const pendiente of datos.omitidos ?? []) omitidos.set(`${pendiente.rfc}|${pendiente.motivo}`, pendiente);
                resumen.clientes = clientes.size;
                resumen.omitidos = [...omitidos.values()];
                resumenSincronizacion.value = { ...resumen };
                const siguiente = datos.cursor ?? null;
                if (siguiente && cursor && siguiente <= cursor) throw new Error('La sincronización no avanzó. Puedes volver a intentarlo.');
                cursor = siguiente;
            } while (cursor);
            toast.add({ severity: resumen.omitidos.length ? 'warn' : 'success', summary: 'Sincronización CFDI y clientes', detail: `${resumen.conceptos} concepto(s) nuevo(s), ${resumen.asignaciones + resumen.reactivadas} asignación(es) guardada(s).${resumen.omitidos.length ? ' Revisa los casos pendientes en el resumen.' : ''}`, life: 6000 });
        } catch (error) {
            resumen.parcial = true;
            if (frmEmpresa._id === empresaId && frmEmpresa.prod_serv === formularioConceptos) resumenSincronizacion.value = { ...resumen };
            toast.add({ severity: 'error', summary: 'Sincronización CFDI y clientes', detail: `${error.message || 'No fue posible terminar la sincronización.'} Los cambios ya aplicados se conservan; puedes repetir la acción.`, life: 7000 });
        } finally {
            sincronizandoConceptos.value = false;
        }
    };

    const handleActualizarConceptos = async () => {
        if (!frmEmpresa._id) {
            toast.add({
                severity: 'warn',
                summary: 'Notificación',
                detail: 'Primero debe guardar la empresa.',
                life: 3000
            });

            return;
        }

        const res = await store.dispatch('api/apiPutToken', {
            direccion: `/companias/sincronizar_conceptos_solicitudes/${frmEmpresa._id}`,

            datosJson: {}
        });

        if (res.estatus === 200) {
            toast.add({
                severity: 'success',
                summary: 'Notificación',
                detail: res.mensaje,
                life: 3000
            });
        } else {
            toast.add({
                severity: 'error',
                summary: 'Notificación',
                detail: res.mensaje,
                life: 3000
            });
        }
    };

    // ------------------------------------------------------------------
    // CONSTRUIR FORMDATA
    // ------------------------------------------------------------------

    const construirFormDataEmpresa = (esNuevo = false) => {
        const formData = new FormData();

        /*
         * CAMPOS GENERALES
         * En edición NO enviamos series/folios ni bancos.
         * Esas secciones tienen endpoints independientes.
         */
        const campos = [
            '_id',
            'tipo_persona',
            'rfc',
            'razon_social_nombre_completo',
            'nombre_empresa',
            'calle',
            'numero_ext',
            'numero_int',
            'colonia',
            'poblacion',
            'municipio',
            'codigo_postal',
            'pais',
            'estado',
            'correo_electronico',
            'numero_contacto_principal',
            'numero_contacto_alterno',
            'regimen_fiscal',
            'correo_electronico_agente',
            'ruta_contpaq'
        ];

        if (esNuevo) {
            campos.push('factura_serie', 'factura_folio', 'nota_credito_serie', 'nota_credito_folio', 'nota_debito_serie', 'nota_debito_folio', 'complemento_pago_serie', 'complemento_pago_folio');
        }

        campos.forEach((campo) => {
            const valor = frmEmpresa[campo] ?? '';

            formData.append(campo, typeof valor === 'string' ? valor.trim() : String(valor));
        });

        formData.append('activo', frmEmpresa.activo ? 'true' : 'false');

        const csdJson = {
            ...frmEmpresa.csd
        };

        delete csdJson.archivo_cer;
        delete csdJson.archivo_key;

        const fielJson = {
            ...frmEmpresa.fiel
        };

        delete fielJson.archivo_cer;
        delete fielJson.archivo_key;

        const plantillasJson = frmEmpresa.plantillas.map((item) => {
            const copia = {
                ...item
            };

            delete copia.archivo;

            return copia;
        });

        /*
         * Los bancos solo viajan en la creación inicial.
         * En edición se guardan con /companias/bancos/<company_id>.
         */
        if (esNuevo) {
            formData.append('bancos', JSON.stringify(frmEmpresa.bancos ?? []));
        }

        formData.append('prod_serv', JSON.stringify(frmEmpresa.prod_serv ?? []));
        formData.append('correos_solicitudes', JSON.stringify(frmEmpresa.correos_solicitudes ?? []));
        formData.append('correos_factura', JSON.stringify(frmEmpresa.correos_factura ?? []));
        formData.append('csd', JSON.stringify(csdJson));
        formData.append('fiel', JSON.stringify(fielJson));
        formData.append('plantillas', JSON.stringify(plantillasJson));

        if (frmEmpresa.csd?.archivo_cer instanceof File) {
            formData.append('archivo_cer_csd', frmEmpresa.csd.archivo_cer);
        }

        if (frmEmpresa.csd?.archivo_key instanceof File) {
            formData.append('archivo_key_csd', frmEmpresa.csd.archivo_key);
        }

        if (frmEmpresa.fiel?.archivo_cer instanceof File) {
            formData.append('archivo_cer_fiel', frmEmpresa.fiel.archivo_cer);
        }

        if (frmEmpresa.fiel?.archivo_key instanceof File) {
            formData.append('archivo_key_fiel', frmEmpresa.fiel.archivo_key);
        }

        frmEmpresa.plantillas.forEach((item) => {
            if (item?.archivo instanceof File && item?.campo_file) {
                formData.append(item.campo_file, item.archivo);
            }
        });

        return formData;
    };

    // ------------------------------------------------------------------
    // GUARDAR SERIES / FOLIOS
    // ------------------------------------------------------------------

    const handleGuardarFolios = async () => {
        /*
         * En alta inicial todavía no existe la compañía.
         * Los folios se enviarán dentro del POST de creación.
         */
        if (!frmEmpresa._id || movimiento.value === 'N') {
            toast.add({
                severity: 'info',
                summary: 'Notificación',
                detail: 'Los folios se guardarán al crear la empresa.',
                life: 3000
            });

            return true;
        }

        const payload = {
            factura_serie: String(frmEmpresa.factura_serie || '')
                .trim()
                .toUpperCase(),
            factura_folio: Number(frmEmpresa.factura_folio || 0),
            nota_credito_serie: String(frmEmpresa.nota_credito_serie || '')
                .trim()
                .toUpperCase(),
            nota_credito_folio: Number(frmEmpresa.nota_credito_folio || 0),
            nota_debito_serie: String(frmEmpresa.nota_debito_serie || '')
                .trim()
                .toUpperCase(),
            nota_debito_folio: Number(frmEmpresa.nota_debito_folio || 0),
            complemento_pago_serie: String(frmEmpresa.complemento_pago_serie || '')
                .trim()
                .toUpperCase(),
            complemento_pago_folio: Number(frmEmpresa.complemento_pago_folio || 0)
        };

        const res = await store.dispatch('api/apiPutToken', {
            direccion: `/companias/folios/${frmEmpresa._id}`,
            datosJson: payload
        });

        if (res.estatus !== 200) {
            /*
             * 409 = otro proceso ya movió los folios.
             * Recargamos los valores reales que devuelve el backend para que
             * la pantalla no siga mostrando números obsoletos.
             */
            if (res.estatus === 409 && res.datos?.folios_actuales) {
                const actuales = res.datos.folios_actuales;

                frmEmpresa.factura_serie = actuales.factura_serie ?? frmEmpresa.factura_serie;
                frmEmpresa.factura_folio = Number(actuales.factura_folio ?? 0);
                frmEmpresa.nota_credito_serie = actuales.nota_credito_serie ?? frmEmpresa.nota_credito_serie;
                frmEmpresa.nota_credito_folio = Number(actuales.nota_credito_folio ?? 0);
                frmEmpresa.nota_debito_serie = actuales.nota_debito_serie ?? frmEmpresa.nota_debito_serie;
                frmEmpresa.nota_debito_folio = Number(actuales.nota_debito_folio ?? 0);
                frmEmpresa.complemento_pago_serie = actuales.complemento_pago_serie ?? frmEmpresa.complemento_pago_serie;
                frmEmpresa.complemento_pago_folio = Number(actuales.complemento_pago_folio ?? 0);
            }

            toast.add({
                severity: res.estatus === 409 ? 'warn' : 'error',
                summary: 'Folios',
                detail: res.mensaje || 'No fue posible actualizar los folios.',
                life: 5000
            });

            return false;
        }

        const folios = res.datos?.folios;

        if (folios) {
            frmEmpresa.factura_serie = folios.factura_serie ?? frmEmpresa.factura_serie;
            frmEmpresa.factura_folio = Number(folios.factura_folio ?? 0);
            frmEmpresa.nota_credito_serie = folios.nota_credito_serie ?? frmEmpresa.nota_credito_serie;
            frmEmpresa.nota_credito_folio = Number(folios.nota_credito_folio ?? 0);
            frmEmpresa.nota_debito_serie = folios.nota_debito_serie ?? frmEmpresa.nota_debito_serie;
            frmEmpresa.nota_debito_folio = Number(folios.nota_debito_folio ?? 0);
            frmEmpresa.complemento_pago_serie = folios.complemento_pago_serie ?? frmEmpresa.complemento_pago_serie;
            frmEmpresa.complemento_pago_folio = Number(folios.complemento_pago_folio ?? 0);
        }

        toast.add({
            severity: 'success',
            summary: 'Folios',
            detail: res.mensaje || 'Series y folios actualizados correctamente.',
            life: 3000
        });

        return true;
    };

    // ------------------------------------------------------------------
    // GUARDAR LOGO
    // ------------------------------------------------------------------

    const handleGuardarLogo = async (rfc, esNuevo) => {
        if (!logoArchivo.value || !rfc) {
            return {
                estatus: 200
            };
        }

        const formData = new FormData();

        formData.append('logo', logoArchivo.value);

        if (esNuevo) {
            return await store.dispatch('api/apiPostTokenFormData', {
                direccion: `/companias/logo/${rfc}`,

                formData
            });
        }

        return await store.dispatch('api/apiPutTokenFormData', {
            direccion: `/companias/logo/${rfc}`,

            formData
        });
    };

    // ------------------------------------------------------------------
    // GUARDAR EMPRESA
    // ------------------------------------------------------------------

    const handleGuardar = async () => {
        if (botonGuardarDeshabilitado.value) {
            toast.add({
                severity: 'warn',
                summary: 'Notificación',
                detail: 'Complete los campos obligatorios.',
                life: 3000
            });

            return;
        }

        const esNuevo = movimiento.value === 'N';

        const idActual = frmEmpresa._id;

        const rfcActual = frmEmpresa.rfc;

        const formData = construirFormDataEmpresa(esNuevo);

        let res;

        if (esNuevo) {
            res = await store.dispatch('api/apiPostTokenFormData', {
                direccion: `/companias/`,

                formData
            });
        } else {
            res = await store.dispatch('api/apiPutTokenFormData', {
                direccion: `/companias/`,

                formData
            });
        }

        if (res.estatus !== 200) {
            toast.add({
                severity: 'error',
                summary: 'Notificación',
                detail: res.mensaje,
                life: 3000
            });

            return;
        }

        const resLogo = await handleGuardarLogo(rfcActual, esNuevo);

        if (resLogo.estatus !== 200) {
            toast.add({
                severity: 'warn',
                summary: 'Notificación',
                detail: 'La empresa se guardó, pero el logo no pudo guardarse.',
                life: 4000
            });
        } else {
            toast.add({
                severity: 'success',
                summary: 'Notificación',
                detail: res.mensaje,
                life: 3000
            });
        }

        // Si editamos y hubo cambio de logo,
        // limpiamos su ObjectURL anterior.
        if (!esNuevo && logoArchivo.value && idActual) {
            await handleCargarLogo(idActual, true);
        }

        mostrarTablaFormulario.value = false;

        movimiento.value = '';

        handleLimpiarFormulario();

        // Refrescamos únicamente empresas.
        // No volvemos a pedir catálogos SAT.
        // Tampoco mostramos otro loading.
        await handleCargarEmpresas(true);
    };

    // ------------------------------------------------------------------
    // INICIALIZAR
    // ------------------------------------------------------------------

    cargarInicial();

    // ------------------------------------------------------------------
    // CORREOS SOLICITUD
    // ------------------------------------------------------------------

    const correoSolicitudValido = computed(() => {
        const correo = (frmCorreoSolicitud.correo_electronico || '').trim().toLowerCase();

        if (!correo) {
            return false;
        }

        return regexCorreo.test(correo);
    });

    const handleAgregarCorreoSolicitud = () => {
        const correo = (frmCorreoSolicitud.correo_electronico || '').trim().toLowerCase();

        if (!correoSolicitudValido.value) {
            toast.add({
                severity: 'warn',
                summary: 'Notificación',
                detail: 'Ingrese un correo electrónico válido.',
                life: 3000
            });

            return;
        }

        const existe = frmEmpresa.correos_solicitudes.some((item) => (item.correo_electronico || '').toLowerCase().trim() === correo);

        if (existe) {
            toast.add({
                severity: 'warn',
                summary: 'Notificación',
                detail: 'El correo ya está registrado.',
                life: 3000
            });

            return;
        }

        frmEmpresa.correos_solicitudes.push({
            _id: '',
            correo_electronico: correo,
            activo: true
        });

        Object.assign(frmCorreoSolicitud, frmCorreoSolicitudInit());
    };

    const handleEliminarCorreoSolicitud = (index) => {
        frmEmpresa.correos_solicitudes.splice(index, 1);
    };

    const correoFacturaValido = computed(() => {
        const correo = (frmCorreoFactura.correo_electronico || '').trim().toLowerCase();

        if (!correo) {
            return false;
        }

        return regexCorreo.test(correo);
    });

    const handleAgregarCorreoFactura = () => {
        const correo = (frmCorreoFactura.correo_electronico || '').trim().toLowerCase();

        if (!correoFacturaValido.value) {
            toast.add({
                severity: 'warn',
                summary: 'Notificación',
                detail: 'Ingrese un correo electrónico válido.',
                life: 3000
            });

            return;
        }

        const existe = frmEmpresa.correos_factura.some((item) => (item.correo_electronico || '').toLowerCase().trim() === correo);

        if (existe) {
            toast.add({
                severity: 'warn',
                summary: 'Notificación',
                detail: 'El correo ya está registrado.',
                life: 3000
            });

            return;
        }

        frmEmpresa.correos_factura.push({
            _id: '',
            correo_electronico: correo,
            activo: true
        });

        Object.assign(frmCorreoFactura, frmCorreoSolicitudInit());
    };

    const handleEliminarCorreoFactura = (index) => {
        frmEmpresa.correos_factura.splice(index, 1);
    };

    const clientesAsignacionFiltrados = computed(() => {
        const texto = String(filtroClientesAsignacion.value || '')
            .trim()
            .toUpperCase();

        if (!texto) {
            return clientesAsignacion.value;
        }

        return clientesAsignacion.value.filter((cliente) => {
            const razonSocial = String(cliente.razon_social_nombre_completo || '').toUpperCase();

            const rfc = String(cliente.rfc || '').toUpperCase();

            const correo = String(cliente.correo_electronico || '').toUpperCase();

            return razonSocial.includes(texto) || rfc.includes(texto) || correo.includes(texto);
        });
    });

    const handleMostrarAsignarConcepto = async (concepto) => {
        if (!frmEmpresa._id) {
            toast.add({
                severity: 'warn',
                summary: 'Notificación',
                detail: 'Primero debe guardar la empresa.',
                life: 3000
            });

            return;
        }

        if (!concepto?._id) {
            toast.add({
                severity: 'warn',
                summary: 'Notificación',
                detail: 'Primero debe guardar el concepto antes de asignarlo.',
                life: 3000
            });

            return;
        }

        conceptoAsignacion.value = {
            ...concepto
        };

        clientesAsignacion.value = [];

        clientesSeleccionados.value = [];

        filtroClientesAsignacion.value = '';

        visibleAsignarConcepto.value = true;

        cargandoClientesAsignacion.value = true;

        try {
            const res = await store.dispatch('api/apiGetToken', {
                direccion: `/companias/clientes_asignacion_concepto/${frmEmpresa._id}/${concepto._id}`
            });

            if (res.estatus !== 200) {
                toast.add({
                    severity: 'error',
                    summary: 'Notificación',
                    detail: res.mensaje,
                    life: 3000
                });

                visibleAsignarConcepto.value = false;

                return;
            }

            clientesAsignacion.value = res.datos?.clientes ?? [];

            /*
             * Los que ya tienen el concepto aparecen
             * seleccionados desde que abre el Dialog.
             */
            clientesSeleccionados.value = clientesAsignacion.value.filter((cliente) => cliente.asignado === true);
        } catch (error) {
            console.error(error);

            toast.add({
                severity: 'error',
                summary: 'Notificación',
                detail: 'No fue posible consultar los clientes.',
                life: 3000
            });

            visibleAsignarConcepto.value = false;
        } finally {
            cargandoClientesAsignacion.value = false;
        }
    };

    const handleCancelarAsignarConcepto = () => {
        visibleAsignarConcepto.value = false;

        conceptoAsignacion.value = null;

        clientesAsignacion.value = [];

        clientesSeleccionados.value = [];

        filtroClientesAsignacion.value = '';
    };

    const handleGuardarAsignacionConcepto = async () => {
        if (!frmEmpresa._id) {
            toast.add({
                severity: 'warn',
                summary: 'Notificación',
                detail: 'No se encontró la empresa seleccionada.',
                life: 3000
            });

            return;
        }

        if (!conceptoAsignacion.value?._id) {
            toast.add({
                severity: 'warn',
                summary: 'Notificación',
                detail: 'No se encontró el concepto seleccionado.',
                life: 3000
            });

            return;
        }

        if (!clientesSeleccionados.value || clientesSeleccionados.value.length === 0) {
            toast.add({
                severity: 'warn',
                summary: 'Notificación',
                detail: 'Seleccione al menos un cliente.',
                life: 3000
            });

            return;
        }

        guardandoAsignacionConcepto.value = true;

        try {
            const clientes = clientesSeleccionados.value.map((cliente) => cliente._id);

            const payload = {
                company_id: frmEmpresa._id,

                prod_serv_id: conceptoAsignacion.value._id,

                clientes: clientes
            };

            console.log('ASIGNACION CONCEPTO:', payload);

            const res = await store.dispatch('api/apiPutToken', {
                direccion: `/companias/asignar_concepto_clientes/${frmEmpresa._id}/${conceptoAsignacion.value._id}`,

                datosJson: payload
            });

            if (res.estatus !== 200) {
                toast.add({
                    severity: 'error',
                    summary: 'Notificación',
                    detail: res.mensaje || 'No fue posible realizar la asignación.',
                    life: 4000
                });

                return;
            }

            toast.add({
                severity: 'success',
                summary: 'Notificación',
                detail: res.mensaje,
                life: 4000
            });

            handleCancelarAsignarConcepto();
        } catch (error) {
            console.error('ERROR ASIGNACION CONCEPTO:', error);

            toast.add({
                severity: 'error',
                summary: 'Notificación',
                detail: 'No fue posible realizar la asignación.',
                life: 4000
            });
        } finally {
            guardandoAsignacionConcepto.value = false;
        }
    };

    const handleSeleccionarTodosClientes = () => {
        clientesSeleccionados.value = [...clientesAsignacionFiltrados.value];
    };

    const handleLimpiarClientesSeleccionados = () => {
        clientesSeleccionados.value = clientesAsignacion.value.filter((cliente) => cliente.asignado === true);
    };

    // ------------------------------------------------------------------
    // RETURN
    // ------------------------------------------------------------------

    return {
        filtros,
        tablaEmpresas,
        mostrarTablaFormulario,
        movimiento,
        frmEmpresa,

        logosEmpresas, logosOriginales, handleObservarLogo,
        logoArchivo,
        logoPreview,
        logoInput,

        catalogoSat,
        catalogoBancos,
        catalogoPlantillas,
        estadosFiltrados,
        regimenFiscalFiltrado,
        etiquetaRazonSocial,

        clabeValida,
        cuentaBancoValida,
        botonGuardarBancoDeshabilitado,
        botonGuardarDeshabilitado,

        visibleBanco,
        visibleConcepto,
        visibleCSD,
        visibleFIEL,
        visiblePlantilla,

        frmBanco,
        frmConcepto,
        frmCSD,
        frmFIEL,
        frmPlantilla,

        indiceConcepto,

        valorBuscado,
        listaProdServ,

        taxTransfers,
        taxWithholdings,

        productoServicioValido,
        descripcionConceptoValida,
        claveUnidadValida,
        objetoImpValido,
        botonGuardarConceptoDeshabilitado,

        botonVerificarCSDDeshabilitado,
        botonVerificarFIELDeshabilitado,
        botonGuardarPlantillaDeshabilitado,

        visibleConsultaBancos,
        visibleConsultaConceptos,
        empresaConsulta,

        visibleAsignarConcepto,
        conceptoAsignacion,
        clientesAsignacion,
        clientesSeleccionados,
        filtroClientesAsignacion,
        cargandoClientesAsignacion,
        guardandoAsignacionConcepto,

        clientesAsignacionFiltrados,

        handleNuevaEmpresa,

        handleMostrarAsignarConcepto,
        handleCancelarAsignarConcepto,
        handleGuardarAsignacionConcepto,
        handleSeleccionarTodosClientes,
        handleLimpiarClientesSeleccionados,

        handleVerBancos,
        handleVerConceptos,

        soloNumeros,

        handleMostrarFormulario,
        handleLimpiarFiltro,

        handleAbrirLogo,
        handleSeleccionarLogo,
        handleFecha,

        handleCambioClabe,
        handleCambioCuentaBanco,

        handleNuevoBanco,
        handleEditarBanco,
        handleGuardarBanco,

        handleNuevoConcepto,
        handleEditarConcepto,
        handleCancelarConcepto,
        handleBuscarProdServ,
        handleCambioValorProdServ,
        handleSeleccionarProdServ,
        handleAgregarTaxProdServ,
        handleEliminarTaxProdServ,
        handleGuardarConcepto,
        handleObjetoImpDesc,

        // CSD
        handleMostrarCSD,
        handleArchivoCSDCer,
        handleArchivoCSDKey,
        handleVerificarCSD,

        // FIEL
        handleMostrarFIEL,
        handleArchivoFIELCer,
        handleArchivoFIELKey,
        handleVerificarFIEL,

        // PLANTILLAS
        handleMostrarPlantillas,
        handleArchivoPlantilla,
        handleCancelarPlantilla,
        handleGuardarPlantilla,

        handleActualizarConceptos,
        handleSincronizarConceptosCfdi,
        sincronizandoConceptos,
        resumenSincronizacion,
        handleGuardarFolios,
        handleGuardar,

        frmEmpresa,
        frmCorreoSolicitud,
        frmCorreoFactura,
        correoFacturaValido,
        handleAgregarCorreoFactura,
        handleEliminarCorreoFactura,

        correoSolicitudValido,

        handleAgregarCorreoSolicitud,
        handleEliminarCorreoSolicitud,

        fechaDepositoCfdi,
        depositandoCfdi,

        handleDepositarCfdiEmpresa
    };
};

export default useProceso;
