
import { supabase } from './supabase.js';

// =====================================
// THE BOOK OF RELICS
// Authentication System
// =====================================

// Iniciar sesión como administrador
export async function loginAdmin(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
    });

    if (error) {
        throw new Error('Error de inicio de sesión: ' + error.message);
    }

    const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role')
        .eq('user_id', data.user.id)
        .single();

    if (profileError) {
        await supabase.auth.signOut();
        throw new Error(
            'Error al consultar el perfil: ' + profileError.message
        );
    }

    if (profile.role !== 'admin') {
        await supabase.auth.signOut();
        throw new Error('El perfil no tiene permisos de administrador.');
    }

    return data;
}

// Proteger páginas privadas
export async function requireAdmin() {
    const { data: { user }, error } = await supabase.auth.getUser();

    if (error || !user) {
        window.location.href = './login.html';
        return null;
    }

    const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role')
        .eq('user_id', user.id)
        .single();

    if (profileError || profile?.role !== 'admin') {
        await supabase.auth.signOut();
        window.location.href = './login.html';
        return null;
    }

    return user;
}

// Cerrar sesión
export async function logoutAdmin() {
    await supabase.auth.signOut();
    window.location.href = './login.html';
}
