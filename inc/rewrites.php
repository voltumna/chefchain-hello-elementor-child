<?php

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Registra rewrite tag e rewrite rules custom.
 */
function cc_register_custom_rewrites() {
	// Query vars custom
	add_rewrite_tag( '%company_slug%', '([^/]+)' );
	add_rewrite_tag( '%passport_id%', '([^/]+)' );
	add_rewrite_tag( '%id%', '([^&]+)' );

	// Company public page
	add_rewrite_rule(
		'^company/([^/]+)/?$',
		'index.php?pagename=company-view&company_slug=$matches[1]',
		'top'
	);

	// Landing page company
	add_rewrite_rule(
		'^landingpage/([^/]+)/?$',
		'index.php?pagename=landingpage&company_slug=$matches[1]',
		'top'
	);

	// Other dynamic pages
	add_rewrite_rule(
		'^passport/([^/]+)/?$',
		'index.php?pagename=passport&id=$matches[1]',
		'top'
	);

	add_rewrite_rule(
		'^recipe/([^/]+)/?$',
		'index.php?pagename=recipe&id=$matches[1]',
		'top'
	);

	add_rewrite_rule(
		'^dish/([^/]+)/?$',
		'index.php?pagename=dish&id=$matches[1]',
		'top'
	);

	add_rewrite_rule(
		'^product-passport-copy/([^/]+)/?$',
		'index.php?page_id=11379&passport_id=$matches[1]',
		'top'
	);
}
add_action( 'init', 'cc_register_custom_rewrites' );

/**
 * Aggiunge le query vars custom.
 */
function cc_add_custom_query_vars( $vars ) {
	$vars[] = 'company_slug';
	$vars[] = 'id';
	$vars[] = 'passport_id';

	return $vars;
}
add_filter( 'query_vars', 'cc_add_custom_query_vars' );