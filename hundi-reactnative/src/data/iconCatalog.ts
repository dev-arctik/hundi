// src/data/iconCatalog.ts
// App-wide catalog of Material Symbols Rounded glyphs for categories and piggy goals: named groups (everyday spending first), each glyph with searchable keyword tags.
// Backs the shared searchable picker (IconPickerGrid), the Categories quick-pick (CategoryIconGrid) and the Piggy form's quick-pick, and holds their default icons.
// Every `name` must be a real ligature in the bundled icon font (src/theme/fonts.ts), or <Icon> renders the raw word instead of a glyph.
// `money_bag` is deliberately absent: it is the Savings bucket's own icon. `savings` is the Piggy Bank's.

export type IconCatalogEntry = {
  /** Material Symbols Rounded ligature (valid <Icon name=...> glyph). */
  name: string;
  /** Lowercase search keywords, including common Indian ones (kirana, bijli, mandir). */
  tags: string[];
};

export type IconGroup = {
  /** Heading shown above the group in the picker; its words are searchable too. */
  title: string;
  icons: IconCatalogEntry[];
};

export const ICON_GROUPS: IconGroup[] = [
  {
    title: 'Food & drink',
    icons: [
      { name: 'restaurant', tags: ['food', 'dining', 'eating', 'out', 'dinner', 'lunch', 'hotel', 'meal'] },
      { name: 'shopping_cart', tags: ['groceries', 'grocery', 'supermarket', 'kirana', 'ration', 'cart'] },
      { name: 'grocery', tags: ['groceries', 'kirana', 'ration', 'vegetables', 'sabzi', 'essentials', 'eggs', 'milk', 'basket'] },
      { name: 'nutrition', tags: ['fruit', 'vegetables', 'sabzi', 'healthy', 'apple', 'diet'] },
      { name: 'local_cafe', tags: ['cafe', 'coffee', 'tea', 'chai', 'drink'] },
      { name: 'emoji_food_beverage', tags: ['tea', 'chai', 'hot', 'drink', 'green tea'] },
      { name: 'fastfood', tags: ['burger', 'junk', 'snacks', 'takeaway', 'cola', 'sandwich', 'lunch'] },
      { name: 'local_pizza', tags: ['pizza', 'slice', 'italian'] },
      { name: 'ramen_dining', tags: ['noodles', 'maggi', 'ramen', 'chinese', 'soup'] },
      { name: 'rice_bowl', tags: ['rice', 'biryani', 'thali', 'tiffin', 'meal'] },
      { name: 'bakery_dining', tags: ['bakery', 'bread', 'croissant', 'breakfast'] },
      { name: 'icecream', tags: ['ice cream', 'dessert', 'sweets', 'kulfi'] },
      { name: 'cookie', tags: ['cookies', 'biscuits', 'sweets', 'mithai', 'snacks'] },
      { name: 'set_meal', tags: ['fish', 'seafood', 'meat', 'non veg', 'kebab'] },
      { name: 'water_bottle', tags: ['water', 'bottle', 'drinks', 'juice', 'milk'] },
      { name: 'local_bar', tags: ['bar', 'drinks', 'cocktail', 'alcohol', 'party', 'pub', 'club'] },
      { name: 'liquor', tags: ['alcohol', 'wine', 'beer', 'daru', 'drinks'] },
      { name: 'delivery_dining', tags: ['food', 'delivery', 'swiggy', 'zomato', 'order', 'takeaway'] },
    ],
  },
  {
    title: 'Bills & utilities',
    icons: [
      { name: 'receipt_long', tags: ['bill', 'bills', 'receipt', 'invoice', 'utilities'] },
      { name: 'bolt', tags: ['electricity', 'electric', 'power', 'current', 'bijli', 'light bill', 'charging'] },
      { name: 'water_drop', tags: ['water', 'water bill', 'paani'] },
      { name: 'propane_tank', tags: ['gas', 'lpg', 'cylinder', 'cooking gas', 'png'] },
      { name: 'wifi', tags: ['wifi', 'internet', 'broadband', 'fibre', 'router'] },
      { name: 'call', tags: ['phone', 'call', 'mobile bill', 'postpaid', 'landline'] },
      { name: 'sim_card', tags: ['recharge', 'mobile recharge', 'sim', 'prepaid', 'data'] },
      { name: 'tv', tags: ['tv', 'television', 'dth', 'cable', 'set top box'] },
      { name: 'subscriptions', tags: ['subscription', 'ott', 'netflix', 'streaming', 'youtube', 'video'] },
      { name: 'real_estate_agent', tags: ['rent', 'landlord', 'house rent', 'pg', 'deposit'] },
      { name: 'key', tags: ['rent', 'keys', 'lease', 'hostel', 'pg'] },
      { name: 'delete', tags: ['garbage', 'waste', 'trash', 'bin', 'society', 'scrap', 'raddi'] },
      { name: 'event_repeat', tags: ['recurring', 'monthly', 'renewal', 'repeat', 'subscription'] },
    ],
  },
  {
    title: 'Transport',
    icons: [
      { name: 'local_gas_station', tags: ['petrol', 'diesel', 'fuel', 'gas station', 'cng', 'pump'] },
      { name: 'directions_bus', tags: ['bus', 'transport', 'commute', 'ticket'] },
      { name: 'train', tags: ['train', 'railway', 'irctc', 'rail', 'commute'] },
      { name: 'subway', tags: ['metro', 'subway', 'underground', 'commute'] },
      { name: 'local_taxi', tags: ['taxi', 'cab', 'ola', 'uber', 'ride'] },
      { name: 'electric_rickshaw', tags: ['auto', 'rickshaw', 'autorickshaw', 'tuktuk', 'toto', 'ride'] },
      { name: 'local_parking', tags: ['parking', 'park', 'valet'] },
      { name: 'toll', tags: ['toll', 'fastag', 'highway', 'coins'] },
      { name: 'directions_car', tags: ['vehicle', 'car', 'auto', 'drive', 'transport'] },
      { name: 'two_wheeler', tags: ['vehicle', 'motorcycle', 'motorbike', 'bike', 'scooter', 'scooty', 'transport'] },
      { name: 'directions_bike', tags: ['vehicle', 'bicycle', 'bike', 'cycle', 'fitness'] },
      { name: 'electric_scooter', tags: ['vehicle', 'scooter', 'electric', 'transport', 'ev'] },
      { name: 'car_repair', tags: ['car', 'repair', 'service', 'mechanic', 'garage', 'tyre', 'puncture', 'car wash'] },
      { name: 'traffic', tags: ['traffic', 'challan', 'fine', 'signal'] },
      { name: 'local_shipping', tags: ['courier', 'delivery', 'truck', 'movers', 'shipping', 'packers'] },
    ],
  },
  {
    title: 'Shopping',
    icons: [
      { name: 'shopping_bag', tags: ['shopping', 'bag', 'buy', 'purchase', 'retail'] },
      { name: 'checkroom', tags: ['shopping', 'clothes', 'fashion', 'wardrobe', 'apparel', 'hanger'] },
      { name: 'apparel', tags: ['clothes', 'shirt', 'tshirt', 'fashion', 'kapde'] },
      { name: 'storefront', tags: ['shop', 'store', 'market', 'dukaan'] },
      { name: 'podiatry', tags: ['shoes', 'footwear', 'foot', 'chappal', 'sandals'] },
      { name: 'eyeglasses', tags: ['glasses', 'spectacles', 'specs', 'sunglasses', 'chashma', 'eye', 'optician'] },
      { name: 'diamond', tags: ['shopping', 'jewellery', 'jewelry', 'diamond', 'luxury', 'ring', 'gem'] },
      { name: 'card_giftcard', tags: ['celebration', 'gift', 'present', 'reward', 'giftcard', 'voucher'] },
      { name: 'package_2', tags: ['parcel', 'package', 'online order', 'amazon', 'flipkart', 'box'] },
    ],
  },
  {
    title: 'Home',
    icons: [
      { name: 'home', tags: ['home', 'house', 'property', 'rent', 'mortgage', 'ghar'] },
      { name: 'villa', tags: ['home', 'house', 'villa', 'property', 'real estate'] },
      { name: 'apartment', tags: ['flat', 'apartment', 'society', 'maintenance', 'building'] },
      { name: 'home_repair_service', tags: ['repair', 'tools', 'toolbox', 'maintenance', 'handyman', 'pest control'] },
      { name: 'plumbing', tags: ['plumber', 'plumbing', 'pipe', 'tap', 'leak', 'repair', 'bathroom'] },
      { name: 'construction', tags: ['construction', 'renovation', 'tools', 'repair'] },
      { name: 'format_paint', tags: ['paint', 'painting', 'whitewash', 'renovation'] },
      { name: 'cleaning_services', tags: ['cleaning', 'broom', 'maid', 'jhadu', 'bai', 'mop', 'pocha', 'vacuum'] },
      { name: 'local_laundry_service', tags: ['laundry', 'washing machine', 'dhobi', 'wash', 'clothes'] },
      { name: 'iron', tags: ['iron', 'ironing', 'press', 'istri', 'dhobi', 'clothes'] },
      { name: 'chair', tags: ['home', 'furniture', 'chair', 'seat', 'decor'] },
      { name: 'weekend', tags: ['home', 'furniture', 'sofa', 'couch', 'living room', 'relax'] },
      { name: 'bed', tags: ['home', 'furniture', 'bed', 'bedroom', 'mattress', 'sleep'] },
      { name: 'kitchen', tags: ['home', 'kitchen', 'appliance', 'fridge', 'refrigerator', 'cooking'] },
      { name: 'blender', tags: ['mixer', 'blender', 'grinder', 'juicer', 'appliance', 'microwave'] },
      { name: 'ac_unit', tags: ['ac', 'air conditioner', 'cooling', 'snow', 'winter', 'fan', 'cooler'] },
      { name: 'potted_plant', tags: ['plant', 'plants', 'pot', 'garden', 'decor', 'gardening', 'mali', 'lawn'] },
    ],
  },
  {
    title: 'Health',
    icons: [
      { name: 'medication', tags: ['medicine', 'medicines', 'pills', 'pharmacy', 'chemist', 'dawa', 'tablets', 'vaccine'] },
      { name: 'medical_services', tags: ['health', 'medical', 'doctor', 'hospital', 'care', 'first aid'] },
      { name: 'local_hospital', tags: ['hospital', 'clinic', 'admission', 'emergency', 'ambulance'] },
      { name: 'stethoscope', tags: ['doctor', 'checkup', 'consultation', 'clinic'] },
      { name: 'dentistry', tags: ['dental', 'dentist', 'teeth', 'tooth'] },
      { name: 'labs', tags: ['lab', 'blood test', 'tests', 'diagnostics'] },
      { name: 'fitness_center', tags: ['health', 'gym', 'fitness', 'workout', 'exercise', 'weights'] },
      { name: 'self_improvement', tags: ['health', 'meditation', 'wellness', 'yoga', 'mindfulness', 'calm'] },
      { name: 'content_cut', tags: ['haircut', 'salon', 'barber', 'hair', 'scissors', 'parlour', 'tailor'] },
      { name: 'spa', tags: ['spa', 'massage', 'beauty', 'skincare', 'parlour'] },
      { name: 'face', tags: ['beauty', 'makeup', 'skincare', 'grooming', 'cosmetics'] },
      { name: 'psychology', tags: ['therapy', 'mental health', 'counselling', 'mind'] },
    ],
  },
  {
    title: 'Family & pets',
    icons: [
      { name: 'family_restroom', tags: ['family', 'parents', 'relatives', 'household'] },
      { name: 'child_care', tags: ['family', 'child', 'baby', 'kids', 'care', 'parenting', 'creche'] },
      { name: 'stroller', tags: ['baby', 'pram', 'newborn', 'diapers', 'infant'] },
      { name: 'toys', tags: ['toys', 'kids', 'children', 'play'] },
      { name: 'elderly', tags: ['parents', 'grandparents', 'elderly', 'senior', 'care'] },
      { name: 'person', tags: ['self', 'personal', 'me', 'pocket money'] },
      { name: 'groups', tags: ['friends', 'group', 'team', 'people'] },
      { name: 'diversity_1', tags: ['family', 'group', 'people', 'community', 'together'] },
      { name: 'favorite', tags: ['family', 'love', 'heart', 'wedding', 'relationship', 'shaadi', 'date'] },
      { name: 'pets', tags: ['family', 'pet', 'dog', 'cat', 'animal', 'vet'] },
    ],
  },
  {
    title: 'Education',
    icons: [
      { name: 'school', tags: ['education', 'school', 'study', 'college', 'university', 'course', 'fees', 'language'] },
      { name: 'menu_book', tags: ['education', 'book', 'reading', 'study', 'learn', 'course', 'novel', 'magazine', 'library'] },
      { name: 'backpack', tags: ['school bag', 'bag', 'backpack', 'kids'] },
      { name: 'edit', tags: ['stationery', 'pencil', 'pen', 'exam', 'certificate'] },
      { name: 'calculate', tags: ['tuition', 'maths', 'calculator', 'accounts'] },
      { name: 'science', tags: ['education', 'science', 'lab', 'research', 'study', 'experiment'] },
    ],
  },
  {
    title: 'Giving & devotion',
    icons: [
      { name: 'volunteer_activism', tags: ['donation', 'charity', 'donate', 'daan', 'help', 'giving', 'family help'] },
      { name: 'temple_hindu', tags: ['temple', 'mandir', 'puja', 'pooja', 'hindu', 'devotion'] },
      { name: 'folded_hands', tags: ['prayer', 'puja', 'pooja', 'namaste', 'devotion', 'blessing', 'gurudwara'] },
      { name: 'candle', tags: ['prayer', 'candle', 'diwali', 'diya', 'puja'] },
      { name: 'mosque', tags: ['mosque', 'masjid', 'eid', 'prayer', 'zakat'] },
      { name: 'church', tags: ['church', 'christmas', 'prayer'] },
      { name: 'temple_buddhist', tags: ['temple', 'buddhist', 'buddha', 'pagoda', 'monastery'] },
      { name: 'festival', tags: ['mela', 'festival', 'tent', 'fair', 'event'] },
      { name: 'celebration', tags: ['celebration', 'party', 'event', 'festival', 'fun', 'diwali', 'holi'] },
      { name: 'redeem', tags: ['money', 'reward', 'gift', 'voucher', 'redeem', 'shagun', 'rakhi'] },
      { name: 'cake', tags: ['celebration', 'cake', 'birthday', 'party', 'anniversary'] },
      { name: 'local_florist', tags: ['flowers', 'bouquet', 'florist', 'phool'] },
    ],
  },
  {
    title: 'Fun',
    icons: [
      { name: 'movie', tags: ['movie', 'movies', 'film', 'cinema', 'theatre', 'drama', 'play'] },
      { name: 'local_activity', tags: ['ticket', 'tickets', 'event', 'concert', 'show'] },
      { name: 'music_note', tags: ['music', 'songs', 'spotify', 'concert'] },
      { name: 'videogame_asset', tags: ['tech', 'game', 'gaming', 'games', 'console', 'controller', 'fun'] },
      { name: 'sports_cricket', tags: ['cricket', 'sports', 'bat', 'match'] },
      { name: 'sports_soccer', tags: ['football', 'soccer', 'sports', 'turf'] },
      { name: 'badminton', tags: ['badminton', 'shuttle', 'racket', 'sports', 'tennis'] },
      { name: 'pool', tags: ['swimming', 'swim', 'pool', 'sports'] },
      { name: 'attractions', tags: ['amusement park', 'rides', 'fair', 'wonderla'] },
      { name: 'palette', tags: ['art', 'painting', 'hobby', 'craft'] },
      { name: 'casino', tags: ['dice', 'games', 'betting', 'lottery', 'cards'] },
    ],
  },
  {
    title: 'Travel',
    icons: [
      { name: 'flight', tags: ['travel', 'plane', 'trip', 'vacation', 'holiday', 'flight'] },
      { name: 'flight_takeoff', tags: ['travel', 'plane', 'departure', 'trip', 'vacation'] },
      { name: 'luggage', tags: ['travel', 'suitcase', 'bag', 'trip', 'vacation', 'packing'] },
      { name: 'hotel', tags: ['hotel', 'stay', 'room', 'oyo', 'lodge', 'accommodation'] },
      { name: 'beach_access', tags: ['travel', 'beach', 'vacation', 'holiday', 'umbrella', 'summer', 'goa'] },
      { name: 'hiking', tags: ['travel', 'hike', 'trek', 'outdoor', 'adventure', 'mountain', 'camping', 'tent', 'hills'] },
      { name: 'directions_boat', tags: ['travel', 'boat', 'ship', 'cruise', 'ferry'] },
      { name: 'sailing', tags: ['travel', 'sail', 'boat', 'yacht', 'sea', 'ocean'] },
      { name: 'public', tags: ['world', 'international', 'abroad', 'visa', 'foreign', 'map', 'tour', 'sightseeing'] },
    ],
  },
  {
    title: 'Tech',
    icons: [
      { name: 'smartphone', tags: ['tech', 'phone', 'mobile', 'gadget', 'device'] },
      { name: 'laptop', tags: ['tech', 'laptop', 'computer', 'macbook', 'work', 'gadget', 'pc', 'desktop'] },
      { name: 'headphones', tags: ['tech', 'headphones', 'audio', 'music', 'earphones', 'speaker'] },
      { name: 'watch', tags: ['tech', 'watch', 'smartwatch', 'wearable', 'accessory', 'time'] },
      { name: 'photo_camera', tags: ['tech', 'camera', 'photo', 'photography', 'gadget'] },
      { name: 'camera', tags: ['tech', 'camera', 'photo', 'photography', 'video', 'lens'] },
      { name: 'print', tags: ['printer', 'printing', 'xerox', 'photocopy'] },
      { name: 'cloud', tags: ['cloud', 'storage', 'icloud', 'backup', 'drive'] },
      { name: 'smart_toy', tags: ['ai', 'robot', 'chatgpt', 'assistant', 'bot'] },
    ],
  },
  {
    title: 'Work',
    icons: [
      { name: 'work', tags: ['work', 'job', 'office', 'salary', 'business', 'freelance', 'briefcase'] },
      { name: 'handshake', tags: ['client', 'deal', 'partnership', 'business', 'commission'] },
      { name: 'store', tags: ['business', 'shop', 'store', 'sales'] },
      { name: 'design_services', tags: ['design', 'freelance', 'project', 'tools'] },
      { name: 'code', tags: ['coding', 'developer', 'software', 'freelance', 'programming'] },
      { name: 'engineering', tags: ['labour', 'worker', 'contractor', 'engineer', 'staff'] },
      { name: 'agriculture', tags: ['farm', 'farming', 'kheti', 'tractor', 'crops'] },
      { name: 'campaign', tags: ['marketing', 'ads', 'advertising', 'promotion'] },
      { name: 'gavel', tags: ['legal', 'lawyer', 'court', 'fees'] },
    ],
  },
  {
    title: 'Money & investments',
    icons: [
      { name: 'currency_rupee', tags: ['rupee', 'rupees', 'money', 'inr', 'upi', 'cash'] },
      { name: 'payments', tags: ['money', 'payment', 'cash', 'pay', 'finance', 'salary'] },
      { name: 'money', tags: ['cash', 'note', 'money', 'currency'] },
      { name: 'account_balance_wallet', tags: ['wallet', 'gpay', 'phonepe', 'paytm', 'upi'] },
      { name: 'credit_card', tags: ['card', 'debit', 'credit', 'payment'] },
      { name: 'credit_score', tags: ['credit', 'card', 'score', 'cibil'] },
      { name: 'qr_code_2', tags: ['qr', 'upi', 'scan', 'pay'] },
      { name: 'local_atm', tags: ['atm', 'cash', 'withdrawal'] },
      { name: 'account_balance', tags: ['money', 'bank', 'balance', 'savings', 'finance', 'fd', 'deposit'] },
      { name: 'savings', tags: ['money', 'savings', 'piggy', 'save', 'goal', 'fund'] },
      { name: 'candlestick_chart', tags: ['stocks', 'shares', 'trading', 'equity', 'market'] },
      { name: 'trending_up', tags: ['mutual fund', 'sip', 'growth', 'investment', 'profit'] },
      { name: 'auto_graph', tags: ['smallcase', 'growth', 'investment', 'graph'] },
      { name: 'bar_chart', tags: ['etf', 'chart', 'index', 'investment', 'portfolio'] },
      { name: 'crown', tags: ['gold', 'sona', 'jewellery', 'sgb', 'sovereign gold bond'] },
      { name: 'request_quote', tags: ['loan', 'emi', 'quote', 'bill', 'lending', 'udhaar'] },
      { name: 'percent', tags: ['interest', 'tax', 'gst', 'emi', 'discount'] },
      { name: 'contract', tags: ['tax', 'itr', 'agreement', 'bond', 'documents', 'policy'] },
      { name: 'health_and_safety', tags: ['health insurance', 'insurance', 'mediclaim', 'cover'] },
      { name: 'shield', tags: ['security', 'protection', 'safety', 'insurance', 'emergency', 'lic'] },
      { name: 'security', tags: ['security', 'safety', 'protection', 'emergency', 'shield', 'fund'] },
      { name: 'umbrella', tags: ['security', 'insurance', 'protection', 'rainy day', 'cover'] },
      { name: 'currency_bitcoin', tags: ['crypto', 'bitcoin'] },
      { name: 'currency_exchange', tags: ['refund', 'exchange', 'forex', 'cashback', 'transfer'] },
    ],
  },
  {
    title: 'Other',
    icons: [
      { name: 'category', tags: ['other', 'general', 'misc', 'miscellaneous', 'category'] },
      { name: 'more_horiz', tags: ['other', 'more', 'misc', 'etc'] },
      { name: 'star', tags: ['favourite', 'special', 'star', 'important'] },
      { name: 'eco', tags: ['nature', 'green', 'leaf', 'organic', 'environment'] },
      { name: 'lock', tags: ['locker', 'lock', 'private', 'deposit'] },
    ],
  },
];

// Starting icon for a new category: neutral on purpose, so an entry the user never picked an icon for doesn't claim a meaning.
export const DEFAULT_CATEGORY_ICON = 'category';

// Quick-pick shown inline on the Categories add/edit forms, before "More icons" opens the full picker.
// Everyday spending, with the default first so a new category opens with its selection in the top-left tile.
export const CATEGORY_QUICK_PICK_ICONS: string[] = [
  DEFAULT_CATEGORY_ICON,
  'restaurant',
  'shopping_cart',
  'local_cafe',
  'shopping_bag',
  'receipt_long',
  'bolt',
  'sim_card',
  'home',
  'local_gas_station',
  'directions_bus',
  'medication',
  'school',
  'movie',
  'volunteer_activism',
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

// Lowercase words of a glyph name, tag or title: "local_gas_station" → local, gas, station.
const wordsOf = (text: string) => text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

// Search index, built once: each glyph's own words, plus its group's title words so "transport" finds the whole Transport group.
const SEARCH_INDEX = ICON_GROUPS.flatMap((group) => {
  const groupWords = wordsOf(group.title);
  return group.icons.map((icon) => ({
    name: icon.name,
    ownWords: [icon.name, ...icon.tags].flatMap(wordsOf),
    groupWords,
  }));
});

/**
 * Glyph names matching every word of the query, best matches first.
 * Words match from their start, not anywhere inside, so "tea" doesn't surface "steam".
 * Whole-word hits come first, then partial words, then glyphs that only match through their group's title.
 */
export function searchIcons(query: string): string[] {
  const terms = wordsOf(query);
  const ranked: string[][] = [[], [], []];
  for (const { name, ownWords, groupWords } of SEARCH_INDEX) {
    if (terms.every((t) => ownWords.includes(t))) ranked[0].push(name);
    else if (terms.every((t) => ownWords.some((w) => w.startsWith(t)))) ranked[1].push(name);
    else if (terms.every((t) => [...ownWords, ...groupWords].some((w) => w.startsWith(t)))) ranked[2].push(name);
  }
  return ranked.flat();
}
