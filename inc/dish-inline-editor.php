<?php
if (!defined('ABSPATH')) {
    exit;
}

function cc_get_allowed_dish_inline_fields() {
    return [
        'name'                                  => ['path' => ['name'], 'sanitize' => 'sanitize_text_field'],
        'description'                           => ['path' => ['description'], 'sanitize' => 'sanitize_textarea_field'],
        'title'                                 => ['path' => ['additionalFields', 'title'], 'sanitize' => 'sanitize_text_field'],
        'environmental_and_biodiversity_impact' => ['path' => ['additionalFields', 'environmental_and_biodiversity_impact'], 'sanitize' => 'sanitize_textarea_field'],
        'animal_welfare'                        => ['path' => ['additionalFields', 'animal_welfare'], 'sanitize' => 'sanitize_textarea_field'],
        'social_impact'                         => ['path' => ['additionalFields', 'social_impact'], 'sanitize' => 'sanitize_textarea_field'],
        'cookingTypes'                          => ['path' => ['additionalFields', 'cookingTypes'], 'sanitize' => 'sanitize_textarea_field'],
        'allergens'                             => ['path' => ['additionalFields', 'allergens'], 'sanitize' => 'sanitize_text_field'],
        'ingredients'                           => ['path' => ['additionalFields', 'ingredients'], 'sanitize' => 'sanitize_textarea_field'],
        'co2'                                   => ['path' => ['additionalFields', 'co2'], 'sanitize' => 'sanitize_text_field'],
        'water_use'                             => ['path' => ['additionalFields', 'water_use'], 'sanitize' => 'sanitize_text_field'],
        'land_use'                              => ['path' => ['additionalFields', 'land_use'], 'sanitize' => 'sanitize_text_field'],
        'image'                                 => ['path' => ['additionalFields', 'image'], 'sanitize' => 'wp_unslash'],
        'nutritionalInfo'                       => ['path' => ['additionalFields', 'nutritionalInfo'], 'sanitize' => 'wp_unslash'],
        'producer_name'                         => ['path' => ['additionalFields', 'producer', 'name'], 'sanitize' => 'sanitize_text_field'],
        'producer_website'                      => ['path' => ['additionalFields', 'producer', 'website'], 'sanitize' => 'sanitize_text_field'],
        'producer_story'                        => ['path' => ['additionalFields', 'producer', 'story'], 'sanitize' => 'sanitize_textarea_field'],
        'producer_address'                      => ['path' => ['additionalFields', 'producer', 'address'], 'sanitize' => 'sanitize_text_field'],
    ];
}

/**
 * Sanitizza il valore in base al campo.
 */
function cc_sanitize_dish_inline_value($field_key, $field_value) {
    $allowed_fields = cc_get_allowed_dish_inline_fields();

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
 * AJAX: verifica se l'utente loggato è owner del dish.
 */
function cc_dish_owner_check() {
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
add_action('wp_ajax_cc_dish_owner_check', 'cc_dish_owner_check');
add_action('wp_ajax_nopriv_cc_dish_owner_check', 'cc_dish_owner_check');

/**
 * AJAX: salva il batch di modifiche sulla Blockchain.
 */
function cc_save_dish_inline_field() {
    $t0 = microtime(true);
    error_log("[CC SAVE] START pid=" . getmypid());
    @set_time_limit(60);
    @ini_set('memory_limit', '256M');
    $title       = trim($changes['name'] ?? $changes['title'] ?? '');
    $description = trim($changes['description'] ?? '');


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
    if ($item_id === 'new-item' || isset($changes['name']) || isset($changes['description'])) {
        error_log("[CC_CREATE_DISH] new item: title $title, desc $description");
        if (empty($title) || empty($description)) {
            error_log("[CC_CREATE_DISH] empty detected");
            wp_send_json_error([
                'message' => 'Validation Error: Name and Description are required.'
            ], 400);
            exit;
        }
    }

    $is_creation = ($item_id === 'new-dish' || $item_id === 'new-item');

    if ($is_creation) {
        $item_data = [
            'type'             => 'Dish'
        ];
    } else {
        $item_data = cc_get_item_info_by_id($item_id);
        error_log("[CC SAVE] fetched item_data at " . round(microtime(true)-$t0, 3) . "s");

        if (!$item_data) {
            wp_send_json_error(['message' => 'Item not found'], 404);
        }

        $current_email = strtolower(trim(wp_get_current_user()->user_email));
        if ($current_email !== cc_extract_item_owner_email($item_data)) {
            wp_send_json_error(['message' => 'Forbidden'], 403);
        }
    }

    $allowed = cc_get_allowed_dish_inline_fields();
    $validated_updates = [];

    foreach ($changes as $key => $value) {
        if (!isset($allowed[$key])) continue;

        if ($key === 'producer_address') {
            $geo = function_exists('cc_geocode_address') ? cc_geocode_address($value) : null;
            $lat = $geo['latitude'] ?? 0;
            $lng = $geo['longitude'] ?? 0;
            
            $sanitized_val = [
                'address'   => sanitize_text_field(wp_unslash($value)),
                'latitude'  => $lat,
                'longitude' => $lng
            ];
            
            $validated_updates[] = [
                'key'   => 'producer_address',
                'path'  => ['additionalFields', 'producer', 'address'],
                'value' => $sanitized_val
            ];
            continue;
        }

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
        } else {
            $sanitized_val = call_user_func($allowed[$key]['sanitize'], wp_unslash($value));
        }
        if ($key === 'ingredients') {
            error_log("[CC_CREATE_DISH] $key: " . print_r($value, true));

            $sanitized_val = $value;

            // 1. If it's a stringified JSON (e.g. "[{\"id\":\"123\"}]"), unslash & decode
            if (is_string($sanitized_val)) {
                $unslashed = wp_unslash($sanitized_val);
                $decoded = json_decode($unslashed, true);

                if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
                    $sanitized_val = $decoded;
                } else {
                    // Fallback: comma-separated string
                    $sanitized_val = array_filter(array_map('trim', explode(',', $sanitized_val)));
                }
            }

            // 2. Sanitize elements safely (whether originally an array or decoded above)
            if (is_array($sanitized_val)) {
                $clean_ingredients = [];
                foreach ($sanitized_val as $ing) {
                    if (is_array($ing)) {
                        // Preserves UUID key-value objects: {"24ac...": "new one 2"}
                        $clean_ingredients[] = array_map('sanitize_text_field', wp_unslash($ing));
                    } else {
                        $clean_ingredients[] = sanitize_text_field(wp_unslash($ing));
                    }
                }
                $sanitized_val = $clean_ingredients;
            } else {
                $sanitized_val = [];
            }
        }
        if ($key === 'nutritionalInfo' && !empty($sanitized_val)) {
            if (is_string($sanitized_val)) {
                $decoded_nutr = json_decode($sanitized_val, true);
                if (is_array($decoded_nutr) || is_object($decoded_nutr)) {
                    $sanitized_val = $decoded_nutr;
                }
            }
        }
        if ($key === 'allergens' || $key === 'cookingTypes') {
            error_log("[CC_CREATE_DISH] $key: " . print_r($value, true));

            // Determine working input (whether string or raw array)
            $input_data = $value;

            // Handle stringified JSON or comma-separated string
            if (is_string($input_data)) {
                $unslashed = wp_unslash($input_data);
                $decoded   = json_decode($unslashed, true);

                if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
                    $input_data = $decoded;
                } else {
                    $input_data = array_filter(array_map('trim', explode(',', $input_data)));
                }
            }

            // Sanitize elements
            if (is_array($input_data)) {
                $sanitized_val = array_values(array_map('sanitize_text_field', wp_unslash($input_data)));
            } else {
                $sanitized_val = [];
            }
        }
        $validated_updates[] = [
            'key'   => $key,
            'path'  => $allowed[$key]['path'],
            'value' => $sanitized_val
        ];
    }
    // Ensure company exists on the dish if missing.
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

    // Apply all nested updates to local item_data
    foreach ($validated_updates as $update) {
        $path = $update['path'];
        $val  = $update['value'];
        cc_set_nested_dish_value($item_data, $path, $val);
    }

    // Clean up redundant fields for Dish items
    if (($item_data['type'] ?? '') === 'Dish') {
        if (isset($item_data['additionalFields']['producer'])) {
            unset($item_data['additionalFields']['producer']);
        }
        if (isset($item_data['additionalFields']['address'])) {
            unset($item_data['additionalFields']['address']);
        }
    }

    if ($is_creation) {
        // Retrieve authorization JWT token
        $jwt = isset($_SERVER['HTTP_X_JWT']) ? sanitize_text_field(wp_unslash($_SERVER['HTTP_X_JWT'])) : '';
        if (empty($jwt)) {
            $user = wp_get_current_user();
            $jwt = cc_call_external_api_after_login($user->user_login, $user);
        }
        if (!$jwt) {
            wp_send_json_error(['message' => 'Unable to retrieve API authorization token.'], 401);
        }
        $authorization_header = stripos($jwt, 'Bearer ') === 0 ? $jwt : 'Bearer ' . $jwt;
        
        $payload = [
            'type'             => 'Dish',
            'name'             => $item_data['name'] ?? '',
            'description'      => $item_data['description'] ?? '',
            'additionalFields' => $item_data['additionalFields'] ?? new stdClass(),
        ];

        $response = wp_remote_post('http://cc-be-6:8080/api/item/create', [
            'timeout' => 30,
            'headers' => [
                'Authorization' => $authorization_header,
                'Content-Type'  => 'application/json',
                'Accept'        => 'application/json',
            ],
            'body'    => wp_json_encode($payload),
        ]);

        if (is_wp_error($response)) {
            wp_send_json_error(['message' => 'Blockchain network error: ' . $response->get_error_message()], 500);
        }

        $code = wp_remote_retrieve_response_code($response);
        $body = wp_remote_retrieve_body($response);

        if ($code >= 200 && $code < 300) {
            $resp_data = json_decode($body, true);
            
            // Extract the new itemId explicitly in PHP
            $new_item_id = '';
            if (is_array($resp_data)) {
                $new_item_id = $resp_data['itemId'] ?? $resp_data['id'] ?? $resp_data['uuid'] ?? '';
            }
            if (empty($new_item_id) && preg_match('/([a-fA-F0-9-]{36})/i', $body, $matches)) {
                $new_item_id = $matches[1];
            }

            wp_send_json_success([
                'message' => 'Dish created successfully!',
                'itemId'  => $new_item_id,
                'data'    => $resp_data
            ]);
        } else {
            $resp_data = json_decode($body, true);
            $msg = $resp_data['message'] ?? $resp_data['data']['message'] ?? 'HTTP Error ' . $code;
            wp_send_json_error(['message' => 'Blockchain error: ' . $msg], 500);
        }
    }

    if (function_exists('cc_update_dish_item_field')) {
        #error_log("[CC SAVE] calling cc_update_dish_item_field at " . round(microtime(true)-$t0, 3) . "s");
        $result = cc_update_dish_item_field($item_id, $validated_updates, $item_data);
        #error_log("[CC SAVE] returned from cc_update_dish_item_field at " . round(microtime(true)-$t0, 3) . "s, result=" . print_r($result, true));
        if ($result === true) {
            #error_log("[CC SAVE] about to send_json_success at " . round(microtime(true)-$t0, 3) . "s");
            wp_send_json_success('Batch saved to Blockchain');
        } elseif (is_wp_error($result)) {
            wp_send_json_error(['message' => $result->get_error_message()], 500);
        }
    }

    wp_send_json_error(['message' => 'Blockchain storage failed'], 500);
}

add_action('wp_ajax_cc_save_dish_inline_field', 'cc_save_dish_inline_field');