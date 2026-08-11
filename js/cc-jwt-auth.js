jQuery(document).ready(function ($) {
    console.log('ChefChain: cc-jwt-auth.js caricato...');

    if (typeof ccJwtAuth === 'undefined') {
        console.error('ChefChain: Errore critico - Oggetto ccJwtAuth non trovato.');
        return;
    }

    function decodeJwtPayload(token) {
        try {
            if (!token || typeof token !== 'string') return null;
            const cleanToken = token.replace(/^Bearer\s+/i, '');
            const parts = cleanToken.split('.');
            if (parts.length < 2) return null;
            const base64Url = parts[1];
            const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
            const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
            const json = atob(padded);
            return JSON.parse(json);
        } catch (e) {
            return null;
        }
    }

    function isTokenExpired(token) {
        if (!token) return true;
        const payload = decodeJwtPayload(token);
        if (!payload || !payload.exp) return true;
        const currentTime = Math.floor(Date.now() / 1000);
        return payload.exp < currentTime;
    }

    const existingToken = sessionStorage.getItem('jwt_auth');
    if (existingToken && !isTokenExpired(existingToken)) {
        console.log('ChefChain: Token valido già presente in sessione.');
        return;
    }

    console.log('ChefChain: Token non presente o scaduto. Avvio recupero token via AJAX...');

    $.ajax({
        url: ccJwtAuth.ajaxUrl,
        type: 'POST',
        data: {
            action: 'get_authorization_token',
            nonce: ccJwtAuth.nonce
        },
        success: function (resp) {
            if (resp && resp.success && resp.data.jwt_auth) {
                sessionStorage.setItem('jwt_auth', resp.data.jwt_auth);
                console.log('ChefChain: Token salvato con successo (jwt_auth).');
            } else {
                console.error('ChefChain: Risposta negativa dal server.', resp);
            }
        },
        error: function (xhr) {
            console.error('ChefChain: Errore AJAX 403/500. Status:', xhr.status);
        }
    });
});