
import { supabase } from './supabase.js';
import { getAssetUrl } from './storage.js';

// =====================================
// THE BOOK OF RELICS
// STORY PAGE
// =====================================

// ELEMENTOS HTML

const storyCover = document.getElementById('story-cover');
const storyCategory = document.getElementById('story-category');
const storyTitle = document.getElementById('story-title');
const storySubtitle = document.getElementById('story-subtitle');

const storyAuthor = document.getElementById('story-author');
const storyStatus = document.getElementById('story-status');

const storyDescription = document.getElementById('story-description');

const storyGenre = document.getElementById('story-genre');
const storyChapterCount = document.getElementById('story-chapter-count');
const storyDate = document.getElementById('story-date');

const storyChaptersList = document.getElementById('story-chapters-list');
const storyError = document.getElementById('story-error');

// =====================================
// UTILIDADES
// =====================================

function showError(message) {
    storyError.classList.remove('hidden');

    storyTitle.textContent = 'Historia no disponible';
    storyChaptersList.innerHTML = '';

    const paragraph = storyError.querySelector('p');

    if (paragraph) {
        paragraph.textContent = message;
    }
}

function formatDate(date) {
    if (!date) return 'Sin fecha';

    return new Date(date).toLocaleDateString('es-ES', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
}

async function resolveCover(path) {
    if (!path) return null;

    // Si ya es una URL completa, utilizarla.
    if (/^https?:\/\//i.test(path)) {
        return path;
    }

    // Si es una ruta del almacenamiento privado,
    // generar una URL temporal.
    return await getAssetUrl(path);
}

// =====================================
// CARGAR HISTORIA
// =====================================

async function loadStory() {

    const params = new URLSearchParams(window.location.search);
    const storyId = params.get('id');

    if (!storyId) {
        showError('No se ha especificado ninguna historia.');
        return;
    }

    try {

        // CONSULTAR HISTORIA

        const { data: story, error } = await supabase
            .from('stories')
            .select('*')
            .eq('id', storyId)
            .eq('status', 'published')
            .maybeSingle();

        if (error) throw error;

        if (!story) {
            showError('Esta historia no existe o todavía no está publicada.');
            return;
        }

        // INFORMACIÓN GENERAL

        storyTitle.textContent = story.title || 'Historia sin título';

        storySubtitle.textContent = story.subtitle || '';

        storyCategory.textContent = story.category || 'Historia';

        storyAuthor.textContent = story.author || 'Autor desconocido';

        storyStatus.textContent = 'Publicada';

        storyDescription.textContent =
            story.description || 'Esta historia todavía no tiene descripción.';

        storyGenre.textContent = story.genre || 'Sin clasificar';

        storyDate.textContent = formatDate(story.created_at);

        // PORTADA

        if (story.cover_url) {

            try {

                const coverUrl = await resolveCover(story.cover_url);

                if (coverUrl) {
                    storyCover.src = coverUrl;
                    storyCover.alt = `Portada de ${story.title}`;
                }

            } catch (coverError) {

                console.error('Error cargando portada:', coverError);

                storyCover.style.display = 'none';

            }

        } else {

            storyCover.style.display = 'none';

        }

        // CAPÍTULOS

        await loadStoryChapters(story.id);

    } catch (error) {

        console.error('Error cargando historia:', error);

        showError('No se ha podido cargar la historia: ' + error.message);

    }
}

// =====================================
// CARGAR CAPÍTULOS Y ARCOS
// =====================================

async function loadStoryChapters(storyId) {

    storyChaptersList.innerHTML = `
        <div class="story-loading">
            Consultando capítulos...
        </div>
    `;

    const { data: arcs, error: arcsError } = await supabase
        .from('story_arcs')
        .select('id, title, description, sort_order')
        .eq('story_id', storyId)
        .order('sort_order', { ascending: true });

    if (arcsError) throw arcsError;

    if (!arcs || arcs.length === 0) {

        storyChaptersList.innerHTML = `
            <div class="story-empty">
                <h3>El archivo todavía está incompleto</h3>
                <p>Esta historia aún no tiene arcos ni capítulos disponibles.</p>
            </div>
        `;

        storyChapterCount.textContent = '0';
        return;
    }

    storyChaptersList.innerHTML = '';

    let totalChapters = 0;

    for (const arc of arcs) {

        const { data: chapters, error: chaptersError } = await supabase
            .from('chapters')
            .select('id, title, description, sort_order, status')
            .eq('arc_id', arc.id)
            .eq('status', 'published')
            .order('sort_order', { ascending: true });

        if (chaptersError) throw chaptersError;

        const publishedChapters = chapters || [];

        if (publishedChapters.length === 0) continue;

        const arcContainer = document.createElement('section');
        arcContainer.className = 'story-arc-group';

        const arcHeading = document.createElement('div');
        arcHeading.className = 'story-arc-heading';

        const arcTitle = document.createElement('h3');
        arcTitle.textContent = arc.title;

        const arcDescription = document.createElement('p');
        arcDescription.textContent = arc.description || '';

        arcHeading.append(arcTitle, arcDescription);
        arcContainer.appendChild(arcHeading);

        publishedChapters.forEach((chapter, index) => {

            totalChapters++;

            const card = document.createElement('article');
            card.className = 'chapter-card';

            const information = document.createElement('div');
            information.className = 'chapter-information';

            const number = document.createElement('div');
            number.className = 'chapter-number';
            number.textContent = String(index + 1).padStart(2, '0');

            const text = document.createElement('div');
            text.className = 'chapter-text';

            const title = document.createElement('h3');
            title.textContent = chapter.title;

            const description = document.createElement('p');
            description.textContent =
                chapter.description || 'Sin descripción disponible.';

            text.append(title, description);
            information.append(number, text);

            const link = document.createElement('a');
            link.className = 'chapter-open-button';
            link.href = `reader.html?chapter=${encodeURIComponent(chapter.id)}`;
            link.textContent = 'Leer capítulo →';

            card.append(information, link);
            arcContainer.appendChild(card);

        });

        storyChaptersList.appendChild(arcContainer);
    }

    storyChapterCount.textContent = String(totalChapters);

    if (totalChapters === 0) {

        storyChaptersList.innerHTML = `
            <div class="story-empty">
                <h3>Sin capítulos publicados</h3>
                <p>Los capítulos de esta historia todavía no están disponibles.</p>
            </div>
        `;
    }
}

// =====================================
// INICIALIZACIÓN
// =====================================

loadStory();
