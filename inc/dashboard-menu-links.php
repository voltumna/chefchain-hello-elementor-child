<?php

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function cc_dashboard_menu_log( $message ) {
	if ( defined( 'WP_DEBUG' ) && WP_DEBUG ) {
		error_log( '[CC DASHBOARD MENU] ' . $message );
	}
}

function cc_is_placeholder_company_title( $title ) {
	return (bool) preg_match( '/^Company\\s+#\\d+$/i', trim( (string) $title ) );
}

function cc_get_user_company_post( $user_id ) {
	$user_id = absint( $user_id );

	if ( ! $user_id ) {
		cc_dashboard_menu_log( 'User ID non valido.' );
		return null;
	}

	$posts = get_posts( array(
		'post_type'      => 'company',
		'author'         => $user_id,
		'posts_per_page' => -1,
		'post_status'    => array( 'publish', 'private', 'draft', 'pending' ),
		'orderby'        => 'date',
		'order'          => 'DESC',
	) );

	if ( empty( $posts ) ) {
		cc_dashboard_menu_log( 'Nessuna company trovata per user ' . $user_id );
		return null;
	}

	foreach ( $posts as $post ) {
		if ( 'publish' !== $post->post_status ) {
			continue;
		}

		if ( empty( $post->post_name ) ) {
			continue;
		}

		if ( cc_is_placeholder_company_title( $post->post_title ) ) {
			continue;
		}

		cc_dashboard_menu_log(
			'Scelta company publish valida per user ' . $user_id .
			' => post ID ' . $post->ID .
			' | slug: ' . $post->post_name
		);

		return $post;
	}

	foreach ( $posts as $post ) {
		if ( 'publish' !== $post->post_status ) {
			continue;
		}

		if ( empty( $post->post_name ) ) {
			continue;
		}

		cc_dashboard_menu_log(
			'Fallback publish per user ' . $user_id .
			' => post ID ' . $post->ID .
			' | slug: ' . $post->post_name
		);

		return $post;
	}

	foreach ( $posts as $post ) {
		$slug = ! empty( $post->post_name ) ? $post->post_name : sanitize_title( $post->post_title );

		if ( empty( $slug ) ) {
			continue;
		}

		cc_dashboard_menu_log(
			'Fallback finale per user ' . $user_id .
			' => post ID ' . $post->ID .
			' | slug: ' . $slug
		);

		return $post;
	}

	cc_dashboard_menu_log( 'Nessuna company utilizzabile trovata per user ' . $user_id );
	return null;
}

function cc_get_user_company_url( $user_id ) {
	$company_post = cc_get_user_company_post( $user_id );

	if ( ! $company_post || empty( $company_post->ID ) ) {
		return '';
	}

	$slug = ! empty( $company_post->post_name )
		? $company_post->post_name
		: sanitize_title( $company_post->post_title );

	if ( empty( $slug ) ) {
		cc_dashboard_menu_log( 'Slug vuoto per company ID ' . $company_post->ID );
		return '';
	}

	$url = home_url( '/company/' . $slug . '/' );

	cc_dashboard_menu_log(
		'URL company generato per user ' . absint( $user_id ) .
		' => ' . $url .
		' | post ID ' . $company_post->ID
	);

	return $url;
}

function cc_is_company_menu_target( $item ) {
	$item_title = isset( $item->title ) ? wp_strip_all_tags( $item->title ) : '';
	$item_url   = isset( $item->url ) ? trim( (string) $item->url ) : '';

	$item_title_normalized = strtolower( trim( $item_title ) );

	if ( $item_title_normalized === 'your company page' ) {
		return true;
	}

	if ( $item_url === '#company-page' ) {
		return true;
	}

	return false;
}

function cc_modify_company_menu_link( $items, $args ) {
	if ( ! is_user_logged_in() ) {
		return $items;
	}

	$current_user = wp_get_current_user();

	if ( ! $current_user || empty( $current_user->ID ) ) {
		return $items;
	}

	if ( ! in_array( 'um_custom_role_1', (array) $current_user->roles, true ) ) {
		cc_dashboard_menu_log( 'Utente ' . $current_user->ID . ' senza ruolo um_custom_role_1' );
		return $items;
	}

	$company_url = cc_get_user_company_url( $current_user->ID );

	if ( empty( $company_url ) ) {
		cc_dashboard_menu_log( 'Nessun URL company valido per user ' . $current_user->ID );
		return $items;
	}

	foreach ( $items as $item ) {
		if ( cc_is_company_menu_target( $item ) ) {
			$item->url = $company_url;
			cc_dashboard_menu_log(
				'Menu item aggiornato: "' . $item->title . '" => ' . $company_url
			);
		}
	}

	return $items;
}

add_filter( 'wp_nav_menu_objects', 'cc_modify_company_menu_link', 999, 2 );