import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useStore } from 'vuex';
import { useToast } from 'primevue/usetoast';

const base = '/finanzas/pagos/';
const moneda = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
const dinero = (centavos) => moneda.format(centavos / 100);
const fecha = (valor) => valor.split('-').reverse().join('/');
const operacion = () => Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');

export default function usoPagos() {
    const store = useStore();
    const toast = useToast();
    const datos = ref({ empresas: [], proveedores: [], deudas: [], medios: [] });
    const empresa = ref(null),
        estado = ref(null),
        buscar = ref('');
    const cargando = ref(false),
        guardando = ref(false),
        error = ref(''),
        aviso = ref('');
    const dialogo = ref(false),
        detalle = ref(false),
        actual = ref(null),
        form = ref({});
    const movimientos = ref([]),
        consultando = ref(false),
        errorDetalle = ref('');
    const estados = ['Pendiente', 'Parcial', 'Próxima a vencer', 'Vence hoy', 'Vencida', 'Liquidada'];
    const filas = computed(() =>
        datos.value.deudas.filter((d) => (!empresa.value || d.empresa === empresa.value) && (!estado.value || d.estado === estado.value) && (d.acreedor + ' ' + d.concepto).toLowerCase().includes(buscar.value.trim().toLowerCase()))
    );
    const tarjetas = computed(() => {
        const suma = (fn) => dinero(filas.value.reduce((total, d) => total + fn(d), 0));
        return [
            ['Deuda original', suma((d) => d.importe), 'pi pi-file'],
            ['Abonado', suma((d) => d.importe - d.saldo), 'pi pi-check-circle'],
            ['Saldo pendiente', suma((d) => d.saldo), 'pi pi-wallet'],
            ['Saldo vencido', suma((d) => (d.estado === 'Vencida' ? d.saldo : 0)), 'pi pi-clock']
        ];
    });
    async function get(direccion) {
        const res = await store.dispatch('api/apiGetTokenSinCargando', { direccion });
        if (res.estatus !== 200) throw new Error(res.mensaje || 'No se pudo consultar Pagos.');
        return res.datos;
    }
    async function cargar() {
        cargando.value = true;
        error.value = '';
        try {
            datos.value = await get(base);
        } catch (e) {
            error.value = e.message;
        } finally {
            cargando.value = false;
        }
    }
    const archivo = ref(null),
        visor = ref(false),
        urlArchivo = ref(''),
        tituloArchivo = ref(''),
        esPdf = ref(false),
        leyendo = ref(false);
    let vigente = true;
    function limpiarVista() {
        if (urlArchivo.value) URL.revokeObjectURL(urlArchivo.value);
        urlArchivo.value = '';
    }
    onUnmounted(() => {
        vigente = false;
        limpiarVista();
    });
    function elegirArchivo(event) {
        const file = event.target.files[0];
        event.target.value = '';
        if (!file) return;
        aviso.value = '';
        if (!file.size || file.size > 10 * 1024 * 1024 || !/\.(pdf|png|jpe?g|webp|gif)$/i.test(file.name)) {
            aviso.value = 'Elige un PDF o imagen de hasta 10 MB.';
            return;
        }
        archivo.value = file;
    }
    async function verDocumento(deuda = null, reciboId = null) {
        if (leyendo.value) return;
        leyendo.value = true;
        try {
            let blob = archivo.value;
            if (deuda) {
                const direccion = reciboId ? rutaRecibo(deuda, reciboId) + '/pdf' : base + deuda.id + '/documento';
                const res = await store.dispatch('api/apiGetblobSinCargando', { direccion });
                if (res.estatus !== 200 || !(res.data instanceof Blob)) throw new Error('No se pudo abrir el documento.');
                blob = res.data;
            }
            if (!vigente || !blob) return;
            limpiarVista();
            tituloArchivo.value = reciboId ? 'Recibo-' + reciboId + '.pdf' : deuda ? deuda.adjunto.nombre : blob.name;
            esPdf.value = /\.pdf$/i.test(tituloArchivo.value);
            urlArchivo.value = URL.createObjectURL(esPdf.value ? blob.slice(0, blob.size, 'application/pdf') : blob);
            visor.value = true;
        } catch (e) {
            toast.add({ severity: 'error', summary: 'Documento', detail: e.message, life: 4500 });
        } finally {
            leyendo.value = false;
        }
    }
    const origenes = ref({ cuentas: [], cajas: [], bancarios: [] });
    const salidas = ref([]),
        totalSalidas = ref(0),
        primero = ref(0),
        leyendoOrigen = ref(false);
    const desde = ref(''),
        hasta = ref('');
    const bancario = computed(() => !!actual.value && origenes.value.bancarios.includes(form.value.medio));
    const faltaOrigen = computed(() => actual.value && (leyendoOrigen.value || !form.value.medio || (bancario.value && !form.value.movimiento_id) || (form.value.medio === 'Efectivo' && (!form.value.caja_id || !form.value.receptor_id))));
    let consulta = 0;
    function quitarSeleccion() {
        Object.assign(form.value, { movimiento_id: null, importe: null, fecha: datos.value.hoy, referencia: '' });
    }
    function limpiarMovimiento() {
        quitarSeleccion();
        salidas.value = [];
        totalSalidas.value = 0;
        primero.value = 0;
    }
    function cambiarMedio() {
        consulta++;
        leyendoOrigen.value = false;
        aviso.value = '';
        form.value.caja_id = null;
        form.value.receptor_id = null;
        form.value.cuenta_id = null;
        limpiarMovimiento();
    }
    async function cargarOrigen(d) {
        const token = ++consulta;
        origenes.value = { cuentas: [], cajas: [], bancarios: [] };
        leyendoOrigen.value = true;
        hasta.value = datos.value.hoy;
        const inicio = new Date(hasta.value + 'T00:00:00Z');
        inicio.setUTCDate(inicio.getUTCDate() - 365);
        desde.value = inicio.toISOString().slice(0, 10);
        try {
            const opciones = await get(base + d.id + '/opciones');
            if (token !== consulta) return;
            origenes.value = opciones;
            if (form.value.recibo_id) {
                if (!opciones.cajas.some(c => c.id === form.value.caja_id)) form.value.caja_id = null;
                return;
            }
            form.value.medio = opciones.puede_bancario ? 'Banco' : opciones.puede_efectivo ? 'Efectivo' : 'Otro';
        } catch (e) {
            if (token === consulta) aviso.value = e.message;
        } finally {
            if (token === consulta) leyendoOrigen.value = false;
        }
    }
    async function consultarSalidas(inicio = 0) {
        const token = ++consulta;
        limpiarMovimiento();
        aviso.value = '';
        if (!form.value.cuenta_id || !desde.value || !hasta.value) return;
        leyendoOrigen.value = true;
        const query = new URLSearchParams({ cuenta_id: form.value.cuenta_id, desde: desde.value, hasta: hasta.value, pagina: Math.floor(inicio / 10) + 1 });
        try {
            const res = await get(base + actual.value.id + '/opciones?' + query);
            if (token !== consulta) return;
            primero.value = inicio;
            salidas.value = res.movimientos;
            totalSalidas.value = res.total;
        } catch (e) {
            if (token === consulta) aviso.value = e.message;
        } finally {
            if (token === consulta) leyendoOrigen.value = false;
        }
    }
    function motivo(m) {
        if (m.usado) return 'Ya aplicado';
        if (m.fecha > datos.value.hoy) return 'Fecha futura';
        if (Math.round(Number(m.importe) * 100) > actual.value.saldo) return 'Supera el saldo';
        return '';
    }
    function elegirSalida(m) {
        if (guardando.value) return;
        if (form.value.movimiento_id === m.id) {
            aviso.value = '';
            return quitarSeleccion();
        }
        if (motivo(m)) return;
        aviso.value = '';
        Object.assign(form.value, { movimiento_id: m.id, fecha: m.fecha, importe: Number(m.importe), referencia: String(m.referencia || '').slice(0, 150) });
    }
    const deudaEdicion = ref(null);
    function editarDeuda(deuda) {
        if (!deuda.puede_editar || guardando.value) return;
        abrir();
        deudaEdicion.value = deuda;
        const { empresa, acreedor, concepto, fecha, vencimiento, importe, recordar, aviso, frecuencia, notas, version } = deuda;
        form.value = { empresa, acreedor, concepto, fecha, vencimiento: vencimiento || '', importe: importe / 100,
            recordar, aviso, frecuencia, notas, version: version || 0, quitar_adjunto: false };
    }
    function abrir(deuda = null) {
        deudaEdicion.value = null;
        archivo.value = null;
        actual.value = deuda;
        aviso.value = '';
        form.value = {
            fecha: datos.value.hoy,
            importe: null,
            operacion: operacion(),
            notas: '',
            ...(deuda ? { medio: null, referencia: '', correos: '' } : { empresa: empresa.value, acreedor: '', concepto: '', vencimiento: '', recordar: true, aviso: 3, frecuencia: 7 })
        };
        dialogo.value = true;
        if (deuda) cargarOrigen(deuda);
    }
    const saldoDisponible = computed(() => (actual.value?.saldo ?? 0) + (form.value?.importeAnterior ?? 0));
    function editarAbono(pago) {
        if (consultando.value || pago.recibo?.estado !== 'Pendiente de firma') return;
        abrir(actual.value);
        Object.assign(form.value, {
            recibo_id: pago.recibo.id, medio: 'Efectivo', fecha: pago.fecha, importe: pago.importe / 100,
            correos: (pago.correos || []).join(', '), importeAnterior: pago.importe, referencia: pago.referencia, notas: pago.notas, caja_id: pago.caja_id,
            receptor_id: datos.value.receptores.some(u => u.id === pago.recibo.receptor_id) ? pago.recibo.receptor_id : null
        });
    }
    const vistaRecibo = ref('');
    async function verRecibo(pago) {
        errorDetalle.value = '';
        consultando.value = true;
        try {
            const id = pago.recibo.id;
            if (pago.recibo.estado !== 'Firmado') {
                const actualizados = await get(base + encodeURIComponent(actual.value.id) + '/abonos');
                movimientos.value = actualizados.abonos;
                actual.value = { ...actual.value, saldo: actualizados.saldo };
                pago = movimientos.value.find(p => p.recibo?.id === id);
                if (!pago) throw new Error('El abono ha cambiado. Revisa el historial.');
            }
            if (pago.recibo.estado === 'Firmado') {
                await verDocumento(actual.value, id);
                return;
            }
            const res = await get(rutaRecibo(actual.value, id) + '/vista');
            vistaRecibo.value = res.vista;
        } catch (e) { errorDetalle.value = e.message; }
        finally { consultando.value = false; }
    }
    function rutaRecibo(deuda, id) {
        return base + encodeURIComponent(deuda.id) + '/recibos/' + encodeURIComponent(id);
    }
    async function quitarAbono(pago) {
        if (consultando.value || pago.recibo?.estado !== 'Pendiente de firma') return;
        const d = actual.value;
        if (!window.confirm('¿Quitar el abono de ' + dinero(pago.importe) + ' de ' + d.acreedor + '? Se retirará el recibo de la app y el saldo quedará en ' + dinero(d.saldo + pago.importe) + '.')) return;
        consultando.value = true;
        try {
            const res = await store.dispatch('api/apiDeleteToken', { direccion: rutaRecibo(d, pago.recibo.id), datosJson: {} });
            if (res.estatus !== 200) throw new Error(res.mensaje || 'No se pudo quitar el abono.');
            toast.add({ severity: 'success', summary: res.mensaje, life: 3500 });
        } catch (e) {
            toast.add({ severity: 'error', summary: 'Pagos', detail: e.message, life: 5000 });
        } finally {
            await Promise.all([cargar(), historial(d)]);
        }
    }
    const errorCorreos = computed(() => {
        const texto = form.value.correos?.trim();
        if (!actual.value) return '';
        if (!texto) return 'Ingresa al menos un correo válido.';
        const local = /^[a-zA-Z0-9!#$%&'*+\/=?^_{|}~-]+(?:\.[a-zA-Z0-9!#$%&'*+\/=?^_{|}~-]+)*$/;
        const dominio = /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$/;
        const indice = texto.split(',').findIndex(parte => {
            const correo = parte.trim();
            const partes = correo.split('@');
            return correo.length > 254 || partes.length !== 2 || partes[0].length > 64 || !local.test(partes[0]) || !dominio.test(partes[1]);
        });
        return indice < 0 ? '' : 'Revisa el correo ' + (indice + 1) + '. Separa las direcciones con comas.';
    });
    async function guardar() {
        if (guardando.value || faltaOrigen.value || errorCorreos.value) return;
        const d = actual.value;
        const f = form.value;
        const destino = deudaEdicion.value ? base + encodeURIComponent(deudaEdicion.value.id) + '/editar' : base;
        if (!f.importe || f.importe <= 0 || (d && Math.round(f.importe * 100) > saldoDisponible.value)) {
            aviso.value = 'Revisa el importe y el saldo disponible.';
            return;
        }
        guardando.value = true;
        aviso.value = '';
        try {
            let res;
            if (f.recibo_id) {
                const { fecha, importe, referencia, correos, notas, caja_id, receptor_id } = f;
                res = await store.dispatch('api/apiPostToken', {
                    direccion: rutaRecibo(d, f.recibo_id), datosJson: { fecha, importe, referencia, correos, notas, caja_id, receptor_id }
                });
            } else if (!d && archivo.value) {
                const formData = new FormData();
                formData.append('datos', JSON.stringify(f));
                formData.append('documento', archivo.value);
                res = await store.dispatch('api/apiPostTokenFormData', { direccion: destino, formData });
            } else {
                res = await store.dispatch('api/apiPostToken', { direccion: d ? base + d.id + '/abonos' : destino, datosJson: { ...f } });
            }
            if (res.estatus !== 200) throw new Error(res.mensaje || 'No se confirmó el registro. Consulta el historial.');
            dialogo.value = false;
            toast.add({ severity: 'success', summary: res.mensaje, life: 3500 });
            await cargar();
            if (f.recibo_id) await historial(d);
        } catch (e) {
            aviso.value = e.message;
        } finally {
            guardando.value = false;
        }
    }
    async function asignarRecibo(pago) {
        if (consultando.value || !pago.receptor_id) return;
        const receptor = datos.value.receptores.find(u => u.id === pago.receptor_id);
        if (!receptor || !window.confirm('Enviar el recibo de ' + dinero(pago.importe) + ' a ' + receptor.nombre + '? Esta asignacion es definitiva.')) return;
        consultando.value = true;
        errorDetalle.value = '';
        try {
            const res = await store.dispatch('api/apiPostToken', {
                direccion: base + encodeURIComponent(actual.value.id) + '/recibos',
                datosJson: { operacion: pago.operacion, receptor_id: receptor.id }
            });
            if (res.estatus !== 200) throw new Error(res.mensaje || 'No se pudo asignar el recibo.');
            await historial(actual.value);
        } catch (e) {
            errorDetalle.value = e.message;
        } finally {
            consultando.value = false;
        }
    }
    async function historial(d) {
        actual.value = d;
        detalle.value = true;
        movimientos.value = [];
        consultando.value = true;
        errorDetalle.value = '';
        try {
            const res = await get(base + d.id + '/abonos');
            movimientos.value = res.abonos;
            actual.value = { ...d, saldo: res.saldo };
        } catch (e) {
            errorDetalle.value = e.message;
        } finally {
            consultando.value = false;
        }
    }
    const pendienteEliminar = ref(null);
    const eliminando = ref(false);
    async function confirmarEliminar() {
        const deuda = pendienteEliminar.value;
        if (!deuda?.puede_eliminar || eliminando.value) return;
        eliminando.value = true;
        try {
            const res = await store.dispatch('api/apiDeleteToken', { direccion: base + encodeURIComponent(deuda.id), datosJson: {} });
            toast.add({ severity: res.estatus === 200 ? 'success' : 'error', summary: 'Pagos', detail: res.mensaje || 'No se pudo eliminar la deuda.', life: 5000 });
        } catch {
            toast.add({ severity: 'error', summary: 'Pagos', detail: 'No se pudo confirmar la eliminacion. Revisa la lista.', life: 5000 });
        } finally {
            pendienteEliminar.value = null;
            eliminando.value = false;
            await cargar();
        }
    }
    onMounted(cargar);
    return {
        pendienteEliminar,
        eliminando,
        confirmarEliminar,
        origenes,
        bancario,
        faltaOrigen,
        errorCorreos,
        leyendoOrigen,
        desde,
        hasta,
        primero,
        salidas,
        totalSalidas,
        consultarSalidas,
        cambiarMedio,
        elegirSalida,
        motivo,
        archivo,
        visor,
        urlArchivo,
        tituloArchivo,
        esPdf,
        leyendo,
        elegirArchivo,
        verDocumento,
        limpiarVista,
        datos,
        empresa,
        estado,
        buscar,
        cargando,
        guardando,
        error,
        aviso,
        dialogo,
        detalle,
        actual,
        form,
        movimientos,
        consultando,
        errorDetalle,
        estados,
        filas,
        tarjetas,
        dinero,
        fecha,
        abrir, editarDeuda, deudaEdicion,
        guardar,
        historial,
        asignarRecibo,
        vistaRecibo, verRecibo, editarAbono,
        quitarAbono,
        saldoDisponible,
        cargar
    };
}
