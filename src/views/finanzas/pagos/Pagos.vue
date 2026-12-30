<script setup>
import VistaRecibo from '../efectivo/recibos/VistaRecibo.vue';
import Encabezado from '../../../components/encabezado/Encabezado.vue';
import usoPagos from './js/proceso';
const {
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
} = usoPagos();
</script>

<template>
    <Encabezado titulo="Pagos" subtitulo="Deudas y abonos en MXN" icono="pi pi-wallet">
        <Button label="Nueva deuda" icon="pi pi-plus" :disabled="cargando || !!error" @click="abrir()" />
    </Encabezado>
    <div class="resumen">
        <div v-for="[titulo, valor, icono] in tarjetas" :key="titulo" class="card">
            <i :class="icono"></i>
            <div>
                {{ titulo }}<strong>{{ valor }}</strong>
            </div>
        </div>
    </div>
    <div class="card">
        <Message v-if="error" severity="error">{{ error }}</Message>
        <div class="filtros">
            <Select v-model="empresa" :options="datos.empresas" optionLabel="nombre" optionValue="id" filter showClear placeholder="Todas las empresas" aria-label="Empresa" />
            <Select v-model="estado" :options="estados" showClear placeholder="Todos los estados" aria-label="Estado" />
            <InputText v-model="buscar" placeholder="Buscar acreedor o concepto" aria-label="Buscar deudas" />
            <Button icon="pi pi-refresh" label="Actualizar" outlined :loading="cargando" @click="cargar" />
        </div>
        <DataTable :value="filas" dataKey="id" :loading="cargando" paginator :rows="10" scrollable size="small">
            <template #empty>No hay deudas para esta consulta.</template>
            <Column header="Acreedor / Empresa"
                ><template #body="{ data }"
                    ><strong>{{ data.acreedor }}</strong
                    ><small>{{ data.empresa_nombre }}</small></template
                ></Column
            >
            <Column field="concepto" header="Concepto" />
            <Column field="vencimiento" header="Vencimiento" sortable
                ><template #body="{ data }"
                    >{{ data.vencimiento ? fecha(data.vencimiento) : 'Sin vencimiento' }}<small v-if="data.recordar && data.saldo"><i class="pi pi-bell"></i> Avisos activos</small></template
                ></Column
            >
            <Column header="Importe"
                ><template #body="{ data }">{{ dinero(data.importe) }}</template></Column
            >
            <Column header="Abonado"
                ><template #body="{ data }">{{ dinero(data.importe - data.saldo) }}</template></Column
            >
            <Column header="Saldo"
                ><template #body="{ data }"
                    ><strong>{{ dinero(data.saldo) }}</strong></template
                ></Column
            >
            <Column header="Estado"
                ><template #body="{ data }"
                    ><Tag :value="data.estado" :severity="data.estado === 'Liquidada' ? 'success' : data.estado === 'Vencida' ? 'danger' : data.estado.startsWith('P') && data.estado !== 'Próxima a vencer' ? 'info' : 'warn'" /></template
            ></Column>
            <Column header="Acciones"
                ><template #body="{ data }"
                    ><div class="acciones">
                        <Button v-if="data.puede_editar" label="Editar" icon="pi pi-pencil" outlined size="small" :disabled="cargando || eliminando || !!error" @click="editarDeuda(data)" />
                        <Button v-if="data.adjunto" icon="pi pi-paperclip" outlined size="small" aria-label="Ver documento" title="Ver documento" :disabled="leyendo" @click="verDocumento(data)" />
                        <Button label="Historial" icon="pi pi-history" size="small" outlined @click="historial(data)" />
                        <Button v-if="data.saldo" label="Abonar" icon="pi pi-plus" size="small" :disabled="!!error" @click="abrir(data)" />
                        <Button
                            v-if="data.puede_eliminar"
                            icon="pi pi-trash"
                            severity="danger"
                            outlined
                            size="small"
                            aria-label="Eliminar deuda"
                            title="Eliminar deuda"
                            :disabled="cargando || eliminando || !!error"
                            @click="pendienteEliminar = data"
                        /></div></template
            ></Column>
        </DataTable>
    </div>
    <Dialog :visible="!!pendienteEliminar" header="Eliminar deuda" modal :closable="!eliminando" :closeOnEscape="!eliminando" :style="{ width: '28rem', maxWidth: '95vw' }" @update:visible="if (!$event && !eliminando) pendienteEliminar = null;">
        <template v-if="pendienteEliminar">
            <strong>{{ pendienteEliminar.acreedor }} · {{ dinero(pendienteEliminar.importe) }}</strong>
            <p>{{ pendienteEliminar.empresa_nombre }} · {{ pendienteEliminar.concepto }}</p>
            <p>Se eliminará la deuda{{ pendienteEliminar.adjunto ? ' y su documento adjunto' : '' }} y se cancelarán sus recordatorios. Esta acción no se puede deshacer.</p>
        </template>
        <template #footer>
            <Button label="Cancelar" outlined :disabled="eliminando" @click="pendienteEliminar = null" />
            <Button label="Eliminar deuda" severity="danger" icon="pi pi-trash" :loading="eliminando" @click="confirmarEliminar" />
        </template>
    </Dialog>
    <Dialog v-model:visible="dialogo" modal :header="deudaEdicion ? 'Editar deuda' : form.recibo_id ? 'Editar abono en efectivo' : actual ? 'Registrar abono' : 'Nueva deuda'" :style="{ width: actual ? '68rem' : '44rem', maxWidth: '95vw' }" :closable="!guardando" :closeOnEscape="!guardando">
        <form class="campos" @submit.prevent="guardar">
            <Message v-if="aviso" class="ancho" severity="error">{{ aviso }}</Message>
            <template v-if="!actual">
                <label
                    ><span>Empresa <span class="obligatorio" aria-hidden="true">*</span></span
                    ><Select v-model="form.empresa" :options="datos.empresas" optionLabel="nombre" optionValue="id" filter placeholder="Selecciona una empresa"
                /></label>
                <label
                    ><span>Acreedor <span class="obligatorio" aria-hidden="true">*</span></span
                    ><InputText v-model.trim="form.acreedor" list="acreedores" maxlength="150" required placeholder="Proveedor o nombre libre"
                /></label>
                <datalist id="acreedores"><option v-for="p in datos.proveedores" :key="p.id" :value="p.nombre" /></datalist>
                <label class="ancho"
                    ><span>Concepto <span class="obligatorio" aria-hidden="true">*</span></span
                    ><InputText v-model.trim="form.concepto" maxlength="250" required
                /></label>
                <label
                    ><span>Fecha de registro <span class="obligatorio" aria-hidden="true">*</span></span
                    ><InputText type="date" v-model="form.fecha" :max="datos.hoy" required
                /></label>
                <label><span>Vencimiento (opcional)</span><InputText type="date" v-model="form.vencimiento" :min="form.fecha" /></label>
            </template>
            <template v-else>
                <div class="ancho">
                    {{ actual.acreedor }} · {{ actual.concepto }}<strong class="saldo">{{ form.recibo_id ? 'Disponible para este abono' : 'Saldo' }} {{ dinero(saldoDisponible) }}</strong>
                </div>
                <label
                    ><span>Fecha del abono <span class="obligatorio" aria-hidden="true">*</span></span
                    ><InputText type="date" v-model="form.fecha" :disabled="bancario" :min="bancario ? undefined : actual.fecha" :max="datos.hoy" required
                /></label>
                <label
                    ><span>Medio de pago <span class="obligatorio" aria-hidden="true">*</span></span
                    ><Select v-model="form.medio" :options="datos.medios.filter((m) => (origenes.bancarios.includes(m) ? origenes.puede_bancario : m !== 'Efectivo' || origenes.puede_efectivo))" :disabled="leyendoOrigen || !!form.recibo_id" @change="cambiarMedio"
                /></label>
                <template v-if="bancario">
                    <label class="ancho"
                        ><span>Cuenta bancaria <span class="obligatorio">*</span></span>
                        <Select v-model="form.cuenta_id" :options="origenes.cuentas" optionLabel="nombre" optionValue="id" placeholder="Selecciona la cuenta de la empresa" filter :disabled="leyendoOrigen" @change="consultarSalidas()" />
                    </label>
                    <small v-if="!origenes.cuentas.length" class="ancho">No hay cuentas activas disponibles para esta empresa.</small>
                    <template v-if="form.cuenta_id">
                        <label>Desde<InputText type="date" v-model="desde" :max="hasta" :disabled="leyendoOrigen" @change="consultarSalidas()" /></label>
                        <label>Hasta<InputText type="date" v-model="hasta" :min="desde" :max="datos.hoy" :disabled="leyendoOrigen" @change="consultarSalidas()" /></label>
                        <div class="ancho salidas">
                            <span>Movimiento de salida <span class="obligatorio">*</span></span>
                            <DataTable
                                :value="salidas"
                                dataKey="id"
                                :loading="leyendoOrigen"
                                size="small"
                                scrollable
                                scrollHeight="16rem"
                                lazy
                                :paginator="totalSalidas > 10"
                                :rows="10"
                                :first="primero"
                                :totalRecords="totalSalidas"
                                @page="consultarSalidas($event.first)"
                            >
                                <template #empty>Sin salidas para este periodo. Revisa las fechas o cambia de cuenta.</template>
                                <Column header="Fecha" style="white-space: nowrap; width: 7rem"
                                    ><template #body="{ data }">{{ fecha(data.fecha) }}</template></Column
                                >
                                <Column header="Movimiento"
                                    ><template #body="{ data }"
                                        >{{ data.beneficiario || data.descripcion }}<small>{{ data.referencia }}</small></template
                                    ></Column
                                >
                                <Column header="Importe" style="white-space: nowrap; width: 9rem"
                                    ><template #body="{ data }">{{ dinero(Math.round(Number(data.importe) * 100)) }}</template></Column
                                >
                                <Column header="Seleccionar" style="width: 10rem"
                                    ><template #body="{ data }">
                                        <small v-if="motivo(data)">{{ motivo(data) }}</small>
                                        <Button v-else type="button" size="small" :outlined="form.movimiento_id !== data.id" :label="form.movimiento_id === data.id ? 'Deseleccionar' : 'Elegir'" :disabled="guardando" @click="elegirSalida(data)" /> </template
                                ></Column>
                            </DataTable>
                        </div>
                    </template>
                </template>
                <template v-if="form.medio === 'Efectivo'">
                    <label class="ancho"
                        ><span>Caja <span class="obligatorio">*</span></span>
                        <Select v-model="form.caja_id" :options="origenes.cajas" optionLabel="nombre" optionValue="id" placeholder="Selecciona una caja" />
                    </label>
                    <label class="ancho">
                        <span>Usuario que recibe el efectivo <span class="obligatorio">*</span></span>
                        <Select v-model="form.receptor_id" :options="datos.receptores" filter optionLabel="nombre" optionValue="id" placeholder="Selecciona al acreedor para enviarle el recibo en la app" />
                    </label>
                    <small class="ancho">{{ origenes.cajas.length ? 'La caja se guarda como referencia. Este abono no descuenta efectivo de la caja.' : 'No hay cajas activas disponibles.' }}</small>
                </template>
                <label>Referencia<InputText v-model.trim="form.referencia" maxlength="150" /></label>
            </template>
            <label
                ><span>Importe en MXN <span class="obligatorio" aria-hidden="true">*</span></span
                ><InputNumber v-model="form.importe" :disabled="bancario" mode="currency" currency="MXN" locale="es-MX" :minFractionDigits="2" :maxFractionDigits="2"
            /></label>
            <Button v-if="actual && !bancario" class="ancho" type="button" outlined label="Usar saldo completo" @click="form.importe = saldoDisponible / 100" />
            <template v-else>
                <label class="avisos"><Checkbox v-model="form.recordar" binary /> Recibir recordatorios</label>
                <template v-if="form.recordar">
                    <label v-if="form.vencimiento"
                        ><span>Días antes de vencer <span class="obligatorio" aria-hidden="true">*</span></span
                        ><InputNumber v-model="form.aviso" :min="0" :max="365"
                    /></label>
                    <label
                        ><span>Repetir cada (días) <span class="obligatorio" aria-hidden="true">*</span></span
                        ><InputNumber v-model="form.frecuencia" :min="0" :max="365"
                    /></label>
                    <small v-if="form.vencimiento" class="ancho">También se avisa el día del vencimiento. Usa 0 en repetición para omitir avisos posteriores.</small>
                    <small v-else class="ancho">Sin vencimiento, los avisos se cuentan desde la fecha de registro hasta liquidar la deuda. Usa 0 para desactivarlos.</small>
                </template>
            </template>
            <div v-if="!actual" class="ancho documento">
                <label for="archivoDeuda">Documento (opcional)</label>
                <div class="adjuntar">
                    <input ref="selector" id="archivoDeuda" hidden type="file" accept=".pdf,.jpg,.jpeg,.png,.gif,.webp" @change="elegirArchivo" />
                    <Button type="button" icon="pi pi-paperclip" :label="archivo || (deudaEdicion?.adjunto && !form.quitar_adjunto) ? 'Cambiar' : 'Adjuntar archivo'" outlined size="small" :disabled="guardando" @click="$refs.selector.click()" />
                    <template v-if="deudaEdicion?.adjunto && !archivo">
                        <Button v-if="!form.quitar_adjunto" type="button" text icon="pi pi-eye" :label="deudaEdicion.adjunto.nombre" @click="verDocumento(deudaEdicion)" />
                        <Button type="button" text :disabled="guardando" :label="form.quitar_adjunto ? 'Conservar documento' : 'Quitar documento'" @click="form.quitar_adjunto = !form.quitar_adjunto" />
                    </template>
                    <template v-if="archivo">
                        <span>{{ archivo.name }}</span>
                        <Button type="button" label="Vista previa" icon="pi pi-eye" size="small" text @click="verDocumento()" />
                        <Button type="button" icon="pi pi-times" severity="danger" aria-label="Quitar documento" text :disabled="guardando" @click="archivo = null" />
                    </template>
                </div>
                <small>PDF, JPG, PNG, GIF o WebP. Hasta 10 MB.</small>
            </div>
            <label v-if="actual" class="ancho">
                <span>Correos <span class="obligatorio" aria-hidden="true">*</span></span>
                <InputText v-model="form.correos" required inputmode="email" autocapitalize="none" :spellcheck="false"
                    placeholder="nombre@empresa.mx, pagos@empresa.mx" :invalid="!!errorCorreos"
                    :aria-invalid="!!errorCorreos" aria-describedby="ayuda-correos" />
                <small id="ayuda-correos" aria-live="polite" :class="{ obligatorio: errorCorreos }">{{ errorCorreos || 'Separa los correos con una coma.' }}</small>
            </label>
            <small class="ancho" v-if="actual && form.medio === 'Efectivo'">Al firmarse el recibo se enviar&aacute; el PDF a los correos indicados.</small>
            <label class="ancho">Observaciones<Textarea v-model="form.notas" rows="2" :maxlength="actual ? 500 : 1000" /></label>
            <div class="acciones ancho">
                <Button type="button" label="Cancelar" outlined :disabled="guardando" @click="dialogo = false" />
                <Button type="submit" :label="deudaEdicion || form.recibo_id ? 'Guardar cambios' : actual ? 'Registrar abono' : 'Guardar deuda'" :loading="guardando" :disabled="(!actual && !form.empresa) || !!faltaOrigen || !!errorCorreos" />
            </div>
        </form>
    </Dialog>
    <Dialog v-model:visible="detalle" modal header="Historial de abonos" :style="{ width: '78rem', maxWidth: '95vw' }" :closable="!consultando" :closeOnEscape="!consultando">
        <div v-if="actual">
            {{ actual.acreedor }} · {{ actual.concepto }} · {{ fecha(actual.fecha) }}<strong class="saldo">Saldo {{ dinero(actual.saldo) }}</strong>
            <p>{{ actual.notas }}</p>
            <Button type="button" icon="pi pi-refresh" label="Actualizar historial" text size="small" :disabled="consultando" @click="historial(actual)" />
        </div>
        <Message v-if="errorDetalle" severity="error">{{ errorDetalle }}</Message>
        <DataTable :value="movimientos" :loading="consultando" scrollable size="small" :paginator="movimientos.length > 10" :rows="10">
            <template #empty>Sin abonos registrados.</template>
            <Column header="Fecha"
                ><template #body="{ data }">{{ fecha(data.fecha) }}</template></Column
            >
            <Column header="Abono"
                ><template #body="{ data }">{{ dinero(data.importe) }}</template></Column
            >
            <Column header="Medio / Origen"
                ><template #body="{ data }"
                    >{{ data.medio }}<small>{{ data.origen_nombre }}</small
                    ><small>{{ data.descripcion }}</small></template
                ></Column
            >
            <Column header="Recibo de efectivo">
                <template #body="{ data }">
                    <template v-if="data.medio === 'Efectivo'">
                        <span v-if="data.recibo">{{ data.recibo.nombre }}<small>{{ data.recibo.estado }}</small>
                            <small v-if="data.recibo.recibido_por">Recibi&oacute;: {{ data.recibo.recibido_por }}</small>
                            <small v-if="data.recibo.correo_estado">Correo: {{ data.recibo.correo_estado }}</small></span>
                        <div v-else>
                            <Select v-model="data.receptor_id" :options="datos.receptores" filter optionLabel="nombre" optionValue="id" placeholder="Usuario del acreedor" />
                            <Button type="button" label="Asignar recibo" size="small" :disabled="consultando || !data.receptor_id" @click="asignarRecibo(data)" />
                        </div>
                    </template>
                </template>
            </Column>
            <Column header="Referencia / Correos">
                <template #body="{ data }">{{ data.referencia }}<small v-for="correo in data.correos" :key="correo">{{ correo }}</small></template>
            </Column> <Column field="usuario" header="Registró" /><Column field="notas" header="Observaciones" />
            <Column header="Acciones">
                <template #body="{ data }">
                    <Button v-if="data.recibo" type="button" icon="pi pi-eye" size="small" :label="data.recibo.estado === 'Firmado' ? 'Ver PDF firmado' : 'Ver recibo'" text :disabled="consultando || leyendo"  @click="verRecibo(data)" />
                    <div v-if="data.medio === 'Efectivo' && data.recibo?.estado === 'Pendiente de firma'" style="display:flex;gap:0.4rem">
                        <Button type="button" size="small" icon="pi pi-pencil" label="Editar" outlined :disabled="consultando" @click="editarAbono(data)" />
                        <Button type="button" size="small" icon="pi pi-trash" label="Quitar" severity="danger" outlined :disabled="consultando" @click="quitarAbono(data)" />
                    </div>
                    <small v-else-if="data.recibo?.estado === 'Firmado'"><i class="pi pi-lock"></i> Firmado</small>
                </template>
            </Column>
        </DataTable>
    </Dialog>
    <Dialog :visible="!!vistaRecibo" modal header="Recibo de pago" :style="{width:'65rem',maxWidth:'95vw'}" maximizable @update:visible="vistaRecibo = ''">
        <VistaRecibo v-if="vistaRecibo" :html="vistaRecibo" />
    </Dialog>
    <Dialog v-model:visible="visor" modal :header="tituloArchivo" :style="{ width: '65rem', maxWidth: '95vw' }" maximizable @hide="limpiarVista">
        <div class="visor-deuda" v-if="urlArchivo">
            <iframe v-if="esPdf" :src="urlArchivo" :title="tituloArchivo"></iframe>
            <img v-else :src="urlArchivo" :alt="tituloArchivo" />
        </div>
        <template #footer><a :href="urlArchivo" :download="tituloArchivo">Descargar documento</a></template>
    </Dialog>
</template>
<style scoped src="./css/estilo.css"></style>
