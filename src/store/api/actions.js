import { conectarSocket, desconectarSocket } from '../../helpers/socket';

const handleLimpiarSesion = () => {
    desconectarSocket();
    localStorage.clear();
};

import {
    apiAltaPublicaForm,
    apiSyncPublicGet,
    apiSyncPublicDownload,
    apiDelete_token,
    apiGet_blob,
    apiGet_blobTokenCliente,
    apiGet_token,
    apiGet_tokenCliente,
    apiPost_blob,
    apiPost_sinToken,
    apiPost_token,
    apiPost_token_file,
    apiPost_token_formdata,
    apiPost_token_sinCargando,
    apiPost_tokenCliente_formdata,
    apiPut_token,
    apiPut_token_formdata,
    apiPut_tokenCliente_formdata
} from '../../helpers/funcionesApi';

export const apiAltaPublica = (_context, { direccion, formData }) => apiAltaPublicaForm(direccion, formData);

export const apiSyncPublicInfo = (_context, { direccion }) => apiSyncPublicGet(direccion);
export const apiSyncPublicFile = (_context, { direccion }) => apiSyncPublicDownload(direccion);
// import { notify } from "@kyvg/vue3-notification";
import router from '../../router/index';
import { consultaCarpeta, destinoAccesoArchivos, destinoPortalArchivos } from '../../helpers/archivosPortal';

const destinoAcceso = () => router.currentRoute.value.meta?.archivos ? destinoAccesoArchivos({ ...router.currentRoute.value.query, enlace: router.currentRoute.value.params.enlace || router.currentRoute.value.query.enlace }, 'sesion') : { name: 'acceso' };
const destinoDenegado = () => router.currentRoute.value.meta?.archivos ? destinoAccesoArchivos({ ...router.currentRoute.value.query, enlace: router.currentRoute.value.params.enlace || router.currentRoute.value.query.enlace }, 'sin_acceso') : { name: 'notfound' };

export const apiPostAcceso = async ({ commit }, { direccion, datosJson, accesoArchivos = false, carpetaDestino = {} }) => {
    commit('visibleCargandoMutation');
    const { estatus, mensaje, datos } = await apiPost_sinToken(direccion, { ...datosJson, sesion_web: true });
    if (estatus === 200) {
        commit('visibleCargandoMutation');

        const { correo_electronico, nombre_completo, token } = datos;
        localStorage.setItem('correo_electronico', correo_electronico);
        localStorage.setItem('nombre_completo', nombre_completo);
        // localStorage.setItem('id_profile', id_profile);
        localStorage.setItem('token', token);
        conectarSocket();

        await router.replace(accesoArchivos ? destinoPortalArchivos(carpetaDestino) : { name: 'bienvenida_principal' });
    } else {
        commit('visibleCargandoMutation');
    }
    return {
        estatus,
        mensaje,
        datos
    };
};

export const apiGetToken = async ({ commit }, { direccion }) => {
    commit('visibleCargandoMutation');
    const { estatus, mensaje, datos } = await apiGet_token(direccion);
    if (estatus === 200) {
        commit('visibleCargandoMutation');
    } else {
        commit('visibleCargandoMutation');
    }
    if (estatus === 401) {
        handleLimpiarSesion();
        router.replace(destinoAcceso());
    }
    if (estatus === 402) {
        handleLimpiarSesion();
        router.replace(destinoAcceso());
    }
    if (estatus === 403) {
        router.replace(destinoDenegado());
    }
    return {
        estatus,
        mensaje,
        datos
    };
};

export const apiPostToken = async ({ commit }, { direccion, datosJson }) => {
    commit('visibleCargandoMutation');
    const { estatus, mensaje, datos } = await apiPost_token(direccion, datosJson);
    if (estatus === 200) {
        commit('visibleCargandoMutation');
    } else {
        commit('visibleCargandoMutation');
    }
    if (estatus === 401) {
        handleLimpiarSesion();
        router.replace(destinoAcceso());
    }
    if (estatus === 402) {
        handleLimpiarSesion();
        router.replace(destinoAcceso());
    }
    if (estatus === 403) {
        router.replace(destinoDenegado());
    }
    return {
        estatus,
        mensaje,
        datos
    };
};

export const apiPutToken = async ({ commit }, { direccion, datosJson }) => {
    commit('visibleCargandoMutation');
    const { estatus, mensaje, datos } = await apiPut_token(direccion, datosJson);
    if (estatus === 200) {
        commit('visibleCargandoMutation');
    } else {
        commit('visibleCargandoMutation');
    }
    if (estatus === 401) {
        handleLimpiarSesion();
        router.replace(destinoAcceso());
    }
    if (estatus === 402) {
        handleLimpiarSesion();
        router.replace(destinoAcceso());
    }
    if (estatus === 403) {
        router.replace(destinoDenegado());
    }
    return {
        estatus,
        mensaje,
        datos
    };
};

export const apiPutTokenFormData = async ({ commit }, { direccion, formData }) => {
    commit('visibleCargandoMutation');
    const { estatus, mensaje } = await apiPut_token_formdata(direccion, formData);
    if (estatus === 200) {
        commit('visibleCargandoMutation');
    } else {
        commit('visibleCargandoMutation');
    }
    if (estatus === 401) {
        handleLimpiarSesion();
        router.replace(destinoAcceso());
    }
    if (estatus === 402) {
        handleLimpiarSesion();
        router.replace(destinoAcceso());
    }
    if (estatus === 403) {
        router.replace(destinoDenegado());
    }
    return {
        estatus,
        mensaje
    };
};

// export const apiPostTokenFormData = async ({ commit }, { direccion, formData }) => {
//     commit('visibleCargandoMutation');
//     const { estatus, mensaje } = await apiPost_token_formdata(direccion, formData);
//     if (estatus === 200) {
//         commit('visibleCargandoMutation');
//     } else {
//         commit('visibleCargandoMutation');
//     }
//     if (estatus === 401) {
//         handleLimpiarSesion();
//         router.replace(destinoAcceso());
//     }
//     if (estatus === 402) {
//         handleLimpiarSesion();
//         router.replace(destinoAcceso());
//     }
//     if (estatus === 403) {
//         router.replace(destinoDenegado());
//     }
//     return {
//         estatus,
//         mensaje
//     };
// };

export const apiPostTokenFormData = async ({ commit }, { direccion, formData }) => {
    commit('visibleCargandoMutation');

    try {
        // ========================================================
        // VALIDAR
        // ========================================================

        if (!(formData instanceof FormData)) {
            throw new Error('apiPostTokenFormData esperaba un FormData.');
        }

        // ========================================================
        // API
        // ========================================================

        const { estatus, mensaje, datos } = await apiPost_token_formdata(direccion, formData);

        console.log('RESPUESTA ACTION FORMDATA:', {
            estatus,
            mensaje,
            datos
        });

        // ========================================================
        // SESION
        // ========================================================

        if (estatus === 401 || estatus === 402) {
            handleLimpiarSesion();

            router.replace(destinoAcceso());
        }

        if (estatus === 403) {
            router.replace({
                name: 'notpagefound'
            });
        }

        // ========================================================
        // RESPUESTA
        //
        // IMPORTANTE:
        // antes aquí se estaba perdiendo "datos".
        // ========================================================

        return {
            estatus: estatus,

            mensaje: mensaje,

            datos: datos ?? {}
        };
    } catch (error) {
        console.error('ERROR apiPostTokenFormData:', error);

        return {
            estatus: 500,

            mensaje: error?.message || 'No fue posible ' + 'realizar la petición.',

            datos: {}
        };
    } finally {
        commit('visibleCargandoMutation');
    }
};

export const apiGetblob = async ({ commit }, { direccion }) => {
    commit('visibleCargandoMutation');
    const { estatus, mensaje, data, datos } = await apiGet_blob(direccion);
    if (estatus === 200) {
        commit('visibleCargandoMutation');
    } else {
        commit('visibleCargandoMutation');
    }
    if (estatus === 401) {
        handleLimpiarSesion();
        router.replace(destinoAcceso());
    }
    if (estatus === 402) {
        handleLimpiarSesion();
        router.replace(destinoAcceso());
    }
    if (estatus === 403) {
        router.replace(destinoDenegado());
    }
    return {
        estatus,
        mensaje,
        datos,
        data
    };
};

export const apiGetblobSinCargando = async ({ commit }, { direccion }) => {
    const { estatus, mensaje, data } = await apiGet_blob(direccion);

    if (estatus === 401 || estatus === 402) {
        handleLimpiarSesion();
        router.replace(destinoAcceso());
    }

    if (estatus === 403) {
        router.replace(destinoDenegado());
    }

    return {
        estatus,
        mensaje,
        data
    };
};

export const apiGetTokenSinCargando = async ({ commit }, { direccion }) => {
    const { estatus, mensaje, datos } = await apiGet_token(direccion);

    if (estatus === 401 || estatus === 402) {
        handleLimpiarSesion();
        router.replace(destinoAcceso());
    }

    if (estatus === 403) {
        router.replace(destinoDenegado());
    }

    return {
        estatus,
        mensaje,
        datos
    };
};

export const apiPostSinToken = async ({ commit }, { direccion, datosJson }) => {
    const { estatus, mensaje, datos } = await apiPost_sinToken(direccion, datosJson);

    return {
        estatus,
        mensaje,
        datos
    };
};

export const apiGetTokenCliente = async ({ commit }, { direccion, clientId }) => {
    commit('visibleCargandoMutation');

    const { estatus, mensaje, datos } = await apiGet_tokenCliente(direccion);

    commit('visibleCargandoMutation');

    if (estatus === 401 || estatus === 402) {
        localStorage.removeItem('token_cliente');

        localStorage.removeItem('client_id');

        localStorage.removeItem('nombre_cliente');

        router.replace({
            name: 'cliente_acceso',

            params: {
                clientId: clientId
            }
        });
    }

    return {
        estatus,
        mensaje,
        datos
    };
};

export const apiGetBlobTokenCliente = async ({ commit }, { direccion, clientId }) => {
    commit('visibleCargandoMutation');

    const { estatus, mensaje, datos } = await apiGet_blobTokenCliente(direccion);

    commit('visibleCargandoMutation');

    if (estatus === 401 || estatus === 402) {
        localStorage.removeItem('token_cliente');

        localStorage.removeItem('client_id');

        localStorage.removeItem('nombre_cliente');

        router.replace({
            name: 'cliente_acceso',

            params: {
                clientId: clientId
            }
        });
    }

    return {
        estatus,
        mensaje,
        datos
    };
};

export const apiPutTokenClienteFormData = async ({ commit }, { direccion, datosFormData, clientId }) => {
    commit('visibleCargandoMutation');

    const { estatus, mensaje, datos } = await apiPut_tokenCliente_formdata(direccion, datosFormData);

    commit('visibleCargandoMutation');

    if (estatus === 401 || estatus === 402) {
        localStorage.removeItem('token_cliente');

        localStorage.removeItem('client_id');

        localStorage.removeItem('nombre_cliente');

        router.replace({
            name: 'cliente_acceso',

            params: {
                clientId: clientId
            }
        });
    }

    return {
        estatus,
        mensaje,
        datos
    };
};

export const apiPostTokenClienteFormData = async ({ commit }, { direccion, formData, clientId }) => {
    commit('visibleCargandoMutation');

    const { estatus, mensaje, datos } = await apiPost_tokenCliente_formdata(direccion, formData);

    commit('visibleCargandoMutation');

    if (estatus === 401 || estatus === 402) {
        localStorage.removeItem('token_cliente');

        localStorage.removeItem('client_id');

        localStorage.removeItem('nombre_cliente');

        router.replace({
            name: 'cliente_acceso',
            params: {
                clientId
            }
        });
    }

    return {
        estatus,
        mensaje,
        datos
    };
};

// ============================================================
// POST TOKEN - ARCHIVO / BLOB
// ============================================================

export const apiPostTokenFile = async ({ commit }, { direccion, datosJson }) => {
    commit('visibleCargandoMutation');

    try {
        const respuesta = await apiPost_token_file(direccion, datosJson);

        const { estatus, mensaje, data, headers } = respuesta;

        // ========================================================
        // SESION
        // ========================================================

        if (estatus === 401 || estatus === 402) {
            handleLimpiarSesion();

            router.replace(destinoAcceso());
        }

        if (estatus === 403) {
            router.replace(destinoDenegado());
        }

        return {
            estatus: estatus,

            mensaje: mensaje,

            data: data,

            headers: headers
        };
    } catch (error) {
        console.error('ERROR apiPostTokenFile:', error);

        return {
            estatus: 500,

            mensaje: error?.message || 'No fue posible generar el archivo.',

            data: null,

            headers: {}
        };
    } finally {
        commit('visibleCargandoMutation');
    }
};

// ==========================================================
// POST CON TOKEN SIN LOADER GLOBAL
//
// Pensado para procesos largos que manejan su propio
// indicador visual dentro del componente.
//
// NO modifica visibleCargandoMutation.
// ==========================================================

export const apiPostTokenSinCargando = async ({ commit }, { direccion, datosJson }) => {
    const tokenPeticion = localStorage.getItem('token');
    try {
        const { estatus, mensaje, datos } = await apiPost_token_sinCargando(direccion, datosJson);

        // ======================================================
        // SESION
        // ======================================================

        if ((estatus === 401 || estatus === 402) && tokenPeticion === localStorage.getItem('token')) {
            handleLimpiarSesion();

            router.replace(destinoAcceso());
        }

        if (estatus === 403 && tokenPeticion === localStorage.getItem('token')) {
            router.replace(destinoDenegado());
        }

        // ======================================================
        // RESPUESTA
        // ======================================================

        return {
            estatus: estatus,

            mensaje: mensaje,

            datos: datos ?? {}
        };
    } catch (error) {
        console.error('ERROR apiPostTokenSinCargando:', error);

        return {
            estatus: 500,

            mensaje: error?.message || 'No fue posible realizar la petición.',

            datos: {}
        };
    }
};

// ============================================================
// POST BLOB
// ============================================================

export const apiPostblob = async ({ commit }, { direccion, datosJson }) => {
    commit('visibleCargandoMutation');

    try {
        const { estatus, mensaje, data, headers } = await apiPost_blob(direccion, datosJson);

        if (estatus === 401 || estatus === 402) {
            handleLimpiarSesion();

            router.replace(destinoAcceso());
        }

        if (estatus === 403) {
            router.replace(destinoDenegado());
        }

        return {
            estatus,
            mensaje,
            data,
            headers
        };
    } finally {
        commit('visibleCargandoMutation');
    }
};

export const apiDeleteToken = async ({ commit }, { direccion, datosJson }) => {
    commit('visibleCargandoMutation');

    try {
        const { estatus, mensaje, datos } = await apiDelete_token(direccion, datosJson);

        if (estatus === 401 || estatus === 402) {
            handleLimpiarSesion();

            router.replace(destinoAcceso());
        }

        if (estatus === 403) {
            router.replace(destinoDenegado());
        }

        return {
            estatus,
            mensaje,
            datos
        };
    } catch (error) {
        console.error('ERROR apiDeleteToken:', error);

        return {
            estatus: 500,
            mensaje: error?.message || 'No fue posible realizar la petición.',
            datos: {}
        };
    } finally {
        commit('visibleCargandoMutation');
    }
};

export const apiCerrarSesionWeb = async () => {
    return apiPost_token_sinCargando('/usuarios/salir', {});
};

// El permiso del chat puede revocarse sin retirar el acceso a la pantalla actual.
export const apiPostChat = async (_context, { direccion, datosJson }) => {
    const resultado = await apiPost_token_sinCargando(direccion, datosJson);
    if (resultado.estatus === 401 || resultado.estatus === 402) {
        handleLimpiarSesion();
        router.replace(destinoAcceso());
    }
    return resultado;
};

// El calendario combina modulos opcionales: un 403 no debe sacar al usuario de su pantalla.
export const apiGetCalendario = async (_context, { direccion }) => {
    const resultado = await apiGet_token(direccion);
    if ([401, 402].includes(resultado.estatus)) {
        handleLimpiarSesion();
        router.replace(destinoAcceso());
    }
    return resultado;
};
