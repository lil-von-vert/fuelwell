// Keyword-based food classification shared by the planner, journal, scorer and grocery list.
// Deliberately conservative for allergens: when in doubt an ingredient is flagged.

export type Allergen = 'peanuts' | 'tree_nuts' | 'dairy' | 'eggs' | 'gluten' | 'soy' | 'fish' | 'shellfish' | 'sesame';
export type Group =
  | 'fruit' | 'vegetable' | 'whole_grain' | 'grain' | 'protein' | 'dairy' | 'legume' | 'nuts_seeds' | 'healthy_fat' | 'treat' | 'beverage';

const PLANT_MILK = /\b(oat|almond|soy|rice|coconut|cashew|pea|plant)[ -]?(milk|yogurt|beverage|drink)\b/;

const ALLERGEN_RX: [Allergen, RegExp][] = [
  ['peanuts', /peanut/],
  ['tree_nuts', /almond|walnut|cashew|pecan|pistachio|hazelnut|macadamia|pine nut|brazil nut|praline|nutella|\bpesto\b|mixed nuts|\bnuts?\b(?!meg)/],
  ['dairy', /\bmilk\b|yogurt|yoghurt|cheese|feta|parmesan|mozzarella|cheddar|ricotta|cottage|butter(?!nut)|\bcream\b|whey|casein|ghee|tzatziki|\bpesto\b|ice cream|custard/],
  ['eggs', /\beggs?\b|mayonnaise|\bmayo\b|meringue|omelet/],
  ['gluten', /bread|toast|pasta|spaghetti|penne|macaroni|tortilla(?!.*corn)|wrap|pita|bagel|couscous|flour|wheat|barley|\brye\b|bulgur|seitan|cracker|granola|breadcrumb|panko|soy sauce|\boats?\b|oatmeal|cereal|muffin|pancake|noodle(?=.*(egg|wheat|udon|ramen))|ramen|udon|pastry|cookie|cake|brownie|pizza|bun\b|croissant|waffle|pretzel/],
  ['soy', /\bsoy|tofu|tempeh|edamame|miso|tamari/],
  ['fish', /salmon|tuna|\bcod\b|tilapia|white fish|sardine|anchov|mackerel|trout|halibut|\bfish\b|haddock/],
  ['shellfish', /shrimp|prawn|crab|lobster|scallop|mussel|clam|oyster|crawfish|calamari|squid/],
  ['sesame', /sesame|tahini|hummus|falafel/],
];

export function allergensOf(name: string): Allergen[] {
  const n = name.toLowerCase();
  const out: Allergen[] = [];
  for (const [a, rx] of ALLERGEN_RX) {
    if (a === 'dairy' && PLANT_MILK.test(n) && !/cheese|butter(?!nut)|cream/.test(n.replace(PLANT_MILK, ''))) continue;
    if (a === 'dairy' && /peanut butter|almond butter|nut butter|cocoa butter|butternut|butter bean/.test(n)) {
      if (!/\bbutter\b(?! ?bean)/.test(n.replace(/(peanut|almond|nut|cocoa) butter|butternut/g, ''))) continue;
    }
    if (a === 'gluten' && /corn tortilla|gluten[- ]free|rice noodle|rice cake/.test(n)) continue;
    if (a === 'soy' && /soy[ -]?free/.test(n)) continue;
    if (rx.test(n)) out.push(a);
  }
  if (PLANT_MILK.test(n)) {
    if (/soy/.test(n) && !out.includes('soy')) out.push('soy');
    if (/almond|cashew/.test(n) && !out.includes('tree_nuts')) out.push('tree_nuts');
    if (/\boat/.test(n) && !out.includes('gluten')) out.push('gluten');
  }
  return out;
}

const GROUP_RX: [Group, RegExp][] = [
  ['fruit', /berr|banana|apple|mango|pineapple|orange|grape|raisin|pear|peach|plum|kiwi|melon|cherry(?! tomato)|cherries(?! tomato)|date|fig|apricot|clementine|tangerine|fruit|avocado|pomegranate|papaya|nectarine/],
  ['vegetable', /spinach|pepper(?!corn)|broccoli|carrot|celery|onion|tomato|cucumber|lettuce|cabbage|zucchini|courgette|asparagus|green bean|snap pea|\bpeas?\b|\bcorn\b|kale|vegetable|veggie|salsa|potato|squash|mushroom|cauliflower|eggplant|aubergine|beet|radish|arugula|greens|salad|sprout|leek|okra|garlic|bok choy|edamame|marinara/],
  ['whole_grain', /\boats?\b|oatmeal|brown rice|quinoa|whole[- ]?(grain|wheat|meal)|corn tortilla|granola|rice cake|popcorn|barley|bulgur|buckwheat|wild rice|farro|millet|muesli|bran/],
  ['grain', /\brice\b|pasta|spaghetti|penne|noodle|bread|toast|tortilla|bagel|couscous|cracker|cereal|pita|wrap|bun\b|roll\b|muffin|pancake|waffle|pizza/],
  ['protein', /chicken|turkey|beef|steak|lamb|pork|ham\b|bacon|sausage|salmon|tuna|\bcod\b|tilapia|fish|shrimp|prawn|crab|scallop|\beggs?\b|omelet|tofu|tempeh|edamame|seitan|cottage|greek yogurt|whey|protein|jerky|lentil|bean|chickpea|meatball|kofta|sardine|mackerel|trout/],
  ['dairy', /\bmilk\b|yogurt|yoghurt|cheese|feta|parmesan|mozzarella|cheddar|ricotta|cottage|kefir|tzatziki/],
  ['legume', /\bbeans?\b|lentil|chickpea|hummus|edamame|black bean|kidney|cannellini|pinto|falafel|split pea/],
  ['nuts_seeds', /peanut|almond|walnut|cashew|pecan|pistachio|hazelnut|\bnuts?\b|chia|flax|pumpkin seed|sunflower seed|hemp|sesame|tahini|seeds?\b/],
  ['healthy_fat', /olive oil|avocado|walnut|almond|chia|flax|salmon|sardine|mackerel|nut butter|peanut butter|seeds?\b|\bnuts?\b/],
  ['treat', /chocolate(?! milk)|cake|cookie|ice cream|candy|chips|crisps|soda|donut|doughnut|pastry|\bpie\b|brownie|dessert|cupcake|sweets|gummy|fries|milkshake|churro|pudding(?!.*chia)/],
  ['beverage', /\bwater\b|coffee|\btea\b|juice|soda|smoothie|latte|lemonade|kombucha|drink|chocolate milk|milkshake|sports drink|\bmilk\b$/],
];

export function groupsOf(name: string): Group[] {
  const n = name.toLowerCase();
  const out = new Set<Group>();
  for (const [g, rx] of GROUP_RX) if (rx.test(n)) out.add(g);
  if (out.has('whole_grain')) out.delete('grain');
  if (/peanut butter|almond butter|nut butter/.test(n)) out.delete('dairy');
  if (PLANT_MILK.test(n)) out.add('dairy'); // fortified alternatives count toward the dairy group
  if (/cherry tomato/.test(n)) out.delete('fruit');
  if (/fruit (snack|gummy|loop)|fruit juice/.test(n)) out.delete('fruit');
  return [...out];
}

export const FIBER_GROUPS: Group[] = ['fruit', 'vegetable', 'whole_grain', 'legume', 'nuts_seeds'];

/** Preference keys used in the questionnaire ("Which foods do you enjoy / avoid?"). */
const FOODKEY_RX: [string, RegExp][] = [
  ['fruits', GROUP_RX[0][1]],
  ['vegetables', /spinach|pepper(?!corn)|broccoli|carrot|celery|cucumber|lettuce|cabbage|zucchini|asparagus|green bean|snap pea|\bpeas?\b|kale|vegetable|veggie|cauliflower|mushroom|squash/],
  ['rice', /\brice\b(?! cake| noodle)/],
  ['pasta', /pasta|spaghetti|penne|macaroni|noodle|couscous/],
  ['potatoes', /potato/],
  ['bread', /bread|toast|tortilla(?!.*corn)|wrap|pita|bagel|bun\b|cracker/],
  ['oats', /\boats?\b|oatmeal|granola/],
  ['eggs', /\beggs?\b/],
  ['greek_yogurt', /greek yogurt/],
  ['nuts', /peanut|almond|walnut|cashew|pecan|pistachio|hazelnut|\bnuts?\b/],
  ['seeds', /chia|flax|pumpkin seed|sunflower seed|hemp|sesame|seeds?\b/],
  ['beans', /\bbeans?\b|chickpea|hummus|edamame|cannellini|kidney/],
  ['lentils', /lentil/],
  ['chicken', /chicken/],
  ['fish', /salmon|tuna|\bcod\b|tilapia|white fish|\bfish\b|sardine|trout/],
  ['tofu', /tofu|tempeh/],
];

export function foodKeysOf(name: string): string[] {
  const n = name.toLowerCase();
  return FOODKEY_RX.filter(([, rx]) => rx.test(n)).map(([k]) => k);
}

/** Meats & seafood (matches the questionnaire's meat preferences). */
const MEAT_RX: [string, RegExp][] = [
  ['chicken', /chicken/],
  ['turkey', /turkey/],
  ['beef', /beef|steak|veal/],
  ['lamb', /lamb|mutton/],
  ['pork', /pork|bacon|\bham\b|prosciutto|pepperoni|chorizo/],
  ['salmon', /salmon/],
  ['tuna', /tuna/],
  ['fish', /\bcod\b|tilapia|white fish|haddock|halibut|trout|sardine|mackerel|anchov|\bfish\b/],
  ['shrimp', /shrimp|prawn/],
  ['seafood', /crab|lobster|scallop|mussel|clam|oyster|squid|calamari/],
];

export function meatsOf(name: string): string[] {
  const n = name.toLowerCase();
  return MEAT_RX.filter(([, rx]) => rx.test(n)).map(([k]) => k);
}

export function dairyKindsOf(name: string): ('milk' | 'yogurt' | 'cheese')[] {
  const n = name.toLowerCase();
  if (PLANT_MILK.test(n)) return [];
  const out: ('milk' | 'yogurt' | 'cheese')[] = [];
  if (/\bmilk\b/.test(n)) out.push('milk');
  if (/yogurt|yoghurt|tzatziki/.test(n)) out.push('yogurt');
  if (/cheese|feta|parmesan|mozzarella|cheddar|ricotta|cottage/.test(n)) out.push('cheese');
  return out;
}

export const isAnimalNonMeat = (name: string) => /honey|gelatin|whey|casein/.test(name.toLowerCase());

export function normalizeName(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/** True when an AI food estimate came back with no numbers at all (only drinks like water may be 0). */
export function lacksNutrition(items: { groups?: string[]; estimate: { calories: number; protein: number; carbs: number; fat: number } | null }[]) {
  if (!items.length) return false;
  const empty = (e: (typeof items)[number]['estimate']) => !e || ((e.calories || 0) <= 0 && (e.protein || 0) <= 0 && (e.carbs || 0) <= 0 && (e.fat || 0) <= 0);
  const onlyDrinks = items.every((i) => (i.groups ?? []).length > 0 && (i.groups ?? []).every((g) => g === 'beverage'));
  return !onlyDrinks && items.every((i) => empty(i.estimate));
}
