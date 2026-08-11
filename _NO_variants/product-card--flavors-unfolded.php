<?php
// Esempio: sostituisci “Add to cart” con “Add to menu”
add_filter('woocommerce_product_add_to_cart_text', function($text){
    return __('Add to menu','chefchain');
});