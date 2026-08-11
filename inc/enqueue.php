<?php
if (!defined('ABSPATH')) {
    exit;
}

function cc_enqueue_passport_scripts() {
    if (!is_page(['passport', 'recipe', 'dish'])) {
        return;
    }
    if (is_user_logged_in()) {
        wp_enqueue_media();
    }
    // if the page is passport
    if (is_page('passport')) {


        /*
        * Certification registry
        */
        $cert_rel = '/js/passport/certifications.js';
        $cert_abs = get_stylesheet_directory() . $cert_rel;

        if (file_exists($cert_abs)) {

            wp_enqueue_script(
                'chefchain-certifications',
                get_stylesheet_directory_uri() . $cert_rel,
                [],
                filemtime($cert_abs),
                true
            );
        }
        /*
        * Main passport script
        */
        $passport_rel = '/assets/js/passport.js';
        $passport_abs = get_stylesheet_directory() . $passport_rel;
        if (file_exists($passport_abs)) {
            wp_enqueue_script(
                'passport-js',
                get_stylesheet_directory_uri() . $passport_rel,
                [
                    'jquery',
                    'chefchain-certifications'
                ],
                filemtime($passport_abs),
                true
            );
            wp_localize_script(
                'passport-js',
                'CCVARS',
                [
                    'ajaxUrl'  => admin_url('admin-ajax.php'),
                    'isLogged' => is_user_logged_in(),
                    'roles'    => $GLOBALS['current_user']->roles ?? []
                ]
            );
        }
    }
    // if the page is recipe or dish
    if (is_page(['recipe', 'dish'])) {
        $dish_rel = '/assets/js/dish.js';
        $dish_abs = get_stylesheet_directory() . $dish_rel;
        if (file_exists($dish_abs)) {
            wp_enqueue_script(
                'dish-js',
                get_stylesheet_directory_uri() . $dish_rel,
                [
                    'jquery'
                ],
                filemtime($dish_abs),
                true
            );
            wp_localize_script(
                'dish-js',
                'CCVARS',
                [
                    'ajaxUrl'  => admin_url('admin-ajax.php'),
                    'isLogged' => is_user_logged_in(),
                ]
            );
        }
    }
}

add_action('wp_enqueue_scripts', 'cc_enqueue_passport_scripts');
