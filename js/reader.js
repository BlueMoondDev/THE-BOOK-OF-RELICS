
import { supabase } from './supabase.js';
import { getAssetUrl } from './storage.js';

// ==========================================
// THE BOOK OF RELICS
// VISUAL NOVEL READER
// ==========================================

// ELEMENTOS HTML

const stage = document.getElementById('reader-stage');
const background = document.getElementById('reader-background');
const charactersContainer = document.getElementById('reader-characters');

const chapterIntro = document.getElementById('chapter-intro');
const chapterTitle = document.getElementById('chapter-title');

const dialogueBox = document.getElementById('dialogue-box');
const dialogueName = document.getElementById('dialogue-name');
const dialogueText = document.getElementById('dialogue-text');

const narrationBox = document.getElementById('narration-box');
const narrationText = document.getElementById('narration-text');

const loading = document.getElementById('reader-loading');

const previousButton = document.getElementById('reader-previous');
const nextButton = document.getElementById('reader-next');
const autoButton = document.getElementById('reader-auto');

const progressText = document.getElementById('reader-progress-text');
const progressFill = document.getElementById('reader-progress-fill');

const endActions = document.getElementById('reader-end-actions');
const backStoryButton = document.getElementById('reader-back-story');

// ESTADO

const params = new URLSearchParams(window.location.search);
const chapterId = params.get('chapter');

let scenes = [];
let blocks = [];

let currentSceneIndex = 0;
let currentBlockIndex = -1;

let isAutoPlaying = false;
let autoTimer = null;

const characterElements = new Map();

// ==========================================
// INICIO
// ==========================================

async function initializeReader() {
    try {
        if (!chapterId) {
            throw new Error('No se ha seleccionado ningún capítulo.');
        }

        await loadChapter();

        loading.classList.add('hidden');

        chapterIntro.classList.remove('hidden');

        setTimeout(() => {
            chapterIntro.classList.add('hidden');
            next();
        }, 2200);

    } catch (error) {
        console.error('Error iniciando lector:', error);
        loading.textContent = error.message;
    }
}

// ==========================================
// CARGAR CAPÍTULO
// ==========================================

async function loadChapter() {

    const { data: chapter, error: chapterError } = await supabase
        .from('chapters')
        .select('id, title, arc_id, status')
        .eq('id', chapterId)
        .eq('status', 'published')
        .maybeSingle();

    if (chapterError) throw chapterError;

    if (!chapter) {
        throw new Error('Este capítulo no existe o todavía no está publicado.');
    }

    chapterTitle.textContent = chapter.title;

    const { data: arc, error: arcError } = await supabase
        .from('story_arcs')
        .select('id, story_id')
        .eq('id', chapter.arc_id)
        .maybeSingle();

    if (arcError) throw arcError;
    if (!arc) throw new Error('No se ha encontrado el arco narrativo.');

    const { data: story, error: storyError } = await supabase
        .from('stories')
        .select('id, title, status')
        .eq('id', arc.story_id)
        .eq('status', 'published')
        .maybeSingle();

    if (storyError) throw storyError;
    if (!story) throw new Error('Esta historia no está publicada.');

    // ENLACE PARA VOLVER A LA HISTORIA

    if (backStoryButton) {
        backStoryButton.href = `story.html?id=${encodeURIComponent(story.id)}`;
    }

    const { data: sceneData, error: sceneError } = await supabase
        .from('scenes')
        .select('id, title, sort_order')
        .eq('chapter_id', chapterId)
        .order('sort_order', { ascending: true });

    if (sceneError) throw sceneError;

    scenes = sceneData || [];

    if (!scenes.length) {
        throw new Error('Este capítulo todavía no tiene escenas.');
    }

    blocks = [];

    for (const scene of scenes) {

        const { data: sceneBlocks, error: blocksError } = await supabase
            .from('scene_blocks')
            .select('*')
            .eq('scene_id', scene.id)
            .order('sort_order', { ascending: true });

        if (blocksError) throw blocksError;

        blocks.push(...(sceneBlocks || []));
    }

    if (!blocks.length) {
        throw new Error('Este capítulo todavía no contiene bloques narrativos.');
    }

    currentSceneIndex = 0;
    currentBlockIndex = -1;

    updateProgress();
}

// ==========================================
// NAVEGACIÓN
// ==========================================

function next() {

    stopAutoPlay();

    // Si estamos en la pantalla final, no avanzar.

    if (!endActions?.classList.contains('hidden')) {
        return;
    }

    if (currentBlockIndex + 1 >= blocks.length) {

        if (currentSceneIndex + 1 >= scenes.length) {
            showEnd();
            return;
        }

        currentSceneIndex++;
    }

    currentBlockIndex++;

    renderCurrentBlock();
}

function previous() {

    stopAutoPlay();

    // Ocultar pantalla final al retroceder.

    if (endActions) {
        endActions.classList.add('hidden');
    }

    if (currentBlockIndex <= 0) {

        if (currentSceneIndex <= 0) return;

        currentSceneIndex--;
        currentBlockIndex = 0;

    } else {
        currentBlockIndex--;
    }

    renderCurrentBlock();
}

function getCurrentBlock() {
    return blocks[currentBlockIndex];
}

// ==========================================
// RENDERIZAR BLOQUES
// ==========================================

async function renderCurrentBlock() {

    const block = getCurrentBlock();

    if (!block) return;

    hideTextBoxes();

    updateProgress();

    const content = block.content || {};

    try {

        switch (block.block_type) {

            case 'narration':
                renderNarration(content);
                break;

            case 'dialogue':
                await renderDialogue(content);
                break;

            case 'background':
                await renderBackground(content);
                break;

            case 'character_show':
                await renderCharacter(content);
                break;

            case 'character_hide':
                hideCharacter(content);
                break;

            case 'music':
                await renderMusic(content);
                break;

            case 'sound':
                await renderSound(content);
                break;

            case 'transition':
                await renderTransition(content);
                break;

            case 'pause':
                await renderPause(content);
                break;

            case 'choice':
                renderChoice(content);
                break;

            default:
                console.warn('Tipo de bloque desconocido:', block.block_type);
                next();
                return;
        }

        updateNavigation();

    } catch (error) {
        console.error('Error renderizando bloque:', error);
        dialogueBox.classList.remove('hidden');
        dialogueName.textContent = 'Sistema';
        dialogueText.textContent = 'No se ha podido cargar este elemento.';
    }
}

// ==========================================
// NARRACIÓN
// ==========================================

function renderNarration(content) {

    narrationText.textContent = content.text || '';

    narrationBox.classList.remove('hidden');
}

// ==========================================
// DIÁLOGO
// ==========================================

async function renderDialogue(content) {

    const character = await findCharacter(content);

    dialogueName.textContent =
        content.character_name ||
        character?.name ||
        '';

    dialogueText.textContent = content.text || '';

    dialogueBox.classList.remove('hidden');
}

// ==========================================
// FONDOS
// ==========================================

async function renderBackground(content) {

    const path = content.text || content.image_path || content.url;

    if (!path) return;

    const url = await resolveAsset(path);

    background.style.backgroundImage = `url("${url}")`;
}

// ==========================================
// PERSONAJES
// ==========================================

async function renderCharacter(content) {

    const character = await findCharacter(content);

    if (!character) {
        console.warn('No se encontró el personaje:', content);
        return;
    }

    const appearance = await findAppearance(character.id, content);

    if (!appearance) {
        console.warn('No se encontró una apariencia para:', character.name);
        return;
    }

    let imagePath = appearance.image_path;

    const expression = await findExpression(
        appearance.id,
        content
    );

    if (expression) {
        imagePath = expression.image_path;
    }

    if (!imagePath) return;

    const url = await resolveAsset(imagePath);

    let element = characterElements.get(character.id);

    if (!element) {

        element = document.createElement('img');

        element.className = 'reader-character';
        element.alt = character.name;

        charactersContainer.appendChild(element);

        characterElements.set(character.id, element);
    }

    element.src = url;

    const x = Number(content.x ?? 50);
    const y = Number(content.y ?? 0);
    const scale = Number(content.scale ?? 1);

    element.style.left = `${x}%`;
    element.style.bottom = `${y}%`;
    element.style.transform = `translateX(-50%) scale(${scale})`;

    element.classList.remove('hidden');
}

// ==========================================
// OCULTAR PERSONAJE
// ==========================================

async function hideCharacter(content) {

    const character = await findCharacter(content);

    if (!character) return;

    const element = characterElements.get(character.id);

    if (element) {
        element.classList.add('hidden');
    }
}

// ==========================================
// BUSCAR PERSONAJES
// ==========================================

async function findCharacter(content) {

    const characterId =
        content.character_id ||
        content.characterId;

    if (characterId) {

        const { data, error } = await supabase
            .from('characters')
            .select('id, name')
            .eq('id', characterId)
            .maybeSingle();

        if (error) throw error;

        return data;
    }

    if (content.character_name) {

        const { data, error } = await supabase
            .from('characters')
            .select('id, name')
            .eq('name', content.character_name)
            .limit(1)
            .maybeSingle();

        if (error) throw error;

        return data;
    }

    return null;
}

// ==========================================
// APARIENCIAS
// ==========================================

async function findAppearance(characterId, content) {

    const appearanceId =
        content.appearance_id ||
        content.appearanceId;

    let query = supabase
        .from('character_appearances')
        .select('id, image_path, name')
        .eq('character_id', characterId);

    if (appearanceId) {
        query = query.eq('id', appearanceId);
    }

    const { data, error } = await query
        .order('sort_order', { ascending: true })
        .limit(1)
        .maybeSingle();

    if (error) throw error;

    return data;
}

// ==========================================
// EXPRESIONES
// ==========================================

async function findExpression(appearanceId, content) {

    const expressionId =
        content.expression_id ||
        content.expressionId;

    const expressionName =
        content.expression_name ||
        content.expression;

    let query = supabase
        .from('character_expressions')
        .select('id, name, image_path')
        .eq('appearance_id', appearanceId);

    if (expressionId) {
        query = query.eq('id', expressionId);
    } else if (expressionName) {
        query = query.eq('name', expressionName);
    } else {
        return null;
    }

    const { data, error } = await query
        .limit(1)
        .maybeSingle();

    if (error) throw error;

    return data;
}

// ==========================================
// AUDIO
// ==========================================

let currentMusic = null;

async function renderMusic(content) {

    const path = content.text || content.audio_path || content.url;

    if (!path) return;

    const url = await resolveAsset(path);

    if (currentMusic) {
        currentMusic.pause();
    }

    currentMusic = new Audio(url);

    currentMusic.loop = content.loop !== false;
    currentMusic.volume = Math.min(1, Math.max(0, Number(content.volume ?? 0.5)));

    try {
        await currentMusic.play();
    } catch (error) {
        console.warn('El navegador ha bloqueado la reproducción automática:', error);
    }
}

async function renderSound(content) {

    const path = content.text || content.audio_path || content.url;

    if (!path) return;

    const url = await resolveAsset(path);

    const sound = new Audio(url);

    sound.volume = Math.min(1, Math.max(0, Number(content.volume ?? 1)));

    try {
        await sound.play();
    } catch (error) {
        console.warn('No se pudo reproducir el efecto:', error);
    }
}

// ==========================================
// TRANSICIONES
// ==========================================

async function renderTransition(content) {

    const type = content.transition_type || content.type || 'fade';

    if (type === 'fade' || type === 'fade_out') {

        stage.style.transition = 'opacity 0.5s ease';
        stage.style.opacity = '0';

        await wait(Number(content.duration_ms || 500));

        if (type === 'fade') {
            stage.style.opacity = '1';
        }
    }

    if (type === 'fade_in') {

        stage.style.transition = 'opacity 0.5s ease';
        stage.style.opacity = '0';

        await wait(Number(content.duration_ms || 500));

        stage.style.opacity = '1';
    }

    if (type === 'flash') {

        stage.style.filter = 'brightness(3)';

        await wait(Number(content.duration_ms || 250));

        stage.style.filter = '';
    }
}

// ==========================================
// PAUSAS
// ==========================================

async function renderPause(content) {

    const duration = Number(
        content.duration_ms ||
        content.duration ||
        1000
    );

    await wait(duration);

    if (isAutoPlaying) {
        next();
    }
}

// ==========================================
// ELECCIONES
// ==========================================

function renderChoice(content) {

    dialogueBox.classList.remove('hidden');

    dialogueName.textContent = 'DECISIÓN';

    dialogueText.textContent =
        content.text || '¿Qué camino elegirás?';

    // Las elecciones se conectarán cuando
    // implementemos el sistema de ramificaciones.
}

// ==========================================
// OCULTAR ELEMENTOS
// ==========================================

function hideTextBoxes() {

    dialogueBox.classList.add('hidden');
    narrationBox.classList.add('hidden');
}

// ==========================================
// PROGRESO
// ==========================================

function updateProgress() {

    const total = blocks.length;

    const current = Math.min(
        currentBlockIndex + 1,
        total
    );

    progressText.textContent = `${current} / ${total}`;

    const percentage = total
        ? (current / total) * 100
        : 0;

    progressFill.style.width = `${percentage}%`;
}

// ==========================================
// NAVEGACIÓN
// ==========================================

function updateNavigation() {

    previousButton.disabled =
        currentSceneIndex === 0 &&
        currentBlockIndex <= 0;

    nextButton.disabled = false;
}

// ==========================================
// FINAL DEL CAPÍTULO
// ==========================================

function showEnd() {

    stopAutoPlay();

    hideTextBoxes();

    chapterIntro.classList.remove('hidden');

    chapterTitle.textContent = 'Fin del capítulo';

    chapterIntro.querySelector('span').textContent =
        'THE BOOK OF RELICS';

    // Mostrar opciones de salida.

    if (endActions) {
        endActions.classList.remove('hidden');
    }

    nextButton.disabled = true;
    previousButton.disabled = false;
}

// ==========================================
// AUTOLECTURA
// ==========================================

function startAutoPlay() {

    // No iniciar autolectura en la pantalla final.

    if (!endActions?.classList.contains('hidden')) {
        return;
    }

    isAutoPlaying = true;

    autoButton.classList.add('active');

    autoTimer = setTimeout(() => {
        next();

        if (isAutoPlaying) {
            startAutoPlay();
        }

    }, 3500);
}

function stopAutoPlay() {

    isAutoPlaying = false;

    autoButton.classList.remove('active');

    clearTimeout(autoTimer);
    autoTimer = null;
}

function toggleAutoPlay() {

    if (isAutoPlaying) {
        stopAutoPlay();
    } else {
        startAutoPlay();
    }
}

// ==========================================
// UTILIDADES
// ==========================================

async function resolveAsset(path) {

    if (!path) return '';

    if (
        path.startsWith('http://') ||
        path.startsWith('https://') ||
        path.startsWith('data:')
    ) {
        return path;
    }

    return await getAssetUrl(path);
}

function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// ==========================================
// EVENTOS
// ==========================================

nextButton.addEventListener('click', next);
previousButton.addEventListener('click', previous);
autoButton.addEventListener('click', toggleAutoPlay);

stage.addEventListener('click', event => {

    if (
        event.target.closest('.reader-dialogue') ||
        event.target.closest('.reader-narration')
    ) {
        next();
    }
});

document.addEventListener('keydown', event => {

    if (event.code === 'Space' || event.code === 'ArrowRight') {

        event.preventDefault();

        next();
    }

    if (event.code === 'ArrowLeft') {
        previous();
    }
});

// ==========================================
// EJECUTAR
// ==========================================

initializeReader();
