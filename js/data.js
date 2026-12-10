/* Static content and tuning constants for Data Edge TMS: Driving School Tycoon. */

export const MAX_DAYS = 30;
export const AP_PER_DAY = 6;
export const START_CASH = 350000;
export const RENT_PER_DAY = 12000;
export const SERVICE_COST = 22000;
export const MARKETING_COST = 20000;
export const COMPLIANCE_COST = 8000;
export const MAX_ROSTER = 14;

export const TARGETS = [
  { key: 'grads', label: 'Graduate 12 students', short: '12 graduates' },
  { key: 'cash', label: 'Bank 800,000 FCFA', short: '800k cash' },
  { key: 'rep', label: 'Reach 55 reputation', short: '55 rep' },
  { key: 'compliance', label: 'Hold 70 compliance', short: '70 compliance' }
];

export const VEHICLE_CATALOG = [
  {
    key: 'corolla', name: 'Toyota Corolla', cls: 'car', fee: 30000, price: 260000,
    upkeep: 3000, accent: '#e4673f', icon: 'car', tag: 'Workhorse sedan',
    blurb: 'The dependable B-licence trainer. Cheap to run, easy to service.'
  },
  {
    key: 'accent', name: 'Hyundai Accent', cls: 'car', fee: 27000, price: 215000,
    upkeep: 2500, accent: '#83a9d6', icon: 'car', tag: 'Budget runabout',
    blurb: 'Lower daily upkeep and a lower lesson fee. Good for a tight month.'
  },
  {
    key: 'hiace', name: 'Toyota HiAce', cls: 'car', fee: 42000, price: 520000,
    upkeep: 4500, accent: '#b39ada', icon: 'car', tag: 'Premium shuttle',
    blurb: 'Families pay more for the big van. Excellent exam-day vehicle.'
  },
  {
    key: 'actros', name: 'Mercedes Actros', cls: 'truck', fee: 68000, price: 880000,
    upkeep: 8000, accent: '#5ec2ad', icon: 'truck', tag: 'Heavy C-licence',
    blurb: 'Unlocks truck students and the fattest lesson fees in Douala.'
  }
];

export const UPGRADES = [
  {
    key: 'sms', name: 'SMS reminder stack', price: 120000, icon: 'phone', tone: 'gold',
    blurb: 'Automated D-3 / D0 / D+2 reminders across SMS and WhatsApp.',
    perks: ['+15% mobile-money collection success', 'Students wait one extra day before churning', 'Fewer awkward phone calls'],
    effect: 'Collection and patience'
  },
  {
    key: 'offline', name: 'Offline-first PWA', price: 160000, icon: 'lock', tone: 'teal',
    blurb: 'IndexedDB outbox keeps lessons, payments and attendance flowing when the network drops.',
    perks: ['Power and internet outages no longer cost you money', '+2 reputation whenever the city goes dark', 'Queue replays automatically on reconnect'],
    effect: 'Outage immunity'
  },
  {
    key: 'analytics', name: 'Analytics suite', price: 140000, icon: 'chart', tone: 'blue',
    blurb: 'PostHog funnels, cohort retention and a live view of every student\'s payment risk.',
    perks: ['+1 action point every day', 'See exact payment odds before you teach', 'Activation funnel in the founder dashboard'],
    effect: '+1 action point / day'
  },
  {
    key: 'compliance', name: 'Compliance vault', price: 180000, icon: 'shield', tone: 'green',
    blurb: 'ROPA, consent records, DPO settings and audit-ready evidence for Law 2024/017.',
    perks: ['Compliance decays at half speed', 'DPA audits become a reputation win', 'Fines are reduced by 50%'],
    effect: 'Audit resilience'
  },
  {
    key: 'annual', name: 'Annual prepay offer', price: 220000, icon: 'calendar', tone: 'violet',
    blurb: 'Sell the full course up front with two months free. Cash today, no renewal cliff.',
    perks: ['25% of new students prepay their whole course', 'Prepaid students never churn on payment', '+4,000 FCFA bonus per prepaid enrolment'],
    effect: 'Up-front cash'
  },
  {
    key: 'referral', name: 'Referral engine', price: 150000, icon: 'users', tone: 'rose',
    blurb: 'Unique codes, fraud caps and a free-month reward for every successful referral.',
    perks: ['Every graduate brings one warm lead', '+2 reputation per referral cycle', 'Referral loop printed on every receipt'],
    effect: 'Organic growth'
  }
];

export const FIRST_NAMES = [
  'Aïcha', 'Brice', 'Chantal', 'Didier', 'Estelle', 'Franck', 'Grâce', 'Hervé',
  'Inès', 'Joël', 'Kevine', 'Lucie', 'Marc', 'Nadège', 'Olivier', 'Patricia',
  'Quentin', 'Rachelle', 'Serge', 'Thérèse', 'Ulrich', 'Valérie', 'Wilfried',
  'Yannick', 'Zoé', 'Armand', 'Béatrice', 'Cédric', 'Diane', 'Emmanuel',
  'Fadimatou', 'Gaëlle', 'Hugo', 'Irène', 'Jean-Paul', 'Karim', 'Léonie',
  'Mireille', 'Nicolas', 'Ousmane', 'Pascal', 'Rosine', 'Samuel', 'Sylvie'
];

export const LAST_NAMES = [
  'N.', 'T.', 'M.', 'F.', 'K.', 'O.', 'B.', 'A.', 'E.', 'S.', 'D.', 'P.',
  'Y.', 'Nkeng', 'Fotso', 'Mbarga', 'Eto\'o', 'Njoya', 'Tchoumi', 'Abanda',
  'Biya', 'Manga', 'Essomba', 'Onana', 'Kamga', 'Djoumessi', 'Ngo Bell',
  'Moukoko', 'Sadi', 'Bello', 'Ndam', 'Tabi', 'Ekotto', 'Muna'
];

export const DISTRICTS = [
  'Akwa', 'Bonapriso', 'Bonabéri', 'Deïdo', 'Makepe', 'Bépanda', 'Nylon',
  'Logbessou', 'Bonamoussadi', 'Cité des Palmiers', 'Bonanjo', 'Kotto'
];

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const EVENT_LIBRARY = [
  {
    id: 'rain', weight: 9, tone: 'bad', icon: 'cloud',
    title: 'Rain hammers Douala',
    text: 'Standing water on the Bonabéri road. Lessons bring in 20% less today.'
  },
  {
    id: 'fuel', weight: 8, tone: 'bad', icon: 'fuel',
    title: 'Fuel prices jump',
    text: 'Pump prices climb across the city. Fleet upkeep rises for three days.'
  },
  {
    id: 'momo', weight: 8, tone: 'bad', icon: 'phone',
    title: 'MTN MoMo outage',
    text: 'The mobile-money API is timing out. Payments are far less likely to clear today.'
  },
  {
    id: 'inspection', weight: 7, tone: 'info', icon: 'clipboard',
    title: 'Gendarme checkpoint',
    text: 'Roadside inspection on the Douala–Yaoundé corridor.'
  },
  {
    id: 'viral', weight: 5, tone: 'good', icon: 'spark',
    title: 'A student review goes viral',
    text: 'A TikTok of a perfect parallel park hits 40k views. The phone will not stop ringing.'
  },
  {
    id: 'sick', weight: 6, tone: 'bad', icon: 'user',
    title: 'Instructor calls in sick',
    text: 'One of the team is down with malaria. They cannot teach today.'
  },
  {
    id: 'breakdown', weight: 6, tone: 'bad', icon: 'wrench',
    title: 'Vehicle trouble',
    text: 'A training car limps back to the yard with a clutch problem.'
  },
  {
    id: 'complaint', weight: 6, tone: 'info', icon: 'star',
    title: 'A parent calls the office',
    text: 'They want to know why their child has been waiting for a lesson.'
  },
  {
    id: 'dpa', weight: 5, tone: 'info', icon: 'shield',
    title: 'Data protection spot check',
    text: 'The authority asks for your Record of Processing Activities.'
  },
  {
    id: 'competitor', weight: 5, tone: 'bad', icon: 'mega',
    title: 'Competitor opens nearby',
    text: 'A slick new school undercuts your prices for a couple of days.'
  },
  {
    id: 'referral', weight: 5, tone: 'good', icon: 'users',
    title: 'Word of mouth delivers',
    text: 'Two former students send their cousins to enrol.'
  },
  {
    id: 'outage', weight: 4, tone: 'bad', icon: 'bolt',
    title: 'Neighbourhood power cut',
    text: 'ENEO drops the grid for the afternoon.'
  },
  {
    id: 'tax', weight: 4, tone: 'bad', icon: 'cash',
    title: 'Communal tax notice',
    text: 'The council wants its quarterly business levy. No receipt, no argument.'
  },
  {
    id: 'rush', weight: 5, tone: 'good', icon: 'calendar',
    title: 'Exam season rush',
    text: 'Three new learners want to start before the next licence exam.'
  }
];
