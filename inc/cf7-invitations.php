<?php
if (!defined('ABSPATH')) {
    exit;
}

/**
 * CF7 + Ultimate Member:
 * - mail tags per logo/company
 * - special tags (logo HTML, line, brackets, invitation-link)
 * - prefill posted_data / hidden fields
 * - validazione email invitato
 * - AJAX check email
 * - cleanup inviti da CF7 DB quando l'utente si registra
 * - shortcode elenco inviti
 * - popup preview invito
 */

// --------------------------------------------------
// CF7 mail tags
add_filter('wpcf7_mail_tag_replaced', function ($replaced, $submitted, $html, $mail_tag) {
    $name = $mail_tag->field_name();

    // semplice: passare l'URL così com'è
    if ($name === 'inviter-company-logo') {
        $url = trim((string) $submitted);
        return $url ? esc_url($url) : '';
    }

    return $replaced;
}, 10, 4);

// special tags: logo HTML, line, brackets, invitation-link
add_filter('wpcf7_special_mail_tags', function ($out, $name) {
    $s = WPCF7_Submission::get_instance();
    $d = $s ? $s->get_posted_data() : [];

    if ($name === 'inviter-company-logo-html') {
        $logo    = trim((string) ($d['inviter-company-logo'] ?? ''));
        $company = trim((string) ($d['inviter-company'] ?? ''));

        if (!$logo) {
            return '';
        }

        return '<img src="' . esc_url($logo) . '" alt="' . esc_attr($company ?: 'Company') . '" style="max-height:28px;max-width:220px;">';
    }

    if ($name === 'inviter-company-brackets') {
        $company = trim((string) ($d['inviter-company'] ?? ''));
        return $company !== '' ? ' (' . $company . ')' : '';
    }

    if ($name === 'inviter-company-line') {
        $inviter = trim((string) ($d['inviter-name'] ?? ''));
        $company = trim((string) ($d['inviter-company'] ?? ''));

        if (!$inviter) {
            return 'You have been invited to join the ChefChain community.';
        }

        return 'You have been invited by <strong>' . esc_html($inviter) . '</strong>'
            . ($company ? ' (' . esc_html($company) . ')' : '')
            . ' to join the ChefChain community of producers and farmers on a mission to bring transparency to the food system using the power of blockchain.';
    }

    if ($name === 'invitation-link') {
        $invitee = isset($d['invitee-email']) ? sanitize_email($d['invitee-email']) : '';
        $owner   = isset($d['user-email']) ? sanitize_email($d['user-email']) : '';
        $link    = add_query_arg(['invited' => $invitee, 'by' => $owner], home_url('/register/'));

        return esc_url($link);
    }

    return $out;
}, 10, 2);

// --------------------------------------------------
// CF7 posted data prefill (owner/inviter/logo)
add_filter('wpcf7_posted_data', function ($data) {
    if (!is_user_logged_in()) {
        return $data;
    }

    $u = wp_get_current_user();

    $data['user-email'] = $u->user_email;

    $name = trim(($u->first_name ?? '') . ' ' . ($u->last_name ?? ''));
    if ($name === '') {
        $name = $u->display_name ?: $u->user_login;
    }
    $data['inviter-name'] = $name;

    $company = get_user_meta($u->ID, 'company_name', true);
    if (!$company) $company = get_user_meta($u->ID, 'billing_company', true);
    if (!$company) $company = get_user_meta($u->ID, 'organization', true);
    $data['inviter-company'] = $company;

    $logo_url = trim((string) get_user_meta($u->ID, 'company_logo_url', true));

    if (!$logo_url) {
        $logo_id = (int) get_user_meta($u->ID, 'company_logo', true);
        if ($logo_id) {
            $tmp = wp_get_attachment_url($logo_id);
            if ($tmp) {
                $logo_url = $tmp;
            }
        }
    }

    if (!$logo_url && function_exists('um_get_user_avatar_url')) {
        $tmp = um_get_user_avatar_url($u->ID);
        if ($tmp) {
            $logo_url = $tmp;
        }
    }

    if (!$logo_url) {
        $profile_photo = get_user_meta($u->ID, 'profile_photo', true);
        if ($profile_photo) {
            if (filter_var($profile_photo, FILTER_VALIDATE_URL)) {
                $logo_url = $profile_photo;
            } elseif (function_exists('UM') && method_exists(UM()->uploader(), 'get_upload_user_base_url')) {
                $logo_url = trailingslashit(UM()->uploader()->get_upload_user_base_url($u->ID)) . ltrim($profile_photo, '/');
            }
        }
    }

    if (!$logo_url) {
        $logo_url = get_site_icon_url(128);
    }
    if (!$logo_url) {
        $logo_url = 'https://chefchain.org/ch3fch41n/wp-content/uploads/2024/04/fnf-01-e1713734648670.png';
    }

    $data['inviter-company-logo'] = esc_url_raw($logo_url);

    return $data;
}, 20);

// --------------------------------------------------
// CF7 hidden fields (owner + inviter + logo) + logging
add_filter('wpcf7_form_hidden_fields', function ($fields) {
    if (!is_user_logged_in()) {
        $fields['user-email'] = '';
        return $fields;
    }

    $u = wp_get_current_user();

    $fields['user-email'] = $u->user_email;

    $name = trim(($u->first_name ?? '') . ' ' . ($u->last_name ?? ''));
    if ($name === '') {
        $name = $u->display_name ?: $u->user_login;
    }
    $fields['inviter-name'] = $name;

    $company = get_user_meta($u->ID, 'company_name', true);
    if (!$company) $company = get_user_meta($u->ID, 'billing_company', true);
    if (!$company) $company = get_user_meta($u->ID, 'organization', true);
    $fields['inviter-company'] = $company;

    $logo_url = trim((string) get_user_meta($u->ID, 'company_logo_url', true));

    if (!$logo_url) {
        $logo_id = (int) get_user_meta($u->ID, 'company_logo', true);
        if ($logo_id) {
            $tmp = wp_get_attachment_url($logo_id);
            if ($tmp) {
                $logo_url = $tmp;
            }
        }
    }

    if (!$logo_url && function_exists('um_get_user_avatar_url')) {
        $tmp = um_get_user_avatar_url($u->ID);
        if ($tmp) {
            $logo_url = $tmp;
        }
    }

    if (!$logo_url) {
        $profile_photo = get_user_meta($u->ID, 'profile_photo', true);
        if ($profile_photo) {
            if (filter_var($profile_photo, FILTER_VALIDATE_URL)) {
                $logo_url = $profile_photo;
            } elseif (function_exists('UM') && method_exists(UM()->uploader(), 'get_upload_user_base_url')) {
                $logo_url = trailingslashit(UM()->uploader()->get_upload_user_base_url($u->ID)) . ltrim($profile_photo, '/');
            }
        }
    }

    if (!$logo_url) {
        $logo_url = get_site_icon_url(128);
    }
    if (!$logo_url) {
        $logo_url = 'https://chefchain.org/ch3fch41n/wp-content/uploads/2024/04/fnf-01-e1713734648670.png';
    }

    $fields['inviter-company-logo'] = esc_url_raw($logo_url);

    return $fields;
}, 50);

add_action('wpcf7_before_send_mail', function () {
    if ($s = WPCF7_Submission::get_instance()) {
        $d = $s->get_posted_data();
        error_log('[CF7] user-email=' . ($d['user-email'] ?? 'MISSING'));
    }
});

// --------------------------------------------------
// delete invites when registered (cleanup CF7 DB)
add_action('um_registration_complete', function ($user_id, $submitted_data = [], $form_data = []) {
    global $wpdb;

    $user = get_userdata($user_id);
    if (!$user || empty($user->user_email)) {
        return;
    }

    $registered_email = strtolower(trim($user->user_email));
    if ($registered_email === '') {
        return;
    }

    $form_id = 2359; // invitation CF7 form ID

    $has_col = function ($t, $name) use ($wpdb) {
        return (bool) $wpdb->get_var($wpdb->prepare("SHOW COLUMNS FROM `$t` LIKE %s", $name));
    };

    $detect_schema = function ($t) use ($wpdb) {
        $cols  = (array) $wpdb->get_col("SHOW COLUMNS FROM `$t`");
        $lower = array_map('strtolower', $cols);

        if (in_array('data_id', $lower, true) && in_array('name', $lower, true) && in_array('value', $lower, true)) {
            return 'VDATA';
        }

        if (
            (in_array('form_value', $lower, true) || in_array('data', $lower, true) || in_array('fields', $lower, true) || in_array('payload', $lower, true) || in_array('content', $lower, true) || in_array('meta', $lower, true)) &&
            (in_array('form_post_id', $lower, true) || in_array('cf7_id', $lower, true) || in_array('form_id', $lower, true) || in_array('post_id', $lower, true))
        ) {
            return 'CFDB7';
        }

        if (in_array('form_value', $lower, true) || in_array('data', $lower, true) || in_array('fields', $lower, true) || in_array('payload', $lower, true) || in_array('content', $lower, true) || in_array('meta', $lower, true)) {
            return 'ROWJSON';
        }

        return '';
    };

    $json_col_for = function ($t) use ($has_col) {
        foreach (['form_value', 'data', 'fields', 'payload', 'content', 'meta'] as $c) {
            if ($has_col($t, $c)) {
                return $c;
            }
        }
        return null;
    };

    $id_col_for = function ($t) use ($has_col) {
        foreach (['form_post_id', 'cf7_id', 'form_id', 'post_id'] as $c) {
            if ($has_col($t, $c)) {
                return $c;
            }
        }
        return null;
    };

    $found_schema = '';
    $table        = '';
    $best_count   = -1;

    $tables = (array) $wpdb->get_col('SHOW TABLES');
    foreach ($tables as $t) {
        if (preg_match('/_options$|_posts$|_postmeta$|_users$|_usermeta$|_terms$|_termmeta$|_term_taxonomy$|_term_relationships$/', $t)) {
            continue;
        }

        $schema = $detect_schema($t);
        if (!$schema) {
            continue;
        }

        $count = 0;

        if ($schema === 'VDATA') {
            if ($has_col($t, 'name') && $has_col($t, 'value')) {
                $params = [];
                $sql    = "SELECT COUNT(DISTINCT data_id) FROM `$t` WHERE name='invitee-email'";
                if ($has_col($t, 'cf7_id') && $form_id) {
                    $sql   .= " AND cf7_id=%d";
                    $params[] = $form_id;
                }
                $count = $params
                    ? (int) $wpdb->get_var($wpdb->prepare($sql, $params))
                    : (int) $wpdb->get_var($sql);
            }
        } else {
            $data_col = $json_col_for($t);
            if ($data_col) {
                $params = ["%invitee-email%"];
                $id_col = $id_col_for($t);
                $sql    = "SELECT COUNT(*) FROM `$t` WHERE `$data_col` LIKE %s";
                if ($id_col && $form_id) {
                    $sql   .= " AND `$id_col`=%d";
                    $params[] = $form_id;
                }
                $count = (int) $wpdb->get_var($wpdb->prepare($sql, $params));
            }
        }

        if ($count > $best_count) {
            $best_count   = $count;
            $table        = $t;
            $found_schema = $schema;
        }
    }

    if (!$table || !$found_schema) {
        error_log('[INVITES CLEANUP] No matching invite table found.');
        return;
    }

    if ($found_schema === 'VDATA') {
        $params = ['invitee-email', $registered_email];
        $sql    = "SELECT DISTINCT data_id FROM `$table` WHERE name=%s AND LOWER(value)=%s";

        if ($has_col($table, 'cf7_id') && $form_id) {
            $sql   .= " AND cf7_id=%d";
            $params[] = $form_id;
        }

        $data_ids = (array) $wpdb->get_col($wpdb->prepare($sql, $params));

        foreach ($data_ids as $data_id) {
            $wpdb->delete($table, ['data_id' => (int) $data_id], ['%d']);
        }

        error_log('[INVITES CLEANUP] Deleted VDATA invites for ' . $registered_email . ' from ' . $table . ' count=' . count($data_ids));
    } else {
        $data_col = $json_col_for($table);
        $id_col   = $id_col_for($table);

        if (!$data_col) {
            error_log('[INVITES CLEANUP] No JSON column found in ' . $table);
            return;
        }

        $where  = "`$data_col` LIKE %s";
        $params = ['%' . $wpdb->esc_like($registered_email) . '%'];

        if ($id_col && $form_id) {
            $where .= " AND `$id_col`=%d";
            $params[] = $form_id;
        }

        $sql  = "SELECT * FROM `$table` WHERE $where";
        $rows = (array) $wpdb->get_results($wpdb->prepare($sql, $params));

        foreach ($rows as $row) {
            $row_arr    = (array) $row;
            $primary_id = $row_arr['id'] ?? $row_arr['ID'] ?? null;
            if ($primary_id) {
                $wpdb->delete($table, ['id' => (int) $primary_id], ['%d']);
            }
        }

        error_log('[INVITES CLEANUP] Deleted JSON invites for ' . $registered_email . ' from ' . $table . ' count=' . count($rows));
    }
}, 10, 3);

// --------------------------------------------------
// check email for invites to avoid duplicates (CF7 validation)
add_filter('wpcf7_validate_email*', 'chefchain_validate_invitee_email_not_registered', 20, 2);
add_filter('wpcf7_validate_email', 'chefchain_validate_invitee_email_not_registered', 20, 2);

function chefchain_validate_invitee_email_not_registered($result, $tag) {
    $tag_name = is_object($tag) && isset($tag->name) ? $tag->name : '';

    if ($tag_name !== 'invitee-email') {
        return $result;
    }

    $email = isset($_POST['invitee-email']) ? sanitize_email(wp_unslash($_POST['invitee-email'])) : '';
    if (!$email) {
        return $result;
    }

    if (get_user_by('email', $email)) {
        $result->invalidate($tag, 'This email is already registered. No invitation is needed.');
    }

    return $result;
}

// AJAX: check email esistenza
add_action('wp_ajax_chefchain_check_invitee_email', 'chefchain_check_invitee_email');
add_action('wp_ajax_nopriv_chefchain_check_invitee_email', 'chefchain_check_invitee_email');

function chefchain_check_invitee_email() {
    $email = isset($_POST['email']) ? sanitize_email(wp_unslash($_POST['email'])) : '';

    wp_send_json_success([
        'exists' => $email ? (bool) get_user_by('email', $email) : false,
    ]);
}

// --------------------------------------------------
// Elenco inviti: [chefchain_pending_invites form="2359" debug="1"]
add_shortcode('chefchain_pending_invites', function ($atts = []) {
    if (!is_user_logged_in()) return '<p><em>Please log in to see your invitations.</em></p>';

    global $wpdb, $post;
    $a = shortcode_atts([
        'table' => '',
        'form'  => '',
        'show'  => '',
        'debug' => '',
    ], $atts);

    $current_user = wp_get_current_user();
    $user_email   = strtolower($current_user->user_email);
    $show_all     = strtolower($a['show']) === 'all';
    $debug        = $a['debug'] === '1';

    $form_id = $a['form'] !== '' ? (int)$a['form'] : null;
    if (!$form_id && isset($post->post_content)) {
        if (preg_match('/\[contact-form-7[^\]]*id="([0-9]+)"[^\]]*\]/', $post->post_content, $m)) $form_id = (int)$m[1];
        if (!$form_id && preg_match('/\[contact-form-7[^\]]*title="([^"]+)"[^\]]*\]/', $post->post_content, $m)) {
            $form = get_page_by_title($m[1], OBJECT, 'wpcf7_contact_form');
            if ($form) $form_id = (int)$form->ID;
        }
    }

    $has_col = function($t, $name) use ($wpdb) {
        return (bool) $wpdb->get_var($wpdb->prepare("SHOW COLUMNS FROM `$t` LIKE %s", $name));
    };
    $detect_schema = function($t) use ($wpdb) {
        $cols  = (array)$wpdb->get_col("SHOW COLUMNS FROM `$t`");
        $lower = array_map('strtolower', $cols);
        if (in_array('data_id',$lower,true) && in_array('name',$lower,true) && in_array('value',$lower,true)) return 'VDATA';
        if ((in_array('form_value',$lower,true) || in_array('data',$lower,true) || in_array('fields',$lower,true) || in_array('payload',$lower,true) || in_array('content',$lower,true) || in_array('meta',$lower,true))
         && (in_array('form_post_id',$lower,true) || in_array('cf7_id',$lower,true) || in_array('form_id',$lower,true) || in_array('post_id',$lower,true))) return 'CFDB7';
        if (in_array('form_value',$lower,true) || in_array('data',$lower,true) || in_array('fields',$lower,true) || in_array('payload',$lower,true) || in_array('content',$lower,true) || in_array('meta',$lower,true)) return 'ROWJSON';
        return '';
    };
    $json_col_for = function($t) use ($has_col) {
        foreach (['form_value','data','fields','payload','content','meta'] as $c) if ($has_col($t,$c)) return $c;
        return null;
    };
    $id_col_for = function($t) use ($has_col) {
        foreach (['form_post_id','cf7_id','form_id','post_id'] as $c) if ($has_col($t,$c)) return $c;
        return null;
    };

    $found_schema = '';
    $table        = '';
    $reason       = '';

    if ($a['table'] !== '') {
        $table        = $a['table'];
        $found_schema = $detect_schema($table);
        $reason       = 'forced';
    } else {
        $best_count = -1;
        $best       = ['table' => '', 'schema' => '', 'why' => ''];
        $tables     = (array) $wpdb->get_col('SHOW TABLES');
        foreach ($tables as $t) {
            if (preg_match('/_options$|_posts$|_postmeta$|_users$|_usermeta$|_terms$|_termmeta$|_term_taxonomy$|_term_relationships$/', $t)) continue;
            $schema = $detect_schema($t);
            if (!$schema) continue;

            $count = 0;
            if ($schema === 'VDATA') {
                if ($has_col($t,'name') && $has_col($t,'value')) {
                    $params = [];
                    $sql    = "SELECT COUNT(DISTINCT data_id) FROM `$t` WHERE name='invitee-email'";
                    if ($has_col($t,'cf7_id') && $form_id) { $sql .= " AND cf7_id=%d"; $params[]=$form_id; }
                    $count  = $params ? (int)$wpdb->get_var($wpdb->prepare($sql,$params)) : (int)$wpdb->get_var($sql);
                }
            } else {
                $data_col = $json_col_for($t);
                if ($data_col) {
                    $params = ["%invitee-email%"];
                    $id_col = $id_col_for($t);
                    $sql    = "SELECT COUNT(*) FROM `$t` WHERE `$data_col` LIKE %s";
                    if ($id_col && $form_id) { $sql .= " AND `$id_col`=%d"; $params[]=$form_id; }
                    $count  = (int)$wpdb->get_var($wpdb->prepare($sql,$params));
                }
            }
            if ($count > $best_count) { $best_count = $count; $best = ['table'=>$t,'schema'=>$schema,'why'=>"matches:$count"]; }
        }
        if ($best_count >= 0) { $table = $best['table']; $found_schema = $best['schema']; $reason = $best['why']; }
    }

    if (!$table || !$found_schema) return '<p><em>Advanced CF7 DB table not found (try: form="ID" or table="...").</em></p>';

    $decode_payload = function($payload) {
        if (is_array($payload)) return $payload;
        $maybe = @maybe_unserialize($payload); if (is_array($maybe)) return $maybe;
        $json  = json_decode($payload, true);  if (is_array($json))  return $json;
        $qs = html_entity_decode((string)$payload, ENT_QUOTES); parse_str($qs, $out);
        return is_array($out) ? $out : [];
    };

    ob_start();
    if ($debug) {
        echo '<pre style="background:#f8fafc;border:1px solid #e5e7eb;padding:8px;margin:0 0 12px 0;">';
        echo 'Table: ' . esc_html($table) . ' | Schema: ' . esc_html($found_schema) . ' | FormID: ' . esc_html($form_id ?: 'n/a') . ' | ShowAll: ' . ($show_all?'yes':'no') . ' | PickedBy: ' . esc_html($reason);
        echo '</pre>';
    } ?>
    <style>
      .chefchain-invites{width:100%;border-collapse:collapse;margin:20px 0}
      .chefchain-invites th,.chefchain-invites td{border:1px solid #e3e6ea;padding:10px;vertical-align:top;font-size:14px}
      .chefchain-invites th{background:#f7f9fc;text-align:left}
      .chefchain-badge{display:inline-block;padding:2px 8px;border-radius:12px;border:1px solid #ccd6e0;font-size:12px}
      .chefchain-note{color:#6b7280;font-size:12px;margin-top:6px}
    </style>
    <h3>Pending invitations</h3>
    <table class="chefchain-invites">
      <thead><tr><th>Sent</th><th>Invitee</th><th>Email</th><th>Status</th></tr></thead>
      <tbody>
    <?php

    $printed = 0;

    if ($found_schema === 'VDATA') {
        $params = [];
        $sql = "SELECT DISTINCT data_id FROM `$table` WHERE name='invitee-email'";
        if ($has_col($table,'cf7_id') && $form_id) { $sql .= " AND cf7_id=%d"; $params[]=$form_id; }
        $sql .= " ORDER BY data_id DESC LIMIT 200";
        $data_ids = $params ? (array)$wpdb->get_col($wpdb->prepare($sql,$params)) : (array)$wpdb->get_col($sql);

        foreach ($data_ids as $data_id) {
            $rows = (array)$wpdb->get_results($wpdb->prepare("SELECT name,value FROM `$table` WHERE data_id=%d", $data_id));
            $map=[]; foreach ($rows as $r) $map[$r->name]=$r->value;

            if (!$show_all) {
                $owner = strtolower($map['user-email'] ?? '');
                if ($owner !== $user_email) continue;
            }

            $sent  = $map['submit_time']   ?? '';
            $name  = $map['invitee-name']  ?? '';
            $email = $map['invitee-email'] ?? '';

            echo '<tr><td>'.esc_html($sent).'</td><td>'.esc_html($name).'</td><td><a href="mailto:'.esc_attr($email).'">'.esc_html($email).'</a></td><td><span class="chefchain-badge">Pending</span></td></tr>';
            if (++$printed>=200) break;
        }

    } else {
        $id_col   = $id_col_for($table);
        $data_col = $json_col_for($table);
        $time_col = $has_col($table,'submit_time') ? 'submit_time' : null;

        if ($data_col) {
            $where  = "`$data_col` LIKE '%invitee-email%'";
            $params = [];
            if ($id_col && $form_id) { $where .= " AND `$id_col`=%d"; $params[]=$form_id; }

            $sql = "SELECT `$data_col` as payload".($time_col?", `$time_col` as submit_time":"")
                 . " FROM `$table` WHERE $where ORDER BY ".($time_col?"`$time_col` DESC":"1 DESC")." LIMIT 500";
            $rows = $params ? $wpdb->get_results($wpdb->prepare($sql,$params)) : $wpdb->get_results($sql);

            foreach ((array)$rows as $row) {
                $norm=[];
                foreach ($decode_payload($row->payload) as $k=>$v) {
                    $norm[strtolower(trim($k))] = is_array($v)?implode(', ',$v):$v;
                }

                if (!$show_all) {
                    $owner = strtolower($norm['user-email'] ?? $norm['useremail'] ?? '');
                    if ($owner !== $user_email) continue;
                }

                $sent  = $time_col ? ($row->submit_time ?? '') : '';
                $name  = $norm['invitee-name']  ?? '';
                $email = $norm['invitee-email'] ?? '';

                echo '<tr><td>'.esc_html($sent).'</td><td>'.esc_html($name).'</td><td><a href="mailto:'.esc_attr($email).'">'.esc_html($email).'</a></td><td><span class="chefchain-badge">Pending</span></td></tr>';
                if (++$printed>=200) break;
            }
        }
    }

    if ($printed===0) echo '<tr><td colspan="4"><em>No invitations yet.</em></td></tr>';

    echo '</tbody></table><p class="chefchain-note">Showing your last invitations for this form.</p>';
    return ob_get_clean();
});

// --------------------------------------------------
// CF7: popup PREVIEW (hide submit; modal con Cancel/Send)
add_action('wp_enqueue_scripts', function () {
    wp_enqueue_script('jquery');

    $css = '
    .cc-modal-overlay{position:fixed;inset:0;background:rgba(15,23,42,.55);display:none;z-index:99999}
    .cc-modal{position:fixed;inset:0;display:none;z-index:100000;align-items:center;justify-content:center}
    .cc-card{width:640px;max-width:92vw;background:#fff;border-radius:12px;box-shadow:0 20px 50px rgba(0,0,0,.25);overflow:hidden;font-family:Arial,Helvetica,sans-serif}
    .cc-hd{padding:16px 18px;border-bottom:1px solid #e6ebf1;display:flex;justify-content:space-between;align-items:center}
    .cc-hd img{max-height:26px}
    .cc-bd{padding:24px 22px;color:#1f2937;font-size:15px;line-height:1.6}
    .cc-ft{padding:14px 18px;border-top:1px solid #e6ebf1;display:flex;gap:10px;justify-content:flex-end}
    .cc-btn{padding:10px 16px;border-radius:8px;border:1px solid #d1d5db;background:#fff;cursor:pointer}
    .cc-btn-primary{background:#2563eb;color:#fff;border-color:#2563eb}
    .cc-btn-secondary{background:#f3f4f6;border-color:#d1d5db;color:#111827}
    .cc-preview-btn{margin-left:8px}
    ';
    wp_register_style('cc-inline', false);
    wp_enqueue_style('cc-inline');
    wp_add_inline_style('cc-inline', $css);

    $js = <<<'JS'
jQuery(function($){
  const CHEF_LOGO = '%%CHEF_LOGO%%';

  const overlay = $('<div class="cc-modal-overlay"></div>').appendTo('body');
  const modal   = $('<div class="cc-modal"></div>').appendTo('body');
  const card    = $('<div class="cc-card"></div>').appendTo(modal);
  const hd      = $(`<div class="cc-hd">
                       <div class="cc-left"><img class="cc-company" src="" alt=""></div>
                       <div class="cc-right"><img src="${CHEF_LOGO}" alt="ChefChain"></div>
                     </div>`).appendTo(card);
  const bd      = $('<div class="cc-bd"></div>').appendTo(card);
  const ft      = $('<div class="cc-ft"></div>').appendTo(card);
  const btnCancel = $('<button type="button" class="cc-btn">Cancel</button>').appendTo(ft);
  const btnSend   = $('<button type="button" class="cc-btn cc-btn-primary">Send invitation</button>').appendTo(ft);

  function closeModal(){
    overlay.hide(); modal.hide();
    $(document).off('keydown.ccmodal');
  }
  function fillAndShow($form){
    const inviteeName    = $form.find('input[name="invitee-name"]').val() || 'there';
    const inviterName    = $form.find('input[name="inviter-name"]').val() || '';
    const inviterCompany = $form.find('input[name="inviter-company"]').val() || '';
    const inviterLogo    = $form.find('input[name="inviter-company-logo"]').val() || CHEF_LOGO;

    $('.cc-company', hd).attr('src', inviterLogo).attr('alt', inviterCompany || 'Company');

    bd.html(`
      <p>Hi <strong>${inviteeName}</strong>,</p>
      <p>You have been invited by <strong>${inviterName || '[your name]'}</strong>${inviterCompany ? ' ('+inviterCompany+')' : ''} to join the ChefChain community of producers and farmers to bring transparency to the food system using the power of blockchain.</p>
      <p>By adding your products on the blockchain, you'll be able to tell your product story and get the attention of caterers and chefs on our supplier landscape.</p>
      <p>Please follow <em>the link in the email</em> to place your product on the blockchain, connect with ${inviterName || 'the inviter'} and read more.</p>
      <p style="margin-top:18px;">Best regards,<br><strong>ChefChain Team</strong></p>
    `);

    btnCancel.off('click').on('click', () => closeModal());
    overlay.off('click').on('click', (e) => { if (e.target === overlay[0]) closeModal(); });
    $(document).off('keydown.ccmodal').on('keydown.ccmodal', (ev) => { if (ev.key === 'Escape') closeModal(); });

    btnSend.off('click').on('click', () => {
      closeModal();
      $form.data('cc-confirmed', true);
      $form.trigger('submit');
      setTimeout(()=> $form.removeData('cc-confirmed'), 1200);
    });

    overlay.show(); modal.css('display','flex');
  }

  function prepareInviteForms(){
    $('.wpcf7 form').each(function(){
      const $form = $(this);
      if ($form.data('cc-prepared')) return;
      if ($form.find('input[name="invitee-email"]').length === 0) return;

      const $submit = $form.find('input.wpcf7-submit, button.wpcf7-submit');
      $submit.each(function(){
        $(this).addClass('cc-submit-hidden').attr({'aria-hidden':'true','tabindex':'-1'}).prop('disabled', true).hide();
      });
      const $btnPrev = $('<button type="button" class="cc-btn cc-btn-secondary cc-preview-btn">Preview</button>');
      if ($submit.length) { $btnPrev.insertAfter($submit.last()); } else { $form.append($btnPrev); }

      $form.data('cc-prepared', true);
    });
  }

  $(document).on('click', '.cc-preview-btn', function(e){
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();

    const $btn = $(this);
    const $form = $btn.closest('form');
    const inviteeEmail = ($form.find('input[name="invitee-email"]').val() || '').trim();

    if (!inviteeEmail) {
      alert('Please enter the invitee email first.');
      return false;
    }

    if ($btn.data('checking')) return false;
    $btn.data('checking', true).prop('disabled', true);

    $.ajax({
      url: '%%AJAX_URL%%',
      type: 'POST',
      dataType: 'json',
      data: {
        action: 'chefchain_check_invitee_email',
        email: inviteeEmail
      },
      success: function(response){
        if (response && response.success && response.data && response.data.exists) {
          alert('This email is already registered. No invitation is needed.');
          return;
        }

        fillAndShow($form);
      },
      error: function(){
        alert('Could not verify the email right now. Please try again.');
      },
      complete: function(){
        $btn.data('checking', false).prop('disabled', false);
      }
    });

    return false;
  });

  $(document).on('submit', '.wpcf7 form', function(e){
    const $form = $(this);
    if ($form.data('cc-confirmed')) return true;
    if ($form.find('input[name="invitee-email"]').length === 0) return true;
    e.preventDefault();
    fillAndShow($form);
  });

  prepareInviteForms();
  setTimeout(prepareInviteForms, 800);
});
JS;

    $js = str_replace('%%AJAX_URL%%', esc_url(admin_url('admin-ajax.php')), $js);

    $chef_logo = 'https://chefchain.org/ch3fch41n/wp-content/uploads/2025/09/CHEFCHAIN-LOGO-lang-kopie-2048x356.png';
    $js        = str_replace('%%CHEF_LOGO%%', esc_js($chef_logo), $js);
    wp_add_inline_script('jquery', $js);
});