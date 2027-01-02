// The fields of industry an analyst covers (decisions 173 and 201), used by the tools and by the page where an owner sets them (decision 255).
import { fourDigits } from './classify.js';

/** The fields: what a reader sees, the industry codes of the SEC (the first range that holds a code wins), and the companies whose code hides what they do. */
export const FIELDS = {
  chips: { name: 'chips and memory', codes: [[3559], [3674], [3825, 3827]], ids: ['sandisk', 'western-digital', 'entegris', 'mks'] },
  computers: { name: 'computers, networks and electronics', codes: [[3570, 3579], [3660, 3679]], ids: ['corning', 'keysight', 'cdw', 'td-synnex', 'te-connectivity', 'zebra-technologies', 'arrow-electronics', 'avnet', 'garmin', 'dolby'] },
  internet: { name: 'internet, media and telecoms', codes: [[7370], [2700, 2799], [4800, 4899], [7310, 7319], [7800, 7999]], ids: ['uber', 'doordash', 'ebay', 'reddit', 'lyft', 'instacart', 'costar'] },
  software: { name: 'software and business services', codes: [[7371, 7379]], ids: ['palo-alto-networks', 'fortinet', 'paychex', 'roper', 'zoom', 'akamai', 'broadridge', 'fico', 'accenture', 'booz-allen-hamilton', 'genpact', 'maximus'] },
  care: { name: 'medical devices and care', codes: [[2835], [3840, 3851], [5047], [5122], [5912], [6324], [8000, 8099]], ids: ['thermo-fisher', 'danaher', 'agilent', 'abbott', 'illumina', 'mettler-toledo', 'revvity', 'bruker'] },
  medicines: { name: 'medicines and biotech', codes: [[2830, 2836], [8731]], ids: [] },
  payments: { name: 'payments, exchanges and insurers', codes: [[6199, 6200], [6300, 6499], [7320, 7323]], ids: ['mastercard', 'paypal', 'block', 'msci', 'corpay', 'visa', 'affirm', 'verisk', 'shift4', 'fis', 'factset'] },
  property: { name: 'property, hotels and travel', codes: [[6500, 6599], [6798], [7000, 7019], [4400, 4599], [4700, 4799]], ids: ['airbnb', 'vail-resorts'] },
  oil: { name: 'oil and gas', codes: [[1200, 1399], [2900, 2999], [3533], [4600, 4699], [4922, 4924], [5170, 5179], [6792]], ids: [] },
  banks: { name: 'banks, brokers and fund managers', codes: [[6000, 6799]], ids: ['lpl-financial'] },
  vehicles: { name: 'planes, defence, space and cars', codes: [[3711, 3716], [3720, 3769], [3812]], ids: ['howmet', 'ge-aerospace', 'axon', 'woodward', 'leidos', 'curtiss-wright'] },
  shops: { name: 'shops and restaurants', codes: [[5200, 5999]], ids: [] },
  power: { name: 'power and materials', codes: [[4900, 4949], [4960, 4999], [1000, 1099], [1400, 1499], [2400, 2499], [2600, 2829], [2850, 2899], [3030, 3399]], ids: ['ge-vernova', 'bloom-energy', 'ecolab', 'atmos-energy', 'amcor', 'nextpower'] },
  goods: { name: 'food, household goods and clothing', codes: [[1, 999], [2000, 2399], [2500, 2599], [2840, 2844], [3000, 3029], [3100, 3199], [3630, 3659], [3900, 3999], [5140, 5159], [5180, 5199]], ids: ['tapestry', 'capri', 'newell-brands', 'wd-40'] },
  machines: { name: 'machinery, building, rail and services to industry', codes: [[1, 9999]], ids: ['fastenal', 'cintas', 'three-m', 'wabtec', 'veralto', 'expeditors', 'ch-robinson', 'hubbell', 'xpo', 'acuity', 'builders-firstsource', 'aramark', 'carlisle', 'mueller-industries', 'champion-homes', 'rxo', 'gxo-logistics'] },
};
/** Each analyst's fields: the main one first. `leans`: hopeful by nature (1), doubting (-1), or neither (0). */
export const COVERS = {
  nova: { leans: 1, fields: ['software', 'care', 'shops'] }, atlas: { leans: 0, fields: ['goods', 'software', 'machines'] }, vesper: { leans: -1, fields: ['banks', 'shops', 'chips'] },
  meridian: { leans: 0, fields: ['machines', 'banks', 'power'] }, tangent: { leans: 0, fields: ['internet', 'power', 'property'] },
  aurora: { leans: 1, fields: ['payments', 'banks', 'oil'] }, boreas: { leans: -1, fields: ['oil', 'vehicles', 'software'] }, comet: { leans: 1, fields: ['vehicles', 'internet', 'medicines'] },
  anvil: { leans: 1, fields: ['chips', 'computers', 'goods'] }, lantern: { leans: -1, fields: ['computers', 'internet', 'payments'] }, rampart: { leans: -1, fields: ['medicines', 'goods', 'care'] },
  prism: { leans: 0, fields: ['care', 'computers', 'property'] }, quarry: { leans: 0, fields: ['shops', 'payments', 'vehicles'] }, harbour: { leans: 0, fields: ['property', 'medicines', 'machines'] },
  pendulum: { leans: 0, fields: ['power', 'chips', 'oil'] },
};
/** The field of a company; `code`: its industry code. */
export function fieldOf(id, code) {
  const n = Number(fourDigits(code) ?? 0), own = Object.keys(FIELDS).find((k) => FIELDS[k].ids.includes(id));
  return own ?? Object.keys(FIELDS).find((k) => FIELDS[k].codes.some(([a, b = a]) => n >= a && n <= b)) ?? 'machines';
}
/** Does an analyst cover a company, by what its owner chose? set: { fields, stocks }. */
export const coversIt = (set, id, code) => Boolean(set.stocks?.includes(id) || set.fields?.includes(fieldOf(id, code)));
