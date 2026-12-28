export const RUTA_PERMISO_ARCHIVOS = '/nube/kiosco';

// Copy only location IDs. A URL never grants permissions or supplies an arbitrary redirect.
export function consultaCarpeta(query = {}) {
    if (typeof query.enlace === 'string' && /^[a-z0-9][a-z0-9-]{0,79}$/.test(query.enlace)) return { enlace: query.enlace };
    const salida = {};
    for (const campo of ['espacio', 'carpeta']) {
        if (typeof query[campo] === 'string' && /^[a-f0-9]{24}$/i.test(query[campo])) salida[campo] = query[campo];
    }
    if (!salida.espacio) delete salida.carpeta;
    if (salida.carpeta && query.limitar === '1') salida.limitar = '1';
    return salida;
}

export function destinoAccesoArchivos(query = {}, motivo) {
    return { name: 'archivos_acceso', query: { ...consultaCarpeta(query), ...(motivo ? { motivo } : {}) } };
}

export function destinoPortalArchivos(query = {}) {
    const destino = consultaCarpeta(query);
    return destino.enlace ? { name: 'archivos_enlace', params: { enlace: destino.enlace } } : { name: 'archivos_portal', query: destino };
}
