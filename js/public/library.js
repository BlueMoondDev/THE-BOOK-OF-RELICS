
import { supabase } from '../supabase.js';
import { getAssetUrl } from '../storage.js';

// =========================================
// THE BOOK OF RELICS
// PUBLIC LIBRARY
// =========================================

const libraryGrid = document.getElementById('library-grid');
const librarySearch = document.getElementById('library-search');
const libraryCounter = document.getElementById('library-counter');
const libraryEmpty = document.getElementById('library-empty');
const libraryError = document.getElementById('library-error');

const filterButtons = document.querySelectorAll('.filter-button');

let stories = [];
let currentFilter = 'all';

// =========================================
// CARGAR HISTORIAS
// =========================================

async function loadStories() {
    try {
        libraryGrid.innerHTML = `
            <div class="library-loading">
                Consultando los archivos...
            </div>
        `;

        const { data, error } = await supabase
            .from('stories')
            .select(`
                id,
                title,
                description,
                cover_url,
                status,
                updated_at,
                created_at
            `)
            .eq('status', 'published')
            .order('updated_at', { ascending: false });

        if (error) throw error;

        stories = data || [];

        libraryCounter.textContent =
            `${stories.length} ${stories.length === 1 ? 'REGISTRO' : 'REGISTROS'}`;

        renderStories();

    } catch (error) {
        console.error('Error cargando biblioteca:', error);

        libraryGrid.innerHTML = '';
        libraryError.classList.remove('hidden');
        libraryError.textContent =
            'No se ha podido conectar con los archivos. Inténtalo de nuevo más tarde.';
    }
}

// =========================================
// OBTENER PORTADA
// =========================================

async function getCoverUrl(coverPath) {
    if (!coverPath) return null;

    // Compatibilidad con imágenes alojadas mediante URL externa.
    if (
        coverPath.startsWith('http://') ||
        coverPath.startsWith('https://')
    ) {
        return coverPath;
    }

    try {
        return await getAssetUrl(coverPath);
    } catch (error) {
        console.error('No se pudo cargar una portada:', error);
        return null;
    }
}

// =========================================
// CREAR TARJETA
// =========================================

async function createStoryCard(story, index) {
    const article = document.createElement('article');
    article.className = 'library-card';
    article.style.animationDelay = `${index * 0.07}s`;

    const cover = document.createElement('div');
    cover.className = 'library-card-cover';

    const imageUrl = await getCoverUrl(story.cover_url);

    if (imageUrl) {
        const image = document.createElement('img');

        image.src = imageUrl;
        image.alt = `Portada de ${story.title}`;
        image.loading = 'lazy';

        image.onerror = () => {
            cover.innerHTML = `
                <div class="library-card-placeholder">✧</div>
            `;
        };

        cover.appendChild(image);
    } else {
        const placeholder = document.createElement('div');
        placeholder.className = 'library-card-placeholder';
        placeholder.textContent = '✧';
        cover.appendChild(placeholder);
    }

    const status = document.createElement('span');
    status.className = 'library-card-status';
    status.textContent = 'PUBLICADA';

    cover.appendChild(status);

    const content = document.createElement('div');
    content.className = 'library-card-content';

    const title = document.createElement('h2');
    title.textContent = story.title || 'Historia sin título';

    const description = document.createElement('p');
    description.textContent =
        story.description || 'Este registro todavía no contiene una descripción.';

    const footer = document.createElement('div');
    footer.className = 'library-card-footer';

    const date = document.createElement('span');
    date.className = 'library-card-date';

    const dateValue = story.updated_at || story.created_at;

    date.textContent = dateValue
        ? new Date(dateValue).toLocaleDateString('es-ES')
        : 'Fecha desconocida';

    const link = document.createElement('a');
    link.className = 'library-card-link';
    link.href = `story.html?id=${encodeURIComponent(story.id)}`;
    link.textContent = 'CONSULTAR REGISTRO →';

    footer.append(date, link);

    content.append(title, description, footer);

    article.append(cover, content);

    return article;
}

// =========================================
// MOSTRAR HISTORIAS
// =========================================

async function renderStories() {
    libraryGrid.innerHTML = '';

    libraryEmpty.classList.add('hidden');
    libraryError.classList.add('hidden');

    const searchTerm = librarySearch.value
        .trim()
        .toLowerCase();

    let filteredStories = [...stories];

    if (currentFilter === 'published') {
        filteredStories = filteredStories.filter(
            story => story.status === 'published'
        );
    }

    if (searchTerm) {
        filteredStories = filteredStories.filter(story => {
            const title = (story.title || '').toLowerCase();
            const description = (story.description || '').toLowerCase();

            return (
                title.includes(searchTerm) ||
                description.includes(searchTerm)
            );
        });
    }

    if (filteredStories.length === 0) {
        libraryEmpty.classList.remove('hidden');

        libraryEmpty.querySelector('h2').textContent =
            stories.length === 0
                ? 'La biblioteca está vacía'
                : 'No se encontraron registros';

        libraryEmpty.querySelector('p').textContent =
            stories.length === 0
                ? 'Todavía no hay historias publicadas en este archivo.'
                : 'Prueba con otro término de búsqueda.';

        return;
    }

    const cards = await Promise.all(
        filteredStories.map((story, index) =>
            createStoryCard(story, index)
        )
    );

    libraryGrid.replaceChildren(...cards);
}

// =========================================
// BUSCADOR
// =========================================

librarySearch.addEventListener('input', () => {
    renderStories();
});

// =========================================
// FILTROS
// =========================================

filterButtons.forEach(button => {
    button.addEventListener('click', () => {
        filterButtons.forEach(item =>
            item.classList.remove('active')
        );

        button.classList.add('active');

        currentFilter = button.dataset.filter;

        renderStories();
    });
});

// =========================================
// INICIALIZACIÓN
// =========================================

loadStories();
