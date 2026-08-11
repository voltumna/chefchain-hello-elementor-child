<?php
/**
 * Child Theme Bootstrap
 * Centralizza l'inclusione di tutti i moduli PHP nella cartella /inc/
 */

if (!defined('ABSPATH')) {
    exit;
}

/**
 * Funzione helper per l'inclusione sicura dei file.
 */
function cc_require_child_file($relative_path) {
    $path = get_stylesheet_directory() . $relative_path;

    if (file_exists($path)) {
        require_once $path;
        return true;
    }

    error_log('[CC BOOTSTRAP] Missing file: ' . $relative_path);
    return false;
}

/**
 * Elenco ordinato dei moduli da caricare.
 * L'ordine garantisce che le dipendenze siano caricate correttamente.
 */
$cc_modules = [
    '/inc/helpers.php',                 // Utility di base
    '/inc/theme-assets.php',            // Registrazione e localizzazione Asset/JWT
    '/inc/enqueue.php',                 // Caricamento condizionale script
    '/inc/auth-hyperledger.php',        // Logica Autenticazione e AJAX Token
    '/inc/company-data.php',            // Gestione dati Company
    '/inc/shortcodes.php',              // Shortcode del tema
    '/inc/cf7-invitations.php',         // Integrazione CF7 e Inviti
    '/inc/company-registration.php',    // Registrazione Company e UM
    '/inc/rewrites.php',                // Regole di Rewrite URL
    '/inc/company-template.php',        // Logica dei template Company
    '/inc/ajax-company.php',            // Endpoint AJAX per le pagine Company
    '/inc/ajax-catalog.php',            // Endpoint AJAX per il catalogo prodotti
    '/inc/live-editor-company.php',     // Editor inline per Company page
    '/inc/dashboard-menu-links.php',    // Personalizzazione menu Dashboard
    '/inc/passport-blockchain-update.php', // Logica aggiornamento Blockchain
    '/inc/passport-inline-editor.php',  // Editor inline per Passport
    '/inc/passport-template.php',       // Logica template Passport
    '/inc/dish-blockchain-update.php', // Logica aggiornamento Blockchain
    '/inc/dish-inline-editor.php',  // Editor inline per Dish
    '/inc/dish-template.php'       // Logica template Dish
];

foreach ($cc_modules as $module) {
    cc_require_child_file($module);
}