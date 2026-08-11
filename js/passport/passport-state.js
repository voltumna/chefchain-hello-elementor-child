window.ChefchainPassport = window.ChefchainPassport || {};
alert('test');
window.ChefchainPassport.state = {
  maps: [],
  markersArray: [],
  mapsInitialized: false,
  productJson: null,
  activeTemplate: 'default_template',
  inlineEditingEnabled: false,
  pendingInlineChanges: {},
  ajaxUrl: (typeof CCVARS === 'object' && CCVARS.ajaxUrl)
    ? CCVARS.ajaxUrl
    : '/wp-admin/admin-ajax.php'
};

window.ChefchainPassport.config = {
  TEMPLATE_FOLDER_MAP: {
    back_to_the_roots: 'back_to_the_roots_template',
    flavors_unfolded: 'flavors_unfolded_template',
    the_transparent_table: 'transparent_table_template',
    producer_default: 'default_template'
  },
  ALL_TEMPLATE_CLASSES: [
    'company-template-back_to_the_roots',
    'company-template-flavors_unfolded',
    'company-template-the_transparent_table',
    'company-template-producer_default'
  ],
  INLINE_FIELD_MAP: {
    '.name': 'name',
    '.descr': 'description',
    '.title': 'title',
    '.producerName': 'producer_name',
    '.producerStory': 'producer_story',
    '.ebdi': 'environmental_and_biodiversity_impact',
    '.aw': 'animal_welfare',
    '.si': 'social_impact',
    '.certifications': 'certifications'
  }
};