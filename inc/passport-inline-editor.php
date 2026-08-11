<?php
if (!defined('ABSPATH')) {
    exit;
}

/**
 * Recupera il passport/item dal bridge pubblico locale.
 */
function cc_get_item_info_by_id($item_id) {
    $item_id = sanitize_text_field($item_id);

    if ($item_id === '') {
        return null;
    }

    $url = 'http://cc-be-6:8080/api/item/' . rawurlencode($item_id);

    error_log('[CC PASSPORT] get item url: ' . $url);

    $response = wp_remote_get($url, [
        'timeout' => 20,
        'headers' => ['Accept' => 'application/json']
    ]);

    if (is_wp_error($response)) {
        error_log('[CC PASSPORT] get item error: ' . $response->get_error_message());
        return null;
    }

    $code = (int) wp_remote_retrieve_response_code($response);
    $body = wp_remote_retrieve_body($response);

    error_log('[CC PASSPORT] get item http code: ' . $code);
    error_log('[CC PASSPORT] get item body: ' . $body);

    if ($code !== 200 || !$body) {
        return null;
    }

    $data = json_decode($body, true);

    if (!is_array($data)) {
        error_log('[CC PASSPORT] get item invalid json for item_id: ' . $item_id);
        return null;
    }

    if (!empty($data['error'])) {
        error_log('[CC PASSPORT] get item endpoint returned error for item_id: ' . $item_id);
        return null;
    }

    return $data;
}

/**
 * Estrae la mail owner dall'item.
 */
function cc_extract_item_owner_email($item_data) {
    $candidates = [];

    if (is_array($item_data)) {
        $candidates = [
            $item_data['owner'] ?? '',
            $item_data['owner_email'] ?? '',
            $item_data['data']['owner'] ?? '',
            $item_data['data']['owner_email'] ?? '',
            $item_data['additionalFields']['owner'] ?? '',
            $item_data['additionalFields']['owner_email'] ?? '',
            $item_data['additionalFields']['producer']['email'] ?? '',
            $item_data['additionalFields']['producer']['owner'] ?? '',
            $item_data['additionalFields']['company_email'] ?? '',
        ];
    } elseif (is_object($item_data)) {
        $candidates = [
            $item_data->owner ?? '',
            $item_data->owner_email ?? '',
            $item_data->data->owner ?? '',
            $item_data->data->owner_email ?? '',
            $item_data->additionalFields->owner ?? '',
            $item_data->additionalFields->owner_email ?? '',
            $item_data->additionalFields->producer->email ?? '',
            $item_data->additionalFields->producer->owner ?? '',
            $item_data->additionalFields->company_email ?? '',
        ];
    }

    foreach ($candidates as $candidate) {
        $email = strtolower(trim(sanitize_email((string) $candidate)));
        if ($email !== '') {
            return $email;
        }
    }
    return '';
}

/**
 * AJAX: Restituisce la lista degli allergeni prelevandoli dinamicamente dalla Blockchain.
 */
function cc_get_allergens_suggestions() {
    if (!is_user_logged_in()) wp_send_json_error('Unauthorized', 403);
    
    $user = wp_get_current_user();
    $jwt = function_exists('cc_call_external_api_after_login') ? cc_call_external_api_after_login($user->user_login, $user) : false;
    
    if (!$jwt) wp_send_json_error('Auth token error', 401);

    $api_url = 'http://cc-be-6:8080/api/products';
    $auth_header = stripos($jwt, 'Bearer ') === 0 ? $jwt : 'Bearer ' . $jwt;

    $response = wp_remote_get($api_url, [
        'timeout' => 20,
        'headers' => ['Authorization' => $auth_header, 'Accept' => 'application/json']
    ]);

    if (is_wp_error($response)) wp_send_json_error('Blockchain unreachable', 502);

    $products = json_decode(wp_remote_retrieve_body($response), true);
    $all_tags = [];
    if (is_array($products)) {
        foreach ($products as $p) {
            $tags = $p['additionalFields']['allergens'] ?? [];
            if (is_array($tags)) $all_tags = array_merge($all_tags, $tags);
        }
    }
    $unique = array_filter(array_unique(array_map('trim', $all_tags)));
    sort($unique);
    wp_send_json_success(array_values($unique));
}
add_action('wp_ajax_cc_get_allergens_suggestions', 'cc_get_allergens_suggestions');

function cc_get_allowed_passport_inline_fields() {
    return [
        'name'                                  => ['path' => ['name'], 'sanitize' => 'sanitize_text_field'],
        'GS1'                                   => ['path' => ['additionalFields', 'GS1'], 'sanitize' => 'sanitize_text_field'],
        'GlobalGAP'                             => ['path' => ['additionalFields', 'GlobalGAP'], 'sanitize' => 'sanitize_text_field'],
        'description'                           => ['path' => ['description'], 'sanitize' => 'sanitize_textarea_field'],
        'title'                                 => ['path' => ['additionalFields', 'title'], 'sanitize' => 'sanitize_text_field'],
        'producer_name'                         => ['path' => ['additionalFields', 'producer', 'name'], 'sanitize' => 'sanitize_text_field'],
        'producer_website'                      => ['path' => ['additionalFields', 'producer', 'website'], 'sanitize' => 'esc_url_raw'],
        'producer_story'                        => ['path' => ['additionalFields', 'producer', 'story'], 'sanitize' => 'sanitize_textarea_field'],
        'producer_address'                      => ['path' => ['additionalFields', 'producer', 'address', 'address'], 'sanitize' => 'sanitize_text_field'],
        'environmental_and_biodiversity_impact' => ['path' => ['additionalFields', 'environmental_and_biodiversity_impact'], 'sanitize' => 'sanitize_textarea_field'],
        'animal_welfare'                        => ['path' => ['additionalFields', 'animal_welfare'], 'sanitize' => 'sanitize_textarea_field'],
        'social_impact'                         => ['path' => ['additionalFields', 'social_impact'], 'sanitize' => 'sanitize_textarea_field'],
        'certifications'                        => ['path' => ['additionalFields', 'certifications'], 'sanitize' => 'sanitize_textarea_field'],
        'co2'                                   => ['path' => ['additionalFields', 'co2'], 'sanitize' => 'sanitize_text_field'],
        'water_use'                             => ['path' => ['additionalFields', 'water_use'], 'sanitize' => 'sanitize_text_field'],
        'land_use'                              => ['path' => ['additionalFields', 'land_use'], 'sanitize' => 'sanitize_text_field'],
        'allergens'                             => ['path' => ['additionalFields', 'allergens'], 'sanitize' => 'sanitize_text_field'],
        'image'                                 => ['path' => ['additionalFields', 'image'], 'sanitize' => 'wp_unslash'],
        'category'                              => ['path' => ['additionalFields', 'category'], 'sanitize' => 'sanitize_text_field'],
    ];
}

/**
 * Sanitizza il valore in base al campo.
 */
function cc_sanitize_passport_inline_value($field_key, $field_value) {
    $allowed_fields = cc_get_allowed_passport_inline_fields();

    if (!isset($allowed_fields[$field_key])) {
        return null;
    }

    $callback = $allowed_fields[$field_key]['sanitize_callback'] ?? 'sanitize_text_field';

    if (is_callable($callback)) {
        return call_user_func($callback, wp_unslash($field_value));
    }

    return sanitize_text_field(wp_unslash($field_value));
}

/**
 * Recupera la chiave API di Google Maps da settings.php.
 */
function cc_get_google_maps_api_key() {
    $key = '';
    $settings_path = dirname(ABSPATH) . '/config/settings.php';
    if (file_exists($settings_path)) {
        include $settings_path;
        if (isset($apiKeyGoogleMaps)) {
            $key = $apiKeyGoogleMaps;
        }
    }
    if ($key === '') {
        $key = 'AIzaSyA7I9_QvDzlawvQYDildBOyFIyB7cn11Vw'; // Fallback
    }
    return $key;
}

/**
 * Esegue la geolocalizzazione dell'indirizzo tramite l'API di Google Maps.
 */
function cc_geocode_address($address) {
    $api_key = cc_get_google_maps_api_key();
    if ($api_key === '') {
        return null;
    }

    $url = "https://maps.googleapis.com/maps/api/geocode/json?address=" . rawurlencode($address) . "&key=" . $api_key;
    $response = wp_remote_get($url, ['timeout' => 15]);

    if (is_wp_error($response)) {
        error_log("[CC GEOCODE] ERROR: " . $response->get_error_message());
        return null;
    }

    $body = wp_remote_retrieve_body($response);
    $data = json_decode($body, true);

    if (isset($data['status']) && $data['status'] === 'OK') {
        $lat = $data['results'][0]['geometry']['location']['lat'];
        $lng = $data['results'][0]['geometry']['location']['lng'];
        return [
            'latitude'  => $lat,
            'longitude' => $lng
        ];
    }

    error_log("[CC GEOCODE] Failed with status: " . ($data['status'] ?? 'unknown'));
    return null;
}

/**
 * Carica un'immagine in base64 nel catalogo media di WordPress usando l'UUID come nome file.
 */
function cc_upload_base64_image_to_media($base64Data, $uuid) {
    $ext = 'jpg';
    if (preg_match('/^data:image\/(\w+);base64,/i', $base64Data, $matches)) {
        $ext = strtolower($matches[1] === 'jpeg' ? 'jpg' : $matches[1]);
        $base64Data = substr($base64Data, strpos($base64Data, ',') + 1);
    }

    $decoded = base64_decode(trim($base64Data), true);
    if ($decoded === false || strlen($decoded) === 0) {
        error_log("[CC WP_UPLOAD] ERROR: base64_decode failed.");
        return false;
    }

    require_once(ABSPATH . 'wp-admin/includes/file.php');
    require_once(ABSPATH . 'wp-admin/includes/media.php');
    require_once(ABSPATH . 'wp-admin/includes/image.php');

    $filename = sanitize_file_name($uuid . '.' . $ext);
    $upload = wp_upload_bits($filename, null, $decoded);

    if (!empty($upload['error'])) {
        error_log("[CC WP_UPLOAD] ERROR: wp_upload_bits failed – " . $upload['error']);
        return false;
    }

    $filetype = wp_check_filetype($filename);
    $attachment = array(
        'guid'           => $upload['url'],
        'post_mime_type' => $filetype['type'],
        'post_title'     => $uuid,
        'post_content'   => '',
        'post_status'    => 'inherit',
    );

    $attach_id = wp_insert_attachment($attachment, $upload['file']);
    if (is_wp_error($attach_id)) {
        error_log("[CC WP_UPLOAD] ERROR: wp_insert_attachment failed – " . $attach_id->get_error_message());
        return false;
    }

    $meta = wp_generate_attachment_metadata($attach_id, $upload['file']);
    wp_update_attachment_metadata($attach_id, $meta);
    update_post_meta($attach_id, '_blockchain_uuid', $uuid);

    error_log("[CC WP_UPLOAD] SUCCESS – attach_id=$attach_id uuid=$uuid");
    return $attach_id;
}

/**
 * AJAX: verifica se l'utente loggato è owner del passport.
 */
function cc_passport_owner_check() {
    $item_id = isset($_POST['itemid'])
        ? sanitize_text_field(wp_unslash($_POST['itemid']))
        : '';

    if ($item_id === '') {
        wp_send_json_error(['message' => 'Missing itemid'], 400);
    }

    $logged_in = is_user_logged_in();
    $is_owner = false;
    $current_user_email = '';

    if ($logged_in) {
        $current_user = wp_get_current_user();
        $current_user_email = !empty($current_user->user_email)
            ? strtolower(trim($current_user->user_email))
            : '';
    }

    $item_data = cc_get_item_info_by_id($item_id);

    if (empty($item_data)) {
        wp_send_json_error(['message' => 'Item not found'], 404);
    }

    $item_owner_email = cc_extract_item_owner_email($item_data);

    if ($logged_in && $current_user_email !== '' && $item_owner_email !== '') {
        $is_owner = ($current_user_email === $item_owner_email);
    }

    wp_send_json_success([
        'logged_in'     => $logged_in,
        'is_owner'      => $is_owner,
        'session_owner' => $current_user_email,
        'jwt_owner'     => $item_owner_email,
        'item_id'       => $item_id,
    ]);
}
add_action('wp_ajax_cc_passport_owner_check', 'cc_passport_owner_check');
add_action('wp_ajax_nopriv_cc_passport_owner_check', 'cc_passport_owner_check');

/**
 * AJAX: salva il batch di modifiche sulla Blockchain.
 */
function cc_save_passport_inline_field() {
    $t0 = microtime(true);
    error_log("[CC SAVE] START pid=" . getmypid());
    @set_time_limit(60);
    @ini_set('memory_limit', '256M');

    if (!is_user_logged_in()) {
        wp_send_json_error(['message' => 'Unauthorized'], 403);
    }

    $item_id = sanitize_text_field($_POST['itemid'] ?? '');
    $changes = $_POST['changes'] ?? []; 

    if (is_string($changes)) {
        $changes = json_decode(stripslashes($changes), true);
    }
    error_log("[CC SAVE] validated input at " . round(microtime(true)-$t0, 3) . "s");

    if (!$item_id || empty($changes) || !is_array($changes)) {
        wp_send_json_error(['message' => 'Missing or invalid data'], 400);
    }

    $item_data = cc_get_item_info_by_id($item_id);
    error_log("[CC SAVE] fetched item_data at " . round(microtime(true)-$t0, 3) . "s");

    if (!$item_data) {
        wp_send_json_error(['message' => 'Item not found'], 404);
    }

    $current_email = strtolower(trim(wp_get_current_user()->user_email));
    if ($current_email !== cc_extract_item_owner_email($item_data)) {
        wp_send_json_error(['message' => 'Forbidden'], 403);
    }

    $allowed = cc_get_allowed_passport_inline_fields();
    $validated_updates = [];

    foreach ($changes as $key => $value) {
        if (!isset($allowed[$key])) continue;

        if ($key === 'image') {
            $image_uuid = wp_generate_uuid4();
            $attach_id = cc_upload_base64_image_to_media($value, $image_uuid);
            if ($attach_id) {
                $sanitized_val = [
                    'source' => $image_uuid,
                    'tstamp' => time()
                ];
            } else {
                wp_send_json_error(['message' => 'WordPress media library upload failed.'], 500);
            }
        } elseif ($key === 'producer_address') {
            $sanitized_address = sanitize_text_field(wp_unslash($value));
            $geo = cc_geocode_address($sanitized_address);
            $lat = $geo['latitude'] ?? 0;
            $lng = $geo['longitude'] ?? 0;
            
            $sanitized_val = [
                'address'   => $sanitized_address,
                'latitude'  => $lat,
                'longitude' => $lng
            ];
            
            $validated_updates[] = [
                'key'   => 'producer_address',
                'path'  => ['additionalFields', 'producer', 'address'],
                'value' => $sanitized_val
            ];
            continue;
        } else {
            $sanitized_val = call_user_func($allowed[$key]['sanitize'], wp_unslash($value));
        }

        if ($key === 'allergens' && !empty($sanitized_val)) {
            if (is_string($sanitized_val)) {
                $sanitized_val = array_filter(array_map('trim', explode(',', $sanitized_val)));
            }
        }
        if ($key === 'category' && !empty($sanitized_val)) {
            if (is_string($sanitized_val)) {
                $sanitized_val = array_filter(array_map('trim', explode(',', $sanitized_val)));
            }
        }
        if ($key === 'certifications' && !empty($sanitized_val)) {
            if (is_string($sanitized_val)) {
                $decoded_certs = json_decode($sanitized_val, true);
                if (is_array($decoded_certs)) {
                    $sanitized_val = $decoded_certs;
                } else {
                    $sanitized_val = [];
                }
            }
        }
        $validated_updates[] = [
            'key'   => $key,
            'path'  => $allowed[$key]['path'],
            'value' => $sanitized_val
        ];
    }
    // Ensure company exists on the passport if missing.
    // error_log("[CC SAVE] checking company field at " . round(microtime(true)-$t0, 3) . "s");

    if (is_user_logged_in() && empty($item_data['additionalFields']['company'])) {
      // error_log("[CC SAVE] company field missing, adding from user meta at " . round(microtime(true)-$t0, 3) . "s");
      $company = get_user_meta(get_current_user_id(), 'company_name', true);
      $billing_company = get_user_meta(get_current_user_id(), 'billing_company', true);
      $final_company = !empty($company) ? $company : (!empty($billing_company) ? $billing_company : '');
        // error_log("[CC SAVE] current user ID: " . get_current_user_id());
        // error_log("[CC SAVE] full usermeta: " . print_r(get_user_meta(get_current_user_id()), true));
        // error_log("[CC SAVE] retrieved company from user meta: " . $company);
        // error_log("[CC SAVE] retrieved billing company from user meta: " . $billing_company);
        // error_log("[CC SAVE] final company: " . $final_company);
        if (!empty($final_company)) {
            $validated_updates[] = [
                'key'   => 'company',
                'path'  => ['additionalFields', 'company'],
                'value' => sanitize_text_field($final_company),
            ];
        }
    }

    if (empty($validated_updates)) {
        wp_send_json_error(['message' => 'No valid updates provided'], 400);
    }
    #error_log("[CC SAVE] built validated_updates at " . round(microtime(true)-$t0, 3) . "s");

    if (function_exists('cc_update_passport_item_field')) {
        #error_log("[CC SAVE] calling cc_update_passport_item_field at " . round(microtime(true)-$t0, 3) . "s");
        $result = cc_update_passport_item_field($item_id, $validated_updates, $item_data);
        #error_log("[CC SAVE] returned from cc_update_passport_item_field at " . round(microtime(true)-$t0, 3) . "s, result=" . print_r($result, true));
        if ($result === true) {
            #error_log("[CC SAVE] about to send_json_success at " . round(microtime(true)-$t0, 3) . "s");
            wp_send_json_success('Batch saved to Blockchain');
        } elseif (is_wp_error($result)) {
            wp_send_json_error(['message' => $result->get_error_message()], 500);
        }
    }

    wp_send_json_error(['message' => 'Blockchain storage failed'], 500);
}

add_action('wp_ajax_cc_save_passport_inline_field', 'cc_save_passport_inline_field');