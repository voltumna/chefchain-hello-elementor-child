<?php
if (!defined('ABSPATH')) {
    exit;
}

if (!function_exists('cc_asset_version')) {
    function cc_asset_version($relative_path) {
        $absolute_path = get_stylesheet_directory() . '/' . ltrim($relative_path, '/');

        if (file_exists($absolute_path)) {
            return (string) filemtime($absolute_path);
        }

        return wp_get_theme()->get('Version');
    }
}

if (!function_exists('cc_normalize_string')) {
    function cc_normalize_string($value) {
        $value = is_string($value) ? $value : '';
        $value = wp_strip_all_tags($value);
        $value = trim($value);

        return mb_strtolower($value);
    }
}

if (!function_exists('cc_get_user_company_logo_url')) {
    function cc_get_user_company_logo_url($user_id = 0) {
        $user_id = (int) $user_id;

        if (!$user_id) {
            $user_id = get_current_user_id();
        }

        if (!$user_id) {
            return '';
        }

        $logo_url = trim((string) get_user_meta($user_id, 'company_logo_url', true));

        if (!$logo_url) {
            $logo_url = trim((string) get_user_meta($user_id, 'companylogourl', true));
        }

        if (!$logo_url) {
            $logo_id = (int) get_user_meta($user_id, 'company_logo', true);

            if (!$logo_id) {
                $logo_id = (int) get_user_meta($user_id, 'companylogo', true);
            }

            if ($logo_id) {
                $tmp = wp_get_attachment_url($logo_id);

                if ($tmp) {
                    $logo_url = $tmp;
                }
            }
        }

        if (!$logo_url && function_exists('um_get_user_avatar_url')) {
            $tmp = um_get_user_avatar_url($user_id);

            if ($tmp) {
                $logo_url = $tmp;
            }
        }

        if (!$logo_url) {
            $profile_photo = get_user_meta($user_id, 'profile_photo', true);

            if (!$profile_photo) {
                $profile_photo = get_user_meta($user_id, 'profilephoto', true);
            }

            if ($profile_photo) {
                if (filter_var($profile_photo, FILTER_VALIDATE_URL)) {
                    $logo_url = $profile_photo;
                } elseif (function_exists('UM') && UM() && method_exists(UM()->uploader(), 'get_upload_user_base_url')) {
                    $logo_url = trailingslashit(UM()->uploader()->get_upload_user_base_url($user_id)) . ltrim($profile_photo, '/');
                }
            }
        }

        if (!$logo_url) {
            $logo_url = get_site_icon_url(128);
        }

        return $logo_url ? esc_url($logo_url) : '';
    }
}