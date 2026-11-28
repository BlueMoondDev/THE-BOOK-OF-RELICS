
import { supabase } from '../supabase.js';
import { requireAdmin } from '../auth.js';
import { uploadAsset, getAssetUrl } from '../storage.js';

// =====================================
// THE BOOK OF RELICS
// Gestión de capítulos
// =====================================

const user = await requireAdmin();

if (user) {
    initializeChapters();
}

// Elementos HTML
const chapterList = document.getElementById('chapter-list');
const chapterMessage = document.getElementById('chapter-message');

const chapterFormSection = document.getElementById('chapter-form-section');
const chapterForm = document.getElementById('chapter-form');

const newChapterButton = document.getElementById('new-chapter-button');
const cancelChapterButton = document.getElementById('cancel-chapter-button');

const chapterIdInput = document.getElementById('chapter-id');
const chapterStorySelect = document.getElementById('chapter-story');
const chapterArcSelect = document.getElementById('chapter-arc');
const chapterTitleInput = document.getElementById('chapter-title');
const chapterStatusSelect = document.getElementById('chapter-status');
const chapterDescriptionInput = document.getElementById('chapter-description');
const chapterCoverInput = document.getElementById('chapter-cover');
const chapterCurrentCoverInput = document.getElementById('chapter-current-cover');
const chapterCoverPreview = document.getElementById('chapter-cover-preview');
const chapterCoverPreviewImage = document.getElementById('chapter-cover-preview-image');
const chapterOrderInput = document.getElementById('chapter-order');
const saveChapterButton = document.getElementById('save-chapter-button');

const chapterFormTitle = document.getElementById('chapter-form-title');

let stories = [];
let arcs = [];

// =====================================
// INICIALIZACIÓN
// =====================================

async function initializeChapters() {
    await loadStories();
    await loadChapters();
}

// =====================================
// MENSAJES
// =====================================

function showMessage(message, type = 'success') {
    chapterMessage.textContent = message;
    chapterMessage.className = `story-message ${type}`;
}

// =====================================
// PORTADAS
// =====================================

function hideCoverPreview() {
    chapterCoverPreview.style.display = 'none';
    chapterCoverPreviewImage.src = '';
}

function showCoverPreview(url) {
    if (!url) {
        hideCoverPreview();
        return;
    }

    chapterCoverPreviewImage.src = url;
    chapterCoverPreview.style.display = 'block';
}

async function resolveCoverUrl(path) {
    if (!path) return null;

    // Compatibilidad con antiguas URLs externas
    if (path.startsWith('http://') || path.startsWith('https://')) {
        return path;
    }

    try {
        return await getAssetUrl(path);
    } catch (error) {
        console.error('Error obteniendo portada:', error);
        return null;
    }
}

// Vista previa al seleccionar una imagen
chapterCoverInput.addEventListener('change', () => {
    const file = chapterCoverInput.files[0];

    if (!file) return;

    const previewUrl = URL.createObjectURL(file);

    showCoverPreview(previewUrl);

    chapterCoverPreviewImage.onload = () => {
        URL.revokeObjectURL(previewUrl);
    };
});

// =====================================
// CARGAR HISTORIAS
// =====================================

async function loadStories() {
    const { data, error } = await supabase
        .from('stories')
        .select('id, title')
        .order('title', { ascending: true });

    if (error) {
        console.error('Error cargando historias:', error);
        showMessage('No se pudieron cargar las historias.', 'error');
        return;
    }

    stories = data || [];

    chapterStorySelect.innerHTML = '';

    const defaultOption = document.createElement('option');
    defaultOption.value = '';
    defaultOption.textContent = 'Selecciona una historia';

    chapterStorySelect.appendChild(defaultOption);

    stories.forEach(story => {
        const option = document.createElement('option');
        option.value = story.id;
        option.textContent = story.title;

        chapterStorySelect.appendChild(option);
    });

    newChapterButton.disabled = stories.length === 0;
}

// =====================================
// CARGAR ARCOS DE UNA HISTORIA
// =====================================

async function loadArcsForStory(storyId, selectedArcId = '') {
    chapterArcSelect.innerHTML = '';

    const defaultOption = document.createElement('option');
    defaultOption.value = '';

    if (!storyId) {
        defaultOption.textContent = 'Selecciona primero una historia';
        chapterArcSelect.appendChild(defaultOption);
        chapterArcSelect.disabled = true;
        arcs = [];
        return;
    }

    defaultOption.textContent = 'Cargando arcos...';
    chapterArcSelect.appendChild(defaultOption);
    chapterArcSelect.disabled = true;

    const { data, error } = await supabase
        .from('story_arcs')
        .select('id, title, sort_order')
        .eq('story_id', storyId)
        .order('sort_order', { ascending: true });

    if (error) {
        console.error('Error cargando arcos:', error);

        chapterArcSelect.innerHTML = '';
        chapterArcSelect.disabled = true;

        showMessage('No se pudieron cargar los arcos argumentales.', 'error');
        return;
    }

    arcs = data || [];

    chapterArcSelect.innerHTML = '';

    const placeholder = document.createElement('option');
    placeholder.value = '';

    if (arcs.length === 0) {
        placeholder.textContent = 'Esta historia todavía no tiene arcos';
        chapterArcSelect.appendChild(placeholder);
        chapterArcSelect.disabled = true;
        return;
    }

    placeholder.textContent = 'Selecciona un arco argumental';
    chapterArcSelect.appendChild(placeholder);

    arcs.forEach(arc => {
        const option = document.createElement('option');

        option.value = arc.id;
        option.textContent = arc.title;

        chapterArcSelect.appendChild(option);
    });

    chapterArcSelect.disabled = false;

    if (selectedArcId) {
        chapterArcSelect.value = selectedArcId;
    }
}

// =====================================
// EVENTO: CAMBIAR HISTORIA
// =====================================

chapterStorySelect.addEventListener('change', async () => {
    await loadArcsForStory(chapterStorySelect.value);
});

// =====================================
// CARGAR CAPÍTULOS
// =====================================

async function loadChapters() {
    chapterList.replaceChildren();

    const loading = document.createElement('p');
    loading.className = 'empty-message';
    loading.textContent = 'Consultando los registros...';

    chapterList.appendChild(loading);

    const { data, error } = await supabase
        .from('chapters')
        .select('*')
        .order('arc_id', { ascending: true })
        .order('sort_order', { ascending: true });

    if (error) {
        console.error('Error cargando capítulos:', error);

        chapterList.replaceChildren();

        const errorMessage = document.createElement('p');
        errorMessage.className = 'empty-message';
        errorMessage.textContent = 'No se pudieron consultar los capítulos.';

        chapterList.appendChild(errorMessage);
        return;
    }

    chapterList.replaceChildren();

    if (!data || data.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'empty-message';
        empty.textContent = 'Todavía no hay capítulos registrados.';

        chapterList.appendChild(empty);
        return;
    }

    // Recuperar los arcos asociados
    const arcIds = [...new Set(data.map(chapter => chapter.arc_id))];

    const { data: arcData, error: arcError } = await supabase
        .from('story_arcs')
        .select('id, title, story_id')
        .in('id', arcIds);

    if (arcError) {
        console.error('Error consultando los arcos:', arcError);
        showMessage('No se pudieron consultar los arcos asociados.', 'error');
        return;
    }

    const arcMap = new Map(
        (arcData || []).map(arc => [arc.id, arc])
    );

    for (const chapter of data) {
        const arc = arcMap.get(chapter.arc_id);
        const story = stories.find(item => item.id === arc?.story_id);

        const card = document.createElement('article');
        card.className = 'story-card';

        const cover = document.createElement('div');
        cover.className = 'story-card-cover';

        if (chapter.cover_url) {
            const imageUrl = await resolveCoverUrl(chapter.cover_url);

            if (imageUrl) {
                const image = document.createElement('img');
                image.src = imageUrl;
                image.alt = `Portada de ${chapter.title}`;
                image.loading = 'lazy';

                cover.appendChild(image);
            } else {
                cover.textContent = '▧';
            }
        } else {
            cover.textContent = '▧';
        }

        const info = document.createElement('div');
        info.className = 'story-card-info';

        const title = document.createElement('h3');
        title.textContent = chapter.title;

        const storyName = document.createElement('p');
        storyName.textContent = `Historia: ${story?.title || 'Desconocida'}`;

        const arcName = document.createElement('p');
        arcName.textContent = `Arco: ${arc?.title || 'Desconocido'}`;

        const order = document.createElement('p');
        order.textContent = `Orden: ${chapter.sort_order}`;

        const description = document.createElement('p');
        description.textContent = chapter.description || 'Sin descripción.';

        const status = document.createElement('span');
        status.className = `story-status status-${chapter.status}`;

        status.textContent =
            chapter.status === 'published'
                ? 'Publicado'
                : 'Borrador';

        info.append(
            title,
            storyName,
            arcName,
            order,
            description,
            status
        );

        const actions = document.createElement('div');
        actions.className = 'story-card-actions';

        const editButton = document.createElement('button');
        editButton.className = 'archive-button secondary';
        editButton.textContent = 'Editar';

        editButton.addEventListener('click', () => {
            editChapter(chapter);
        });

        const deleteButton = document.createElement('button');
        deleteButton.className = 'archive-button danger';
        deleteButton.textContent = 'Eliminar';

        deleteButton.addEventListener('click', () => {
            deleteChapter(chapter);
        });

        actions.append(editButton, deleteButton);

        card.append(cover, info, actions);

        chapterList.appendChild(card);
    }
}

// =====================================
// ABRIR FORMULARIO
// =====================================

function openForm() {
    chapterForm.reset();

    chapterIdInput.value = '';
    chapterCurrentCoverInput.value = '';
    chapterOrderInput.value = '1';

    hideCoverPreview();

    chapterFormTitle.textContent = 'Inscribir un capítulo';
    saveChapterButton.textContent = 'Guardar capítulo';

    chapterArcSelect.innerHTML =
        '<option value="">Selecciona primero una historia</option>';

    chapterArcSelect.disabled = true;

    chapterFormSection.hidden = false;

    chapterFormSection.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });
}

// =====================================
// CERRAR FORMULARIO
// =====================================

function closeForm() {
    chapterFormSection.hidden = true;
    chapterForm.reset();

    chapterIdInput.value = '';
    chapterCurrentCoverInput.value = '';

    chapterArcSelect.disabled = true;

    hideCoverPreview();

    saveChapterButton.disabled = false;
    saveChapterButton.textContent = 'Guardar capítulo';
}

// =====================================
// EDITAR CAPÍTULO
// =====================================

async function editChapter(chapter) {
    chapterIdInput.value = chapter.id;

    chapterTitleInput.value = chapter.title;
    chapterStatusSelect.value = chapter.status;
    chapterDescriptionInput.value = chapter.description || '';
    chapterOrderInput.value = chapter.sort_order ?? 1;

    // Conservar la portada actual
    chapterCurrentCoverInput.value = chapter.cover_url || '';

    chapterCoverInput.value = '';
    hideCoverPreview();

    if (chapter.cover_url) {
        const imageUrl = await resolveCoverUrl(chapter.cover_url);

        if (imageUrl) {
            showCoverPreview(imageUrl);
        }
    }

    const { data: arc, error } = await supabase
        .from('story_arcs')
        .select('id, story_id')
        .eq('id', chapter.arc_id)
        .single();

    if (error) {
        console.error('Error recuperando el arco:', error);
        showMessage('No se pudo recuperar el arco del capítulo.', 'error');
        return;
    }

    chapterStorySelect.value = arc.story_id;

    await loadArcsForStory(arc.story_id, chapter.arc_id);

    chapterFormTitle.textContent = 'Modificar capítulo';
    saveChapterButton.textContent = 'Actualizar capítulo';

    chapterFormSection.hidden = false;

    chapterFormSection.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });
}

// =====================================
// GUARDAR CAPÍTULO
// =====================================

chapterForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const chapterId = chapterIdInput.value;

    const title = chapterTitleInput.value.trim();
    const arcId = chapterArcSelect.value;
    const description = chapterDescriptionInput.value.trim();
    const status = chapterStatusSelect.value;
    const sortOrder = Number(chapterOrderInput.value);

    const selectedFile = chapterCoverInput.files[0];

    if (!title || !arcId) {
        showMessage('Completa el título y selecciona un arco.', 'error');
        return;
    }

    if (!Number.isInteger(sortOrder) || sortOrder < 0) {
        showMessage('El orden debe ser un número entero igual o superior a cero.', 'error');
        return;
    }

    saveChapterButton.disabled = true;
    saveChapterButton.textContent = 'Guardando...';

    try {
        // Mantener la portada anterior si no se selecciona otra
        let coverPath = chapterCurrentCoverInput.value || null;

        // Subir nueva portada si se ha seleccionado un archivo
        if (selectedFile) {
            coverPath = await uploadAsset(selectedFile, 'chapters');
        }

        const chapterData = {
            arc_id: arcId,
            title,
            description,
            cover_url: coverPath,
            status,
            sort_order: sortOrder
        };

        let result;

        if (chapterId) {
            result = await supabase
                .from('chapters')
                .update(chapterData)
                .eq('id', chapterId);
        } else {
            result = await supabase
                .from('chapters')
                .insert([chapterData]);
        }

        if (result.error) {
            throw result.error;
        }

        closeForm();

        showMessage(
            chapterId
                ? 'Capítulo actualizado correctamente.'
                : 'Nuevo capítulo registrado correctamente.'
        );

        await loadChapters();

    } catch (error) {
        console.error('Error guardando capítulo:', error);

        showMessage(
            error.message || 'No se pudo guardar el capítulo.',
            'error'
        );

    } finally {
        saveChapterButton.disabled = false;

        saveChapterButton.textContent =
            chapterIdInput.value
                ? 'Actualizar capítulo'
                : 'Guardar capítulo';
    }
});

// =====================================
// ELIMINAR CAPÍTULO
// =====================================

async function deleteChapter(chapter) {
    const confirmed = confirm(
        `¿Seguro que quieres eliminar "${chapter.title}"?\n\n` +
        'También se eliminarán las escenas y bloques narrativos asociados.'
    );

    if (!confirmed) return;

    const { error } = await supabase
        .from('chapters')
        .delete()
        .eq('id', chapter.id);

    if (error) {
        console.error('Error eliminando capítulo:', error);
        showMessage('No se pudo eliminar el capítulo.', 'error');
        return;
    }

    showMessage('Capítulo eliminado correctamente.');

    await loadChapters();
}

// =====================================
// EVENTOS
// =====================================

newChapterButton.addEventListener('click', () => {
    openForm();
});

cancelChapterButton.addEventListener('click', closeForm);
