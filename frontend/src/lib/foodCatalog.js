export const FOOD_ITEMS = [
  // Raw -> Vegetable
  { food_name: 'Tomato', category: 'Raw', food_group: 'Vegetable' },
  { food_name: 'Cucumber', category: 'Raw', food_group: 'Vegetable' },
  { food_name: 'Carrot', category: 'Raw', food_group: 'Vegetable' },
  { food_name: 'Spinach', category: 'Raw', food_group: 'Vegetable' },
  { food_name: 'Potato', category: 'Raw', food_group: 'Vegetable' },
  { food_name: 'Onion', category: 'Raw', food_group: 'Vegetable' },
  {
    food_name: 'Cut Vegetables (Mixed)',
    category: 'Raw',
    food_group: 'Vegetable',
  },

  // Raw -> Fruit
  { food_name: 'Banana', category: 'Raw', food_group: 'Fruit' },
  { food_name: 'Apple', category: 'Raw', food_group: 'Fruit' },
  { food_name: 'Mango', category: 'Raw', food_group: 'Fruit' },

  // Cooked -> Grain
  { food_name: 'Rice', category: 'Cooked', food_group: 'Grain' },
  { food_name: 'Chapati', category: 'Cooked', food_group: 'Grain' },
  { food_name: 'Biryani', category: 'Cooked', food_group: 'Grain' },

  // Cooked -> Curry
  { food_name: 'Dal', category: 'Cooked', food_group: 'Curry' },
  { food_name: 'Vegetable Gravy', category: 'Cooked', food_group: 'Curry' },

  // Cooked -> Dairy
  { food_name: 'Paneer Curry', category: 'Cooked', food_group: 'Dairy' },
  { food_name: 'Dairy Sweet', category: 'Cooked', food_group: 'Dairy' },

  // Cooked -> Fried
  { food_name: 'Fried Snacks', category: 'Cooked', food_group: 'Fried' },
]

export const FOOD_GROUPS = [
  'Grain',
  'Curry',
  'Dairy',
  'Fried',
  'Vegetable',
  'Fruit',
]

export const FOOD_GROUP_BY_NAME = Object.fromEntries(
  FOOD_ITEMS.map((item) => [item.food_name, item.food_group])
)

export function getFoodItemsByCategory(category) {
  return FOOD_ITEMS.filter((item) => item.category === category)
}

export function getFoodGroupForItem(foodName) {
  return FOOD_GROUP_BY_NAME[foodName] || ''
}

export const VALIDATION_BOUNDS = {
  maxPrepHours: 72,
  tempMin: 18,
  tempMax: 42,
  humidityMin: 30,
  humidityMax: 90,
  quantityMin: 0.5,
  quantityMax: 25,
  quantityStep: 0.5,
}
