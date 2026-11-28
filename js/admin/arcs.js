
import { supabase } from '../supabase.js';
import { requireAdmin } from '../auth.js';

// =====================================
// THE BOOK OF RELICS
// Gestión de arcos argumentales
// =====================================

const user = await requireAdmin();

if (user) {
    initializeArcs();
}

// Elementos HTML
const arcList = document.getElementById('arc-list');
const arcMessage = document.getElementById('arc-message');

const arcFormSection = document.getElementById('arc-form-section');
const arcForm = document.getElementById('arc-form');

const newArcButton = document.getElementById('new-arc-button');
const cancelArcButton = document.getElementById('cancel-arc-button');

const arcIdInput = document.getElementById('arc-id');
const arcTitleInput = document.getElementById('arc-title');
const arcStorySelect = document.getElementById('arc-story');
const arcDescriptionInput = document.getElementById('arc-description');
const arcOrderInput = document.getElementById('arc-order');

const arcFormTitle = document.getElementById('arc-form-title');

let stories = [];

// =====================================
// INICIALIZACIÓN
// =====================================

async function initializeArcs() {
    await loadStories();
    await loadArcs();
}

// =====================================
// MENSAJES
// =====================================

function showMessage(message, type = 'success') {
    arcMessage.textContent = message;
    arcMessage.className = `story-message ${type}`;
}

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

    arcStorySelect.innerHTML = '';

    if (stories.length === 0) {
        const option = document.createElement('option');
        option.value = '';
        option.textContent = 'No hay historias registradas';
        arcStorySelect.appendChild(option);

        newArcButton.disabled = true;
        return;
    }

    newArcButton.disabled = false;

    const defaultOption = document.createElement('option');
    defaultOption.value = '';
    defaultOption.textContent = 'Selecciona una historia';
    arcStorySelect.appendChild(defaultOption);

    stories.forEach(story => {
        const option = document.createElement('option');

        option.value = story.id;
        option.textContent = story.title;

        arcStorySelect.appendChild(option);
    });
}

// =====================================
// CARGAR ARCOS
// =====================================

async function loadArcs() {
    arcList.replaceChildren();

    const loading = document.createElement('p');
    loading.className = 'empty-message';
    loading.textContent = 'Consultando los registros...';

    arcList.appendChild(loading);

    const { data, error } = await supabase
        .from('story_arcs')
        .select('*')
        .order('story_id', { ascending: true })
        .order('sort_order', { ascending: true });

    if (error) {
        console.error('Error cargando arcos:', error);

        arcList.replaceChildren();

        const errorMessage = document.createElement('p');
        errorMessage.className = 'empty-message';
        errorMessage.textContent = 'No se pudieron consultar los arcos argumentales.';

        arcList.appendChild(errorMessage);
        return;
    }

    arcList.replaceChildren();

    if (!data || data.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'empty-message';
        empty.textContent = 'Todavía no hay arcos argumentales registrados.';

        arcList.appendChild(empty);
        return;
    }

    data.forEach(arc => {
        const story = stories.find(item => item.id === arc.story_id);

        const card = document.createElement('article');
        card.className = 'story-card';

        const cover = document.createElement('div');
        cover.className = 'story-card-cover';
        cover.textContent = '◈';

        const info = document.createElement('div');
        info.className = 'story-card-info';

        const title = document.createElement('h3');
        title.textContent = arc.title;

        const storyName = document.createElement('p');
        storyName.textContent = `Historia: ${story?.title || 'Historia desconocida'}`;

        const order = document.createElement('p');
        order.textContent = `Orden: ${arc.sort_order}`;

        const description = document.createElement('p');
        description.textContent = arc.description || 'Sin descripción.';

        info.append(title, storyName, order, description);

        const actions = document.createElement('div');
        actions.className = 'story-card-actions';

        const editButton = document.createElement('button');
        editButton.className = 'archive-button secondary';
        editButton.textContent = 'Editar';

        editButton.addEventListener('click', () => {
            editArc(arc);
        });

        const deleteButton = document.createElement('button');
        deleteButton.className = 'archive-button danger';
        deleteButton.textContent = 'Eliminar';

        deleteButton.addEventListener('click', () => {
            deleteArc(arc);
        });

        actions.append(editButton, deleteButton);

        card.append(cover, info, actions);

        arcList.appendChild(card);
    });
}

// =====================================
// MOSTRAR FORMULARIO
// =====================================

function openForm() {
    arcForm.reset();

    arcIdInput.value = '';
    arcOrderInput.value = '1';

    arcFormTitle.textContent = 'Inscribir un arco argumental';

    arcFormSection.hidden = false;
    arcFormSection.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });
}

function closeForm() {
    arcFormSection.hidden = true;
    arcForm.reset();
    arcIdInput.value = '';
}

// =====================================
// EDITAR ARCO
// =====================================

function editArc(arc) {
    arcIdInput.value = arc.id;
    arcTitleInput.value = arc.title;
    arcStorySelect.value = arc.story_id;
    arcDescriptionInput.value = arc.description || '';
    arcOrderInput.value = arc.sort_order ?? 1;

    arcFormTitle.textContent = 'Modificar arco argumental';

    arcFormSection.hidden = false;

    arcFormSection.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });
}

// =====================================
// GUARDAR ARCO
// =====================================

arcForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const arcId = arcIdInput.value;

    const title = arcTitleInput.value.trim();
    const storyId = arcStorySelect.value;
    const description = arcDescriptionInput.value.trim();
    const sortOrder = Number(arcOrderInput.value);

    if (!title || !storyId) {
        showMessage('Completa el título y selecciona una historia.', 'error');
        return;
    }

    if (!Number.isInteger(sortOrder) || sortOrder < 0) {
        showMessage('El orden debe ser un número entero igual o superior a cero.', 'error');
        return;
    }

    const arcData = {
        title,
        story_id: storyId,
        description,
        sort_order: sortOrder
    };

    let result;

    if (arcId) {
        result = await supabase
            .from('story_arcs')
            .update(arcData)
            .eq('id', arcId);
    } else {
        result = await supabase
            .from('story_arcs')
            .insert([arcData]);
    }

    if (result.error) {
        console.error('Error guardando arco:', result.error);
        showMessage('No se pudo guardar el arco argumental.', 'error');
        return;
    }

    closeForm();

    showMessage(
        arcId
            ? 'Arco argumental actualizado correctamente.'
            : 'Nuevo arco argumental registrado correctamente.'
    );

    await loadArcs();
});

// =====================================
// ELIMINAR ARCO
// =====================================

async function deleteArc(arc) {
    const confirmed = confirm(
        `¿Seguro que quieres eliminar "${arc.title}"?\n\n` +
        'También se eliminarán sus capítulos y escenas asociadas.'
    );

    if (!confirmed) return;

    const { error } = await supabase
        .from('story_arcs')
        .delete()
        .eq('id', arc.id);

    if (error) {
        console.error('Error eliminando arco:', error);
        showMessage('No se pudo eliminar el arco argumental.', 'error');
        return;
    }

    showMessage('Arco argumental eliminado correctamente.');

    await loadArcs();
}

// =====================================
// EVENTOS
// =====================================

newArcButton.addEventListener('click', () => {
    if (stories.length === 0) {
        showMessage('Primero debes crear una historia.', 'error');
        return;
    }

    openForm();
});

cancelArcButton.addEventListener('click', closeForm);
