<?php
if (!defined('ABSPATH')) {
    exit;
}

/**
 * Registrazione di tutti gli asset del tema (JS e API esterne)
 */
function cc_register_theme_assets() {
    // 1. Registrazione Google Maps API con la tua chiave
    // Inseriamo i parametri corretti: callback, libraries e versione beta per i marker avanzati
    $google_maps_url = 'https://maps.googleapis.com/maps/api/js?key=AIzaSyBBFkh56dn3dS2g_gMmug9sPyqnZEs5riE&callback=initMap&libraries=marker&&loading=async';
    
    wp_register_script(
        'google-maps-api',
        $google_maps_url,
        [],
        null,
        false
    );

    // 2. Registrazione script JWT Auth
    $js_path = get_stylesheet_directory() . '/js/cc-jwt-auth.js';
    $version = file_exists($js_path) ? filemtime($js_path) : '1.0.5';
    
    wp_register_script(
        'cc-jwt-auth',
        get_stylesheet_directory_uri() . '/js/cc-jwt-auth.js',
        ['jquery'],
        $version,
        true
    );

    // Localizzazione dati per lo script JWT
    wp_localize_script('cc-jwt-auth', 'ccJwtAuth', [
        'ajaxUrl' => admin_url('admin-ajax.php'),
        'nonce'   => wp_create_nonce('cc_jwt_auth_action'),
    ]);
}
add_action('wp_enqueue_scripts', 'cc_register_theme_assets', 1);
add_action('admin_enqueue_scripts', 'cc_register_theme_assets', 1);

/**
 * Caricamento condizionale degli asset registrati
 */
function cc_enqueue_registered_assets() {
    // Carica il sistema JWT ovunque per gli utenti loggati
    if (is_user_logged_in()) {
        wp_enqueue_script('cc-jwt-auth');
    }

    // Carica Google Maps API SOLO nelle pagine del passaporto, ricette e piatti
    if (is_page(['passport', 'recipe', 'dish'])) {
        wp_enqueue_script('google-maps-api');
    }
}
add_action('wp_enqueue_scripts', 'cc_enqueue_registered_assets', 10);
add_action('admin_enqueue_scripts', 'cc_enqueue_registered_assets', 10);

/**
 * Carica il Live Editor (solo in Company page o Editor)
 */
function cc_enqueue_live_editor_assets() {
    if ( ! is_user_logged_in() ) {
        return;
    }

    $slug = function_exists( 'cc_current_company_slug' ) ? cc_current_company_slug() : '';
    $is_company_context = ! is_admin() && ( ! empty( $slug ) || is_singular( 'company' ) );
    $is_editor = is_admin() || did_action( 'elementor/preview/enqueue_scripts' );

    if ( $is_company_context || $is_editor ) {
        $path = get_stylesheet_directory() . '/js/ce-live-editor.js';

        if ( file_exists( $path ) ) {
            wp_enqueue_script(
                'ce-live-editor',
                get_stylesheet_directory_uri() . '/js/ce-live-editor.js',
                array( 'jquery' ),
                filemtime( $path ),
                true
            );

            wp_localize_script( 'ce-live-editor', 'ceLiveEditor', array(
                'ajaxurl' => admin_url( 'admin-ajax.php' ),
                'nonce'   => wp_create_nonce( 'ce_live_editor_nonce' ),
            ) );
        }
    }
}
add_action('wp_enqueue_scripts', 'cc_enqueue_live_editor_assets', 20);

/**
 * Output di ajaxurl globale
 */
function cc_output_ajaxurl_global() {
    echo '<script>var ajaxurl = "' . esc_js(admin_url('admin-ajax.php')) . '";</script>';
}
add_action('wp_head', 'cc_output_ajaxurl_global', 1);