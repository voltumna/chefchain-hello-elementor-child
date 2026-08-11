<?php
if (!defined('ABSPATH')) { exit; }

function cc_get_catalog_data() {
    @set_time_limit(60);

    // JWT per la chiamata al backend blockchain
    $auth_header = '';
    if (!empty($_SERVER['HTTP_AUTHORIZATION'])) {
        $auth_header = trim($_SERVER['HTTP_AUTHORIZATION']);
    } elseif (!empty($_SERVER['HTTP_X_JWT'])) {
        $auth_header = 'Bearer ' . trim($_SERVER['HTTP_X_JWT']);
    } elseif (function_exists('getallheaders')) {
        $headers = getallheaders();
        if (!empty($headers['Authorization'])) {
            $auth_header = trim($headers['Authorization']);
        } elseif (!empty($headers['authorization'])) {
            $auth_header = trim($headers['authorization']);
        }
    }

    if (empty($auth_header)) {
        wp_send_json_error(['message' => 'Missing Authorization token'], 401);
    }

    $clean_jwt = preg_replace('/^Bearer\s+/i', '', $auth_header);
    $type_raw  = isset($_GET['type']) ? trim($_GET['type']) : 'Product';

    // Email utente WP loggato — stesso metodo usato in passport-inline-editor.php riga 235
    $current_user  = wp_get_current_user();
    $current_email = strtolower(trim($current_user->user_email ?? ''));

    $candidate_urls = [
        'http://cc-be-6:8080/api/item/getAll',
        'http://cc-be-6:8080/api/item/all',
        'http://cc-be-6:8080/api/item/list',
        'http://cc-be-6:8080/api/item',
        'http://cc-be-6:8080/api/items',
        'http://cc-be-6:8080/api/item/getAll?type=' . rawurlencode($type_raw),
        'http://cc-be-6:8080/api/item/all?type='    . rawurlencode($type_raw),
        'http://cc-be-6:8080/api/item/list?type='   . rawurlencode($type_raw),
        'http://cc-be-6:8080/api/item?type='        . rawurlencode($type_raw),
        'http://cc-be-6:8080/api/items?type='       . rawurlencode($type_raw),
    ];

    foreach ($candidate_urls as $api_url) {
        $response = wp_remote_get($api_url, [
            'headers' => [
                'Authorization' => 'Bearer ' . $clean_jwt,
                'Accept'        => 'application/json',
                'Content-Type'  => 'application/json',
            ],
            'timeout' => 10,
        ]);

        if (is_wp_error($response)) { continue; }

        $code    = (int) wp_remote_retrieve_response_code($response);
        $body    = wp_remote_retrieve_body($response);
        $decoded = json_decode($body, true);

        if ($code >= 200 && $code < 300 && is_array($decoded)) {

            error_log('[CC CATALOG] route=' . $api_url . ' | total=' . count($decoded) . ' | current_email=' . $current_email . ' | sample_owner=' . ($decoded[0]['owner'] ?? 'N/A'));

            // Filtro owner — stesso pattern di cc_extract_item_owner_email() in passport-inline-editor.php
            if (!empty($current_email)) {
                $filtered = array_values(array_filter($decoded, function($item) use ($current_email) {
                    $candidates = [];
                    if (is_array($item)) {
                        $candidates = [
                            $item['owner']                                          ?? '',
                            $item['owner_email']                                    ?? '',
                            $item['data']['owner']                                  ?? '',
                            $item['data']['owner_email']                            ?? '',
                            $item['additionalFields']['owner']                      ?? '',
                            $item['additionalFields']['owner_email']                ?? '',
                            $item['additionalFields']['producer']['email']          ?? '',
                            $item['additionalFields']['producer']['owner']          ?? '',
                            $item['additionalFields']['company_email']              ?? '',
                        ];
                    }
                    foreach ($candidates as $c) {
                        if (!empty($c) && strtolower(trim($c)) === $current_email) {
                            return true;
                        }
                    }
                    return false;
                }));

                error_log('[CC CATALOG] filtered=' . count($filtered));
                $final = !empty($filtered) ? $filtered : $decoded;
            } else {
                $final = $decoded;
            }

            wp_send_json_success($final);
        }
    }

    wp_send_json_error(['message' => 'No working catalog endpoint found'], 500);
}

add_action('wp_ajax_cc_catalog_items',        'cc_get_catalog_data');
add_action('wp_ajax_nopriv_cc_catalog_items', 'cc_get_catalog_data');
