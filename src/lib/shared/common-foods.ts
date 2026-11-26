// Common foods for search. Values are per the serving shown and are typical values from
// USDA FoodData Central (rounded). They're estimates: brands, recipes and portions vary.
export type CommonFood = { id: string; name: string; serving: string; kcal: number; carbs: number; fat: number; protein: number; fiber: number; cat: 'fruit' | 'veg' | 'grain' | 'protein' | 'dairy' | 'fat' | 'drink' | 'snack' };

const f = (id: string, name: string, serving: string, kcal: number, carbs: number, fat: number, protein: number, fiber: number, cat: CommonFood['cat']): CommonFood =>
  ({ id: `cf_${id}`, name, serving, kcal, carbs, fat, protein, fiber, cat });

export const COMMON_FOODS: CommonFood[] = [
  // Fruit
  f('apple', 'Apple', '1 medium (182 g)', 95, 25, 0.3, 0.5, 4.4, 'fruit'),
  f('banana', 'Banana', '1 medium (118 g)', 105, 27, 0.4, 1.3, 3.1, 'fruit'),
  f('orange', 'Orange', '1 medium (131 g)', 62, 15.4, 0.2, 1.2, 3.1, 'fruit'),
  f('pear', 'Pear', '1 medium (178 g)', 101, 27.1, 0.2, 0.6, 5.5, 'fruit'),
  f('strawberries', 'Strawberries', '1 cup halves (152 g)', 49, 11.7, 0.5, 1, 3, 'fruit'),
  f('blueberries', 'Blueberries', '1 cup (148 g)', 84, 21.4, 0.5, 1.1, 3.6, 'fruit'),
  f('grapes', 'Grapes', '1 cup (151 g)', 104, 27.3, 0.2, 1.1, 1.4, 'fruit'),
  f('watermelon', 'Watermelon', '1 cup diced (152 g)', 46, 11.5, 0.2, 0.9, 0.6, 'fruit'),
  f('mango', 'Mango', '1 cup pieces (165 g)', 99, 24.7, 0.6, 1.4, 2.6, 'fruit'),
  f('avocado', 'Avocado', '½ avocado (75 g)', 120, 6.4, 11, 1.5, 5, 'fat'),
  // Vegetables
  f('broccoli', 'Broccoli, cooked', '1 cup chopped (156 g)', 55, 11.2, 0.6, 3.7, 5.1, 'veg'),
  f('carrot', 'Carrot, raw', '1 medium (61 g)', 25, 5.8, 0.1, 0.6, 1.7, 'veg'),
  f('spinach', 'Spinach, raw', '1 cup (30 g)', 7, 1.1, 0.1, 0.9, 0.7, 'veg'),
  f('romaine', 'Romaine lettuce', '1 cup shredded (47 g)', 8, 1.5, 0.1, 0.6, 1, 'veg'),
  f('tomato', 'Tomato', '1 medium (123 g)', 22, 4.8, 0.2, 1.1, 1.5, 'veg'),
  f('cucumber', 'Cucumber', '½ cup slices (52 g)', 8, 1.9, 0.1, 0.3, 0.3, 'veg'),
  f('sweet-potato', 'Sweet potato, baked', '1 medium (114 g)', 103, 23.6, 0.2, 2.3, 3.8, 'veg'),
  f('potato', 'Potato, baked with skin', '1 medium (173 g)', 161, 36.6, 0.2, 4.3, 3.8, 'veg'),
  // Grains
  f('white-rice', 'White rice, cooked', '1 cup (158 g)', 205, 44.5, 0.4, 4.3, 0.6, 'grain'),
  f('brown-rice', 'Brown rice, cooked', '1 cup (195 g)', 216, 44.8, 1.8, 5, 3.5, 'grain'),
  f('pasta', 'Pasta, cooked', '1 cup (140 g)', 221, 43.2, 1.3, 8.1, 2.5, 'grain'),
  f('quinoa', 'Quinoa, cooked', '1 cup (185 g)', 222, 39.4, 3.6, 8.1, 5.2, 'grain'),
  f('oatmeal', 'Oatmeal, cooked with water', '1 cup (234 g)', 166, 28.1, 3.6, 5.9, 4, 'grain'),
  f('wheat-bread', 'Whole-wheat bread', '1 slice (32 g)', 82, 13.8, 1.1, 4, 1.9, 'grain'),
  f('white-bread', 'White bread', '1 slice (29 g)', 77, 14.3, 1, 2.6, 0.7, 'grain'),
  f('corn-tortilla', 'Corn tortilla', '1 small, 6" (26 g)', 57, 11.6, 0.7, 1.5, 1.6, 'grain'),
  f('corn-flakes', 'Corn flakes', '1 cup (28 g)', 101, 24.3, 0.1, 2, 0.9, 'grain'),
  f('popcorn', 'Popcorn, air-popped', '3 cups (24 g)', 93, 18.6, 1.1, 3.1, 3.5, 'snack'),
  // Protein
  f('egg', 'Egg', '1 large (50 g)', 72, 0.4, 4.8, 6.3, 0, 'protein'),
  f('chicken-breast', 'Chicken breast, roasted', '100 g', 165, 0, 3.6, 31, 0, 'protein'),
  f('salmon', 'Salmon, cooked', '100 g', 206, 0, 12.4, 22.1, 0, 'protein'),
  f('tuna', 'Tuna, canned in water', '100 g drained', 116, 0, 0.8, 25.5, 0, 'protein'),
  f('ground-beef', 'Ground beef 85% lean, cooked', '100 g', 250, 0, 15.4, 25.9, 0, 'protein'),
  f('bacon', 'Bacon, cooked', '1 slice (8 g)', 43, 0.1, 3.3, 3, 0, 'protein'),
  f('tofu', 'Tofu, firm', '100 g', 144, 2.8, 8.7, 17.3, 2.3, 'protein'),
  f('black-beans', 'Black beans, cooked', '1 cup (172 g)', 227, 40.8, 0.9, 15.2, 15, 'protein'),
  f('lentils', 'Lentils, cooked', '1 cup (198 g)', 230, 39.9, 0.8, 17.9, 15.6, 'protein'),
  f('chickpeas', 'Chickpeas, cooked', '1 cup (164 g)', 269, 45, 4.2, 14.5, 12.5, 'protein'),
  f('hummus', 'Hummus', '2 tbsp (30 g)', 50, 4.3, 2.9, 2.4, 1.8, 'protein'),
  f('peanut-butter', 'Peanut butter', '2 tbsp (32 g)', 191, 7.1, 16.4, 7.1, 1.6, 'fat'),
  f('almonds', 'Almonds', '1 oz (28 g)', 164, 6.1, 14.2, 6, 3.5, 'fat'),
  f('walnuts', 'Walnuts', '1 oz (28 g)', 185, 3.9, 18.5, 4.3, 1.9, 'fat'),
  // Dairy
  f('milk-2', 'Milk, 2%', '1 cup (244 g)', 122, 11.7, 4.8, 8.1, 0, 'dairy'),
  f('milk-whole', 'Milk, whole', '1 cup (244 g)', 149, 11.7, 7.9, 7.7, 0, 'dairy'),
  f('greek-yogurt', 'Greek yogurt, plain nonfat', '1 container (170 g)', 100, 6.1, 0.7, 17.3, 0, 'dairy'),
  f('yogurt', 'Yogurt, plain whole milk', '1 cup (245 g)', 149, 11.4, 8, 8.5, 0, 'dairy'),
  f('cottage-cheese', 'Cottage cheese, 1%', '½ cup (113 g)', 81, 3.1, 1.2, 14, 0, 'dairy'),
  f('cheddar', 'Cheddar cheese', '1 oz (28 g)', 113, 0.4, 9.3, 7, 0, 'dairy'),
  f('mozzarella', 'Mozzarella, part-skim', '1 oz (28 g)', 72, 0.8, 4.5, 6.9, 0, 'dairy'),
  f('butter', 'Butter', '1 tbsp (14 g)', 102, 0, 11.5, 0.1, 0, 'fat'),
  f('olive-oil', 'Olive oil', '1 tbsp (13.5 g)', 119, 0, 13.5, 0, 0, 'fat'),
  // Drinks
  f('orange-juice', 'Orange juice', '1 cup (248 g)', 112, 25.8, 0.5, 1.7, 0.5, 'drink'),
  f('coffee', 'Coffee, black', '1 cup (237 ml)', 2, 0, 0, 0.3, 0, 'drink'),
  f('tea', 'Tea, unsweetened', '1 cup (237 ml)', 2, 0.7, 0, 0, 0, 'drink'),
  f('cola', 'Cola', '1 can (355 ml)', 140, 39, 0, 0, 0, 'drink'),
  // Treats & fast food
  f('pizza', 'Cheese pizza', '1 slice, 14" (107 g)', 285, 35.7, 10.4, 12.2, 2.5, 'snack'),
  f('fries', 'French fries', '1 medium (117 g)', 365, 48.4, 17.2, 4, 4.4, 'snack'),
  f('dark-chocolate', 'Dark chocolate, 70–85%', '1 oz (28 g)', 170, 13, 12.1, 2.2, 3.1, 'snack'),
  f('ice-cream', 'Vanilla ice cream', '½ cup (66 g)', 137, 15.6, 7.3, 2.3, 0.5, 'snack'),
];

export function searchCommonFoods(q: string, limit = 8): CommonFood[] {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  const words = s.split(/\s+/);
  return COMMON_FOODS
    .map((c) => {
      const n = c.name.toLowerCase();
      const hit = words.every((w) => n.includes(w));
      return { c, score: !hit ? -1 : n.startsWith(s) ? 3 : n.split(/[\s,]+/).some((w) => w.startsWith(words[0])) ? 2 : 1 };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.c);
}
