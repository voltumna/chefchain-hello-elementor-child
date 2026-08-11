
<?php
// gestisce registrazione company e link menu, quindi creazione post company, validazione nome e redirect del menu


if (!defined('ABSPATH')) {
    exit;
}

function modify_company_menu_link($items, $args) {
    if (!is_user_logged_in()) {
        return $items;
    }

    $current_user = wp_get_current_user();

    if (!in_array('um_custom_role_1', $current_user->roles, true)) {
        return $items;
    }

    $user_companies = get_posts([
        'post_type'      => 'company',
        'author'         => $current_user->ID,
        'posts_per_page' => 1,
        'post_status'    => 'publish',
    ]);

    if (empty($user_companies)) {
        return $items;
    }

    $company_post = $user_companies[0];
    $company_url  = get_permalink($company_post->ID);

    if (!$company_url || strpos($company_url, '?') !== false) {
        $company_url = home_url('/company/' . $company_post->post_name . '/');
    }

    foreach ($items as $item) {
        if (
            stripos($item->title, 'Your company page') !== false ||
            stripos($item->title, 'Company data') !== false ||
            stripos($item->url, 'post_type=company') !== false ||
            rtrim($item->url, '/') === rtrim(home_url('/company'), '/')
        ) {
            $item->url = $company_url;
        }
    }

    return $items;
}
// add_filter('wp_nav_menu_objects', 'modify_company_menu_link', 10, 2);

function cc_create_company_from_um_post($user_id) {
    $user = get_userdata($user_id);
    if (!$user) {
        return;
    }

    $company_name = '';
    if (isset($_POST['company_name-302']) && $_POST['company_name-302'] !== '') {
        $company_name = sanitize_text_field(wp_unslash($_POST['company_name-302']));
    }

    if ($company_name === '') {
        $company_name = $user->display_name . ' Company';
    }

    $template_choice = '';
    if (isset($_POST['template_choice']) && $_POST['template_choice'] !== '') {
        $template_choice = sanitize_text_field(wp_unslash($_POST['template_choice']));
    }

    $existing = get_posts([
        'post_type'   => 'company',
        'author'      => $user_id,
        'numberposts' => 1,
        'post_status' => 'any',
    ]);

    if (!empty($existing)) {
        return;
    }

    $company_id = wp_insert_post([
        'post_type'   => 'company',
        'post_title'  => $company_name,
        'post_status' => 'publish',
        'post_author' => $user_id,
    ]);

    if (is_wp_error($company_id)) {
        return;
    }

    update_post_meta($company_id, 'choose_template', $template_choice);
}
add_action('user_register', 'cc_create_company_from_um_post', 20, 1);

function cc_um_validate_unique_company_name($key, $field, $args) {
    if (empty($args[$key])) {
        return;
    }

    $company_name = sanitize_text_field($args[$key]);

    $existing = get_posts([
        'post_type'      => 'company',
        'title'          => $company_name,
        'post_status'    => 'any',
        'posts_per_page' => 1,
        'fields'         => 'ids',
    ]);

    if (!empty($existing)) {
        UM()->form()->add_error(
            $key,
            __('This Company name is already registered. Please choose another one.', 'chefchain')
        );
    }
}
add_action('um_custom_field_validation_company_name_unique', 'cc_um_validate_unique_company_name', 30, 3);