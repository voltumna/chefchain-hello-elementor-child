<?php
// Esempio: micro badge “traceable” sui prodotti in lista
add_action('woocommerce_after_shop_loop_item_title', function(){
    echo '<div class="cc-mini-badge" style="margin-top:6px;font-size:12px;color:#0f172a;background:rgba(37,99,235,.08);border:1px solid rgba(37,99,235,.18);padding:2px 8px;border-radius:999px;display:inline-block;">traceable</div>';
}, 15);