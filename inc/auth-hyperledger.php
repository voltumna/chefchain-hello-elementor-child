<?php
if (!defined('ABSPATH')) { exit; }

function cc_call_external_api_after_login($user_login, $user) {
    // Endpoint rigoroso per il login Blockchain
    $api_url = 'http://cc-be-6:8080/api/account/authorize';
    
    if (!$user) { $user = get_user_by('login', $user_login); }
    if (!$user) return false;

    // Autenticazione Basic (Email:Password) per scambiarla con il JWT
    $credentials = base64_encode($user->user_email . ':' . $user->user_pass);
    
    $response = wp_remote_post($api_url, [
        'headers' => [
            'Authorization' => 'Basic ' . $credentials,
            'Content-Type'  => 'application/json',
        ],
        'timeout' => 15
    ]);

    if (is_wp_error($response)) return false;
    
    $headers = wp_remote_retrieve_headers($response);
    return $headers['authorization'] ?? false;
}

function cc_get_authorization_token() {
    check_ajax_referer('cc_jwt_auth_action', 'nonce');
    if (!is_user_logged_in()) { wp_send_json_error('Forbidden', 403); }

    $user = wp_get_current_user();
    $token = cc_call_external_api_after_login($user->user_login, $user);

    if ($token) {
        // Pulizia totale: restituiamo solo la stringa del token pura
        $clean_token = preg_replace('/^Bearer\s+/i', '', $token);
        wp_send_json_success(['jwt_auth' => $clean_token]);
    } else {
        wp_send_json_error('Auth Failed', 500);
    }
}
add_action('wp_ajax_get_authorization_token', 'cc_get_authorization_token');