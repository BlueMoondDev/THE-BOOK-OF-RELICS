
import { supabase } from '../supabase.js';
import { requireAdmin } from '../auth.js';
import { uploadAsset, getAssetUrl, deleteAsset } from '../storage.js';

// =====================================
// THE BOOK OF RELICS
// Biblioteca multimedia
// =====================================

const user = await requireAdmin();

if (user) initializeAssets();

const assetForm = document.getElementById('asset-form');
const assetList = document.getElementById('asset-list');
const assetMessage = document.getElementById('asset-message');

const assetNameInput = document.getElementById('asset-name');
const assetTypeSelect = document.getElementById('asset-type');
const assetStorySelect = document.getElementById('asset-story');
const assetFileInput = document.getElementById('asset-file');

const assetPreview = document.getElementById('asset-preview');
const assetFilterType = document.getElementById('asset-filter-type');
const assetFilterStory = document.getElementById('asset-filter-story');
const saveAssetButton = document.getElementById('save-asset-button');

let stories = [];
let assets = [];

const style = document.createElement('style');

style.textContent = `
    .asset-gallery {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
        gap: 18px;
        margin-top: 20px;
    }

    .asset-tile {
        min-width: 0;
        overflow: hidden;
        border: 1px solid rgba(198,166,107,.2);
        border-radius: 10px;
        background: #24211e;
    }

    .asset-tile-preview {
        width: 100%;
        aspect-ratio: 1 / 1;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        background: #171716;
    }

    .asset-tile-preview img,
    .asset-tile-preview video {
        width: 100%;
        height: 100%;
        object-fit: cover;
    }

    .asset-tile-preview audio {
        width: 90%;
    }

    .asset-tile-info {
        padding: 12px;
    }

    .asset-tile-info h3 {
        margin: 0 0 5px;
        font-size: .95rem;
        overflow-wrap: anywhere;
    }

    .asset-tile-info p {
        margin: 4px 0;
        font-size: .78rem;
        opacity: .7;
    }

    .asset-tile-actions {
        display: flex;
        gap: 8px;
        padding: 0 12px 12px;
    }

    .asset-tile-actions button {
        flex: 1;
        min-width: 0;
        cursor: pointer;
    }

    .asset-edit-button {
        background: #52677a;
        color: #fff;
        border: 0;
        border-radius: 6px;
        padding: 8px;
    }

    .asset-delete-button {
        background: #713b38;
        color: #fff;
        border: 0;
        border-radius: 6px;
        padding: 8px;
    }

    .asset-empty {
        grid-column: 1 / -1;
        text-align: center;
        padding: 35px;
        opacity: .7;
    }
`;

document.head.appendChild(style);

// =====================================
// INICIALIZACIÓN
// =====================================

async function initializeAssets() {
    await loadStories();
    await loadAssets();
}

function showMessage(message, type = 'success') {
    assetMessage.textContent = message;
    assetMessage.className = `story-message ${type}`;
}

function isExternalUrl(path) {
    return path?.startsWith('http://') ||
           path?.startsWith('https://');
}

async function resolveAssetUrl(path) {
    if (!path) return null;
    if (isExternalUrl(path)) return path;
    return await getAssetUrl(path);
}

function getTypeLabel(type) {
    return {
        image: 'Imagen',
        music: 'Música',
        sound: 'Sonido',
        video: 'Vídeo'
    }[type] || 'Recurso';
}

function getSourceLabel(source) {
    return {
        story_cover: 'Portada de historia',
        chapter_cover: 'Portada de capítulo',
        asset: 'Recurso multimedia'
    }[source] || 'Recurso';
}

// =====================================
// HISTORIAS
// =====================================

async function loadStories() {
    const { data, error } = await supabase
        .from('stories')
        .select('id, title, cover_url, created_at')
        .order('title');

    if (error) {
        console.error(error);
        showMessage('No se pudieron cargar las historias.', 'error');
        return;
    }

    stories = data || [];

    assetStorySelect.innerHTML =
        '<option value="">Selecciona una historia</option>';

    assetFilterStory.innerHTML =
        '<option value="all">Todas las historias</option>';

    stories.forEach(story => {
        const option = document.createElement('option');
        option.value = story.id;
        option.textContent = story.title;
        assetStorySelect.appendChild(option);

        const filterOption = document.createElement('option');
        filterOption.value = story.id;
        filterOption.textContent = story.title;
        assetFilterStory.appendChild(filterOption);
    });
}

// =====================================
// CARGAR BIBLIOTECA
// =====================================

async function loadAssets() {
    assetList.replaceChildren();

    const [
        { data: storedAssets, error: assetsError },
        { data: chapters, error: chaptersError },
        { data: arcs, error: arcsError }
    ] = await Promise.all([
        supabase.from('story_assets').select('*'),
        supabase.from('chapters')
            .select('id, title, cover_url, arc_id, created_at'),
        supabase.from('story_arcs').select('id, story_id')
    ]);

    if (assetsError || chaptersError || arcsError) {
        console.error(assetsError, chaptersError, arcsError);
        showMessage('Error cargando la biblioteca.', 'error');
        return;
    }

    const arcMap = new Map(
        (arcs || []).map(arc => [arc.id, arc])
    );

    assets = [];

    // Recursos normales
    (storedAssets || []).forEach(asset => {
        assets.push({
            ...asset,
            source_kind: 'asset'
        });
    });

    // Portadas de historias
    stories.forEach(story => {
        if (!story.cover_url) return;

        assets.push({
            id: `story-${story.id}`,
            name: story.title,
            asset_type: 'image',
            file_url: story.cover_url,
            story_id: story.id,
            source_kind: 'story_cover'
        });
    });

    // Portadas de capítulos
    (chapters || []).forEach(chapter => {
        if (!chapter.cover_url) return;

        const arc = arcMap.get(chapter.arc_id);

        assets.push({
            id: `chapter-${chapter.id}`,
            name: chapter.title,
            asset_type: 'image',
            file_url: chapter.cover_url,
            story_id: arc?.story_id || null,
            chapter_id: chapter.id,
            source_kind: 'chapter_cover'
        });
    });

    renderAssets();
}

// =====================================
// GALERÍA
// =====================================

async function renderAssets() {
    assetList.replaceChildren();
    assetList.classList.add('asset-gallery');

    const typeFilter = assetFilterType.value;
    const storyFilter = assetFilterStory.value;

    const filtered = assets.filter(asset => {
        const matchesType =
            typeFilter === 'all' ||
            asset.asset_type === typeFilter;

        const matchesStory =
            storyFilter === 'all' ||
            asset.story_id === storyFilter;

        return matchesType && matchesStory;
    });

    if (!filtered.length) {
        const empty = document.createElement('p');
        empty.className = 'asset-empty';
        empty.textContent = 'No hay imágenes ni recursos en esta categoría.';
        assetList.appendChild(empty);
        return;
    }

    for (const asset of filtered) {
        const tile = document.createElement('article');
        tile.className = 'asset-tile';

        const preview = document.createElement('div');
        preview.className = 'asset-tile-preview';

        try {
            const url = await resolveAssetUrl(asset.file_url);

            if (asset.asset_type === 'image') {
                const img = document.createElement('img');
                img.src = url;
                img.alt = asset.name;
                img.loading = 'lazy';
                preview.appendChild(img);

            } else if (asset.asset_type === 'video') {
                const video = document.createElement('video');
                video.src = url;
                video.controls = true;
                preview.appendChild(video);

            } else {
                const audio = document.createElement('audio');
                audio.src = url;
                audio.controls = true;
                preview.appendChild(audio);
            }
        } catch (error) {
            console.error('Error mostrando recurso:', error);
            preview.textContent = 'No se pudo cargar la vista previa';
        }

        const info = document.createElement('div');
        info.className = 'asset-tile-info';

        const title = document.createElement('h3');
        title.textContent = asset.name;

        const type = document.createElement('p');
        type.textContent = getTypeLabel(asset.asset_type);

        const source = document.createElement('p');
        source.textContent = getSourceLabel(asset.source_kind);

        const story = stories.find(s => s.id === asset.story_id);

        const storyName = document.createElement('p');
        storyName.textContent = story?.title || 'Sin historia asociada';

        info.append(title, type, source, storyName);

        const actions = document.createElement('div');
        actions.className = 'asset-tile-actions';

        const editButton = document.createElement('button');
        editButton.className = 'asset-edit-button';
        editButton.textContent = 'Editar';

        editButton.addEventListener('click', () => {
            replaceAsset(asset);
        });

        const deleteButton = document.createElement('button');
        deleteButton.className = 'asset-delete-button';
        deleteButton.textContent = 'Eliminar';

        deleteButton.addEventListener('click', () => {
            removeAsset(asset);
        });

        actions.append(editButton, deleteButton);

        tile.append(preview, info, actions);
        assetList.appendChild(tile);
    }
}

// =====================================
// REEMPLAZAR IMAGEN / RECURSO
// =====================================

async function replaceAsset(asset) {
    const input = document.createElement('input');
    input.type = 'file';

    const acceptedTypes = {
        image: 'image/png,image/jpeg,image/webp,image/gif',
        music: 'audio/mpeg,audio/wav,audio/ogg',
        sound: 'audio/mpeg,audio/wav,audio/ogg',
        video: 'video/mp4,video/webm'
    };

    input.accept = acceptedTypes[asset.asset_type] || '*/*';

    input.addEventListener('change', async () => {
        const file = input.files[0];
        if (!file) return;

        const expected = asset.asset_type;

        const valid =
            (expected === 'image' && file.type.startsWith('image/')) ||
            ((expected === 'music' || expected === 'sound') &&
                file.type.startsWith('audio/')) ||
            (expected === 'video' && file.type.startsWith('video/'));

        if (!valid) {
            showMessage('El archivo no corresponde al tipo del recurso.', 'error');
            return;
        }

        try {
            showMessage('Subiendo nuevo archivo...');

            const folder =
                asset.source_kind === 'story_cover' ? 'stories' :
                asset.source_kind === 'chapter_cover' ? 'chapters' :
                'assets';

            const newPath = await uploadAsset(file, folder);

            let result;

            if (asset.source_kind === 'story_cover') {
                result = await supabase
                    .from('stories')
                    .update({ cover_url: newPath })
                    .eq('id', asset.id.replace('story-', ''));

            } else if (asset.source_kind === 'chapter_cover') {
                result = await supabase
                    .from('chapters')
                    .update({ cover_url: newPath })
                    .eq('id', asset.chapter_id);

            } else {
                result = await supabase
                    .from('story_assets')
                    .update({ file_url: newPath })
                    .eq('id', asset.id);
            }

            if (result.error) {
                await deleteAsset(newPath);
                throw result.error;
            }

            showMessage('Imagen sustituida correctamente.');
            await loadAssets();

        } catch (error) {
            console.error(error);
            showMessage(
                error.message || 'No se pudo sustituir el archivo.',
                'error'
            );
        }
    });

    input.click();
}

// =====================================
// ELIMINAR
// =====================================

async function removeAsset(asset) {
    const confirmed = confirm(
        `¿Quieres eliminar "${asset.name}" de la biblioteca?`
    );

    if (!confirmed) return;

    try {
        let result;

        if (asset.source_kind === 'story_cover') {
            result = await supabase
                .from('stories')
                .update({ cover_url: null })
                .eq('id', asset.id.replace('story-', ''));

        } else if (asset.source_kind === 'chapter_cover') {
            result = await supabase
                .from('chapters')
                .update({ cover_url: null })
                .eq('id', asset.chapter_id);

        } else {
            result = await supabase
                .from('story_assets')
                .delete()
                .eq('id', asset.id);
        }

        if (result.error) throw result.error;

        // Para recursos normales eliminamos también el archivo.
        // Las portadas solo se desvinculan para evitar borrar archivos
        // que pudieran estar siendo utilizados en otro lugar.
        if (
            asset.source_kind === 'asset' &&
            asset.file_url &&
            !isExternalUrl(asset.file_url)
        ) {
            await deleteAsset(asset.file_url);
        }

        showMessage('Recurso eliminado de la biblioteca.');
        await loadAssets();

    } catch (error) {
        console.error(error);
        showMessage(
            error.message || 'No se pudo eliminar el recurso.',
            'error'
        );
    }
}

// =====================================
// SUBIR NUEVO RECURSO
// =====================================

assetForm.addEventListener('submit', async event => {
    event.preventDefault();

    const name = assetNameInput.value.trim();
    const type = assetTypeSelect.value;
    const storyId = assetStorySelect.value;
    const file = assetFileInput.files[0];

    if (!name || !storyId || !file) {
        showMessage('Completa todos los campos.', 'error');
        return;
    }

    const valid =
        (type === 'image' && file.type.startsWith('image/')) ||
        ((type === 'music' || type === 'sound') &&
            file.type.startsWith('audio/')) ||
        (type === 'video' && file.type.startsWith('video/'));

    if (!valid) {
        showMessage('El archivo no corresponde al tipo seleccionado.', 'error');
        return;
    }

    saveAssetButton.disabled = true;
    saveAssetButton.textContent = 'Subiendo...';

    let uploadedPath = null;

    try {
        uploadedPath = await uploadAsset(file, 'assets');

        const { error } = await supabase
            .from('story_assets')
            .insert([{
                story_id: storyId,
                name,
                asset_type: type,
                file_url: uploadedPath
            }]);

        if (error) throw error;

        assetForm.reset();
        assetPreview.replaceChildren();
        assetPreview.style.display = 'none';

        showMessage('Recurso añadido correctamente.');
        await loadAssets();

    } catch (error) {
        console.error(error);

        if (uploadedPath) {
            try {
                await deleteAsset(uploadedPath);
            } catch (cleanupError) {
                console.error(cleanupError);
            }
        }

        showMessage(error.message || 'Error al subir el recurso.', 'error');

    } finally {
        saveAssetButton.disabled = false;
        saveAssetButton.textContent = '+ Subir recurso';
    }
});

// =====================================
// VISTA PREVIA DEL FORMULARIO
// =====================================

assetFileInput.addEventListener('change', () => {
    assetPreview.replaceChildren();

    const file = assetFileInput.files[0];
    if (!file) return;

    const url = URL.createObjectURL(file);
    let media;

    if (file.type.startsWith('image/')) {
        media = document.createElement('img');
        media.alt = 'Vista previa';
        media.style.maxWidth = '100%';

    } else if (file.type.startsWith('video/')) {
        media = document.createElement('video');
        media.controls = true;
        media.style.maxWidth = '100%';

    } else {
        media = document.createElement('audio');
        media.controls = true;
    }

    media.src = url;
    assetPreview.appendChild(media);
    assetPreview.style.display = 'block';
});

// =====================================
// FILTROS
// =====================================

assetFilterType.addEventListener('change', renderAssets);
assetFilterStory.addEventListener('change', renderAssets);
