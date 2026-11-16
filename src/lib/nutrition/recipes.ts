// FuelWell recipe library. Nutrition values are per serving and are estimates
// calculated from typical USDA FoodData Central values for the listed amounts.
import { allergensOf, dairyKindsOf, foodKeysOf, groupsOf, isAnimalNonMeat, meatsOf, type Allergen, type Group } from '../shared/foods';

export type Slot = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type GroceryCat = 'meat' | 'seafood' | 'fruit' | 'veg' | 'dairy' | 'grains' | 'snacks' | 'pantry' | 'frozen' | 'other';
export type Ingredient = { name: string; qty: number; unit: string; cat: GroceryCat; allergens?: Allergen[] };
export type Nutrition = { kcal: number; protein: number; carbs: number; fat: number; fiber: number };
export type Need = 'stove' | 'oven' | 'microwave' | 'fridge' | 'blender';

export type Recipe = {
  id: string;
  name: string;
  slots: Slot[];
  prep: number; // minutes
  cost: 1 | 2 | 3; // relative cost per serving
  tags: string[];
  needs: Need[];
  ingredients: Ingredient[];
  steps: string[];
  nutrition: Nutrition;
  portion: string;
  benefits: string;
  alternatives: string[];
};

export type RecipeInfo = Recipe & {
  allergens: Allergen[];
  meats: string[];
  foodKeys: string[];
  groups: Group[];
  dairyKinds: string[];
  vegetarian: boolean;
  vegan: boolean;
};

type Row = [string, number, string, GroceryCat, Allergen[]?];
const I = (rows: Row[]): Ingredient[] => rows.map(([name, qty, unit, cat, allergens]) => ({ name, qty, unit, cat, allergens }));
const N = (kcal: number, protein: number, carbs: number, fat: number, fiber: number): Nutrition => ({ kcal, protein, carbs, fat, fiber });

const R: Recipe[] = [
  // ───────────── Breakfast ─────────────
  {
    id: 'b-overnight-oats', name: 'Berry overnight oats with chia', slots: ['breakfast'], prep: 5, cost: 1,
    tags: ['portable', 'make-ahead', 'no-cook', 'high-fiber', 'pre-workout'], needs: ['fridge'],
    ingredients: I([['Rolled oats', 50, 'g', 'grains'], ['Milk', 200, 'ml', 'dairy'], ['Greek yogurt', 80, 'g', 'dairy'], ['Mixed berries', 80, 'g', 'fruit'], ['Chia seeds', 10, 'g', 'pantry'], ['Honey', 1, 'tsp', 'pantry']]),
    steps: ['Stir oats, milk, yogurt, chia and honey together in a jar.', 'Top with berries, cover and refrigerate overnight (or at least 4 hours).', 'Eat cold or warm for 60–90 seconds in the microwave.'],
    nutrition: N(420, 21, 60, 11, 10), portion: '1 jar (about 1½ cups)',
    benefits: 'Slow-digesting oats and chia provide steady energy and fiber; yogurt and milk add protein and calcium.',
    alternatives: ['Swap berries for sliced banana or apple', 'Use soy milk and soy yogurt for dairy-free', 'Add a spoon of nut butter for extra energy'],
  },
  {
    id: 'b-veggie-omelette', name: 'Spinach & pepper omelette with whole-grain toast', slots: ['breakfast'], prep: 12, cost: 2,
    tags: ['high-protein', 'vegetarian'], needs: ['stove'],
    ingredients: I([['Eggs', 3, 'large', 'dairy'], ['Spinach', 30, 'g', 'veg'], ['Bell pepper', 50, 'g', 'veg'], ['Cheddar cheese', 20, 'g', 'dairy'], ['Whole-grain bread', 2, 'slices', 'grains'], ['Olive oil', 1, 'tsp', 'pantry']]),
    steps: ['Whisk eggs with a pinch of salt.', 'Sauté diced pepper and spinach in olive oil for 2 minutes.', 'Pour in eggs, cook until set, sprinkle cheese and fold.', 'Serve with toasted whole-grain bread.'],
    nutrition: N(480, 30, 32, 25, 6), portion: '3-egg omelette + 2 slices toast',
    benefits: 'Eggs deliver complete protein and choline; vegetables add vitamins A and C, and whole grains add fiber.',
    alternatives: ['Use 2 eggs + extra veggies for a lighter plate', 'Swap toast for a corn tortilla (gluten-free)', 'Add mushrooms or tomatoes'],
  },
  {
    id: 'b-yogurt-parfait', name: 'Greek yogurt parfait with banana & walnuts', slots: ['breakfast', 'snack'], prep: 3, cost: 2,
    tags: ['quick', 'no-cook', 'high-protein', 'portable'], needs: ['fridge'],
    ingredients: I([['Greek yogurt', 200, 'g', 'dairy'], ['Granola', 30, 'g', 'grains', ['tree_nuts']], ['Banana', 1, 'medium', 'fruit'], ['Walnuts', 15, 'g', 'snacks']]),
    steps: ['Layer yogurt, sliced banana and granola in a bowl or jar.', 'Top with chopped walnuts.'],
    nutrition: N(430, 25, 55, 13, 5), portion: '1 bowl (about 1½ cups)',
    benefits: 'High in protein and calcium; walnuts add omega-3 fats and banana adds potassium.',
    alternatives: ['Use pumpkin seeds instead of walnuts (nut-free)', 'Swap granola for rolled oats', 'Use berries instead of banana'],
  },
  {
    id: 'b-pb-banana-toast', name: 'Peanut butter & banana toast', slots: ['breakfast', 'snack'], prep: 5, cost: 1,
    tags: ['quick', 'vegan', 'pre-workout', 'budget'], needs: [],
    ingredients: I([['Whole-grain bread', 2, 'slices', 'grains'], ['Peanut butter', 2, 'tbsp', 'pantry'], ['Banana', 1, 'medium', 'fruit'], ['Cinnamon', 0.25, 'tsp', 'pantry']]),
    steps: ['Toast the bread.', 'Spread with peanut butter, top with sliced banana and a pinch of cinnamon.'],
    nutrition: N(450, 15, 58, 18, 8), portion: '2 slices',
    benefits: 'Quick-digesting carbs plus healthy fats — an easy, filling breakfast before morning training.',
    alternatives: ['Sunflower seed butter for nut-free', 'Add a glass of milk or soy milk for more protein', 'Use a rice cake base for gluten-free'],
  },
  {
    id: 'b-tofu-scramble', name: 'Turmeric tofu scramble with toast', slots: ['breakfast'], prep: 15, cost: 1,
    tags: ['vegan', 'high-protein', 'budget'], needs: ['stove'],
    ingredients: I([['Firm tofu', 150, 'g', 'other'], ['Bell pepper', 60, 'g', 'veg'], ['Spinach', 30, 'g', 'veg'], ['Turmeric', 0.5, 'tsp', 'pantry'], ['Whole-grain bread', 1, 'slice', 'grains'], ['Olive oil', 1, 'tsp', 'pantry']]),
    steps: ['Crumble tofu with your hands.', 'Sauté pepper in oil 3 minutes, add tofu and turmeric, cook 5 minutes.', 'Stir in spinach until wilted. Serve with toast.'],
    nutrition: N(380, 24, 28, 18, 6), portion: '1 plate',
    benefits: 'Plant protein with calcium (from calcium-set tofu) and iron; vegetables add vitamin C to help absorb that iron.',
    alternatives: ['Use eggs instead of tofu', 'Add black beans for extra fiber', 'Serve in a corn tortilla'],
  },
  {
    id: 'b-protein-smoothie', name: 'Banana-berry yogurt smoothie', slots: ['breakfast', 'snack'], prep: 5, cost: 2,
    tags: ['quick', 'portable', 'post-workout', 'pre-workout'], needs: ['blender'],
    ingredients: I([['Milk', 250, 'ml', 'dairy'], ['Banana', 1, 'medium', 'fruit'], ['Frozen berries', 100, 'g', 'frozen'], ['Greek yogurt', 100, 'g', 'dairy'], ['Rolled oats', 20, 'g', 'grains']]),
    steps: ['Add everything to a blender.', 'Blend 45–60 seconds until smooth. Add water to thin if needed.'],
    nutrition: N(400, 23, 62, 7, 7), portion: '1 large glass (~500 ml)',
    benefits: 'Carbohydrate plus protein — great for recovery and easy to drink on busy mornings.',
    alternatives: ['Soy milk + soy yogurt for dairy-free', 'Add spinach (you won’t taste it)', 'Add 1 tbsp peanut butter for more energy'],
  },
  {
    id: 'b-breakfast-burrito', name: 'Egg & black bean breakfast burrito', slots: ['breakfast', 'lunch'], prep: 15, cost: 1,
    tags: ['portable', 'high-protein', 'high-fiber', 'make-ahead'], needs: ['stove'],
    ingredients: I([['Whole-wheat tortilla', 1, 'large', 'grains'], ['Eggs', 2, 'large', 'dairy'], ['Black beans (canned)', 60, 'g', 'pantry'], ['Salsa', 2, 'tbsp', 'pantry'], ['Cheddar cheese', 20, 'g', 'dairy']]),
    steps: ['Scramble eggs in a non-stick pan.', 'Warm beans; layer eggs, beans, salsa and cheese on the tortilla.', 'Roll tightly. Wrap in foil to take with you.'],
    nutrition: N(470, 26, 42, 21, 9), portion: '1 burrito',
    benefits: 'Protein and fiber together keep you full through the morning; easy to make ahead and reheat.',
    alternatives: ['Tofu scramble instead of eggs', 'Corn tortillas for gluten-free', 'Add avocado for healthy fats'],
  },
  {
    id: 'b-avocado-egg-toast', name: 'Avocado toast with eggs & tomatoes', slots: ['breakfast'], prep: 10, cost: 2,
    tags: ['vegetarian', 'high-fiber'], needs: ['stove'],
    ingredients: I([['Whole-grain bread', 2, 'slices', 'grains'], ['Avocado', 0.5, 'whole', 'fruit'], ['Eggs', 2, 'large', 'dairy'], ['Cherry tomatoes', 80, 'g', 'veg']]),
    steps: ['Toast bread and mash avocado on top with a pinch of salt and lemon.', 'Fry or poach eggs and place on the toast.', 'Serve with halved cherry tomatoes.'],
    nutrition: N(470, 21, 34, 27, 10), portion: '2 slices',
    benefits: 'Healthy monounsaturated fats, fiber and quality protein in one plate.',
    alternatives: ['White beans instead of eggs (vegan)', 'Add feta or chili flakes', 'Use a gluten-free bread'],
  },
  {
    id: 'b-cottage-pineapple', name: 'Cottage cheese with pineapple & pumpkin seeds', slots: ['breakfast', 'snack'], prep: 3, cost: 2,
    tags: ['quick', 'no-cook', 'high-protein'], needs: ['fridge'],
    ingredients: I([['Cottage cheese', 200, 'g', 'dairy'], ['Pineapple', 100, 'g', 'fruit'], ['Pumpkin seeds', 15, 'g', 'snacks']]),
    steps: ['Spoon cottage cheese into a bowl.', 'Top with pineapple chunks and pumpkin seeds.'],
    nutrition: N(330, 28, 24, 12, 2), portion: '1 bowl',
    benefits: 'Very high in protein for its size; pumpkin seeds add magnesium and zinc.',
    alternatives: ['Greek yogurt instead of cottage cheese', 'Peaches or berries instead of pineapple', 'Add a slice of toast for more energy'],
  },
  {
    id: 'b-apple-oatmeal', name: 'Apple-cinnamon oatmeal', slots: ['breakfast'], prep: 7, cost: 1,
    tags: ['vegan', 'budget', 'high-fiber', 'microwave'], needs: ['microwave'],
    ingredients: I([['Rolled oats', 50, 'g', 'grains'], ['Oat milk', 250, 'ml', 'dairy'], ['Apple', 1, 'medium', 'fruit'], ['Walnuts', 15, 'g', 'snacks'], ['Cinnamon', 0.5, 'tsp', 'pantry']]),
    steps: ['Combine oats and oat milk in a large bowl.', 'Microwave 2–3 minutes, stirring halfway.', 'Top with diced apple, cinnamon and walnuts.'],
    nutrition: N(410, 11, 64, 13, 9), portion: '1 bowl',
    benefits: 'Beta-glucan fiber from oats supports heart health and steady energy.',
    alternatives: ['Use milk for more protein', 'Pumpkin seeds instead of walnuts', 'Pear or berries instead of apple'],
  },
  {
    id: 'b-mango-chia-pudding', name: 'Coconut chia pudding with mango', slots: ['breakfast', 'snack'], prep: 5, cost: 2,
    tags: ['vegan', 'make-ahead', 'no-cook', 'high-fiber', 'portable'], needs: ['fridge'],
    ingredients: I([['Chia seeds', 30, 'g', 'pantry'], ['Light coconut milk', 200, 'ml', 'pantry'], ['Mango', 100, 'g', 'fruit'], ['Maple syrup', 1, 'tsp', 'pantry']]),
    steps: ['Whisk chia, coconut milk and maple syrup in a jar.', 'Stir again after 5 minutes, then refrigerate overnight.', 'Top with diced mango.'],
    nutrition: N(350, 7, 34, 21, 12), portion: '1 jar',
    benefits: 'Free of the most common allergens; chia provides omega-3 ALA and lots of fiber.',
    alternatives: ['Add soy yogurt for more protein', 'Use berries instead of mango', 'Use dairy milk if tolerated'],
  },
  {
    id: 'b-banana-pancakes', name: 'Banana oat pancakes', slots: ['breakfast'], prep: 15, cost: 1,
    tags: ['vegetarian', 'budget', 'weekend'], needs: ['stove', 'blender'],
    ingredients: I([['Rolled oats', 50, 'g', 'grains'], ['Banana', 1, 'medium', 'fruit'], ['Eggs', 2, 'large', 'dairy'], ['Mixed berries', 60, 'g', 'fruit'], ['Maple syrup', 1, 'tsp', 'pantry']]),
    steps: ['Blend oats, banana and eggs into a batter.', 'Cook small pancakes in a lightly oiled pan, 2 minutes per side.', 'Serve with berries and a drizzle of maple syrup.'],
    nutrition: N(420, 19, 56, 13, 7), portion: '5–6 small pancakes',
    benefits: 'A whole-food weekend breakfast with fiber, protein and natural sweetness.',
    alternatives: ['Add Greek yogurt on top for extra protein', 'Use flax “eggs” for egg-free', 'Add cinnamon or cocoa'],
  },

  // ───────────── Lunch ─────────────
  {
    id: 'l-chicken-rice-bowl', name: 'Chicken, brown rice & veggie bowl', slots: ['lunch', 'dinner'], prep: 25, cost: 2,
    tags: ['high-protein', 'make-ahead', 'portable', 'post-workout', 'microwave'], needs: ['stove'],
    ingredients: I([['Chicken breast', 150, 'g', 'meat'], ['Brown rice (dry)', 75, 'g', 'grains'], ['Broccoli', 100, 'g', 'veg'], ['Carrots', 50, 'g', 'veg'], ['Olive oil', 1, 'tsp', 'pantry'], ['Soy sauce', 1, 'tbsp', 'pantry']]),
    steps: ['Cook rice according to package.', 'Season and pan-cook chicken 6–7 minutes per side until 74°C / 165°F inside.', 'Steam broccoli and carrots 4–5 minutes.', 'Slice chicken and assemble bowls; drizzle with soy sauce. Keeps 3 days refrigerated.'],
    nutrition: N(590, 46, 66, 14, 6), portion: '1 bowl (about 2½ cups)',
    benefits: 'Lean protein plus whole-grain carbs — a classic recovery meal that packs well.',
    alternatives: ['Tofu instead of chicken', 'Quinoa instead of rice', 'Tamari instead of soy sauce for gluten-free'],
  },
  {
    id: 'l-turkey-hummus-wrap', name: 'Turkey & hummus veggie wrap', slots: ['lunch'], prep: 7, cost: 2,
    tags: ['portable', 'quick', 'no-cook', 'high-protein'], needs: ['fridge'],
    ingredients: I([['Whole-wheat tortilla', 1, 'large', 'grains'], ['Sliced turkey breast', 90, 'g', 'meat'], ['Hummus', 30, 'g', 'other'], ['Spinach', 20, 'g', 'veg'], ['Tomato', 1, 'small', 'veg'], ['Cucumber', 50, 'g', 'veg']]),
    steps: ['Spread hummus over the tortilla.', 'Layer turkey, spinach, sliced tomato and cucumber.', 'Roll tightly and cut in half. Wrap for travel.'],
    nutrition: N(420, 30, 40, 14, 7), portion: '1 large wrap',
    benefits: 'Quick, portable protein with fiber from hummus and vegetables.',
    alternatives: ['Chicken or chickpeas instead of turkey', 'Add an apple on the side', 'Use a gluten-free wrap'],
  },
  {
    id: 'l-lentil-soup', name: 'Red lentil & vegetable soup', slots: ['lunch', 'dinner'], prep: 35, cost: 1,
    tags: ['vegan', 'budget', 'make-ahead', 'high-fiber', 'microwave', 'portable'], needs: ['stove'],
    ingredients: I([['Red lentils (dry)', 70, 'g', 'pantry'], ['Carrots', 60, 'g', 'veg'], ['Onion', 0.5, 'medium', 'veg'], ['Celery', 40, 'g', 'veg'], ['Canned diced tomatoes', 200, 'g', 'pantry'], ['Vegetable broth', 400, 'ml', 'pantry'], ['Olive oil', 1, 'tsp', 'pantry'], ['Ground cumin', 0.5, 'tsp', 'pantry']]),
    steps: ['Sauté diced onion, carrot and celery in oil for 5 minutes.', 'Add cumin, rinsed lentils, tomatoes and broth.', 'Simmer 20–25 minutes until lentils are soft. Blend partly if you like it creamy.', 'Portion into containers — reheats well.'],
    nutrition: N(380, 21, 58, 7, 15), portion: '1 large bowl (~2 cups)',
    benefits: 'Very high in fiber and plant protein, rich in iron and folate, and inexpensive.',
    alternatives: ['Add spinach at the end', 'Serve with whole-grain bread', 'Use chickpeas if you prefer'],
  },
  {
    id: 'l-tuna-sandwich', name: 'Greek-yogurt tuna sandwich & apple', slots: ['lunch'], prep: 8, cost: 1,
    tags: ['portable', 'quick', 'no-cook', 'high-protein', 'budget'], needs: ['fridge'],
    ingredients: I([['Canned tuna', 120, 'g', 'seafood'], ['Greek yogurt', 30, 'g', 'dairy'], ['Celery', 30, 'g', 'veg'], ['Whole-grain bread', 2, 'slices', 'grains'], ['Lettuce', 20, 'g', 'veg'], ['Apple', 1, 'medium', 'fruit']]),
    steps: ['Mix drained tuna with yogurt, diced celery, lemon and pepper.', 'Fill bread with tuna and lettuce.', 'Pack with an apple.'],
    nutrition: N(470, 38, 50, 10, 8), portion: '1 sandwich + 1 apple',
    benefits: 'Lean protein with omega-3s; yogurt keeps it lighter than mayonnaise.',
    alternatives: ['Mashed chickpeas instead of tuna', 'Serve on greens instead of bread', 'Use canned salmon'],
  },
  {
    id: 'l-chickpea-quinoa-salad', name: 'Mediterranean chickpea quinoa salad', slots: ['lunch', 'dinner'], prep: 20, cost: 2,
    tags: ['vegetarian', 'make-ahead', 'portable', 'high-fiber', 'no-reheat'], needs: ['stove', 'fridge'],
    ingredients: I([['Quinoa (dry)', 60, 'g', 'grains'], ['Chickpeas (canned)', 120, 'g', 'pantry'], ['Cucumber', 80, 'g', 'veg'], ['Cherry tomatoes', 80, 'g', 'veg'], ['Red onion', 20, 'g', 'veg'], ['Feta cheese', 30, 'g', 'dairy'], ['Olive oil', 2, 'tsp', 'pantry'], ['Lemon', 0.5, 'whole', 'fruit']]),
    steps: ['Cook quinoa and let cool.', 'Toss with rinsed chickpeas, chopped vegetables and feta.', 'Dress with olive oil, lemon juice, salt and oregano.'],
    nutrition: N(520, 21, 64, 20, 13), portion: '1 large container (~2 cups)',
    benefits: 'Complete plant protein from quinoa plus fiber-rich chickpeas — no reheating needed.',
    alternatives: ['Omit feta for vegan', 'Add grilled chicken', 'Use couscous instead of quinoa'],
  },
  {
    id: 'l-chicken-pesto-pasta', name: 'Chicken pesto pasta salad', slots: ['lunch', 'dinner'], prep: 25, cost: 2,
    tags: ['high-protein', 'make-ahead', 'portable', 'post-workout'], needs: ['stove', 'fridge'],
    ingredients: I([['Whole-wheat pasta (dry)', 75, 'g', 'grains'], ['Chicken breast', 120, 'g', 'meat'], ['Basil pesto', 1, 'tbsp', 'pantry', ['tree_nuts', 'dairy']], ['Cherry tomatoes', 80, 'g', 'veg'], ['Spinach', 30, 'g', 'veg']]),
    steps: ['Cook pasta; rinse under cold water.', 'Cook and slice chicken.', 'Toss pasta, chicken, halved tomatoes and spinach with pesto.'],
    nutrition: N(600, 42, 62, 20, 8), portion: '1 large container',
    benefits: 'Carbs to refuel plus lean protein for muscle repair; travels well.',
    alternatives: ['Nut-free pesto or olive oil & herbs', 'White beans instead of chicken', 'Gluten-free pasta'],
  },
  {
    id: 'l-burrito-bowl', name: 'Black bean burrito bowl', slots: ['lunch', 'dinner'], prep: 20, cost: 1,
    tags: ['vegan', 'high-fiber', 'budget', 'portable'], needs: ['stove'],
    ingredients: I([['Brown rice (dry)', 60, 'g', 'grains'], ['Black beans (canned)', 150, 'g', 'pantry'], ['Frozen corn', 60, 'g', 'frozen'], ['Salsa', 3, 'tbsp', 'pantry'], ['Avocado', 0.5, 'whole', 'fruit'], ['Lettuce', 40, 'g', 'veg'], ['Lime', 0.5, 'whole', 'fruit']]),
    steps: ['Cook rice; warm beans and corn with cumin.', 'Assemble rice, beans, corn and shredded lettuce.', 'Top with salsa, sliced avocado and lime juice.'],
    nutrition: N(560, 18, 88, 16, 20), portion: '1 bowl',
    benefits: 'One of the highest-fiber meals in your plan, with plant protein and healthy fats.',
    alternatives: ['Add chicken or ground turkey', 'Add Greek yogurt as a sour-cream swap', 'Quinoa instead of rice'],
  },
  {
    id: 'l-peanut-noodles', name: 'Peanut noodle bowl with edamame', slots: ['lunch', 'dinner'], prep: 20, cost: 2,
    tags: ['vegan', 'high-protein', 'portable'], needs: ['stove'],
    ingredients: I([['Rice noodles', 75, 'g', 'grains'], ['Shelled edamame (frozen)', 80, 'g', 'frozen'], ['Carrots', 50, 'g', 'veg'], ['Red cabbage', 50, 'g', 'veg'], ['Peanut butter', 1.5, 'tbsp', 'pantry'], ['Soy sauce', 1, 'tbsp', 'pantry'], ['Lime', 0.5, 'whole', 'fruit']]),
    steps: ['Cook noodles and edamame; rinse noodles under cold water.', 'Whisk peanut butter, soy sauce, lime juice and warm water into a sauce.', 'Toss with noodles, edamame, shredded carrot and cabbage.'],
    nutrition: N(560, 22, 74, 20, 9), portion: '1 bowl',
    benefits: 'Plant protein from edamame and peanuts; colourful vegetables add antioxidants.',
    alternatives: ['Sunflower butter for peanut-free', 'Add chicken or shrimp', 'Tamari for gluten-free'],
  },
  {
    id: 'l-beef-bean-chili', name: 'Beef & bean chili', slots: ['lunch', 'dinner'], prep: 40, cost: 2,
    tags: ['high-protein', 'make-ahead', 'high-fiber', 'microwave', 'portable'], needs: ['stove'],
    ingredients: I([['Lean ground beef', 100, 'g', 'meat'], ['Kidney beans (canned)', 100, 'g', 'pantry'], ['Canned diced tomatoes', 200, 'g', 'pantry'], ['Onion', 0.5, 'medium', 'veg'], ['Bell pepper', 60, 'g', 'veg'], ['Chili powder', 1, 'tsp', 'pantry']]),
    steps: ['Brown beef with diced onion and pepper.', 'Add chili powder, tomatoes and beans.', 'Simmer 25 minutes. Portion and refrigerate for up to 4 days.'],
    nutrition: N(480, 37, 38, 18, 12), portion: '1 large bowl',
    benefits: 'Iron and zinc from beef plus fiber from beans — hearty and great for batch cooking.',
    alternatives: ['Ground turkey or extra beans', 'Serve over rice or a baked potato', 'Top with Greek yogurt'],
  },
  {
    id: 'l-hummus-plate', name: 'Hummus, pita & crunchy veggie plate', slots: ['lunch'], prep: 10, cost: 1,
    tags: ['vegan', 'quick', 'no-cook', 'portable', 'high-fiber'], needs: [],
    ingredients: I([['Hummus', 80, 'g', 'other'], ['Whole-wheat pita', 1, 'large', 'grains'], ['Cucumber', 80, 'g', 'veg'], ['Carrots', 60, 'g', 'veg'], ['Cherry tomatoes', 80, 'g', 'veg'], ['Olives', 30, 'g', 'pantry']]),
    steps: ['Cut pita into triangles and vegetables into sticks.', 'Pack with hummus and olives.'],
    nutrition: N(470, 16, 60, 19, 13), portion: '1 plate / container',
    benefits: 'No cooking needed; chickpeas and whole grains provide steady energy and fiber.',
    alternatives: ['Add a hard-boiled egg or feta', 'Rice crackers for gluten-free', 'Add falafel'],
  },
  {
    id: 'l-shrimp-fried-rice', name: 'Shrimp & vegetable fried rice', slots: ['lunch', 'dinner'], prep: 20, cost: 2,
    tags: ['high-protein', 'quick'], needs: ['stove'],
    ingredients: I([['Cooked brown rice', 180, 'g', 'grains'], ['Shrimp', 120, 'g', 'seafood'], ['Frozen peas & carrots', 100, 'g', 'frozen'], ['Eggs', 1, 'large', 'dairy'], ['Soy sauce', 1, 'tbsp', 'pantry'], ['Sesame oil', 1, 'tsp', 'pantry']]),
    steps: ['Stir-fry shrimp 2–3 minutes; set aside.', 'Scramble egg, add vegetables and rice; fry 4 minutes.', 'Return shrimp, add soy sauce and sesame oil.'],
    nutrition: N(520, 36, 62, 13, 6), portion: '1 large plate',
    benefits: 'A fast way to use leftover rice; shrimp is lean protein with iodine and selenium.',
    alternatives: ['Chicken or tofu instead of shrimp', 'Tamari for gluten-free', 'Skip egg for egg-free'],
  },

  // ───────────── Dinner ─────────────
  {
    id: 'd-salmon-sweet-potato', name: 'Baked salmon, sweet potato & green beans', slots: ['dinner'], prep: 30, cost: 3,
    tags: ['high-protein', 'recovery', 'omega-3'], needs: ['oven'],
    ingredients: I([['Salmon fillet', 150, 'g', 'seafood'], ['Sweet potato', 200, 'g', 'veg'], ['Green beans', 120, 'g', 'veg'], ['Olive oil', 2, 'tsp', 'pantry'], ['Lemon', 0.5, 'whole', 'fruit']]),
    steps: ['Heat oven to 200°C / 400°F. Cube sweet potato, toss with oil and roast 25 minutes.', 'Add salmon and green beans to the tray for the last 12–14 minutes.', 'Finish with lemon juice.'],
    nutrition: N(560, 38, 48, 22, 9), portion: '1 fillet + 1 cup sweet potato + 1 cup beans',
    benefits: 'Omega-3 fats support recovery; sweet potato replenishes glycogen and provides vitamin A.',
    alternatives: ['Trout or chicken instead of salmon', 'Regular potatoes or rice', 'Broccoli instead of green beans'],
  },
  {
    id: 'd-chicken-stirfry', name: 'Ginger chicken & vegetable stir-fry with rice', slots: ['dinner'], prep: 25, cost: 2,
    tags: ['high-protein', 'post-workout'], needs: ['stove'],
    ingredients: I([['Chicken breast', 150, 'g', 'meat'], ['Broccoli', 80, 'g', 'veg'], ['Bell pepper', 60, 'g', 'veg'], ['Snap peas', 60, 'g', 'veg'], ['Soy sauce', 1, 'tbsp', 'pantry'], ['Fresh ginger', 1, 'tsp', 'veg'], ['Garlic', 1, 'clove', 'veg'], ['Brown rice (dry)', 75, 'g', 'grains']]),
    steps: ['Cook rice.', 'Stir-fry sliced chicken in a hot pan 5–6 minutes.', 'Add vegetables, garlic and ginger; cook 4 minutes.', 'Add soy sauce and serve over rice.'],
    nutrition: N(590, 45, 68, 13, 7), portion: '1 large plate',
    benefits: 'Balanced protein and carbohydrate with a big serving of vegetables.',
    alternatives: ['Tofu or shrimp', 'Rice noodles', 'Tamari for gluten-free'],
  },
  {
    id: 'd-turkey-meatball-spaghetti', name: 'Turkey meatballs with whole-wheat spaghetti', slots: ['dinner'], prep: 35, cost: 2,
    tags: ['high-protein', 'family', 'make-ahead'], needs: ['stove', 'oven'],
    ingredients: I([['Lean ground turkey', 130, 'g', 'meat'], ['Breadcrumbs', 15, 'g', 'grains'], ['Whole-wheat spaghetti (dry)', 80, 'g', 'grains'], ['Marinara sauce', 150, 'g', 'pantry'], ['Parmesan cheese', 10, 'g', 'dairy'], ['Side salad greens', 50, 'g', 'veg']]),
    steps: ['Mix turkey, breadcrumbs, garlic and herbs; roll into meatballs.', 'Bake at 200°C / 400°F for 18 minutes.', 'Cook spaghetti; warm marinara and add meatballs.', 'Serve with parmesan and a side salad.'],
    nutrition: N(620, 42, 72, 17, 11), portion: '4–5 meatballs + 1½ cups pasta',
    benefits: 'Comfort food that still delivers lean protein, fiber and lycopene from tomatoes.',
    alternatives: ['Lentil “meatballs”', 'Zucchini noodles mixed with pasta', 'Gluten-free pasta and oats instead of breadcrumbs'],
  },
  {
    id: 'd-tofu-stirfry', name: 'Crispy tofu & vegetable stir-fry', slots: ['dinner'], prep: 30, cost: 1,
    tags: ['vegan', 'high-protein', 'budget'], needs: ['stove'],
    ingredients: I([['Firm tofu', 180, 'g', 'other'], ['Mixed stir-fry vegetables', 200, 'g', 'frozen'], ['Soy sauce', 1, 'tbsp', 'pantry'], ['Garlic', 1, 'clove', 'veg'], ['Cornstarch', 1, 'tbsp', 'pantry'], ['Brown rice (dry)', 75, 'g', 'grains']]),
    steps: ['Press and cube tofu; toss with cornstarch.', 'Pan-fry until golden, 8–10 minutes.', 'Stir-fry vegetables and garlic, add tofu and soy sauce.', 'Serve over rice.'],
    nutrition: N(540, 27, 70, 17, 8), portion: '1 large plate',
    benefits: 'Affordable complete plant protein with calcium and iron.',
    alternatives: ['Tempeh or chicken', 'Quinoa instead of rice', 'Tamari for gluten-free'],
  },
  {
    id: 'd-beef-tacos', name: 'Lean beef soft tacos', slots: ['dinner'], prep: 20, cost: 2,
    tags: ['high-protein', 'family', 'quick'], needs: ['stove'],
    ingredients: I([['Lean ground beef', 120, 'g', 'meat'], ['Corn tortillas', 3, 'small', 'grains'], ['Lettuce', 40, 'g', 'veg'], ['Tomato', 1, 'medium', 'veg'], ['Greek yogurt', 30, 'g', 'dairy'], ['Cheddar cheese', 20, 'g', 'dairy'], ['Salsa', 2, 'tbsp', 'pantry']]),
    steps: ['Brown beef with taco spices.', 'Warm tortillas.', 'Fill with beef, lettuce, tomato, cheese, salsa and a spoon of yogurt.'],
    nutrition: N(590, 40, 50, 24, 7), portion: '3 tacos',
    benefits: 'Iron, zinc and B12 from beef with fresh vegetables; corn tortillas are naturally gluten-free.',
    alternatives: ['Ground turkey, chicken or black beans', 'Add avocado', 'Skip dairy toppings for dairy-free'],
  },
  {
    id: 'd-chickpea-curry', name: 'Chickpea & spinach coconut curry with rice', slots: ['dinner', 'lunch'], prep: 30, cost: 1,
    tags: ['vegan', 'high-fiber', 'budget', 'make-ahead', 'microwave'], needs: ['stove'],
    ingredients: I([['Chickpeas (canned)', 150, 'g', 'pantry'], ['Spinach', 80, 'g', 'veg'], ['Canned diced tomatoes', 150, 'g', 'pantry'], ['Light coconut milk', 80, 'ml', 'pantry'], ['Curry powder', 1, 'tsp', 'pantry'], ['Onion', 0.5, 'medium', 'veg'], ['Brown rice (dry)', 70, 'g', 'grains']]),
    steps: ['Cook rice.', 'Sauté onion, add curry powder for 30 seconds.', 'Add chickpeas, tomatoes and coconut milk; simmer 15 minutes.', 'Stir in spinach and serve over rice.'],
    nutrition: N(590, 20, 96, 14, 17), portion: '1½ cups curry + ¾ cup rice',
    benefits: 'Plant protein, iron and lots of fiber in a warming, freezer-friendly dish.',
    alternatives: ['Add chicken', 'Lentils instead of chickpeas', 'Serve with naan or quinoa'],
  },
  {
    id: 'd-sheetpan-chicken', name: 'Sheet-pan chicken thighs & roasted vegetables', slots: ['dinner'], prep: 40, cost: 2,
    tags: ['high-protein', 'family', 'easy-cleanup'], needs: ['oven'],
    ingredients: I([['Chicken thighs (boneless)', 150, 'g', 'meat'], ['Potatoes', 200, 'g', 'veg'], ['Zucchini', 100, 'g', 'veg'], ['Red onion', 50, 'g', 'veg'], ['Olive oil', 2, 'tsp', 'pantry'], ['Dried herbs', 1, 'tsp', 'pantry']]),
    steps: ['Heat oven to 220°C / 425°F.', 'Toss chopped potatoes, zucchini and onion with oil and herbs; add chicken.', 'Roast 30–35 minutes until chicken reaches 74°C / 165°F.'],
    nutrition: N(580, 38, 46, 26, 7), portion: '1 thigh portion + 1½ cups vegetables',
    benefits: 'Minimal prep and one pan to wash; potatoes provide potassium and energy.',
    alternatives: ['Chicken breast or tofu', 'Sweet potatoes', 'Add chickpeas to the tray'],
  },
  {
    id: 'd-cod-quinoa', name: 'Lemon-herb white fish with quinoa & asparagus', slots: ['dinner'], prep: 25, cost: 3,
    tags: ['high-protein', 'light'], needs: ['stove', 'oven'],
    ingredients: I([['Cod fillet', 170, 'g', 'seafood'], ['Quinoa (dry)', 60, 'g', 'grains'], ['Asparagus', 120, 'g', 'veg'], ['Olive oil', 2, 'tsp', 'pantry'], ['Lemon', 0.5, 'whole', 'fruit']]),
    steps: ['Cook quinoa.', 'Bake cod and asparagus with oil, lemon and herbs at 200°C / 400°F for 12–15 minutes.', 'Serve together with extra lemon.'],
    nutrition: N(470, 42, 42, 13, 7), portion: '1 fillet + ¾ cup quinoa + vegetables',
    benefits: 'Very lean protein with a complete-protein grain — light but satisfying.',
    alternatives: ['Salmon or chicken', 'Rice or potatoes', 'Green beans instead of asparagus'],
  },
  {
    id: 'd-white-bean-pasta', name: 'White bean, tomato & spinach pasta', slots: ['dinner'], prep: 20, cost: 1,
    tags: ['vegetarian', 'high-fiber', 'budget', 'quick'], needs: ['stove'],
    ingredients: I([['Whole-wheat penne (dry)', 85, 'g', 'grains'], ['Cannellini beans (canned)', 100, 'g', 'pantry'], ['Cherry tomatoes', 120, 'g', 'veg'], ['Spinach', 50, 'g', 'veg'], ['Garlic', 2, 'cloves', 'veg'], ['Olive oil', 2, 'tsp', 'pantry'], ['Parmesan cheese', 15, 'g', 'dairy']]),
    steps: ['Cook pasta, reserving a splash of water.', 'Sauté garlic and tomatoes until they burst; add beans and spinach.', 'Toss with pasta, pasta water and parmesan.'],
    nutrition: N(590, 26, 92, 14, 16), portion: '1 large bowl',
    benefits: 'A budget-friendly dinner with lots of fiber and plant protein.',
    alternatives: ['Omit parmesan for vegan', 'Add chicken or shrimp', 'Gluten-free pasta'],
  },
  {
    id: 'd-pork-apples', name: 'Pork tenderloin with apples & mashed potatoes', slots: ['dinner'], prep: 35, cost: 2,
    tags: ['high-protein', 'family'], needs: ['stove', 'oven'],
    ingredients: I([['Pork tenderloin', 150, 'g', 'meat'], ['Potatoes', 200, 'g', 'veg'], ['Apple', 1, 'medium', 'fruit'], ['Green beans', 100, 'g', 'veg'], ['Milk', 50, 'ml', 'dairy']]),
    steps: ['Sear pork, then roast at 200°C / 400°F for 15–18 minutes (to 63°C / 145°F) with sliced apple.', 'Boil potatoes and mash with milk.', 'Steam green beans and serve.'],
    nutrition: N(560, 42, 58, 15, 8), portion: '150 g pork + 1 cup mash + vegetables',
    benefits: 'Tenderloin is a lean cut rich in thiamin (B1) for energy metabolism.',
    alternatives: ['Chicken breast instead of pork', 'Olive oil mash for dairy-free', 'Sweet potato mash'],
  },
  {
    id: 'd-lamb-kofta', name: 'Lamb kofta with couscous & tzatziki', slots: ['dinner'], prep: 30, cost: 3,
    tags: ['high-protein', 'weekend'], needs: ['stove'],
    ingredients: I([['Lean ground lamb', 120, 'g', 'meat'], ['Whole-wheat couscous (dry)', 60, 'g', 'grains'], ['Cucumber', 80, 'g', 'veg'], ['Greek yogurt', 60, 'g', 'dairy'], ['Tomato', 1, 'medium', 'veg'], ['Red onion', 30, 'g', 'veg']]),
    steps: ['Mix lamb with grated onion, cumin and parsley; shape into koftas.', 'Grill or pan-cook 10–12 minutes.', 'Prepare couscous; mix yogurt with grated cucumber for tzatziki.', 'Serve with chopped tomato salad.'],
    nutrition: N(640, 37, 52, 30, 7), portion: '3 koftas + ¾ cup couscous',
    benefits: 'Rich in iron, zinc and B12; yogurt sauce adds protein and calcium.',
    alternatives: ['Ground beef or chicken', 'Quinoa or rice for gluten-free', 'Hummus instead of tzatziki'],
  },
  {
    id: 'd-bean-quesadillas', name: 'Black bean & veggie quesadillas', slots: ['dinner', 'lunch'], prep: 15, cost: 1,
    tags: ['vegetarian', 'quick', 'high-fiber', 'budget'], needs: ['stove'],
    ingredients: I([['Whole-wheat tortilla', 2, 'medium', 'grains'], ['Black beans (canned)', 100, 'g', 'pantry'], ['Frozen corn', 50, 'g', 'frozen'], ['Bell pepper', 60, 'g', 'veg'], ['Cheddar cheese', 40, 'g', 'dairy'], ['Salsa', 3, 'tbsp', 'pantry']]),
    steps: ['Mash beans lightly; mix with corn and diced pepper.', 'Fill tortillas with beans and cheese; fold.', 'Cook in a dry pan 2–3 minutes per side. Serve with salsa.'],
    nutrition: N(600, 27, 74, 21, 17), portion: '2 quesadillas',
    benefits: 'A 15-minute meal with lots of fiber and calcium.',
    alternatives: ['Add chicken', 'Corn tortillas for gluten-free', 'Dairy-free cheese for vegan'],
  },

  // ───────────── Snacks ─────────────
  {
    id: 's-apple-pb', name: 'Apple slices with peanut butter', slots: ['snack'], prep: 2, cost: 1,
    tags: ['quick', 'vegan', 'portable', 'no-cook'], needs: [],
    ingredients: I([['Apple', 1, 'medium', 'fruit'], ['Peanut butter', 1.5, 'tbsp', 'pantry']]),
    steps: ['Slice the apple and serve with peanut butter for dipping.'],
    nutrition: N(240, 6, 28, 13, 5), portion: '1 apple + 1½ tbsp',
    benefits: 'Fiber plus healthy fats for a satisfying snack.', alternatives: ['Sunflower seed butter', 'Pear instead of apple', 'Almond butter'],
  },
  {
    id: 's-yogurt-berries', name: 'Greek yogurt with berries', slots: ['snack'], prep: 2, cost: 2,
    tags: ['quick', 'high-protein', 'post-workout', 'no-cook'], needs: ['fridge'],
    ingredients: I([['Greek yogurt', 170, 'g', 'dairy'], ['Mixed berries', 80, 'g', 'fruit']]),
    steps: ['Top yogurt with berries. Add a drizzle of honey if you like.'],
    nutrition: N(170, 17, 18, 3, 2), portion: '1 cup',
    benefits: 'Protein-rich and great after training.', alternatives: ['Soy yogurt for dairy-free', 'Add oats or granola', 'Use any fruit'],
  },
  {
    id: 's-hummus-veg', name: 'Hummus & veggie sticks', slots: ['snack'], prep: 5, cost: 1,
    tags: ['vegan', 'portable', 'no-cook', 'high-fiber'], needs: [],
    ingredients: I([['Hummus', 60, 'g', 'other'], ['Carrots', 60, 'g', 'veg'], ['Cucumber', 60, 'g', 'veg'], ['Bell pepper', 50, 'g', 'veg']]),
    steps: ['Cut vegetables into sticks and dip into hummus.'],
    nutrition: N(200, 6, 20, 11, 7), portion: '¼ cup hummus + 1½ cups vegetables',
    benefits: 'An easy way to add two servings of vegetables.', alternatives: ['Guacamole instead of hummus (sesame-free)', 'Add whole-grain crackers', 'Snap peas or cherry tomatoes'],
  },
  {
    id: 's-trail-mix', name: 'Homemade trail mix', slots: ['snack'], prep: 2, cost: 2,
    tags: ['portable', 'no-cook', 'energy'], needs: [],
    ingredients: I([['Almonds', 20, 'g', 'snacks'], ['Pumpkin seeds', 10, 'g', 'snacks'], ['Raisins', 20, 'g', 'snacks'], ['Dark chocolate chips', 10, 'g', 'snacks', ['dairy', 'soy']]]),
    steps: ['Mix and portion into small bags.'],
    nutrition: N(290, 9, 25, 19, 4), portion: '¼ cup',
    benefits: 'Compact energy for long days or hikes.', alternatives: ['Seeds only for nut-free', 'Dried apricots instead of raisins', 'Add whole-grain cereal'],
  },
  {
    id: 's-rice-cakes-banana', name: 'Rice cakes with banana & maple', slots: ['snack'], prep: 3, cost: 1,
    tags: ['quick', 'vegan', 'pre-workout'], needs: [],
    ingredients: I([['Brown rice cakes', 2, 'cakes', 'snacks'], ['Banana', 1, 'medium', 'fruit'], ['Maple syrup', 1, 'tsp', 'pantry']]),
    steps: ['Top rice cakes with sliced banana and a drizzle of maple syrup.'],
    nutrition: N(210, 3, 48, 1, 3), portion: '2 rice cakes',
    benefits: 'Light, fast-digesting carbs that won’t sit heavy 30–60 minutes before training.', alternatives: ['Add nut or seed butter if training is 2+ hours away', 'Honey instead of maple', 'Toast instead of rice cakes'],
  },
  {
    id: 's-cheese-crackers', name: 'Cheese, whole-grain crackers & grapes', slots: ['snack'], prep: 3, cost: 2,
    tags: ['portable', 'no-cook'], needs: [],
    ingredients: I([['Cheddar cheese', 30, 'g', 'dairy'], ['Whole-grain crackers', 25, 'g', 'snacks'], ['Grapes', 100, 'g', 'fruit']]),
    steps: ['Slice cheese and pack with crackers and grapes.'],
    nutrition: N(300, 11, 35, 13, 3), portion: '1 small plate',
    benefits: 'Calcium and protein from cheese with carbs and fruit.', alternatives: ['Hummus instead of cheese', 'Rice crackers for gluten-free', 'Apple instead of grapes'],
  },
  {
    id: 's-boiled-eggs-orange', name: 'Hard-boiled eggs & an orange', slots: ['snack'], prep: 12, cost: 1,
    tags: ['high-protein', 'make-ahead', 'portable', 'budget'], needs: ['stove', 'fridge'],
    ingredients: I([['Eggs', 2, 'large', 'dairy'], ['Orange', 1, 'medium', 'fruit']]),
    steps: ['Boil eggs 9–10 minutes, cool in cold water and peel (make a batch).', 'Pack with an orange.'],
    nutrition: N(220, 13, 16, 10, 3), portion: '2 eggs + 1 orange',
    benefits: 'Protein plus vitamin C — a simple, filling snack.', alternatives: ['Edamame instead of eggs', 'Any fruit', 'Add a few whole-grain crackers'],
  },
  {
    id: 's-edamame', name: 'Steamed edamame with sea salt', slots: ['snack'], prep: 5, cost: 1,
    tags: ['vegan', 'high-protein', 'microwave', 'quick'], needs: ['microwave'],
    ingredients: I([['Shelled edamame (frozen)', 120, 'g', 'frozen']]),
    steps: ['Microwave edamame with a splash of water for 3 minutes.', 'Sprinkle with sea salt.'],
    nutrition: N(150, 13, 11, 6, 6), portion: '¾ cup',
    benefits: 'One of the most protein-dense plant snacks.', alternatives: ['Roasted chickpeas', 'Greek yogurt', 'Add a piece of fruit'],
  },
  {
    id: 's-chocolate-milk', name: 'Chocolate milk & banana (recovery)', slots: ['snack'], prep: 2, cost: 1,
    tags: ['post-workout', 'quick', 'recovery'], needs: ['fridge'],
    ingredients: I([['Low-fat chocolate milk', 300, 'ml', 'dairy'], ['Banana', 1, 'medium', 'fruit']]),
    steps: ['Drink within an hour after training with a banana.'],
    nutrition: N(300, 12, 56, 4, 3), portion: '1¼ cups + 1 banana',
    benefits: 'A well-studied recovery combo: carbs, protein, fluid and electrolytes.', alternatives: ['Soy chocolate milk', 'Smoothie with yogurt', 'Yogurt + fruit'],
  },
  {
    id: 's-energy-bites', name: 'Oat & peanut butter energy bites', slots: ['snack'], prep: 15, cost: 1,
    tags: ['make-ahead', 'portable', 'pre-workout'], needs: ['fridge'],
    ingredients: I([['Rolled oats', 30, 'g', 'grains'], ['Peanut butter', 1, 'tbsp', 'pantry'], ['Honey', 1, 'tsp', 'pantry'], ['Chia seeds', 5, 'g', 'pantry'], ['Dark chocolate chips', 8, 'g', 'snacks', ['dairy', 'soy']]]),
    steps: ['Mix everything in a bowl (makes a batch — scale up).', 'Roll into small balls and chill 20 minutes. Keeps 1 week refrigerated.'],
    nutrition: N(260, 8, 30, 12, 5), portion: '3 bites',
    benefits: 'Portable carbohydrate and fat for sustained energy.', alternatives: ['Sunflower butter for nut-free', 'Maple syrup for vegan', 'Add raisins'],
  },
  {
    id: 's-roasted-chickpeas', name: 'Crunchy roasted chickpeas', slots: ['snack'], prep: 30, cost: 1,
    tags: ['vegan', 'make-ahead', 'portable', 'high-fiber'], needs: ['oven'],
    ingredients: I([['Chickpeas (canned)', 100, 'g', 'pantry'], ['Olive oil', 1, 'tsp', 'pantry'], ['Smoked paprika', 0.5, 'tsp', 'pantry']]),
    steps: ['Pat chickpeas very dry, toss with oil and paprika.', 'Roast at 200°C / 400°F for 25–30 minutes, shaking halfway.'],
    nutrition: N(190, 8, 24, 6, 7), portion: '½ cup',
    benefits: 'Crunchy, salty-snack satisfaction with fiber and plant protein.', alternatives: ['Edamame', 'Popcorn', 'Pumpkin seeds'],
  },
  {
    id: 's-orange-seeds', name: 'Orange slices & pumpkin seeds', slots: ['snack'], prep: 2, cost: 1,
    tags: ['vegan', 'quick', 'no-cook', 'portable'], needs: [],
    ingredients: I([['Orange', 1, 'medium', 'fruit'], ['Pumpkin seeds', 20, 'g', 'snacks']]),
    steps: ['Slice the orange and serve with seeds.'],
    nutrition: N(190, 7, 17, 10, 4), portion: '1 orange + 2 tbsp seeds',
    benefits: 'Free of the major allergens; vitamin C plus zinc and magnesium.', alternatives: ['Any seasonal fruit', 'Sunflower seeds', 'Add a cheese stick'],
  },
];

function enrich(r: Recipe): RecipeInfo {
  const allergens = new Set<Allergen>();
  const meats = new Set<string>();
  const keys = new Set<string>();
  const groups = new Set<Group>();
  const dairy = new Set<string>();
  let animal = false;
  for (const ing of r.ingredients) {
    (ing.allergens ?? []).forEach((a) => allergens.add(a));
    allergensOf(ing.name).forEach((a) => allergens.add(a));
    meatsOf(ing.name).forEach((m) => meats.add(m));
    foodKeysOf(ing.name).forEach((k) => keys.add(k));
    groupsOf(ing.name).forEach((g) => groups.add(g));
    dairyKindsOf(ing.name).forEach((d) => dairy.add(d));
    if (isAnimalNonMeat(ing.name)) animal = true;
  }
  if (allergens.has('dairy') && dairy.size === 0) dairy.add('other');
  const vegetarian = meats.size === 0;
  const vegan = vegetarian && !allergens.has('dairy') && !allergens.has('eggs') && !animal;
  return { ...r, allergens: [...allergens], meats: [...meats], foodKeys: [...keys], groups: [...groups], dairyKinds: [...dairy], vegetarian, vegan };
}

export const RECIPES: RecipeInfo[] = R.map(enrich);
export const RECIPE_BY_ID = new Map(RECIPES.map((r) => [r.id, r]));
export const enrichRecipe = enrich;
