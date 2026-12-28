import { apiGet_token } from '../helpers/funcionesApi';
import { consultaCarpeta, destinoAccesoArchivos, RUTA_PERMISO_ARCHIVOS } from '../helpers/archivosPortal';

export default async function permisosArchivos(to) {
    const consulta = { ...to.query, ...(to.params.enlace ? { enlace: to.params.enlace } : {}) };
    if (!localStorage.getItem('token')) return destinoAccesoArchivos(consulta);
    // This is another entrance to the existing kiosk, with the same profile permission.
    localStorage.setItem('rutaActual', RUTA_PERMISO_ARCHIVOS);
    const respuesta = await apiGet_token('/sync/espacios?limite=1&offset=0');
    if (respuesta.estatus === 200) return true;
    if ([401, 402].includes(respuesta.estatus)) return destinoAccesoArchivos(consultaCarpeta(consulta), 'sesion');
    return destinoAccesoArchivos(consulta, respuesta.estatus === 403 ? 'sin_acceso' : 'conexion');
}
