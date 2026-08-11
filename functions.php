<?php
if (!defined('ABSPATH')) {
    exit;
}

require_once get_stylesheet_directory() . '/inc/bootstrap.php';

add_action( 'show_user_profile', 'cc_show_company_on_user_profile' );
add_action( 'edit_user_profile', 'cc_show_company_on_user_profile' );

function cc_show_company_on_user_profile( $user ) {
	$companies = get_posts( array(
		'post_type'        => 'company',
		'post_status'      => array( 'publish', 'draft', 'private' ),
		'author'           => (int) $user->ID,
		'numberposts'      => 1,
		'suppress_filters' => false,
	) );

	$company = ! empty( $companies ) ? $companies[0] : null;
	?>
	<h2>Company</h2>
	<table class="form-table" role="presentation">
		<tr>
			<th>Company</th>
			<td>
				<?php if ( $company ) : ?>
					<strong><?php echo esc_html( get_the_title( $company->ID ) ); ?></strong><br>
					<a href="<?php echo esc_url( admin_url( 'post.php?post=' . $company->ID . '&action=edit' ) ); ?>">Modifica company</a>
					|
					<a href="<?php echo esc_url( get_permalink( $company->ID ) ); ?>" target="_blank" rel="noopener noreferrer">Vedi company</a>
				<?php else : ?>
					<em>Nessuna company associata a questo utente.</em>
				<?php endif; ?>
			</td>
		</tr>
	</table>
	<?php
}

add_filter( 'manage_users_columns', 'cc_add_company_user_column' );
function cc_add_company_user_column( $columns ) {
	$columns['cc_company'] = 'Company';
	return $columns;
}

add_filter( 'manage_users_custom_column', 'cc_render_company_user_column', 10, 3 );
function cc_render_company_user_column( $output, $column_name, $user_id ) {
	if ( 'cc_company' !== $column_name ) {
		return $output;
	}

	$companies = get_posts( array(
		'post_type'        => 'company',
		'post_status'      => array( 'publish', 'draft', 'private' ),
		'author'           => (int) $user_id,
		'numberposts'      => 1,
		'suppress_filters' => false,
	) );

	if ( empty( $companies ) ) {
		return '—';
	}

	$company = $companies[0];

	$edit_link = admin_url( 'post.php?post=' . $company->ID . '&action=edit' );

	return sprintf(
		'<a href="%s">%s</a>',
		esc_url( $edit_link ),
		
		esc_html( get_the_title( $company->ID ) )
	);
}



