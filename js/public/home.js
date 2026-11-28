
import { supabase } from '../supabase.js';

// =====================================
// THE BOOK OF RELICS
// PÁGINA PRINCIPAL PÚBLICA
// =====================================

// ELEMENTOS HTML

const featuredStories = document.getElementById('featured-stories');

// =====================================
// MENSAJES
// =====================================

function showMessage(message, type = '') {
    featuredStories.innerHTML = '';

    const element = document.createElement('div');
    element.className = `public-loading ${type}`;
    element.textContent = message;

    featuredStories.appendChild(element);
}

// =====================================
// CREAR TARJETA DE HISTORIA
// =====================================

function createStoryCard(story) {
    const card = document.createElement('article');
    card.className = 'featured-card';

    // PORTADA

    if (story.cover_url && /^https?:\/\//i.test(story.cover_url)) {
        const image = document.createElement('img');

        image.className = 'featured-card-image';
        image.src = story.cover_url;
        image.alt = `Portada de ${story.title}`;
        image.loading = 'lazy';

        image.addEventListener('error', () => {
            image.remove();
        });

        card.appendChild(image);

    } else {
        const placeholder = document.createElement('div');

        placeholder.className = 'featured-card-image featured-card-placeholder';
        placeholder.textContent = '✦';

        card.appendChild(placeholder);
    }

    // CONTENIDO

    const content = document.createElement('div');
    content.className = 'featured-card-content';

    const title = document.createElement('h3');
    title.textContent = story.title || 'Historia sin título';

    const description = document.createElement('p');
    description.textContent =
        story.description || 'No hay descripción disponible.';

    const link = document.createElement('a');
    link.className = 'featured-card-link';
    link.href = `story.html?id=${encodeURIComponent(story.id)}`;
    link.textContent = 'Consultar historia →';

    content.append(title, description, link);
    card.appendChild(content);

    return card;
}

// =====================================
// CARGAR HISTORIAS DESTACADAS
// =====================================

async function loadFeaturedStories() {
    showMessage('Consultando los registros del archivo...');

    try {
        const { data, error } = await supabase
            .from('stories')
            .select('id, title, description, cover_url, updated_at')
            .eq('status', 'published')
            .order('updated_at', { ascending: false })
            .limit(3);

        if (error) throw error;

        featuredStories.innerHTML = '';

        if (!data || data.length === 0) {
            showMessage(
                'Todavía no hay historias publicadas en el archivo.'
            );
            return;
        }

        data.forEach(story => {
            const card = createStoryCard(story);
            featuredStories.appendChild(card);
        });

    } catch (error) {
        console.error('Error cargando historias:', error);

        showMessage(
            'No se pudieron consultar las historias. Inténtalo de nuevo más tarde.',
            'error'
        );
    }
}

// =====================================
// INICIALIZACIÓN
// =====================================

loadFeaturedStories();
