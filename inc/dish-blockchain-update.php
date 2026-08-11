<?php
if (!defined('ABSPATH')) {
    exit;
}

/**
 * Esegue l'aggiornamento massivo di più campi in un'unica transazione.
 */
function cc_update_dish_item_field($item_id, $updates = [], $item_data = null) {
    $item_id = sanitize_text_field($item_id);
    if ($item_id === '' || empty($updates)) {
        return new WP_Error('invalid_data', 'Missing item_id or updates array.');
    }

    if (!is_user_logged_in()) {
        return new WP_Error('unauthorized', 'User is not logged in.');
    }
    
    // Recuperiamo il JWT dall'header inviato dal frontend
    $jwt = isset($_SERVER['HTTP_X_JWT']) ? sanitize_text_field(wp_unslash($_SERVER['HTTP_X_JWT'])) : '';

    if (empty($jwt)) {
        $user = wp_get_current_user();
        $jwt = cc_call_external_api_after_login($user->user_login, $user);
    }

    if (!$jwt) {
        error_log('[CC PASSPORT UPDATE] JWT missing');
        return new WP_Error('jwt_missing', 'Unable to retrieve API authorization token.');
    }

    if (!is_array($item_data) || empty($item_data)) {
        return new WP_Error('invalid_item', 'Original dish data is invalid or empty.');
    }

    // Applichiamo TUTTE le modifiche all'oggetto item_data locale
    foreach ($updates as $update) {
        $path = $update['path'];
        $val  = $update['value'];
        cc_set_nested_dish_value($item_data, $path, $val);
    }

    // Clean up redundant fields for Dish items
    if (($item_data['type'] ?? '') === 'Dish' || ($item_data['additionalFields']['type'] ?? '') === 'Dish') {
        if (isset($item_data['additionalFields']['type'])) {
            unset($item_data['additionalFields']['type']);
        }
        if (isset($item_data['additionalFields']['producer'])) {
            unset($item_data['additionalFields']['producer']);
        }
        if (isset($item_data['additionalFields']['address'])) {
            unset($item_data['additionalFields']['address']);
        }
    }

    // Prepariamo il payload unico per la Blockchain - Solo root elements consentiti
    $payload = [
        'itemId'           => $item_id,
        'type'             => $item_data['type'] ?? 'Product',
        'name'             => $item_data['name'] ?? '',
        'description'      => $item_data['description'] ?? '',
        'additionalFields' => $item_data['additionalFields'] ?? new stdClass(),
    ];
    #error_log("[CC UPDATE] Prepared payload for item_id=$item_id: " . wp_json_encode($payload));
    $api_url = 'http://cc-be-6:8080/api/item/edit';
    $authorization_header = stripos($jwt, 'Bearer ') === 0 ? $jwt : 'Bearer ' . $jwt;
    #error_log("[CC UPDATE] Sending request to $api_url with JWT: " . substr($authorization_header, 0, 20) . '...');
    $response = wp_remote_request($api_url, [
        'method'  => 'PUT',
        'timeout' => 30,
        'headers' => [
            'Authorization' => $authorization_header,
            'Content-Type'  => 'application/json',
            'Accept'        => 'application/json',
        ],
        'body'    => wp_json_encode($payload),
    ]);
    #error_log("[CC UPDATE] AFTER wp_remote_request, elapsed=" . round(microtime(true) - $t_before, 3) . "s");
    if (is_wp_error($response)) {
        return new WP_Error('blockchain_network_error', 'Network error: ' . $response->get_error_message());
    }

    $code = wp_remote_retrieve_response_code($response);
    $body = wp_remote_retrieve_body($response);

    if ($code >= 200 && $code < 300) {
        return true;
    }

    // Decodifica l'errore della Blockchain per estrarre il messaggio reale
    $data = json_decode($body, true);
    $msg = $data['message'] ?? $data['data']['message'] ?? $data['error'] ?? 'HTTP Error ' . $code;

    return new WP_Error('blockchain_error', 'Blockchain error (' . $code . '): ' . $msg);
}

function cc_set_nested_dish_value(&$array, $path, $value) {
    $ref = &$array;
    foreach ($path as $index => $segment) {
        if ($index === count($path) - 1) {
            $ref[$segment] = $value;
            return;
        }
        if (!isset($ref[$segment]) || !is_array($ref[$segment])) {
            $ref[$segment] = [];
        }
        $ref = &$ref[$segment];
    }
}