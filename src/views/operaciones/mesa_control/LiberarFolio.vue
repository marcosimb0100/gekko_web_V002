<template>
    <Button label="Liberar folio" icon="pi pi-lock-open" severity="warn" outlined @click="abrir" />
    <Dialog v-model:visible="visible" modal header="Liberar folio" :closable="!ocupado" :closeOnEscape="!ocupado" :style="{ width: '43rem', maxWidth: '95vw' }">
        <section class="liberar">
            <Message v-if="error" severity="error" :closable="false">{{ error }}</Message>
            <template v-if="!seleccion">
                <div class="fila">
                    <span>Bloqueos actuales de todas las empresas, sin filtro de fechas.</span>
                    <Button icon="pi pi-refresh" label="Actualizar" text :loading="ocupado" @click="consultar" />
                </div>
                <p v-if="!ocupado && !error && !bloqueos.length">No hay folios bloqueados.</p>
                <article v-for="fila in bloqueos" :key="fila.intento_id">
                    <div class="fila">
                        <strong>{{ fila.empresa }} · {{ fila.serie }}{{ fila.serie ? '-' : '' }}{{ fila.folio }}</strong>
                        <Button label="Revisar" outlined :disabled="ocupado || !!fila.impedimento" @click="seleccion = fila" />
                    </div>
                    <span>{{ descripcion(fila) }}</span>
                    <small>{{ fila.estado === 'entregado' ? 'XML entregado sin respuesta' : fila.estado }} · {{ fila.inicio ? new Date(fila.inicio).toLocaleString('es-MX') : '' }}</small>
                    <small v-if="fila.mensaje">{{ fila.mensaje }}</small>
                    <Message v-if="fila.impedimento" severity="warn" :closable="false">{{ fila.impedimento }}</Message>
                </article>
            </template>
            <template v-else>
                <strong>{{ seleccion.empresa }} · {{ seleccion.serie }}{{ seleccion.serie ? '-' : '' }}{{ seleccion.folio }}</strong>
                <span>{{ descripcion(seleccion) }}</span>
                <small>Solicitud {{ seleccion.solicitud_id }}</small>
                <Message severity="warn" :closable="false">La solicitud pasará a Error de timbrado y el número quedará disponible para la siguiente. Si ya existe un UUID o el SDK sigue procesando, cancela esta operación.</Message>
                <label for="referenciaPac">Referencia de la revisión en el PAC <b>*</b></label>
                <Textarea id="referenciaPac" v-model="referencia" rows="3" maxlength="500" :disabled="ocupado" placeholder="Anota la hora, el resultado de la consulta o el rechazo fiscal." />
                <label class="confirmacion"><Checkbox v-model="confirmado" binary :disabled="ocupado" /> Confirmo que el SDK terminó y verifiqué en el PAC que este comprobante no se timbró.</label>
                <div class="fila">
                    <Button label="Volver" text :disabled="ocupado" @click="consultar" />
                    <Button severity="danger" icon="pi pi-lock-open" label="Liberar folio" :loading="ocupado" :disabled="ocupado || !confirmado || !referencia.trim()" @click="liberar" />
                </div>
            </template>
        </section>
    </Dialog>
</template>
<script setup>
import useLiberarFolio from './js/liberarFolio';
const emit = defineEmits(['liberado']);
const { visible, ocupado, error, seleccion, bloqueos, referencia, confirmado, abrir, consultar, liberar, descripcion } = useLiberarFolio(emit);
</script>
<style scoped src="./css/liberarFolio.css"></style>
