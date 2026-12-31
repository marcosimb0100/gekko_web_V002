import { FilterMatchMode } from '@primevue/core/api';
import { useToast } from 'primevue/usetoast';

import { computed, reactive, ref, onBeforeUnmount } from 'vue';

import { useStore } from 'vuex';

const regex_rfc = /^[A-ZÑ&]{3,4}\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])[A-Z0-9]{3}$/;

const regex_correo_electronico = /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/;

const regex_codigo_postal = /^\d{5}$/;

const regex_telefono = /^\(\d{3}\)-\d{3}-\d{4}$/;

import * as XLSX from 'xlsx';
/* ============================================================
   FORM CLIENTE
============================================================ */

const frmClienteInit = () => ({
    _id: '',

    tipo_persona: '',
    rfc: '',
    razon_social_nombre_completo: '',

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
    promotor: '',
    empresa_facturadora: '',

    activo: true,

    prod_serv: [],

    cif: {
        _id: ''
    }
});

const useProceso = () => {
    const store = useStore();
    const toast = useToast();

    // =========================================================
    // ESTADO GENERAL
    // =========================================================

    const mostrarTablaFormulario = ref(false);

    const movimiento = ref('');

    const tablaClientes = ref([]);

    const frmCliente = reactive(frmClienteInit());
    const tabCliente = ref('0');
    const guardandoConceptos = ref(false);
    const conceptosGuardados = ref([]);

    // =========================================================
    // FILTRO
    // =========================================================

    const filtros = ref({
        global: {
            value: null,

            matchMode: FilterMatchMode.CONTAINS
        }
    });

    // =========================================================
    // CATÁLOGOS
    // =========================================================

    const catalogoSat = ref(null);

    const promotores = ref([]);

    const companias = ref([]);

    // =========================================================
    // LOGO
    // =========================================================

    const logosClientes = reactive({});
    const logosOriginales = reactive({});
    const versionesLogos = new Map(), pendientesLogos = new Set(), erroresLogos = new Set();
    const elementosLogos = new Map(), logosVisibles = new Set();
    let observadorLogos = null, descargasLogos = 0, colaLogos = [], vistaActiva = true;
    const handleProcesarLogos = () => {
        if (!vistaActiva) return;
        while (descargasLogos < 4 && colaLogos.length) {
            const cliente = colaLogos.shift();
            const clave = cliente._id + ':' + cliente.logo_version;
            if (!logosVisibles.has(cliente._id)) { pendientesLogos.delete(clave); continue; }
            descargasLogos++;
            (async () => {
                try {
                    const res = await store.dispatch('api/apiGetblobSinCargando', {
                        direccion: '/clientes/logo/' + cliente._id + '?miniatura=1&v=' + encodeURIComponent(cliente.logo_version)
                    });
                    if (!vistaActiva || tablaClientes.value.find(item => item._id === cliente._id)?.logo_version !== cliente.logo_version) return;
                    if (res.estatus === 200 && res.data instanceof Blob) {
                        if (logosClientes[cliente._id]) URL.revokeObjectURL(logosClientes[cliente._id]);
                        logosClientes[cliente._id] = URL.createObjectURL(res.data);
                        versionesLogos.set(cliente._id, cliente.logo_version);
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
    const handleEncolarLogo = (cliente) => {
        const clave = cliente._id + ':' + cliente.logo_version;
        if (!vistaActiva || !cliente.tiene_logo || versionesLogos.get(cliente._id) === cliente.logo_version || pendientesLogos.has(clave) || erroresLogos.has(clave)) return;
        pendientesLogos.add(clave); colaLogos.push(cliente); handleProcesarLogos();
    };
    const handleObservarLogo = (elemento, cliente) => {
        const anterior = elementosLogos.get(cliente._id);
        if (!elemento) {
            if (anterior) observadorLogos?.unobserve(anterior.elemento);
            elementosLogos.delete(cliente._id); logosVisibles.delete(cliente._id);
            return;
        }
        if (anterior?.elemento === elemento && anterior.version === cliente.logo_version) return;
        if (anterior) observadorLogos?.unobserve(anterior.elemento);
        elementosLogos.set(cliente._id, { elemento, version: cliente.logo_version, cliente });
        elemento.dataset.clienteLogo = cliente._id;
        if (!cliente.tiene_logo) return;
        if (typeof IntersectionObserver === 'undefined') { logosVisibles.add(cliente._id); handleEncolarLogo(cliente); return; }
        if (!observadorLogos) observadorLogos = new IntersectionObserver((entradas) => {
            entradas.forEach(entrada => {
                const id = entrada.target.dataset.clienteLogo;
                if (!entrada.isIntersecting) { logosVisibles.delete(id); return; }
                logosVisibles.add(id);
                const actual = elementosLogos.get(id);
                if (actual) handleEncolarLogo(actual.cliente);
            });
        }, { rootMargin: '80px', threshold: 0 });
        observadorLogos.observe(elemento);
    };
    onBeforeUnmount(() => {
        vistaActiva = false; colaLogos = [];
        observadorLogos?.disconnect(); elementosLogos.clear();
        Object.values(logosClientes).forEach(url => URL.revokeObjectURL(url));
        Object.values(logosOriginales).forEach(url => URL.revokeObjectURL(url));
        if (logoPreview.value) URL.revokeObjectURL(logoPreview.value);
    });


    const logoArchivo = ref(null);

    const logoPreview = ref(null);

    const logoInput = ref(null);

    // =========================================================
    // CONCEPTOS
    // =========================================================

    const empresaProdServ = ref('');

    const prodServ = ref('');

    const catProdServ = ref([]);

    // =========================================================
    // CIF
    // =========================================================

    const visibleCIF = ref(false);

    const cifArchivo = ref(null);

    const cifPreview = ref(null);

    const frmAccesoCliente = reactive({
        usuario: '',
        password: '',
        activo: false
    });

    const accesoClienteExiste = ref(false);

    // =========================================================
    // CARGAR CLIENTES
    // =========================================================

    const handleCargarClientes = async (silencioso = false) => {
        const accion = silencioso ? 'api/apiGetTokenSinCargando' : 'api/apiGetToken';

        const res = await store.dispatch(accion, {
            direccion: `/clientes/`
        });

        if (res.estatus === 200) {
            if (!vistaActiva) return;
            const anteriores = new Map(tablaClientes.value.map(cliente => [cliente._id, cliente.logo_version]));
            const clientes = res.datos?.clientes ?? [];
            clientes.forEach(cliente => {
                if (!cliente.tiene_logo || (anteriores.has(cliente._id) && anteriores.get(cliente._id) !== cliente.logo_version)) {
                    if (logosClientes[cliente._id]) { URL.revokeObjectURL(logosClientes[cliente._id]); delete logosClientes[cliente._id]; }
                    if (logosOriginales[cliente._id]) { URL.revokeObjectURL(logosOriginales[cliente._id]); delete logosOriginales[cliente._id]; }
                    versionesLogos.delete(cliente._id);
                }
            });
            tablaClientes.value = clientes;
        } else {
            tablaClientes.value = [];

            toast.add({
                severity: 'error',

                summary: 'Notificación',

                detail: res.mensaje,

                life: 3000
            });
        }
    };

    // =========================================================
    // CATÁLOGOS SAT
    // =========================================================

    const handleCargarCatalogosSat = async () => {
        const res = await store.dispatch('api/apiGetToken', {
            direccion: `/sat/sat_empresa`
        });

        if (res.estatus === 200) {
            catalogoSat.value = res.datos;
        } else {
            toast.add({
                severity: 'error',

                summary: 'Notificación',

                detail: res.mensaje,

                life: 3000
            });
        }
    };

    // =========================================================
    // PROMOTORES
    // =========================================================

    const handleCargarPromotores = async () => {
        const res = await store.dispatch('api/apiGetToken', {
            direccion: `/promotores/`
        });

        if (res.estatus === 200) {
            promotores.value = res.datos?.promotores ?? [];
        } else {
            promotores.value = [];
        }
    };

    // =========================================================
    // EMPRESAS
    // =========================================================

    const handleCargarCompanias = async () => {
        const res = await store.dispatch('api/apiGetToken', {
            direccion: `/companias/`
        });

        if (res.estatus === 200) {
            companias.value = res.datos?.companias ?? [];
        } else {
            companias.value = [];
        }
    };

    // =========================================================
    // LOGO CLIENTE
    // =========================================================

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
            direccion: `/clientes/logo/${id}`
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

        const tiposPermitidos = ['image/jpeg', 'image/jpg', 'image/png'];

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

    // =========================================================
    // CARGAR CLIENTE
    // =========================================================

    const handleCargarCliente = (data) => {
        conceptosGuardados.value = (data?.prod_serv ?? []).filter(item => item.activo !== false).map(item => ({ ...item }));
        const inicial = frmClienteInit();

        Object.assign(frmCliente, inicial, data, {
            prod_serv: (data?.prod_serv ?? []).filter(item => item.activo !== false).map(item => ({ ...item })),

            cif: {
                ...inicial.cif,
                ...(data?.cif ?? {})
            }
        });
    };

    // =========================================================
    // MOSTRAR FORMULARIO
    // =========================================================

    const handleMostrarFormulario = async (tipo, data) => {
        if (tipo === 'N') {
            handleLimpiarFormulario();

            movimiento.value = 'N';

            frmCliente.activo = true;

            mostrarTablaFormulario.value = true;
        } else if (tipo === 'E') {
            handleLimpiarFormulario();

            movimiento.value = 'E';

            /*
             * El React original trabaja
             * directamente con la fila.
             *
             * Si después tienes endpoint
             * clientes_id podemos cambiarlo.
             */

            handleCargarCliente(data);

            await handleCargarLogo(data._id);

            await handleCargarCIF(data);

            await handleCargarAccesoCliente(data._id);

            mostrarTablaFormulario.value = true;
        } else if (tipo === 'C') {
            mostrarTablaFormulario.value = false;

            movimiento.value = '';

            handleLimpiarFormulario();
        }
    };

    // =========================================================
    // LIMPIAR FORMULARIO
    // =========================================================

    const handleLimpiarFormulario = () => {
        tabCliente.value = '0';
        conceptosGuardados.value = [];
        Object.assign(frmCliente, frmClienteInit());

        empresaProdServ.value = '';

        prodServ.value = '';

        catProdServ.value = [];

        logoArchivo.value = null;

        if (logoPreview.value) {
            URL.revokeObjectURL(logoPreview.value);

            logoPreview.value = null;
        }

        if (logoInput.value) {
            logoInput.value.value = '';
        }

        if (cifPreview.value) {
            URL.revokeObjectURL(cifPreview.value);

            cifPreview.value = null;
        }

        cifArchivo.value = null;

        visibleCIF.value = false;

        frmAccesoCliente.usuario = '';
        frmAccesoCliente.password = '';
        frmAccesoCliente.activo = false;

        accesoClienteExiste.value = false;
    };

    // =========================================================
    // FILTROS
    // =========================================================

    const handleLimpiarFiltro = () => {
        filtros.value.global.value = null;
    };

    // =========================================================
    // ESTADOS
    // =========================================================

    const estadosFiltrados = computed(() => {
        if (!catalogoSat.value || !frmCliente.pais) {
            return [];
        }

        return (catalogoSat.value.estado ?? [])

            .filter((item) => item.pais === frmCliente.pais)

            .map((item) => ({
                ...item,

                texto: `${item.estado} - ${item.nombre_estado}`.toUpperCase()
            }));
    });

    // =========================================================
    // REGIMEN FISCAL
    // =========================================================

    const regimenFiscalFiltrado = computed(() => {
        if (!catalogoSat.value) {
            return [];
        }

        const lista = catalogoSat.value.regimen_fiscal ?? [];

        const tipoPersona = String(frmCliente.tipo_persona || '')
            .trim()
            .toLowerCase();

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

    // =========================================================
    // ETIQUETA
    // =========================================================

    const etiquetaRazonSocial = computed(() => {
        const tipo = String(frmCliente.tipo_persona || '')
            .trim()
            .toLowerCase();

        if (tipo === 'moral') {
            return 'Razón Social';
        }

        if (tipo === 'fisica') {
            return 'Nombre Completo';
        }

        return 'Razón Social / Nombre Completo';
    });

    // =========================================================
    // VALIDACIONES
    // =========================================================

    const rfcValido = computed(() => {
        if (!frmCliente.rfc) {
            return true;
        }

        return regex_rfc.test(frmCliente.rfc.trim());
    });

    const correoValido = computed(() => {
        if (!frmCliente.correo_electronico) {
            return true;
        }

        return regex_correo_electronico.test(frmCliente.correo_electronico.trim());
    });

    const codigoPostalValido = computed(() => {
        if (!frmCliente.codigo_postal) {
            return true;
        }

        return regex_codigo_postal.test(frmCliente.codigo_postal.trim());
    });

    const contactoPrincipalValido = computed(() => {
        if (!frmCliente.numero_contacto_principal) {
            return true;
        }

        return regex_telefono.test(frmCliente.numero_contacto_principal);
    });

    const botonGuardarDeshabilitado = computed(() => {
        if (
            !frmCliente.tipo_persona ||
            !frmCliente.rfc.trim() ||
            !frmCliente.razon_social_nombre_completo.trim() ||
            !frmCliente.calle.trim() ||
            !frmCliente.numero_ext.trim() ||
            !frmCliente.colonia.trim() ||
            !frmCliente.poblacion.trim() ||
            !frmCliente.municipio.trim() ||
            !frmCliente.codigo_postal.trim() ||
            !frmCliente.pais ||
            !frmCliente.estado ||
            !frmCliente.regimen_fiscal
        ) {
            return true;
        }

        if (!rfcValido.value || !correoValido.value || !codigoPostalValido.value || !contactoPrincipalValido.value) {
            return true;
        }

        return false;
    });

    // =========================================================
    // CAMBIO EMPRESA PRODUCTO SERVICIO
    // =========================================================

    const handleCambioEmpresaProdServ = () => {
        prodServ.value = '';

        if (!empresaProdServ.value) {
            catProdServ.value = [];

            return;
        }

        const empresa = companias.value.find((item) => String(item._id) === String(empresaProdServ.value));

        catProdServ.value = empresa?.prod_serv ?? [];
    };

    // =========================================================
    // CONCEPTOS SELECCIONADOS
    // =========================================================

    const prodServSeleccionados = computed(() => {
        return (frmCliente.prod_serv ?? [])

            .map((item) => {
                const empresa = companias.value.find((company) => String(company._id) === String(item.empresa_facturadora));

                const concepto = empresa?.prod_serv?.find((producto) => String(producto._id) === String(item.prod_serv));

                return {
                    ...concepto,

                    empresa_facturadora: item.empresa_facturadora,

                    empresa_nombre: empresa?.razon_social_nombre_completo ?? '',

                    prod_serv_id: item.prod_serv
                };
            })

            .filter((item) => item?._id);
    });

    // =========================================================
    // AGREGAR PRODUCTO SERVICIO
    // =========================================================

    const handleAgregarProdServ = () => {
        if (!empresaProdServ.value || !prodServ.value) {
            return;
        }

        const existe = frmCliente.prod_serv.some((item) => String(item.empresa_facturadora) === String(empresaProdServ.value) && String(item.prod_serv) === String(prodServ.value));

        if (existe) {
            toast.add({
                severity: 'warn',

                summary: 'Notificación',

                detail: 'El concepto ya está agregado.',

                life: 3000
            });

            return;
        }

        frmCliente.prod_serv.push({
            empresa_facturadora: empresaProdServ.value,

            prod_serv: prodServ.value
        });

        prodServ.value = '';
    };

    // =========================================================
    // ELIMINAR CONCEPTO
    // =========================================================

    const handleEliminarProdServ = (rowData) => {
        frmCliente.prod_serv = frmCliente.prod_serv.filter((item) => !(String(item.empresa_facturadora) === String(rowData.empresa_facturadora) && String(item.prod_serv) === String(rowData.prod_serv_id)));
    };

    // =========================================================
    // OBJETO IMPUESTO
    // =========================================================

    const handleObjetoImpDesc = (rowData) => {
        if (!rowData?.objeto_imp) {
            return '';
        }

        return catalogoSat.value?.objeto_imp?.find((item) => item.objeto_imp === rowData.objeto_imp)?.descripcion ?? '';
    };

    // =========================================================
    // CIF - CARGAR EXISTENTE
    // =========================================================

    const handleCargarCIF = async (data) => {
        if (cifPreview.value) {
            URL.revokeObjectURL(cifPreview.value);

            cifPreview.value = null;
        }

        if (!data?.cif?._id || !data?.rfc) {
            return;
        }

        const res = await store.dispatch('api/apiGetblobSinCargando', {
            direccion: `/clientes/cif/${data.rfc}/${data.cif._id}`
        });

        if (res.estatus === 200 && res.data instanceof Blob) {
            cifPreview.value = URL.createObjectURL(res.data);
        }
    };

    // =========================================================
    // CIF - DIALOG
    // =========================================================

    const handleMostrarCIF = () => {
        cifArchivo.value = null;

        visibleCIF.value = true;
    };

    const handleCancelarCIF = () => {
        cifArchivo.value = null;

        visibleCIF.value = false;
    };

    const handleSeleccionarCIF = (event) => {
        const archivo = event.files?.[0];

        if (!archivo) {
            return;
        }

        if (archivo.type !== 'application/pdf') {
            toast.add({
                severity: 'warn',

                summary: 'Notificación',

                detail: 'El archivo CIF debe ser PDF.',

                life: 3000
            });

            return;
        }

        cifArchivo.value = archivo;
    };

    // =========================================================
    // GENERAR ID LOCAL CIF
    // =========================================================

    const generarIdCif = () => {
        if (crypto?.randomUUID) {
            return crypto.randomUUID();
        }

        return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    };

    // =========================================================
    // GUARDAR CIF LOCAL EN FORMULARIO
    // =========================================================

    const handleGuardarCIF = () => {
        if (!cifArchivo.value) {
            toast.add({
                severity: 'warn',

                summary: 'Notificación',

                detail: 'Seleccione el archivo CIF.',

                life: 3000
            });

            return;
        }

        const idCif = frmCliente.cif?._id || generarIdCif();

        frmCliente.cif = {
            ...(frmCliente.cif ?? {}),
            _id: idCif
        };

        if (cifPreview.value) {
            URL.revokeObjectURL(cifPreview.value);
        }

        cifPreview.value = URL.createObjectURL(cifArchivo.value);

        visibleCIF.value = false;

        toast.add({
            severity: 'info',

            summary: 'Notificación',

            detail: 'Archivo CIF cargado correctamente.',

            life: 3000
        });
    };

    // =========================================================
    // NORMALIZAR TEXTO
    // =========================================================

    const handlePrepararCliente = () => {
        return {
            ...frmCliente,

            tipo_persona: frmCliente.tipo_persona?.toLowerCase() ?? '',

            rfc: frmCliente.rfc?.trim().toUpperCase() ?? '',

            razon_social_nombre_completo: frmCliente.razon_social_nombre_completo?.trim().toUpperCase() ?? '',

            calle: frmCliente.calle?.trim().toUpperCase() ?? '',

            numero_ext: frmCliente.numero_ext?.trim().toUpperCase() ?? '',

            numero_int: frmCliente.numero_int?.trim().toUpperCase() ?? '',

            colonia: frmCliente.colonia?.trim().toUpperCase() ?? '',

            poblacion: frmCliente.poblacion?.trim().toUpperCase() ?? '',

            municipio: frmCliente.municipio?.trim().toUpperCase() ?? '',

            codigo_postal: frmCliente.codigo_postal ?? '',

            pais: frmCliente.pais?.toUpperCase() ?? '',

            estado: frmCliente.estado?.toUpperCase() ?? '',

            correo_electronico: frmCliente.correo_electronico?.trim().toLowerCase() ?? '',

            numero_contacto_principal: frmCliente.numero_contacto_principal ?? '',

            numero_contacto_alterno: frmCliente.numero_contacto_alterno ?? '',

            regimen_fiscal: frmCliente.regimen_fiscal ?? '',

            promotor: frmCliente.promotor ?? '',

            empresa_facturadora: frmCliente.empresa_facturadora ?? '',

            prod_serv: frmCliente.prod_serv ?? [],

            cif: {
                ...(frmCliente.cif ?? {})
            }
        };
    };

    // =========================================================
    // GUARDAR CLIENTE
    // =========================================================

    const handleGuardarConceptos = async () => {
        if (guardandoConceptos.value || movimiento.value !== 'E' || !frmCliente._id) return;
        const clienteId = frmCliente._id;
        const conceptos = (frmCliente.prod_serv ?? []).map(item => ({ ...item }));
        guardandoConceptos.value = true;
        try {
            const res = await store.dispatch('api/apiPutToken', {
                direccion: `/clientes/${clienteId}/conceptos`,
                datosJson: { conceptos, anteriores: conceptosGuardados.value }
            });
            if (res.estatus !== 200) throw new Error(res.mensaje || 'No fue posible guardar los conceptos.');
            if (frmCliente._id === clienteId) conceptosGuardados.value = conceptos;
            toast.add({ severity: 'success', summary: 'Conceptos', detail: 'Asignaciones guardadas. Los cambios en Datos se guardan desde esa pestaña.', life: 5000 });
            await handleCargarClientes();
        } catch (error) {
            toast.add({ severity: 'error', summary: 'Conceptos', detail: error.message || 'No fue posible guardar los conceptos.', life: 5000 });
        } finally {
            guardandoConceptos.value = false;
        }
    };

    const handleGuardar = async () => {
        if (botonGuardarDeshabilitado.value) {
            toast.add({
                severity: 'warn',

                summary: 'Notificación',

                detail: 'Complete correctamente los campos obligatorios.',

                life: 3000
            });

            return;
        }

        const datos = handlePrepararCliente();

        const formData = new FormData();

        Object.keys(datos).forEach((key) => {
            if (key === 'prod_serv') {
                formData.append('prod_serv', JSON.stringify(datos.prod_serv ?? []));

                return;
            }

            if (key === 'cif') {
                formData.append('cif', JSON.stringify(datos.cif ?? {}));

                return;
            }

            formData.append(key, datos[key] ?? '');
        });

        /*
         * El React enviaba el PDF CIF
         * dentro del mismo FormData.
         */
        if (cifArchivo.value instanceof File) {
            formData.append('archivo_cif', cifArchivo.value);
        }

        const accion = movimiento.value === 'N' ? 'api/apiPostTokenFormData' : 'api/apiPutTokenFormData';

        const res = await store.dispatch(accion, {
            direccion: `/clientes/`,

            formData: formData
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

        /*
         * Guardar logo después
         * del registro principal,
         * igual que en React.
         */
        if (logoArchivo.value) {
            const logoFormData = new FormData();

            logoFormData.append('logo', logoArchivo.value);

            const accionLogo = movimiento.value === 'N' ? 'api/apiPostTokenFormData' : 'api/apiPutTokenFormData';

            const resLogo = await store.dispatch(accionLogo, {
                direccion: `/clientes/logo/${frmCliente.rfc}`,

                formData: logoFormData
            });

            if (resLogo.estatus !== 200) {
                toast.add({
                    severity: 'warn',

                    summary: 'Notificación',

                    detail: resLogo.mensaje,

                    life: 3000
                });
            }
        }

        toast.add({
            severity: 'success',

            summary: 'Notificación',

            detail: res.mensaje,

            life: 3000
        });

        mostrarTablaFormulario.value = false;

        movimiento.value = '';

        handleLimpiarFormulario();

        await handleCargarClientes();
    };

    // =========================================================
    // INIT
    // =========================================================

    const handleInit = async () => {
        await Promise.all([handleCargarClientes(), handleCargarCatalogosSat(), handleCargarPromotores(), handleCargarCompanias()]);
    };

    handleInit();

    const botonGuardarAccesoDeshabilitado = computed(() => {
        if (!frmCliente._id) {
            return true;
        }

        if (!frmAccesoCliente.usuario.trim()) {
            return true;
        }

        /*
         * Si todavía no existe acceso,
         * la contraseña sí es obligatoria.
         */
        if (!accesoClienteExiste.value && !frmAccesoCliente.password.trim()) {
            return true;
        }

        return false;
    });

    const handleCargarAccesoCliente = async (clientId) => {
        frmAccesoCliente.usuario = '';
        frmAccesoCliente.password = '';
        frmAccesoCliente.activo = false;

        accesoClienteExiste.value = false;

        if (!clientId) {
            return;
        }

        const res = await store.dispatch('api/apiGetTokenSinCargando', {
            direccion: `/clientes/acceso/${clientId}`
        });

        /*
         * Si no existe acceso todavía,
         * no es realmente un error para la pantalla.
         */
        if (res.estatus === 404) {
            return;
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

        const acceso = res.datos?.acceso ?? null;

        if (!acceso) {
            return;
        }

        accesoClienteExiste.value = true;

        frmAccesoCliente.usuario = acceso.usuario ?? '';

        frmAccesoCliente.password = '';

        frmAccesoCliente.activo = acceso.activo === true;
    };

    const handleGuardarAccesoCliente = async () => {
        if (botonGuardarAccesoDeshabilitado.value) {
            return;
        }

        const payload = {
            client_id: frmCliente._id,
            usuario: frmAccesoCliente.usuario.trim().toLowerCase(),
            password: frmAccesoCliente.password,
            activo: frmAccesoCliente.activo
        };

        const accion = accesoClienteExiste.value ? 'api/apiPutToken' : 'api/apiPostToken';

        const res = await store.dispatch(accion, {
            direccion: '/clientes/acceso',
            datosJson: payload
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

        frmAccesoCliente.password = '';

        await handleCargarAccesoCliente(frmCliente._id);
    };

    const urlAccesoCliente = computed(() => {
        if (!frmCliente._id) {
            return '';
        }

        return `${window.location.origin}/clientes/acceso/${frmCliente._id}`;
    });

    const handleCopiarRutaAcceso = async () => {
        if (!urlAccesoCliente.value) {
            return;
        }

        try {
            await navigator.clipboard.writeText(urlAccesoCliente.value);

            toast.add({
                severity: 'success',
                summary: 'Notificación',
                detail: 'Ruta de acceso copiada.',
                life: 3000
            });
        } catch (error) {
            toast.add({
                severity: 'error',
                summary: 'Notificación',
                detail: 'No fue posible copiar la ruta.',
                life: 3000
            });
        }
    };

    // =========================================================
    // EXPORTAR CLIENTES A EXCEL
    // =========================================================

    const handleExportarExcel = () => {
        if (!tablaClientes.value?.length) {
            toast.add({
                severity: 'warn',
                summary: 'Excel',
                detail: 'No existen clientes para exportar.',
                life: 3000
            });

            return;
        }

        try {
            const datosExcel = tablaClientes.value.map((cliente) => {
                const empresa = companias.value.find((item) => String(item._id) === String(cliente.empresa_facturadora));

                const promotor = promotores.value.find((item) => String(item._id) === String(cliente.promotor));

                const regimen = (catalogoSat.value?.regimen_fiscal ?? []).find((item) => String(item.regimen_fiscal) === String(cliente.regimen_fiscal));

                return {
                    'Tipo Persona': String(cliente.tipo_persona ?? '').toUpperCase(),

                    'R.F.C.': cliente.rfc ?? '',

                    'Razón Social / Nombre': cliente.razon_social_nombre_completo ?? '',

                    Calle: cliente.calle ?? '',

                    'Número Exterior': cliente.numero_ext ?? '',

                    'Número Interior': cliente.numero_int ?? '',

                    Colonia: cliente.colonia ?? '',

                    Población: cliente.poblacion ?? '',

                    Municipio: cliente.municipio ?? '',

                    'Código Postal': cliente.codigo_postal ?? '',

                    País: cliente.pais ?? '',

                    Estado: cliente.estado ?? '',

                    'Correo Electrónico': cliente.correo_electronico ?? '',

                    'Contacto Principal': cliente.numero_contacto_principal ?? '',

                    'Contacto Alterno': cliente.numero_contacto_alterno ?? '',

                    'Régimen Fiscal': regimen ? `${regimen.regimen_fiscal} - ${regimen.descripcion}` : (cliente.regimen_fiscal ?? ''),

                    Promotor: promotor?.nombre_completo ?? '',

                    'Empresa Facturadora': empresa?.razon_social_nombre_completo ?? '',

                    Activo: cliente.activo === true ? 'SI' : 'NO'
                };
            });

            // =====================================================
            // CREAR HOJA
            // =====================================================

            const hoja = XLSX.utils.json_to_sheet(datosExcel);

            // =====================================================
            // ANCHOS DE COLUMNAS
            // =====================================================

            hoja['!cols'] = [
                { wch: 16 }, // Tipo Persona
                { wch: 18 }, // RFC
                { wch: 40 }, // Nombre
                { wch: 30 }, // Calle
                { wch: 15 }, // Numero Ext
                { wch: 15 }, // Numero Int
                { wch: 25 }, // Colonia
                { wch: 25 }, // Poblacion
                { wch: 25 }, // Municipio
                { wch: 14 }, // CP
                { wch: 14 }, // Pais
                { wch: 20 }, // Estado
                { wch: 35 }, // Correo
                { wch: 20 }, // Contacto
                { wch: 20 }, // Alterno
                { wch: 45 }, // Regimen
                { wch: 35 }, // Promotor
                { wch: 40 }, // Empresa
                { wch: 12 } // Activo
            ];

            // =====================================================
            // AUTOFILTRO
            // =====================================================

            hoja['!autofilter'] = {
                ref: `A1:S${datosExcel.length + 1}`
            };

            // =====================================================
            // LIBRO
            // =====================================================

            const libro = XLSX.utils.book_new();

            XLSX.utils.book_append_sheet(libro, hoja, 'Clientes');

            // =====================================================
            // NOMBRE
            // =====================================================

            const fecha = new Date();

            const yyyy = fecha.getFullYear();

            const mm = String(fecha.getMonth() + 1).padStart(2, '0');

            const dd = String(fecha.getDate()).padStart(2, '0');

            const nombreArchivo = `Clientes_${yyyy}-${mm}-${dd}.xlsx`;

            // =====================================================
            // DESCARGAR
            // =====================================================

            XLSX.writeFile(libro, nombreArchivo);

            toast.add({
                severity: 'success',
                summary: 'Excel',
                detail: 'Archivo Excel generado correctamente.',
                life: 3000
            });
        } catch (error) {
            console.error('EXPORTAR CLIENTES:', error);

            toast.add({
                severity: 'error',
                summary: 'Excel',
                detail: 'No fue posible generar el archivo Excel.',
                life: 3000
            });
        }
    };

    return {
        // GENERAL
        mostrarTablaFormulario,
        movimiento,

        tablaClientes,

        frmCliente,

        // FILTRO
        filtros,

        // CATÁLOGOS
        catalogoSat,
        promotores,
        companias,

        estadosFiltrados,
        regimenFiscalFiltrado,

        etiquetaRazonSocial,

        // VALIDACIONES
        rfcValido,
        correoValido,
        codigoPostalValido,
        contactoPrincipalValido,

        botonGuardarDeshabilitado,
        tabCliente,
        guardandoConceptos,
        handleGuardarConceptos,

        // LOGO
        logosClientes, logosOriginales, handleObservarLogo,
        logoArchivo,
        logoPreview,
        logoInput,

        // CONCEPTOS
        empresaProdServ,
        prodServ,
        catProdServ,

        prodServSeleccionados,

        // CIF
        visibleCIF,
        cifArchivo,
        cifPreview,

        // GENERAL
        handleMostrarFormulario,
        handleGuardar,
        handleLimpiarFiltro,

        // LOGO
        handleAbrirLogo,
        handleSeleccionarLogo,

        // CONCEPTOS
        handleCambioEmpresaProdServ,
        handleAgregarProdServ,
        handleEliminarProdServ,
        handleObjetoImpDesc,

        // CIF
        handleMostrarCIF,
        handleCancelarCIF,
        handleSeleccionarCIF,
        handleGuardarCIF,

        // ACCESO CLIENTE
        frmAccesoCliente,
        accesoClienteExiste,
        botonGuardarAccesoDeshabilitado,

        handleCargarAccesoCliente,
        handleGuardarAccesoCliente,
        urlAccesoCliente,
        handleCopiarRutaAcceso,

        handleExportarExcel
    };
};

export default useProceso;
