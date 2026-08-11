<?php
// Serve a leggere e comporre i dati della company.
// Regola: i dati della company arrivano dallo slug URL.
// Il template grafico arriva dal cookie chefchain_company.

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

add_action( 'elementor/dynamic_tags/register', function( $dynamic_tags_manager ) {

	if ( ! class_exists( '\Elementor\Core\DynamicTags\Data_Tag' ) ) {
		return;
	}

	class CC_Company_Image_Tag extends \Elementor\Core\DynamicTags\Data_Tag {

		public function get_name() {
			return 'cc-company-image';
		}

		public function get_title() {
			return 'Company Image Field';
		}

		public function get_group() {
			return 'site';
		}

		public function get_categories() {
			return [ \Elementor\Modules\DynamicTags\Module::IMAGE_CATEGORY ];
		}

		protected function register_controls() {
			$this->add_control( 'key', [
				'label'   => 'Image Field',
				'type'    => \Elementor\Controls_Manager::SELECT,
				'default' => 'company_landscape',
				'options' => [
					'company_landscape' => 'Company Landscape',
					'picture_1'         => 'Picture 1',
					'picture_2'         => 'Picture 2',
					'picture_3'         => 'Picture 3',
					'picture_4'         => 'Picture 4',
				],
			] );

			$this->add_control( 'fallback_image', [
				'label'       => 'Fallback Image',
				'type'        => \Elementor\Controls_Manager::MEDIA,
				'media_types' => [ 'image' ],
			] );
		}

		public function get_value( array $options = [] ) {
			$key     = $this->get_settings( 'key' );
			$post_id = 0;

			if ( function_exists( 'cc_current_company_slug' ) && function_exists( 'cc_get_company_post_by_slug' ) ) {
				$slug = cc_current_company_slug();

				if ( $slug ) {
					$company_post = cc_get_company_post_by_slug( $slug );
					if ( $company_post && ! empty( $company_post->ID ) ) {
						$post_id = (int) $company_post->ID;
					}
				}
			}

			if ( ! $post_id ) {
				$post_id = (int) get_the_ID();
			}

			$value = get_post_meta( $post_id, $key, true );

			if ( ! empty( $value ) ) {
				if ( is_numeric( $value ) ) {
					$attachment_id = (int) $value;
					$url = wp_get_attachment_image_url( $attachment_id, 'full' );

					if ( $url ) {
						return [
							'id'  => $attachment_id,
							'url' => $url,
						];
					}
				}

				if ( filter_var( $value, FILTER_VALIDATE_URL ) ) {
					$attachment_id = attachment_url_to_postid( $value );

					return [
						'id'  => $attachment_id ? $attachment_id : 0,
						'url' => esc_url_raw( $value ),
					];
				}
			}

			$fallback = $this->get_settings( 'fallback_image' );

			if ( ! empty( $fallback['url'] ) ) {
				return [
					'id'  => ! empty( $fallback['id'] ) ? (int) $fallback['id'] : 0,
					'url' => esc_url_raw( $fallback['url'] ),
				];
			}

			return [];
		}
	}

	$dynamic_tags_manager->register( new CC_Company_Image_Tag() );
});

if ( ! function_exists( 'cc_current_company_slug' ) ) {
    function cc_current_company_slug() {
        $slug = get_query_var( 'company_slug' );

        if ( ! empty( $slug ) ) {
            return sanitize_title( $slug );
        }

        $path = trim( parse_url( $_SERVER['REQUEST_URI'], PHP_URL_PATH ), '/' );
        $segments = array_values( array_filter( explode( '/', $path ) ) );

        $i = array_search( 'company', $segments, true );

        if ( $i !== false && isset( $segments[ $i + 1 ] ) && $segments[ $i + 1 ] !== '' ) {
            return sanitize_title( wp_unslash( $segments[ $i + 1 ] ) );
        }

        return '';
    }
}

if ( ! function_exists( 'cc_get_company_post_by_slug' ) ) {
    function cc_get_company_post_by_slug( $slug ) {
        $slug = sanitize_title( $slug );

        if ( $slug === '' ) {
            return null;
        }

        $company = get_page_by_path( $slug, OBJECT, 'company' );

        if ( $company && ! empty( $company->ID ) ) {
            return $company;
        }

        return null;
    }
}

if ( ! function_exists( 'chefchain_get_company_template_by_slug' ) ) {
    function chefchain_get_company_template_by_slug( $slug ) {
        $slug = is_string( $slug ) ? trim( $slug ) : '';
        error_log('[CC TEMPLATE] input slug = ' . $slug);

        if ( empty( $slug ) ) {
            error_log('[CC TEMPLATE] slug vuoto, fallback the_transparent_table');
            return 'the_transparent_table';
        }

        $company = cc_get_company_post_by_slug( $slug );

        if ( ! $company || empty( $company->ID ) ) {
            error_log('[CC TEMPLATE] company non trovata per slug ' . $slug . ', fallback the_transparent_table');
            return 'the_transparent_table';
        }

        error_log('[CC TEMPLATE] company ID = ' . $company->ID . ' | title = ' . $company->post_title);

        $raw = get_post_meta( $company->ID, 'choose_template', true );
        $raw = is_string( $raw ) ? trim( $raw ) : '';

        error_log('[CC TEMPLATE] raw choose_template = ' . print_r( $raw, true ));

        $normalized_raw = strtolower( preg_replace( '/[^a-z0-9_]+/', '', $raw ) );
        error_log('[CC TEMPLATE] normalized raw = ' . $normalized_raw);

        $map = array(
            'backtotheroots'        => 'back_to_the_roots',
            'back_to_the_roots'     => 'back_to_the_roots',
            'flavorsunfolded'       => 'flavors_unfolded',
            'flavors_unfolded'      => 'flavors_unfolded',
            'thetransparenttable'   => 'the_transparent_table',
            'the_transparent_table' => 'the_transparent_table',
        );

        $result = $map[ $normalized_raw ] ?? 'the_transparent_table';
        error_log('[CC TEMPLATE] normalized template = ' . $result);

        return $result;
    }
}

if ( ! function_exists( 'chefchain_get_company_template_from_slug' ) ) {
    function chefchain_get_company_template_from_slug() {
        $slug = cc_current_company_slug();
        return chefchain_get_company_template_by_slug( $slug );
    }
}

if ( ! function_exists( 'cc_resolve_media_url' ) ) {
    function cc_resolve_media_url( $value, $user_id = 0 ) {
        if ( empty( $value ) ) {
            return '';
        }

        if ( filter_var( $value, FILTER_VALIDATE_URL ) ) {
            return $value;
        }

        if ( is_numeric( $value ) ) {
            $attachment_url = wp_get_attachment_image_url( (int) $value, 'full' );
            if ( $attachment_url ) {
                return $attachment_url;
            }
        }

        if ( $user_id ) {
            $upload_dir = wp_upload_dir();
            $base_url   = trailingslashit( $upload_dir['baseurl'] ) . 'ultimatemember/' . (int) $user_id . '/';
            return $base_url . ltrim( $value, '/' );
        }

        return $value;
    }
}

if ( ! function_exists( 'cc_get_company_data' ) ) {
    function cc_get_company_data( $slug ) {
        $company = cc_get_company_post_by_slug( $slug );

        if ( ! $company || empty( $company->ID ) ) {
            return null;
        }

        $company_id = (int) $company->ID;
        $owner_id   = (int) $company->post_author;

        $cover = get_post_meta( $company_id, 'company_landscape', true );

        if ( ! $cover && $owner_id ) {
            $cover = get_user_meta( $owner_id, 'cover_photo', true );
        }

        $cover = cc_resolve_media_url( $cover, $owner_id );

        return [
            'company_id'    => $company_id,
            'company_name'  => get_the_title( $company_id ),
            'slug'          => $company->post_name,
            'owner_id'      => $owner_id,
            'coc_number'    => get_post_meta( $company_id, 'company_coc', true ),
            'address'       => get_post_meta( $company_id, 'company_address', true ),
            'email'         => get_post_meta( $company_id, 'company_email', true ),
            'website'       => get_post_meta( $company_id, 'company_website', true ),
            'cover'         => $cover,
            'description'   => get_post_meta( $company_id, 'company_desc', true ),
            'company_type'  => get_post_meta( $company_id, 'company_type', true ),
            'company_skin'  => get_post_meta( $company_id, 'company_skin', true ),
        ];
    }
}

if ( ! function_exists( 'chefchain_get_company_template_from_cookie' ) ) {
    function chefchain_get_company_template_from_cookie() {
        if ( empty( $_COOKIE['chefchain_company'] ) ) {
            return 'producer_default';
        }

        $cookie_company = sanitize_text_field( wp_unslash( $_COOKIE['chefchain_company'] ) );

        if ( $cookie_company === '' ) {
            return 'producer_default';
        }

        $company_post = cc_get_company_post_by_cookie_company( $cookie_company );


        if ( ! $company_post || empty( $company_post->ID ) ) {
            return 'producer_default';
        }

        return cc_get_template_by_company_post( $company_post );
    }
}

if ( ! function_exists( 'cc_get_company_post_by_cookie_company' ) ) {
    function cc_get_company_post_by_cookie_company( $cookie_company ) {
        global $wpdb;

        $cookie_company = function_exists( 'cc_normalize_string' )
            ? cc_normalize_string( $cookie_company )
            : strtolower( trim( sanitize_text_field( $cookie_company ) ) );

        if ( $cookie_company === '' ) {
            return null;
        }

        $posts = get_posts( [
            'post_type'        => 'company',
            'post_status'      => [ 'publish', 'draft', 'private' ],
            'numberposts'      => 1,
            'name'             => sanitize_title( $cookie_company ),
            'suppress_filters' => false,
        ] );

        if ( ! empty( $posts ) ) {
            return $posts[0];
        }

        $post_id = $wpdb->get_var(
            $wpdb->prepare(
                "SELECT ID
                 FROM {$wpdb->posts}
                 WHERE post_type = %s
                   AND post_status IN ('publish','draft','private')
                   AND LOWER(post_title) = %s
                 LIMIT 1",
                'company',
                $cookie_company
            )
        );

        if ( $post_id ) {
            return get_post( (int) $post_id );
        }

        return null;
    }
}

if ( ! function_exists( 'cc_get_template_by_company_post' ) ) {
    function cc_get_template_by_company_post( $company_post ) {
        if ( ! $company_post || empty( $company_post->ID ) ) {
            return 'producer_default';
        }

        $template = get_post_meta( $company_post->ID, 'choose_template', true );
        $template = is_string( $template ) ? trim( $template ) : '';

        $allowed = [
            'back_to_the_roots',
            'flavors_unfolded',
            'the_transparent_table',
            'producer_default',
        ];

        if ( $template === '' || ! in_array( $template, $allowed, true ) ) {
            return 'producer_default';
        }

        return $template;
    }
}

if ( ! function_exists( 'cc_is_current_user_owner_of_company_post' ) ) {
    function cc_is_current_user_owner_of_company_post( $company_post ) {
        if ( ! $company_post || empty( $company_post->ID ) || ! is_user_logged_in() ) {
            return false;
        }

        return (int) get_current_user_id() === (int) $company_post->post_author;
    }
}

