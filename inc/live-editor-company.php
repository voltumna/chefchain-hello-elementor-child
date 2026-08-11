<?php
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

function cc_save_live_field() {
    if ( ! is_user_logged_in() ) {
        wp_send_json_error( array( 'message' => 'Not logged in' ), 403 );
    }

    check_ajax_referer( 'ce_live_editor_nonce', 'nonce' );

    $post_id = isset( $_POST['postid'] ) ? (int) $_POST['postid'] : ( isset( $_POST['post_id'] ) ? (int) $_POST['post_id'] : 0 );
    $field   = isset( $_POST['field'] ) ? sanitize_key( $_POST['field'] ) : '';
    $value   = isset( $_POST['value'] ) ? wp_unslash( $_POST['value'] ) : '';

    if ( ! $post_id || ! $field ) {
        wp_send_json_error( array( 'message' => 'Missing data' ), 400 );
    }

    if ( ! current_user_can( 'edit_post', $post_id ) ) {
        wp_send_json_error( array( 'message' => 'Forbidden' ), 403 );
    }

    $allowed_fields = array(
        'company_story_title_1',
        'company_story_box_1',
        'company_story_title_2',
        'company_story_box_2',
        'company_story_title_3',
        'company_story_box_3',
        'company_story_title_4',
        'company_story_box_4',
    );

    if ( ! in_array( $field, $allowed_fields, true ) ) {
        wp_send_json_error( array( 'message' => 'Field not allowed' ), 400 );
    }

    $value = sanitize_textarea_field( $value );

    if ( strpos( $field, 'title' ) !== false ) {
        $value = str_replace( array( "\r", "\n" ), ' ', $value );
        $value = sanitize_text_field( $value );
        $value = trim( preg_replace( '/\s+/', ' ', $value ) );
    }

    $meta_updated = update_post_meta( $post_id, $field, $value );
    $acf_updated  = null;

    if ( function_exists( 'update_field' ) ) {
        $acf_updated = update_field( $field, $value, $post_id );
    }

    wp_send_json_success( array(
        'field'        => $field,
        'value'        => $value,
        'post_id'      => $post_id,
        'meta_updated' => $meta_updated,
        'acf_updated'  => $acf_updated,
    ) );
}
add_action( 'wp_ajax_save_live_field', 'cc_save_live_field' );

/**
 * AJAX: Salva un blocco di modifiche (batch) per la pagina company.
 */
function cc_save_company_live_fields() {
    if ( ! is_user_logged_in() ) {
        error_log( '[CC LIVE SAVE] Error: User not logged in' );
        wp_send_json_error( array( 'message' => 'Not logged in. Please log in first.' ), 403 );
    }

    if ( ! isset($_POST['nonce']) || ! wp_verify_nonce( $_POST['nonce'], 'ce_live_editor_nonce' ) ) {
        error_log( '[CC LIVE SAVE] Error: Security nonce verification failed' );
        wp_send_json_error( array( 'message' => 'Security check failed. Please refresh the page and try again.' ), 403 );
    }

    $post_id = isset( $_POST['postid'] ) ? (int) $_POST['postid'] : 0;
    $changes = isset( $_POST['changes'] ) ? $_POST['changes'] : '';

    error_log( "[CC LIVE SAVE] Starting update for Post ID: $post_id" );

    if ( empty( $post_id ) ) {
        error_log( '[CC LIVE SAVE] Error: Missing Company Post ID' );
        wp_send_json_error( array( 'message' => 'Invalid or missing Company Post ID.' ), 400 );
    }

    if ( empty( $changes ) ) {
        error_log( '[CC LIVE SAVE] Error: No changes provided' );
        wp_send_json_error( array( 'message' => 'No changes provided.' ), 400 );
    }

    if ( is_string( $changes ) ) {
        $changes_unslashed = wp_unslash( $changes );
        $changes = json_decode( $changes_unslashed, true );
        if ( json_last_error() !== JSON_ERROR_NONE ) {
            error_log( '[CC LIVE SAVE] JSON decode error: ' . json_last_error_msg() . ' | Raw: ' . $changes_unslashed );
        }
    }

    if ( ! is_array( $changes ) ) {
        error_log( '[CC LIVE SAVE] Error: Changes are not in array format' );
        wp_send_json_error( array( 'message' => 'Invalid changes format.' ), 400 );
    }

    if ( get_post_type( $post_id ) !== 'company' ) {
        error_log( "[CC LIVE SAVE] Error: Target post type is " . get_post_type( $post_id ) . " (expected 'company')" );
        wp_send_json_error( array( 'message' => 'Target post is not a company page.' ), 400 );
    }

    if ( ! current_user_can( 'edit_post', $post_id ) ) {
        error_log( "[CC LIVE SAVE] Error: User does not have edit_post capability on Post ID: $post_id" );
        wp_send_json_error( array( 'message' => 'You do not have permission to edit this company page.' ), 403 );
    }

    $allowed_fields = array(
        'company_story_title_1', 'company_story_box_1',
        'company_story_title_2', 'company_story_box_2',
        'company_story_title_3', 'company_story_box_3',
        'company_story_title_4', 'company_story_box_4',
        'picture_1', 'picture_2', 'picture_3', 'company_landscape',
        'company_name', 'company_website', 'company_slogan', 
        'company_slogan_2', 'on_the_block_text', 'on_the_block_title'
    );

    $results = array();

    foreach ( $changes as $field => $value ) {
        $field = sanitize_key( $field );
        if ( ! in_array( $field, $allowed_fields, true ) ) {
            error_log( "[CC LIVE SAVE] Field skipped (not allowed): $field" );
            continue;
        }

        error_log( "[CC LIVE SAVE] Updating field: $field" );

        // if $field matches picture_* or company_landscape, handle as image upload
        if ( preg_match( '/^picture_\d+$/', $field ) || $field === 'company_landscape' ) {
            if ( ! empty( $value ) ) {
                if ( is_numeric( $value ) ) {
                    $attach_id = (int) $value;
                    $meta_updated = update_post_meta( $post_id, $field, $attach_id );
                    $acf_updated = false;
                    if ( function_exists( 'update_field' ) ) {
                        $acf_updated = update_field( $field, $attach_id, $post_id );
                    }
                    error_log( "[CC LIVE SAVE] Image numeric update for $field | attach_id=$attach_id | meta_updated=" . ($meta_updated ? 'yes' : 'no') . " | acf_updated=" . ($acf_updated ? 'yes' : 'no') );
                    $results[ $field ] = array(
                        'status' => 'updated_image',
                        'value'  => wp_get_attachment_url( $attach_id )
                    );
                } elseif ( preg_match( '/^data:image/i', $value ) ) {
                    $image_uuid = wp_generate_uuid4();
                    $attach_id = function_exists( 'cc_upload_base64_image_to_media' ) 
                        ? cc_upload_base64_image_to_media( $value, $image_uuid )
                        : false;

                    if ( $attach_id ) {
                        $meta_updated = update_post_meta( $post_id, $field, $attach_id );
                        $acf_updated = false;
                        if ( function_exists( 'update_field' ) ) {
                            $acf_updated = update_field( $field, $attach_id, $post_id );
                        }
                        error_log( "[CC LIVE SAVE] Image base64 uploaded and saved for $field | attach_id=$attach_id | meta_updated=" . ($meta_updated ? 'yes' : 'no') . " | acf_updated=" . ($acf_updated ? 'yes' : 'no') );
                        $results[ $field ] = array(
                            'status' => 'updated_image',
                            'value'  => wp_get_attachment_url( $attach_id )
                        );
                    } else {
                        error_log( "[CC LIVE SAVE] Error: WordPress media library upload failed for field: $field" );
                        wp_send_json_error( array( 'message' => 'WordPress media library upload failed for ' . esc_html( $field ) ), 500 );
                    }
                } else {
                    $sanitized_url = esc_url_raw( $value );
                    $meta_updated = update_post_meta( $post_id, $field, $sanitized_url );
                    $acf_updated = false;
                    if ( function_exists( 'update_field' ) ) {
                        $acf_updated = update_field( $field, $sanitized_url, $post_id );
                    }
                    error_log( "[CC LIVE SAVE] Image URL saved for $field | url=$sanitized_url | meta_updated=" . ($meta_updated ? 'yes' : 'no') . " | acf_updated=" . ($acf_updated ? 'yes' : 'no') );
                    $results[ $field ] = array(
                        'status' => 'updated_image',
                        'value'  => $sanitized_url
                    );
                }
            }
        } else {
            $value = sanitize_textarea_field( $value );
            if ( strpos( $field, 'title' ) !== false ) {
                $value = str_replace( array( "\r", "\n" ), ' ', $value );
                $value = sanitize_text_field( $value );
                $value = trim( preg_replace( '/\s+/', ' ', $value ) );
            }

            $meta_updated = update_post_meta( $post_id, $field, $value );
            $acf_updated = false;
            if ( function_exists( 'update_field' ) ) {
                $acf_updated = update_field( $field, $value, $post_id );
            }
            error_log( "[CC LIVE SAVE] Text field saved for $field | meta_updated=" . ($meta_updated ? 'yes' : 'no') . " | acf_updated=" . ($acf_updated ? 'yes' : 'no') );
            $results[ $field ] = array(
                'status' => 'updated',
                'value'  => $value
            );
        }
    }

    error_log( '[CC LIVE SAVE] Update complete. Returning success.' );

    wp_send_json_success( array(
        'post_id' => $post_id,
        'results' => $results
    ) );
}
add_action( 'wp_ajax_save_company_live_fields', 'cc_save_company_live_fields' );

function cc_output_all_company_editor_data() {
    $slug    = function_exists( 'cc_current_company_slug' ) ? cc_current_company_slug() : '';
    $post_id = 0;

    if ( $slug ) {
        $company = get_page_by_path( $slug, OBJECT, 'company' );
        $post_id = $company ? (int) $company->ID : 0;
    }

    if ( ! $post_id && is_singular( 'company' ) ) {
        $post_id = (int) get_the_ID();
    }

    if ( ! $post_id || get_post_type( $post_id ) !== 'company' ) {
        return;
    }

    $author_id   = (int) get_post_field( 'post_author', $post_id );
    $owner_email = get_the_author_meta( 'user_email', $author_id );
    $current_uid = (int) get_current_user_id();
    $is_authorized = current_user_can( 'edit_post', $post_id );

    echo '<script>';
    echo 'window.chefchainPageData = ' . wp_json_encode( array(
        'postAuthorId'  => $author_id,
        'currentUserId' => $current_uid,
    ) ) . ';';
    echo 'window.ccCompanyEditor = ' . wp_json_encode( array(
        'postId'       => $post_id,
        'ownerEmail'   => strtolower( trim( (string) $owner_email ) ),
        'isAuthorized' => $is_authorized,
    ) ) . ';';
    echo 'console.log("[ChefChain] ccCompanyEditor ready", window.ccCompanyEditor);';
    echo 'if (typeof window.initCompanyToolbar === "function") { window.initCompanyToolbar(); }';
    echo '</script>';
}
add_action( 'wp_footer', 'cc_output_all_company_editor_data', 1 );
