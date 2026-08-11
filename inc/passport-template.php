<?php

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

if ( ! function_exists( 'cc_get_hidden_company_value' ) ) {
    function cc_get_hidden_company_value() {

        // Only logged-in users
        if ( ! is_user_logged_in() ) {
            return '';
        }

        $item_id = cc_current_passport_product_id();

        if ( empty( $item_id ) ) {
            return '';
        }

        // Existing passport
        if ( $item_id !== 'new-item' ) {

            $item = cc_get_item_info_by_id( $item_id );

            // If the passport already has a company, don't render anything
            if ( ! empty( $item['additionalFields']['company'] ) ) {
                return '';
            }
        }

        // Passport has no company (or it's a new item)
        $company = get_user_meta( get_current_user_id(), 'billing_company', true );

        return ! empty( $company ) ? sanitize_text_field( $company ) : '';
    }
}

if ( ! function_exists( 'cc_log' ) ) {
    function cc_log( $label, $value = null ) {
        if ( is_array( $value ) || is_object( $value ) ) {
            error_log( '[CC DEBUG] ' . $label . ': ' . print_r( $value, true ) );
        } else {
            error_log( '[CC DEBUG] ' . $label . ': ' . $value );
        }
    }
}
if ( ! function_exists( 'cc_current_passport_product_id' ) ) {
    function cc_current_passport_product_id() {
        $request_uri = $_SERVER['REQUEST_URI'] ?? '';

        if ( preg_match( '#/(passport|dish)/([^/?]+)/?#', $request_uri, $matches ) ) {
            error_log( '[PASSPORT] current passport product ID: ' . $matches[2] );
            return sanitize_text_field( $matches[2] );
        }

        return '';
    }
}

if ( ! function_exists( 'cc_map_theme_choice_to_template_slug' ) ) {
    function cc_map_theme_choice_to_template_slug( $choice ) {
        $choice = sanitize_key( (string) $choice );

        $map = array(
            'transparent'       => 'the_transparent_table',
            'the_transparent_table' => 'the_transparent_table',
            'flavors'           => 'flavors_unfolded',
            'flavors_unfolded'  => 'flavors_unfolded',
            'roots'             => 'back_to_the_roots',
            'back_to_the_roots' => 'back_to_the_roots',
        );

        return $map[ $choice ] ?? 'producer_default';
    }
}

if ( ! function_exists( 'cc_get_company_post_by_slug' ) ) {
    function cc_get_company_post_by_slug( $slug ) {
        $slug = sanitize_title( $slug );

        if ( $slug === '' ) {
            return null;
        }

        $company = get_page_by_path( $slug, OBJECT, 'company' );

        if ( $company && ! empty( $company->ID ) ) {
            return $company;
        }

        return null;
    }
}

if ( ! function_exists( 'cc_get_company_theme_template_slug' ) ) {
    function cc_get_company_theme_template_slug( $company_ref ) {
        if ( empty( $company_ref ) ) {
            return 'producer_default';
        }

        // Check if the company_ref is numeric (ID) or a string (name)
        if ( ( is_numeric( $company_ref ) || is_string( $company_ref ) ) ) {
            $company_ref = trim( (string) $company_ref );
            // Attempt to get the company post by slug first
            $company_post = cc_get_company_post_by_slug( $company_ref );
            $theme_choice = get_post_meta( $company_post->ID, 'choose_template', true );
            error_log( '[PASSPORT] company_name: ' . $company_ref );
            error_log( '[PASSPORT] company choose_template: ' . print_r( $theme_choice, true ) );

            if ( ! empty( $theme_choice ) ) {
                return cc_map_theme_choice_to_template_slug( $theme_choice );
            }

            return 'producer_default';
        }

        $company_name = sanitize_text_field( $company_ref );
        error_log( '[PASSPORT] company name: ' . $company_name );

        return 'producer_default';
    }
}

$current_user = wp_get_current_user();

if ( ! function_exists( 'cc_get_owner_theme_from_item_id' ) ) {
    function cc_get_owner_theme_from_item_id( $item_id ) {
        if ( empty( $item_id ) ) {
            return 'producer_default';
        }
        //error_log( '[PASSPORT] getting owner theme from item ID: ' . $item_id );
        if ( 'new-item' === $item_id ) {
            $current_user = wp_get_current_user();
            //error_log( '[PASSPORT] current user ID: ' . ( $current_user->ID ?? 'none' ) );
            if ( $current_user && ! empty( $current_user->ID ) ) {
                //error_log of all of the current user meta
                $user_meta = get_user_meta( $current_user->ID );
                //error_log( '[PASSPORT] current user meta: ' . print_r( $user_meta, true ) );
                // check if the user's wp_capabilities include 'um_custom_role_1'
                $user_roles = $current_user->roles ?? [];
                //error_log( '[PASSPORT] current user roles: ' . print_r( $user_roles, true ) );
                if ( ! in_array( 'um_custom_role_1', $user_roles, true ) ) {
                    //error_log( '[PASSPORT] current user does not have the required role um_custom_role_1, returning producer_default' );
                    return 'producer_default';
                }
                // otherwise, get the user's company from user meta which is billing_company.
                $company_ref = get_user_meta( $current_user->ID, 'billing_company', true );
                //error_log( '[PASSPORT] current user company: ' . ( $company_ref ?? 'none' ) );

                if ( ! empty( $company_ref ) ) {
                    $company_ref = sanitize_text_field( $company_ref );
                    //error_log( '[PASSPORT] using logged-in user company for new-item: ' . $company_ref );

                    return cc_get_company_theme_template_slug( $company_ref );
                }
            }

            return 'producer_default';
        }
        $item = cc_get_item_info_by_id( $item_id );
        $company_ref = $item['additionalFields']['company'] ?? '';

        if ( empty( $company_ref ) && ! empty( $item['owner'] ) ) {
            $owner_user = get_user_by( 'email', $item['owner'] );
            if ( $owner_user ) {
                $company_ref = get_user_meta( $owner_user->ID, 'billing_company', true );
            }
        }

        if ( empty( $company_ref ) ) {
            return 'producer_default';
        }
        return cc_get_company_theme_template_slug( $company_ref );
    }
}
if ( ! function_exists( 'cc_get_passport_theme_template_slug' ) ) {
    function cc_get_passport_theme_template_slug() {
        $item_id = cc_current_passport_product_id();
        //error_log( '[PASSPORT] current passport product ID 2: ' . $item_id );
        if ( empty( $item_id ) ) {
            error_log( '[PASSPORT] no item ID found in request URI' );
            return 'producer_default';
        }
        return cc_get_owner_theme_from_item_id( $item_id );
    }
}

if ( ! function_exists( 'cc_render_active_passport_theme_shortcode' ) ) {
    function cc_render_active_passport_theme_shortcode() {
        if ( ! class_exists( '\Elementor\Plugin' ) ) {
            return '[PASSPORT] Elementor plugin not active';
        }

        $template_slug = cc_get_passport_theme_template_slug();
        error_log( '[PASSPORT] rendering template for slug: ' . $template_slug );
        $template_map = array(
            'the_transparent_table' => 12700,
            'flavors_unfolded'      => 12703,
            'back_to_the_roots'     => 12706,
            'producer_default'      => 12709,
        );
        error_log( '[PASSPORT] template map chosen: ' . ( $template_map[ $template_slug ] ?? 'producer_default' ) );
        $template_id = $template_map[ $template_slug ] ?? $template_map['producer_default'];

        return \Elementor\Plugin::instance()->frontend->get_builder_content_for_display( $template_id );
    }
}
add_shortcode( 'cc_active_passport_theme', 'cc_render_active_passport_theme_shortcode' );

if ( ! function_exists( 'cc_hidden_company_field_shortcode' ) ) {
    function cc_hidden_company_field_shortcode() {

        $company = cc_get_hidden_company_value();

        if ( $company === '' ) {
            return '';
        }

        return sprintf(
            '<input type="hidden" id="cc-company" value="%s">',
            esc_attr( $company )
        );
    }
}

add_shortcode( 'cc_hidden_company', 'cc_hidden_company_field_shortcode' );