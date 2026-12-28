<script setup>
import cargando from './components/cargando/Cargando.vue';
import { watch, onBeforeUnmount } from 'vue';
import { useRoute } from 'vue-router';
import { useStore } from 'vuex';
import { iniciarActividadSesion } from '@/helpers/sesionNavegador';

const route = useRoute();
const store = useStore();
let detenerActividad;
watch(() => route.matched.some((registro) => registro.name === 'app') ||
    (route.meta.archivos === true && route.name !== 'archivos_acceso'), (autenticada) => {
    detenerActividad?.();
    detenerActividad = autenticada ? iniciarActividadSesion(store) : undefined;
}, { immediate: true });
onBeforeUnmount(() => detenerActividad?.());
</script>

<template>
    <cargando></cargando>
    <ConfirmDialog></ConfirmDialog>
    <!-- <Toast /> -->
    <router-view />
</template>

<style scoped></style>
