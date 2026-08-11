<?php
if (!defined('ABSPATH')) {
    exit;
}

function cc_check_company_cookie() {
    $cookie_company = isset($_COOKIE['chefchain_company'])
        ? sanitize_text_field(wp_unslash($_COOKIE['chefchain_company']))
        : '';

    // Se il cookie è vuoto o corrisponde al default, e l'utente è loggato, recuperiamo la sua company reale
    if ((empty($cookie_company) || $cookie_company === 'producer_default') && is_user_logged_in()) {
        $companies = get_posts([
            'post_type'   => 'company',
            'post_status' => ['publish', 'draft', 'private'],
            'author'      => get_current_user_id(),
            'numberposts' => 1,
        ]);
        if (!empty($companies)) {
            $company_post = $companies[0];
            $cookie_company = $company_post->post_name;
        } else {
            $company_ref = get_user_meta(get_current_user_id(), 'billing_company', true);
            if (!empty($company_ref)) {
                $company_post = get_page_by_path(sanitize_title($company_ref), OBJECT, 'company');
                if ($company_post) {
                    $cookie_company = $company_post->post_name;
                } else {
                    $company_post = null;
                }
            } else {
                $company_post = null;
            }
        }
    } else {
        $company_post = cc_get_company_post_by_cookie_company($cookie_company);
    }

    // Se abbiamo trovato una company_post, recuperiamo il template specifico, altrimenti usiamo il default
    if ($company_post) {
        $template = cc_get_template_by_company_post($company_post);
    } else {
        $template = chefchain_get_company_template_from_cookie();
    }

    $logged_in    = is_user_logged_in();
    $is_owner     = cc_is_current_user_owner_of_company_post($company_post);

    $company_name    = $cookie_company;
    $company_story   = '';
    $company_website = '';
    $picture_1    = '';

    if ($company_post) {
        $company_name    = get_the_title($company_post->ID);
        $company_website = (string) get_post_meta($company_post->ID, 'company_website', true);

        $story_parts = array_filter([
            get_post_meta($company_post->ID, 'company_story_box_1', true),
            get_post_meta($company_post->ID, 'company_story_box_2', true),
            get_post_meta($company_post->ID, 'company_story_box_3', true),
            get_post_meta($company_post->ID, 'company_story_box_4', true),
        ], function ($v) {
            return is_string($v) && trim($v) !== '';
        });

        $company_story = implode("\n\n", $story_parts);


        $logo = get_post_meta($company_post->ID, 'picture_1', true);
        if ($logo && is_numeric($logo)) {
            $picture_1 = wp_get_attachment_url((int) $logo);
        } elseif (is_string($logo)) {
            $picture_1 = $logo;
        }
    }

    wp_send_json_success([
        'template'          => $template,
        'company'           => $cookie_company,
        'companyName'       => $company_name,
        'companyStory'      => $company_story,
        'companyWebsite'    => $company_website,
        'picture1'          => $picture_1,
        'logged_in'         => $logged_in,
        'is_owner'          => $is_owner,
        'company_post_id'   => $company_post ? (int) $company_post->ID : 0,
        'company_author_id' => $company_post ? (int) $company_post->post_author : 0,
        'current_user_id'   => $logged_in ? (int) get_current_user_id() : 0,
    ]);
}
add_action('wp_ajax_check_company_cookie', 'cc_check_company_cookie');
add_action('wp_ajax_nopriv_check_company_cookie', 'cc_check_company_cookie');

function chefchain_get_recent_items_data($company_name, $exclude_val = '') {
    global $wpdb;

    $company_name = sanitize_text_field($company_name);
    $exclude_val  = sanitize_text_field($exclude_val);

    if (!$company_name) {
        return [];
    }

    $company_post = get_page_by_path($company_name, OBJECT, 'company');
    if (!$company_post) {
        $company_post = get_page_by_title($company_name, OBJECT, 'company');
    }

    if (!$company_post) {
        return [];
    }

    $owner = get_userdata((int) $company_post->post_author);
    if (!$owner) {
        return [];
    }

    $item_type = in_array('um_custom_role_1', (array) $owner->roles, true) ? 1 : 2;

    $rows = $wpdb->get_results($wpdb->prepare(
        "SELECT id, value, type
         FROM items
         WHERE user = (SELECT id FROM user WHERE email = %s LIMIT 1)
           AND type = %d
           AND status = 1
           AND value != %s
         ORDER BY id DESC
         LIMIT 3",
        $owner->user_email,
        $item_type,
        $exclude_val
    ));

    if (empty($rows)) {
        return [];
    }

    $items = [];

    foreach ($rows as $row) {
        $item_id = (string) $row->value;
        if (!$item_id) {
            continue;
        }

        $response = wp_remote_get('http://cc-be-6:8080/api/item/' . rawurlencode($item_id), [
            'timeout' => 10,
            'headers' => [
                'Accept' => 'application/json',
            ],
        ]);

        if (is_wp_error($response)) {
            continue;
        }

        $code = wp_remote_retrieve_response_code($response);
        if ((int) $code !== 200) {
            continue;
        }

        $body = wp_remote_retrieve_body($response);
        $data = json_decode($body, true);

        if (!is_array($data) || empty($data['itemId'])) {
            continue;
        }

        $title = !empty($data['name']) ? (string) $data['name'] : '';
        $description = !empty($data['description']) ? (string) $data['description'] : '';
        $type = !empty($data['type']) ? (string) $data['type'] : '';

        $url = in_array($type, ['Recipe', 'Dish'], true)
            ? '/dish/' . rawurlencode((string) $data['itemId'])
            : '/passport/' . rawurlencode((string) $data['itemId']);

        $image_url = '';
        $image = $data['additionalFields']['image'] ?? null;

        if (is_array($image) && !empty($image['source']) && !empty($image['tstamp'])) {
            $source = (string) $image['source'];
            $tstamp = (int) $image['tstamp'];
            $ym = date('Y/m', $tstamp);

            foreach (['jpg', 'jpeg', 'png', 'webp'] as $ext) {
                $candidate = '/ch3fch41n/wp-content/uploads/' . $ym . '/' . $source . '.' . $ext;
                $image_url = $candidate;
                break;
            }
        }

        $items[] = [
            'id' => (string) $data['itemId'],
            'title' => $title,
            'description' => wp_trim_words(wp_strip_all_tags($description), 26, '...'),
            'url' => $url,
            'image' => $image_url,
            'type' => $type,
        ];
    }

    return $items;
}

function chefchain_recent_items_shortcode($atts) {
    $atts = shortcode_atts([
        'company' => '',
        'exclude' => '',
        'title'   => '',
    ], $atts, 'chefchain_recent_items');

    $company = $atts['company'];

    if (empty($company) && preg_match('#/company/([^/]+)/?#', $_SERVER['REQUEST_URI'] ?? '', $matches)) {
        $company = sanitize_text_field(wp_unslash($matches[1]));
    }

    if (!$company) {
        return '<p>Missing company.</p>';
    }

    $items = chefchain_get_recent_items_data($company, $atts['exclude']);

    ob_start();
    ?>
    <div class="cc-recent-items">
        <?php if (!empty($atts['title'])) : ?>
            <h3 class="cc-recent-items__heading"><?php echo esc_html($atts['title']); ?></h3>
        <?php endif; ?>

        <?php if (empty($items)) : ?>
            <p>No items found.</p>
        <?php else : ?>
            <div class="cc-recent-items__list">
                <?php foreach ($items as $item) : ?>
                    <a class="cc-recent-items__card" href="<?php echo esc_url($item['url']); ?>">
                        <div class="cc-recent-items__media">
                            <?php if (!empty($item['image'])) : ?>
                                <img
                                    src="<?php echo esc_url($item['image']); ?>"
                                    alt="<?php echo esc_attr($item['title']); ?>"
                                    loading="lazy"
                                >
                            <?php else : ?>
                                <div class="cc-recent-items__placeholder"></div>
                            <?php endif; ?>
                        </div>

                        <div class="cc-recent-items__body">
                            <h4 class="cc-recent-items__card-title">
                                <?php echo esc_html($item['title']); ?>
                            </h4>

                            <?php if (!empty($item['description'])) : ?>
                                <p class="cc-recent-items__card-text">
                                    <?php echo esc_html($item['description']); ?>
                                </p>
                            <?php endif; ?>

                            <span class="cc-recent-items__card-link">show more</span>
                        </div>
                    </a>
                <?php endforeach; ?>
            </div>
        <?php endif; ?>
    </div>
    <?php
    return ob_get_clean();
}
add_shortcode('chefchain_recent_items', 'chefchain_recent_items_shortcode');    