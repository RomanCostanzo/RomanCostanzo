// Prices, official sentences and links live here.
// To update the site after Jan 31, 2027: change the values below, then change the same words in index.html
// (or run: node qa/tools/apply-config.js). Prices never change by themselves.
export const LINKS = {
  osEtsy: 'https://www.etsy.com/listing/4641078231/etsy-profit-tracker-spreadsheet-fee',
  osGumroad: 'https://romancostanzo.gumroad.com/l/sgxngr',
  adsEtsy: 'https://www.etsy.com/listing/4642688726/etsy-ads-break-even-calculator-roas-max',
  freeGumroad: 'https://romancostanzo.gumroad.com/l/ezdwn',
  instagram: 'https://www.instagram.com/romanempiretools/',
  tiktok: 'https://www.tiktok.com/@romanempiretools',
};

export const TEXT = {
  productName: 'Etsy Seller Profit & Pricing OS, Rex Edition',
  priceLine: 'Etsy launch price $19 until Jan 31, 2027. Full price $29 (Gumroad now, Etsy after). Same file. USD.',
  euroLine: 'If you see euros, that is conversion plus VAT where required. It is not a second price.',
  exampleLabel: 'Illustrative example, not a customer result',
  adsCard: 'Rex Ads Break-Even Calculator, $9.99. Not the Profit & Pricing OS. Break-even ROAS, max CPC, and an ads verdict only. No Rex File Review.',
  priceOs: '$19',
  priceAds: '$9.99',
  priceFree: '$0+',
  ctaHeader: 'Rex Edition · $19',
  ctaOs: 'Get the Rex Edition · $19',
  ctaOsEtsy: 'Get it on Etsy · $19',
  ctaOsGumroad: 'Gumroad · $29',
  ctaAds: 'Get it on Etsy · $9.99',
  ctaAdsLong: 'Get the Ads Calculator · $9.99',
  footOsEtsy: 'Etsy $19',
  footOsGumroad: 'Gumroad $29',
  footAds: 'Etsy $9.99',
  footFree: 'Gumroad $0+',
  sceneLaunch: 'Etsy launch price $19 until Jan 31, 2027',
  faqPriceQuestion: 'Why $19 on Etsy and $29 on Gumroad?',
};

// The illustrative example used by the hero, the doors and the social scenes.
export const EXAMPLE = { sales: 820, bank: 690, leak: 130, leaks: [78, 32, 20] };

export const COLORS = {
  gold: '#e8b01c', gold2: '#fad65a', stone: '#d4af37', stoneLight: '#ffd56b', stoneDark: '#8f6a14',
};

// Keeps marked elements in step with the values above. Never touches unmarked copy.
export function applyConfig(root = document) {
  root.querySelectorAll('[data-text]').forEach(el => {
    const v = TEXT[el.dataset.text];
    if (v !== undefined && el.textContent !== v) el.textContent = v;
  });
  root.querySelectorAll('[data-link]').forEach(el => {
    const v = LINKS[el.dataset.link];
    if (v && el.getAttribute('href') !== v) el.setAttribute('href', v);
  });
}
