import { ref } from 'vue';
import { useStore } from 'vuex';
import { useToast } from 'primevue/usetoast';

export default function useLiberarFolio(emit) {
    const store = useStore(), toast = useToast();
    const visible = ref(false), ocupado = ref(false), error = ref('');
    const seleccion = ref(null), bloqueos = ref([]), referencia = ref(''), confirmado = ref(false);
    function descripcion(fila) {
        const tipo = fila.tipo === 'factura' ? 'Factura' : 'Complemento de pago';
        return fila.importe == null ? tipo : tipo + ' · ' + Number(fila.importe).toLocaleString('es-MX', { minimumFractionDigits: 2 });
    }
    async function consultar() {
        if (ocupado.value) return;
        ocupado.value = true;
        error.value = referencia.value = '';
        seleccionadoNuevo();
        bloqueos.value = [];
        try {
            const res = await store.dispatch('api/apiGetTokenSinCargando', { direccion: '/postproceso_cfdi/bloqueos' });
            if (res?.estatus !== 200) throw new Error(res?.mensaje || 'No se pudieron consultar los bloqueos.');
            bloqueos.value = res.datos.bloqueos;
        } catch (e) { error.value = e.message; }
        finally { ocupado.value = false; }
    }
    function seleccionadoNuevo() {
        seleccion.value = null;
        confirmado.value = false;
    }
    function abrir() {
        visible.value = true;
        consultar();
    }
    async function liberar() {
        if (!seleccion.value || ocupado.value || !confirmado.value || !referencia.value.trim()) return;
        ocupado.value = true;
        error.value = '';
        try {
            const { company_id, solicitud_id, intento_id, estado, tipo, folio, serie } = seleccion.value;
            const res = await store.dispatch('api/apiPostToken', {
                direccion: '/postproceso_cfdi/liberar_folio',
                datosJson: { company_id, solicitud_id, intento_id, estado, tipo, folio, serie, confirmado: true, referencia: referencia.value.trim() }
            });
            if (res?.estatus !== 200) throw new Error(res?.mensaje || 'No se pudo confirmar la operación. Actualiza la lista.');
            visible.value = false;
            toast.add({ severity: 'success', summary: 'Folio liberado', detail: res.mensaje, life: 5000 });
            emit('liberado');
        } catch (e) {
            error.value = e.message;
            confirmado.value = false;
        } finally { ocupado.value = false; }
    }
    return { visible, ocupado, error, seleccion, bloqueos, referencia, confirmado, abrir, consultar, liberar, descripcion };
}
