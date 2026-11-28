
import { supabase } from '../supabase.js';
import { requireAdmin } from '../auth.js';
import { uploadAsset, getAssetUrl } from '../storage.js';

// =====================================
// THE BOOK OF RELICS
// STORY MANAGER
// =====================================

const user = await requireAdmin();

// =====================================
// ELEMENTOS DEL DOM
// =====================================

const storyList = document.getElementById('story-list');
const storyMessage = document.getElementById('story-message');
const formSection = document.getElementById('story-form-section');
const storyForm = document.getElementById('story-form');

const newButton = document.getElementById('new-story-button');
const cancelButton = document.getElementById('cancel-story-button');
const saveButton = document.getElementById('save-story-button');

const storyId = document.getElementById('story-id');
const storyTitle = document.getElementById('story-title');
const storyDescription = document.getElementById('story-description');
const storyStatus = document.getElementById('story-status');
const storyCover = document.getElementById('story-cover');
const currentCover = document.getElementById('story-current-cover');
const coverPreview = document.getElementById('story-cover-preview');
const formTitle = document.getElementById('story-form-title');

if (user) {
    loadStories();
}

// =====================================
// RESOLVER PORTADAS
// =====================================

async function resolveCoverUrl(path) {
    if (!path) return null;

    // Compatibilidad con antiguas URL externas
    if (path.startsWith('http://') || path.startsWith('https://')) {
        return path;
    }

    return await getAssetUrl(path);
}

// =====================================
// CARGAR HISTORIAS
// =====================================

async function loadStories() {
    storyList.innerHTML = `
        <p class="empty-message">Consultando los registros...</p>
    `;

    const { data, error } = await supabase
        .from('stories')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Error cargando historias:', error);
        storyList.textContent = 'No se pudieron consultar las historias.';
        return;
    }

    storyList.innerHTML = '';

    if (!data || data.length === 0) {
        storyList.innerHTML = `
            <p class="empty-message">
                Todavía no existen historias en el archivo.
            </p>
        `;
        return;
    }

    for (const story of data) {
        const card = document.createElement('article');
        card.className = 'story-card';

        // Portada
        const cover = document.createElement('div');
        cover.className = 'story-card-cover';

        if (story.cover_url) {
            try {
                const image = document.createElement('img');
                image.src = await resolveCoverUrl(story.cover_url);
                image.alt = `Portada de ${story.title}`;
                image.loading = 'lazy';

                image.addEventListener('error', () => {
                    cover.innerHTML = '✦';
                    cover.classList.add('cover-placeholder');
                });

                cover.appendChild(image);
            } catch (error) {
                console.error('Error mostrando portada:', error);
                cover.textContent = '✦';
                cover.classList.add('cover-placeholder');
            }
        } else {
            cover.textContent = '✦';
            cover.classList.add('cover-placeholder');
        }

        // Información
        const information = document.createElement('div');
        information.className = 'story-card-info';

        const title = document.createElement('h3');
        title.textContent = story.title;

        const description = document.createElement('p');
        description.textContent =
            story.description || 'Esta historia aún no tiene descripción.';

        const status = document.createElement('span');
        status.className = `story-status status-${story.status}`;

        status.textContent = {
            draft: 'Borrador',
            published: 'Publicada',
            archived: 'Archivada'
        }[story.status] || story.status;

        information.append(title, description, status);

        // Acciones
        const actions = document.createElement('div');
        actions.className = 'story-card-actions';

        const editButton = document.createElement('button');
        editButton.className = 'archive-button secondary';
        editButton.textContent = 'Editar';
        editButton.addEventListener('click', () => editStory(story));

        const deleteButton = document.createElement('button');
        deleteButton.className = 'archive-button danger';
        deleteButton.textContent = 'Eliminar';
        deleteButton.addEventListener('click', () => deleteStory(story));

        actions.append(editButton, deleteButton);

        card.append(cover, information, actions);
        storyList.appendChild(card);
    }
}

// =====================================
// PREVISUALIZACIÓN DE PORTADA
// =====================================

storyCover.addEventListener('change', () => {
    const file = storyCover.files[0];

    if (!file) return;

    coverPreview.innerHTML = '';

    const image = document.createElement('img');
    image.alt = 'Previsualización de portada';

    const previewUrl = URL.createObjectURL(file);
    image.src = previewUrl;

    image.onload = () => URL.revokeObjectURL(previewUrl);

    coverPreview.appendChild(image);

    const note = document.createElement('small');
    note.textContent = 'Nueva portada seleccionada. Se subirá al guardar.';
    coverPreview.appendChild(note);
});

// =====================================
// MOSTRAR PORTADA ACTUAL
// =====================================

async function showCurrentCover(path) {
    coverPreview.innerHTML = '';

    if (!path) return;

    try {
        const image = document.createElement('img');
        image.alt = 'Portada actual de la historia';
        image.src = await resolveCoverUrl(path);

        coverPreview.appendChild(image);

        const note = document.createElement('small');
        note.textContent = 'Portada actual. Selecciona otra imagen para sustituirla.';
        coverPreview.appendChild(note);
    } catch (error) {
        console.error('Error cargando portada actual:', error);
        coverPreview.textContent = 'No se pudo cargar la portada actual.';
    }
}

// =====================================
// NUEVA HISTORIA
// =====================================

newButton.addEventListener('click', () => {
    storyForm.reset();

    storyId.value = '';
    currentCover.value = '';
    coverPreview.innerHTML = '';

    formTitle.textContent = 'Inscribir una historia';
    saveButton.textContent = 'Guardar historia';

    formSection.hidden = false;
    formSection.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });
});

// =====================================
// CANCELAR FORMULARIO
// =====================================

cancelButton.addEventListener('click', () => {
    formSection.hidden = true;
    storyForm.reset();

    storyId.value = '';
    currentCover.value = '';
    coverPreview.innerHTML = '';
});

// =====================================
// EDITAR HISTORIA
// =====================================

async function editStory(story) {
    storyForm.reset();

    storyId.value = story.id;
    storyTitle.value = story.title;
    storyDescription.value = story.description || '';
    storyStatus.value = story.status;

    currentCover.value = story.cover_url || '';

    formTitle.textContent = 'Editar historia';
    saveButton.textContent = 'Actualizar historia';

    formSection.hidden = false;

    await showCurrentCover(story.cover_url);

    formSection.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });
}

// =====================================
// GUARDAR HISTORIA
// =====================================

storyForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const id = storyId.value;
    const selectedFile = storyCover.files[0];

    const title = storyTitle.value.trim();

    if (!title) return;

    saveButton.disabled = true;
    saveButton.textContent = 'Guardando...';

    try {
        let coverPath = currentCover.value || null;

        // Subir nueva portada
        if (selectedFile) {
            if (!selectedFile.type.startsWith('image/')) {
                throw new Error('El archivo seleccionado no es una imagen válida.');
            }

            coverPath = await uploadAsset(selectedFile, 'stories');
        }

        const storyData = {
            title,
            description: storyDescription.value.trim() || null,
            cover_url: coverPath,
            status: storyStatus.value
        };

        const { error } = id
            ? await supabase
                .from('stories')
                .update(storyData)
                .eq('id', id)
            : await supabase
                .from('stories')
                .insert([storyData]);

        if (error) {
            throw error;
        }

        showMessage(
            id
                ? 'Historia actualizada correctamente.'
                : 'Historia creada correctamente.',
            'success'
        );

        formSection.hidden = true;
        storyForm.reset();

        storyId.value = '';
        currentCover.value = '';
        coverPreview.innerHTML = '';

        await loadStories();

    } catch (error) {
        console.error('Error guardando historia:', error);
        showMessage('Error al guardar: ' + error.message, 'error');
    } finally {
        saveButton.disabled = false;
        saveButton.textContent = storyId.value
            ? 'Actualizar historia'
            : 'Guardar historia';
    }
});

// =====================================
// ELIMINAR HISTORIA
// =====================================

async function deleteStory(story) {
    const confirmed = confirm(
        `¿Estás seguro de eliminar "${story.title}"?\n\n` +
        'También se eliminarán sus arcos, capítulos, escenas y bloques asociados. Esta acción no se puede deshacer.'
    );

    if (!confirmed) return;

    const { error } = await supabase
        .from('stories')
        .delete()
        .eq('id', story.id);

    if (error) {
        console.error('Error eliminando historia:', error);
        showMessage('Error al eliminar: ' + error.message, 'error');
        return;
    }

    showMessage('Historia eliminada del archivo.', 'success');

    await loadStories();
}

// =====================================
// MENSAJES
// =====================================

function showMessage(message, type = 'success') {
    storyMessage.textContent = message;
    storyMessage.className = `story-message ${type}`;
}
