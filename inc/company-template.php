<?php
// interviene sul render/template/meta override e sulle body_class, cioè scelta del template e sostituzione di alcuni meta fields */

if (!defined('ABSPATH')) {
    exit;
}

function cc_render_active_company_theme_shortcode() {
    if ( ! class_exists( '\Elementor\Plugin' ) ) {
        return '';
    }

    if ( ! function_exists( 'chefchain_get_company_template_from_slug' ) ) {
        return '';
    }

    $template_slug = chefchain_get_company_template_from_slug();

    $template_map = array(
        'back_to_the_roots'     => 12617,
        'flavors_unfolded'      => 12622,
        'the_transparent_table' => 12625,
    );

    $template_id = $template_map[ $template_slug ] ?? 12625;

    return \Elementor\Plugin::instance()->frontend->get_builder_content_for_display( $template_id );
}
add_shortcode( 'cc_active_company_theme', 'cc_render_active_company_theme_shortcode' );

function override_company_fields($value, $object_id, $meta_key, $single) {
    if ( is_admin() || wp_doing_ajax() ) {
        return $value;
    }

    static $company_id_cache = null;

    $company_fields = [
        'company_story_box_1', 'company_story_box_2', 'company_story_box_3', 'company_story_box_4',
        'company_story_title_1', 'company_story_title_2', 'company_story_title_3', 'company_story_title_4',
        'picture_1', 'picture_2', 'picture_3', 'picture_4', 'company_slogan', 'company_slogan_2',
        'company_landscape', 'company_name', 'company_website', 'on_the_block_text', 'on_the_block_title'
    ];

    if ( ! in_array( $meta_key, $company_fields, true ) ) {
        return $value;
    }

    if ( $company_id_cache === null ) {
        $company_id_cache = false;

        $slug = function_exists( 'cc_current_company_slug' ) ? cc_current_company_slug() : '';

        if ( $slug ) {
            $company_post = get_page_by_path( $slug, OBJECT, 'company' );
            if ( $company_post && get_post_type( $company_post ) === 'company' ) {
                $company_id_cache = (int) $company_post->ID;
            }
        }
    }

    if ( $company_id_cache && (int) $object_id !== (int) $company_id_cache ) {
        remove_filter( 'get_post_metadata', 'override_company_fields', 10 );
        $result = get_post_meta( $company_id_cache, $meta_key, $single );
        add_filter( 'get_post_metadata', 'override_company_fields', 10, 4 );

        if ( $result !== false && $result !== '' ) {
            return $result;
        }
    }

    return $value;
}

add_filter('get_post_metadata', 'override_company_fields', 10, 4);

add_filter('body_class', function ($classes) {
    if (current_user_can('manage_options')) {
        $classes[] = 'is-admin-dev-mode';
        $classes[] = 'chefchain-ready';
        return $classes;
    }

    if (!is_singular('company')) {
        $classes[] = 'chefchain-loading';
        return $classes;
    }

    $template = get_post_meta(get_the_ID(), 'choose_template', true);
    $allowed = [
        'back_to_the_roots',
        'flavors_unfolded',
        'the_transparent_table',
        'producer_default',
    ];

    if (!in_array($template, $allowed, true)) {
        $template = 'producer_default';
    }

    $classes[] = 'company-template-' . sanitize_html_class($template);
    return $classes;
}, 20);

/**
 * Intercetta le richieste a /company/ e gestisce il 404 in modo visualmente gradevole.
 */
function cc_check_company_404() {
    $path = trim( parse_url( $_SERVER['REQUEST_URI'], PHP_URL_PATH ), '/' );
    $segments = explode( '/', $path );

    if ( isset( $segments[0] ) && $segments[0] === 'company' ) {
        $slug = isset( $segments[1] ) ? sanitize_title( $segments[1] ) : '';
        $company = null;

        if ( ! empty( $slug ) ) {
            $company = cc_get_company_post_by_slug( $slug );
        }

        if ( ! $company ) {
            global $wp_query;
            $wp_query->set_404();
            status_header( 404 );
            cc_render_company_404_page();
            exit;
        }
    }
}
add_action( 'template_redirect', 'cc_check_company_404' );

/**
 * Rende la pagina 404 "Company not found" in modo moderno e accattivante.
 */
function cc_render_company_404_page() {
    ?>
    <!DOCTYPE html>
    <html <?php language_attributes(); ?>>
    <head>
        <meta charset="<?php bloginfo( 'charset' ); ?>">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title><?php esc_html_e( 'Company Not Found', 'hello-elementor-child' ); ?></title>
        <style>
            body {
                background: radial-gradient(circle at 50% 50%, #f8fafc 0%, #f1f5f9 100%);
                color: #334155;
                font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                display: flex;
                align-items: center;
                justify-content: center;
                height: 100vh;
                margin: 0;
                padding: 20px;
                box-sizing: border-box;
            }
            .error-card {
                background: #ffffff;
                padding: 50px 40px;
                border-radius: 20px;
                box-shadow: 0 15px 35px rgba(15, 23, 42, 0.05), 0 5px 15px rgba(15, 23, 42, 0.02);
                text-align: center;
                max-width: 500px;
                width: 100%;
                border-top: 6px solid #2a6fa3;
                animation: fadeIn 0.5s cubic-bezier(0.16, 1, 0.3, 1);
            }
            .error-icon {
                font-size: 72px;
                margin-bottom: 24px;
                display: inline-block;
                animation: float 3s ease-in-out infinite;
            }
            h1 {
                font-size: 30px;
                margin: 0 0 12px 0;
                color: #1e293b;
                font-weight: 800;
                letter-spacing: -0.02em;
            }
            p {
                font-size: 16px;
                line-height: 1.6;
                color: #64748b;
                margin: 0 0 32px 0;
            }
            .btn-home {
                display: inline-block;
                background-color: #2a6fa3;
                color: #ffffff;
                text-decoration: none;
                padding: 14px 32px;
                font-size: 15px;
                font-weight: 600;
                border-radius: 10px;
                transition: background-color 0.2s, transform 0.15s, box-shadow 0.2s;
                box-shadow: 0 4px 14px rgba(42, 111, 163, 0.25);
            }
            .btn-home:hover {
                background-color: #1e527b;
                transform: translateY(-1px);
                box-shadow: 0 6px 20px rgba(42, 111, 163, 0.35);
            }
            .btn-home:active {
                transform: translateY(1px);
            }
            @keyframes fadeIn {
                from { opacity: 0; transform: translateY(24px); }
                to { opacity: 1; transform: translateY(0); }
            }
            @keyframes float {
                0%, 100% { transform: translateY(0); }
                50% { transform: translateY(-8px); }
            }
        </style>
    </head>
    <body>
        <div class="error-card">
            <div class="error-icon">🍽️</div>
            <h1><?php esc_html_e( 'Company Not Found', 'hello-elementor-child' ); ?></h1>
            <p><?php esc_html_e( 'The company page you are looking for does not exist or has been removed. Please check the spelling or return to the main dashboard.', 'hello-elementor-child' ); ?></p>
            <a href="<?php echo esc_url( home_url( '/' ) ); ?>" class="btn-home"><?php esc_html_e( 'Back to Home', 'hello-elementor-child' ); ?></a>
        </div>
    </body>
    </html>
    <?php
}
