// Option catalogs used by the questionnaire, settings and engines.

export type Opt = { value: string; label: string; hint?: string };
const o = (value: string, label: string, hint?: string): Opt => ({ value, label, hint });

export const GENDERS = [o('female', 'Female'), o('male', 'Male'), o('nonbinary', 'Non-binary'), o('prefer_not', 'Prefer not to say')];

export const ACTIVITY_LEVELS = [
  o('sedentary', 'Mostly inactive', 'Little planned exercise, mostly sitting'),
  o('light', 'Lightly active', 'Light exercise 1–3 days a week'),
  o('moderate', 'Moderately active', 'Exercise 3–5 days a week'),
  o('active', 'Very active', 'Hard training 6–7 days a week'),
  o('very_active', 'Athlete level', 'Twice-daily training or a physical job plus training'),
];

export const SPORTS = [
  'Weightlifting', 'Running', 'Walking', 'Swimming', 'Cycling', 'Basketball', 'Soccer', 'Tennis', 'Boxing', 'MMA',
  'Brazilian Jiu-Jitsu', 'Taekwondo', 'Wrestling', 'Yoga', 'Pilates', 'Other',
].map((s) => o(s, s));

export const MARTIAL_ARTS = ['Boxing', 'MMA', 'Brazilian Jiu-Jitsu', 'Taekwondo', 'Wrestling'];
export const TEAM_SPORTS = ['Basketball', 'Soccer'];

export const ATHLETE_LEVELS = [
  o('beginner', 'Beginner', 'New to regular training, or returning after a long break'),
  o('intermediate', 'Intermediate', 'Training consistently for 6+ months'),
  o('advanced', 'Advanced', 'Years of structured training or competing'),
];

export const DAILY_DEMAND = [
  o('low', 'Mostly seated', 'Desk, classroom, driving'),
  o('moderate', 'On my feet some of the day', 'Walking between classes, retail, teaching'),
  o('high', 'Physically demanding', 'Construction, warehouse, nursing shifts'),
];

export const EQUIPMENT = [
  o('none', 'No equipment'), o('dumbbells', 'Dumbbells'), o('barbell', 'Barbells'), o('bands', 'Resistance bands'),
  o('machines', 'Gym machines'), o('full_gym', 'Full gym'), o('treadmill', 'Treadmill'), o('bike', 'Exercise bike'),
  o('pullup_bar', 'Pull-up bar'), o('other', 'Other'),
];

export const GOALS = [
  o('nutrition', 'Improve overall nutrition'),
  o('habits', 'Build healthier eating habits'),
  o('performance', 'Improve athletic performance'),
  o('strength', 'Improve strength'),
  o('endurance', 'Improve endurance'),
  o('energy', 'Increase energy'),
  o('recovery', 'Improve recovery'),
  o('muscle', 'Build muscle'),
  o('flexibility', 'Improve flexibility'),
  o('cardio', 'Improve cardiovascular fitness'),
  o('maintain', 'Maintain my current health'),
  o('meal_plan', 'Receive a balanced daily meal plan'),
];

export const WEIGHT_GOALS = [
  o('none', 'No weight goal', 'Focus on health, energy and performance'),
  o('maintain', 'Maintain my weight'),
  o('lose', 'Lose weight gradually', 'Adults only, after a short health screening'),
  o('gain', 'Gain weight / size', 'Adults only'),
];

export const ALLERGENS = [
  o('peanuts', 'Peanuts'), o('tree_nuts', 'Tree nuts'), o('dairy', 'Milk / dairy'), o('eggs', 'Eggs'), o('gluten', 'Wheat / gluten'),
  o('soy', 'Soy'), o('fish', 'Fish'), o('shellfish', 'Shellfish'), o('sesame', 'Sesame'),
];

export const INTOLERANCES = [
  o('lactose', 'Lactose'), o('gluten', 'Gluten (non-celiac sensitivity)'), o('fructose', 'Fructose'), o('caffeine', 'Caffeine'),
  o('spicy', 'Spicy foods'), o('fodmap', 'High-FODMAP foods'),
];

export const RESTRICTIONS = [
  o('halal', 'Halal'), o('kosher', 'Kosher'), o('pescatarian', 'Pescatarian'), o('no_pork', 'No pork'), o('no_beef', 'No beef'),
  o('no_red_meat', 'No red meat'), o('low_sodium', 'Lower sodium (clinician advised)'), o('celiac', 'Celiac disease (strict gluten-free)'),
];

export const CONDITIONS = [
  o('diabetes', 'Diabetes or prediabetes'), o('hypertension', 'High blood pressure'), o('heart', 'Heart condition'),
  o('kidney', 'Kidney condition'), o('gi', 'Digestive condition (IBS, IBD, celiac…)'), o('thyroid', 'Thyroid condition'),
  o('asthma', 'Asthma'), o('anemia', 'Anemia / low iron'), o('pregnant', 'Pregnant or breastfeeding'),
  o('eating_disorder', 'Current or past eating disorder'), o('other', 'Other'),
];

export const MEATS = [
  o('chicken', 'Chicken'), o('turkey', 'Turkey'), o('beef', 'Beef'), o('lamb', 'Lamb'), o('pork', 'Pork'), o('fish', 'Fish (white fish)'),
  o('salmon', 'Salmon'), o('tuna', 'Tuna'), o('shrimp', 'Shrimp'), o('seafood', 'Other seafood'),
];

export const FOOD_KEYS = [
  o('fruits', 'Fruits'), o('vegetables', 'Vegetables'), o('rice', 'Rice'), o('pasta', 'Pasta'), o('potatoes', 'Potatoes'),
  o('bread', 'Bread'), o('oats', 'Oats'), o('eggs', 'Eggs'), o('greek_yogurt', 'Greek yogurt'), o('nuts', 'Nuts'),
  o('seeds', 'Seeds'), o('beans', 'Beans'), o('lentils', 'Lentils'), o('chicken', 'Chicken'), o('fish', 'Fish'),
  o('tofu', 'Tofu / tempeh'),
];

export const FREQ = [o('often', 'Often'), o('sometimes', 'Sometimes'), o('rarely', 'Rarely'), o('never', 'Never')];
export const BUDGETS = [
  o('tight', 'Tight', 'Prioritise low-cost staples'),
  o('moderate', 'Moderate', 'A balance of cost and variety'),
  o('flexible', 'Flexible', 'Cost is not a major concern'),
];

export const MEAL_CATEGORIES = [
  o('breakfast', 'Breakfast'), o('lunch', 'Lunch'), o('dinner', 'Dinner'), o('snack', 'Snack'), o('dessert', 'Dessert'),
  o('beverage', 'Beverage'), o('other', 'Other'),
];

export const EVENT_TYPES = [
  o('birthday', 'Birthday party'), o('holiday', 'Holiday (Thanksgiving, Christmas, Eid, Diwali…)'), o('wedding', 'Wedding'),
  o('family', 'Family gathering'), o('restaurant', 'Restaurant dinner'), o('school', 'School / work event'),
  o('vacation', 'Vacation'), o('outing', 'Weekend outing'), o('sports', 'Tournament / competition day'), o('other', 'Other'),
];

export const WORKOUT_TYPES = [
  'Strength training', 'Running', 'Walking', 'Cycling', 'Swimming', 'HIIT / conditioning', 'Martial arts', 'Team sport',
  'Tennis / racquet', 'Yoga', 'Pilates', 'Mobility / stretching', 'Hiking', 'Other',
];

export const FOOD_GROUPS = [
  o('fruit', 'Fruit'), o('vegetable', 'Vegetables'), o('whole_grain', 'Whole grains'), o('grain', 'Refined grains'),
  o('protein', 'Protein'), o('dairy', 'Dairy / alternative'), o('legume', 'Beans & lentils'), o('nuts_seeds', 'Nuts & seeds'),
  o('healthy_fat', 'Healthy fats'), o('treat', 'Treat / dessert'), o('beverage', 'Beverage'),
];

export function labelOf(list: Opt[], v?: string | null) {
  return list.find((x) => x.value === v)?.label ?? v ?? '';
}

/** What a user can flag with the in-app Report button (every AI output has one). Stored as ContentReport.kind. */
export const REPORT_KINDS = ['assistant', 'scan', 'meal', 'strategy', 'weekly_review', 'event_tips', 'other'] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];
