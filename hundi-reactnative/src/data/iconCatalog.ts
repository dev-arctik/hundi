// src/data/iconCatalog.ts
// App-wide catalog of goal-relevant Material Symbols Rounded glyphs, each with
// searchable keyword tags. Backs the inline icon quick-pick on the Piggy Create
// form and the full searchable icon-picker screen (built next round). Every
// `name` is a valid Material Symbols Rounded ligature (the icon font loaded in
// src/theme/fonts.ts), so it renders directly via the shared <Icon> component.

export type IconCatalogEntry = {
  /** Material Symbols Rounded ligature (valid <Icon name=...> glyph). */
  name: string;
  /** Lowercase search keywords (matched against the picker query). */
  tags: string[];
};

// ~50 glyphs across goal-relevant categories. Tags are intentionally broad so a
// natural-language search ("car", "vacation", "gym") surfaces the right glyph.
export const ICON_CATALOG: IconCatalogEntry[] = [
  // Travel
  { name: 'flight', tags: ['travel', 'plane', 'trip', 'vacation', 'holiday', 'flight'] },
  { name: 'flight_takeoff', tags: ['travel', 'plane', 'departure', 'trip', 'vacation'] },
  { name: 'luggage', tags: ['travel', 'suitcase', 'bag', 'trip', 'vacation', 'packing'] },
  { name: 'beach_access', tags: ['travel', 'beach', 'vacation', 'holiday', 'umbrella', 'summer'] },
  { name: 'hiking', tags: ['travel', 'hike', 'trek', 'outdoor', 'adventure', 'mountain'] },
  { name: 'directions_boat', tags: ['travel', 'boat', 'ship', 'cruise', 'ferry'] },
  { name: 'sailing', tags: ['travel', 'sail', 'boat', 'yacht', 'sea', 'ocean'] },

  // Tech
  { name: 'laptop', tags: ['tech', 'laptop', 'computer', 'macbook', 'work', 'gadget'] },
  { name: 'smartphone', tags: ['tech', 'phone', 'mobile', 'gadget', 'device'] },
  { name: 'headphones', tags: ['tech', 'headphones', 'audio', 'music', 'earphones'] },
  { name: 'photo_camera', tags: ['tech', 'camera', 'photo', 'photography', 'gadget'] },
  { name: 'camera', tags: ['tech', 'camera', 'photo', 'photography', 'video'] },
  { name: 'watch', tags: ['tech', 'watch', 'smartwatch', 'wearable', 'accessory', 'time'] },
  { name: 'videogame_asset', tags: ['tech', 'game', 'gaming', 'console', 'controller', 'fun'] },

  // Home
  { name: 'home', tags: ['home', 'house', 'property', 'rent', 'mortgage'] },
  { name: 'villa', tags: ['home', 'house', 'villa', 'property', 'real estate'] },
  { name: 'chair', tags: ['home', 'furniture', 'chair', 'seat', 'decor'] },
  { name: 'bed', tags: ['home', 'furniture', 'bed', 'bedroom', 'mattress', 'sleep'] },
  { name: 'kitchen', tags: ['home', 'kitchen', 'appliance', 'fridge', 'cooking'] },
  { name: 'weekend', tags: ['home', 'furniture', 'sofa', 'couch', 'living room', 'relax'] },

  // Vehicles
  { name: 'directions_car', tags: ['vehicle', 'car', 'auto', 'drive', 'transport'] },
  { name: 'two_wheeler', tags: ['vehicle', 'motorcycle', 'bike', 'scooter', 'transport'] },
  { name: 'directions_bike', tags: ['vehicle', 'bicycle', 'bike', 'cycle', 'fitness'] },
  { name: 'electric_scooter', tags: ['vehicle', 'scooter', 'electric', 'transport', 'ev'] },

  // Education
  { name: 'school', tags: ['education', 'school', 'study', 'college', 'university', 'course'] },
  { name: 'menu_book', tags: ['education', 'book', 'reading', 'study', 'learn', 'course'] },
  { name: 'science', tags: ['education', 'science', 'lab', 'research', 'study', 'experiment'] },

  // Health / fitness
  { name: 'fitness_center', tags: ['health', 'gym', 'fitness', 'workout', 'exercise', 'weights'] },
  { name: 'medical_services', tags: ['health', 'medical', 'doctor', 'hospital', 'care'] },
  { name: 'self_improvement', tags: ['health', 'meditation', 'wellness', 'yoga', 'mindfulness', 'calm'] },

  // Family / pets
  { name: 'child_care', tags: ['family', 'child', 'baby', 'kids', 'care', 'parenting'] },
  { name: 'pets', tags: ['family', 'pet', 'dog', 'cat', 'animal'] },
  { name: 'favorite', tags: ['family', 'love', 'heart', 'wedding', 'relationship'] },
  { name: 'diversity_1', tags: ['family', 'group', 'people', 'community', 'together'] },

  // Money
  { name: 'savings', tags: ['money', 'savings', 'piggy', 'save', 'goal', 'fund'] },
  { name: 'account_balance', tags: ['money', 'bank', 'balance', 'savings', 'finance'] },
  { name: 'payments', tags: ['money', 'payment', 'cash', 'pay', 'finance'] },
  { name: 'redeem', tags: ['money', 'reward', 'gift', 'voucher', 'redeem'] },

  // Celebration
  { name: 'cake', tags: ['celebration', 'cake', 'birthday', 'party', 'anniversary'] },
  { name: 'celebration', tags: ['celebration', 'party', 'event', 'festival', 'fun'] },
  { name: 'card_giftcard', tags: ['celebration', 'gift', 'present', 'reward', 'giftcard'] },

  // Security
  { name: 'security', tags: ['security', 'safety', 'protection', 'emergency', 'shield', 'fund'] },
  { name: 'shield', tags: ['security', 'protection', 'safety', 'insurance', 'emergency'] },
  { name: 'umbrella', tags: ['security', 'insurance', 'protection', 'rainy day', 'cover'] },

  // Shopping
  { name: 'shopping_bag', tags: ['shopping', 'bag', 'buy', 'purchase', 'retail'] },
  { name: 'checkroom', tags: ['shopping', 'clothes', 'fashion', 'wardrobe', 'apparel'] },
  { name: 'diamond', tags: ['shopping', 'jewellery', 'diamond', 'luxury', 'ring', 'gem'] },
];

// Quick-pick subset shown inline on the Piggy Create form's icon row, before the
// "More" button opens the full searchable catalog. Order is intentional (the
// first, `flight`, is the default selection on the Create form).
export const QUICK_PICK_ICONS: string[] = [
  'flight',
  'laptop',
  'security',
  'home',
  'directions_car',
  'school',
];
