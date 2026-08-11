<?php
// Esempio: nota sostenibilità sotto il prezzo nella scheda prodotto
add_action('woocommerce_single_product_summary', function(){
    echo '<p style="color:#166534;margin:.5rem 0 0 0;font-size:14px;">Low-impact • Supplier verified on ChefChain</p>';
}, 11);