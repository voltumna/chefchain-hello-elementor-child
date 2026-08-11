// ============================================================
// GLOBAL STATE
// ============================================================

let maps = [];
let markersArray = [];
let mapsInitialized = false;
let dishJson = null;
let activeTemplate = 'default_template';
let allergenSuggestions = [
    'celery', 'gluten', 'crustaceans', 'eggs', 'fish', 'lupin', 'milk',
    'molluscs', 'mustard', 'peanuts', 'sesame', 'soybeans',
    'sulphur dioxide and sulphites', 'tree nuts'
];
let cookingTypesSuggestions = [
    'Air fried','Baked','Barbecued','Blanched','Boiled','Braised', 'Broiled',
    'Chargrilled','Confit','Cured','Deep fried','Fermented','Flambéed','Freeze-dried',
    'Fried','Glazed','Grilled','Marinated','Microwaved','Pan fried','Pickled',
    'Poached','Pressure cooked','Raw','Roasted','Rotisserie','Sautéed','Scorched',
    'Seared','Simmered','Smoked','Slow cooked','Sous vide','Steamed','Stewed',
    'Stir fried','Toasted','Wood fired','Caramelized','Crispy','Dehydrated','Foamed',
    'Infused','Reduced','Whipped'
];

let ingredientSearchXHR = null;
let ingredientSearchTimeout = null;
const ingredientSearchCache = {};

const offchainIngredientsSuggestions = [
    // Salt & seasonings
    'Salt', 'Black pepper', 'White pepper', 'Pepper', 'Sea salt', 'Kosher salt',
    // Oils & fats
    'Olive oil', 'Vegetable oil', 'Sunflower oil', 'Canola oil', 'Rapeseed oil', 'Coconut oil', 'Butter', 'Margarine',
    // Vinegars & acids
    'White vinegar', 'Apple cider vinegar', 'Balsamic vinegar', 'Red wine vinegar', 'Lemon juice', 'Lime juice',
    // Sweeteners
    'Sugar', 'Brown sugar', 'Caster sugar', 'Powdered sugar',   'Honey', 'Maple syrup',
    // Flours & starches
    'Flour', 'Cornstarch', 'Potato starch', 'Rice flour', 'Baking powder', 'Baking soda', 'Yeast',
    // Herbs
    'Basil', 'Parsley', 'Oregano', 'Thyme', 'Rosemary', 'Sage', 'Dill', 'Chives', 'Mint', 'Bay leaf',
    // Spices
    'Paprika', 'Smoked paprika', 'Cayenne pepper', 'Chili powder', 'Chili flakes', 'Turmeric',
    'Cumin', 'Coriander', 'Cinnamon', 'Nutmeg', 'Cardamom', 'Cloves', 'Ginger', 'Mustard powder', 'Garlic powder', 'Onion powder',
    // Sauces & condiments
    'Soy sauce', 'Worcestershire sauce', 'Mustard', 'Ketchup', 'Mayonnaise', 'Hot sauce', 'Tabasco',
    // Misc
    'Vanilla extract', 'Cocoa powder', 'Gelatin', 'Water', 'Ice'
].sort();
window.pendingInlineChanges ??= {};
window.inlineEditingEnabled ??= false;

const TEMPLATE_FOLDER_MAP = {
    back_to_the_roots: 'back_to_the_roots_template',
    flavors_unfolded: 'flavors_unfolded_template',
    the_transparent_table: 'transparent_table_template',
    producer_default: 'default_template'
};

const ALL_TEMPLATE_CLASSES = [
    'company-template-back_to_the_roots',
    'company-template-flavors_unfolded',
    'company-template-the_transparent_table',
    'company-template-producer_default'
];

const INLINE_FIELD_MAP = {
    '.name': 'name',
    '.descr': 'description',
    '.title': 'title',
    '.ebdi': 'environmental_and_biodiversity_impact',
    '.aw': 'animal_welfare',
    '.si': 'social_impact',
    '.co2': 'co2',
    '.water_use': 'water_use',
    '.land_use': 'land_use',
    '.allergens': 'allergens',
    '.cookingTypes': 'cookingTypes',
    '.ingredients': 'ingredients'
};
const CC_AJAX_URL = (typeof CCVARS === 'object' && CCVARS.ajaxUrl) ? CCVARS.ajaxUrl : '/ch3fch41n/wp-admin/admin-ajax.php';

const NUMERIC_FIELDS = ['co2', 'water_use', 'land_use'];

function onIngredientSearch(e) {
    console.log("search");
    clearTimeout(ingredientSearchTimeout);
    ingredientSearchTimeout = setTimeout(() => {
        searchIngredients(
            e.detail.value,
            e.detail.tagify
        );

    }, 300);
}
async function searchIngredients(term, tagify) {
    tagify.__currentSearch = term;
    term = term.trim();

    if (term.length < 3) {
        tagify.dropdown.hide();
        return;
    }

    if (ingredientSearchCache[term]) {
        tagify.settings.whitelist = ingredientSearchCache[term];
        tagify.dropdown.hide();

        tagify.settings.whitelist = whitelist;

        tagify.dropdown.show.call(tagify, term);
        return;
    }

    if (ingredientSearchXHR) {
        ingredientSearchXHR.abort();
    }

    tagify.loading(true);

    ingredientSearchXHR = jQuery.ajax({
        url: '/fetchItems.php',
        headers: {
            'X-JWT': sessionStorage.getItem('jwt_auth')
        },
        data: {
            search: term
        },
        success(result) {
            if (tagify.__currentSearch !== term) {
           return;
}

        const whitelist = result.map(item => ({
            value: item.name,
            id: item.itemId,
            category: item.additionalFields?.category?.join(", ") ?? "",
            producer: item.additionalFields?.producer?.name ?? "",
            address: item.additionalFields?.producer?.address?.address ?? "",
            image: item.additionalFields?.image ?? null,
            original: item
        }));
        ingredientSearchCache[term] = whitelist;
        tagify.settings.whitelist = whitelist;
        tagify.dropdown.show(term);

        },
        complete() {
            tagify.loading(false);
            ingredientSearchXHR = null;
        },
        error(xhr, status) {
            if (status !== 'abort') {
                console.error(xhr.responseText);
            }
        }
    });
}
function extractPureNumber(text) {
    const normalized = String(text).trim().replace(',', '.');
    const match = normalized.match(/-?\d+(\.\d+)?/);
    return match ? match[0] : '0';
}

function normalizeCertifications(data) {

    // Already an array
    if (Array.isArray(data)) {
        return data.map(item => ({
            value: item.value || item.name || '',
            membership: item.membership || '',
            url: item.url || ''
        })).filter(item => item.value);
    }

    // JSON string
    if (typeof data === 'string') {

        const trimmed = data.trim();

        if (!trimmed)
            return [];

        try {

            const parsed = JSON.parse(trimmed);

            if (Array.isArray(parsed))
                return normalizeCertifications(parsed);

        } catch (e) {
        }

        // Legacy comma/newline format
        return trimmed
            .split(/\r?\n|,/)
            .map(x => x.trim())
            .filter(Boolean)
            .map(x => ({
                value: x,
                membership: '',
                url: ''
            }));
    }

    return [];
}
function updatePendingArrayField(fieldName, originalValue, currentArray) {

    const current = currentArray.join(", ");

    let original = "";

    if (Array.isArray(originalValue)) {

        original = originalValue.join(", ");

    } else if (typeof originalValue === "string") {

        try {
            const parsed = JSON.parse(originalValue);

            if (Array.isArray(parsed)) {
                original = parsed.join(", ");
            } else {
                original = originalValue
                    .split(",")
                    .map(s => s.trim())
                    .filter(Boolean)
                    .join(", ");
            }

        } catch {

            original = originalValue
                .split(",")
                .map(s => s.trim())
                .filter(Boolean)
                .join(", ");
        }
    }

    if (current === original) {
        delete window.pendingInlineChanges[fieldName];
    } else {
        window.pendingInlineChanges[fieldName] = current;
    }

    updateInlineToolbarState();
}
function injectNumericFieldStyles() {
    if (jQuery('#cc-numeric-field-styles').length) return;
    jQuery('<style id="cc-numeric-field-styles">')
        .html(`
            .cc-numeric-field-wrap {
                display: inline-flex !important;
                align-items: baseline !important;
                gap: 6px !important;
                max-width: 100% !important;
                flex-wrap: wrap !important;
            }
            .cc-numeric-field-wrap .co2,
            .cc-numeric-field-wrap .water_use,
            .cc-numeric-field-wrap .land_use {
                display: inline-block !important;
                width: auto !important;
                min-width: 1.5em !important;
            }
            .cc-numeric-field-wrap .impact-unit {
                display: inline-block !important;
                color: #666;
                font-size: 25px;
                pointer-events: none;
                user-select: none;
                white-space: nowrap;
            }
        `)
        .appendTo('head');
}
function setupNumericFieldWithUnit(selector, value, unit) {
    injectNumericFieldStyles();

    jQuery(selector).each(function () {
        const el = jQuery(this);

        let wrap = el.parent('.cc-numeric-field-wrap');
        if (!wrap.length) {
            el.wrap('<span class="cc-numeric-field-wrap"></span>');
            wrap = el.parent('.cc-numeric-field-wrap');
        }

        wrap.find('.impact-unit').remove();

        el.text(value).data('original-value', value).data('unit', unit);
        el.after(`<span class="impact-unit">${unit}</span>`);
    });
}

function setupNewItemUnits() {
    setupNumericFieldWithUnit('.co2', '0', 'kg');
    setupNumericFieldWithUnit('.water_use', '0', 'L');
    setupNumericFieldWithUnit('.land_use', '0', 'm2');
}

// ============================================================
// TEMPLATE MANAGEMENT
// ============================================================
function applyCorrectTemplate(companyName, callback) {
    const setDefaultTemplateState = () => {
        activeTemplate = 'default_template';
        ALL_TEMPLATE_CLASSES.forEach(t => document.body.classList.remove(t));
        document.body.classList.add('company-template-producer_default');
    };

    const isAdminPreview = document.body.classList.contains('is-admin-dev-mode') && window.location.pathname.includes('/wp-admin/');
    const isNewItem = getDishFromURL() === 'new-item';

    if (isAdminPreview || (!companyName && !isNewItem)) {
        setDefaultTemplateState();
        showContent();
        tryRenderMarker();
        return;
    }

    if (isNewItem) {
        setupNewItemUnits();
    }

    // Imposta il cookie per allineare il backend (evitiamo di sovrascrivere se è producer_default o vuoto su new-item)
    if (companyName && companyName !== 'producer_default') {
        document.cookie = 'chefchain_company=' + encodeURIComponent(companyName) + '; path=/; max-age=3600';
    }

    jQuery.ajax({
        url: CC_AJAX_URL,
        type: 'POST',
        dataType: 'json',
        data: { action: 'check_company_cookie' },
        success: function(response) {
            if (response && response.success && response.data && response.data.template) {
                const tmpl = response.data.template;
                const correctClass = 'company-template-' + tmpl;
                activeTemplate = TEMPLATE_FOLDER_MAP[tmpl] || 'default_template';
                ALL_TEMPLATE_CLASSES.forEach(t => document.body.classList.remove(t));
                document.body.classList.add(correctClass);
            } else {
                setDefaultTemplateState();
            }
            showContent();
            tryRenderMarker();
            if (callback) {
                callback();
            }
        },
        error: function() {
            setDefaultTemplateState();
            showContent();
            tryRenderMarker();
            if (callback) {
                callback();
            }
        }
    });

}

// ============================================================
// OWNER / JWT
// ============================================================
function isAdminPreviewMode() {
    return document.body.classList.contains('is-admin-dev-mode') || window.location.pathname.includes('/wp-admin/');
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
        console.error('JWT decode error:', e);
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

function getLoggedInEmailFromJwt() {
    const token = sessionStorage.getItem('jwt_auth') || '';
    if (!token || isTokenExpired(token)) return '';
    const payload = decodeJwtPayload(token);
    if (!payload) return '';
    return String(

        payload.email || payload.user_email || payload.preferred_username || payload.username || payload.sub || ''
    ).trim().toLowerCase();
}

function getOwnerEmailFromDish() {
    const candidates = [
        dishJson?.owner,
        dishJson?.owner_email,
        dishJson?.additionalFields?.owner,
        dishJson?.additionalFields?.owner_email,
        dishJson?.additionalFields?.producer?.email,
        dishJson?.additionalFields?.producer?.owner,
        dishJson?.additionalFields?.company_email
    ];
    const found = candidates.find( v => typeof v === 'string' && v.trim() !== '' );
    return (found || '').trim().toLowerCase();
}

function checkDishOwnerPermission(retryCount = 0) {
    if (isAdminPreviewMode()) {
        disableInlineEditing(true);
        return;
    }

    const loggedEmail = getLoggedInEmailFromJwt();
    const ownerEmail = getOwnerEmailFromDish();

    if (!loggedEmail && retryCount < 10) {
        setTimeout(function() {
            checkDishOwnerPermission(retryCount + 1);
        }, 300);
        return;
    }

    const isOwner = !!loggedEmail && !!ownerEmail && loggedEmail === ownerEmail;
    console.log('Dish inline edit check', { retryCount, loggedEmail, ownerEmail, isOwner });

    if (isOwner) { setupInlineEditToolbar(true); } else { setupInlineEditToolbar(false); }
    disableInlineEditing(true);
}

// ============================================================
// IMAGE RESOLUTION (MASTER LOGIC)
// ============================================================
function normalizeTimestampToDate(tstamp) {
    if (!tstamp) return new Date();
    const raw = Number(tstamp);
    return new Date(raw < 1000000000000 ? raw * 1000 : raw);
}

function getChefchainImageCandidates(imageKey, tstamp) {
    const date = normalizeTimestampToDate(tstamp);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    return [
        `/ch3fch41n/wp-content/uploads/${year}/${month}/${imageKey}.webp`,
        `/ch3fch41n/wp-content/uploads/${year}/${month}/${imageKey}.png`,
        `/ch3fch41n/wp-content/uploads/${year}/${month}/${imageKey}.jpg`,
        `/ch3fch41n/wp-content/uploads/${year}/${month}/${imageKey}.jpeg`
    ];
}

// ============================================================
// INLINE EDIT UI & IMAGE UPLOAD
// ============================================================
function showAjaxErrorModal(title, message) {
    jQuery('#cc-error-modal').remove();

    const modalHtml = `
        <div id="cc-error-modal" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 999999; font-family: sans-serif;">
            <div style="background: #fff; max-width: 500px; width: 90%; border-radius: 12px; box-shadow: 0 10px 30px rgba(0,0,0,0.3); overflow: hidden; animation: ccModalOpen 0.3s ease;">
                <div style="background: #d9534f; color: #fff; padding: 16px 20px; font-size: 18px; font-weight: bold; display: flex; justify-content: space-between; align-items: center;">
                    <span>⚠️ ${escapeHtml(title)}</span>
                    <span class="cc-close-modal" style="cursor: pointer; font-size: 24px; line-height: 1;">&times;</span>
                </div>
                <div style="padding: 20px; font-size: 15px; color: #333; line-height: 1.5; max-height: 300px; overflow-y: auto; white-space: pre-wrap; word-break: break-word;">${escapeHtml(message)}</div>
                <div style="padding: 15px 20px; background: #f9f9f9; text-align: right; border-top: 1px solid #eee;">
                    <button class="cc-close-modal" style="background: #333; color: #fff; border: none; padding: 8px 18px; border-radius: 20px; font-weight: bold; cursor: pointer; transition: background 0.2s;">Close</button>
                </div>
            </div>
        </div>
        <style>
            @keyframes ccModalOpen {
                from { transform: scale(0.9); opacity: 0; }
                to { transform: scale(1); opacity: 1; }
            }
            #cc-error-modal button:hover { background: #555 !important; }
        </style>
    `;

    jQuery('body').append(modalHtml);

    jQuery('#cc-error-modal .cc-close-modal').on('click', function() {
        jQuery('#cc-error-modal').fadeOut(200, function() {
            jQuery(this).remove();
        });
    });
}

function showFriendlyMessage(title, message) {
    const errorHtml = `
        <div style="max-width: 600px; margin: 100px auto; padding: 50px 40px; text-align: center; font-family: sans-serif; background: #fff; border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.06); border: 1px solid #eaeaea;">
            <div style="font-size: 54px; margin-bottom: 24px;">ℹ️</div>
            <h1 style="font-size: 26px; color: #333; margin-bottom: 16px; font-weight: 700;">${escapeHtml(title)}</h1>
            <p style="font-size: 16px; color: #666; line-height: 1.6; margin-bottom: 32px; font-weight: 400;">${escapeHtml(message)}</p>
            <a href="/" style="display: inline-block; background: #2a6fa3; color: #fff; padding: 12px 28px; text-decoration: none; border-radius: 30px; font-weight: bold; font-size: 15px; transition: background 0.2s; box-shadow: 0 2px 5px rgba(0,0,0,0.1);">Go to Main Page</a>
        </div>
    `;
    
    let $target = jQuery('main#content, #content, .site-content, .elementor');
    if ($target.length) {
        $target.html(errorHtml);
    } else {
        jQuery('body').html(errorHtml);
    }
    showContent();
}

function setupInlineEditToolbar(isOwner) {
    let toolbar = document.getElementById('chefchain-inline-toolbar');
    if (!isOwner) { if (toolbar) toolbar.remove(); return; }
    if (toolbar) { updateInlineToolbarState(); return; }
    
    toolbar = document.createElement('div');
    toolbar.id = 'chefchain-inline-toolbar';
    toolbar.style.cssText = 'display:flex !important; position:fixed; bottom:20px; right:20px; z-index:99999; background:#fff; padding:12px 18px; border-radius:30px; box-shadow:0 4px 20px rgba(0,0,0,0.15); gap:10px; border:1px solid #ddd; align-items:center; font-family:sans-serif;';
    
    toolbar.innerHTML = `
        <button type="button" class="cc-inline-btn cc-inline-btn-start" style="background:#2a6fa3; color:#fff; border:none; padding:8px 18px; border-radius:20px; cursor:pointer; font-weight:600; font-size:14px; transition: background 0.2s; display:inline-flex; align-items:center;">Start edit</button>
        <button type="button" class="cc-inline-btn cc-inline-btn-save" style="display:none; background:#28a745; color:#fff; border:none; padding:8px 18px; border-radius:20px; cursor:pointer; font-weight:600; font-size:14px; transition: background 0.2s; display:none; align-items:center;">Save changes</button>
        <button type="button" class="cc-inline-btn cc-inline-btn-cancel" style="display:none; background:#dc3545; color:#fff; border:none; padding:8px 18px; border-radius:20px; cursor:pointer; font-weight:600; font-size:14px; transition: background 0.2s; display:none; align-items:center;">Cancel</button>
        <span class="cc-inline-status" style="display:none; font-size:13px; color:#666; font-weight:500; margin-left:5px;"></span>
    `;
    document.body.appendChild(toolbar);
    
    const btns = toolbar.querySelectorAll('.cc-inline-btn');
    btns.forEach(btn => {
        btn.addEventListener('mouseenter', () => { btn.style.filter = 'brightness(0.9)'; });
        btn.addEventListener('mouseleave', () => { btn.style.filter = 'none'; });
    });

    toolbar.querySelector('.cc-inline-btn-start').addEventListener('click', enableInlineEditing);
    toolbar.querySelector('.cc-inline-btn-save').addEventListener('click', saveAllInlineChanges);
    toolbar.querySelector('.cc-inline-btn-cancel').addEventListener('click', cancelAllInlineChanges);
}

function setupNewItemToolbar() {
    let toolbar = document.getElementById('chefchain-inline-toolbar');
    if (toolbar) toolbar.remove();
    
    toolbar = document.createElement('div');
    toolbar.id = 'chefchain-inline-toolbar';
    toolbar.style.cssText = 'display:flex !important; position:fixed; bottom:20px; right:20px; z-index:99999; background:#fff; padding:12px 18px; border-radius:30px; box-shadow:0 4px 20px rgba(0,0,0,0.15); gap:10px; border:1px solid #ddd; align-items:center; font-family:sans-serif;';
    
    toolbar.innerHTML = `
        <button type="button" class="cc-inline-btn cc-inline-btn-create" style="background:#2a6fa3; color:#fff; border:none; padding:8px 18px; border-radius:20px; cursor:pointer; font-weight:600; font-size:14px; transition: background 0.2s; display:inline-flex; align-items:center;">Create Dish</button>
        <button type="button" class="cc-inline-btn cc-inline-btn-cancel" style="background:#dc3545; color:#fff; border:none; padding:8px 18px; border-radius:20px; cursor:pointer; font-weight:600; font-size:14px; transition: background 0.2s; display:inline-flex; align-items:center;">Cancel</button>
        <span class="cc-inline-status" style="display:inline-flex; font-size:13px; color:#666; font-weight:500; margin-left:5px;">Creating new...</span>
    `;
    document.body.appendChild(toolbar);
    
    const btns = toolbar.querySelectorAll('.cc-inline-btn');
    btns.forEach(btn => {
        btn.addEventListener('mouseenter', () => { btn.style.filter = 'brightness(0.9)'; });
        btn.addEventListener('mouseleave', () => { btn.style.filter = 'none'; });
    });

    toolbar.querySelector('.cc-inline-btn-create').addEventListener('click', createNewItem);
    toolbar.querySelector('.cc-inline-btn-cancel').addEventListener('click', () => { window.location.href = '/'; });
    
    window.inlineEditingEnabled = true;
    document.body.classList.add('dish-editing');
    applyInlineEditingPermissions();
}

function updateInlineToolbarState() {
    const toolbar = document.getElementById('chefchain-inline-toolbar');
    if (!toolbar) return;
    const editing = window.inlineEditingEnabled;
    const dirtyCount = Object.keys(window.pendingInlineChanges).length;
    
    const startBtn = toolbar.querySelector('.cc-inline-btn-start');
    const saveBtn = toolbar.querySelector('.cc-inline-btn-save');
    const cancelBtn = toolbar.querySelector('.cc-inline-btn-cancel');
    const createBtn = toolbar.querySelector('.cc-inline-btn-create');
    
    if (startBtn) startBtn.style.display = editing ? 'none' : 'inline-flex';
    if (saveBtn) saveBtn.style.display = editing ? 'inline-flex' : 'none';
    if (cancelBtn) cancelBtn.style.display = editing ? 'inline-flex' : 'none';
    
    const status = toolbar.querySelector('.cc-inline-status');
    if (status) {
        status.style.display = editing ? 'inline-flex' : 'none';
        if (createBtn) {
            status.textContent = 'Creating new...';
        } else {
            status.textContent = dirtyCount ? `${dirtyCount} changes` : 'Editing...';
        }
    }
}

let tagifyInstance = null;

function loadTagifyLibrary(callback) {
    // Inietta override CSS per Tagify per evitare conflitti con i fogli stile del tema
    if (!jQuery('#tagify-overrides').length) {
        jQuery('<style id="tagify-overrides">')
            .html(`
                .tagify {
                    border: 1px solid #ee3b3b !important;
                    background: #fff !important;
                    border-radius: 6px !important;
                    padding: 5px !important;
                    width: 100% !important;
                    display: flex !important;
                    flex-wrap: wrap !important;
                    min-height: 40px !important;
                }
                .tagify__dropdown {
                    z-index: 999999 !important;
                }
            `)
            .appendTo('head');
    }

    if (window.Tagify) {
        if (callback) callback();
        return;
    }
    
    // Carica CSS di Tagify
    if (!jQuery('#tagify-css').length) {
        jQuery('<link>', {
            id: 'tagify-css',
            rel: 'stylesheet',
            href: 'https://cdn.jsdelivr.net/npm/@yaireo/tagify/dist/tagify.css'
        }).appendTo('head');
    }
    
    // Carica Polyfills prima, poi il JS di Tagify
    jQuery.getScript('https://cdn.jsdelivr.net/npm/@yaireo/tagify/dist/tagify.polyfills.min.js', function() {
        jQuery.getScript('https://cdn.jsdelivr.net/npm/@yaireo/tagify/dist/tagify.min.js', function() {
            if (callback) callback();
        });
    });
}

let allergenTagifyInstances = [];

function initTagifyAllergens() {
    // Se la wrapper di Tagify esiste già, saltiamo per evitare duplicazioni dovute a doppie chiamate asincrone
    if (jQuery('.cc-tagify-allergens-wrap').length) {
        return;
    }
    // Distrugge tutte le istanze esistenti prima di ripartire
    allergenTagifyInstances.forEach(instance => {
        try { instance.destroy(); } catch(e) {}
    });
    allergenTagifyInstances = [];
    jQuery('.cc-tagify-allergens-wrap').remove();

    loadTagifyLibrary(function() {
        jQuery('.allergens').each(function() {
            const $allergensEl = jQuery(this);
            const currentVal =
                $allergensEl.data('original-value') ||
                $allergensEl.text().trim();
            const initialTags = currentVal ? currentVal.split(',').map(s => s.trim()).filter(s => s) : [];

            $allergensEl.hide();

            const $wrap = jQuery('<div class="cc-tagify-allergens-wrap" style="width: 100%; margin-top: 5px;"></div>');
            const $input = jQuery('<input class="cc-tagify-allergens" style="width:100%;" placeholder="Add allergens...">').val(initialTags.join(','));
            $wrap.append($input);
            $allergensEl.after($wrap);

            setupTagifyAllergens($input[0], $allergensEl);
        });
    });
}

function setupTagifyAllergens(inputEl, $allergensEl) {
    const originalValue =
    $allergensEl.data('original-value') || '';
    const instance = new Tagify(inputEl, {
        whitelist: allergenSuggestions,
        backspace: 'edit',
        maxTags: 10,
        dropdown: { 
            enabled: 1, 
            position: 'text',
            maxItems: 15
        },
        templates: {
            dropdownItemNoMatch: function (data) {
                return `<div class="${this.settings.classNames.dropdownItem}" value="noMatch" tabindex="0" role="option">
                    No suggestion found for: <strong>${data.value}</strong>
                </div>`;
            }
        }
    });

    instance.on('change', function(e) {
        try {
            const tags = JSON.parse(e.detail.value);

            updatePendingArrayField(
                "allergens",
                originalValue,
                tags.map(t => t.value)
            );

            if (window.pendingInlineChanges["allergens"]) {
                $allergensEl.addClass('chefchain-inline-dirty');
            } else {
                $allergensEl.removeClass('chefchain-inline-dirty');
            }

        } catch (err) {

            updatePendingArrayField(
                "allergens",
                originalValue,
                []
            );

            if (window.pendingInlineChanges["allergens"]) {
                $allergensEl.addClass('chefchain-inline-dirty');
            } else {
                $allergensEl.removeClass('chefchain-inline-dirty');
            }
        }
    });

    allergenTagifyInstances.push(instance);
}

function renderAllergenPills($el, allergens) {

    if (!allergens || !allergens.length) {
        $el.empty();
        return;
    }

    $el.html(
        allergens.map(allergen => `
            <tag
                title="${escapeHtml(allergen)}"
                class="allergen"
                contenteditable="false">
                    <span class="">${escapeHtml(allergen)}</span>
            </tag>
        `).join('')
    );
}

function removeTagifyAllergens(applyChanges = false) {
    jQuery('.allergens').each(function(index) {
        const $allergensEl = jQuery(this);
        const instance = allergenTagifyInstances[index];
        if (instance) {
            if (applyChanges) {
                const currentTags = instance.value.map(t => t.value);

                renderAllergenPills($allergensEl, currentTags);

                // Keep the original value for next edit
                $allergensEl.data('original-value', currentTags.join(', '));
            }
            try { instance.destroy(); } catch(e) {}
        }
    });
    allergenTagifyInstances = [];
    jQuery('.cc-tagify-allergens-wrap').remove();
    jQuery('.allergens').show();
}
//===

let cookingTypesTagifyInstances = [];

function initTagifyCookingTypes() {
    // Se la wrapper di Tagify esiste già, saltiamo per evitare duplicazioni dovute a doppie chiamate asincrone
    if (jQuery('.cc-tagify-cooking-types-wrap').length) {
        return;
    }
    // Distrugge tutte le istanze esistenti prima di ripartire
    cookingTypesTagifyInstances.forEach(instance => {
        try { instance.destroy(); } catch(e) {}
    });
    cookingTypesTagifyInstances = [];
    jQuery('.cc-tagify-cooking-types-wrap').remove();

    loadTagifyLibrary(function() {
        jQuery('.cookingTypes').each(function() {
            const $cookingTypesEl = jQuery(this);
            const currentVal =
                $cookingTypesEl.data('original-value') ||
                $cookingTypesEl.text().trim();
            const initialTags = currentVal ? currentVal.split(',').map(s => s.trim()).filter(s => s) : [];

            $cookingTypesEl.hide();

            const $wrap = jQuery('<div class="cc-tagify-cooking-types-wrap" style="width: 100%; margin-top: 5px;"></div>');
            const $input = jQuery('<input class="cc-tagify-cooking-types" style="width:100%;" placeholder="Add cooking types...">').val(initialTags.join(','));
            $wrap.append($input);
            $cookingTypesEl.after($wrap);

            setupTagifyCookingTypes($input[0], $cookingTypesEl);
        });
    });
}

function setupTagifyCookingTypes(inputEl, $cookingTypesEl) {
    const originalValue =
    $cookingTypesEl.data('original-value') || '';
    const instance = new Tagify(inputEl, {
        whitelist: cookingTypesSuggestions.sort(),
        backspace: 'edit',
        maxTags: 10,
        dropdown: { 
            enabled: 1, 
            position: 'text',
            maxItems: 15
        },
        templates: {
            dropdownItemNoMatch: function (data) {
                return `<div class="${this.settings.classNames.dropdownItem}" value="noMatch" tabindex="0" role="option">
                    No suggestion found for: <strong>${data.value}</strong>
                </div>`;
            }
        }
    });

    instance.on('change', function(e) {
        try {
            const tags = JSON.parse(e.detail.value);

            updatePendingArrayField(
                "cookingTypes",
                originalValue,
                tags.map(t => t.value)
            );

            if (window.pendingInlineChanges["cookingTypes"]) {
                $cookingTypesEl.addClass('chefchain-inline-dirty');
            } else {
                $cookingTypesEl.removeClass('chefchain-inline-dirty');
            }

        } catch (err) {

            updatePendingArrayField(
                "cookingTypes",
                originalValue,
                []
            );

            if (window.pendingInlineChanges["cookingTypes"]) {
                $cookingTypesEl.addClass('chefchain-inline-dirty');
            } else {
                $cookingTypesEl.removeClass('chefchain-inline-dirty');
            }
        }
    });

    cookingTypesTagifyInstances.push(instance);
}

function renderCookingTypePills($el, cookingTypes) {

    if (!cookingTypes || !cookingTypes.length) {
        $el.empty();
        return;
    }

    $el.html(
        cookingTypes.map(cookingType => `
            <tag
                title="${escapeHtml(cookingType)}"
                class="cookingType"
                contenteditable="false">
                    <span class="">${escapeHtml(cookingType)}</span>
            </tag>
        `).join('')
    );
}

function removeTagifyCookingTypes(applyChanges = false) {
    jQuery('.cookingTypes').each(function(index) {
        const $cookingTypesEl = jQuery(this);
        const instance = cookingTypesTagifyInstances[index];
        if (instance) {
            if (applyChanges) {
                const currentTags = instance.value.map(t => t.value);

                renderCookingTypePills($cookingTypesEl, currentTags);

                // Keep the original value for next edit
                $cookingTypesEl.data('original-value', currentTags.join(', '));
            }
            try { instance.destroy(); } catch(e) {}
        }
    });
    cookingTypesTagifyInstances = [];
    jQuery('.cc-tagify-cooking-types-wrap').remove();
    jQuery('.cookingTypes').show();
}
//== Onchain ingredients
let onchainIngredientTagifyInstances = [];
function initTagifyOnchainIngredients() {
    // Se la wrapper di Tagify esiste già, saltiamo per evitare duplicazioni dovute a doppie chiamate asincrone
    if (jQuery('.cc-tagify-onchain-ingredients-wrap').length) {
        return;
    }
    // Distrugge tutte le istanze esistenti prima di ripartire
    onchainIngredientTagifyInstances.forEach(instance => {
        try { instance.destroy(); } catch(e) {}
    });
    onchainIngredientTagifyInstances = [];
    jQuery('.cc-tagify-onchain-ingredients-wrap').remove();

    loadTagifyLibrary(function() {
        jQuery('.onchainIngredients').each(function() {
            const $ingredientsEl = jQuery(this);
            const currentVal =
                $ingredientsEl.data('original-value') ||
                $ingredientsEl.text().trim();
            const initialTags = currentVal ? currentVal.split(',').map(s => s.trim()).filter(s => s) : [];

            $ingredientsEl.hide();

            const $wrap = jQuery('<div class="cc-tagify-onchain-ingredients-wrap" style="width: 100%; margin-top: 5px;"></div>');
            const $input = jQuery('<input class="cc-tagify-onchain-ingredients" style="width:100%;" placeholder="Add ingredients...">').val(initialTags.join(','));
            $wrap.append($input);
            $ingredientsEl.after($wrap);

            setupTagifyOnchainIngredients($input[0], $ingredientsEl);
        });
    });
}

function setupTagifyOnchainIngredients(inputEl, $ingredientsEl) {
    const originalValue =
    $ingredientsEl.data('original-value') || '';
    const instance = new Tagify(inputEl, {
        whitelist: [],
        backspace: 'edit',
        maxTags: 10,
        dropdown: { 
            enabled: 1, 
            position: 'all',
            maxItems: 15
        },
        templates: {
            dropdownItemNoMatch(data) {
                return `
                    <div class="${this.settings.classNames.dropdownItem}">
                        No ingredient found for
                        <strong>${data.value}</strong>
                    </div>
                `;
            },
            dropdownItem(tagData) {
                console.log(`<div class="${this.settings.classNames.dropdownItem}  cc-ingredient-card">
                    <img src="/images/no-image.png" class="cc-ingredient-image">
                    <div class="cc-ingredient-info">
                        <div class="cc-ingredient-name">
                            ${escapeHtml(tagData.value)}
                        </div>
                        <div class="cc-ingredient-category">
                            ${escapeHtml(tagData.category)}
                        </div>
                        <div class="cc-ingredient-producer">
                            ${escapeHtml(tagData.producer)}
                        </div>
                        <div class="cc-ingredient-address">
                            ${escapeHtml(tagData.address)}
                        </div>
                    </div>
                </div>`);
                return `
                <div class="${this.settings.classNames.dropdownItem}"  class="cc-ingredient-card">
                    <img src="/images/no-image.png" class="cc-ingredient-image">
                    <div class="cc-ingredient-info">
                        <div class="cc-ingredient-name">
                            ${escapeHtml(tagData.value)}
                        </div>
                        <div class="cc-ingredient-category">
                            ${escapeHtml(tagData.category)}
                        </div>
                        <div class="cc-ingredient-producer">
                            ${escapeHtml(tagData.producer)}
                        </div>
                        <div class="cc-ingredient-address">
                            ${escapeHtml(tagData.address)}
                        </div>
                    </div>
                </div>`;
            }
        }
    });
    instance.on('input', onIngredientSearch);
    instance.on('change', function(e) {
        try {
            const tags = JSON.parse(e.detail.value);

            updatePendingArrayField(
                "ingredients",
                originalValue,
                tags.map(t => t.value)
            );

            if (window.pendingInlineChanges["ingredients"]) {
                $ingredientsEl.addClass('chefchain-inline-dirty');
            } else {
                $ingredientsEl.removeClass('chefchain-inline-dirty');
            }

        } catch (err) {

            updatePendingArrayField(
                "ingredients",
                originalValue,
                []
            );

            if (window.pendingInlineChanges["ingredients"]) {
                $ingredientsEl.addClass('chefchain-inline-dirty');
            } else {
                $ingredientsEl.removeClass('chefchain-inline-dirty');
            }
        }
    });

    onchainIngredientTagifyInstances.push(instance);
}

function renderOnchainIngredientsPills($el, ingredients) {

    if (!ingredients || !ingredients.length) {
        $el.empty();
        return;
    }

    $el.html(
        ingredients.map(ingredient => `
            <tag
                title="${escapeHtml(ingredient)}"
                class="onchainIngredient"
                contenteditable="false">
                    <span class="">${escapeHtml(ingredient)}</span>
            </tag>
        `).join('')
    );
}

function removeTagifyOnchainIngredients(applyChanges = false) {
    jQuery('.onchainIngredients').each(function(index) {
        const $ingredientsEl = jQuery(this);
        const instance = onchainIngredientTagifyInstances[index];
        if (instance) {
            if (applyChanges) {
                const currentTags = instance.value.map(t => t.value);

                renderOnchainIngredientsPills($ingredientsEl, currentTags);

                // Keep the original value for next edit
                $ingredientsEl.data('original-value', currentTags.join(', '));
            }
            try { instance.destroy(); } catch(e) {}
        }
    });
    onchainIngredientTagifyInstances = [];
    jQuery('.cc-tagify-onchain-ingredients-wrap').remove();
    jQuery('.onchainIngredients').show();
}
//== offchain
let offchainIngredientTagifyInstances = [];
function initTagifyOffchainIngredients() {
    // Se la wrapper di Tagify esiste già, saltiamo per evitare duplicazioni dovute a doppie chiamate asincrone
    if (jQuery('.cc-tagify-onchain-ingredients-wrap').length) {
        return;
    }
    // Distrugge tutte le istanze esistenti prima di ripartire
    offchainIngredientTagifyInstances.forEach(instance => {
        try { instance.destroy(); } catch(e) {}
    });
    offchainIngredientTagifyInstances = [];
    jQuery('.cc-tagify-offchainIngredients-wrap').remove();

    loadTagifyLibrary(function() {
        jQuery('.offchainIngredients').each(function() {
            const $offchainIngredientsEl = jQuery(this);
            const currentVal =
                $offchainIngredientsEl.data('original-value') ||
                $offchainIngredientsEl.text().trim();
            const initialTags = currentVal ? currentVal.split(',').map(s => s.trim()).filter(s => s) : [];

            $offchainIngredientsEl.hide();

            const $wrap = jQuery('<div class="cc-tagify-offchain-ingredients-wrap" style="width: 100%; margin-top: 5px;"></div>');
            const $input = jQuery('<input class="cc-tagify-offchain-ingredients" style="width:100%;" placeholder="Add ingredients...">').val(initialTags.join(','));
            $wrap.append($input);
            $offchainIngredientsEl.after($wrap);

            setupTagifyOffchainIngredients($input[0], $offchainIngredientsEl);
        });
    });
}

function setupTagifyOffchainIngredients(inputEl, $offchainIngredientsEl) {
    const originalValue =
    $offchainIngredientsEl.data('original-value') || '';
    const instance = new Tagify(inputEl, {
        whitelist: offchainIngredientsSuggestions,
        backspace: 'edit',
        maxTags: 10,
        dropdown: { 
            enabled: 1, 
            position: 'text',
            maxItems: 15
        },
        templates: {
            dropdownItemNoMatch: function (data) {
                return `<div class="${this.settings.classNames.dropdownItem}" value="noMatch" tabindex="0" role="option">
                    No suggestion found for: <strong>${data.value}</strong>
                </div>`;
            }
        }
    });

    instance.on('change', function(e) {
        try {
            const tags = JSON.parse(e.detail.value);
            updatePendingArrayField(
                "offchainIngredients",
                originalValue,
                tags.map(t => t.value)
            );

            if (window.pendingInlineChanges["offchainIngredients"]) {
                $offchainIngredientsEl.addClass('chefchain-inline-dirty');
            } else {
                $offchainIngredientsEl.removeClass('chefchain-inline-dirty');
            }
        } catch (err) {
            updatePendingArrayField(
                "offchainIngredients",
                originalValue,
                []
            );

            if (window.pendingInlineChanges["offchainIngredients"]) {
                $offchainIngredientsEl.addClass('chefchain-inline-dirty');
            } else {
                $offchainIngredientsEl.removeClass('chefchain-inline-dirty');
            }
        }
    });

    offchainIngredientTagifyInstances.push(instance);
}

function renderOffchainIngredientsPills($el, offchainIngredients) {

    if (!offchainIngredients || !offchainIngredients.length) {
        $el.empty();
        return;
    }

    $el.html(
        offchainIngredients.map(ingredient => `
            <tag
                title="${escapeHtml(ingredient)}"
                class="offchainIngredient"
                contenteditable="false">
                    <span class="">${escapeHtml(ingredient)}</span>
            </tag>
        `).join('')
    );
}

function removeTagifyOffchainIngredients(applyChanges = false) {
    jQuery('.offchainIngredients').each(function(index) {
        const $offchainIngredientsEl = jQuery(this);
        const instance = offchainIngredientTagifyInstances[index];
        if (instance) {
            if (applyChanges) {
                const currentTags = instance.value.map(t => t.value);

                renderOffchainIngredientsPills($offchainIngredientsEl, currentTags);

                // Keep the original value for next edit
                $offchainIngredientsEl.data('original-value', currentTags.join(', '));
            }
            try { instance.destroy(); } catch(e) {}
        }
    });
    offchainIngredientTagifyInstances = [];
    jQuery('.cc-tagify-offchainIngredients-wrap').remove();
    jQuery('.offchainIngredients').show();
}
//==

function getActiveTemplateContainer() {
    if (document.body.classList.contains('company-template-producer_default')) {
        return jQuery('.dish-template-producer_default');
    }
    if (document.body.classList.contains('company-template-the_transparent_table')) {
        return jQuery('.dish-template-the_transparent_table');
    }
    if (document.body.classList.contains('company-template-flavors_unfolded')) {
        return jQuery('.dish-template-flavors_unfolded');
    }
    if (document.body.classList.contains('company-template-back_to_the_roots')) {
        return jQuery('.dish-template-back_to_the_roots');
    }
    return jQuery('.dish-template-producer_default, .dish-template-the_transparent_table, .dish-template-flavors_unfolded, .dish-template-back_to_the_roots').first();
}

function injectAddressWrapIfNeeded() {
    jQuery('.ingredient-address-wrap').remove();
    
    const isNewItem = window.location.pathname.includes('/new-item');
    const producer = dishJson?.additionalFields?.producer || {};
    const producerAddress = isNewItem ? '' : (producer.address?.address || producer.address || '');
    
    const activeTemplateContainer = getActiveTemplateContainer();
    const activeMapEl = activeTemplateContainer.find('[id^="map"]').first();
    
    if (activeMapEl.length) {
        const addressHtml = `
            <div class="producer-address-wrap" style="margin: 15px 0; font-family: sans-serif; font-size: 15px; color: #444; display: flex; align-items: center; gap: 8px; background: #fafafa; padding: 10px 15px; border-radius: 6px; border: 1px solid #eee; z-index:1000">
                <span>📍 <strong>Address:</strong></span>
                <span class="producerAddress" data-field-key="producer_address" style="cursor: pointer; border-bottom: 1px dashed #bbb; min-width: 150px; display: inline-block;">${escapeHtml(producerAddress)}</span>
            </div>
        `;
        activeMapEl.before(addressHtml);
        
        if (window.inlineEditingEnabled) {
            applyInlineEditingPermissions();
        }
    }
}

function enableInlineEditing() {
    window.inlineEditingEnabled = true;
    document.body.classList.add('dish-editing');
    
    injectAddressWrapIfNeeded();
    
    applyInlineEditingPermissions();
    updateInlineToolbarState();
    
    initTagifyAllergens();
    initTagifyCookingTypes();
    initTagifyOnchainIngredients();
    initTagifyOffchainIngredients();
}

function disableInlineEditing(force = false) {
    if (!force && Object.keys(window.pendingInlineChanges).length) return;

    window.inlineEditingEnabled = false;
    document.body.classList.remove('dish-editing');

    removeTagifyAllergens(true);
    removeTagifyOnchainIngredients(true);
    removeTagifyOffchainIngredients(true);
    updateEnvironmentalComparisons();
    applyInlineEditingPermissions();
    updateInlineToolbarState();
}

function applyInlineEditingPermissions() {
    // Inietta override CSS per i segnaposti (placeholders) in modo che non inquinino il testo reale
    if (!jQuery('#placeholder-overrides').length) {
        jQuery('<style id="placeholder-overrides">')
            .html(`
                [contenteditable="true"]:empty::before {
                    content: attr(placeholder) !important;
                    color: #999 !important;
                    font-style: italic !important;
                    display: block !important;
                    opacity: 0.8 !important;
                    pointer-events: none !important;
                }
            `)
            .appendTo('head');
    }

    Object.entries(INLINE_FIELD_MAP).forEach(([selector, fieldKey]) => {
        jQuery(selector).each(function() {
            jQuery(this).attr('data-field-key', fieldKey);
            
            // Definisce il testo segnaposto corretto
            if (fieldKey === 'producer_name') {
                jQuery(this).attr('placeholder', 'put here name of producer if known and different from your company');
            } else if (fieldKey === 'producer_website') {
                jQuery(this).attr('placeholder', 'put the website of the producer');
            } else if (fieldKey === 'producer_story') {
                jQuery(this).attr('placeholder', 'put the story of the producer');
            } else if (fieldKey === 'environmental_and_biodiversity_impact') {
                jQuery(this).attr('placeholder', 'Enter environmental impact description');
            } else if (fieldKey === 'animal_welfare') {
                jQuery(this).attr('placeholder', 'Enter animal welfare details');
            } else if (fieldKey === 'social_impact') {
                jQuery(this).attr('placeholder', 'Enter social impact details');
            } else if (fieldKey === 'name') {
                jQuery(this).attr('placeholder', 'Enter dish name');
            } else if (fieldKey === 'description') {
                jQuery(this).attr('placeholder', 'Enter dish description');
            } else if (fieldKey === 'title') {
                jQuery(this).attr('placeholder', 'Enter dish title');
            } else if (fieldKey === 'co2') {
                jQuery(this).attr('placeholder', 'Enter CO2 impact in Kg');
            } else if (fieldKey === 'water_use') {
                jQuery(this).attr('placeholder', 'Enter water use in liters');
            } else if (fieldKey === 'land_use') {
                jQuery(this).attr('placeholder', 'Enter land use in m2');
            } else if (fieldKey === 'allergens') {
                jQuery(this).attr('placeholder', 'Enter allergens (comma-separated)');
            } else if (fieldKey === 'cookingTypes') {
                jQuery(this).attr('placeholder', 'Enter cooking types (comma-separated)');
            } else if (fieldKey === 'Ingredients') {
                jQuery(this).attr('placeholder', 'Enter ingredients');
            }

            if (window.inlineEditingEnabled) {
                jQuery(this).attr('contenteditable', 'true').attr('spellcheck', 'false').addClass('chefchain-inline-editable');
                
                // Rimuove il testo di default/placeholder rigido in modo che si attivi il segnaposto CSS :empty
                const text = jQuery(this).text().trim().toLowerCase();
                if (
                    text === 'enter dish name' ||
                    text === 'enter GS1/GTIN code' ||
                    text === 'enter GlobalGAP code' ||
                    text === 'enter dish description' ||
                    text === 'enter dish title' ||
                    text === 'enter producer name' ||
                    text === 'enter producer website' ||
                    text === 'enter producer story' ||
                    text === 'enter environmental impact' ||
                    text === 'enter animal welfare' ||
                    text === 'enter social impact' ||
                    text === 'enter ingredients' ||
                    text === 'enter allergens (comma-separated)' ||
                    text === '0' ||
                    text === '0.0' ||
                    text === '.'
                ) {
                    jQuery(this).text('');
                }
            } else {
                jQuery(this).removeAttr('contenteditable').removeClass('chefchain-inline-editable');
                
                // Se usciamo dall'editor ed è vuoto, mostriamo vuoto (sostituisci html con nothing)
                const text = jQuery(this).text().trim();
                if (text === '' || text === '.' || text === '0') {
                    jQuery(this).text('');
                }
            }
        });
    });

    if (window.inlineEditingEnabled) {
        if (!jQuery('.cc-edit-image-overlay').length) {
            // Creiamo l'overlay e un input file nascosto
            const $overlay = jQuery('<div class="cc-edit-image-overlay"><span>Change Image</span><input type="file" id="cc-image-input" accept="image/*" style="display:none;"></div>');
            jQuery('.dish_image').addClass('cc-image-edit-enabled').append($overlay);
        }
    } else {
        jQuery('.dish_image').removeClass('cc-image-edit-enabled').find('.cc-edit-image-overlay').remove();
    }
    

}
function isValidGGN(value) {
    return /^\d{13}$/.test(value.trim());
}


function isValidGTIN(value) {
    return /^\d{13}$/.test(value.trim());
}

function initInlineEditing() {
    jQuery(document).on('focus', '.chefchain-inline-editable', function() {
        const $el = jQuery(this);
        if (!$el.data('original-value')) $el.data('original-value', $el.text().trim());
        if ($el.hasClass('allergens')) showAllergenMenu($el);
        if ($el.hasClass('cookingTypes')) showCookingTypesMenu($el);
    });

    jQuery(document).on('blur', '.chefchain-inline-editable', function () {
        if (!window.inlineEditingEnabled) return;

        const el = jQuery(this);
        const key = el.attr('data-field-key');
        const isNumeric = NUMERIC_FIELDS.includes(key);

        let val = isNumeric ? extractPureNumber(el.text()) : el.text().trim();

        if (isNumeric) el.text(val);

        if (val === '' && (el.data('original-value') ?? '').toString().trim() === '') {
            delete window.pendingInlineChanges[key];
            el.removeClass('chefchain-inline-dirty');
            updateInlineToolbarState();
            return;
        }
        if (val === (el.data('original-value') ?? '').toString().trim()) {
            delete window.pendingInlineChanges[key];
            el.removeClass('chefchain-inline-dirty');
        } else {
            window.pendingInlineChanges[key] = val;
            el.addClass('chefchain-inline-dirty');
        }

        jQuery('#cc-allergen-suggestions').hide();
        updateInlineToolbarState();
    });

    // Trigger per l'input file al clic sull'overlay
jQuery(document).on('click', '.cc-edit-image-overlay', function(e) {
    if (e.target.id !== 'cc-image-input') {
        jQuery('#cc-image-input').click();
    }
});

// Gestione del file selezionato con COMPRESSIONE
jQuery(document).on('change', '#cc-image-input', function(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(event) {
        const img = new Image();
        img.onload = function() {
            // Prepariamo il Canvas per il ridimensionamento
            const canvas = document.createElement('canvas');
            const MAX_WIDTH = 1200; // Larghezza massima ottimale
            const MAX_HEIGHT = 1200;
            let width = img.width;
            let height = img.height;

            if (width > height) {
                if (width > MAX_WIDTH) { height *= MAX_WIDTH / width; width = MAX_WIDTH; }
            } else {
                if (height > MAX_HEIGHT) { width *= MAX_HEIGHT / height; height = MAX_HEIGHT; }
            }

            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);

            // Convertiamo in Base64 compresso (JPEG qualità 0.7)
            const compressedBase64 = canvas.toDataURL('image/jpeg', 0.7);
            
            // Aggiorna l'anteprima visiva (inserisce un img tag se non esiste, come in new-item)
            let $img = jQuery('.dish_image img');
            if (!$img.length) {
                jQuery('.dish_image').html('<img alt="dish" style="width:100%; height:auto; display:block;">');
                $img = jQuery('.dish_image img');
            }
            $img.attr('src', compressedBase64);
            
            // Aggiunge l'immagine compressa al pacchetto per la Blockchain
            window.pendingInlineChanges['image'] = compressedBase64;
            
            jQuery('.dish_image').addClass('chefchain-inline-dirty');
            updateInlineToolbarState();
            console.log('ChefChain: Immagine compressa e pronta per il salvataggio unico.');
        };
        img.src = event.target.result;
    };
    reader.readAsDataURL(file);
});


    // FIX ENTER: Gestione tasto invio dentro la funzione
    jQuery(document).on('keydown', '.chefchain-inline-editable', function(e) {
        if (!window.inlineEditingEnabled) return;
        // Permette l'andata a capo (comportamento nativo)
    });
}

async function saveAllInlineChanges(e) {
    if (e) {
        e.preventDefault();
        e.stopPropagation();
    }
    const itemId = dishJson?.itemId || dishJson?.id || '';
    const jwt = sessionStorage.getItem('jwt_auth');
    const changes = window.pendingInlineChanges;
    if (!itemId || !Object.keys(changes).length) return;

    if (changes.GS1 && !isValidGTIN(changes.GS1)) {
        showAjaxErrorModal(
            'Validation',
            'GS1/GTIN must be exactly 13 digits.'
        );
        return;
    }

    if (changes.GlobalGAP && !isValidGGN(changes.GlobalGAP)) {
        showAjaxErrorModal(
            'Validation',
            'GlobalG.A.P. Number must be exactly 13 digits.'
        );
        return;
    }
    setInlineStatus('Saving batch...');
    document.body.classList.add('chefchain-inline-busy');
    Object.keys(changes).forEach(k => jQuery(`[data-field-key="${k}"], .dish_image`).addClass('chefchain-inline-saving'));

    try {
        const response = await jQuery.ajax({
            url: CC_AJAX_URL, type: 'POST', dataType: 'json',
            headers: { 'X-JWT': jwt },
            data: { action: 'cc_save_dish_inline_field', itemid: itemId, changes: JSON.stringify(changes) }
        });
        if (response.success) {
            window.pendingInlineChanges = {};
            jQuery('.chefchain-inline-dirty').removeClass('chefchain-inline-dirty');
            setInlineStatus('Saved successfully!');

            try {
                disableInlineEditing(true);
            } catch (err) {
                console.error('disableInlineEditing failed:', err);
                window.inlineEditingEnabled = false;
                document.body.classList.remove('dish-editing');
            }

            if (itemId) {
                loadDishData(itemId);
            }
        } else {
            const errorMsg = response?.data?.message || response?.message || 'Save failed.';
            showAjaxErrorModal('Blockchain Error', errorMsg);
            setInlineStatus('Save failed', true);
        }
    } catch (xhr) {
        let errorMsg = 'An error occurred during save.';
        if (xhr.responseJSON) {
            errorMsg = xhr.responseJSON.data?.message || xhr.responseJSON.message || errorMsg;
        } else if (xhr.responseText) {
            try {
                const parsed = JSON.parse(xhr.responseText);
                errorMsg = parsed.data?.message || parsed.message || parsed.reason || errorMsg;
            } catch(e) {}
        }
        showAjaxErrorModal('Save Error', errorMsg);
        setInlineStatus('Error', true);
    } finally {
        jQuery('.chefchain-inline-saving').removeClass('chefchain-inline-saving');
        document.body.classList.remove('chefchain-inline-busy');
    }
}

function getAllergensFromUI() {
    if (allergenTagifyInstances && allergenTagifyInstances.length) {
        let allValues = [];
        allergenTagifyInstances.forEach(instance => {
            if (instance && instance.value) {
                const vals = instance.value.map(t => t.value);
                allValues = allValues.concat(vals);
            }
        });
        return [...new Set(allValues)];
    }
    const raw = jQuery('.allergens').text().trim();
    return raw ? raw.split(',').map(s => s.trim()).filter(s => s) : [];
}

function getCookingTypesFromUI() {
    if (cookingTypesTagifyInstances && cookingTypesTagifyInstances.length) {
        let allValues = [];
        cookingTypesTagifyInstances.forEach(instance => {
            if (instance && instance.value) {
                const vals = instance.value.map(t => t.value);
                allValues = allValues.concat(vals);
            }
        });
        return [...new Set(allValues)];
    }
    const raw = jQuery('.cookingTypes').text().trim();
    return raw ? raw.split(',').map(s => s.trim()).filter(s => s) : [];
}

async function createNewItem() {
    const jwt = sessionStorage.getItem('jwt_auth');
    if (!jwt) {
        alert('You must be logged in to create a dish.');
        return;
    }

    setInlineStatus('Creating dish...');
    document.body.classList.add('chefchain-inline-busy');

    const name = jQuery('.name').text().trim();
    const description = jQuery('.descr').text().trim();
    const title = jQuery('.title').text().trim();
    const producerName = jQuery('.producerName').text().trim();
    const producerWebsite = jQuery('.producerWebsite').text().trim();
    const producerStory = jQuery('.producerStory').text().trim();
    const address = jQuery('.producerAddress').text().trim();
    const co2 = jQuery('.co2').text().trim();
    const water_use = jQuery('.water_use').text().trim();
    const land_use = jQuery('.land_use').text().trim();
    
    const environmental_and_biodiversity_impact = jQuery('.ebdi').text().trim();
    const animal_welfare = jQuery('.aw').text().trim();
    const social_impact = jQuery('.si').text().trim();
    
    const allergensArr = getAllergensFromUI();
    const allergensJson = JSON.stringify(allergensArr);

    const cookingTypesArr = getCookingTypesFromUI();
    const cookingTypesJson = JSON.stringify(cookingTypesArr);

    const formData = new FormData();
    formData.append('action', 'create');
    formData.append('type', 'Dish');
    formData.append('blockchain', 'ChefChain');
    formData.append('name', name);
    formData.append('description', description);
    formData.append('title', title);
    formData.append('producerName', producerName);
    formData.append('producerWebsite', producerWebsite);
    formData.append('producerStory', producerStory);
    formData.append('address', address);
    formData.append('co2', co2);
    formData.append('water_use', water_use);
    formData.append('land_use', land_use);
    formData.append('environmental_and_biodiversity_impact', environmental_and_biodiversity_impact);
    formData.append('animal_welfare', animal_welfare);
    formData.append('social_impact', social_impact);
    formData.append('allergens', allergensJson);
    formData.append('cookingTypes', cookingTypesJson);

    const base64Image = window.pendingInlineChanges['image'] || '';
    if (base64Image) {
        formData.append('image_mode', 'upload');
        formData.append('image', base64Image);
        formData.append('image_changed', '1');
    } else {
        formData.append('image_mode', 'upload');
        formData.append('image_changed', '0');
    }

    try {
        const response = await jQuery.ajax({
            url: '/createItem.php',
            type: 'POST',
            headers: { 'X-JWT': jwt },
            data: formData,
            contentType: false,
            processData: false,
            dataType: 'json'
        });

        if (response && response.success) {
            setInlineStatus('Dish created successfully!');
            const msg = response.message?.message || response.message || '';
            const itemIdMatch = msg.match(/id:\s*([a-fA-F0-9-]+)/i) || msg.match(/([a-fA-F0-9-]{36})/);
            const itemId = itemIdMatch ? itemIdMatch[1] : '';
            
            if (itemId) {
                window.location.href = `/dish/${itemId}`;
            } else {
                alert('Dish created, but we couldn\'t extract the ID. Redirecting to home.');
                window.location.href = '/';
            }
        } else {
            const errorMsg = response?.data?.message || response?.message || 'Unknown creation error';
            showAjaxErrorModal('Creation Failed', errorMsg);
            setInlineStatus('Creation failed', true);
        }
    } catch (xhr) {
        let errorMsg = 'An error occurred during creation.';
        if (xhr.responseJSON) {
            errorMsg = xhr.responseJSON.data?.message || xhr.responseJSON.message || errorMsg;
        } else if (xhr.responseText) {
            try {
                const parsed = JSON.parse(xhr.responseText);
                errorMsg = parsed.data?.message || parsed.message || parsed.reason || errorMsg;
            } catch(e) {}
        }
        showAjaxErrorModal('Error', errorMsg);
        setInlineStatus('Error', true);
    } finally {
        document.body.classList.remove('chefchain-inline-busy');
    }
}

function cancelAllInlineChanges() {
    removeTagifyAllergens(false);
    removeTagifyOffchainIngredients(false);
    removeTagifyOnchainIngredients(false);

    Object.entries(INLINE_FIELD_MAP).forEach(([sel]) => {
        jQuery(sel).each(function() {
            const $el = jQuery(this);
            $el.text($el.data('original-value') || '').removeClass('chefchain-inline-dirty');
        });
    });
    if (dishJson) loadDishData(dishJson.itemId || dishJson.id);
    window.pendingInlineChanges = {};
    disableInlineEditing(true);
}

function setInlineStatus(m, e) {
    const s = document.querySelector('.cc-inline-status');
    if (s) { s.textContent = m; s.classList.toggle('is-error', !!e); }
}

// ============================================================
// ALLERGENS AUTOCOMPLETE LOGIC
// ============================================================
function loadAllergenSuggestions() {
    jQuery.post(CC_AJAX_URL, { action: 'cc_get_allergens_suggestions' }, function(resp) {
        if (resp.success) { allergenSuggestions = resp.data; }
    });
}

function showAllergenMenu($el) {
    const listId = 'cc-allergen-suggestions';
    let $list = jQuery('#' + listId);
    if (!$list.length) {
        $list = jQuery('<div id="' + listId + '" class="cc-autocomplete-menu"></div>').appendTo('body');
    }
    
    const offset = $el.offset();
    $list.css({ top: offset.top + $el.outerHeight(), left: offset.left, display: 'block' }).empty();
    
    allergenSuggestions.forEach(s => {
        jQuery('<div class="cc-suggestion-item">' + s + '</div>')
            .on('mousedown', function() {
                const current = $el.text().trim();
                const parts = current.split(',').map(p => p.trim()).filter(p => p);
                parts.push(s);
                const newVal = [...new Set(parts)].join(', ');
                $el.text(newVal).blur().focus();
                $list.hide();
            }).appendTo($list);
    });
}

// ============================================================
// ALLERGENS AUTOCOMPLETE LOGIC
// ============================================================
function loadCookingTypesSuggestions() {
    jQuery.post(CC_AJAX_URL, { action: 'cc_get_cooking_types_suggestions' }, function(resp) {
        if (resp.success) { cookingTypesSuggestions = resp.data; }
    });
}

function showCookingTypesMenu($el) {
    const listId = 'cc-cooking-types-suggestions';
    let $list = jQuery('#' + listId);
    if (!$list.length) {
        $list = jQuery('<div id="' + listId + '" class="cc-autocomplete-menu"></div>').appendTo('body');
    }
    
    const offset = $el.offset();
    $list.css({ top: offset.top + $el.outerHeight(), left: offset.left, display: 'block' }).empty();
    
    cookingTypesSuggestions.forEach(s => {
        jQuery('<div class="cc-suggestion-item">' + s + '</div>')
            .on('mousedown', function() {
                const current = $el.text().trim();
                const parts = current.split(',').map(p => p.trim()).filter(p => p);
                parts.push(s);
                const newVal = [...new Set(parts)].join(', ');
                $el.text(newVal).blur().focus();
                $list.hide();
            }).appendTo($list);
    });
}



// ============================================================
// SHOW CONTENT
// ============================================================
function showContent() {
    document.body.classList.remove('chefchain-loading');
    document.body.classList.add('chefchain-ready');
    
    // Rende visibile e ridimensiona la mappa correttamente una volta che il DOM è visibile
    setTimeout(function() {
        initMapActual();
        
        if (window.inlineEditingEnabled) {
            injectAddressWrapIfNeeded();
            initTagifyAllergens();
            initTagifyCookingTypes();
            initTagifyOnchainIngredients();
            initTagifyOffchainIngredients();
        }
        
        tryRenderMarker();
    }, 150);
}

// ============================================================
// URL PARSING
// ============================================================
function getDishFromURL() {
    const path = window.location.pathname.replace(/\/+$/, '');
    const match = path.match(/\/dish\/([^\/]+)/i);
    if (match && match[1]) {
        return decodeURIComponent(match[1]);
    }
    return null;
}

// ============================================================
// IMAGE & DATA HELPERS
// ============================================================
function getField(obj, key) {
    const value = obj?.additionalFields?.[key] ?? obj?.additionalFields?.producer?.[key] ?? 'No Data';
    return unescapeString(value);
}

function normalizeTimestampToDate(tstamp) {
    if (!tstamp) return new Date();
    const raw = Number(tstamp);
    if (Number.isNaN(raw)) return new Date();
    return new Date(raw < 1000000000000 ? raw * 1000 : raw);
}

function unescapeString(str) {
    if (typeof str !== 'string') return str;
    return str.replace(/\\\\/g, '\\').replace(/\\"/g, '"').replace(/\\'/g, "'").replace(/\\n/g, '\n').replace(/\\r/g, '\r').replace(/\\t/g, '\t');
}

function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m]));
}

/// changing image logic
async function resolveImage(imageField, itemId) {
    if (!imageField) return null;
    const tryOne = async (img) => {
        if (!img) return null;
        if (typeof img === "string") {
            const t = img.trim();
            if (!t) return null;
            if (t.startsWith("data:image") || /^https?:\/\//i.test(t))
                return t;
            return "data:image/png;base64," + t;
        }
        if (typeof img === "object" && img.source) {
            if (/^https?:\/\//i.test(img.source))
                return img.source;
            const key = img.source === "chefchain"
                ? itemId
                : img.source;
            const candidates =
                getChefchainImageCandidates(key, img.tstamp);
            for (const c of candidates) {
                const found = await new Promise(resolve => {
                    const i = new Image();
                    i.onload = () => resolve(c);
                    i.onerror = () => resolve(null);
                    i.src = c;
                });
                if (found)
                    return found;
            }
        }
        return null;
    };
    if (Array.isArray(imageField)) {
        for (const img of imageField) {
            const res = await tryOne(img);
            if (res)
                return res;
        }
        return null;
    }
    return tryOne(imageField);
}

async function resolveDishImage(item) {
    return resolveImage(
        item?.additionalFields?.image ?? item?.image,
        item?.itemId || item?.id
    );
}

// ============================================================
// IMPACT COMPARISON
// ============================================================
function buildComparison(value, type) {
    if (value === null || value === undefined || isNaN(parseFloat(value))) {
        return '';
    }
    const num = parseFloat(value);
    let icon = '', comparison = '';

    if (type === 'water') {
        if (num < 20) {
            const bottles = Math.round((num / 1.5) * 10) / 10;
            icon = '🍶';
            comparison = `≈ ${bottles}x 1.5L bottle${bottles !== 1 ? 's' : ''}`;
        } else if (num < 100) {
            const cycles = Math.round(num / 10);
            icon = '🍽️';
            comparison = `≈ ${cycles} dishwasher cycle${cycles !== 1 ? 's' : ''}`;
        } else {
            const baths = Math.round((num / 150) * 10) / 10;
            icon = '🛁';
            comparison = `≈ ${baths} full bathtub${baths !== 1 ? 's' : ''}`;
        }
    }

    if (type === 'co2') {
        if (num < 1) {
            const hours = Math.round(num * 100);
            icon = '📱';
            comparison = `≈ ${hours} hour${hours !== 1 ? 's' : ''} of smartphone charging`;
        } else if (num < 5) {
            const hours = Math.round(num * 20);
            icon = '💡';
            comparison = `≈ ${hours} hour${hours !== 1 ? 's' : ''} of LED light on`;
        } else {
            const km = Math.round(num / 0.12);
            icon = '🚗';
            comparison = `≈ ${km} km by car`;
        }
    }

    if (type === 'land') {
        if (num < 1) {
            icon = '🌱';
            comparison = `≈ ${Math.round(num * 100) / 100} m² (about the size of a desk)`;
        } else if (num < 10) {
            icon = '🛌';
            comparison = `≈ ${Math.round(num)} m² (about ${Math.round(num / 3)} double bed${Math.round(num / 3) !== 1 ? 's' : ''})`;
        } else if (num < 260) {
            icon = '🏠';
            comparison = `≈ ${Math.round(num)} m² (about the size of a small flat)`;
        } else {
            const courts = Math.round((num / 260) * 10) / 10;
            icon = '🎾';
            comparison = `≈ ${courts} tennis court${courts !== 1 ? 's' : ''} for a year`;
        }
    }

    return `<div class="impact-comparison">${icon} ${comparison}</div>`;
}

function updateEnvironmentalComparisons() {
    jQuery('.impact-comparison').remove();

    jQuery('.co2').each(function () {
        const el = jQuery(this);
        const text = el.text().trim();
        const val = parseFloat((text.match(/[\d.]+/) || ['0'])[0]);
        const compHtml = buildComparison(val, 'co2');
        if (compHtml) {
            const wrap = el.closest('.cc-numeric-field-wrap');
            (wrap.length ? wrap : el).after(compHtml);
        }
    });

    jQuery('.water_use').each(function () {
        const el = jQuery(this);
        const text = el.text().trim();
        const val = parseFloat((text.match(/[\d.]+/) || ['0'])[0]);
        const compHtml = buildComparison(val, 'water');
        if (compHtml) {
            const wrap = el.closest('.cc-numeric-field-wrap');
            (wrap.length ? wrap : el).after(compHtml);
        }
    });

    jQuery('.land_use').each(function () {
        const el = jQuery(this);
        const text = el.text().trim();
        const val = parseFloat((text.match(/[\d.]+/) || ['0'])[0]);
        const compHtml = buildComparison(val, 'land');
        if (compHtml) {
            const wrap = el.closest('.cc-numeric-field-wrap');
            (wrap.length ? wrap : el).after(compHtml);
        }
    });
}

// ============================================================
// LOAD PRODUCT DATA
// ============================================================
function loadDishData(id) {
    if (!id) {
        console.error('No dish ID found in URL');
        showContent();
        return;
    }

    jQuery.getJSON('/getItemsInfo.php?id=' + encodeURIComponent(id))
        .done(function(data) {
            // if data is not there or the 
            if (!data || data.error || (data.type !== 'Dish' && data.additionalFields?.type !== 'Dish' && data.type !== 'Recipe' && data.additionalFields?.type !== 'Recipe')) {
                showFriendlyMessage('No Item Found', 'The requested item is not a valid dish, or was not found in our database.');
                return;
            }
            
            dishJson = data;
            const af = data.additionalFields || {};
            const producer = af.producer || {};
            const ingredientsArray = Array.isArray(af.ingredients)
                ? af.ingredients
                : [];

            applyCorrectTemplate(af.company, function () {

                jQuery('.name').text(data.name || '').data('original-value', data.name || '');
                
                // if there is a value for GS1, use it; otherwise, use a default value and store an empty string as the original value
                // if there is, then add a website link to the GS1 class, the whole field needs to be empty
                jQuery('.GS1').empty().data('original-value', af.GS1 || '');
                if (af.GS1) {
                    jQuery('.GS1').html(`
                        <span class="tooltip-wrapper">
                            <a href="https://www.gs1.org/standards/id-keys/gtin"
                            target="_blank"
                            rel="noopener noreferrer">
                                ${escapeHtml(af.GS1)}
                            </a>

                            <span class="tooltip-text">
                                GS1
                            </span>
                        </span>
                    `)  
                } else {
                    jQuery('.GS1').text('');
                }
                // same for GlobalGAP, but with a different link
                jQuery('.GlobalGAP').empty().data('original-value', af.GlobalGAP || '');
                if (af.GlobalGAP) {
                    jQuery('.GlobalGAP').html(`
                        <span class="tooltip-wrapper">
                            <a href="https://globalgap.org/search/?s=` + encodeURIComponent(af.GlobalGAP) + `"
                            target="_blank"
                            rel="noopener noreferrer">
                                ${escapeHtml(af.GlobalGAP)}
                            </a>

                            <span class="tooltip-text">
                                GlobalGAP
                            </span>
                        </span>
                    `);
                } else {
                    jQuery('.GlobalGAP').text('');
                }
                jQuery('.descr').text(data.description || '').data('original-value', data.description || '');
                jQuery('.title').text(af.title || '').data('original-value', af.title || '');
                jQuery('.producerName').text(producer.name || '').data('original-value', producer.name || '');
            const websiteLabel = (producer.website || '').trim();
            let websiteUrl = websiteLabel;

            if (websiteUrl && !/^https?:\/\//i.test(websiteUrl)) {
                websiteUrl = 'https://' + websiteUrl;
            }

            jQuery('.producerWebsite').empty().data('original-value', websiteLabel);
            if (websiteLabel) {
                jQuery('<a>').attr({
                    href: websiteUrl,
                    target: '_blank',
                    rel: 'noopener noreferrer'
                }).text(websiteLabel).appendTo('.producerWebsite');
            }

            jQuery('.producerStory').text(producer.story || '').data('original-value', producer.story || '');

            // Popola i campi d'impatto mancanti
            const ebdiVal = af.environmental_and_biodiversity_impact ?? af.ebdi ?? '';
            jQuery('.ebdi').text(ebdiVal).data('original-value', ebdiVal);

            const awVal = af.animal_welfare ?? af.aw ?? '';
            jQuery('.aw').text(awVal).data('original-value', awVal);

            const siVal = af.social_impact ?? af.si ?? '';
            jQuery('.si').text(siVal).data('original-value', siVal);

            //Allergens: normalize to array for Tagify.
            const allergensArray = Array.isArray(af.allergens)
                ? af.allergens
                : (af.allergens
                    ? af.allergens.split(',').map(a => a.trim())
                    : []);

            renderAllergenPills(
                jQuery('.allergens'),
                allergensArray
            );

            jQuery('.allergens').data(
                'original-value',
                allergensArray.join(', ')
            );


            //Cooking Types: normalize to array for Tagify.
            const cookingTypesArray = Array.isArray(af.cookingTypes)
                ? af.cookingTypes
                : (af.cookingTypes
                    ? af.cookingTypes.split(',').map(a => a.trim())
                    : []);

            renderCookingTypePills(
                jQuery('.cookingTypes'),
                cookingTypesArray
            );

            jQuery('.cookingTypes').data(
                'original-value',
                cookingTypesArray.join(', ')
            );

            // Normalize
            const ingredientsArray = Array.isArray(af.ingredients)
                ? af.ingredients
                : [];

            // Split
            const onchainIngredients = [];
            const offchainIngredients = [];

            ingredientsArray.forEach(item => {

                if (typeof item === 'string') {

                    // Off-chain ingredient
                    offchainIngredients.push(item);

                } else if (item && typeof item === 'object') {

                    // On-chain ingredient
                    const id = Object.keys(item)[0];
                    const name = item[id];

                    onchainIngredients.push({
                        id,
                        value: name       // Tagify expects "value"
                    });
                }

            });

            const co2Val = af.co2?.value ?? af.co2 ?? '0';
            const waterVal = af.water_use?.value ?? af.water_use ?? '0';
            const landVal = af.land_use?.value ?? af.land_use ?? '0';

            const co2Unit = af.co2?.unit ?? 'kg';
            const waterUnit = af.water_use?.unit ?? 'L';
            const landUnit = af.land_use?.unit ?? 'm²';

            jQuery('.co2').text(co2Val).data('original-value', co2Val);
            jQuery('.water_use').text(waterVal).data('original-value', waterVal);
            jQuery('.land_use').text(landVal).data('original-value', landVal);

            // Pulisce unità e comparazioni esistenti per evitare duplicati
            jQuery('.impact-unit').remove();
            jQuery('.impact-comparison').remove();

            setupNumericFieldWithUnit('.co2', co2Val, co2Unit);
            setupNumericFieldWithUnit('.water_use', waterVal, waterUnit);
            setupNumericFieldWithUnit('.land_use', landVal, landUnit);


            updateEnvironmentalComparisons();

            const itemId = data.itemId || data.id || '';
            const itemIdShort = itemId.length > 12 ? itemId.substring(0, 12) + '…' : itemId;
            
            jQuery('.blockchainLink').html(`<a href="/item/?id=${encodeURIComponent(itemId)}" target="_blank">Raw info: ${escapeHtml(itemIdShort)}</a>`);
            jQuery('.blockchain-btn a').attr('href', '/item/?id=' + encodeURIComponent(itemId));

            // Caricamento Immagine
            resolveDishImage(data).then(src => {
                if (src) {
                    jQuery('.dishImage').html(`<img src="${src}" alt="dish" style="width:100%; height:auto; display:block;">`);
                } else {
                    jQuery('.dishImage').html('<div class="no-image">No image available</div>');
                }
            });

            checkDishOwnerPermission();
            applyInlineEditingPermissions();
            updateInlineToolbarState();
            });
        })
        .fail(function() {
            showFriendlyMessage('No Item Found', 'The requested item is not a valid dish dish, or was not found in our database.');
        });
}

function getField(obj, key) { return unescapeString(obj?.additionalFields?.[key] ?? obj?.additionalFields?.producer?.[key] ?? 'No Data'); }

// ============================================================
// ENV FIELD FORMATTER
// ============================================================
function formatEnvField(field, fallbackUnit) {
    if (!field) return 'No Data';
    if (field.value) {
        let out = field.value + ' ' + (field.unit || '');
        if (field.per) out += ' per ' + field.per;
        return out + ' ';
    }
    return field + ' ' + fallbackUnit;
}

// ============================================================
// GOOGLE MAPS
// ============================================================
function initMap() {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initMapActual);
    } else {
        initMapActual();
    }
}

function initMapActual() {
    if (window !== window.top) return;
    const isAdmin = jQuery('body').hasClass('is-admin-dev-mode');
    let mapCreated = false;

    // FIX: Incluso index 0 nel loop e inizializzazione array markersArray
    [0, 1, 2, 3].forEach(index => {
        const el = document.querySelector('#map' + index);
        if (!el) return;

        el.style.setProperty('display', 'block', 'important');
        el.style.setProperty('height', '450px', 'important');
        el.style.setProperty('min-height', '450px', 'important');

        maps[index] = new google.maps.Map(el, {
            center: { lat: 52.3676, lng: 4.9041 },
            zoom: 8,
            mapId: '8b740feb49cfa06646c62bce'
        });
        markersArray[index] = []; // Inizializzazione sicura per ogni mappa
        mapCreated = true;
    });

    if (mapCreated) {
        mapsInitialized = true;
        google.maps.importLibrary('marker').then(() => tryRenderMarker());
    }
}

function getCategoryIconUrl(data) {
    const folder = activeTemplate || 'default_template';
    const base = '/images/icons/' + folder + '/';
    const cat = data?.additionalFields?.ingredient;
    if (!cat) return base + 'Uncategorized.png';
    if (Array.isArray(cat)) {
        if (!cat.length) return base + 'Uncategorized.png';
        if (cat.length > 1) return base + 'Multiple.png';
        const name = String(cat[0]).trim();
        return name ? base + encodeURIComponent(name) + '.png' : base + 'Uncategorized.png';
    }
    const single = String(cat).trim();
    return single ? base + encodeURIComponent(single) + '.png' : base + 'Uncategorized.png';
}

function tryRenderMarker() {
    if (!mapsInitialized) return;

    // Set explicit size on map containers to prevent collapsed/grey areas
    [0, 1, 2, 3].forEach(index => {
        const el = document.querySelector('#map' + index);
        if (el) {
            el.style.setProperty('height', '450px', 'important');
            el.style.setProperty('min-height', '450px', 'important');
            el.style.setProperty('display', 'block', 'important');
        }
    });

    if (!dishJson) return;

    // Pulisce i marker esistenti prima del re-rendering
    markersArray.forEach((arr, i) => {
        arr.forEach(m => { m.map = null; });
        markersArray[i] = [];
    });
    renderSingleMarkerFromDishJson(dishJson);
}

function renderSingleMarkerFromDishJson(markerData) {
    const name = markerData?.name || '';
    const id = markerData?.id || markerData?.itemId || '';
    const description = markerData?.description || '';

    const lat = parseFloat(
        markerData?.additionalFields?.producer?.address?.latitude || 
        markerData?.additionalFields?.address?.latitude
    );
    const lng = parseFloat(
        markerData?.additionalFields?.producer?.address?.longitude || 
        markerData?.additionalFields?.address?.longitude
    );

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) { return; }

    const position = { lat, lng };
    const iconUrl = getCategoryIconUrl(markerData);

    maps.forEach((map, i) => {
        if (!map || !markersArray[i]) return;

        // Forza il ricalcolo delle dimensioni e centra la mappa
        google.maps.event.trigger(map, 'resize');

        map.setCenter(position);

        const img = Object.assign(document.createElement('img'), { src: iconUrl, alt: name || String(id) });
        img.style.cssText = 'width:40px;height:40px;cursor:pointer;';

        const infoWindow = new google.maps.InfoWindow({
            content: `<div><strong>${escapeHtml(unescapeString(name))}</strong>${description ? '<br>' + escapeHtml(unescapeString(description)) : ''}</div>`
        });

        let marker;
        try {
            marker = new google.maps.marker.AdvancedMarkerElement({
                position,
                map,
                title: name || String(id),
                content: img,
                gmpClickable: true
            });
            img.addEventListener('mouseenter', () => infoWindow.open(map, marker));
            img.addEventListener('mouseleave', () => infoWindow.close());
        } catch(e) {
            console.warn("AdvancedMarkerElement failed, falling back to standard Marker:", e);
            marker = new google.maps.Marker({
                position,
                map,
                title: name || String(id),
                icon: {
                    url: iconUrl,
                    scaledSize: new google.maps.Size(32, 32)
                }
            });
            marker.addListener('mouseover', () => infoWindow.open(map, marker));
            marker.addListener('mouseout', () => infoWindow.close());
        }

        markersArray[i].push(marker);
    });
}

// ============================================================
// STARTUP
// ============================================================
function isUserLoggedIn() {
    const token = sessionStorage.getItem('jwt_auth') || '';
    if (!token || isTokenExpired(token)) return false;
    return true;
}

function handleNewItemRoute(retryCount = 0) {
    if (!isUserLoggedIn()) {
        const isWpLogged = !!(typeof CCVARS === 'object' && CCVARS.isLogged);
        if (isWpLogged && retryCount < 10) {
            setTimeout(function() {
                handleNewItemRoute(retryCount + 1);
            }, 300);
            return;
        }
        showFriendlyMessage('No Item Found', 'You must be logged in to create a new dish dish. Please log in first.');
        return;
    }

    applyCorrectTemplate('producer_default');

    jQuery('.name').text('Enter Dish Name').data('original-value', '');
    jQuery('.descr').text('Enter Dish Description').data('original-value', '');
    jQuery('.title').text('Enter Dish Title').data('original-value', '');
    jQuery('.producerName').text('Enter Producer Name').data('original-value', '');
    jQuery('.producerWebsite').text('Enter Producer Website').data('original-value', '');
    jQuery('.producerStory').text('Enter Producer Story').data('original-value', '');
    
    jQuery('.ebdi').text('Enter Environmental Impact').data('original-value', '');
    jQuery('.aw').text('Enter Animal Welfare').data('original-value', '');
    jQuery('.si').text('Enter Social Impact').data('original-value', '');
    
    jQuery('.allergens').text('').data('original-value', '');
    jQuery('.cookingTypes').text('').data('original-value', '');
    
    jQuery('.co2').text('0').data('original-value', '0');
    jQuery('.water_use').text('0').data('original-value', '0');
    jQuery('.land_use').text('0').data('original-value', '0');

    jQuery('.blockchainLink').html('<span>New Digital Dish</span>');
    jQuery('.dish_image').html('<div class="no-image" style="padding: 40px; text-align: center; background: #fafafa; border: 2px dashed #ccc; cursor: pointer;">Click Change Image overlay to upload photo</div>');

    setupNewItemToolbar();
}

jQuery(function() {
    // Se l'utente non è loggato a livello WP, ripuliamo il JWT da sessionStorage per evitare token residui
    if (typeof CCVARS === 'object' && !CCVARS.isLogged) {
        sessionStorage.removeItem('jwt_auth');
    }

    initInlineEditing();

    const pid = getDishFromURL();
    if (pid) {
        if (pid === 'new-item') {
            handleNewItemRoute();
        } else {
            loadDishData(pid);
        }
    } else {
        showFriendlyMessage('No Dish Requested', 'Please specify a valid dish ID in the URL to view its digital dish details.');
    }
});

window.initMap = function() {
    if (typeof initMapActual === 'function') {
        initMapActual();
    }
};