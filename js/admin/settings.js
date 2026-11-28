
import { supabase } from '../supabase.js';
import { requireAdmin } from '../auth.js';

// =====================================
// THE BOOK OF RELICS
// CONFIGURACIÓN GENERAL
// =====================================

// ELEMENTOS HTML

const settingsForm = document.getElementById('settings-form');
const settingsMessage = document.getElementById('settings-message');

const settingName = document.getElementById('setting-name');
const settingVersion = document.getElementById('setting-version');
const settingDescription = document.getElementById('setting-description');

const settingFont = document.getElementById('setting-font');
const settingTransition = document.getElementById('setting-transition');
const settingTextSize = document.getElementById('setting-text-size');
const settingAutoplay = document.getElementById('setting-autoplay');

const settingWelcome = document.getElementById('setting-welcome');
const settingLibrary = document.getElementById('setting-library');

// ESTADO

const SETTINGS_ID = 1;

const defaultSettings = {
    name: 'The Book of Relics',
    version: '1.0.0',
    description: '',
    font: 'Georgia',
    transition: 'fade',
    text_size: 'medium',
    autoplay: false,
    welcome_message: '',
    library_visibility: 'public'
};

// =====================================
// MENSAJES
// =====================================

function showMessage(message, type = '') {
    settingsMessage.textContent = message;
    settingsMessage.className = 'story-message ' + type;
}

// =====================================
// OBTENER VALORES DEL FORMULARIO
// =====================================

function getFormSettings() {
    return {
        name: settingName.value.trim(),
        version: settingVersion.value.trim(),
        description: settingDescription.value.trim(),

        font: settingFont.value,
        transition: settingTransition.value,
        text_size: settingTextSize.value,
        autoplay: settingAutoplay.value === 'true',

        welcome_message: settingWelcome.value.trim(),
        library_visibility: settingLibrary.value
    };
}

// =====================================
// CARGAR CONFIGURACIÓN EN EL FORMULARIO
// =====================================

function populateForm(settings) {
    settingName.value = settings.name ?? defaultSettings.name;
    settingVersion.value = settings.version ?? defaultSettings.version;
    settingDescription.value = settings.description ?? '';

    settingFont.value = settings.font ?? defaultSettings.font;
    settingTransition.value = settings.transition ?? defaultSettings.transition;
    settingTextSize.value = settings.text_size ?? defaultSettings.text_size;
    settingAutoplay.value = String(settings.autoplay ?? false);

    settingWelcome.value = settings.welcome_message ?? '';
    settingLibrary.value = settings.library_visibility ?? 'public';
}

// =====================================
// CARGAR CONFIGURACIÓN DESDE SUPABASE
// =====================================

async function loadSettings() {
    showMessage('Consultando la configuración...');

    try {
        const { data, error } = await supabase
            .from('site_settings')
            .select('settings')
            .eq('id', SETTINGS_ID)
            .maybeSingle();

        if (error) throw error;

        const settings = data?.settings ?? defaultSettings;

        populateForm({
            ...defaultSettings,
            ...settings
        });

        showMessage('Configuración cargada correctamente.', 'success');

    } catch (error) {
        console.error('Error cargando configuración:', error);

        showMessage(
            'No se pudo cargar la configuración: ' + error.message,
            'error'
        );
    }
}

// =====================================
// GUARDAR CONFIGURACIÓN EN SUPABASE
// =====================================

async function saveSettings(event) {
    event.preventDefault();

    const button = settingsForm.querySelector('button[type="submit"]');

    button.disabled = true;
    button.textContent = 'Guardando...';

    showMessage('Guardando cambios...');

    try {
        const settings = getFormSettings();

        const { error } = await supabase
            .from('site_settings')
            .upsert({
                id: SETTINGS_ID,
                settings,
                updated_at: new Date().toISOString()
            });

        if (error) throw error;

        showMessage(
            'La configuración se ha guardado correctamente.',
            'success'
        );

    } catch (error) {
        console.error('Error guardando configuración:', error);

        showMessage(
            'No se pudieron guardar los cambios: ' + error.message,
            'error'
        );

    } finally {
        button.disabled = false;
        button.textContent = 'Guardar configuración';
    }
}

// =====================================
// INICIALIZACIÓN
// =====================================

async function initializeSettings() {
    const user = await requireAdmin();

    if (!user) return;

    settingsForm.addEventListener('submit', saveSettings);

    await loadSettings();
}

initializeSettings();
