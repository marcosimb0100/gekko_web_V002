<script setup>
import Encabezado from '../../../../components/encabezado/Encabezado.vue';
import VistaRecibo from './VistaRecibo.vue';
import usoRecibos from './js/proceso';
const { catalogo, empresa, modelo, ocupado, error, archivo, selector, cambiar, seleccionar, guardar, descargar } = usoRecibos();
</script>
<template>
    <Encabezado titulo="Configurar recibo" subtitulo="Plantilla de pagos en efectivo por empresa" icono="pi pi-file-edit" />
    <div class="recibos-grid">
        <section class="card opciones-recibo">
            <label for="empresa-recibo">Empresa</label>
            <Select inputId="empresa-recibo" v-model="empresa" :options="catalogo.empresas" optionLabel="nombre" optionValue="id" filter placeholder="Selecciona una empresa" :disabled="ocupado" @change="cambiar" />
            <Button type="button" icon="pi pi-upload" label="Subir plantilla HTML" :disabled="!empresa || ocupado" @click="selector.click()" />
            <input id="archivo-recibo" ref="selector" hidden type="file" accept=".html,.htm" :disabled="!empresa || ocupado" @change="seleccionar" />
            <small v-if="!empresa">Selecciona una empresa para habilitar la carga.</small>
            <div v-if="archivo" class="archivo-elegido">
                <span>{{ archivo.name }}</span>
                <Button type="button" text label="Descartar" :disabled="ocupado" @click="cambiar" />
            </div>
            <small>HTML en UTF-8 de hasta 1 MB. Usa CSS integrado e im&aacute;genes en base64.</small>
            <Message v-if="error" severity="error">{{ error }}</Message>
            <Button icon="pi pi-save" label="Guardar plantilla" :loading="ocupado" :disabled="!archivo || !modelo.vista || !!error" @click="guardar" />
            <Button label="Descargar ejemplo HTML" icon="pi pi-download" outlined :disabled="!catalogo.ejemplo" @click="descargar(catalogo.ejemplo, 'recibo_efectivo.html')" />
            <Button v-if="modelo.html && !archivo" text label="Descargar plantilla actual" @click="descargar(modelo.html, modelo.nombre)" />
            <strong>Marcadores obligatorios</strong>
            <div class="marcas"><code v-for="campo in catalogo.campos.slice(0,4)" :key="campo">|{{ campo }}!</code></div>
            <strong>Opcionales</strong>
            <div class="marcas"><code v-for="campo in catalogo.campos.slice(4)" :key="campo">|{{ campo }}!</code></div>
            <small>La fecha corresponde al abono. Los recibos ya firmados conservan su formato.</small>
        </section>
        <section class="card">
            <h4>Vista previa con datos de ejemplo</h4>
            <p v-if="modelo.nombre">{{ modelo.nombre }} {{ archivo ? '(sin guardar)' : '' }}</p>
            <VistaRecibo v-if="modelo.vista" :html="modelo.vista" />
            <p v-else>Selecciona una empresa para consultar su plantilla.</p>
        </section>
    </div>
</template>
<style scoped src="./css/estilo.css"></style>
