// ============================================================
// GLOBAL STATE
// ============================================================
let companyMaps = [];
let companyMarkersArray = [];
let companyAllItems = [];
let companyMapsInitialized = false;
let selectedCategories = { 1: new Set(), 2: new Set(), 3: new Set() };
let currentPage = { 1: 1, 2: 1, 3: 1 };
const ITEMS_PER_PAGE = 6;

// ============================================================
// HELPERS
// ============================================================
function normalizeCategories(item) {
    if (Array.isArray(item.category)) return item.category;
    if (typeof item.category === 'string' && item.category.trim() !== '') return [item.category];
    return [];
}

function getItemUrl(item) {
    const cleanId = item.id ? String(item.id).trim() : '';
    if (!cleanId) return '#';

    if (item.type === 'Recipe' || item.type === 'Dish') {
        return `/dish/${cleanId}`;
    }

    return `/passport/${cleanId}`;
}

function getLinkText(item) {
    return (item.type === 'Recipe' || item.type === 'Dish')
        ? 'View Dish →'
        : 'View Product →';
}

function getCoordinates(item) {
    const addresses = [
        item.address,
        item.additionalFields?.address,
        item.additionalFields?.producer?.address
    ];

    for (const addr of addresses) {
        if (!addr) continue;

        const lat = Number(addr.latitude);
        const lng = Number(addr.longitude);

        if (Number.isFinite(lat) && Number.isFinite(lng)) {
            return { lat, lng };
        }
    }

    return null;
}

function getPrimaryAddress(item) {
    return [item.address, item.additionalFields?.address, item.additionalFields?.producer?.address].filter(Boolean)[0];
}

function getAddressText(item) {
    const addr = getPrimaryAddress(item);
    if (typeof addr === 'string') return addr;
    return [addr?.street, addr?.city, addr?.postcode, addr?.country].filter(Boolean).join(', ');
}

function normalizeCategoryName(cat) {
    if (typeof cat !== 'string') return cat;
    return cat.normalize('NFD').replace(/[\uFB00-\uFB04]/g, 'fi').replace(/[\u0132\u0133]/g, 'ij').replace(/\s+/g, ' ').trim();
}

function getProductCategoriesForRecipe(recipe) {
    if (!Array.isArray(recipe.ingredients)) return [];
    const catSet = new Set();
    recipe.ingredients.forEach(ing => {
        const productPassportId = Object.keys(ing)[0];
        if (!productPassportId) return;
        const product = companyAllItems.find(i => i.type === 'Product' && String(i.id) === String(productPassportId));
        if (!product) return;
        normalizeCategories(product).forEach(c => {
            const normalizedCat = normalizeCategoryName(c);
            if (normalizedCat) catSet.add(normalizedCat);
        });
    });
    return Array.from(catSet);
}

function getCompanyFromURL() {
    const path = window.location.pathname;
    const match = path.match(/\/company\/([^/]+)/);
    return match ? decodeURIComponent(match[1]) : null;
}

function isRealCompanyFrontend() {
    return /^\/company\/[^/]+\/?$/.test(window.location.pathname);
}

function getIconBasePath(mapIndex) {
    const iconPaths = {
        0: '/images/icons/back_to_the_roots_template/',
        1: '/images/icons/flavors_unfolded_template/',
        2: '/images/icons/transparent_table_template/'
    };
    return iconPaths[mapIndex] ?? '/images/icons/';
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
    if (companyMapsInitialized)
    return;
    if (typeof google === 'undefined' || typeof google.maps === 'undefined') return;

    const mapEls = [
        document.getElementById('map1'),
        document.getElementById('map2'),
        document.getElementById('map3')
    ];

    if (!mapEls.some(Boolean)) return;

    const mapOptions = {
        center: { lat: 52.3676, lng: 4.9041 },
        zoom: 8,
        mapId: '8b740feb49cfa06646c62bce'
    };

    mapEls.forEach((el, i) => {
        if (el) companyMaps[i] = new google.maps.Map(el, mapOptions);
    });

    companyMarkersArray = [[], [], []];
    companyMapsInitialized = true;

    google.maps.importLibrary('marker').then(() => {
        if (!isRealCompanyFrontend()) return;
        const companyName = getCompanyFromURL();
        if (companyName) loadCompanyData(companyName);
    });
}

function addMarkersToMap(items, mapIndex) {
    if (!companyMaps[mapIndex]) return;

    companyMarkersArray[mapIndex].forEach(marker => {
        marker.map = null;
    });
    companyMarkersArray[mapIndex] = [];
    const bounds = new google.maps.LatLngBounds();
    let markerCount = 0;
    items.forEach(item => {

        const coords = getCoordinates(item);

        if (!coords || isNaN(coords.lat) || isNaN(coords.lng)) return;
        bounds.extend(coords);
        console.log("Bounds:", bounds.toJSON());

        companyMaps[mapIndex].fitBounds(bounds);
        google.maps.event.addListenerOnce(
            companyMaps[mapIndex],
            "idle",
            () => {
                const maxZoom = 14;   // Neighborhood level zoom
                if (companyMaps[mapIndex].getZoom() > maxZoom) {
                    companyMaps[mapIndex].setZoom(maxZoom);
                }
            }
        );
        markerCount++;
        let cats = normalizeCategories(item).map(normalizeCategoryName).filter(Boolean);
        let iconFile = cats.length ? cats[0].replace(/\s+/g, '%20') + '.png' : 'fnf-07.png';

        const markerElement = document.createElement('div');
        markerElement.style.width = '40px';
        markerElement.style.height = '40px';

        const img = document.createElement('img');
        img.src = getIconBasePath(mapIndex) + iconFile;
        img.style.width = '100%';
        img.style.height = '100%';
        markerElement.appendChild(img);

        const marker = new google.maps.marker.AdvancedMarkerElement({
            map: companyMaps[mapIndex],
            position: coords,
            title: item.name,
            content: markerElement
        });

        companyMarkersArray[mapIndex].push(marker);

        const info = `<div><h4><a href="${getItemUrl(item)}">${item.name}</a></h4><p>${item.description || ''}</p><p>${getAddressText(item)}</p></div>`;
        const infowindow = new google.maps.InfoWindow({ content: info });
        marker.addListener('click', () => infowindow.open(companyMaps[mapIndex], marker));
    });
}

// ============================================================
// DATA LOADING
// ============================================================
function loadCompanyData(company) {
    jQuery.getJSON('/getItemsInfo.php?company=' + encodeURIComponent(company) + '&jsonFix=true', function (data) {
        companyAllItems = data;

        if (companyMapsInitialized) {
            [0, 1, 2].forEach(i => {
                if (companyMaps[i]) addMarkersToMap(companyAllItems, i);
            });
        }

        if (document.getElementById('resultsList1')) renderCategoriesListWithFilter(companyAllItems, 'resultsList1', 1);
        if (document.getElementById('resultsList2')) renderCategoriesListWithFilter(companyAllItems, 'resultsList2', 2);
        if (document.getElementById('resultsList3')) renderCategoriesListWithFilter(companyAllItems, 'resultsList3', 3);


        updateProductsList(1);
        updateProductsList(2);
        updateProductsList(3);

        updateRecipesList(1);
        updateRecipesList(2);
        updateRecipesList(3);
    });
}

function renderCategoriesListWithFilter(items, listId, templateNum) {
    let container = document.getElementById(listId);
    if (!container) return;

    container.innerHTML = '';
    let categories = new Set();

    items.forEach(i => {
        normalizeCategories(i).forEach(c => {
            const n = normalizeCategoryName(c);
            if (n) categories.add(n);
        });
    });

    let ul = document.createElement('ul');
    ul.style.listStyle = 'none';
    ul.style.padding = '0';

    Array.from(categories).sort().forEach(cat => {
        let li = document.createElement('li');
        li.className = 'catItemList';
        li.dataset.templateNum = templateNum;
        li.dataset.category = cat;
        li.innerHTML = `<img src="${getIconBasePath(templateNum - 1) + cat.replace(/\s+/g, '%20')}.png" style="height:48px;"><span>${cat}</span>`;
        li.onclick = (e) => {
            e.stopPropagation();
            toggleCategory(templateNum, cat, li);
        };
        ul.appendChild(li);
    });

    container.appendChild(ul);
}

function toggleCategory(templateNum, category, liElement) {
    if (selectedCategories[templateNum].has(category)) {
        selectedCategories[templateNum].delete(category);
        liElement.style.backgroundColor = 'transparent';
    } else {
        selectedCategories[templateNum].add(category);
        liElement.style.backgroundColor = '#2a6fa3';
    }

    applyListFilter(templateNum);
    updateProductsList(templateNum);
    updateRecipesList(templateNum);
}

function applyListFilter(templateNum) {
    let selected = Array.from(selectedCategories[templateNum]);
    let filtered = selected.length === 0
        ? companyAllItems
        : companyAllItems.filter(item => {
            let cats = normalizeCategories(item).map(normalizeCategoryName).filter(Boolean);
            return cats.some(c => selected.includes(c));
        });

    if (companyMaps[templateNum - 1]) addMarkersToMap(filtered, templateNum - 1);
}

function updateProductsList(templateNum) {
    currentPage[templateNum] = 1;
    let selected = Array.from(selectedCategories[templateNum]);
    let filtered = companyAllItems.filter(i =>
        i.type === 'Product' &&
        (selected.length === 0 || normalizeCategories(i).map(normalizeCategoryName).some(c => selected.includes(c)))
    );
    renderProductsInList(filtered, templateNum);
}

function updateRecipesList(templateNum) {
    let selected = Array.from(selectedCategories[templateNum]);
    let filtered = companyAllItems.filter(i =>
        i.type === 'Recipe' &&
        (selected.length === 0 || getProductCategoriesForRecipe(i).some(c => selected.includes(c)))
    );
    renderRecipesInList(filtered, templateNum);
}

function renderProductsInList(items, templateNum) {
    let listContainer = document.querySelector(`#list${templateNum}`);
    if (!listContainer) return;

    const suffixMap = {
        1: '_br',
        2: '_fu',
        3: '_tt'
    };

    const suffix = suffixMap[templateNum] || '';

    listContainer.innerHTML = '';
    listContainer.classList.add('company-card-list', `company-card-list${suffix}`, 'company-card-list--scroll');

    items.forEach(item => {
        let card = document.createElement('div');
        card.className = `company-item-card company-item-card${suffix}`;

        card.innerHTML = `
            <div class="company-item-card__inner company-item-card__inner${suffix}">
                <h4 class="company-item-card__title company-item-card__title${suffix}">${item.name || ''}</h4>
                <p class="company-item-card__text company-item-card__text${suffix}">${item.description || ''}</p>
                <a href="${getItemUrl(item)}" class="company-item-card__link company-item-card__link${suffix}"><u>
                    ${getLinkText(item)}
                </u></a>
            </div>
        `;

        listContainer.appendChild(card);
    });
}

function renderRecipesInList(items, templateNum) {
    let container = document.querySelector(`#recipes${templateNum}`);
    if (!container) return;

    const suffixMap = {
        1: '_br',
        2: '_fu',
        3: '_tt'
    };

    const suffix = suffixMap[templateNum] || '';

    container.innerHTML = '';
    container.classList.add('company-card-list', `company-card-list${suffix}`, 'company-card-list--scroll');

    items.forEach(item => {
        let card = document.createElement('div');
        card.className = `company-item-card company-item-card${suffix}`;

        card.innerHTML = `
            <div class="company-item-card__inner company-item-card__inner${suffix}">
                <h4 class="company-item-card__title company-item-card__title${suffix}">${item.name || ''}</h4>
                <p class="company-item-card__text company-item-card__text${suffix}">${item.description || ''}</p>
                <a href="${getItemUrl(item)}" class="company-item-card__link company-item-card__link${suffix}">
                    <u>${getLinkText(item)}</u>
                </a>
            </div>
        `;

        container.appendChild(card);
    });
}

function loadGoogleMapsScript() {
    if (window.google && window.google.maps) {
        initMap();
        return;
    }

    const script = document.createElement('script');
    script.src = 'https://maps.googleapis.com/maps/api/js?key=AIzaSyBBFkh56dn3dS2g_gMmug9sPyqnZEs5riE&callback=initMap&v=weekly';
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
}