
import { supabase } from '../supabase.js';
import { requireAdmin, logoutAdmin } from '../auth.js';

// Comprobar permisos
const user = await requireAdmin();

if (user) {
    loadDashboard();
}

// Cargar estadísticas
async function loadDashboard() {
    const tables = [
        ['stories', 'total-stories'],
        ['story_arcs', 'total-arcs'],
        ['chapters', 'total-chapters'],
        ['characters', 'total-characters']
    ];

    for (const [table, elementId] of tables) {
        const { count, error } = await supabase
            .from(table)
            .select('*', { count: 'exact', head: true });

        if (error) {
            console.error(`Error consultando ${table}:`, error);
            continue;
        }

        document.getElementById(elementId).textContent = count ?? 0;
    }
}
