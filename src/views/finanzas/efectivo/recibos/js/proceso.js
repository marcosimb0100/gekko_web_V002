import { ref, onMounted } from 'vue';
import { useStore } from 'vuex';
import { useToast } from 'primevue/usetoast';

export default function usoRecibos() {
    const direccion = '/finanzas/efectivo/recibos/';
    const store = useStore(), toast = useToast();
    const catalogo = ref({ empresas: [], campos: [] }), empresa = ref(null), modelo = ref({});
    const archivo = ref(null), selector = ref(null), ocupado = ref(false), error = ref('');
    onMounted(async () => {
        try {
            const res = await store.dispatch('api/apiGetTokenSinCargando', { direccion });
            if (res.estatus !== 200) throw new Error(res.mensaje);
            catalogo.value = res.datos;
        } catch (e) { error.value = e.message || 'No se pudieron cargar las empresas.'; }
    });
    async function consultar(accion) {
        if (!empresa.value || ocupado.value) return;
        ocupado.value = true;
        error.value = '';
        try {
            const formData = new FormData();
            formData.append('empresa', empresa.value);
            formData.append('accion', accion);
            if (archivo.value) formData.append('archivo', archivo.value);
            const res = await store.dispatch('api/apiPostTokenFormData', { direccion, formData });
            if (res.estatus !== 200) throw new Error(res.mensaje);
            modelo.value = res.datos;
            if (accion === 'guardar') {
                archivo.value = null;
                selector.value.value = '';
                toast.add({ severity: 'success', summary: res.mensaje, life: 3000 });
            }
        } catch (e) { error.value = e.message || 'No se pudo procesar el HTML.'; }
        finally { ocupado.value = false; }
    }
    function cambiar() {
        selector.value.value = '';
        archivo.value = null;
        modelo.value = {};
        return consultar('consultar');
    }
    function seleccionar(event) {
        archivo.value = event.target.files[0] || null;
        modelo.value = {};
        if (archivo.value?.size > 1048576) { error.value = 'El archivo supera 1 MB.'; return; }
        return consultar('vista');
    }
    function descargar(html, nombre) {
        const enlace = document.createElement('a');
        enlace.href = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
        enlace.download = nombre;
        enlace.click();
        setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
    }
    return { catalogo, empresa, modelo, ocupado, error, selector, archivo, cambiar, seleccionar, descargar, guardar: () => consultar('guardar') };
}
