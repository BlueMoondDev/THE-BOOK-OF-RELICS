
import { supabase } from '../supabase.js';
import { requireAdmin } from '../auth.js';
import { uploadAsset, getAssetUrl } from '../storage.js';

// =====================================
// THE BOOK OF RELICS
// VISUAL NARRATIVE STUDIO
// =====================================

// ELEMENTOS HTML

const storySelect = document.getElementById('editor-story');
const arcSelect = document.getElementById('editor-arc');
const chapterSelect = document.getElementById('editor-chapter');

const sceneList = document.getElementById('editor-scene-list');
const blockList = document.getElementById('editor-block-list');
const propertiesContent = document.getElementById('editor-properties-content');

const sceneTitle = document.getElementById('scene-title');
const sceneIdInput = document.getElementById('scene-id');

const currentSceneTitle = document.getElementById('editor-current-scene');
const saveStatus = document.getElementById('editor-save-status');

const newSceneButton = document.getElementById('new-scene-button');
const addBlockButton = document.getElementById('add-block-button');
const saveSceneButton = document.getElementById('save-scene-button');
const previewButton = document.getElementById('preview-button');

const previewContent = document.getElementById('editor-preview-content');
const timelineContent = document.getElementById('editor-timeline');

const canvasBackground = document.querySelector('.studio-canvas-background');
const canvasDialogue = document.querySelector('.studio-dialogue-preview');

// ESTADO

let stories = [];
let scenes = [];
let blocks = [];

let selectedScene = null;
let selectedBlockIndex = null;

let currentChapterId = null;

// Evita que una carga antigua de imágenes sustituya una escena nueva.
let canvasRenderVersion = 0;

// TIPOS DE BLOQUES

const BLOCK_TYPES = {
    narration: {
        label: 'Narración',
        icon: '📜',
        description: 'Texto narrativo que cuenta lo que sucede.'
    },
    dialogue: {
        label: 'Diálogo',
        icon: '💬',
        description: 'Un personaje habla al lector.'
    },
    background: {
        label: 'Fondo',
        icon: '🖼️',
        description: 'Cambia el escenario de la escena.'
    },
    character_show: {
        label: 'Mostrar personaje',
        icon: '🎭',
        description: 'Introduce un personaje en pantalla.'
    },
    character_hide: {
        label: 'Ocultar personaje',
        icon: '👤',
        description: 'Retira un personaje de la pantalla.'
    },
    music: {
        label: 'Música',
        icon: '🎵',
        description: 'Reproduce música ambiental.'
    },
    sound: {
        label: 'Efecto de sonido',
        icon: '🔊',
        description: 'Reproduce un efecto de sonido.'
    },
    transition: {
        label: 'Transición',
        icon: '✨',
        description: 'Cambia la escena visualmente.'
    },
    pause: {
        label: 'Pausa',
        icon: '⏱️',
        description: 'Introduce una pausa temporal.'
    },
    choice: {
        label: 'Decisión',
        icon: '⚖️',
        description: 'Permite al lector elegir una opción.'
    }
};

// UTILIDADES

function createElement(tag, className = '', text = '') {
    const element = document.createElement(tag);

    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;

    return element;
}

function setSaveStatus(message) {
    saveStatus.textContent = message;
}

function markUnsaved() {
    setSaveStatus('● Cambios sin guardar');
}

function showEmpty(container, message) {
    if (!container) return;

    container.replaceChildren();

    const text = document.createElement('p');
    text.className = 'empty-message';
    text.textContent = message;

    container.appendChild(text);
}

function getBlockInfo(block) {
    return BLOCK_TYPES[block.block_type] || {
        label: 'Elemento desconocido',
        icon: '❔',
        description: ''
    };
}

function getBlockContent(block) {
    if (!block.content || typeof block.content !== 'object') {
        block.content = {};
    }

    return block.content;
}

function createDefaultContent(type) {
    const defaults = {
        narration: {
            text: ''
        },
        dialogue: {
            speaker: '',
            text: ''
        },
        background: {
            text: ''
        },
        character_show: {
            character_id: '',
            appearance_id: '',
            expression_id: '',
            character: '',
            appearance: '',
            expression: '',
            expression_image_path: '',
            position: 'center',
            x: 50,
            y: 80,
            scale: 1,
            text: ''
        },
        character_hide: {
            character_id: '',
            character: '',
            text: ''
        },
        music: {
            text: '',
            volume: 1
        },
        sound: {
            text: '',
            volume: 1
        },
        transition: {
            effect: 'fade',
            text: ''
        },
        pause: {},
        choice: {
            text: '',
            options: ['Continuar', 'Volver']
        }
    };

    return structuredClone(defaults[type] || {});
}

// INICIALIZACIÓN

async function initializeEditor() {
    newSceneButton.disabled = true;
    addBlockButton.disabled = true;
    saveSceneButton.disabled = true;

    showEmpty(sceneList, 'Selecciona un capítulo.');
    showEmpty(blockList, 'Selecciona o crea una escena.');
    showEmpty(propertiesContent, 'Selecciona un elemento.');
    showEmpty(timelineContent, 'Los elementos aparecerán aquí.');
    showEmpty(previewContent, 'La previsualización aparecerá aquí.');

    await loadStories();
}

// HISTORIAS

async function loadStories() {
    const { data, error } = await supabase
        .from('stories')
        .select('id, title')
        .order('title');

    if (error) {
        console.error('Error cargando historias:', error);
        alert('No se pudieron cargar las historias.');
        return;
    }

    stories = data || [];

    storySelect.innerHTML =
        '<option value="">Selecciona una historia</option>';

    stories.forEach(story => {
        const option = createElement('option', '', story.title);
        option.value = story.id;
        storySelect.appendChild(option);
    });
}

// ARCOS

async function loadArcs(storyId) {
    arcSelect.innerHTML =
        '<option value="">Selecciona un arco</option>';

    chapterSelect.innerHTML =
        '<option value="">Selecciona un capítulo</option>';

    arcSelect.disabled = true;
    chapterSelect.disabled = true;

    clearWorkspace();

    if (!storyId) return;

    const { data, error } = await supabase
        .from('story_arcs')
        .select('id, title')
        .eq('story_id', storyId)
        .order('sort_order');

    if (error) {
        console.error('Error cargando arcos:', error);
        alert('No se pudieron cargar los arcos.');
        return;
    }

    (data || []).forEach(arc => {
        const option = createElement('option', '', arc.title);
        option.value = arc.id;
        arcSelect.appendChild(option);
    });

    arcSelect.disabled = false;
}

// CAPÍTULOS

async function loadChapters(arcId) {
    chapterSelect.innerHTML =
        '<option value="">Selecciona un capítulo</option>';

    chapterSelect.disabled = true;

    clearWorkspace();

    if (!arcId) return;

    const { data, error } = await supabase
        .from('chapters')
        .select('id, title')
        .eq('arc_id', arcId)
        .order('sort_order');

    if (error) {
        console.error('Error cargando capítulos:', error);
        alert('No se pudieron cargar los capítulos.');
        return;
    }

    (data || []).forEach(chapter => {
        const option = createElement('option', '', chapter.title);
        option.value = chapter.id;
        chapterSelect.appendChild(option);
    });

    chapterSelect.disabled = false;
}

// LIMPIAR EDITOR

function clearWorkspace() {
    currentChapterId = null;
    selectedScene = null;
    selectedBlockIndex = null;

    scenes = [];
    blocks = [];

    sceneIdInput.value = '';
    sceneTitle.value = '';

    currentSceneTitle.textContent = 'Nueva escena';

    newSceneButton.disabled = true;
    addBlockButton.disabled = true;
    saveSceneButton.disabled = true;

    showEmpty(sceneList, 'Selecciona un capítulo.');
    showEmpty(blockList, 'Selecciona o crea una escena.');
    showEmpty(propertiesContent, 'Selecciona un elemento.');
    showEmpty(timelineContent, 'Los elementos aparecerán aquí.');
    showEmpty(previewContent, 'La previsualización aparecerá aquí.');

    resetCanvas();

    setSaveStatus('Sin cambios');
}

function resetCanvas() {
    canvasRenderVersion++;

    if (canvasBackground) {
        canvasBackground.replaceChildren();

        const placeholder = createElement(
            'div',
            'studio-canvas-placeholder'
        );

        placeholder.append(
            createElement('span', '', '✧'),
            createElement('h3', '', 'Tu historia comienza aquí'),
            createElement('p', '', 'Añade un fondo para construir el escenario.')
        );

        canvasBackground.appendChild(placeholder);
    }

    if (canvasDialogue) {
        const speaker = canvasDialogue.querySelector('.studio-preview-speaker');
        const text = canvasDialogue.querySelector('p');

        if (speaker) speaker.textContent = 'PREVISUALIZACIÓN';
        if (text) text.textContent = 'El texto de tus diálogos aparecerá aquí.';
    }
}

// ESCENAS

async function loadScenes(chapterId) {
    clearWorkspace();

    if (!chapterId) return;

    currentChapterId = chapterId;

    const { data, error } = await supabase
        .from('scenes')
        .select('*')
        .eq('chapter_id', chapterId)
        .order('sort_order');

    if (error) {
        console.error('Error cargando escenas:', error);
        alert('No se pudieron cargar las escenas.');
        return;
    }

    scenes = data || [];

    newSceneButton.disabled = false;

    renderScenes();

    if (scenes.length > 0) {
        await selectScene(scenes[0]);
    } else {
        showEmpty(sceneList, 'Este capítulo todavía no tiene escenas.');
    }
}

function renderScenes() {
    sceneList.replaceChildren();

    if (scenes.length === 0) {
        showEmpty(sceneList, 'Este capítulo todavía no tiene escenas.');
        return;
    }

    scenes.forEach((scene, index) => {
        const item = createElement(
            'div',
            'editor-scene-item' +
            (selectedScene === scene ? ' active' : '')
        );

        const info = createElement('div', 'editor-scene-info');

        info.append(
            createElement('strong', '', scene.title || 'Nueva escena'),
            createElement(
                'span',
                '',
                scene.id ? `Escena ${index + 1}` : 'Sin guardar'
            )
        );

        const deleteButton = createElement(
            'button',
            'delete-scene-button',
            '✕'
        );

        deleteButton.type = 'button';
        deleteButton.title = 'Eliminar escena';

        deleteButton.addEventListener('click', async event => {
            event.stopPropagation();
            await deleteScene(scene);
        });

        item.append(info, deleteButton);

        item.addEventListener('click', () => selectScene(scene));

        sceneList.appendChild(item);
    });
}

function createNewScene() {
    if (!currentChapterId) return;

    const scene = {
        id: null,
        chapter_id: currentChapterId,
        title: 'Nueva escena',
        sort_order: scenes.length
    };

    scenes.push(scene);

    selectedScene = scene;
    selectedBlockIndex = null;
    blocks = [];

    sceneIdInput.value = '';
    sceneTitle.value = scene.title;

    currentSceneTitle.textContent = scene.title;

    addBlockButton.disabled = false;
    saveSceneButton.disabled = false;

    renderScenes();
    renderBlocks();
    renderTimeline();
    renderProperties();
    renderCanvas();

    setSaveStatus('Nueva escena sin guardar');
}

async function selectScene(scene) {
    selectedScene = scene;
    selectedBlockIndex = null;

    sceneIdInput.value = scene.id || '';
    sceneTitle.value = scene.title || '';

    currentSceneTitle.textContent = scene.title || 'Nueva escena';

    addBlockButton.disabled = false;
    saveSceneButton.disabled = false;

    if (!scene.id) {
        blocks = [];
        renderScenes();
        renderBlocks();
        renderTimeline();
        renderProperties();
        renderCanvas();
        return;
    }

    setSaveStatus('Cargando escena...');

    const { data, error } = await supabase
        .from('scene_blocks')
        .select('*')
        .eq('scene_id', scene.id)
        .order('sort_order');

    if (error) {
        console.error('Error cargando bloques:', error);
        alert('No se pudieron cargar los bloques.');
        return;
    }

    blocks = (data || []).map(block => ({
        ...block,
        content: block.content || {}
    }));

    renderScenes();
    renderBlocks();
    renderTimeline();
    renderProperties();
    renderCanvas();

    setSaveStatus('Escena cargada');
}

async function deleteScene(scene) {
    const confirmed = confirm(
        `¿Eliminar la escena "${scene.title}"?\n\n` +
        'También se eliminarán sus bloques narrativos.'
    );

    if (!confirmed) return;

    try {
        if (scene.id) {
            const { error: blocksError } = await supabase
                .from('scene_blocks')
                .delete()
                .eq('scene_id', scene.id);

            if (blocksError) throw blocksError;

            const { error: sceneError } = await supabase
                .from('scenes')
                .delete()
                .eq('id', scene.id);

            if (sceneError) throw sceneError;
        }

        scenes = scenes.filter(item => item !== scene);

        if (selectedScene === scene) {
            selectedScene = null;
            selectedBlockIndex = null;
            blocks = [];

            sceneIdInput.value = '';
            sceneTitle.value = '';
            currentSceneTitle.textContent = 'Nueva escena';

            addBlockButton.disabled = true;
            saveSceneButton.disabled = true;

            renderBlocks();
            renderTimeline();
            renderProperties();
            resetCanvas();
        }

        renderScenes();
        setSaveStatus('Escena eliminada correctamente');

    } catch (error) {
        console.error('Error eliminando escena:', error);
        alert('No se pudo eliminar la escena: ' + error.message);
    }
}

// SELECTOR VISUAL DE BLOQUES

function openBlockPicker() {
    if (!selectedScene) return;

    const backdrop = createElement('div', 'studio-modal-backdrop');
    const modal = createElement('div', 'studio-block-modal');

    const header = createElement('div', 'studio-modal-header');

    const heading = createElement('div');
    heading.append(
        createElement('span', 'studio-eyebrow', 'CONSTRUCCIÓN NARRATIVA'),
        createElement('h2', '', 'Añadir elemento')
    );

    const closeButton = createElement('button', 'studio-modal-close', '×');
    closeButton.type = 'button';
    closeButton.addEventListener('click', () => backdrop.remove());

    header.append(heading, closeButton);

    const description = createElement(
        'p',
        'studio-modal-description',
        'Selecciona el tipo de contenido que quieres incorporar a tu escena.'
    );

    const grid = createElement('div', 'studio-block-picker-grid');

    Object.entries(BLOCK_TYPES).forEach(([type, info]) => {
        const card = createElement('button', 'studio-block-picker-card');
        card.type = 'button';

        card.append(
            createElement('span', 'studio-picker-icon', info.icon),
            createElement('strong', '', info.label),
            createElement('small', '', info.description)
        );

        card.addEventListener('click', () => {
            addBlock(type);
            backdrop.remove();
        });

        grid.appendChild(card);
    });

    modal.append(header, description, grid);
    backdrop.appendChild(modal);

    backdrop.addEventListener('click', event => {
        if (event.target === backdrop) backdrop.remove();
    });

    document.body.appendChild(backdrop);

    const closeOnEscape = event => {
        if (event.key === 'Escape') {
            backdrop.remove();
            document.removeEventListener('keydown', closeOnEscape);
        }
    };

    document.addEventListener('keydown', closeOnEscape);
}

function addBlock(type) {
    if (!selectedScene || !BLOCK_TYPES[type]) return;

    const block = {
        id: crypto.randomUUID(),
        scene_id: selectedScene.id,
        block_type: type,
        content: createDefaultContent(type),
        sort_order: blocks.length,
        start_ms: 0,
        duration_ms: type === 'pause' ? 1000 : 0
    };

    blocks.push(block);

    selectedBlockIndex = blocks.length - 1;

    renderBlocks();
    renderProperties();
    renderTimeline();
    renderCanvas();

    markUnsaved();
}

// MOSTRAR BLOQUES

function renderBlocks() {
    blockList.replaceChildren();

    if (blocks.length === 0) {
        showEmpty(blockList, 'Esta escena todavía no tiene contenido.');
        return;
    }

    blocks.forEach((block, index) => {
        const info = getBlockInfo(block);

        const item = createElement(
            'article',
            'editor-block-item' +
            (selectedBlockIndex === index ? ' active selected' : '')
        );

        item.dataset.blockIndex = index;

        const header = createElement('div', 'editor-block-header');
        const identity = createElement('div', 'editor-block-identity');

        identity.append(
            createElement('span', 'editor-block-icon', info.icon),
            createElement('strong', '', info.label),
            createElement('small', '', `ELEMENTO ${String(index + 1).padStart(2, '0')}`)
        );

        const actions = createElement('div', 'editor-block-actions');

        const up = createElement('button', '', '↑');
        up.type = 'button';
        up.title = 'Subir';
        up.disabled = index === 0;

        up.addEventListener('click', event => {
            event.stopPropagation();
            moveBlock(index, -1);
        });

        const down = createElement('button', '', '↓');
        down.type = 'button';
        down.title = 'Bajar';
        down.disabled = index === blocks.length - 1;

        down.addEventListener('click', event => {
            event.stopPropagation();
            moveBlock(index, 1);
        });

        const remove = createElement('button', '', '×');
        remove.type = 'button';
        remove.title = 'Eliminar bloque';

        remove.addEventListener('click', event => {
            event.stopPropagation();
            deleteBlock(index);
        });

        actions.append(up, down, remove);
        header.append(identity, actions);

        const summary = createElement(
            'div',
            'editor-block-summary',
            getBlockSummary(block)
        );

        item.append(header, summary);

        item.addEventListener('click', () => {
            selectedBlockIndex = index;
            renderBlocks();
            renderProperties();
        });

        blockList.appendChild(item);
    });
}

function getBlockSummary(block) {
    const content = getBlockContent(block);

    switch (block.block_type) {
        case 'dialogue':
            return content.speaker
                ? `${content.speaker}: ${content.text || 'Diálogo vacío'}`
                : content.text || 'Diálogo sin configurar';

        case 'narration':
            return content.text || 'Narración vacía';

        case 'pause':
            return `Pausa de ${block.duration_ms || 0} ms`;

        case 'choice':
            return content.text || 'Decisión sin configurar';

        case 'character_show':
            return content.character
                ? `${content.character} · ${content.expression || 'Sin expresión'}`
                : 'Personaje sin configurar';

        case 'character_hide':
            return content.character || content.text || 'Personaje sin configurar';

        default:
            return content.text || 'Elemento sin configurar';
    }
}

function refreshBlockCard(index) {
    const card = blockList.querySelector(
        `[data-block-index="${index}"]`
    );

    if (!card) return;

    const summary = card.querySelector('.editor-block-summary');

    if (summary) {
        summary.textContent = getBlockSummary(blocks[index]);
    }
}

// REORDENAR Y ELIMINAR

function moveBlock(index, direction) {
    const newIndex = index + direction;

    if (newIndex < 0 || newIndex >= blocks.length) return;

    [blocks[index], blocks[newIndex]] =
        [blocks[newIndex], blocks[index]];

    blocks.forEach((block, position) => {
        block.sort_order = position;
    });

    selectedBlockIndex = newIndex;

    renderBlocks();
    renderProperties();
    renderTimeline();
    renderCanvas();

    markUnsaved();
}

function deleteBlock(index) {
    if (!confirm('¿Eliminar este elemento de la escena?')) return;

    blocks.splice(index, 1);

    blocks.forEach((block, position) => {
        block.sort_order = position;
    });

    selectedBlockIndex = null;

    renderBlocks();
    renderProperties();
    renderTimeline();
    renderCanvas();

    markUnsaved();
}

// PROPIEDADES

function appendField(container, labelText, value, placeholder, onInput, multiline = false) {
    const group = createElement('div', 'form-group');
    const label = createElement('label', '', labelText);

    const field = document.createElement(multiline ? 'textarea' : 'input');

    if (multiline) {
        field.rows = 5;
    } else {
        field.type = 'text';
    }

    field.value = value ?? '';
    field.placeholder = placeholder || '';

    field.addEventListener('input', () => {
        onInput(field.value);
    });

    group.append(label, field);
    container.appendChild(group);

    return field;
}

// SUBIDA DE IMÁGENES

function appendImageUploadField(container, labelText, currentPath, onUploaded) {
    const group = createElement('div', 'form-group studio-image-upload');

    const label = createElement('label', '', labelText);

    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/webp,image/gif';

    const preview = createElement('div', 'studio-upload-preview');

    const image = document.createElement('img');
    image.alt = 'Vista previa del recurso';
    image.hidden = true;

    const placeholder = createElement(
        'span',
        'studio-upload-placeholder',
        '✧ Todavía no hay ninguna imagen'
    );

    preview.append(image, placeholder);

    const status = createElement(
        'small',
        'studio-upload-status',
        'Selecciona una imagen desde tu ordenador.'
    );

    group.append(label, input, preview, status);
    container.appendChild(group);

    if (currentPath) {
        getAssetUrl(currentPath)
            .then(url => {
                if (!group.isConnected) return;

                image.src = url;
                image.hidden = false;
                placeholder.hidden = true;
            })
            .catch(error => {
                console.error('Error cargando la imagen:', error);
                status.textContent = 'No se pudo cargar la imagen guardada.';
            });
    }

    input.addEventListener('change', async () => {
        const file = input.files?.[0];

        if (!file) return;

        status.textContent = 'Subiendo imagen...';
        input.disabled = true;

        try {
            const path = await uploadAsset(file, 'backgrounds');
            const url = await getAssetUrl(path);

            image.src = url;
            image.hidden = false;
            placeholder.hidden = true;

            onUploaded(path);

            status.textContent = '✓ Imagen subida correctamente.';

        } catch (error) {
            console.error('Error subiendo imagen:', error);
            status.textContent = error.message || 'No se pudo subir la imagen.';
        } finally {
            input.disabled = false;
        }
    });

    return group;
}

function appendSelect(container, labelText, value, options, onChange) {
    const group = createElement('div', 'form-group');
    const label = createElement('label', '', labelText);
    const select = document.createElement('select');

    options.forEach(optionData => {
        const option = createElement('option', '', optionData.label);
        option.value = optionData.value;
        select.appendChild(option);
    });

    select.value = value || '';

    select.addEventListener('change', () => {
        onChange(select.value);
    });

    group.append(label, select);
    container.appendChild(group);

    return select;
}
// SUBIDA DE AUDIO

function appendAudioUploadField(container, labelText, currentPath, folder, onUploaded) {
    const group = createElement('div', 'form-group studio-audio-upload');

    const label = createElement('label', '', labelText);

    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'audio/mpeg,audio/wav,audio/ogg';

    const preview = createElement('div', 'studio-audio-preview');

    const audio = document.createElement('audio');
    audio.controls = true;
    audio.preload = 'metadata';
    audio.hidden = true;

    const placeholder = createElement(
        'p',
        'studio-upload-placeholder',
        '🎵 Todavía no hay ningún audio'
    );

    preview.append(audio, placeholder);

    const status = createElement(
        'small',
        'studio-upload-status',
        currentPath
            ? `Archivo guardado: ${currentPath.split('/').pop()}`
            : 'Selecciona un archivo MP3, WAV u OGG.'
    );

    group.append(label, input, preview, status);
    container.appendChild(group);

    // Cargar el audio que ya estaba guardado.
    if (currentPath) {
        getAssetUrl(currentPath)
            .then(url => {
                if (!group.isConnected) return;

                audio.src = url;
                audio.hidden = false;
                placeholder.hidden = true;
            })
            .catch(error => {
                console.error('Error cargando audio:', error);
                status.textContent = 'No se pudo cargar el audio guardado.';
            });
    }

    // Subir un nuevo archivo.
    input.addEventListener('change', async () => {
        const file = input.files?.[0];

        if (!file) return;

        status.textContent = 'Subiendo audio...';
        input.disabled = true;

        try {
            const path = await uploadAsset(file, folder);
            const url = await getAssetUrl(path);

            audio.src = url;
            audio.hidden = false;
            placeholder.hidden = true;

            onUploaded(path);

            status.textContent = `✓ Audio subido: ${file.name}`;

        } catch (error) {
            console.error('Error subiendo audio:', error);
            status.textContent = error.message || 'No se pudo subir el audio.';
        } finally {
            input.disabled = false;
        }
    });

    return group;
}

// =====================================
// SELECTORES DINÁMICOS DE PERSONAJES
// =====================================

function createCharacterSelect(container, label, value, options, onChange) {
    return appendSelect(
        container,
        label,
        value,
        [
            { value: '', label: 'Selecciona una opción' },
            ...options.map(item => ({
                value: item.id,
                label: item.name
            }))
        ],
        onChange
    );
}

async function renderCharacterControls(container, content, blockIndex) {
    container.replaceChildren();

    const { data: characters, error: characterError } = await supabase
        .from('characters')
        .select('id, name')
        .order('name');

    if (!container.isConnected) return;

    if (characterError) {
        console.error('Error cargando personajes:', characterError);
        showCharacterHint(container, 'No se pudieron cargar los personajes.');
        return;
    }

    createCharacterSelect(
        container,
        'Personaje',
        content.character_id,
        characters || [],
        async characterId => {
            const character = characters.find(item => item.id === characterId);

            content.character_id = characterId;
            content.character = character?.name || '';
            content.appearance_id = '';
            content.appearance = '';
            content.expression_id = '';
            content.expression = '';
            content.expression_image_path = '';

            updateBlock(blockIndex);
            renderProperties();
        }
    );

    if (!content.character_id) {
        showCharacterHint(container, 'Selecciona un personaje para continuar.');
        return;
    }

    const { data: appearances, error: appearanceError } = await supabase
        .from('character_appearances')
        .select('id, name')
        .eq('character_id', content.character_id)
        .order('sort_order')
        .order('name');

    if (!container.isConnected) return;

    if (appearanceError) {
        console.error('Error cargando apariencias:', appearanceError);
        showCharacterHint(container, 'No se pudieron cargar las apariencias.');
        return;
    }

    createCharacterSelect(
        container,
        'Apariencia',
        content.appearance_id,
        appearances || [],
        appearanceId => {
            const appearance = appearances.find(item => item.id === appearanceId);

            content.appearance_id = appearanceId;
            content.appearance = appearance?.name || '';
            content.expression_id = '';
            content.expression = '';
            content.expression_image_path = '';

            updateBlock(blockIndex);
            renderProperties();
        }
    );

    if (!content.appearance_id) {
        showCharacterHint(container, 'Selecciona una apariencia para continuar.');
        return;
    }

    const { data: expressions, error: expressionError } = await supabase
        .from('character_expressions')
        .select('id, name, image_path')
        .eq('appearance_id', content.appearance_id)
        .order('sort_order')
        .order('name');

    if (!container.isConnected) return;

    if (expressionError) {
        console.error('Error cargando expresiones:', expressionError);
        showCharacterHint(container, 'No se pudieron cargar las expresiones.');
        return;
    }

    createCharacterSelect(
        container,
        'Expresión',
        content.expression_id,
        expressions || [],
        expressionId => {
            const expression = expressions.find(item => item.id === expressionId);

            content.expression_id = expressionId;
            content.expression = expression?.name || '';
            content.expression_image_path = expression?.image_path || '';

            updateBlock(blockIndex);
            renderProperties();
        }
    );

    if (!content.expression_id) {
        showCharacterHint(container, 'Selecciona una expresión para completar el personaje.');
        return;
    }

    const expression = expressions.find(
        item => item.id === content.expression_id
    );

    if (expression?.image_path) {
        const preview = createElement('div', 'studio-character-preview');

        const image = document.createElement('img');
        image.alt = `Expresión: ${expression.name}`;

        try {
            image.src = await getAssetUrl(expression.image_path);

            if (
                !container.isConnected ||
                content.expression_id !== expression.id
            ) return;

            preview.appendChild(image);
            container.appendChild(preview);

        } catch (error) {
            console.error('Error cargando sprite:', error);
            showCharacterHint(container, 'No se pudo cargar la imagen de esta expresión.');
        }
    }
}

function showCharacterHint(container, message) {
    const hint = createElement(
        'p',
        'studio-inspector-note',
        message
    );

    container.appendChild(hint);
}

// =====================================
// POSICIÓN Y ESCALA DE PERSONAJES
// =====================================

function appendCharacterTransformControls(container, content, blockIndex) {
    const section = createElement(
        'div',
        'studio-character-transform'
    );

    section.appendChild(
        createElement(
            'h3',
            'studio-inspector-section-title',
            'Posición en el escenario'
        )
    );

    const xInput = appendNumberField(
        section,
        'Horizontal (X %)',
        content.x ?? 50,
        value => {
            content.x = Math.min(100, value);
            updateBlock(blockIndex);
        },
        0,
        100
    );

    const yInput = appendNumberField(
        section,
        'Vertical (Y %)',
        content.y ?? 80,
        value => {
            content.y = Math.min(100, value);
            updateBlock(blockIndex);
        },
        0,
        100
    );

    const scaleInput = appendNumberField(
        section,
        'Tamaño (escala)',
        content.scale ?? 1,
        value => {
            content.scale = Math.min(3, value);
            updateBlock(blockIndex);
        },
        0.1,
        3,
        0.1
    );

    xInput.dataset.transform = 'x';
    yInput.dataset.transform = 'y';
    scaleInput.dataset.transform = 'scale';

    const centerButton = createElement(
        'button',
        'archive-button',
        'Centrar personaje'
    );

    centerButton.type = 'button';

    centerButton.addEventListener('click', () => {
        content.x = 50;
        content.y = 80;

        renderProperties();
        renderCanvas();
        markUnsaved();
    });

    section.appendChild(centerButton);
    container.appendChild(section);
}

function appendNumberField(
    container,
    labelText,
    value,
    onInput,
    min = 0,
    max = Infinity,
    step = 1
) {
    const group = createElement('div', 'form-group');
    const label = createElement('label', '', labelText);
    const input = document.createElement('input');

    input.type = 'number';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(value ?? min);

    input.addEventListener('input', () => {
        let number = Number(input.value);

        if (!Number.isFinite(number)) return;

        number = Math.max(min, Math.min(max, number));

        onInput(number);
    });

    group.append(label, input);
    container.appendChild(group);

    return input;
}

function updateBlock(index) {
    refreshBlockCard(index);
    renderTimeline();
    renderCanvas();
    markUnsaved();
}

// =====================================
// INSPECTOR DE PROPIEDADES
// =====================================

function renderProperties() {
    propertiesContent.replaceChildren();

    if (selectedBlockIndex === null || !blocks[selectedBlockIndex]) {
        showEmpty(propertiesContent, 'Selecciona un elemento para editarlo.');
        return;
    }

    const index = selectedBlockIndex;
    const block = blocks[index];
    const content = getBlockContent(block);
    const info = getBlockInfo(block);

    const heading = createElement('div', 'studio-inspector-heading');

    heading.append(
        createElement('span', 'studio-inspector-icon', info.icon),
        createElement('strong', '', info.label)
    );

    propertiesContent.appendChild(heading);

    appendSelect(
        propertiesContent,
        'Tipo de elemento',
        block.block_type,
        Object.entries(BLOCK_TYPES).map(([value, item]) => ({
            value,
            label: item.label
        })),
        value => {
            block.block_type = value;
            block.content = createDefaultContent(value);

            if (value === 'pause') block.duration_ms = 1000;

            renderBlocks();
            renderProperties();
            renderTimeline();
            renderCanvas();

            markUnsaved();
        }
    );

    // NARRACIÓN

    if (block.block_type === 'narration') {
        appendField(
            propertiesContent,
            'Texto narrativo',
            content.text,
            'Escribe lo que sucede...',
            value => {
                content.text = value;
                updateBlock(index);
            },
            true
        );
    }

    // DIÁLOGO

    if (block.block_type === 'dialogue') {
        appendField(
            propertiesContent,
            'Personaje',
            content.speaker,
            'Nombre del personaje',
            value => {
                content.speaker = value;
                updateBlock(index);
            }
        );

        appendField(
            propertiesContent,
            'Texto del diálogo',
            content.text,
            'Escribe lo que dice el personaje...',
            value => {
                content.text = value;
                updateBlock(index);
            },
            true
        );
    }

    // FONDO

    if (block.block_type === 'background') {
        appendImageUploadField(
            propertiesContent,
            'Imagen de fondo',
            content.text,
            value => {
                content.text = value;
                updateBlock(index);
            }
        );

        const note = createElement(
            'p',
            'studio-inspector-note',
            'La imagen se almacenará en la biblioteca privada de recursos de The Book of Relics.'
        );

        propertiesContent.appendChild(note);
    }

    // MOSTRAR PERSONAJE

    if (block.block_type === 'character_show') {
        const characterFields = createElement(
            'div',
            'studio-character-fields'
        );

        propertiesContent.appendChild(characterFields);

        renderCharacterControls(
            characterFields,
            content,
            index
        );

        appendCharacterTransformControls(
            propertiesContent,
            content,
            index
        );
    }

    // OCULTAR PERSONAJE

    if (block.block_type === 'character_hide') {
        renderHideCharacterControls(
            propertiesContent,
            content,
            index
        );
    }

    // MÚSICA Y SONIDOS

    // MÚSICA Y SONIDOS

if (block.block_type === 'music') {
    appendAudioUploadField(
        propertiesContent,
        'Archivo de música',
        content.text,
        'music',
        value => {
            content.text = value;
            updateBlock(index);
        }
    );
}

if (block.block_type === 'sound') {
    appendAudioUploadField(
        propertiesContent,
        'Archivo de sonido',
        content.text,
        'sounds',
        value => {
            content.text = value;
            updateBlock(index);
        }
    );
}

if (['music', 'sound'].includes(block.block_type)) {
    const volumeGroup = createElement('div', 'form-group');
    const volumeLabel = createElement('label', '', 'Volumen');

    const volume = document.createElement('input');
    volume.type = 'range';
    volume.min = '0';
    volume.max = '1';
    volume.step = '0.05';
    volume.value = content.volume ?? 1;

    const volumeValue = createElement(
        'small',
        'studio-upload-status',
        `${Math.round((content.volume ?? 1) * 100)} %`
    );

    volume.addEventListener('input', () => {
        content.volume = Number(volume.value);
        volumeValue.textContent = `${Math.round(content.volume * 100)} %`;
        updateBlock(index);
    });

    volumeGroup.append(volumeLabel, volume, volumeValue);
    propertiesContent.appendChild(volumeGroup);
}

    // TRANSICIONES

    if (block.block_type === 'transition') {
        appendSelect(
            propertiesContent,
            'Efecto',
            content.effect || 'fade',
            [
                { value: 'fade', label: 'Fundido' },
                { value: 'fade_black', label: 'Fundido a negro' },
                { value: 'fade_white', label: 'Fundido a blanco' },
                { value: 'slide_left', label: 'Deslizar izquierda' },
                { value: 'slide_right', label: 'Deslizar derecha' }
            ],
            value => {
                content.effect = value;
                updateBlock(index);
            }
        );
    }

    // DECISIONES

    if (block.block_type === 'choice') {
        appendField(
            propertiesContent,
            'Pregunta',
            content.text,
            '¿Qué debería hacer el lector?',
            value => {
                content.text = value;
                updateBlock(index);
            },
            true
        );

        appendField(
            propertiesContent,
            'Opciones (una por línea)',
            (content.options || []).join('\n'),
            'Continuar\nVolver',
            value => {
                content.options = value
                    .split('\n')
                    .map(item => item.trim())
                    .filter(Boolean);

                updateBlock(index);
            },
            true
        );
    }

    // PAUSAS

    if (block.block_type === 'pause') {
        appendNumberField(
            propertiesContent,
            'Duración de la pausa (milisegundos)',
            block.duration_ms || 1000,
            value => {
                block.duration_ms = value;
                updateBlock(index);
            }
        );
    }

    // TEMPORALIZACIÓN

    const timingHeading = createElement(
        'h3',
        'studio-inspector-section-title',
        'Temporización'
    );

    propertiesContent.appendChild(timingHeading);

    appendNumberField(
        propertiesContent,
        'Inicio (ms)',
        block.start_ms || 0,
        value => {
            block.start_ms = value;
            renderTimeline();
            markUnsaved();
        }
    );

    if (block.block_type !== 'pause') {
        appendNumberField(
            propertiesContent,
            'Duración (ms)',
            block.duration_ms || 0,
            value => {
                block.duration_ms = value;
                renderTimeline();
                markUnsaved();
            }
        );
    }

    const position = createElement(
        'p',
        'studio-inspector-note',
        `Posición en la secuencia: ${index + 1} de ${blocks.length}`
    );

    propertiesContent.appendChild(position);
}

// SELECTOR PARA OCULTAR PERSONAJES

async function renderHideCharacterControls(container, content, blockIndex) {
    const { data: characters, error } = await supabase
        .from('characters')
        .select('id, name')
        .order('name');

    if (!container.isConnected) return;

    if (error) {
        console.error('Error cargando personajes:', error);
        showCharacterHint(container, 'No se pudieron cargar los personajes.');
        return;
    }

    createCharacterSelect(
        container,
        'Personaje que se ocultará',
        content.character_id,
        characters || [],
        characterId => {
            const character = characters.find(item => item.id === characterId);

            content.character_id = characterId;
            content.character = character?.name || '';

            updateBlock(blockIndex);
        }
    );

    showCharacterHint(
        container,
        'Este bloque retirará del escenario al personaje seleccionado.'
    );
}

// LÍNEA TEMPORAL

function renderTimeline() {
    if (!timelineContent) return;

    timelineContent.replaceChildren();

    if (blocks.length === 0) {
        showEmpty(timelineContent, 'Añade elementos para construir la línea temporal.');
        return;
    }

    const track = createElement('div', 'studio-timeline-track');

    blocks.forEach((block, index) => {
        const info = getBlockInfo(block);

        const item = createElement(
            'button',
            'studio-timeline-item' +
            (selectedBlockIndex === index ? ' active' : '')
        );

        item.type = 'button';

        item.append(
            createElement('span', 'studio-timeline-number', String(index + 1).padStart(2, '0')),
            createElement('span', 'studio-timeline-icon', info.icon),
            createElement('strong', '', info.label),
            createElement(
                'small',
                '',
                `${block.start_ms || 0} ms · ${block.duration_ms || 0} ms`
            )
        );

        item.addEventListener('click', () => {
            selectedBlockIndex = index;
            renderBlocks();
            renderProperties();
            renderTimeline();
        });

        track.appendChild(item);
    });

    timelineContent.appendChild(track);
}

// =====================================
// ESCENARIO: PERSONAJES Y FONDOS
// =====================================

async function renderCanvas() {
    if (!canvasBackground || !canvasDialogue) return;

    const renderVersion = ++canvasRenderVersion;

    canvasBackground.replaceChildren();

    // FONDO

    const backgroundBlock = [...blocks]
        .reverse()
        .find(block => block.block_type === 'background');

    const backgroundPath = backgroundBlock?.content?.text;

    if (backgroundPath) {
        try {
            const imageUrl = await getAssetUrl(backgroundPath);

            if (renderVersion !== canvasRenderVersion) return;

            const image = createElement('img', 'studio-canvas-image');
            image.src = imageUrl;
            image.alt = 'Fondo de la escena';

            canvasBackground.appendChild(image);

        } catch (error) {
            console.error('Error mostrando el fondo:', error);

            if (renderVersion !== canvasRenderVersion) return;

            const placeholder = createElement(
                'div',
                'studio-canvas-placeholder'
            );

            placeholder.append(
                createElement('span', '', '⚠'),
                createElement('h3', '', 'No se pudo cargar el fondo'),
                createElement('p', '', 'Comprueba que el recurso sigue disponible.')
            );

            canvasBackground.appendChild(placeholder);
        }

    } else {
        const placeholder = createElement(
            'div',
            'studio-canvas-placeholder'
        );

        placeholder.append(
            createElement('span', '', '✧'),
            createElement('h3', '', 'Tu historia comienza aquí'),
            createElement('p', '', 'Añade un fondo para construir el escenario.')
        );

        canvasBackground.appendChild(placeholder);
    }

    // CALCULAR PERSONAJES VISIBLES SEGÚN EL ORDEN DE LOS BLOQUES

    const visibleCharacters = new Map();

    blocks.forEach((block, index) => {
        const content = getBlockContent(block);

        if (block.block_type === 'character_show') {
            const characterKey =
                content.character_id ||
                content.character ||
                block.id;

            visibleCharacters.set(characterKey, {
                block,
                content,
                index
            });
        }

        if (block.block_type === 'character_hide') {
            const characterKey =
                content.character_id ||
                content.character;

            if (characterKey) {
                visibleCharacters.delete(characterKey);

                // Compatibilidad con bloques antiguos que solo guardaban el nombre.
                for (const [key, characterData] of visibleCharacters.entries()) {
                    if (
                        characterData.content.character === content.character
                    ) {
                        visibleCharacters.delete(key);
                    }
                }
            }
        }
    });

    // DIBUJAR SPRITES

    let layer = 2;

    for (const [characterKey, characterData] of visibleCharacters.entries()) {
        if (renderVersion !== canvasRenderVersion) return;

        const content = characterData.content;

        let imagePath = content.expression_image_path;

        // Recuperar la ruta desde Supabase si no está guardada en el bloque.
        if (!imagePath && content.expression_id) {
            const { data, error } = await supabase
                .from('character_expressions')
                .select('image_path')
                .eq('id', content.expression_id)
                .maybeSingle();

            if (error) {
                console.error('Error recuperando expresión:', error);
                continue;
            }

            imagePath = data?.image_path || '';
        }

        if (!imagePath) continue;

        try {
            const imageUrl = await getAssetUrl(imagePath);

            if (renderVersion !== canvasRenderVersion) return;

            const sprite = document.createElement('img');

            sprite.className = 'studio-canvas-character';
            sprite.src = imageUrl;
            sprite.alt = content.character || 'Personaje';
            sprite.draggable = false;

            const x = Math.min(100, Math.max(0, Number(content.x ?? 50)));
            const y = Math.min(100, Math.max(0, Number(content.y ?? 80)));
            const scale = Math.min(3, Math.max(0.1, Number(content.scale ?? 1)));

            sprite.style.left = `${x}%`;
            sprite.style.top = `${y}%`;
            sprite.style.transform =
                `translate(-50%, -50%) scale(${scale})`;

            sprite.style.zIndex = String(layer++);

            sprite.dataset.characterKey = characterKey;

            sprite.addEventListener('pointerdown', event => {
                startCharacterDrag(
                    event,
                    sprite,
                    content,
                    characterData.index
                );
            });

            canvasBackground.appendChild(sprite);

        } catch (error) {
            console.error('Error cargando sprite del personaje:', error);
        }
    }

    if (renderVersion !== canvasRenderVersion) return;

    // DIÁLOGO Y NARRACIÓN

    const dialogueBlock = blocks.find(
        block => block.block_type === 'dialogue'
    );

    const narrationBlock = blocks.find(
        block => block.block_type === 'narration'
    );

    const speaker = canvasDialogue.querySelector('.studio-preview-speaker');
    const text = canvasDialogue.querySelector('p');

    if (dialogueBlock) {
        if (speaker) {
            speaker.textContent =
                dialogueBlock.content?.speaker || 'Personaje';
        }

        if (text) {
            text.textContent =
                dialogueBlock.content?.text || 'Diálogo vacío';
        }

    } else if (narrationBlock) {
        if (speaker) speaker.textContent = 'NARRACIÓN';

        if (text) {
            text.textContent =
                narrationBlock.content?.text || 'Narración vacía';
        }

    } else {
        if (speaker) speaker.textContent = 'PREVISUALIZACIÓN';
        if (text) text.textContent = 'El texto aparecerá aquí.';
    }
}

// =====================================
// ARRASTRAR PERSONAJES CON EL RATÓN
// =====================================

function startCharacterDrag(event, sprite, content, blockIndex) {
    if (event.button !== 0) return;

    event.preventDefault();
    event.stopPropagation();

    const canvasRect = canvasBackground.getBoundingClientRect();

    if (!canvasRect.width || !canvasRect.height) return;

    sprite.setPointerCapture(event.pointerId);

    const updatePosition = pointerEvent => {
        const x = Math.min(
            100,
            Math.max(
                0,
                ((pointerEvent.clientX - canvasRect.left) / canvasRect.width) * 100
            )
        );

        const y = Math.min(
            100,
            Math.max(
                0,
                ((pointerEvent.clientY - canvasRect.top) / canvasRect.height) * 100
            )
        );

        content.x = Number(x.toFixed(2));
        content.y = Number(y.toFixed(2));

        sprite.style.left = `${content.x}%`;
        sprite.style.top = `${content.y}%`;

        // Actualizar los campos del inspector sin reconstruirlo durante el arrastre.
        if (selectedBlockIndex === blockIndex) {
            const xInput = propertiesContent.querySelector('[data-transform="x"]');
            const yInput = propertiesContent.querySelector('[data-transform="y"]');

            if (xInput) xInput.value = content.x;
            if (yInput) yInput.value = content.y;
        }
    };

    const finishDrag = () => {
        sprite.removeEventListener('pointermove', updatePosition);
        sprite.removeEventListener('pointerup', finishDrag);
        sprite.removeEventListener('pointercancel', finishDrag);

        markUnsaved();
        refreshBlockCard(blockIndex);
    };

    sprite.addEventListener('pointermove', updatePosition);
    sprite.addEventListener('pointerup', finishDrag);
    sprite.addEventListener('pointercancel', finishDrag);
}

// PREVISUALIZACIÓN COMPLETA

function renderPreview() {
    previewContent.replaceChildren();

    const title = createElement(
        'h2',
        '',
        sceneTitle.value || 'Escena sin título'
    );

    previewContent.appendChild(title);

    if (blocks.length === 0) {
        showEmpty(previewContent, 'Esta escena todavía no tiene contenido.');
        return;
    }

    blocks.forEach(block => {
        const content = getBlockContent(block);
        const info = getBlockInfo(block);

        if (block.block_type === 'narration') {
            const paragraph = createElement(
                'p',
                'studio-preview-narration',
                content.text || ''
            );

            previewContent.appendChild(paragraph);
        }

        else if (block.block_type === 'dialogue') {
            const dialogue = createElement('div', 'studio-preview-dialogue');

            dialogue.append(
                createElement(
                    'strong',
                    '',
                    content.speaker || 'Personaje'
                ),
                createElement('p', '', content.text || '')
            );

            previewContent.appendChild(dialogue);
        }

        else if (block.block_type === 'pause') {
            previewContent.appendChild(
                createElement(
                    'p',
                    'studio-preview-marker',
                    `⏱ Pausa: ${block.duration_ms || 0} ms`
                )
            );
        }

        else if (block.block_type === 'choice') {
            const choice = createElement('div', 'studio-preview-choice');

            choice.appendChild(
                createElement('strong', '', content.text || 'Decisión')
            );

            (content.options || []).forEach(option => {
                choice.appendChild(
                    createElement('p', '', `◇ ${option}`)
                );
            });

            previewContent.appendChild(choice);
        }

        else {
            previewContent.appendChild(
                createElement(
                    'p',
                    'studio-preview-marker',
                    `${info.icon} ${info.label}: ${content.text || content.character || 'Sin configurar'}`
                )
            );
        }
    });
}

// GUARDAR ESCENA Y BLOQUES

async function saveScene() {
    if (!currentChapterId || !selectedScene) return;

    const title = sceneTitle.value.trim();

    if (!title) {
        alert('La escena necesita un título.');
        return;
    }

    saveSceneButton.disabled = true;
    setSaveStatus('Guardando...');

    try {
        let sceneId = selectedScene.id;

        const sceneData = {
            chapter_id: currentChapterId,
            title,
            sort_order: Math.max(0, scenes.indexOf(selectedScene))
        };

        if (sceneId) {
            const { error } = await supabase
                .from('scenes')
                .update(sceneData)
                .eq('id', sceneId);

            if (error) throw error;

        } else {
            const { data, error } = await supabase
                .from('scenes')
                .insert([sceneData])
                .select()
                .single();

            if (error) throw error;

            sceneId = data.id;
            selectedScene.id = sceneId;
            sceneIdInput.value = sceneId;
        }

        const { data: oldBlocks, error: oldBlocksError } = await supabase
            .from('scene_blocks')
            .select('id')
            .eq('scene_id', sceneId);

        if (oldBlocksError) throw oldBlocksError;

        const blocksToSave = blocks.map((block, index) => ({
            id: block.id,
            scene_id: sceneId,
            block_type: block.block_type,
            content: block.content || {},
            sort_order: index,
            start_ms: block.start_ms || 0,
            duration_ms: block.duration_ms || 0
        }));

        if (blocksToSave.length > 0) {
            const { error } = await supabase
                .from('scene_blocks')
                .upsert(blocksToSave, { onConflict: 'id' });

            if (error) throw error;
        }

        const currentIds = new Set(
            blocksToSave.map(block => block.id)
        );

        const removedIds = (oldBlocks || [])
            .map(block => block.id)
            .filter(id => !currentIds.has(id));

        if (removedIds.length > 0) {
            const { error } = await supabase
                .from('scene_blocks')
                .delete()
                .in('id', removedIds);

            if (error) throw error;
        }

        selectedScene.title = title;

        blocks.forEach((block, index) => {
            block.scene_id = sceneId;
            block.sort_order = index;
        });

        renderScenes();
        renderBlocks();
        renderTimeline();
        renderCanvas();

        setSaveStatus('✓ Guardado correctamente');

    } catch (error) {
        console.error('Error guardando escena:', error);

        setSaveStatus('Error al guardar');

        alert('No se pudo guardar la escena:\n' + error.message);

    } finally {
        saveSceneButton.disabled = !selectedScene;
    }
}

// =====================================
// REPRODUCTOR DE ESCENAS
// =====================================

let player = null;
let playerAudio = null;
let playerTimer = null;

function addPlayerStyles() {
    if (document.getElementById('relics-player-styles')) return;

    const style = document.createElement('style');
    style.id = 'relics-player-styles';

    style.textContent = `
        .relics-player-overlay {
            position: fixed;
            inset: 0;
            z-index: 99999;
            background: rgba(8, 8, 10, .96);
            display: flex;
            flex-direction: column;
            padding: 20px;
            color: #eee5d5;
            font-family: inherit;
        }

        .relics-player-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            margin-bottom: 16px;
        }

        .relics-player-header h2 {
            margin: 0;
            color: #c6a66b;
            font-size: 17px;
        }

        .relics-player-close {
            border: 1px solid rgba(198,166,107,.35);
            background: transparent;
            color: #eee5d5;
            padding: 9px 15px;
            cursor: pointer;
            border-radius: 6px;
        }

        .relics-player-stage {
            position: relative;
            flex: 1;
            min-height: 0;
            overflow: hidden;
            background: #171614;
            border: 1px solid rgba(198,166,107,.2);
            border-radius: 8px;
            isolation: isolate;
        }

        .relics-player-background {
            position: absolute;
            inset: 0;
            width: 100%;
            height: 100%;
            object-fit: cover;
            z-index: 0;
        }

        .relics-player-character {
            position: absolute;
            height: 85%;
            max-width: 35%;
            width: auto;
            object-fit: contain;
            object-position: center bottom;
            transform: translate(-50%, -50%);
            pointer-events: none;
            user-select: none;
        }

        .relics-player-empty {
            position: absolute;
            inset: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            color: #9c927f;
            text-align: center;
            padding: 20px;
        }

        .relics-player-dialogue {
            position: absolute;
            z-index: 100;
            left: 4%;
            right: 4%;
            bottom: 4%;
            padding: 18px 22px;
            background: rgba(13, 13, 15, .91);
            border: 1px solid rgba(198,166,107,.55);
            border-radius: 8px;
            backdrop-filter: blur(8px);
            min-height: 100px;
        }

        .relics-player-speaker {
            color: #c6a66b;
            font-weight: 700;
            margin-bottom: 9px;
        }

        .relics-player-dialogue p {
            color: #f2eadc;
            margin: 0;
            white-space: pre-wrap;
            line-height: 1.6;
        }

        .relics-player-controls {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 10px;
            padding-top: 16px;
            flex-wrap: wrap;
        }

        .relics-player-controls button,
        .relics-player-choice button {
            border: 1px solid rgba(198,166,107,.4);
            background: #25221e;
            color: #eee5d5;
            padding: 10px 17px;
            border-radius: 6px;
            cursor: pointer;
        }

        .relics-player-controls button:hover,
        .relics-player-choice button:hover {
            background: #453a2b;
        }

        .relics-player-controls button:disabled {
            opacity: .35;
            cursor: not-allowed;
        }

        .relics-player-counter {
            color: #a99d88;
            font-size: 12px;
            min-width: 100px;
            text-align: center;
        }

        .relics-player-choice {
            display: flex;
            flex-wrap: wrap;
            gap: 9px;
            margin-top: 14px;
        }

        .relics-player-transition {
            animation: relics-player-fade .45s ease;
        }

        @keyframes relics-player-fade {
            from { opacity: 0; }
            to { opacity: 1; }
        }

        .relics-player-narration {
            color: #e6d9c2;
            font-style: italic;
        }

        @media (max-width: 700px) {
            .relics-player-overlay { padding: 10px; }
            .relics-player-dialogue { left: 2%; right: 2%; bottom: 2%; }
            .relics-player-character { max-width: 55%; }
        }
    `;

    document.head.appendChild(style);
}

function stopPlayerAudio() {
    if (playerAudio) {
        playerAudio.pause();
        playerAudio.src = '';
        playerAudio = null;
    }
}

function closeScenePlayer() {
    if (!player) return;

    if (playerTimer) {
        clearTimeout(playerTimer);
        playerTimer = null;
    }

    stopPlayerAudio();

    player.remove();
    player = null;
}

function createPlayerElement(tag, className, text = '') {
    const element = document.createElement(tag);

    if (className) element.className = className;
    if (text !== '') element.textContent = text;

    return element;
}

async function getPlayerImage(path) {
    if (!path) return null;

    try {
        return await getAssetUrl(path);
    } catch (error) {
        console.error('Error cargando recurso del reproductor:', error);
        return null;
    }
}

async function openScenePlayer() {
    if (!selectedScene) {
        alert('Primero selecciona una escena.');
        return;
    }

    if (blocks.length === 0) {
        alert('Esta escena no tiene bloques para reproducir.');
        return;
    }

    closeScenePlayer();
    addPlayerStyles();

    player = createPlayerElement('div', 'relics-player-overlay');

    const header = createPlayerElement('div', 'relics-player-header');

    const heading = createPlayerElement(
        'h2',
        '',
        `THE BOOK OF RELICS · ${sceneTitle.value || 'Escena'}`
    );

    const closeButton = createPlayerElement(
        'button',
        'relics-player-close',
        'Cerrar ✕'
    );

    closeButton.type = 'button';
    closeButton.addEventListener('click', closeScenePlayer);

    header.append(heading, closeButton);

    const stage = createPlayerElement('div', 'relics-player-stage');

    const controls = createPlayerElement(
        'div',
        'relics-player-controls'
    );

    const previousButton = createPlayerElement('button', '', '◀ Anterior');
    const playButton = createPlayerElement('button', '', '▶ Reproducir');
    const nextButton = createPlayerElement('button', '', 'Siguiente ▶');
    const restartButton = createPlayerElement('button', '', '↻ Reiniciar');
    const counter = createPlayerElement(
        'span',
        'relics-player-counter',
        ''
    );

    previousButton.type = 'button';
    playButton.type = 'button';
    nextButton.type = 'button';
    restartButton.type = 'button';

    controls.append(
        previousButton,
        playButton,
        nextButton,
        restartButton,
        counter
    );

    player.append(header, stage, controls);
    document.body.appendChild(player);

    const state = {
        index: 0,
        playing: false,
        generation: 0,
        background: null,
        characters: new Map()
    };

    function resetPlayerState() {
        state.background = null;
        state.characters.clear();
    }

    async function applyPlayerBlock(block) {
        const content = block.content || {};

        if (block.block_type === 'background') {
            state.background = content.text || null;
        }

        if (block.block_type === 'character_show') {
            const key = content.character_id || content.character || block.id;

            state.characters.set(key, {
                ...content,
                id: key
            });
        }

        if (block.block_type === 'character_hide') {
            const key = content.character_id || content.character;

            if (key) {
                state.characters.delete(key);

                for (const [characterKey, character] of state.characters) {
                    if (character.character === content.character) {
                        state.characters.delete(characterKey);
                    }
                }
            }
        }
    }

    async function buildVisualState(targetIndex) {
        resetPlayerState();

        for (let i = 0; i <= targetIndex; i++) {
            await applyPlayerBlock(blocks[i]);
        }
    }

    async function renderPlayer() {
        if (!player) return;

        const generation = ++state.generation;

        stopPlayerAudio();

        stage.replaceChildren();

        const currentBlock = blocks[state.index];
        const content = currentBlock?.content || {};

        await buildVisualState(state.index);

        if (!player || generation !== state.generation) return;

        // FONDO

        if (state.background) {
            const url = await getPlayerImage(state.background);

            if (!player || generation !== state.generation) return;

            if (url) {
                const background = createPlayerElement(
                    'img',
                    'relics-player-background'
                );

                background.src = url;
                background.alt = 'Escenario';

                stage.appendChild(background);
            }
        }

        if (!state.background) {
            stage.appendChild(
                createPlayerElement(
                    'div',
                    'relics-player-empty',
                    'The Book of Relics'
                )
            );
        }

        // PERSONAJES

        let layer = 2;

        for (const character of state.characters.values()) {
            let imagePath = character.expression_image_path;

            if (!imagePath && character.expression_id) {
                const { data } = await supabase
                    .from('character_expressions')
                    .select('image_path')
                    .eq('id', character.expression_id)
                    .maybeSingle();

                imagePath = data?.image_path || '';
            }

            const url = await getPlayerImage(imagePath);

            if (!player || generation !== state.generation) return;
            if (!url) continue;

            const sprite = createPlayerElement(
                'img',
                'relics-player-character'
            );

            sprite.src = url;
            sprite.alt = character.character || 'Personaje';
            sprite.draggable = false;

            const x = Math.max(0, Math.min(100, Number(character.x ?? 50)));
            const y = Math.max(0, Math.min(100, Number(character.y ?? 80)));
            const scale = Math.max(0.1, Math.min(3, Number(character.scale ?? 1)));

            sprite.style.left = `${x}%`;
            sprite.style.top = `${y}%`;
            sprite.style.transform =
                `translate(-50%, -50%) scale(${scale})`;

            sprite.style.zIndex = String(layer++);

            stage.appendChild(sprite);
        }

        if (!player || generation !== state.generation) return;

        // CAJA DE TEXTO

        const dialogueBox = createPlayerElement(
            'div',
            'relics-player-dialogue'
        );

        const speaker = createPlayerElement(
            'div',
            'relics-player-speaker'
        );

        const dialogueText = createPlayerElement('p', '');

        if (currentBlock.block_type === 'dialogue') {
            speaker.textContent = content.speaker || 'Personaje';
            dialogueText.textContent = content.text || '';

        } else if (currentBlock.block_type === 'narration') {
            speaker.textContent = 'NARRACIÓN';
            dialogueText.textContent = content.text || '';
            dialogueText.classList.add('relics-player-narration');

        } else if (currentBlock.block_type === 'choice') {
            speaker.textContent = 'DECISIÓN';
            dialogueText.textContent = content.text || 'Elige una opción.';

        } else if (currentBlock.block_type === 'pause') {
            speaker.textContent = 'PAUSA';
            dialogueText.textContent = 'La escena continúa en un instante...';

        } else {
            speaker.textContent = 'THE BOOK OF RELICS';
            dialogueText.textContent = '';
        }

        dialogueBox.append(speaker, dialogueText);

        // OPCIONES DE DECISIÓN

        if (currentBlock.block_type === 'choice') {
            const choices = createPlayerElement(
                'div',
                'relics-player-choice'
            );

            (content.options || []).forEach(option => {
                const choiceButton = createPlayerElement(
                    'button',
                    '',
                    option
                );

                choiceButton.type = 'button';

                choiceButton.addEventListener('click', () => {
                    stopPlayer();
                    advancePlayer();
                });

                choices.appendChild(choiceButton);
            });

            dialogueBox.appendChild(choices);
        }

        stage.appendChild(dialogueBox);

        // AUDIO

        if (
            ['music', 'sound'].includes(currentBlock.block_type) &&
            content.text
        ) {
            try {
                const audioUrl = await getAssetUrl(content.text);

                if (!player || generation !== state.generation) return;

                playerAudio = new Audio(audioUrl);
                playerAudio.volume = Math.max(
                    0,
                    Math.min(1, Number(content.volume ?? 1))
                );

                playerAudio.loop = currentBlock.block_type === 'music';

                playerAudio.play().catch(error => {
                    console.warn('El navegador no permitió reproducir el audio:', error);
                });

            } catch (error) {
                console.error('No se pudo cargar el audio:', error);
            }
        }

        // TRANSICIÓN

        if (currentBlock.block_type === 'transition') {
            stage.classList.add('relics-player-transition');
        }

        counter.textContent =
            `${state.index + 1} / ${blocks.length}`;

        previousButton.disabled = state.index === 0;
        nextButton.disabled = state.index >= blocks.length - 1;

        if (currentBlock.block_type === 'pause' && state.playing) {
            const duration = Math.max(
                0,
                Number(currentBlock.duration_ms || 1000)
            );

            playerTimer = setTimeout(() => {
                if (state.playing) advancePlayer();
            }, duration);
        }
    }

    function stopPlayer() {
        state.playing = false;

        if (playerTimer) {
            clearTimeout(playerTimer);
            playerTimer = null;
        }

        playButton.textContent = '▶ Reproducir';
    }

    async function advancePlayer() {
        if (state.index >= blocks.length - 1) {
            stopPlayer();
            return;
        }

        state.index++;
        await renderPlayer();

        if (state.playing) {
            const block = blocks[state.index];

            if (
                block.block_type === 'dialogue' ||
                block.block_type === 'narration' ||
                block.block_type === 'choice'
            ) {
                // El texto espera a que el lector avance.
                stopPlayer();
            } else if (block.block_type === 'pause') {
                // La pausa se gestiona en renderPlayer.
            } else {
                playerTimer = setTimeout(() => {
                    if (state.playing) advancePlayer();
                }, 350);
            }
        }
    }

    async function startPlayer() {
        if (state.playing) {
            stopPlayer();
            return;
        }

        state.playing = true;
        playButton.textContent = 'Ⅱ Pausar';

        if (
            blocks[state.index].block_type === 'dialogue' ||
            blocks[state.index].block_type === 'narration' ||
            blocks[state.index].block_type === 'choice'
        ) {
            playerTimer = setTimeout(() => {
                if (state.playing) advancePlayer();
            }, 3500);
        } else {
            advancePlayer();
        }
    }

    previousButton.addEventListener('click', async () => {
        stopPlayer();

        if (state.index > 0) {
            state.index--;
            await renderPlayer();
        }
    });

    nextButton.addEventListener('click', async () => {
        stopPlayer();
        await advancePlayer();
    });

    playButton.addEventListener('click', startPlayer);

    restartButton.addEventListener('click', async () => {
        stopPlayer();
        state.index = 0;
        await renderPlayer();
    });

    await renderPlayer();
}

// EVENTOS

storySelect.addEventListener('change', () => {
    loadArcs(storySelect.value);
});

arcSelect.addEventListener('change', () => {
    loadChapters(arcSelect.value);
});

chapterSelect.addEventListener('change', () => {
    loadScenes(chapterSelect.value);
});

newSceneButton.addEventListener('click', createNewScene);

addBlockButton.addEventListener('click', openBlockPicker);

saveSceneButton.addEventListener('click', saveScene);

previewButton.addEventListener('click', openScenePlayer);

sceneTitle.addEventListener('input', () => {
    if (!selectedScene) return;

    selectedScene.title = sceneTitle.value;
    currentSceneTitle.textContent = sceneTitle.value || 'Nueva escena';

    renderScenes();
    markUnsaved();
});

document.getElementById('scene-form').addEventListener('submit', event => {
    event.preventDefault();
});

// INICIO

const user = await requireAdmin();

if (user) {
    await initializeEditor();
}
