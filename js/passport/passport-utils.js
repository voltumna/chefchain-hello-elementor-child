window.ChefchainPassport = window.ChefchainPassport || {};
alert('test3');
function normalizeCertifications(data){

    if(!data)
        return [];

    // New format
    if(Array.isArray(data))
        return data;

    // Old format
    return String(data)
        .split(/\r?\n|,/)
        .map(x=>x.trim())
        .filter(Boolean)
        .map(value=>({
            value: value,
            membership:"",
            url:""
        }));
}

(function(ns){
  ns.escapeHtml = function(str) {
    return String(str).replace(/[&<>"']/g, m => (
      { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;', "'":'&#039;' }[m]
    ));
  };

  ns.unescapeString = function(str) {
    if (typeof str !== 'string') return str;
    return str
      .replace(/\\\\/g, '\\')
      .replace(/\\"/g, '"')
      .replace(/\\'/g, "'")
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '\r')
      .replace(/\\t/g, '\t');
  };

  ns.getProductFromURL = function() {
    const path = window.location.pathname.replace(/\/+$/, '');
    const patterns = [
      /\/passport\/([^\/]+)$/i,
      /\/product-passport\/([^\/]+)$/i,
      /\/product-passport-copy\/([^\/]+)$/i
    ];

    for (const pattern of patterns) {
      const match = path.match(pattern);
      if (match && match[1]) return decodeURIComponent(match[1]);
    }

    return null;
  };

  ns.getField = function(obj, key) {
    const value =
      obj?.additionalFields?.[key] ??
      obj?.additionalFields?.producer?.[key] ??
      'No Data';

    return ns.unescapeString(value);
  };

  ns.formatEnvField = function(field, fallbackUnit) {
    if (!field) return 'No Data';

    if (field.value) {
      let out = field.value + ' ' + (field.unit || '');
      if (field.per) out += ' per ' + field.per;
      return out + ' ';
    }

    return field + ' ' + fallbackUnit;
  };

  ns.buildComparison = function(value, type) {
    if (value === null || value === undefined || isNaN(parseFloat(value))) return '';

    const num = parseFloat(value);
    let icon = '';
    let comparison = '';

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
  };
})(window.ChefchainPassport);