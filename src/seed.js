'use strict';

/**
 * Seed data for the Protocol app.
 * Reference data (retailers, supplements, library, coaches) is refreshed from
 * this file on every boot, so editing it updates existing installs too.
 * User data (accounts, protocols, orders) is never touched by re-seeding.
 */

// freeShipOver / shipping power the smart restock engine:
// "Store B is cheaper if you add one more item for free shipping."
const RETAILERS = [
  { key: 'mr', name: 'Mr Supplement',       mark: 'MS', url: 'https://www.mrsupplement.com.au',      freeShipOver: 99,  shipping: 9.95 },
  { key: 'es', name: 'Elite Supps',         mark: 'ES', url: 'https://www.elitesupps.com.au',        freeShipOver: 100, shipping: 9.95 },
  { key: 'nw', name: 'Nutrition Warehouse', mark: 'NW', url: 'https://www.nutritionwarehouse.com.au', freeShipOver: 99,  shipping: 7.95 },
  { key: 'sm', name: 'Supplement Mart',     mark: 'SM', url: 'https://www.supplementmart.com.au',    freeShipOver: 99,  shipping: 9.95 },
  { key: 'cw', name: 'Chemist Warehouse',   mark: 'CW', url: 'https://www.chemistwarehouse.com.au',  freeShipOver: 50,  shipping: 8.95 },
  { key: 'ih', name: 'iHerb',               mark: 'iH', url: 'https://au.iherb.com',                 freeShipOver: 60,  shipping: 12.95 }
];

// Serving frequencies. factor = fraction of days the dose is taken.
// "training" assumes ~4 sessions/week.
const FREQUENCIES = [
  { key: 'daily',    label: 'Daily',            factor: 1 },
  { key: 'training', label: 'Training days',    factor: 4 / 7 },
  { key: '3x',       label: '3× per week',      factor: 3 / 7 }
];

// Goals users build routines around.
const GOALS = [
  { key: 'gym',       label: 'Gym performance',     icon: '🏋️' },
  { key: 'sleep',     label: 'Sleep hygiene',       icon: '😴' },
  { key: 'wellness',  label: 'General wellness',    icon: '🌿' },
  { key: 'hydration', label: 'Hydration',           icon: '💧' },
  { key: 'protein',   label: 'Protein intake',      icon: '🥩' },
  { key: 'budget',    label: 'Budget optimisation', icon: '💰' },
  { key: 'recovery',  label: 'Recovery',            icon: '🔄' },
  { key: 'cognition', label: 'Focus & cognition',   icon: '🧠' }
];

// servings = doses per pack; daily = doses consumed per scheduled day
const SUPPLEMENTS = [
  { id: 'creatine',     name: 'Creatine Monohydrate',  brand: 'Bulk Nutrients',     icon: '💪', category: 'Performance', serving: '5g',              servings: 60,  daily: 1, prices: { mr: 39.95, es: 34.95, nw: 37.90, sm: 36.50, cw: 42.00, ih: 38.20 } },
  { id: 'whey',         name: 'Whey Protein Isolate',  brand: 'Optimum Nutrition',  icon: '🥛', category: 'Performance', serving: '1 scoop',         servings: 66,  daily: 1, prices: { mr: 119.95, es: 109.95, nw: 104.90, sm: 112.00, cw: 106.50, ih: 115.30 } },
  { id: 'prework',      name: 'Pre-Workout (Stim)',    brand: 'Ghost Legend',       icon: '🚀', category: 'Performance', serving: '1 scoop pre',     servings: 30,  daily: 1, prices: { mr: 69.95, es: 59.95, nw: 64.90, sm: 62.00, cw: 72.00, ih: 66.40 } },
  { id: 'mag',          name: 'Magnesium Glycinate',   brand: 'Thorne',             icon: '🌙', category: 'Sleep',       serving: '2 caps nightly',  servings: 30,  daily: 1, prices: { mr: 32.90, es: 31.50, nw: 29.90, sm: 33.00, cw: 34.95, ih: 30.40 } },
  { id: 'lions',        name: "Lion's Mane Extract",   brand: 'Teelixir',           icon: '🧠', category: 'Cognition',   serving: '2 caps',          servings: 60,  daily: 2, prices: { mr: 44.95, es: 42.00, nw: 39.95, sm: 41.50, cw: 46.00, ih: 43.10 } },
  { id: 'd3k2',         name: 'Vitamin D3 + K2',       brand: 'NOW Foods',          icon: '☀️', category: 'Longevity',   serving: '1 cap',           servings: 120, daily: 1, prices: { mr: 26.95, es: 25.50, nw: 24.95, sm: 27.00, cw: 23.90, ih: 22.80 } },
  { id: 'ashwa',        name: 'Ashwagandha KSM-66',    brand: 'Switch Nutrition',   icon: '🌿', category: 'Sleep',       serving: '1 cap',           servings: 60,  daily: 1, prices: { mr: 34.95, es: 33.00, nw: 31.90, sm: 35.00, cw: 36.50, ih: 32.20 } },
  { id: 'ltheanine',    name: 'L-Theanine 200mg',      brand: 'NOW Foods',          icon: '🍵', category: 'Cognition',   serving: '1 cap',           servings: 90,  daily: 1, prices: { mr: 24.95, es: 23.50, nw: 22.90, sm: 25.00, cw: 26.00, ih: 21.40 } },
  { id: 'alphagpc',     name: 'Alpha GPC 300mg',       brand: 'Double Wood',        icon: '⚡', category: 'Cognition',   serving: '1 cap',           servings: 60,  daily: 1, prices: { mr: 49.95, es: 47.00, nw: 45.90, sm: 48.00, cw: 52.00, ih: 44.30 } },
  { id: 'tyrosine',     name: 'L-Tyrosine 500mg',      brand: 'Bulk Nutrients',     icon: '🔬', category: 'Cognition',   serving: '2 caps AM',       servings: 60,  daily: 2, prices: { mr: 27.95, es: 26.00, nw: 24.90, sm: 28.00, cw: 29.50, ih: 25.10 } },
  { id: 'beta',         name: 'Beta-Alanine',          brand: 'Optimum Nutrition',  icon: '🔥', category: 'Performance', serving: '3g pre',          servings: 50,  daily: 1, prices: { mr: 36.95, es: 34.00, nw: 32.90, sm: 35.50, cw: 38.00, ih: 33.20 } },
  { id: 'tart',         name: 'Tart Cherry Extract',   brand: 'Herbs of Gold',      icon: '🍒', category: 'Performance', serving: '2 caps',          servings: 60,  daily: 2, prices: { mr: 33.95, es: 31.50, nw: 29.90, sm: 32.00, cw: 34.50, ih: 30.80 } },
  { id: 'omega',        name: 'Omega-3 Fish Oil',      brand: 'Nordic Naturals',    icon: '🐟', category: 'Longevity',   serving: '2 caps',          servings: 120, daily: 2, prices: { mr: 42.95, es: 40.00, nw: 38.90, sm: 41.00, cw: 44.00, ih: 36.50 } },
  { id: 'zinc',         name: 'Zinc Picolinate',       brand: 'Thorne',             icon: '🛡️', category: 'Longevity',   serving: '1 cap',           servings: 60,  daily: 1, prices: { mr: 21.95, es: 20.50, nw: 19.90, sm: 22.00, cw: 18.95, ih: 17.80 } },
  { id: 'creatinehcl',  name: 'Creatine HCL',          brand: 'ATP Science',        icon: '💧', category: 'Performance', serving: '3g',              servings: 90,  daily: 1, prices: { mr: 44.95, es: 42.50, nw: 41.90, sm: 43.00, cw: 46.50, ih: 40.20 } },
  { id: 'melatonin',    name: 'Melatonin 3mg',         brand: 'Herbs of Gold',      icon: '😴', category: 'Sleep',       serving: '1 tab nightly',   servings: 60,  daily: 1, prices: { mr: 18.95, es: 17.50, nw: 16.90, sm: 19.00, cw: 15.95, ih: 16.20 } },
  { id: 'collagen',     name: 'Collagen Peptides',     brand: 'Nutra Organics',     icon: '✨', category: 'Longevity',   serving: '1 scoop',         servings: 30,  daily: 1, prices: { mr: 49.95, es: 47.00, nw: 44.90, sm: 46.50, cw: 51.00, ih: 45.30 } },
  { id: 'caffltheanine',name: 'Caffeine + L-Theanine', brand: 'Double Wood',        icon: '☕', category: 'Cognition',   serving: '1 cap AM',        servings: 120, daily: 1, prices: { mr: 29.95, es: 27.50, nw: 26.90, sm: 28.50, cw: 31.00, ih: 25.40 } },
  { id: 'rhodiola',     name: 'Rhodiola Rosea',        brand: 'Gaia Herbs',         icon: '🏔️', category: 'Cognition',   serving: '1 cap AM',        servings: 60,  daily: 1, prices: { mr: 31.95, es: 29.50, nw: 28.90, sm: 30.50, cw: 33.00, ih: 27.40 } },
  { id: 'electrolytes', name: 'Electrolyte Complex',   brand: 'LMNT',               icon: '🧂', category: 'Performance', serving: '1 stick',         servings: 30,  daily: 1, prices: { mr: 45.00, es: 43.00, nw: 41.90, sm: 44.00, cw: 46.00, ih: 42.50 } },
  { id: 'glycine',      name: 'Glycine 1000mg',        brand: 'NOW Foods',          icon: '🌌', category: 'Sleep',       serving: '3g nightly',      servings: 60,  daily: 1, prices: { mr: 22.95, es: 21.00, nw: 19.90, sm: 21.50, cw: 23.00, ih: 18.90 } },
  { id: 'curcumin',     name: 'Curcumin + Piperine',   brand: 'Thorne',             icon: '🟡', category: 'Longevity',   serving: '2 caps',          servings: 60,  daily: 2, prices: { mr: 38.95, es: 36.50, nw: 34.90, sm: 36.00, cw: 39.50, ih: 33.80 } },
  { id: 'citrulline',   name: 'L-Citrulline Malate',   brand: 'Bulk Nutrients',     icon: '🩸', category: 'Performance', serving: '6g pre',          servings: 50,  daily: 1, prices: { mr: 34.95, es: 32.50, nw: 30.90, sm: 33.00, cw: 36.00, ih: 31.20 } },
  { id: 'plantprotein', name: 'Plant Protein',         brand: 'PranaOn',            icon: '🌱', category: 'Performance', serving: '1 scoop',         servings: 33,  daily: 1, prices: { mr: 59.95, es: 54.95, nw: 52.90, sm: 56.00, cw: 57.95, ih: 49.80 } },
  { id: 'b12',          name: 'Vitamin B12 1000mcg',   brand: "Nature's Own",       icon: '🔋', category: 'Longevity',   serving: '1 tab',           servings: 100, daily: 1, prices: { mr: 15.95, es: 14.50, nw: 13.90, sm: 15.00, cw: 11.95, ih: 12.40 } }
];

const CATEGORIES = ['Sleep', 'Cognition', 'Performance', 'Longevity'];

/**
 * The Library: expert stacks + protocol templates.
 * type: 'stack' (curated combos) | 'template' (goal-based routines)
 * goal: CSS tag colour · goalKey: filter key · author: coach attribution
 * freq: default serving frequency per supplement (others default to 'daily')
 */
const LIBRARY = [
  // ---- Expert stacks ----
  { id: 'sleep',   type: 'stack', name: 'Deep Sleep Protocol',        tag: 'Recovery',    goal: 'recovery',    goalKey: 'sleep',     supps: ['mag', 'ashwa', 'ltheanine'],            desc: 'Optimise sleep architecture and wake up restored.' },
  { id: 'focus',   type: 'stack', name: 'Focus & Flow Protocol',      tag: 'Cognition',   goal: 'cognition',   goalKey: 'cognition', supps: ['lions', 'alphagpc', 'tyrosine'],        desc: 'Sharpen focus and sustain deep work for hours.' },
  { id: 'recover', type: 'stack', name: 'Athletic Recovery Protocol', tag: 'Performance', goal: 'performance', goalKey: 'recovery',  supps: ['creatine', 'beta', 'tart'],             desc: 'Reduce soreness, rebuild faster, perform harder.' },
  { id: 'longev',  type: 'stack', name: 'Longevity Foundation',       tag: 'Longevity',   goal: 'recovery',    goalKey: 'wellness',  supps: ['omega', 'd3k2', 'curcumin'],            desc: 'The daily base layer for healthspan and resilience.' },
  { id: 'calm',    type: 'stack', name: 'Calm & Resilience Protocol', tag: 'Recovery',    goal: 'cognition',   goalKey: 'wellness',  supps: ['ashwa', 'rhodiola', 'glycine'],         desc: 'Blunt stress, steady energy, sleep deeper.' },
  { id: 'power',   type: 'stack', name: 'Power Output Protocol',      tag: 'Performance', goal: 'performance', goalKey: 'gym',       supps: ['creatine', 'citrulline', 'electrolytes'], freq: { citrulline: 'training', electrolytes: 'training' }, desc: 'Pump, power and endurance for hard training blocks.' },

  // ---- Protocol templates (goal-based routines) ----
  { id: 'strength',       type: 'template', name: 'Strength Athlete',        tag: 'Gym',      goal: 'performance', goalKey: 'gym',      author: 'Dr. Lena Marsh',
    supps: ['creatine', 'whey', 'prework', 'electrolytes', 'mag'], freq: { whey: 'training', prework: 'training', electrolytes: 'training' },
    desc: 'The complete base for lifters chasing progressive overload.' },
  { id: 'budgetstrength', type: 'template', name: 'Budget Strength Stack',   tag: 'Budget',   goal: 'budget',      goalKey: 'budget',   author: 'Jake Holloway',
    supps: ['creatine', 'whey', 'caffltheanine', 'electrolytes', 'mag'], freq: { whey: 'training', electrolytes: 'training' },
    desc: "Maximum strength-per-dollar. Nothing you don't need." },
  { id: 'studentsleep',   type: 'template', name: 'Student Sleep Stack',     tag: 'Sleep',    goal: 'recovery',    goalKey: 'sleep',    author: 'Priya Nair',
    supps: ['mag', 'ltheanine', 'melatonin'],
    desc: 'Cheap, simple, effective. Fix sleep before exams do damage.' },
  { id: 'budgetlifter',   type: 'template', name: 'Budget Lifter',           tag: 'Budget',   goal: 'budget',      goalKey: 'budget',
    supps: ['creatine', 'caffltheanine', 'electrolytes'], freq: { electrolytes: 'training' },
    desc: 'Creatine, caffeine and hydration — the 90% solution when money is tight.' },
  { id: 'injured',        type: 'template', name: 'Injury Recovery',         tag: 'Recovery', goal: 'recovery',    goalKey: 'recovery', author: 'Dr. Lena Marsh',
    supps: ['collagen', 'curcumin', 'omega', 'tart'],
    desc: 'Support tissue repair and manage inflammation while you rebuild.' },
  { id: 'vegan',          type: 'template', name: 'Vegan Essentials',        tag: 'Vegan',    goal: 'wellness',    goalKey: 'wellness',
    supps: ['plantprotein', 'creatine', 'b12', 'd3k2'],
    desc: 'Plant-based coverage for the common gaps — protein, B12, D3.' },
  { id: 'stimfree',       type: 'template', name: 'Stim-Free Pre-Workout',   tag: 'Gym',      goal: 'performance', goalKey: 'gym',
    supps: ['citrulline', 'beta', 'electrolytes', 'tyrosine'], freq: { citrulline: 'training', beta: 'training', electrolytes: 'training', tyrosine: 'training' },
    desc: 'Pump, endurance and drive — without the caffeine crash.' },
  { id: 'tested',         type: 'template', name: 'Tested Athlete',          tag: 'Tested',   goal: 'wellness',    goalKey: 'gym',      author: 'Dr. Lena Marsh',
    supps: ['creatine', 'whey', 'electrolytes', 'd3k2'], freq: { whey: 'training', electrolytes: 'training' },
    desc: 'Batch-tested staples only — safe for HASTA / Informed Sport athletes.' }
];

const COACHES = [
  { id: 'lena',  name: 'Dr. Lena Marsh',  initials: 'LM', credential: 'Sports Nutritionist · ISSN Certified', speciality: 'Athletic performance & recovery', quote: 'The best protocol is the one you actually follow.', bio: 'Lena has worked with national-level endurance athletes for over a decade, translating the research into stacks people can sustain in the real world.' },
  { id: 'jake',  name: 'Jake Holloway',   initials: 'JH', credential: 'Functional Medicine Coach',            speciality: 'Cognitive performance & longevity', quote: 'Most people are one protocol away from feeling completely different.', bio: 'Jake blends functional medicine with practical biohacking, helping founders and high-performers dial in focus, energy and sleep.' },
  { id: 'priya', name: 'Priya Nair',      initials: 'PN', credential: 'Integrative Health Practitioner',       speciality: 'Hormonal health & sleep optimisation', quote: 'Your stack should work as a system, not a collection of random pills.', bio: 'Priya specialises in hormonal health and circadian biology, building protocols that respect the body as an interconnected system.' }
];

const TESTIMONIALS = [
  { initials: 'JL', name: 'James L.', role: 'Competitive Cyclist',  quote: "I used to run out of creatine every 6 weeks. Haven't missed a dose since I started following my Protocol." },
  { initials: 'SR', name: 'Sarah R.', role: 'Personal Trainer',     quote: "I send the protocol library to every new client. It's the clearest supplement resource I've found." },
  { initials: 'MT', name: 'Marcus T.', role: 'Software Engineer',   quote: "Set up my protocol in 10 minutes. Now I just get the reminder, click reorder, done." }
];

/**
 * Demo account. Password: protocol (hashed at seed time in store.js).
 */
const DEMO_USER = {
  name: 'James Lawson',
  email: 'demo@protocol.health',
  password: 'protocol',
  plan: 'pro'
};

// Varied supply levels + frequencies so healthy/low/critical states and the
// frequency maths are all visible on first load.
const DEMO_PROTOCOL = [
  { suppId: 'creatine', pct: 0.60, frequency: 'daily' },
  { suppId: 'whey',     pct: 0.45, frequency: 'training' },
  { suppId: 'mag',      pct: 0.20, frequency: 'daily' },
  { suppId: 'lions',    pct: 0.08, frequency: 'daily' },
  { suppId: 'd3k2',     pct: 0.82, frequency: 'daily' }
];

const DEFAULT_SETTINGS = { restockMode: 'approve', alertDays: 7 };

module.exports = {
  RETAILERS, FREQUENCIES, GOALS, SUPPLEMENTS, CATEGORIES, LIBRARY, COACHES, TESTIMONIALS,
  DEMO_USER, DEMO_PROTOCOL, DEFAULT_SETTINGS
};
