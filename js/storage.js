
import { supabase } from './supabase.js';

// =====================================
// THE BOOK OF RELICS
// Storage Manager
// =====================================

const BUCKET = 'relics-assets';
const MAX_FILE_SIZE = 50 * 1024 * 1024;

const ALLOWED_TYPES = [
    'image/png',
    'image/jpeg',
    'image/webp',
    'image/gif',
    'audio/mpeg',
    'audio/wav',
    'audio/ogg',
    'video/mp4',
    'video/webm'
];

// Subir un archivo
export async function uploadAsset(file, folder = 'general') {
    if (!file) {
        throw new Error('No se ha seleccionado ningún archivo.');
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
        throw new Error('Este formato de archivo no está permitido.');
    }

    if (file.size > MAX_FILE_SIZE) {
        throw new Error('El archivo supera el límite de 50 MB.');
    }

    const safeFolder = folder.replace(/[^a-zA-Z0-9_-]/g, '_');

    const extension = file.name.includes('.')
        ? file.name.split('.').pop().toLowerCase()
        : 'file';

    const fileName = `${crypto.randomUUID()}.${extension}`;
    const filePath = `${safeFolder}/${fileName}`;

    const { data, error } = await supabase.storage
        .from(BUCKET)
        .upload(filePath, file, {
            cacheControl: '3600',
            upsert: false,
            contentType: file.type
        });

    if (error) {
        throw new Error('Error al subir el archivo: ' + error.message);
    }

    return data.path;
}

// Obtener una URL temporal para visualizar o reproducir el archivo
export async function getAssetUrl(filePath, expiresIn = 3600) {
    if (!filePath) {
        throw new Error('No se ha indicado la ruta del archivo.');
    }

    const { data, error } = await supabase.storage
        .from(BUCKET)
        .createSignedUrl(filePath, expiresIn);

    if (error) {
        throw new Error('Error al obtener el archivo: ' + error.message);
    }

    return data.signedUrl;
}

// Eliminar un archivo
export async function deleteAsset(filePath) {
    if (!filePath) return;

    const { error } = await supabase.storage
        .from(BUCKET)
        .remove([filePath]);

    if (error) {
        throw new Error('Error al eliminar el archivo: ' + error.message);
    }
}
