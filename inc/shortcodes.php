<?php
if (!defined('ABSPATH')) {
    exit;
}

if (!function_exists('cc_current_user_first_name')) {
    function cc_current_user_first_name() {
        if (!is_user_logged_in()) {
            return 'Guest';
        }

        $u = wp_get_current_user();
        $first = trim((string) $u->first_name);

        return $first !== '' ? $first : $u->display_name;
    }
}
add_shortcode('current_user_first_name', 'cc_current_user_first_name');

if (!function_exists('cc_shortcode_current_user_company_logo')) {
    function cc_shortcode_current_user_company_logo($atts = []) {
        if (!is_user_logged_in()) {
            return '';
        }

        $atts = shortcode_atts([
            'size'   => '96',
            'width'  => '',
            'height' => '',
            'class'  => 'cc-current-user-company-logo',
            'alt'    => '',
            'id'    => '',
        ], $atts, 'current_user_company_logo');

        $user = wp_get_current_user();
        $url  = cc_get_user_company_logo_url($user->ID);

        if (!$url) {
            return '';
        }

        $size   = max(16, (int) $atts['size']);
        $width  = $atts['width'] !== '' ? max(1, $atts['width']) : $size;
        $height = $atts['height'] !== '' ? max(1,  $atts['height']) : $size;
        $alt    = $atts['alt'] !== '' ? $atts['alt'] : $user->display_name;
        $id     = $atts['id'] !== '' ? $atts['id'] : '';

        return sprintf(
            '<img src="%1$s" alt="%2$s" class="%3$s" width="%4$s" height="%5$d" style="max-width:%4$dpx;height:auto;" id="%6$s">',
            esc_url($url),
            esc_attr($alt),
            esc_attr($atts['class']),
            (int) $width,
            (int) $height,
            esc_attr($id)
        );
    }
}
add_shortcode('current_user_company_logo', 'cc_shortcode_current_user_company_logo');

/**
 * Shortcode:
 * [company field="logo|cover|company_name|description|address|email|website|company_type|company_skin|coc_number"]
 */
if (!function_exists('cc_shortcode_company')) {
    function cc_shortcode_company($atts = []) {
        $atts = shortcode_atts([
            'field' => 'company_name',
        ], $atts, 'company');

        $slug = cc_current_company_slug();
        if (!$slug) {
            return '';
        }

        $data = cc_get_company_data($slug);
        if (!$data || !is_array($data)) {
            return '';
        }

        $field = sanitize_key($atts['field']);

        if (in_array($field, ['logo', 'cover'], true) && !empty($data[$field])) {
            $meta_field = ($field === 'logo') ? 'company_logo' : 'company_landscape';
            return sprintf(
                '<div class="ce-live-edit-image-container cc-company-%3$s-container" style="position:relative; display:inline-block;"><img src="%1$s" alt="%2$s" class="ce-live-edit-image cc-company-%3$s" data-field="%4$s" data-post-id="%5$d"></div>',
                esc_url($data[$field]),
                esc_attr($data['company_name'] ?? 'Company'),
                esc_attr($field),
                esc_attr($meta_field),
                (int) $data['company_id']
            );
        }

        if ($field === 'description' && !empty($data['description'])) {
            return wp_kses_post($data['description']);
        }

        return isset($data[$field]) ? esc_html($data[$field]) : '';
    }
}
add_shortcode('company', 'cc_shortcode_company');



if (!function_exists('cc_shortcode_company_template_state')) {
    function cc_shortcode_company_template_state() {
        if (!function_exists('chefchain_get_company_template_from_slug')) {
            return '';
        }

        return sprintf(
            '<div id="company-template-state" data-template="%s" style="display:none;"></div>',
            esc_attr(chefchain_get_company_template_from_slug())
        );
    }
}
add_shortcode('company_template_state', 'cc_shortcode_company_template_state');


/**
 * Shortcode:
 * [chefchain_pending_invites form="2359" debug="1"]
 */
if (!function_exists('cc_shortcode_chefchain_pending_invites')) {
    function cc_shortcode_chefchain_pending_invites($atts = []) {
        if (!is_user_logged_in()) {
            return '<p><em>Please log in to see your invitations.</em></p>';
        }

        global $wpdb, $post;

        $atts = shortcode_atts([
            'table' => '',
            'form'  => '',
            'show'  => '',
            'debug' => '',
        ], $atts, 'chefchain_pending_invites');

        $current_user = wp_get_current_user();
        $user_email   = strtolower((string) $current_user->user_email);
        $show_all     = strtolower((string) $atts['show']) === 'all';
        $debug        = (string) $atts['debug'] === '1';

        $form_id = $atts['form'] !== '' ? (int) $atts['form'] : null;

        if (!$form_id && isset($post->post_content)) {
            if (preg_match('/\[contact-form-7[^\]]*id="([0-9]+)"[^\]]*\]/', $post->post_content, $m)) {
                $form_id = (int) $m[1];
            }

            if (!$form_id && preg_match('/\[contact-form-7[^\]]*title="([^"]+)"[^\]]*\]/', $post->post_content, $m)) {
                $form = get_page_by_title($m[1], OBJECT, 'wpcf7_contact_form');
                if ($form) {
                    $form_id = (int) $form->ID;
                }
            }
        }

        $has_col = function ($table, $name) use ($wpdb) {
            return (bool) $wpdb->get_var($wpdb->prepare("SHOW COLUMNS FROM `$table` LIKE %s", $name));
        };

        $detect_schema = function ($table) use ($wpdb) {
            $cols  = (array) $wpdb->get_col("SHOW COLUMNS FROM `$table`");
            $lower = array_map('strtolower', $cols);

            if (in_array('data_id', $lower, true) && in_array('name', $lower, true) && in_array('value', $lower, true)) {
                return 'VDATA';
            }

            if (
                (
                    in_array('form_value', $lower, true) ||
                    in_array('data', $lower, true) ||
                    in_array('fields', $lower, true) ||
                    in_array('payload', $lower, true) ||
                    in_array('content', $lower, true) ||
                    in_array('meta', $lower, true)
                ) &&
                (
                    in_array('form_post_id', $lower, true) ||
                    in_array('cf7_id', $lower, true) ||
                    in_array('form_id', $lower, true) ||
                    in_array('post_id', $lower, true)
                )
            ) {
                return 'CFDB7';
            }

            if (
                in_array('form_value', $lower, true) ||
                in_array('data', $lower, true) ||
                in_array('fields', $lower, true) ||
                in_array('payload', $lower, true) ||
                in_array('content', $lower, true) ||
                in_array('meta', $lower, true)
            ) {
                return 'ROWJSON';
            }

            return '';
        };

        $json_col_for = function ($table) use ($has_col) {
            foreach (['form_value', 'data', 'fields', 'payload', 'content', 'meta'] as $column) {
                if ($has_col($table, $column)) {
                    return $column;
                }
            }
            return null;
        };

        $id_col_for = function ($table) use ($has_col) {
            foreach (['form_post_id', 'cf7_id', 'form_id', 'post_id'] as $column) {
                if ($has_col($table, $column)) {
                    return $column;
                }
            }
            return null;
        };

        $found_schema = '';
        $table = '';
        $reason = '';

        if ($atts['table'] !== '') {
            $table = $atts['table'];
            $found_schema = $detect_schema($table);
            $reason = 'forced';
        } else {
            $best_count = -1;
            $best = [
                'table'  => '',
                'schema' => '',
                'why'    => '',
            ];

            $tables = (array) $wpdb->get_col('SHOW TABLES');

            foreach ($tables as $candidate_table) {
                if (preg_match('/_options$|_posts$|_postmeta$|_users$|_usermeta$|_terms$|_termmeta$|_term_taxonomy$|_term_relationships$/', $candidate_table)) {
                    continue;
                }

                $schema = $detect_schema($candidate_table);
                if (!$schema) {
                    continue;
                }

                $count = 0;

                if ($schema === 'VDATA') {
                    if ($has_col($candidate_table, 'name') && $has_col($candidate_table, 'value')) {
                        $params = [];
                        $sql = "SELECT COUNT(DISTINCT data_id) FROM `$candidate_table` WHERE name='invitee-email'";

                        if ($has_col($candidate_table, 'cf7_id') && $form_id) {
                            $sql .= " AND cf7_id=%d";
                            $params[] = $form_id;
                        }

                        $count = $params
                            ? (int) $wpdb->get_var($wpdb->prepare($sql, $params))
                            : (int) $wpdb->get_var($sql);
                    }
                } else {
                    $data_col = $json_col_for($candidate_table);

                    if ($data_col) {
                        $params = ['%invitee-email%'];
                        $id_col = $id_col_for($candidate_table);
                        $sql = "SELECT COUNT(*) FROM `$candidate_table` WHERE `$data_col` LIKE %s";

                        if ($id_col && $form_id) {
                            $sql .= " AND `$id_col`=%d";
                            $params[] = $form_id;
                        }

                        $count = (int) $wpdb->get_var($wpdb->prepare($sql, $params));
                    }
                }

                if ($count > $best_count) {
                    $best_count = $count;
                    $best = [
                        'table'  => $candidate_table,
                        'schema' => $schema,
                        'why'    => 'matches:' . $count,
                    ];
                }
            }

            if ($best_count >= 0) {
                $table = $best['table'];
                $found_schema = $best['schema'];
                $reason = $best['why'];
            }
        }

        if (!$table || !$found_schema) {
            return '<p><em>Advanced CF7 DB table not found (try: form="ID" or table="...").</em></p>';
        }

        $decode_payload = function ($payload) {
            if (is_array($payload)) {
                return $payload;
            }

            $maybe = @maybe_unserialize($payload);
            if (is_array($maybe)) {
                return $maybe;
            }

            $json = json_decode($payload, true);
            if (is_array($json)) {
                return $json;
            }

            $qs = html_entity_decode((string) $payload, ENT_QUOTES);
            parse_str($qs, $out);

            return is_array($out) ? $out : [];
        };

        ob_start();

        if ($debug) {
            echo '<pre style="background:#f8fafc;border:1px solid #e5e7eb;padding:8px;margin:0 0 12px 0;">';
            echo 'Table: ' . esc_html($table) . ' | Schema: ' . esc_html($found_schema) . ' | FormID: ' . esc_html($form_id ?: 'n/a') . ' | ShowAll: ' . ($show_all ? 'yes' : 'no') . ' | PickedBy: ' . esc_html($reason);
            echo '</pre>';
        }
        ?>
        <style>
            .chefchain-invites{width:100%;border-collapse:collapse;margin:20px 0}
            .chefchain-invites th,.chefchain-invites td{border:1px solid #e3e6ea;padding:10px;vertical-align:top;font-size:14px}
            .chefchain-invites th{background:#f7f9fc;text-align:left}
            .chefchain-badge{display:inline-block;padding:2px 8px;border-radius:12px;border:1px solid #ccd6e0;font-size:12px}
            .chefchain-note{color:#6b7280;font-size:12px;margin-top:6px}
        </style>
        <h3>Pending invitations</h3>
        <table class="chefchain-invites">
            <thead>
                <tr>
                    <th>Sent</th>
                    <th>Invitee</th>
                    <th>Email</th>
                    <th>Status</th>
                </tr>
            </thead>
            <tbody>
        <?php

        $printed = 0;

        if ($found_schema === 'VDATA') {
            $params = [];
            $sql = "SELECT DISTINCT data_id FROM `$table` WHERE name='invitee-email'";

            if ($has_col($table, 'cf7_id') && $form_id) {
                $sql .= " AND cf7_id=%d";
                $params[] = $form_id;
            }

            $sql .= " ORDER BY data_id DESC LIMIT 200";

            $data_ids = $params
                ? (array) $wpdb->get_col($wpdb->prepare($sql, $params))
                : (array) $wpdb->get_col($sql);

            foreach ($data_ids as $data_id) {
                $rows = (array) $wpdb->get_results(
                    $wpdb->prepare("SELECT name, value FROM `$table` WHERE data_id=%d", $data_id)
                );

                $map = [];
                foreach ($rows as $row) {
                    $map[$row->name] = $row->value;
                }

                if (!$show_all) {
                    $owner = strtolower((string) ($map['user-email'] ?? ''));
                    if ($owner !== $user_email) {
                        continue;
                    }
                }

                $sent  = $map['submit_time'] ?? '';
                $name  = $map['invitee-name'] ?? '';
                $email = $map['invitee-email'] ?? '';

                echo '<tr>';
                echo '<td>' . esc_html($sent) . '</td>';
                echo '<td>' . esc_html($name) . '</td>';
                echo '<td><a href="mailto:' . esc_attr($email) . '">' . esc_html($email) . '</a></td>';
                echo '<td><span class="chefchain-badge">Pending</span></td>';
                echo '</tr>';

                $printed++;
                if ($printed >= 200) {
                    break;
                }
            }
        } else {
            $id_col   = $id_col_for($table);
            $data_col = $json_col_for($table);
            $time_col = $has_col($table, 'submit_time') ? 'submit_time' : null;

            if ($data_col) {
                $where  = "`$data_col` LIKE '%invitee-email%'";
                $params = [];

                if ($id_col && $form_id) {
                    $where .= " AND `$id_col`=%d";
                    $params[] = $form_id;
                }

                $sql = "SELECT `$data_col` as payload" . ($time_col ? ", `$time_col` as submit_time" : '') .
                    " FROM `$table` WHERE $where ORDER BY " . ($time_col ? "`$time_col` DESC" : "1 DESC") . " LIMIT 500";

                $rows = $params
                    ? (array) $wpdb->get_results($wpdb->prepare($sql, $params))
                    : (array) $wpdb->get_results($sql);

                foreach ($rows as $row) {
                    $norm = [];

                    foreach ($decode_payload($row->payload) as $key => $value) {
                        $norm[strtolower(trim((string) $key))] = is_array($value) ? implode(', ', $value) : $value;
                    }

                    if (!$show_all) {
                        $owner = strtolower((string) ($norm['user-email'] ?? $norm['useremail'] ?? ''));
                        if ($owner !== $user_email) {
                            continue;
                        }
                    }

                    $sent  = $time_col ? ($row->submit_time ?? '') : '';
                    $name  = $norm['invitee-name'] ?? '';
                    $email = $norm['invitee-email'] ?? '';

                    echo '<tr>';
                    echo '<td>' . esc_html($sent) . '</td>';
                    echo '<td>' . esc_html($name) . '</td>';
                    echo '<td><a href="mailto:' . esc_attr($email) . '">' . esc_html($email) . '</a></td>';
                    echo '<td><span class="chefchain-badge">Pending</span></td>';
                    echo '</tr>';

                    $printed++;
                    if ($printed >= 200) {
                        break;
                    }
                }
            }
        }

        if ($printed === 0) {
            echo '<tr><td colspan="4"><em>No invitations yet.</em></td></tr>';
        }

        echo '</tbody></table>';
        echo '<p class="chefchain-note">Showing your last invitations for this form.</p>';

        return ob_get_clean();
    }
}
add_shortcode('chefchain_pending_invites', 'cc_shortcode_chefchain_pending_invites');

if ( ! function_exists( 'cc_shortcode_company_live_field' ) ) {
    function cc_shortcode_company_live_field( $atts = array() ) {
        $atts = shortcode_atts( array(
            'field'       => '',
            'tag'         => 'div',
            'multiline'   => '0',
            'placeholder' => '',
            'post_id'     => 0,
            'id'          => '',
            'style'       => '',
            'height'      => ''
        ), $atts, 'company_live_field' );

        $field = sanitize_key( $atts['field'] );
        $tag   = in_array( $atts['tag'], array( 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'div', 'p' ), true ) ? $atts['tag'] : 'div';
        $multiline = $atts['multiline'] === '1' ? '1' : '0';
        $id = $atts['id'] !== '' ? $atts['id'] : '';
        $style  = $atts['style'] !== '' ? $atts['style'] : '';
        $height = $atts['height'] !== '' ? max(1, (int) $atts['height']) : '';
        $target_post_id = 0;

    // 0. Explicit shortcode override wins.
    if ( ! empty( $atts['post_id'] ) ) {
        $explicit_post_id = (int) $atts['post_id'];
        if ( $explicit_post_id > 0 && get_post_type( $explicit_post_id ) === 'company' ) {
            $target_post_id = $explicit_post_id;
        }
    }

    // 1. Trust the actual company page being viewed.
    if ( ! $target_post_id ) {
        $queried_id = (int) get_queried_object_id();
        if ( $queried_id > 0 && get_post_type( $queried_id ) === 'company' ) {
            $target_post_id = $queried_id;
        }
    }

    // 2. Fallback to slug helper.
    if ( ! $target_post_id ) {
        $slug = function_exists( 'cc_current_company_slug' ) ? cc_current_company_slug() : '';
        if ( $slug ) {
            $company_post = get_page_by_path( $slug, OBJECT, 'company' );
            if ( $company_post ) {
                $target_post_id = (int) $company_post->ID;
            }
        }
    }

        if ( ! $target_post_id || get_post_type( $target_post_id ) !== 'company' ) {
            return '';
        }

        $value = get_post_meta( $target_post_id, $field, true );

        if ( function_exists( 'get_field' ) ) {
            $acf_v = get_field( $field, $target_post_id );
            if ( $acf_v !== null && $acf_v !== false && $acf_v !== '' ) {
                $value = $acf_v;
            }
        }

        $display_value = ( is_string( $value ) && $value !== '' ) ? $value : $atts['placeholder'];
        $class = ( strpos( $field, 'title' ) !== false ) ? 'ce-live-edit ce-title' : 'ce-live-edit ce-description';

        $content = $multiline === '1'
            ? nl2br( esc_html( $display_value ) )
            : esc_html( $display_value );

        return sprintf(
            '<%1$s class="%2$s" data-field="%3$s" data-post-id="%4$d" data-multiline="%5$s" id="%6$s" style="%7$s">%8$s</%1$s>',
            esc_attr( $tag ),
            esc_attr( $class ),
            esc_attr( $field ),
            (int) $target_post_id,
            esc_attr( $multiline ),
            esc_attr( $id ),
            esc_attr( $style ),
            $content
        );
    }
}
add_shortcode( 'company_live_field', 'cc_shortcode_company_live_field' );