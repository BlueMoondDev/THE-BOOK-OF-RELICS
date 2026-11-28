
import { supabase } from '../supabase.js';
import { requireAdmin } from '../auth.js';
import {
    uploadAsset,
    getAssetUrl,
    deleteAsset
} from '../storage.js';

// =============================================
// THE BOOK OF RELICS
// CHARACTER STUDIO
// =============================================

const user = await requireAdmin();

// =============================================
// DOM
// =============================================

const $ = id => document.getElementById(id);

const characterList = $('character-list');
const characterWelcome = $('character-welcome');
const characterWorkspace = $('character-workspace');
const characterMessage = $('character-message');

const characterFormSection = $('character-form-section');
const characterForm = $('character-form');
const characterId = $('character-id');
const characterName = $('character-name');
const characterStories = $('character-stories');
const characterDescription = $('character-description');
const characterPortrait = $('character-portrait');
const characterCurrentPortrait = $('character-current-portrait');
const characterPreview = $('character-upload-preview');

const appearanceList = $('appearance-list');
const appearanceForm = $('appearance-form');
const appearanceId = $('appearance-id');
const appearanceName = $('appearance-name');
const appearanceDescription = $('appearance-description');
const appearanceImage = $('appearance-image');
const appearanceCurrentImage = $('appearance-current-image');
const appearancePreview = $('appearance-image-preview');

const expressionList = $('expression-list');
const expressionForm = $('expression-form');
const expressionId = $('expression-id');
const expressionName = $('expression-name');
const expressionImage = $('expression-image');
const expressionCurrentImage = $('expression-current-image');
const expressionPreview = $('expression-image-preview');
const expressionAppearanceSelect = $('expression-appearance-select');
const newExpressionButton = $('new-expression-button');

let selectedCharacter = null;
let selectedAppearance = null;
let charactersCache = [];
let appearancesCache = [];
let expressionsCache = [];

// =============================================
// INICIALIZACIÓN
// =============================================

async function initializeCharacters() {
    bindEvents();
    await loadStories();
    await loadCharacters();
}

// =============================================
// EVENTOS
// =============================================

function bindEvents() {
    $('new-character-button').addEventListener('click', openNewCharacterForm);
    $('cancel-character-button').addEventListener('click', closeCharacterForm);
    characterForm.addEventListener('submit', saveCharacter);

    $('edit-character-button').addEventListener('click', () => {
        if (selectedCharacter) {
            openEditCharacterForm(selectedCharacter);
        }
    });

    $('delete-character-button').addEventListener('click', () => {
        if (selectedCharacter) {
            deleteCharacter(selectedCharacter);
        }
    });

    $('new-appearance-button').addEventListener('click', openNewAppearanceForm);
    $('cancel-appearance-button').addEventListener('click', closeAppearanceForm);
    appearanceForm.addEventListener('submit', saveAppearance);

    $('new-expression-button').addEventListener('click', openNewExpressionForm);
    $('cancel-expression-button').addEventListener('click', closeExpressionForm);
    expressionForm.addEventListener('submit', saveExpression);

    appearanceImage.addEventListener('change', () => {
        previewFile(appearanceImage, appearancePreview, 'Nueva imagen seleccionada.');
    });

    expressionImage.addEventListener('change', () => {
        previewFile(expressionImage, expressionPreview, 'Nueva expresión seleccionada.');
    });

    characterPortrait.addEventListener('change', () => {
        previewFile(characterPortrait, characterPreview, 'Nuevo retrato seleccionado.');
    });

    expressionAppearanceSelect.addEventListener('change', async () => {
        selectedAppearance = expressionAppearanceSelect.value || null;
        newExpressionButton.disabled = !selectedAppearance;
        closeExpressionForm();
        await loadExpressions();
    });

    document.querySelectorAll('.character-tab').forEach(button => {
        button.addEventListener('click', () => {
            switchTab(button.dataset.tab);
        });
    });
}

// =============================================
// MENSAJES
// =============================================

function showMessage(message, type = 'success') {
    characterMessage.textContent = message;
    characterMessage.className = `story-message character-message ${type}`;

    window.clearTimeout(showMessage.timeout);

    showMessage.timeout = window.setTimeout(() => {
        characterMessage.textContent = '';
        characterMessage.className = 'story-message character-message';
    }, 5000);
}

// =============================================
// HISTORIAS
// =============================================

async function loadStories() {
    const { data, error } = await supabase
        .from('stories')
        .select('id, title')
        .order('title');

    if (error) {
        console.error(error);
        showMessage('No se pudieron cargar las historias.', 'error');
        return;
    }

    characterStories.innerHTML = '';

    (data || []).forEach(story => {
        const option = document.createElement('option');
        option.value = story.id;
        option.textContent = story.title;
        characterStories.appendChild(option);
    });
}

// =============================================
// PERSONAJES: CARGAR
// =============================================

async function loadCharacters() {
    characterList.innerHTML = '<div class="character-empty">Consultando registros...</div>';

    const { data: characters, error } = await supabase
        .from('characters')
        .select('*')
        .order('name');

    if (error) {
        console.error(error);
        characterList.innerHTML = '<div class="character-empty">Error al cargar personajes.</div>';
        showMessage('No se pudieron cargar los personajes.', 'error');
        return;
    }

    charactersCache = characters || [];

    if (!charactersCache.length) {
        characterList.innerHTML = '<div class="character-empty">Todavía no hay personajes registrados.</div>';
        return;
    }

    const ids = charactersCache.map(character => character.id);

    const { data: relations, error: relationError } = await supabase
        .from('character_stories')
        .select('character_id, story_id')
        .in('character_id', ids);

    if (relationError) {
        console.error(relationError);
        showMessage('No se pudieron consultar las historias relacionadas.', 'error');
        return;
    }

    const relationMap = new Map();

    (relations || []).forEach(relation => {
        if (!relationMap.has(relation.character_id)) {
            relationMap.set(relation.character_id, []);
        }

        relationMap.get(relation.character_id).push(relation.story_id);
    });

    characterList.innerHTML = '';

    for (const character of charactersCache) {
        const storyIds = relationMap.get(character.id) || [
            character.story_id
        ].filter(Boolean);

        const entry = document.createElement('article');
        entry.className = 'character-entry';

        if (selectedCharacter?.id === character.id) {
            entry.classList.add('active');
        }

        const image = document.createElement('img');
        image.alt = character.name;

        if (character.portrait_url) {
            try {
                image.src = await resolveImageUrl(character.portrait_url);
            } catch (error) {
                console.error('Error cargando retrato:', error);
                image.alt = 'Retrato no disponible';
            }
        }

        const info = document.createElement('div');
        info.className = 'character-entry-info';

        const name = document.createElement('strong');
        name.textContent = character.name;

        const storyLabel = document.createElement('small');
        storyLabel.textContent = `${storyIds.length} historia(s)`;

        info.append(name, storyLabel);
        entry.append(image, info);

        entry.addEventListener('click', () => {
            selectCharacter(character, storyIds);
        });

        characterList.appendChild(entry);
    }
}

// =============================================
// SELECCIONAR PERSONAJE
// =============================================

async function selectCharacter(character, storyIds = null) {
    selectedCharacter = character;

    characterWelcome.hidden = true;
    characterWorkspace.hidden = false;

    $('selected-character-name').textContent = character.name;

    if (!storyIds) {
        const { data } = await supabase
            .from('character_stories')
            .select('story_id')
            .eq('character_id', character.id);

        storyIds = (data || []).map(item => item.story_id);

        if (!storyIds.length && character.story_id) {
            storyIds = [character.story_id];
        }
    }

    await loadAppearances();
    await loadCharacters();
}

// =============================================
// CAMBIAR PESTAÑAS
// =============================================

function switchTab(tab) {
    document.querySelectorAll('.character-tab').forEach(button => {
        button.classList.toggle('active', button.dataset.tab === tab);
    });

    $('appearances-section').hidden = tab !== 'appearances';
    $('expressions-section').hidden = tab !== 'expressions';
}

// =============================================
// UTILIDADES DE IMAGEN
// =============================================

async function resolveImageUrl(path) {
    if (!path) return '';

    if (path.startsWith('http://') || path.startsWith('https://')) {
        return path;
    }

    return await getAssetUrl(path);
}

function previewFile(input, container, message) {
    const file = input.files?.[0];

    if (!file) return;

    if (!file.type.startsWith('image/')) {
        showMessage('Selecciona un archivo de imagen válido.', 'error');
        input.value = '';
        return;
    }

    const url = URL.createObjectURL(file);

    container.innerHTML = '';

    const image = document.createElement('img');
    image.src = url;
    image.alt = 'Previsualización';

    image.onload = () => URL.revokeObjectURL(url);

    const note = document.createElement('small');
    note.textContent = message;

    container.append(image, note);
}

async function showCurrentImage(path, container, message) {
    container.innerHTML = '';

    if (!path) return;

    try {
        const image = document.createElement('img');
        image.src = await resolveImageUrl(path);
        image.alt = 'Imagen actual';

        const note = document.createElement('small');
        note.textContent = message;

        container.append(image, note);
    } catch (error) {
        console.error(error);
        container.textContent = 'No se pudo cargar la imagen actual.';
    }
}

async function safelyDeleteAsset(path) {
    if (!path || path.startsWith('http://') || path.startsWith('https://')) {
        return;
    }

    try {
        await deleteAsset(path);
    } catch (error) {
        console.warn('No se pudo eliminar el archivo antiguo:', error);
    }
}

// =============================================
// FORMULARIO DE PERSONAJE
// =============================================

function openNewCharacterForm() {
    characterForm.reset();
    characterId.value = '';
    characterCurrentPortrait.value = '';
    characterPreview.innerHTML = '';

    $('character-form-title').textContent = 'Inscribir un personaje';
    $('save-character-button').textContent = 'Guardar personaje';

    characterFormSection.hidden = false;
    characterFormSection.scrollIntoView({ behavior: 'smooth' });
}

async function openEditCharacterForm(character) {
    characterForm.reset();

    characterId.value = character.id;
    characterName.value = character.name;
    characterDescription.value = character.description || '';
    characterCurrentPortrait.value = character.portrait_url || '';

    const { data: relations, error } = await supabase
        .from('character_stories')
        .select('story_id')
        .eq('character_id', character.id);

    if (error) {
        showMessage('No se pudieron cargar las historias del personaje.', 'error');
        return;
    }

    let storyIds = (relations || []).map(item => item.story_id);

    if (!storyIds.length && character.story_id) {
        storyIds = [character.story_id];
    }

    Array.from(characterStories.options).forEach(option => {
        option.selected = storyIds.includes(option.value);
    });

    $('character-form-title').textContent = 'Editar personaje';
    $('save-character-button').textContent = 'Actualizar personaje';

    characterFormSection.hidden = false;

    await showCurrentImage(
        character.portrait_url,
        characterPreview,
        'Retrato actual. Puedes sustituirlo.'
    );

    characterFormSection.scrollIntoView({ behavior: 'smooth' });
}

function closeCharacterForm() {
    characterFormSection.hidden = true;
    characterForm.reset();
    characterId.value = '';
    characterCurrentPortrait.value = '';
    characterPreview.innerHTML = '';
}

async function saveCharacter(event) {
    event.preventDefault();

    const id = characterId.value;
    const name = characterName.value.trim();

    const storyIds = Array.from(characterStories.selectedOptions)
        .map(option => option.value);

    if (!name || !storyIds.length) {
        showMessage('Indica un nombre y selecciona al menos una historia.', 'error');
        return;
    }

    const button = $('save-character-button');
    button.disabled = true;
    button.textContent = 'Guardando...';

    let uploadedPath = null;

    try {
        let portraitPath = characterCurrentPortrait.value || null;
        const file = characterPortrait.files[0];

        if (file) {
            uploadedPath = await uploadAsset(file, 'characters');
            portraitPath = uploadedPath;
        }

        const characterData = {
            name,
            description: characterDescription.value.trim() || null,
            story_id: storyIds[0],
            portrait_url: portraitPath
        };

        let result;

        if (id) {
            result = await supabase
                .from('characters')
                .update(characterData)
                .eq('id', id)
                .select()
                .single();
        } else {
            result = await supabase
                .from('characters')
                .insert([characterData])
                .select()
                .single();
        }

        if (result.error) throw result.error;

        const savedCharacter = result.data;

        const { error: deleteError } = await supabase
            .from('character_stories')
            .delete()
            .eq('character_id', savedCharacter.id);

        if (deleteError) throw deleteError;

        const rows = storyIds.map(storyId => ({
            character_id: savedCharacter.id,
            story_id: storyId
        }));

        const { error: insertError } = await supabase
            .from('character_stories')
            .insert(rows);

        if (insertError) throw insertError;

        const oldPortrait = characterCurrentPortrait.value;

        if (uploadedPath && oldPortrait && oldPortrait !== uploadedPath) {
            await safelyDeleteAsset(oldPortrait);
        }

        closeCharacterForm();

        showMessage(
            id ? 'Personaje actualizado correctamente.' : 'Personaje creado correctamente.'
        );

        await loadCharacters();

        if (id) {
            await selectCharacter(savedCharacter);
        } else {
            await selectCharacter(savedCharacter);
        }

    } catch (error) {
        console.error('Error guardando personaje:', error);

        if (uploadedPath) {
            await safelyDeleteAsset(uploadedPath);
        }

        showMessage(error.message || 'No se pudo guardar el personaje.', 'error');
    } finally {
        button.disabled = false;
        button.textContent = characterId.value
            ? 'Actualizar personaje'
            : 'Guardar personaje';
    }
}

// =============================================
// ELIMINAR PERSONAJE
// =============================================

async function deleteCharacter(character) {
    if (!confirm(`¿Eliminar definitivamente a "${character.name}" y sus apariencias y expresiones?`)) {
        return;
    }

    try {
        const { data: appearances, error: appearanceError } = await supabase
            .from('character_appearances')
            .select('id, image_path')
            .eq('character_id', character.id);

        if (appearanceError) throw appearanceError;

        const appearanceIds = (appearances || []).map(item => item.id);

        let expressions = [];

        if (appearanceIds.length) {
            const { data, error } = await supabase
                .from('character_expressions')
                .select('image_path')
                .in('appearance_id', appearanceIds);

            if (error) throw error;
            expressions = data || [];
        }

        const { error } = await supabase
            .from('characters')
            .delete()
            .eq('id', character.id);

        if (error) throw error;

        await safelyDeleteAsset(character.portrait_url);

        for (const appearance of appearances || []) {
            await safelyDeleteAsset(appearance.image_path);
        }

        for (const expression of expressions) {
            await safelyDeleteAsset(expression.image_path);
        }

        selectedCharacter = null;
        selectedAppearance = null;

        characterWorkspace.hidden = true;
        characterWelcome.hidden = false;

        await loadCharacters();

        showMessage('Personaje y sus elementos eliminados correctamente.');

    } catch (error) {
        console.error(error);
        showMessage(error.message || 'No se pudo eliminar el personaje.', 'error');
    }
}

// =============================================
// APARIENCIAS: CARGAR
// =============================================

async function loadAppearances() {
    if (!selectedCharacter) return;

    appearanceList.innerHTML = '<div class="character-empty">Cargando apariencias...</div>';

    const { data, error } = await supabase
        .from('character_appearances')
        .select('*')
        .eq('character_id', selectedCharacter.id)
        .order('sort_order')
        .order('name');

    if (error) {
        console.error(error);
        appearanceList.innerHTML = '<div class="character-empty">No se pudieron cargar las apariencias.</div>';
        showMessage(error.message, 'error');
        return;
    }

    appearancesCache = data || [];

    if (!appearancesCache.length) {
        appearanceList.innerHTML = '<div class="character-empty">Este personaje todavía no tiene apariencias. Crea la primera.</div>';
    } else {
        appearanceList.innerHTML = '';

        for (const appearance of appearancesCache) {
            const card = document.createElement('article');
            card.className = 'character-item';

            const image = document.createElement('img');
            image.alt = appearance.name;

            if (appearance.image_path) {
                try {
                    image.src = await resolveImageUrl(appearance.image_path);
                } catch (error) {
                    console.error(error);
                }
            }

            const title = document.createElement('h4');
            title.textContent = appearance.name;

            const actions = document.createElement('div');
            actions.className = 'character-item-actions';

            const edit = document.createElement('button');
            edit.type = 'button';
            edit.className = 'archive-button secondary';
            edit.textContent = 'Editar';
            edit.addEventListener('click', () => openEditAppearanceForm(appearance));

            const remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'archive-button danger';
            remove.textContent = 'Eliminar';
            remove.addEventListener('click', () => deleteAppearance(appearance));

            actions.append(edit, remove);
            card.append(image, title, actions);
            appearanceList.appendChild(card);
        }
    }

    updateAppearanceSelect();
}

// =============================================
// APARIENCIAS: FORMULARIO
// =============================================

function openNewAppearanceForm() {
    appearanceForm.reset();
    appearanceId.value = '';
    appearanceCurrentImage.value = '';
    appearancePreview.innerHTML = '';

    $('appearance-form-title').textContent = 'Nueva apariencia';
    $('save-appearance-button').textContent = 'Guardar apariencia';

    appearanceForm.hidden = false;
    appearanceForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

async function openEditAppearanceForm(appearance) {
    appearanceForm.reset();

    appearanceId.value = appearance.id;
    appearanceName.value = appearance.name;
    appearanceDescription.value = appearance.description || '';
    appearanceCurrentImage.value = appearance.image_path || '';

    $('appearance-form-title').textContent = 'Editar apariencia';
    $('save-appearance-button').textContent = 'Actualizar apariencia';

    appearanceForm.hidden = false;

    await showCurrentImage(
        appearance.image_path,
        appearancePreview,
        'Imagen actual de esta apariencia.'
    );

    appearanceForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function closeAppearanceForm() {
    appearanceForm.hidden = true;
    appearanceForm.reset();
    appearanceId.value = '';
    appearanceCurrentImage.value = '';
    appearancePreview.innerHTML = '';
}

async function saveAppearance(event) {
    event.preventDefault();

    if (!selectedCharacter) return;

    const id = appearanceId.value;
    const name = appearanceName.value.trim();

    if (!name) {
        showMessage('Escribe un nombre para la apariencia.', 'error');
        return;
    }

    const button = $('save-appearance-button');
    button.disabled = true;
    button.textContent = 'Guardando...';

    let uploadedPath = null;

    try {
        let imagePath = appearanceCurrentImage.value || null;
        const file = appearanceImage.files[0];

        if (file) {
            uploadedPath = await uploadAsset(file, 'character-appearances');
            imagePath = uploadedPath;
        }

        const payload = {
            character_id: selectedCharacter.id,
            name,
            description: appearanceDescription.value.trim() || null,
            image_path: imagePath
        };

        let result;

        if (id) {
            result = await supabase
                .from('character_appearances')
                .update(payload)
                .eq('id', id);
        } else {
            result = await supabase
                .from('character_appearances')
                .insert([payload]);
        }

        if (result.error) throw result.error;

        if (uploadedPath && appearanceCurrentImage.value) {
            await safelyDeleteAsset(appearanceCurrentImage.value);
        }

        closeAppearanceForm();
        await loadAppearances();

        showMessage(id ? 'Apariencia actualizada.' : 'Apariencia creada.');

    } catch (error) {
        console.error(error);

        if (uploadedPath) {
            await safelyDeleteAsset(uploadedPath);
        }

        showMessage(error.message || 'No se pudo guardar la apariencia.', 'error');
    } finally {
        button.disabled = false;
        button.textContent = appearanceId.value
            ? 'Actualizar apariencia'
            : 'Guardar apariencia';
    }
}

// =============================================
// APARIENCIAS: ELIMINAR
// =============================================

async function deleteAppearance(appearance) {
    if (!confirm(`¿Eliminar la apariencia "${appearance.name}" y todas sus expresiones?`)) {
        return;
    }

    try {
        const { data: expressions, error: expressionError } = await supabase
            .from('character_expressions')
            .select('image_path')
            .eq('appearance_id', appearance.id);

        if (expressionError) throw expressionError;

        const { error } = await supabase
            .from('character_appearances')
            .delete()
            .eq('id', appearance.id);

        if (error) throw error;

        await safelyDeleteAsset(appearance.image_path);

        for (const expression of expressions || []) {
            await safelyDeleteAsset(expression.image_path);
        }

        if (selectedAppearance === appearance.id) {
            selectedAppearance = null;
        }

        await loadAppearances();
        await loadExpressions();

        showMessage('Apariencia eliminada correctamente.');

    } catch (error) {
        console.error(error);
        showMessage(error.message || 'No se pudo eliminar la apariencia.', 'error');
    }
}

// =============================================
// SELECTOR DE APARIENCIAS
// =============================================

function updateAppearanceSelect() {
    const previousValue = selectedAppearance;

    expressionAppearanceSelect.innerHTML = '<option value="">Selecciona una apariencia</option>';

    appearancesCache.forEach(appearance => {
        const option = document.createElement('option');
        option.value = appearance.id;
        option.textContent = appearance.name;
        expressionAppearanceSelect.appendChild(option);
    });

    if (previousValue && appearancesCache.some(item => item.id === previousValue)) {
        expressionAppearanceSelect.value = previousValue;
    } else {
        selectedAppearance = null;
        expressionAppearanceSelect.value = '';
    }

    newExpressionButton.disabled = !selectedAppearance;
}

// =============================================
// EXPRESIONES: CARGAR
// =============================================

async function loadExpressions() {
    if (!selectedAppearance) {
        expressionList.innerHTML = '<div class="character-empty">Selecciona una apariencia para consultar sus expresiones.</div>';
        return;
    }

    expressionList.innerHTML = '<div class="character-empty">Cargando expresiones...</div>';

    const { data, error } = await supabase
        .from('character_expressions')
        .select('*')
        .eq('appearance_id', selectedAppearance)
        .order('sort_order')
        .order('name');

    if (error) {
        console.error(error);
        expressionList.innerHTML = '<div class="character-empty">No se pudieron cargar las expresiones.</div>';
        showMessage(error.message, 'error');
        return;
    }

    expressionsCache = data || [];

    if (!expressionsCache.length) {
        expressionList.innerHTML = '<div class="character-empty">Esta apariencia todavía no tiene expresiones.</div>';
        return;
    }

    expressionList.innerHTML = '';

    for (const expression of expressionsCache) {
        const card = document.createElement('article');
        card.className = 'character-item';

        const image = document.createElement('img');
        image.alt = expression.name;

        try {
            image.src = await resolveImageUrl(expression.image_path);
        } catch (error) {
            console.error(error);
        }

        const title = document.createElement('h4');
        title.textContent = expression.name;

        const actions = document.createElement('div');
        actions.className = 'character-item-actions';

        const edit = document.createElement('button');
        edit.type = 'button';
        edit.className = 'archive-button secondary';
        edit.textContent = 'Editar';
        edit.addEventListener('click', () => openEditExpressionForm(expression));

        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'archive-button danger';
        remove.textContent = 'Eliminar';
        remove.addEventListener('click', () => deleteExpression(expression));

        actions.append(edit, remove);
        card.append(image, title, actions);
        expressionList.appendChild(card);
    }
}

// =============================================
// EXPRESIONES: FORMULARIO
// =============================================

function openNewExpressionForm() {
    if (!selectedAppearance) return;

    expressionForm.reset();
    expressionId.value = '';
    expressionCurrentImage.value = '';
    expressionPreview.innerHTML = '';

    expressionImage.required = true;

    $('expression-form-title').textContent = 'Nueva expresión';
    $('save-expression-button').textContent = 'Guardar expresión';

    expressionForm.hidden = false;
    expressionForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

async function openEditExpressionForm(expression) {
    expressionForm.reset();

    expressionId.value = expression.id;
    expressionName.value = expression.name;
    expressionCurrentImage.value = expression.image_path;

    expressionImage.required = false;

    $('expression-form-title').textContent = 'Editar expresión';
    $('save-expression-button').textContent = 'Actualizar expresión';

    expressionForm.hidden = false;

    await showCurrentImage(
        expression.image_path,
        expressionPreview,
        'Imagen actual. Puedes sustituirla.'
    );

    expressionForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function closeExpressionForm() {
    expressionForm.hidden = true;
    expressionForm.reset();

    expressionId.value = '';
    expressionCurrentImage.value = '';
    expressionPreview.innerHTML = '';

    expressionImage.required = true;
}

async function saveExpression(event) {
    event.preventDefault();

    if (!selectedAppearance) {
        showMessage('Selecciona primero una apariencia.', 'error');
        return;
    }

    const id = expressionId.value;
    const name = expressionName.value.trim();
    const file = expressionImage.files[0];

    if (!name) {
        showMessage('Escribe un nombre para la expresión.', 'error');
        return;
    }

    if (!file && !expressionCurrentImage.value) {
        showMessage('Selecciona una imagen para la expresión.', 'error');
        return;
    }

    const button = $('save-expression-button');
    button.disabled = true;
    button.textContent = 'Guardando...';

    let uploadedPath = null;

    try {
        let imagePath = expressionCurrentImage.value || null;

        if (file) {
            uploadedPath = await uploadAsset(file, 'character-expressions');
            imagePath = uploadedPath;
        }

        const payload = {
            appearance_id: selectedAppearance,
            name,
            image_path: imagePath
        };

        let result;

        if (id) {
            result = await supabase
                .from('character_expressions')
                .update(payload)
                .eq('id', id);
        } else {
            result = await supabase
                .from('character_expressions')
                .insert([payload]);
        }

        if (result.error) throw result.error;

        if (uploadedPath && expressionCurrentImage.value) {
            await safelyDeleteAsset(expressionCurrentImage.value);
        }

        closeExpressionForm();
        await loadExpressions();

        showMessage(id ? 'Expresión actualizada.' : 'Expresión creada.');

    } catch (error) {
        console.error(error);

        if (uploadedPath) {
            await safelyDeleteAsset(uploadedPath);
        }

        showMessage(error.message || 'No se pudo guardar la expresión.', 'error');
    } finally {
        button.disabled = false;
        button.textContent = expressionId.value
            ? 'Actualizar expresión'
            : 'Guardar expresión';
    }
}

// =============================================
// EXPRESIONES: ELIMINAR
// =============================================

async function deleteExpression(expression) {
    if (!confirm(`¿Eliminar la expresión "${expression.name}"?`)) {
        return;
    }

    try {
        const { error } = await supabase
            .from('character_expressions')
            .delete()
            .eq('id', expression.id);

        if (error) throw error;

        await safelyDeleteAsset(expression.image_path);
        await loadExpressions();

        showMessage('Expresión eliminada correctamente.');

    } catch (error) {
        console.error(error);
        showMessage(error.message || 'No se pudo eliminar la expresión.', 'error');
    }
}
// =============================================
// INICIAR CHARACTER STUDIO
// =============================================

if (user) {
    initializeCharacters();
}