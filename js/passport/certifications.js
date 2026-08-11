const CATEGORY_EMOJI = {
    "Sustainability": "🌱",
    "Organic": "🌿",
    "Food Safety": "🛡️",
    "Ethical": "🤝",
    "Animal Welfare": "🐄",
    "Seafood": "🐟",
    "Protected Origin": "🇪🇺",
    "Wine": "🍷",
    "Religious": "☪️",
    "Custom": "🏷️"
};

const CERTIFICATION_REGISTRY = [
  {
    id: "rainforest-alliance",
    value: "Rainforest Alliance",
    category: "Sustainability",
    icon: "rainforest-alliance.svg",
    aliases: ["RA"],
    website: "https://www.rainforest-alliance.org/"
},
{
    id: "msc",
    value: "Marine Stewardship Council (MSC)",
    category: "Sustainability",
    icon: "msc.svg",
    aliases: ["MSC"],
    website: "https://www.msc.org/"
},
{
    id: "asc",
    value: "Aquaculture Stewardship Council (ASC)",
    category: "Sustainability",
    icon: "asc.svg",
    aliases: ["ASC"],
    website: "https://www.asc-aqua.org/"
},
{
    id: "friend-of-the-sea",
    value: "Friend of the Sea",
    category: "Sustainability",
    icon: "friend-of-the-sea.svg",
    website: "https://friendofthesea.org/"
},
{
    id: "fsc",
    value: "FSC",
    category: "Sustainability",
    icon: "fsc.svg",
    website: "https://fsc.org/"
},
{
    id: "pefc",
    value: "PEFC",
    category: "Sustainability",
    icon: "pefc.svg",
    website: "https://www.pefc.org/"
},
{
    id: "rspo",
    value: "RSPO",
    category: "Sustainability",
    icon: "rspo.svg",
    website: "https://rspo.org/"
},
{
    id: "bonsucro",
    value: "Bonsucro",
    category: "Sustainability",
    icon: "bonsucro.svg",
    website: "https://bonsucro.com/"
},
{
    id: "iscc-plus",
    value: "ISCC PLUS",
    category: "Sustainability",
    icon: "iscc-plus.svg",
    website: "https://www.iscc-system.org/"
},
{
    id: "carbon-trust",
    value: "Carbon Trust",
    category: "Sustainability",
    icon: "carbon-trust.svg",
    website: "https://www.carbontrust.com/"
},
{
    id: "eu-organic",
    value: "EU Organic",
    category: "Organic",
    icon: "eu-organic.svg"
},
{
    id: "usda-organic",
    value: "USDA Organic",
    category: "Organic",
    icon: "usda-organic.svg"
},
{
    id: "jas-organic",
    value: "JAS Organic",
    category: "Organic",
    icon: "jas.svg"
},
{
    id: "demeter",
    value: "Demeter",
    category: "Organic",
    icon: "demeter.svg"
},
{
    id: "bio-suisse",
    value: "Bio Suisse",
    category: "Organic",
    icon: "bio-suisse.svg"
},
{
    id: "soil-association",
    value: "Soil Association Organic",
    category: "Organic",
    icon: "soil-association.svg"
},
{
    id: "fssc22000",
    value: "FSSC 22000",
    category: "Food Safety",
    icon: "fssc22000.svg"
},
{
    id: "iso22000",
    value: "ISO 22000",
    category: "Food Safety",
    icon: "iso22000.svg"
},
{
    id: "brcgs",
    value: "BRCGS",
    category: "Food Safety",
    icon: "brcgs.svg"
},
{
    id: "ifs-food",
    value: "IFS Food",
    category: "Food Safety",
    icon: "ifs.svg"
},
{
    id: "sqf",
    value: "SQF",
    category: "Food Safety",
    icon: "sqf.svg"
},
{
    id: "haccp",
    value: "HACCP",
    category: "Food Safety",
    icon: "haccp.svg"
},
{
    id: "fairtrade",
    value: "Fairtrade",
    category: "Ethical",
    icon: "fairtrade.svg"
},
{
    id: "fair-for-life",
    value: "Fair for Life",
    category: "Ethical",
    icon: "fair-for-life.svg"
},
{
    id: "sa8000",
    value: "SA8000",
    category: "Ethical",
    icon: "sa8000.svg"
},
{
    id: "sedex",
    value: "Sedex",
    category: "Ethical",
    icon: "sedex.svg"
},
{
    id: "smeta",
    value: "SMETA",
    category: "Ethical",
    icon: "smeta.svg"
},
{
    id: "b-corp",
    value: "B Corp",
    category: "Ethical",
    icon: "bcorp.svg"
},
{
    id: "certified-humane",
    value: "Certified Humane",
    category: "Animal Welfare",
    icon: "certified-humane.svg"
},
{
    id: "rspca-assured",
    value: "RSPCA Assured",
    category: "Animal Welfare",
    icon: "rspca.svg"
},
{
    id: "animal-welfare-approved",
    value: "Animal Welfare Approved",
    category: "Animal Welfare",
    icon: "awa.svg"
},
{
    id: "dop",
    value: "DOP",
    category: "Protected Origin",
    icon: "dop.svg"
},
{
    id: "pdo",
    value: "PDO",
    category: "Protected Origin",
    icon: "pdo.svg"
},
{
    id: "igp",
    value: "IGP",
    category: "Protected Origin",
    icon: "igp.svg"
},
{
    id: "pgi",
    value: "PGI",
    category: "Protected Origin",
    icon: "pgi.svg"
},
{
    id: "doc",
    value: "DOC",
    category: "Wine",
    icon: "doc.svg"
},
{
    id: "docg",
    value: "DOCG",
    category: "Wine",
    icon: "docg.svg"
},
{
    id: "aoc",
    value: "AOC",
    category: "Wine",
    icon: "aoc.svg"
},
{
    id: "aop",
    value: "AOP",
    category: "Protected Origin",
    icon: "aop.svg"
},
{
    id: "do",
    value: "DO",
    category: "Wine",
    icon: "do.svg"
},
{
    id: "doca",
    value: "DOCa",
    category: "Wine",
    icon: "doca.svg"
},
{
    id: "halal",
    value: "Halal",
    category: "Religious",
    icon: "halal.svg"
},
{
    id: "kosher",
    value: "Kosher",
    category: "Religious",
    icon: "kosher.svg"
}
]
function getByValue(value) {
    if (!value)
        return null;
    const search = String(value).trim().toLowerCase();
    return CERTIFICATION_REGISTRY.find(cert => {
        if (cert.value.toLowerCase() === search)
            return true;
        if (cert.aliases && cert.aliases.some(a => a.toLowerCase() === search))
            return true;
        return false;
    }) || null;
}
function getById(id) {
    if (!id)
        return null;
    return CERTIFICATION_REGISTRY.find(cert =>
        cert.id === id
    ) || null;
}
function isKnown(value) {
    return getByValue(value) !== null;
}
function getCategory(value) {
    const cert = getByValue(value);
    return cert
        ? cert.category
        : "Custom";
}
function getIcon(value) {
    const cert = getByValue(value);
    return cert
        ? cert.icon
        : null;
}
function getEmoji(value) {
    const category = getCategory(value);
    return CATEGORY_EMOJI[category] || "🏷️";
}
function enrich(productCertification) {
    const definition = getByValue(productCertification.value);
    if (!definition)
        return {
            ...productCertification,
            category: "Custom",
            emoji: "🏷️",
            known: false
        };
    return {
        ...productCertification,
        ...definition,
        emoji: CATEGORY_EMOJI[definition.category],
        known: true
    };
}
function enrichAll(certifications) {

    if (!Array.isArray(certifications))
        return [];

    return certifications.map(enrich);

}
window.ChefChainCertifications = {
    registry: CERTIFICATION_REGISTRY,
    categoryEmoji: {
        "Sustainability": "🌱",
        "Organic": "🌿",
        "Food Safety": "🛡️",
        "Ethical": "🤝",
        "Animal Welfare": "🐄",
        "Seafood": "🐟",
        "Protected Origin": "🇪🇺",
        "Wine": "🍷",
        "Religious": "☪️",
        "Quality": "⭐",
        "Custom": "🏷️"
    },
    getByValue,
    getById,
    getCategory,
    getIcon,
    getEmoji,
    isKnown,
    enrich,
    enrichAll
};





