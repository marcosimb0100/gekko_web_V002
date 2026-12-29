<script setup>
defineProps({ html: { type: String, required: true } });
const politica = '<meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; style-src &apos;unsafe-inline&apos;; img-src data:; base-uri &apos;none&apos;; form-action &apos;none&apos;">';
</script>
<template>
    <iframe sandbox="" referrerpolicy="no-referrer" title="Vista previa del recibo" :srcdoc="politica + html" style="width:100%;height:68vh;border:1px solid #d9e3ef;background:white;border-radius:8px"></iframe>
</template>
