'use strict';

/**
 * Seed data for the Protocol app.
 * This is written into data/db.json on first boot. After that the live
 * file is the source of truth, so editing this file only affects fresh installs
 * (or after running `node server.js --reset`).
 */

const RETAILERS = [
  { key: 'mr', name: 'Mr Supplement',       mark: 'MS', url: 'https://www.mrsupplement.com.au' },
  { key: 'es', name: 'Elite Supps',         mark: 'ES', url: 'https://www.elitesupps.com.au' },
  { key: 'nw', name: 'Nutrition Warehouse', mark: 'NW', url: 'https://www.nutritionwarehouse.com.au' },
  { key: 'sm', name: 'Supplement Mart',     mark: 'SM', url: 'https://www.supplementmart.com.au' },
  { key: 'cw', name: 'Chemist Warehouse',   mark: 'CW', url: 'https://www.chemistwarehouse.com.au' },
  { key: 'ih', name: 'iHerb',               mark: 'iH', url: 'https://au.iherb.com' }
];

// servings = doses per pack; daily = doses consumed per day
const SUPPLEMENTS = [
  { id: 'creatine',     name: 'Creatine Monohydrate',  brand: 'Bulk Nutrients',     icon: '💪', category: 'Performance', serving: '5g daily',         servings: 60,  daily: 1, prices: { mr: 39.95, es: 34.95, nw: 37.90, sm: 36.50, cw: 42.00, ih: 38.20 } },
  { id: 'mag',          name: 'Magnesium Glycinate',   brand: 'Thorne',             icon: '🌙', category: 'Sleep',       serving: '2 caps nightly',   servings: 30,  daily: 1, prices: { mr: 32.90, es: 31.50, nw: 29.90, sm: 33.00, cw: 34.95, ih: 30.40 } },
  { id: 'lions',        name: "Lion's Mane Extract",   brand: 'Teelixir',           icon: '🧠', category: 'Cognition',   serving: '2 caps daily',     servings: 60,  daily: 2, prices: { mr: 44.95, es: 42.00, nw: 39.95, sm: 41.50, cw: 46.00, ih: 43.10 } },
  { id: 'd3k2',         name: 'Vitamin D3 + K2',       brand: 'NOW Foods',          icon: '☀️', category: 'Longevity',   serving: '1 cap daily',      servings: 120, daily: 1, prices: { mr: 26.95, es: 25.50, nw: 24.95, sm: 27.00, cw: 23.90, ih: 22.80 } },
  { id: 'ashwa',        name: 'Ashwagandha KSM-66',    brand: 'Switch Nutrition',   icon: '🌿', category: 'Sleep',       serving: '1 cap daily',      servings: 60,  daily: 1, prices: { mr: 34.95, es: 33.00, nw: 31.90, sm: 35.00, cw: 36.50, ih: 32.20 } },
  { id: 'ltheanine',    name: 'L-Theanine 200mg',      brand: 'NOW Foods',          icon: '🍵', category: 'Cognition',   serving: '1 cap daily',      servings: 90,  daily: 1, prices: { mr: 24.95, es: 23.50, nw: 22.90, sm: 25.00, cw: 26.00, ih: 21.40 } },
  { id: 'alphagpc',     name: 'Alpha GPC 300mg',       brand: 'Double Wood',        icon: '⚡', category: 'Cognition',   serving: '1 cap daily',      servings: 60,  daily: 1, prices: { mr: 49.95, es: 47.00, nw: 45.90, sm: 48.00, cw: 52.00, ih: 44.30 } },
  { id: 'tyrosine',     name: 'L-Tyrosine 500mg',      brand: 'Bulk Nutrients',     icon: '🔬', category: 'Cognition',   serving: '2 caps AM',        servings: 60,  daily: 2, prices: { mr: 27.95, es: 26.00, nw: 24.90, sm: 28.00, cw: 29.50, ih: 25.10 } },
  { id: 'beta',         name: 'Beta-Alanine',          brand: 'Optimum Nutrition',  icon: '🔥', category: 'Performance', serving: '3g pre-workout',   servings: 50,  daily: 1, prices: { mr: 36.95, es: 34.00, nw: 32.90, sm: 35.50, cw: 38.00, ih: 33.20 } },
  { id: 'tart',         name: 'Tart Cherry Extract',   brand: 'Herbs of Gold',      icon: '🍒', category: 'Performance', serving: '2 caps daily',     servings: 60,  daily: 2, prices: { mr: 33.95, es: 31.50, nw: 29.90, sm: 32.00, cw: 34.50, ih: 30.80 } },
  { id: 'omega',        name: 'Omega-3 Fish Oil',      brand: 'Nordic Naturals',    icon: '🐟', category: 'Longevity',   serving: '2 caps daily',     servings: 120, daily: 2, prices: { mr: 42.95, es: 40.00, nw: 38.90, sm: 41.00, cw: 44.00, ih: 36.50 } },
  { id: 'zinc',         name: 'Zinc Picolinate',       brand: 'Thorne',             icon: '🛡️', category: 'Longevity',   serving: '1 cap daily',      servings: 60,  daily: 1, prices: { mr: 21.95, es: 20.50, nw: 19.90, sm: 22.00, cw: 18.95, ih: 17.80 } },
  { id: 'creatinehcl',  name: 'Creatine HCL',          brand: 'ATP Science',        icon: '💧', category: 'Performance', serving: '3g daily',         servings: 90,  daily: 1, prices: { mr: 44.95, es: 42.50, nw: 41.90, sm: 43.00, cw: 46.50, ih: 40.20 } },
  { id: 'melatonin',    name: 'Melatonin 3mg',         brand: 'Herbs of Gold',      icon: '😴', category: 'Sleep',       serving: '1 tab nightly',    servings: 60,  daily: 1, prices: { mr: 18.95, es: 17.50, nw: 16.90, sm: 19.00, cw: 15.95, ih: 16.20 } },
  { id: 'collagen',     name: 'Collagen Peptides',     brand: 'Nutra Organics',     icon: '✨', category: 'Longevity',   serving: '1 scoop daily',    servings: 30,  daily: 1, prices: { mr: 49.95, es: 47.00, nw: 44.90, sm: 46.50, cw: 51.00, ih: 45.30 } },
  { id: 'caffltheanine',name: 'Caffeine + L-Theanine', brand: 'Double Wood',        icon: '☕', category: 'Cognition',   serving: '1 cap AM',         servings: 120, daily: 1, prices: { mr: 29.95, es: 27.50, nw: 26.90, sm: 28.50, cw: 31.00, ih: 25.40 } },
  { id: 'rhodiola',     name: 'Rhodiola Rosea',        brand: 'Gaia Herbs',         icon: '🏔️', category: 'Cognition',   serving: '1 cap AM',         servings: 60,  daily: 1, prices: { mr: 31.95, es: 29.50, nw: 28.90, sm: 30.50, cw: 33.00, ih: 27.40 } },
  { id: 'electrolytes', name: 'Electrolyte Complex',   brand: 'LMNT',               icon: '🧂', category: 'Performance', serving: '1 stick daily',    servings: 30,  daily: 1, prices: { mr: 45.00, es: 43.00, nw: 41.90, sm: 44.00, cw: 46.00, ih: 42.50 } },
  { id: 'glycine',      name: 'Glycine 1000mg',        brand: 'NOW Foods',          icon: '🌌', category: 'Sleep',       serving: '3g nightly',       servings: 60,  daily: 1, prices: { mr: 22.95, es: 21.00, nw: 19.90, sm: 21.50, cw: 23.00, ih: 18.90 } },
  { id: 'curcumin',     name: 'Curcumin + Piperine',   brand: 'Thorne',             icon: '🟡', category: 'Longevity',   serving: '2 caps daily',     servings: 60,  daily: 2, prices: { mr: 38.95, es: 36.50, nw: 34.90, sm: 36.00, cw: 39.50, ih: 33.80 } },
  { id: 'citrulline',   name: 'L-Citrulline Malate',   brand: 'Bulk Nutrients',     icon: '🩸', category: 'Performance', serving: '6g pre-workout',   servings: 50,  daily: 1, prices: { mr: 34.95, es: 32.50, nw: 30.90, sm: 33.00, cw: 36.00, ih: 31.20 } }
];

const CATEGORIES = ['Sleep', 'Cognition', 'Performance', 'Longevity'];

const LIBRARY = [
  { id: 'sleep',   name: 'Deep Sleep Protocol',       tag: 'Recovery',    supps: ['mag', 'ashwa', 'ltheanine'],   desc: 'Optimise sleep architecture and wake up restored.',     goal: 'recovery' },
  { id: 'focus',   name: 'Focus & Flow Protocol',     tag: 'Cognition',   supps: ['lions', 'alphagpc', 'tyrosine'], desc: 'Sharpen focus and sustain deep work for hours.',       goal: 'cognition' },
  { id: 'recover', name: 'Athletic Recovery Protocol',tag: 'Performance', supps: ['creatine', 'beta', 'tart'],    desc: 'Reduce soreness, rebuild faster, perform harder.',      goal: 'performance' },
  { id: 'longev',  name: 'Longevity Foundation',      tag: 'Longevity',   supps: ['omega', 'd3k2', 'curcumin'],   desc: 'The daily base layer for healthspan and resilience.',   goal: 'recovery' },
  { id: 'calm',    name: 'Calm & Resilience Protocol',tag: 'Recovery',    supps: ['ashwa', 'rhodiola', 'glycine'],desc: 'Blunt stress, steady energy, sleep deeper.',            goal: 'cognition' },
  { id: 'power',   name: 'Power Output Protocol',     tag: 'Performance', supps: ['creatine', 'citrulline', 'electrolytes'], desc: 'Pump, power and endurance for hard training blocks.', goal: 'performance' }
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
 * Demo account. Pre-seeded so partners can click "Try the live demo"
 * and immediately see a populated, realistic dashboard.
 * Password: protocol (hashed at seed time in store.js).
 */
const DEMO_USER = {
  name: 'James Lawson',
  email: 'demo@protocol.health',
  password: 'protocol',
  plan: 'pro'
};

// Demo protocol with deliberately varied supply levels so urgency states
// (healthy / low / critical) are all visible on first load.
const DEMO_PROTOCOL = [
  { suppId: 'creatine', pct: 0.60 },
  { suppId: 'mag',      pct: 0.20 },
  { suppId: 'lions',    pct: 0.08 },
  { suppId: 'd3k2',     pct: 0.82 }
];

module.exports = {
  RETAILERS, SUPPLEMENTS, CATEGORIES, LIBRARY, COACHES, TESTIMONIALS,
  DEMO_USER, DEMO_PROTOCOL
};
