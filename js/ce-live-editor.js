jQuery(function ($) {
    if (
        typeof window.ceLiveEditor === 'undefined' ||
        !window.ceLiveEditor.ajaxurl ||
        !window.ceLiveEditor.nonce
    ) {
        console.error('[ChefChain] ceLiveEditor non disponibile.');
        return;
    }

    var AJAX_URL = window.ceLiveEditor.ajaxurl;
    var NONCE = window.ceLiveEditor.nonce;

    // Track original values and pending changes
    var initialValues = {};
    var pendingChanges = {};

    // Inietta gli stili CSS per l'editor inline della company
    function injectEditorStyles() {
        if ($('#ce-editor-styles').length === 0) {
            var styleHtml = `
                <style id="ce-editor-styles">
                    /* Faint red outline around changeable fields when editor is active */
                    body.ce-editor-active .ce-live-edit {
                        outline: 1px dashed rgba(220, 53, 69, 0.4) !important;
                        outline-offset: 4px;
                        cursor: pointer;
                        transition: outline 0.2s ease, background-color 0.2s ease;
                    }
                    body.ce-editor-active .ce-live-edit:hover {
                        outline: 1px solid rgba(220, 53, 69, 0.8) !important;
                        background-color: rgba(220, 53, 69, 0.03);
                    }
                    body.ce-editor-active .ce-live-edit:focus {
                        outline: 2px solid #2a6fa3 !important;
                        background-color: transparent;
                        box-shadow: none;
                    }
                    
                    /* Image editable container & overlays */
                    .ce-live-edit-image-container {
                        position: relative;
                        display: inline-block;
                        border-radius: 4px;
                        overflow: visible;
                    }
                    body.ce-editor-active .ce-live-edit-image-container {
                        outline: 1px dashed rgba(220, 53, 69, 0.4) !important;
                        outline-offset: 4px;
                    }
                    body.ce-editor-active .ce-live-edit-image-container:hover {
                        outline: 1px solid rgba(220, 53, 69, 0.8) !important;
                    }
                    
                    .ce-edit-image-overlay {
                        position: absolute;
                        top: 0;
                        left: 0;
                        width: 100%;
                        height: 100%;
                        background: rgba(0,0,0,0.5);
                        color: #fff;
                        display: flex;
                        flex-direction: column;
                        align-items: center;
                        justify-content: center;
                        font-family: sans-serif;
                        font-size: 14px;
                        font-weight: bold;
                        cursor: pointer;
                        opacity: 0;
                        pointer-events: none;
                        transition: opacity 0.2s ease;
                        border-radius: inherit;
                        z-index: 99;
                        text-shadow: 0 1px 3px rgba(0,0,0,0.8);
                    }
                    body.ce-editor-active .ce-edit-image-overlay {
                        opacity: 1;
                        pointer-events: auto;
                    }
                    .ce-edit-image-overlay:hover {
                        background: rgba(0,0,0,0.7);
                    }
                    .ce-edit-image-overlay span {
                        background: rgba(0, 0, 0, 0.7);
                        padding: 6px 14px;
                        border-radius: 20px;
                        border: 1px solid rgba(255, 255, 255, 0.3);
                        font-size: 13px;
                    }
                    
                    /* Toolbar counter status */
                    .ce-inline-status {
                        font-size: 13px;
                        color: #475569;
                        font-weight: 600;
                        margin-left: 8px;
                        background: #f1f5f9;
                        padding: 6px 12px;
                        border-radius: 20px;
                        border: 1px solid #cbd5e1;
                        display: inline-flex;
                        align-items: center;
                    }
                    
                    /* Visual status cues during save */
                    .ce-live-edit.is-saving,
                    .ce-live-edit-image-container.is-saving {
                        background-color: rgba(42, 111, 163, 0.1);
                        outline: 1px solid #2a6fa3 !important;
                    }
                    .ce-live-edit.is-saved,
                    .ce-live-edit-image-container.is-saved {
                        background-color: rgba(40, 167, 69, 0.1);
                        outline: 1px solid #28a745 !important;
                    }
                    .ce-live-edit.is-error,
                    .ce-live-edit-image-container.is-error {
                        background-color: rgba(220, 53, 69, 0.1);
                        outline: 2px solid #dc3545 !important;
                    }
                </style>
            `;
            $('body').append(styleHtml);
        }
    }

    function getEditableNodes() {
        return $('.ce-live-edit[data-field][data-post-id]');
    }

    function ensureImageOverlay($container, field, label) {
        if (!$container.length || !field) return;

        $container.addClass('ce-live-edit-image-container');
        $container.css('position', 'relative');

        if ($container.find('.ce-edit-image-overlay').length === 0) {
            $container.append(`
                <div class="ce-edit-image-overlay" data-target-field="${field}">
                    <span>${label || 'Change Image'}</span>
                    <input type="file" class="ce-image-file-input" accept="image/*" style="display:none;">
                </div>
            `);
        }
    }


function findMatchingClass($el, pattern) {
    var classList = ($el.attr('class') || '').split(/\s+/);
    return classList.find(function (cls) {
        return pattern.test(cls);
    }) || null;
}

function initImageEditableOverlays() {
    $('img.ce-live-edit-image').each(function () {
        var $img = $(this);
        var field = $img.attr('data-field');

        if (!$img.parent().hasClass('ce-live-edit-image-container')) {
            $img.wrap('<div class="ce-live-edit-image-container"></div>');
        }

        ensureImageOverlay($img.parent(), field, 'Change Image');
    });

    $('[class*="picture_"]').each(function () {
        var $container = $(this);
        var pictureClass = findMatchingClass($container, /^picture_\d+$/);

        if (!pictureClass) return;
        ensureImageOverlay($container, pictureClass, 'Change Picture');
    });

    $('.company_landscape').each(function () {
        ensureImageOverlay($(this), 'company_landscape', 'Change Hero Image');
    });
}

function ensureTextEditable($el, field, multiline) {
    if (!$el.length || !field || $el.is('.ce-live-edit')) return;

    $el.addClass('ce-live-edit ce-editing-active')
       .attr('data-field', field)
       .attr('data-post-id', window.ccCompanyEditor?.postId || '')
       .attr('data-multiline', multiline ? '1' : '0')
       .attr('contenteditable', 'true')
       .attr('spellcheck', 'true');
}

function initTextEditableFields() {
    $('[class*="company_slogan"]').each(function () {
        var $container = $(this);
        var classList = ($container.attr('class') || '').split(/\s+/);
        var sloganClass = classList.find(function (cls) {
            return /^company_slogan(?:_\d+)?$/.test(cls);
        });

        if (!sloganClass) return;

        var $target = $container.find('.elementor-heading-title, h1, h2, h3, h4, h5, h6, p').first();
        if (!$target.length) return;

        //$container.css({ zIndex: 120, pointerEvents: 'auto' });
        //$target.css({ zIndex: 121, pointerEvents: 'auto' });
        $container.css({width: 'max-content', display: 'inline-block', position: 'relative'});

        if (!$target.hasClass('ce-live-edit')) {
            $target
                .addClass('ce-live-edit')
                .attr('data-field', sloganClass)
                .attr('data-post-id', window.ccCompanyEditor?.postId || '')
                .attr('data-multiline', '1');
        }
    });
}

    function decodeJwt(token) {
        try {
            var parts = token.split('.');
            if (!parts[1]) {
                return null;
            }

            var base64Url = parts[1];
            var base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
            return JSON.parse(atob(base64));
        } catch (e) {
            return null;
        }
    }

    function getJwtPayload() {
        var jwt = sessionStorage.getItem('jwt_auth');

        if (!jwt) {
            console.log('[ChefChain Edit Mode] Token JWT non trovato in sessione.');
            return null;
        }

        var payload = decodeJwt(jwt);

        if (!payload) {
            console.error('[ChefChain Edit Mode] JWT non decodificabile.');
            return null;
        }

        return payload;
    }

    function getJwtEmail() {
        var payload = getJwtPayload();

        if (!payload) {
            return '';
        }

        var email = String(
            payload.email ||
            payload.user_email ||
            payload.username ||
            payload.sub ||
            ''
        ).toLowerCase().trim();

        if (!email || email.indexOf('@') === -1) {
            console.log('[ChefChain Edit Mode] Nessuna email valida trovata nel JWT payload.', payload);
            return '';
        }

        return email;
    }

    function isAuthorizedForCompany() {
        if (!window.ccCompanyEditor) {
            console.log('[ChefChain Edit Mode] ccCompanyEditor non disponibile.');
            return false;
        }

        // Se l'utente è nativamente autorizzato via WP (passato da PHP), lo abilitiamo direttamente!
        if (window.ccCompanyEditor.isAuthorized === true) {
            console.log('[ChefChain Edit Mode] Nativamente autorizzato via WP.');
            return true;
        }

        if (!window.ccCompanyEditor.ownerEmail) {
            return false;
        }

        var loggedEmail = getJwtEmail();
        var ownerEmail = String(window.ccCompanyEditor.ownerEmail || '')
            .toLowerCase()
            .trim();

        console.log('[ChefChain Edit Mode] Logged User:', loggedEmail);
        console.log('[ChefChain Edit Mode] Company Owner:', ownerEmail);

        return !!loggedEmail && !!ownerEmail && loggedEmail === ownerEmail;
    }

    function renderToolbar() {
        $('#company-inline-toolbar').remove();

        var toolbarHtml = `
            <div id="company-inline-toolbar" style="display:flex !important; position:fixed; bottom:20px; right:20px; z-index:99999; background:#fff; padding:12px 18px; border-radius:30px; box-shadow:0 4px 20px rgba(0,0,0,0.15); gap:10px; border:1px solid #ddd; align-items:center; font-family:sans-serif;">
                <span style="font-size:12px; color:#2a6fa3; font-weight:bold; margin-right:5px;">COMPANY EDITOR</span>
                <button type="button" class="ce-inline-btn ce-inline-btn-start" style="background:#2a6fa3; color:#fff; border:none; padding:8px 18px; border-radius:20px; cursor:pointer; font-weight:600; font-size:14px; transition: background 0.2s;">Start edit</button>
                <button type="button" class="ce-inline-btn ce-inline-btn-save" style="display:none; background:#28a745; color:#fff; border:none; padding:8px 18px; border-radius:20px; cursor:pointer; font-weight:600; font-size:14px; transition: background 0.2s;">Save changes</button>
                <button type="button" class="ce-inline-btn ce-inline-btn-cancel" style="display:none; background:#dc3545; color:#fff; border:none; padding:8px 18px; border-radius:20px; cursor:pointer; font-weight:600; font-size:14px; transition: background 0.2s;">Cancel</button>
                <span class="ce-inline-status" style="display:none;">Editing...</span>
            </div>
        `;

        $('body').append(toolbarHtml);
        injectEditorStyles();
        initImageEditableOverlays();
        initTextEditableFields();
    }

    function updateToolbarState() {
        var $toolbar = $('#company-inline-toolbar');
        if (!$toolbar.length) {
            return;
        }

        var editing = $('body').hasClass('ce-editor-active');
        var dirtyCount = Object.keys(pendingChanges).length;

        $toolbar.find('.ce-inline-btn-start').toggle(!editing);
        $toolbar.find('.ce-inline-btn-save, .ce-inline-btn-cancel').toggle(editing);

        var $status = $toolbar.find('.ce-inline-status');
        if ($status.length) {
            $status.toggle(editing);
            $status.text(dirtyCount ? dirtyCount + ' changes' : 'Editing...');
        }
    }

    function setEditableState(editing) {
        var $nodes = getEditableNodes();

        if (editing) {
            $('body').addClass('ce-editor-active');

            $nodes.each(function () {
                $(this)
                    .attr('contenteditable', 'true')
                    .attr('spellcheck', 'true')
                    .addClass('ce-editing-active');
            });
        } else {
            $('body').removeClass('ce-editor-active');

            $nodes.each(function () {
                $(this)
                    .removeAttr('contenteditable')
                    .removeAttr('spellcheck')
                    .removeClass('ce-editing-active is-saving is-saved is-error');
            });
            $('.ce-live-edit-image-container').removeClass('is-saving is-saved is-error');
        }

        updateToolbarState();
    }


    function getMultilineText($el) {
        var lines = [];
        var current = '';

        $el.get(0).childNodes.forEach(function (node) {
            if (node.nodeType === Node.TEXT_NODE) {
                current += node.textContent;
            } else if (node.nodeName === 'BR') {
                lines.push(current);
                current = '';
            } else if (node.nodeName === 'DIV' || node.nodeName === 'P') {
                lines.push(current);
                current = '';
                lines.push((node.textContent || '').replace(/\u00a0/g, ' '));
            } else {
                current += node.textContent || '';
            }
        });

        lines.push(current);

        return lines
            .join('\n')
            .replace(/\u00a0/g, ' ')
            .replace(/\n{3,}/g, '\n\n')
            .trim();
    }
    function normalizeValue($el) {
        var multiline = String($el.attr('data-multiline')) === '1';

        if (!multiline) {
            return ($el.text() || '')
                .replace(/\u00a0/g, ' ')
                .replace(/\s+/g, ' ')
                .trim();
        }

        return getMultilineText($el);
    }

    function renderSavedValue($el, value) {
        var multiline = String($el.attr('data-multiline')) === '1';
        var safe = $('<div>').text(value || '').html();

        if (multiline) {
            $el.html(safe.replace(/\r\n|\r|\n/g, '<br>'));
        } else {
            $el.text(value || '');
        }
    }
    function showFeedbackModal(type, title, message) {
        $('#ce-feedback-modal').remove();

        var isSuccess = (type === 'success');
        var headerBg = isSuccess ? '#28a745' : '#dc3545';
        var icon = isSuccess ? '✅' : '⚠️';

        var modalHtml = `
            <div id="ce-feedback-modal" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 999999; font-family: sans-serif;">
                <div style="background: #fff; max-width: 450px; width: 90%; border-radius: 12px; box-shadow: 0 10px 30px rgba(0,0,0,0.3); overflow: hidden; animation: ceModalOpen 0.3s ease;">
                    <div style="background: ${headerBg}; color: #fff; padding: 16px 20px; font-size: 18px; font-weight: bold; display: flex; justify-content: space-between; align-items: center;">
                        <span>${icon} ${title}</span>
                        <span class="ce-close-modal" style="cursor: pointer; font-size: 24px; line-height: 1;">&times;</span>
                    </div>
                    <div style="padding: 20px; font-size: 15px; color: #333; line-height: 1.5; text-align: center; white-space: pre-wrap; word-break: break-word;">${message}</div>
                    <div style="padding: 15px 20px; background: #f9f9f9; text-align: right; border-top: 1px solid #eee;">
                        <button class="ce-close-modal" style="background: #333; color: #fff; border: none; padding: 8px 18px; border-radius: 20px; font-weight: bold; cursor: pointer; transition: background 0.2s;">Close</button>
                    </div>
                </div>
            </div>
            <style>
                @keyframes ceModalOpen {
                    from { transform: scale(0.9); opacity: 0; }
                    to { transform: scale(1); opacity: 1; }
                }
                #ce-feedback-modal button:hover { background: #555 !important; }
            </style>
        `;

        $('body').append(modalHtml);

        $('#ce-feedback-modal .ce-close-modal').on('click', function() {
            $('#ce-feedback-modal').fadeOut(200, function() {
                $(this).remove();
            });
        });
    }

    window.initCompanyToolbar = function () {
        console.log('[ChefChain Edit Mode] Verifica in corso...');

        if (!window.ccCompanyEditor) {
            console.log('[ChefChain Edit Mode] Dati company editor non trovati.');
            return;
        }

        if (!isAuthorizedForCompany()) {
            console.log('[ChefChain Edit Mode] Accesso negato.');
            return;
        }

        console.log('[ChefChain Edit Mode] AUTHORIZED: toolbar activates.');
        renderToolbar();
        setEditableState(false);
    };

    // Events for entering and exiting Edit Mode
    $(document).on('click', '.ce-inline-btn-start', function () {
        // Inizializza gli overlay delle immagini caricate tardi o dinamicamente 
        initImageEditableOverlays();

        pendingChanges = {};
        initialValues = {};

        // Capture initial values for text fields
        getEditableNodes().each(function () {
            var field = $(this).attr('data-field');
            initialValues[field] = normalizeValue($(this));
        });

        // Capture initial values for images 
        $('.ce-live-edit-image-container').each(function () {
            var $container = $(this);
            var $overlay = $container.find('.ce-edit-image-overlay');
            var field = $overlay.attr('data-target-field');
            if (!field) {
                field = $container.find('img.ce-live-edit-image').attr('data-field');
            }

            if (field) {
                var $img = $container.find('img');
                if ($img.length > 0) {
                    initialValues[field] = $img.attr('src') || '';
                } else {
                    // Extract URL from background-image CSS style
                    var bg = $container.css('background-image') || '';
                    var match = bg.match(/url\((['"]?)(.*?)\1\)/);
                    initialValues[field] = match ? match[2] : '';
                }
            }
        });

        setEditableState(true);
    });

    $(document).on('click', '.ce-inline-btn-cancel', function () {
        // Revert all text fields to initial values
        getEditableNodes().each(function () {
            var field = $(this).attr('data-field');
            if (initialValues[field] !== undefined) {
                renderSavedValue($(this), initialValues[field]);
            }
        });

        // Revert all images to initial values 
        $('.ce-live-edit-image-container').each(function () {
            var $container = $(this);
            var $overlay = $container.find('.ce-edit-image-overlay');
            var field = $overlay.attr('data-target-field');
            if (!field) {
                field = $container.find('img.ce-live-edit-image').attr('data-field');
            }

            if (field && initialValues[field] !== undefined) {
                var $img = $container.find('img');
                if ($img.length > 0) {
                    $img.attr('src', initialValues[field]);
                }
                
                // If it was background image, revert style
                if (initialValues[field] && (initialValues[field].startsWith('data:image') || initialValues[field].startsWith('http'))) {
                    $container.css('background-image', 'url("' + initialValues[field] + '")');
                    $container.find('> .elementor-motion-effects-container > .elementor-motion-effects-layer').css('background-image', 'url("' + initialValues[field] + '")');
                } else {
                    $container.css('background-image', '');
                    $container.find('> .elementor-motion-effects-container > .elementor-motion-effects-layer').css('background-image', '');
                }
            }
        });

        pendingChanges = {};
        setEditableState(false);
    });

    // Detect text changes and update counter
    $(document).on('blur input', '.ce-live-edit[contenteditable="true"]', function () {
        var $el = $(this);
        var field = $el.attr('data-field');
        var val = normalizeValue($el);

        if (val !== initialValues[field]) {
            pendingChanges[field] = val;
        } else {
            delete pendingChanges[field];
        }

        updateToolbarState();
    });

    // Trigger image upload click safely preventing bubbling/popups
    $(document).on('click', '.ce-edit-image-overlay', function (e) {
        if (e.target.tagName !== 'INPUT') {
            e.preventDefault();
            e.stopPropagation();
            $(this).find('.ce-image-file-input').click();
        }
    });

    // Handle image selection, compression and pre-visualization
    $(document).on('change', '.ce-image-file-input', function (e) {
        var file = e.target.files[0];
        if (!file) return;

        var $input = $(this);
        var $overlay = $input.closest('.ce-edit-image-overlay');
        var $container = $input.closest('.ce-live-edit-image-container');
        
        // Find the target field name
        var field = $overlay.attr('data-target-field');
        if (!field) {
            // Fallback to searching img tag attribute (for standard class elements)
            var $img = $container.find('img.ce-live-edit-image');
            field = $img.attr('data-field');
        }

        if (!field) return;

        var reader = new FileReader();
        reader.onload = function (evt) {
            var imgObj = new Image();
            imgObj.onload = function () {
                var canvas = document.createElement('canvas');
                var ctx = canvas.getContext('2d');
                
                var maxW = 1200;
                var maxH = 1200;
                var w = imgObj.width;
                var h = imgObj.height;
                
                if (w > maxW || h > maxH) {
                    if (w > h) {
                        h = Math.round((h * maxW) / w);
                        w = maxW;
                    } else {
                        w = Math.round((w * maxH) / h);
                        h = maxH;
                    }
                }
                
                canvas.width = w;
                canvas.height = h;
                ctx.drawImage(imgObj, 0, 0, w, h);
                
                var compressedBase64 = canvas.toDataURL('image/jpeg', 0.85);
                
                // Show the image instantly on page
                var $img = $container.find('img');
                if ($img.length > 0) {
                    $img.attr('src', compressedBase64);
                    $img.removeAttr('srcset'); // Clear srcset to prevent loading the original cached sizes
                }
                
                // Also update background image if it is a container background
                $container.css('background-image', 'url("' + compressedBase64 + '")');
                $container.find('> .elementor-motion-effects-container > .elementor-motion-effects-layer').css('background-image', 'url("' + compressedBase64 + '")');
                
                // Record the change
                pendingChanges[field] = compressedBase64;
                
                // Update change counter
                updateToolbarState();
            };
            imgObj.src = evt.target.result;
        };
        reader.readAsDataURL(file);
    });

    // Save changes batch call
    $(document).on('click', '.ce-inline-btn-save', function () {
        var postId = parseInt(window.ccCompanyEditor && window.ccCompanyEditor.postId || '0', 10);
        if (!postId) {
            showFeedbackModal('error', 'Error', 'Company post ID not found.');
            return;
        }

        if (Object.keys(pendingChanges).length === 0) {
            showFeedbackModal('error', 'No Changes', 'You have not made any changes to save.');
            return;
        }

        var $btn = $(this);
        var originalBtnText = $btn.text();
        $btn.text('Saving...').prop('disabled', true);

        // Visual saving indicators
        getEditableNodes().each(function() {
            var field = $(this).attr('data-field');
            if (pendingChanges[field] !== undefined) {
                $(this).addClass('is-saving');
            }
        });
        $('.ce-live-edit-image-container').each(function() {
            var $img = $(this).find('img.ce-live-edit-image');
            var field = $img.attr('data-field');
            if (pendingChanges[field] !== undefined) {
                $(this).addClass('is-saving');
            }
        });

        var jwt = sessionStorage.getItem('jwt_auth') || '';

        $.ajax({
            url: AJAX_URL,
            method: 'POST',
            dataType: 'json',
            headers: {
                'X-JWT': jwt
            },
            data: {
                action: 'save_company_live_fields',
                nonce: NONCE,
                postid: postId,
                changes: JSON.stringify(pendingChanges)
            }
        }).done(function (resp) {
            $btn.text(originalBtnText).prop('disabled', false);

            if (resp && resp.success) {
                $('.is-saving').removeClass('is-saving').addClass('is-saved');
                
                setTimeout(function () {
                    $('.is-saved').removeClass('is-saved');
                }, 1500);

                // Update final image URLs returned by media library
                if (resp.data && resp.data.results) {
                    $.each(resp.data.results, function(field, res) {
                        if (res.status === 'updated_image') {
                            $('img.ce-live-edit-image[data-field="' + field + '"]').attr('src', res.value);
                        }
                    });
                }

                showFeedbackModal('success', 'Changes Saved', 'Your changes have been saved successfully.');
                pendingChanges = {};
                setEditableState(false);
            } else {
                $('.is-saving').removeClass('is-saving').addClass('is-error');
                var msg = (resp && resp.data && resp.data.message) ? resp.data.message : 'An error occurred while saving.';
                showFeedbackModal('error', 'Save Failed', msg);
            }
        }).fail(function (xhr) {
            $btn.text(originalBtnText).prop('disabled', false);
            $('.is-saving').removeClass('is-saving').addClass('is-error');

            var msg = 'A connection or server error occurred.';
            if (xhr.responseJSON && xhr.responseJSON.data && xhr.responseJSON.data.message) {
                msg = xhr.responseJSON.data.message;
            }
            showFeedbackModal('error', 'Save Failed', msg);
        });
    });

    $(document).on('keydown', '.ce-live-edit[contenteditable="true"]', function (e) {
        var $el = $(this);
        var multiline = String($el.data('multiline')) === '1';

        if (!multiline && e.key === 'Enter') {
            e.preventDefault();
            $(this).blur();
        }
    });

    window.initCompanyToolbar();
});
