window.ChefchainPassport = window.ChefchainPassport || {};
window.ChefchainPassport.state = window.ChefchainPassport.state || {};
alert('test2');
(function(ns){
  const state = ns.state;

  ns.showContent = function() {
    document.body.classList.remove('chefchain-loading');
    document.body.classList.add('chefchain-ready');
  };

  ns.loadProductData = function(id) {
    if (!id) {
      console.error('No product ID found in URL');
      ns.showContent();
      return;
    }

    jQuery.getJSON('/getItemsInfo.php?id=' + encodeURIComponent(id))
      .done(function(data) {
        state.productJson = data;

        const companyName = data?.additionalFields?.company || '';
        const producerName = data?.additionalFields?.producer?.name || '';
        const producerWeb = data?.additionalFields?.producer?.website || '';
        const producerStory = data?.additionalFields?.producer?.story || '';

        document.cookie = companyName
          ? 'chefchain_company=' + encodeURIComponent(companyName) + '; path=/; max-age=3600'
          : 'chefchain_company=; path=/; max-age=0';

        if (typeof ns.applyCorrectTemplate === 'function') {
          ns.applyCorrectTemplate(companyName);
        } else {
          ns.showContent();
        }

        jQuery('.name').text(data.name || '').data('original-value', data.name || '');
        jQuery('.descr').text(data.description || '').data('original-value', data.description || '');
        jQuery('.title').text(data.additionalFields?.title || '').data('original-value', data.additionalFields?.title || '');
        jQuery('.producerName').text(producerName || '').data('original-value', producerName || '');
        jQuery('.producerStory').text(producerStory || '').data('original-value', producerStory || '');

        jQuery('.producerWebsite').html(
          producerWeb
            ? '<a href="' + ns.escapeHtml(producerWeb) + '" target="_blank" rel="noopener noreferrer">' + ns.escapeHtml(producerWeb) + '</a>'
            : ''
        );

        if (typeof ns.checkPassportOwnerPermission === 'function') {
          ns.checkPassportOwnerPermission();
        }

        if (typeof ns.applyInlineEditingPermissions === 'function') {
          ns.applyInlineEditingPermissions();
        }

        if (typeof ns.updateInlineToolbarState === 'function') {
          ns.updateInlineToolbarState();
        }

        ns.showContent();
      })
      .fail(function() {
        state.activeTemplate = 'default_template';
        ns.showContent();

        if (typeof ns.tryRenderMarker === 'function') {
          ns.tryRenderMarker();
        }
      });
  };

  jQuery(function() {
    if (typeof ns.initInlineEditing === 'function') {
      ns.initInlineEditing();
    }

    ns.loadProductData(ns.getProductFromURL());
  });
})(window.ChefchainPassport);