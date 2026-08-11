// ============================================================
// GLOBAL STATE
// ============================================================

let maps = [];
let markersArray = [];
let activeInfoWindows = [];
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
    '.producerName': 'producer_name',
    '.producerWebsite': 'producer_website',
    '.producerStory': 'producer_story',
    '.producerAddress': 'producer_address',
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
    
    const tagify = e.detail.tagify;
    const val = e.detail.value;
    
    ingredientSearchTimeout = setTimeout(() => {
        searchIngredients(
            val,
            tagify
        );

    }, 300);
}
async function searchIngredients(term, tagify) {
    term = term.trim();
    tagify.__currentSearch = term;

    if (term.length < 3) {
        tagify.dropdown.hide();
        return;
    }

    const prefix = term.substring(0, 3).toLowerCase();

    // If we have cached results for this 3-letter prefix, use them immediately without making any API call!
    if (ingredientSearchCache[prefix]) {
        tagify.isLoading = false;
        tagify.settings.whitelist = ingredientSearchCache[prefix];
        tagify.dropdown.show(term);
        return;
    }

    if (ingredientSearchXHR) {
        ingredientSearchXHR.abort();
    }

    tagify.isLoading = true;
    tagify.loading(true);

    ingredientSearchXHR = jQuery.ajax({
        url: '/fetchItems.php',
        headers: {
            'X-JWT': sessionStorage.getItem('jwt_auth')
        },
        data: {
            search: prefix // Search the API for the 3-letter prefix to retrieve all matching items once
        },
        success(result) {
            if (tagify.__currentSearch !== term) {
                return;
            }

            const whitelist = result.map(item => {
                // Populate our global details cache for these products
                if (item && item.itemId) {
                    ingredientDetailsCache[item.itemId] = item;
                }

                const allergensSource = item.additionalFields?.allergens ?? [];
                const allergensText = Array.isArray(allergensSource) 
                    ? allergensSource.join(", ") 
                    : String(allergensSource);

                return {
                    value: item.name,
                    id: item.itemId,
                    category: item.additionalFields?.category?.join(", ") ?? "",
                    producer: item.additionalFields?.producer?.name ?? "",
                    address: item.additionalFields?.producer?.address?.address ?? "",
                    image: item.additionalFields?.image ?? null,
                    allergens: allergensText,
                    original: item
                };
            });

            // Cache the results under the 3-letter prefix
            ingredientSearchCache[prefix] = whitelist;

            tagify.isLoading = false;

            // Set the new whitelist results directly in Tagify
            tagify.settings.whitelist = whitelist;

            // Trigger standard Tagify dropdown refresh with the current search term
            tagify.dropdown.show(term);
        },
        complete() {
            tagify.isLoading = false;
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
    if (!companyName) {
        companyName = jQuery('#cc-company').val() || '';
    }
    const setDefaultTemplateState = () => {
        activeTemplate = 'default_template';
        ALL_TEMPLATE_CLASSES.forEach(t => document.body.classList.remove(t));
        document.body.classList.add('company-template-producer_default');
    };

    const isAdminPreview = document.body.classList.contains('is-admin-dev-mode') && window.location.pathname.includes('/wp-admin/');
    const isNewItem = getDishFromURL() === 'new-dish' || getDishFromURL() === 'new-item';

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

function injectDishStyles() {
    if (jQuery('#tagify-overrides').length) return;
    jQuery('<style id="tagify-overrides">')
        .html(`

        `)
        .appendTo('head');
}

function loadTagifyLibrary(callback) {
    injectDishStyles();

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
// ============================================================
// INGREDIENTS SYNCHRONIZATION AND RENDERING (MASTER LOGIC)
// ============================================================

const ingredientImageCache = {};
const ingredientDetailsCache = {};

/**
 * Synchronous wrapper around asynchronous image resolution.
 * Returns a cached URL immediately if resolved, otherwise triggers the resolution in the background
 * and updates any images in the DOM matching the item ID once the promise resolves.
 */
function resolveAndSetIngredientImages(itemId, imageField) {
    if (!itemId) return '/images/no-image.png';
    
    if (ingredientImageCache[itemId]) {
        const src = ingredientImageCache[itemId];
        // Ensure DOM images are updated to the resolved value immediately
        jQuery(`img[data-item-id="${itemId}"]`).attr('src', src);
        return src;
    }
    
    // Set a temporary fallback
    const fallback = '/images/no-image.png';
    
    // Asynchronously resolve the blockchain image
    resolveImage(imageField, itemId).then(src => {
        const finalSrc = src || fallback;
        ingredientImageCache[itemId] = finalSrc;
        jQuery(`img[data-item-id="${itemId}"]`).attr('src', finalSrc);
    });
    
    return fallback;
}

/**
 * Enables standard HTML5 drag-and-drop reordering inside a Tagify scope.
 * Updates Tagify's internal value array and triggers a 'change' event to sync.
 */
function makeTagifyReorderable(tagifyInstance) {
    const container = tagifyInstance.DOM.scope;
    
    container.addEventListener('dragstart', function(e) {
        const tag = e.target.closest('tag');
        if (!tag) return;
        tagifyInstance.draggedTag = tag;
        e.dataTransfer.setData('text/plain', ''); // Required for Firefox to work
    });
    
    container.addEventListener('dragover', function(e) {
        e.preventDefault();
        const tag = e.target.closest('tag');
        if (!tag || tag === tagifyInstance.draggedTag) return;
        
        const rect = tag.getBoundingClientRect();
        const next = (e.clientY - rect.top) / (rect.bottom - rect.top) > 0.5;
        container.insertBefore(tagifyInstance.draggedTag, next ? tag.nextSibling : tag);
    });
    
    container.addEventListener('dragend', function(e) {
        if (!tagifyInstance.draggedTag) return;
        tagifyInstance.draggedTag = null;
        
        // Sync Tagify's internal value array with the actual DOM tag ordering
        tagifyInstance.updateValueByDOMTags();
        
        // Directly trigger the pending fields calculation to register and count the change
        updateIngredientsPendingField();
    });
}

/**
 * Computes the unified merged list of onchain and offchain ingredients.
 * Onchain ingredients are structured as objects { id: value } while offchain ingredients are strings.
 */
function getMergedIngredients() {
    let onchain = [];
    const onchainInstance = onchainIngredientTagifyInstances[0];
    
    if (onchainInstance && onchainInstance.value) {
        // Retrieve current tags from Tagify instance in edit mode
        onchain = onchainInstance.value.map(tag => ({
            id: tag.id,
            value: tag.value,
            image: tag.image || null
        }));
    } else {
        // Fall back to original data attribute if not currently editing
        const raw = jQuery('.onchainIngredients').data('original-value');
        if (raw) {
            try {
                onchain = typeof raw === 'string' ? JSON.parse(raw) : raw;
            } catch(e) {
                onchain = [];
            }
        }
    }

    let offchain = [];
    const offchainInstance = offchainIngredientTagifyInstances[0];
    
    if (offchainInstance && offchainInstance.value) {
        // Retrieve current tags from Tagify instance in edit mode
        offchain = offchainInstance.value.map(tag => tag.value);
    } else {
        // Fall back to original data attribute or DOM text if not currently editing
        const raw = jQuery('.offchainIngredients').data('original-value');
        if (raw) {
            offchain = typeof raw === 'string' ? raw.split(',').map(s => s.trim()).filter(Boolean) : raw;
        } else {
            const textVal = jQuery('.offchainIngredients').text().trim();
            if (textVal && textVal.toLowerCase() !== 'no data' && textVal.toLowerCase() !== 'no offchain ingredients') {
                offchain = textVal.split(',').map(s => s.trim()).filter(Boolean);
            }
        }
    }

    const merged = [];
    
    // 1. Add On-chain ingredients (encoded as { id: name })
    onchain.forEach(ing => {
        if (ing.id && ing.value) {
            const obj = {};
            obj[ing.id] = ing.value;
            merged.push(obj);
        }
    });

    // 2. Add Off-chain ingredients (encoded as raw strings)
    offchain.forEach(ing => {
        if (typeof ing === 'string' && ing.trim()) {
            merged.push(ing.trim());
        }
    });

    return merged;
}

/**
 * Triggers on any ingredient (onchain or offchain) modification.
 * Re-merges the inputs and marks the single "ingredients" blockchain field as dirty.
 */
function updateIngredientsPendingField() {
    const currentMerged = getMergedIngredients();
    
    // Read the baseline from the loaded dish JSON
    let originalMerged = [];
    if (dishJson && dishJson.additionalFields && dishJson.additionalFields.ingredients) {
        originalMerged = Array.isArray(dishJson.additionalFields.ingredients) 
            ? dishJson.additionalFields.ingredients 
            : [];
    }

    const currentStr = JSON.stringify(currentMerged);
    const originalStr = JSON.stringify(originalMerged);

    const onchainEl = jQuery('.onchainIngredients');
    const offchainEl = jQuery('.offchainIngredients');

    if (currentStr === originalStr) {
        delete window.pendingInlineChanges["ingredients"];
        onchainEl.removeClass('chefchain-inline-dirty');
        offchainEl.removeClass('chefchain-inline-dirty');
    } else {
        window.pendingInlineChanges["ingredients"] = currentStr;
        
        // Highlight both elements as edited since they share a single blockchain payload
        if (window.inlineEditingEnabled) {
            onchainEl.addClass('chefchain-inline-dirty');
            offchainEl.addClass('chefchain-inline-dirty');
        }
    }

    updateInlineToolbarState();
}

//== Onchain ingredients
let onchainIngredientTagifyInstances = [];

function initTagifyOnchainIngredients() {
    // Avoid double-initialization in concurrent async operations
    if (jQuery('.cc-tagify-onchain-ingredients-wrap').length) {
        return;
    }
    // Clean up any old instances
    onchainIngredientTagifyInstances.forEach(instance => {
        try { instance.destroy(); } catch(e) {}
    });
    onchainIngredientTagifyInstances = [];
    jQuery('.cc-tagify-onchain-ingredients-wrap').remove();

    loadTagifyLibrary(function() {
        jQuery('.onchainIngredients').each(function() {
            const $ingredientsEl = jQuery(this);
            
            // Read initial tags from saved original-value data attribute
            let rawVal = $ingredientsEl.data('original-value');
            let initialTags = [];
            if (rawVal) {
                if (typeof rawVal === 'string') {
                    try {
                        initialTags = JSON.parse(rawVal);
                    } catch(e) {
                        initialTags = rawVal.split(',').map(s => s.trim()).filter(s => s);
                    }
                } else if (Array.isArray(rawVal)) {
                    initialTags = rawVal;
                }
            }

            $ingredientsEl.hide();

            const $wrap = jQuery('<div class="cc-tagify-onchain-ingredients-wrap" style="width: 100%; margin-top: 5px;"></div>');
            const $input = jQuery('<input class="cc-tagify-onchain-ingredients" style="width:100%;" placeholder="Search & add onchain ingredients...">');
            
            // Feed full structured objects to Tagify to preserve ID and images
            if (Array.isArray(initialTags)) {
                $input.val(JSON.stringify(initialTags));
            } else {
                $input.val(initialTags);
            }
            
            $wrap.append($input);
            $ingredientsEl.after($wrap);

            setupTagifyOnchainIngredients($input[0], $ingredientsEl, initialTags);
        });
    });
}

function setupTagifyOnchainIngredients(inputEl, $ingredientsEl, initialTags) {
    const instance = new Tagify(inputEl, {
        whitelist: Array.isArray(initialTags) ? initialTags : [],
        backspace: 'edit',
        maxTags: 15,
        enforceWhitelist: true, // Only allow whitelisted items
        skipInvalid: true,      // Do not even temporarily show invalid tags
        dropdown: { 
            enabled: 3, // Enable dropdown only when 3 or more characters are typed
            position: 'all',
            maxItems: 15,
            classname: 'cc-ingredients-dropdown'
        },
        templates: {
            dropdownItemNoMatch(data) {
                if (this.isLoading) {
                    return `
                        <div class="${this.settings.classNames.dropdownItem}" style="padding: 10px; color: #888; font-style: italic;">
                            🔍 Searching for ingredients...
                        </div>
                    `;
                }
                return `
                    <div class="${this.settings.classNames.dropdownItem}" style="padding: 10px; color: #888;">
                        No ingredient found for
                        <strong>${escapeHtml(data.value)}</strong>
                    </div>
                `;
            },
            dropdownItem(tagData) {
                const folder = activeTemplate || 'default_template';

                const categories = tagData.category
                    ? tagData.category.split(',').map(c => c.trim()).filter(Boolean)
                    : ['Uncategorized'];

                let catImgs = '';

                categories.forEach(category => {
                    catImgs += `
                        <img
                            src="/images/icons/${folder}/${encodeURIComponent(category)}.png"
                            alt="${category}"
                            name="${category}"
                            class="cc-dropdown-category-icon"
                            style="width:36px;height:36px;object-fit:contain;"
                            onerror="this.onerror=null; this.src='/images/icons/${folder}/Uncategorized.png';"
                        >
                    `;
                });

                // Correctly merges selection classes, avoiding browser duplicate-attribute drops
                return `
                <div ${this.getAttributes(tagData)}
                    class="${this.settings.classNames.dropdownItem} cc-ingredient-card"
                    tabindex="0"
                    role="option">
                    <img src="${resolveAndSetIngredientImages(tagData.id, tagData.image)}" data-item-id="${tagData.id || ''}" class="cc-ingredient-image">
                    <div class="cc-ingredient-info">
                        <div class="cc-ingredient-name">
                            ${escapeHtml(tagData.value)}
                        </div>
                        ${tagData.allergens ? `
                        <div class="cc-dropdown-allergens" style="font-size: 11px; color: #e53e3e; font-weight: 500; margin: 2px 0;">
                            ⚠️ Allergens: ${escapeHtml(tagData.allergens)}
                        </div>
                        ` : ''}
                        <div class="cc-ingredient-producer">
                            ${escapeHtml(tagData.producer || '')}
                        </div>
                        <div class="cc-ingredient-address">
                            ${escapeHtml(tagData.address || '')}
                        </div>
                    </div>
                    <div class="cc-categories">
                        ${catImgs}
                    </div>
                </div>`;
            },
            tag(tagData) {
                // Render custom tag with icon format next to name and support for dragging
                return `
                    <tag title="${escapeHtml(tagData.value)}"
                         contenteditable='false'
                         spellcheck='false'
                         tabIndex="-1"
                         class="${this.settings.classNames.tag} ${tagData.class ? tagData.class : ""}"
                         draggable="true"
                         ${this.getAttributes(tagData)}>
                        <x title='' class='tagify__tag__removeBtn' role='button' aria-label='remove tag'></x>
                        <div class="cc-tag-content" style="display: flex; align-items: center; gap: 6px;">
                            <img src="${resolveAndSetIngredientImages(tagData.id, tagData.image)}" data-item-id="${tagData.id || ''}" class="cc-tag-icon">
                            <span class='tagify__tag-text'>${escapeHtml(tagData.value)}</span>
                        </div>
                    </tag>
                `;
            }
        }
    });
    
    instance.on('input', onIngredientSearch);
    
    instance.on('change', function(e) {
        updateIngredientsPendingField();
    });

    // Ensure that if the user clicks away, any unfinished typed text is completely deleted
    instance.on('blur', function(e) {
        if (instance.DOM.input) {
            instance.DOM.input.textContent = '';
        }
    });

    // Ensure that if the user types something invalid (not on the whitelist) and presses enter/tab/comma, it gets discarded immediately
    instance.on('invalid', function(e) {
        if (instance.DOM.input) {
            instance.DOM.input.textContent = '';
        }
    });

    // Automatically add associated product allergens when an onchain product is added
    instance.on('add', function(e) {
        const addedItem = e.detail.data;
        const itemAllergens = addedItem.original?.additionalFields?.allergens;
        
        let allergensToAdd = [];
        if (Array.isArray(itemAllergens)) {
            allergensToAdd = itemAllergens;
        } else if (typeof itemAllergens === 'string') {
            allergensToAdd = itemAllergens.split(',').map(a => a.trim()).filter(Boolean);
        }
        
        if (allergensToAdd.length) {
            const allergenInstance = allergenTagifyInstances[0];
            if (allergenInstance) {
                const currentAllergens = allergenInstance.value.map(t => t.value.toLowerCase().trim());
                const newAllergens = [];
                allergensToAdd.forEach(allergen => {
                    const cleanAllergen = allergen.trim();
                    if (cleanAllergen && !currentAllergens.includes(cleanAllergen.toLowerCase())) {
                        newAllergens.push(cleanAllergen);
                    }
                });
                
                if (newAllergens.length) {
                    allergenInstance.addTags(newAllergens);
                    console.log(`Automatically added allergens from onchain ingredient:`, newAllergens);
                }
            }
        }
    });

    // Ask to remove associated allergens when an onchain product is removed
    instance.on('remove', function(e) {
        const removedItem = e.detail.data;
        const itemId = removedItem.id;
        
        // Lookup in the tag's original payload or fallback to our details cache
        const originalItem = removedItem.original || ingredientDetailsCache[itemId];
        const itemAllergens = originalItem?.additionalFields?.allergens;
        
        let allergensToRemove = [];
        if (Array.isArray(itemAllergens)) {
            allergensToRemove = itemAllergens;
        } else if (typeof itemAllergens === 'string') {
            allergensToRemove = itemAllergens.split(',').map(a => a.trim()).filter(Boolean);
        }
        
        if (allergensToRemove.length) {
            const allergenInstance = allergenTagifyInstances[0];
            if (allergenInstance) {
                const currentTags = allergenInstance.value.map(t => t.value);
                const matchedAllergens = allergensToRemove.filter(allergen => 
                    currentTags.some(t => t.toLowerCase().trim() === allergen.toLowerCase().trim())
                );
                
                if (matchedAllergens.length) {
                    const msg = `The removed product "${removedItem.value}" is associated with the following allergens:\n- ${matchedAllergens.join('\n- ')}\n\nWould you like to remove these allergens from the dish's allergen list as well?`;
                    if (confirm(msg)) {
                        matchedAllergens.forEach(allergen => {
                            const foundTag = allergenInstance.value.find(t => t.value.toLowerCase().trim() === allergen.toLowerCase().trim());
                            if (foundTag) {
                                allergenInstance.removeTags(foundTag.value);
                            }
                        });
                        console.log(`Automatically removed allergens:`, matchedAllergens);
                    }
                }
            }
        }
    });

    onchainIngredientTagifyInstances.push(instance);
    
    // Enable HTML5 drag-and-drop reordering on this instance
    makeTagifyReorderable(instance);
}

/**
 * Renders onchain ingredients in View Mode as beautiful grid tiles with loaded images & details.
 */
function renderOnchainIngredientsTiles($el, onchainIngredients) {
    if (!onchainIngredients || !onchainIngredients.length) {
        $el.html('<span class="cc-no-data" style="color: #999; font-style: italic;">No onchain ingredients</span>');
        return;
    }

    const $container = jQuery('<div class="cc-onchain-tiles-container"></div>');
    $el.html($container);

    onchainIngredients.forEach(ing => {
        const itemId = ing.id;
        const $tile = jQuery(`
            <div class="cc-onchain-tile" data-item-id="${itemId}">
                <img src="/images/no-image.png" data-item-id="${itemId}" class="cc-onchain-tile-image">
                <div class="cc-onchain-tile-info">
                    <div class="cc-onchain-tile-name">${escapeHtml(ing.value)}</div>
                    <div class="cc-onchain-tile-details">
                        <div class="cc-tile-producer"><strong>Producer:</strong> <span class="producer-val">Loading...</span></div>
                        <div class="cc-tile-desc" style="color: #bbb; font-style: italic;">Loading details...</div>
                        <div class="cc-tile-categories"></div>
                        <div class="cc-tile-allergens"></div>
                    </div>
                </div>
            </div>
        `);
        $container.append($tile);

        // Fetch detailed profile for this ingredient to complete tile presentation
        jQuery.getJSON('/getItemsInfo.php?id=' + encodeURIComponent(itemId))
            .done(function(data) {
                if (data && !data.error) {
                    ingredientDetailsCache[itemId] = data; // Cache the full product details
                    tryRenderMarker();
                    const af = data.additionalFields || {};
                    
                    // 1. Producer Name (if non existent, default to company name)
                    const producerName = af.producer?.name || data.producer?.name || af.company || data.company || 'Unknown Producer';
                    $tile.find('.cc-tile-producer .producer-val').text(producerName);
                    
                    // 2. Ingredient Description (just the first 200 characters)
                    let descText = data.description || '';
                    if (descText.trim() === '') {
                        descText = 'No description available.';
                    } else if (descText.length > 200) {
                        descText = descText.substring(0, 200) + '...';
                    }
                    $tile.find('.cc-tile-desc').text(descText).css({ 'color': '', 'font-style': '' });
                    
                    // 3. Categories list (rendered as icons with title tooltip and error fallback)
                    let categories = [];
                    const catSource = af.ingredient || af.category || data.category || [];
                    if (Array.isArray(catSource)) {
                        categories = catSource;
                    } else if (typeof catSource === 'string') {
                        categories = catSource.split(',').map(c => c.trim()).filter(Boolean);
                    }
                    
                    const $catContainer = $tile.find('.cc-tile-categories');
                    $catContainer.empty();
                    
                    const folder = activeTemplate || 'default_template';
                    categories.forEach(cat => {
                        const iconUrl = `/images/icons/${folder}/${encodeURIComponent(cat)}.png`;
                        const $icon = jQuery('<img>', {
                            src: iconUrl,
                            title: cat,
                            class: 'cc-tile-category-icon',
                            alt: cat
                        });
                        $icon.on('error', function() {
                            jQuery(this).attr('src', `/images/icons/${folder}/Uncategorized.png`);
                        });
                        $catContainer.append($icon);
                    });
                    
                    // 4. Allergens list
                    let allergens = [];
                    const allergensSource = af.allergens || data.allergens || [];
                    if (Array.isArray(allergensSource)) {
                        allergens = allergensSource;
                    } else if (typeof allergensSource === 'string') {
                        allergens = allergensSource.split(',').map(a => a.trim()).filter(Boolean);
                    }
                    
                    const $allergensContainer = $tile.find('.cc-tile-allergens');
                    if (allergens.length) {
                        $allergensContainer.html(`<strong>Allergens:</strong> ${allergens.map(escapeHtml).join(', ')}`);
                    } else {
                        $allergensContainer.html('<strong>Allergens:</strong> None');
                    }
                    
                    // 5. Image Resolution
                    resolveAndSetIngredientImages(itemId, af.image);
                } else {
                    $tile.find('.cc-tile-producer .producer-val').text('On-chain Item');
                    $tile.find('.cc-tile-desc').text('No details available.').css({ 'color': '', 'font-style': '' });
                    $tile.find('.cc-tile-allergens').text('');
                }
            })
            .fail(function() {
                $tile.find('.cc-tile-producer .producer-val').text('On-chain Item');
                $tile.find('.cc-tile-desc').text('Failed to load details.').css({ 'color': '', 'font-style': '' });
                $tile.find('.cc-tile-allergens').text('');
            });
    });
}

function removeTagifyOnchainIngredients(applyChanges = false) {
    jQuery('.onchainIngredients').each(function(index) {
        const $ingredientsEl = jQuery(this);
        const instance = onchainIngredientTagifyInstances[index];
        if (instance) {
            if (applyChanges) {
                const currentTags = instance.value.map(t => ({
                    id: t.id,
                    value: t.value,
                    image: t.image || null
                }));

                renderOnchainIngredientsTiles($ingredientsEl, currentTags);

                // Keep the original value for next edit
                $ingredientsEl.data('original-value', JSON.stringify(currentTags));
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
    // FIXED BUG: Check our own wrapper rather than the onchain one!
    if (jQuery('.cc-tagify-offchain-ingredients-wrap').length) {
        return;
    }
    // Clean up any old instances
    offchainIngredientTagifyInstances.forEach(instance => {
        try { instance.destroy(); } catch(e) {}
    });
    offchainIngredientTagifyInstances = [];
    jQuery('.cc-tagify-offchain-ingredients-wrap').remove();

    loadTagifyLibrary(function() {
        jQuery('.offchainIngredients').each(function() {
            const $offchainIngredientsEl = jQuery(this);
            
            // Read initial value safely, ignoring any static "No Data" strings
            let rawVal = $offchainIngredientsEl.data('original-value');
            let initialTags = [];
            if (rawVal) {
                if (typeof rawVal === 'string') {
                    initialTags = rawVal.split(',').map(s => s.trim()).filter(s => s);
                } else if (Array.isArray(rawVal)) {
                    initialTags = rawVal;
                }
            } else {
                const textVal = $offchainIngredientsEl.text().trim();
                if (textVal && textVal.toLowerCase() !== 'no data' && textVal.toLowerCase() !== 'no offchain ingredients') {
                    initialTags = textVal.split(',').map(s => s.trim()).filter(s => s);
                }
            }

            $offchainIngredientsEl.hide();

            const $wrap = jQuery('<div class="cc-tagify-offchain-ingredients-wrap" style="width: 100%; margin-top: 5px;"></div>');
            const $input = jQuery('<input class="cc-tagify-offchain-ingredients" style="width:100%;" placeholder="Add offchain ingredients...">').val(initialTags.join(', '));
            $wrap.append($input);
            $offchainIngredientsEl.after($wrap);

            setupTagifyOffchainIngredients($input[0], $offchainIngredientsEl);
        });
    });
}

function setupTagifyOffchainIngredients(inputEl, $offchainIngredientsEl) {
    const instance = new Tagify(inputEl, {
        whitelist: offchainIngredientsSuggestions,
        backspace: 'edit',
        maxTags: 25,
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
        updateIngredientsPendingField();
    });

    offchainIngredientTagifyInstances.push(instance);
}

function renderOffchainIngredientsPills($el, offchainIngredients) {
    if (!offchainIngredients || !offchainIngredients.length) {
        $el.html('<span class="cc-no-data" style="color: #999; font-style: italic;">No offchain ingredients</span>');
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
    jQuery('.cc-tagify-offchain-ingredients-wrap').remove();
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
    
    const isNewItem = window.location.pathname.includes('/new-dish') || window.location.pathname.includes('/new-item');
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
    removeTagifyCookingTypes(true);
    removeTagifyOnchainIngredients(true);
    removeTagifyOffchainIngredients(true);
    updateEnvironmentalComparisons();
    applyInlineEditingPermissions();
    updateInlineToolbarState();
}

function renderNutritionalTable(container, data, isEditing) {
    if (!container || !container.length) return;
    container.empty();

    const fields = [
        { key: 'kcal', label: 'Calories', unit: 'kcal', placeholder: '0' },
        { key: 'fat', label: 'Fat', unit: 'g', placeholder: '0' },
        { key: 'saturated_fat', label: '... of which saturated', unit: 'g', placeholder: '0' },
        { key: 'carbohydrates', label: 'Carbohydrates', unit: 'g', placeholder: '0' },
        { key: 'sugars', label: '... of which sugars', unit: 'g', placeholder: '0' },
        { key: 'fiber', label: 'Fiber', unit: 'g', placeholder: '0' },
        { key: 'protein', label: 'Protein', unit: 'g', placeholder: '0' },
        { key: 'salt', label: 'Salt', unit: 'g', placeholder: '0' }
    ];

    let hasData = false;
    const parsedData = {};
    
    let rawObj = {};
    if (Array.isArray(data)) {
        data.forEach(item => {
            if (item && typeof item === 'object') {
                Object.entries(item).forEach(([k, v]) => {
                    rawObj[k] = v;
                });
            }
        });
    } else if (data && typeof data === 'object') {
        rawObj = data;
    }

    fields.forEach(f => {
        let val = rawObj[f.key];
        if (val !== undefined && val !== null && val !== '') {
            const num = parseFloat(String(val).replace(',', '.'));
            if (!isNaN(num)) {
                parsedData[f.key] = num;
                if (num > 0) hasData = true;
            }
        }
    });

    if (!hasData && !isEditing) {
        container.hide();
        return;
    }

    container.show();

    if (!jQuery('#cc-nutritional-styles').length) {
        jQuery('<style id="cc-nutritional-styles">')
            .html(`
                .cc-nutritional-title {
                    font-size: 20px;
                    font-weight: 700;
                    margin-bottom: 15px;
                    color: #333;
                    font-family: sans-serif;
                }
                .cc-nutritional-table-wrap {
                    width: 100%;
                    overflow-x: auto;
                    margin-bottom: 20px;
                }
                .cc-nutritional-table {
                    width: 100%;
                    border-collapse: collapse;
                    font-family: sans-serif;
                    background: #fff;
                    border: 1px solid #eee;
                    border-radius: 8px;
                    overflow: hidden;
                }
                .cc-nutritional-table th, .cc-nutritional-table td {
                    padding: 12px 15px;
                    text-align: center;
                    border: 1px solid #eee;
                }
                .cc-nutritional-table th {
                    background: #fcfcfc;
                    color: #555;
                    font-weight: 600;
                    font-size: 14px;
                }
                .cc-nutritional-table td {
                    color: #333;
                    font-size: 15px;
                    font-weight: 500;
                }
                .cc-nutr-editable {
                    display: inline-block;
                    min-width: 30px;
                    text-align: right;
                    outline: none;
                    background: #fffdf5;
                    border-bottom: 1px dashed #ccc;
                    padding: 0 4px;
                    font-weight: 600;
                }
                .cc-nutr-editable:focus {
                    background: #fff9e6;
                    border-bottom: 1px solid #ffcc00;
                }
                .cc-nutr-editable:empty::before {
                    content: attr(placeholder);
                    color: #bbb;
                    font-style: italic;
                }
                .cc-nutr-unit {
                    color: #888;
                    font-weight: normal;
                    margin-left: 2px;
                    font-size: 13px;
                }
            `)
            .appendTo('head');
    }

    const titleHtml = `<div class="cc-nutritional-title">Nutritional Information <span style="font-size:13px; font-weight:normal; color:#888;">(per portion)</span></div>`;
    
    let tableHtml = `
        <div class="cc-nutritional-table-wrap">
            <table class="cc-nutritional-table">
                <thead>
                    <tr>
                        ${fields.map(f => `<th>${escapeHtml(f.label)}</th>`).join('')}
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        ${fields.map(f => {
                            const val = parsedData[f.key] !== undefined ? parsedData[f.key] : '';
                            if (isEditing) {
                                return `<td>
                                    <span class="cc-nutr-editable chefchain-inline-editable" contenteditable="true" data-nutrient="${f.key}" placeholder="${f.placeholder}">${val}</span><span class="cc-nutr-unit"> ${f.unit}</span>
                                </td>`;
                            } else {
                                return `<td>
                                    <span>${val}</span><span class="cc-nutr-unit"> ${f.unit}</span>
                                </td>`;
                            }
                        }).join('')}
                    </tr>
                </tbody>
            </table>
        </div>
    `;

    container.html(titleHtml + tableHtml);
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
            jQuery('.dishImage, .dish_image').addClass('cc-image-edit-enabled').append($overlay);
        }
    } else {
        jQuery('.dishImage, .dish_image').removeClass('cc-image-edit-enabled').find('.cc-edit-image-overlay').remove();
    }
    
    // Render horizontal nutritional information table inside container .nutrInfo
    const nutritionalInfo = dishJson?.additionalFields?.nutritionalInfo || {};
    renderNutritionalTable(jQuery('.nutrInfo'), nutritionalInfo, window.inlineEditingEnabled);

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

    // Keypress filter to restrict nutritional cells to numbers and decimals/commas
    jQuery(document).on('keypress', '.cc-nutr-editable', function(e) {
        const c = String.fromCharCode(e.which);
        if (!/[0-9.,]/.test(c)) {
            e.preventDefault();
        }
    });

    // Paste filter to ensure only numbers and decimals are pasted into nutritional cells
    jQuery(document).on('paste', '.cc-nutr-editable', function(e) {
        e.preventDefault();
        const text = (e.originalEvent || e).clipboardData.getData('text');
        document.execCommand(
            'insertText',
            false,
            text.replace(/[^0-9.,]/g, '')
        );
    });

    // Blur handler on nutritional cells to compute current values, dirty check and queue changes
    jQuery(document).on('blur', '.cc-nutr-editable', function () {
        if (!window.inlineEditingEnabled) return;

        const blurredEl = jQuery(this);
        let currentText = blurredEl.text().trim().replace(/,/g, '.');
        blurredEl.text(currentText); // Replace comma with dot visually in the cell

        const container = jQuery('.nutrInfo');
        const infoObj = {};
        let hasData = false;

        container.find('.cc-nutr-editable').each(function() {
            const field = jQuery(this).attr('data-nutrient');
            const valText = jQuery(this).text().trim().replace(/,/g, '.');
            if (valText !== '') {
                const num = parseFloat(valText);
                if (!isNaN(num)) {
                    infoObj[field] = num;
                    if (num > 0) hasData = true;
                }
            }
        });

        const originalInfo = dishJson?.additionalFields?.nutritionalInfo || {};
        const currentStr = hasData ? JSON.stringify(infoObj) : '';
        const originalStr = JSON.stringify(originalInfo);

        if (currentStr === originalStr || (!hasData && jQuery.isEmptyObject(originalInfo))) {
            delete window.pendingInlineChanges['nutritionalInfo'];
            container.removeClass('chefchain-inline-dirty');
        } else {
            window.pendingInlineChanges['nutritionalInfo'] = currentStr;
            container.addClass('chefchain-inline-dirty');
        }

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
            let $img = jQuery('.dishImage img, .dish_image img');
            if (!$img.length) {
                jQuery('.dishImage, .dish_image').html('<img alt="dish" style="width:100%; height:auto; display:block;">');
                $img = jQuery('.dishImage img, .dish_image img');
            }
            $img.attr('src', compressedBase64);
            
            // Aggiunge l'immagine compressa al pacchetto per la Blockchain
            window.pendingInlineChanges['image'] = compressedBase64;
            
            jQuery('.dishImage, .dish_image').addClass('chefchain-inline-dirty');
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
    Object.keys(changes).forEach(k => jQuery(`[data-field-key="${k}"], .dishImage, .dish_image`).addClass('chefchain-inline-saving'));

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

    const ingredientsArr = getMergedIngredients();
    const ingredientsJson = JSON.stringify(ingredientsArr);

    const nutrInfoObj = {};
    let hasNutrInfo = false;
    jQuery('.nutrInfo .cc-nutr-editable').each(function() {
        const field = jQuery(this).attr('data-nutrient');
        const valText = jQuery(this).text().trim();
        if (valText !== '') {
            const num = parseFloat(valText.replace(',', '.'));
            if (!isNaN(num)) {
                nutrInfoObj[field] = num;
                if (num > 0) hasNutrInfo = true;
            }
        }
    });
    const nutritionalInfoJson = hasNutrInfo ? JSON.stringify(nutrInfoObj) : '';

    const changes = {
        name: name,
        description: description,
        title: title,
        co2: co2,
        water_use: water_use,
        land_use: land_use,
        environmental_and_biodiversity_impact: environmental_and_biodiversity_impact,
        animal_welfare: animal_welfare,
        social_impact: social_impact,
        allergens: allergensArr,
        cookingTypes: cookingTypesArr,
        ingredients: ingredientsArr
    };

    if (hasNutrInfo) {
        changes.nutritionalInfo = nutrInfoObj;
    }

    const base64Image = window.pendingInlineChanges['image'] || '';
    if (base64Image) {
        changes.image = base64Image;
    }

    try {
        const response = await jQuery.ajax({
            url: CC_AJAX_URL,
            type: 'POST',
            headers: { 'X-JWT': jwt },
            data: {
                action: 'cc_save_dish_inline_field',
                itemid: 'new-item',
                changes: JSON.stringify(changes)
            },
            dataType: 'json'
        });

        if (response && response.success) {
            setInlineStatus('Dish created successfully!');
            
            // Highly robust extraction logic for the new itemId
            let itemId = '';
            if (response.data) {
                const nestedData = response.data.data || response.data;
                itemId = nestedData.itemId || nestedData.id || nestedData.uuid || '';
                
                if (!itemId && typeof nestedData.message === 'string') {
                    const match = nestedData.message.match(/([a-fA-F0-9-]{36})/);
                    if (match) itemId = match[1];
                }
            }
            if (!itemId && typeof response === 'object') {
                const str = JSON.stringify(response);
                const match = str.match(/([a-fA-F0-9-]{36})/);
                if (match) itemId = match[1];
            }
            
            if (itemId) {
                window.location.href = `/dish/${itemId}`;
            } else {
                alert('Dish created, but we couldn\'t extract the ID. Redirecting to dashboard.');
                window.location.href = '/dashboard/';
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
    removeTagifyCookingTypes(false);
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
            const itemType = (data?.type || '').toLowerCase();
            const afType = (data?.additionalFields?.type || '').toLowerCase();
            if (!data || data.error || (itemType !== 'dish' && afType !== 'dish' && itemType !== 'recipe' && afType !== 'recipe')) {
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

            // Render and store baseline values for editing and synchronization
            renderOnchainIngredientsTiles(jQuery('.onchainIngredients'), onchainIngredients);
            renderOffchainIngredientsPills(jQuery('.offchainIngredients'), offchainIngredients);
            jQuery('.onchainIngredients').data('original-value', JSON.stringify(onchainIngredients));
            jQuery('.offchainIngredients').data('original-value', offchainIngredients.join(', '));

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

function getLatLngFromItem(item) {
    if (!item) return null;
    const af = item.additionalFields || {};
    const ai = item.additionalInfo || {};

    const lat = parseFloat(
        af.producer?.address?.latitude ||
        af.address?.latitude ||
        ai.producer?.address?.latitude ||
        ai.address?.latitude
    );
    const lng = parseFloat(
        af.producer?.address?.longitude ||
        af.address?.longitude ||
        ai.producer?.address?.longitude ||
        ai.address?.longitude
    );

    if (Number.isFinite(lat) && Number.isFinite(lng)) {
        return { lat, lng };
    }
    return null;
}

function getCategoryIconUrl(data) {
    const folder = activeTemplate || 'default_template';
    const base = '/images/icons/' + folder + '/';
    const cat = data?.additionalFields?.ingredient || data?.additionalInfo?.ingredient || data?.additionalFields?.category || data?.additionalInfo?.category || data?.category;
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

    const boundsArray = maps.map(() => new google.maps.LatLngBounds());
    let hasMarkers = false;

    // Helper to render a marker on all maps
    const addMarkerToMaps = (item, isDish = false) => {
        const name = item?.name || '';
        const id = item?.id || item?.itemId || '';
        const description = item?.description || '';

        const coords = getLatLngFromItem(item);
        if (!coords) return;

        const position = { lat: coords.lat, lng: coords.lng };
        const iconUrl = getCategoryIconUrl(item);

        hasMarkers = true;

        maps.forEach((map, i) => {
            if (!map || !markersArray[i]) return;

            google.maps.event.trigger(map, 'resize');

            if (isDish) {
                map.setCenter(position);
            }
            boundsArray[i].extend(position);

            const img = Object.assign(document.createElement('img'), { src: iconUrl, alt: name || String(id) });
            img.style.cssText = 'width:40px;height:40px;cursor:pointer;';
            img.classList.add('cc-map-marker-icon');

            // Hyperlink inside the InfoWindow
            const linkUrl = isDish ? `/dish/${encodeURIComponent(id)}` : `/passport/${encodeURIComponent(id)}`;
            const infoWindowContent = `
                <div>
                    <strong style="font-size: 14px; color: #2a6fa3;">
                        <a href="${linkUrl}" target="_blank" style="text-decoration: underline; color: #2a6fa3;">
                            ${escapeHtml(unescapeString(name))}
                        </a>
                    </strong>
                    ${description ? '<br><span style="color: #666; font-size: 12px;">' + escapeHtml(unescapeString(description)) + '</span>' : ''}
                </div>
            `;

            const infoWindow = new google.maps.InfoWindow({
                content: infoWindowContent
            });

            // Close any open info window on map click
            map.addListener('click', () => {
                if (activeInfoWindows[i]) {
                    activeInfoWindows[i].close();
                    activeInfoWindows[i] = null;
                }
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
                
                img.addEventListener('mouseenter', () => {
                    if (activeInfoWindows[i]) {
                        activeInfoWindows[i].close();
                    }
                    activeInfoWindows[i] = infoWindow;
                    infoWindow.open(map, marker);
                });

                // Clicking the marker redirects to the passport page
                marker.addListener('click', () => {
                    if (id && id !== 'new-dish' && id !== 'new-item') {
                        window.open(linkUrl + '/', '_blank');
                    }
                });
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
                
                marker.addListener('mouseover', () => {
                    if (activeInfoWindows[i]) {
                        activeInfoWindows[i].close();
                    }
                    activeInfoWindows[i] = infoWindow;
                    infoWindow.open(map, marker);
                });

                // Clicking the marker redirects to the passport page
                marker.addListener('click', () => {
                    if (id && id !== 'new-dish' && id !== 'new-item') {
                        window.open(linkUrl + '/', '_blank');
                    }
                });
            }

            markersArray[i].push(marker);
        });
    };

    // 1. Render Dish marker
    addMarkerToMaps(dishJson, true);

    // 2. Render On-chain Ingredients markers
    const af = dishJson.additionalFields || {};
    const ingredientsArray = Array.isArray(af.ingredients) ? af.ingredients : [];
    
    ingredientsArray.forEach(item => {
        if (item && typeof item === 'object') {
            const id = Object.keys(item)[0];
            const cachedDetails = ingredientDetailsCache[id];
            if (cachedDetails) {
                addMarkerToMaps(cachedDetails, false);
            }
        }
    });

    // Fit bounds only if we have more than one marker
    if (hasMarkers) {
        maps.forEach((map, i) => {
            if (map && markersArray[i] && markersArray[i].length > 1) {
                map.fitBounds(boundsArray[i]);
            }
        });
    }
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
    jQuery('.dishImage, .dish_image').html('<div class="no-image" style="padding: 40px; text-align: center; background: #fafafa; border: 2px dashed #ccc; cursor: pointer;">Click Change Image overlay to upload photo</div>');

    setupNewItemToolbar();
}

jQuery(function() {
    // Inject our custom CSS overrides immediately on page load to ensure tiles render elegantly from the start
    injectDishStyles();

    // Se l'utente non è loggato a livello WP, ripuliamo il JWT da sessionStorage per evitare token residui
    if (typeof CCVARS === 'object' && !CCVARS.isLogged) {
        sessionStorage.removeItem('jwt_auth');
    }

    // Delegated click event handler to open passport in a new tab when not in editing mode
    jQuery(document).on('click', '.cc-onchain-tile', function(e) {
        if (window.inlineEditingEnabled) return;
        const itemId = jQuery(this).data('item-id');
        if (itemId) {
            window.open('/passport/' + encodeURIComponent(itemId) + '/', '_blank');
        }
    });

    initInlineEditing();

    const pid = getDishFromURL();
    if (pid) {
        if (pid === 'new-dish' || pid === 'new-item') {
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