import { productStorage } from "@/lib/storage";
import { Product } from "@/types";

interface KaryanaItem {
  name: string;
  unit?: Product["unit"];
}

interface KaryanaGroup {
  category: string;
  code: string;
  unit: Product["unit"];
  items: KaryanaItem[];
}

const karyanaGroups: KaryanaGroup[] = [
  {
    category: "Flour & Grains", code: "FLR", unit: "kg", items: [
      { name: "Whole Wheat Atta" }, { name: "Chakki Atta" }, { name: "Fine Wheat Flour (Maida)" },
      { name: "Gram Flour (Besan)" }, { name: "Semolina (Sooji)" }, { name: "Rice Flour" },
      { name: "Corn Flour" }, { name: "Corn Starch" }, { name: "Barley Flour" },
      { name: "Millet Flour (Bajra)" }, { name: "Sorghum Flour (Jowar)" }, { name: "Broken Wheat (Dalia)" },
    ],
  },
  {
    category: "Rice", code: "RIC", unit: "kg", items: [
      { name: "Basmati Rice" }, { name: "Super Basmati Rice" }, { name: "1121 Basmati Rice" },
      { name: "Sella Basmati Rice" }, { name: "IRRI Rice" }, { name: "Broken Rice" },
      { name: "Brown Rice" }, { name: "Short Grain Rice" }, { name: "Rice for Kheer" },
    ],
  },
  {
    category: "Pulses & Beans", code: "PLS", unit: "kg", items: [
      { name: "Red Lentils (Masoor)" }, { name: "Split Red Lentils (Masoor Dal)" },
      { name: "Yellow Lentils (Moong Dal)" }, { name: "Whole Green Gram (Moong)" },
      { name: "Split Green Gram with Skin" }, { name: "Split Green Gram without Skin" },
      { name: "Chana Dal" }, { name: "Whole Chickpeas (White Chana)" },
      { name: "Black Chickpeas (Kala Chana)" }, { name: "Black Gram (Mash Dal)" },
      { name: "Split Black Gram (Mash Dal)" }, { name: "Kidney Beans (Lobia)" },
      { name: "Red Kidney Beans" }, { name: "White Beans" }, { name: "Mixed Lentils" },
    ],
  },
  {
    category: "Cooking Oil & Ghee", code: "OIL", unit: "liter", items: [
      { name: "Cooking Oil - Loose" }, { name: "Sunflower Oil" }, { name: "Canola Oil" },
      { name: "Soybean Oil" }, { name: "Corn Oil" }, { name: "Olive Oil" },
      { name: "Coconut Oil" }, { name: "Banaspati Ghee", unit: "kg" },
      { name: "Desi Ghee", unit: "kg" }, { name: "Clarified Butter", unit: "kg" },
    ],
  },
  {
    category: "Salt, Sugar & Sweeteners", code: "SWT", unit: "kg", items: [
      { name: "White Sugar" }, { name: "Brown Sugar" }, { name: "Raw Sugar (Gur)" },
      { name: "Jaggery Blocks (Gur)" }, { name: "Icing Sugar" }, { name: "Rock Salt" },
      { name: "Table Salt" }, { name: "Black Salt (Kala Namak)" }, { name: "Pink Salt" },
      { name: "Sugar Substitutes", unit: "piece" },
    ],
  },
  {
    category: "Spices & Masala", code: "SPC", unit: "piece", items: [
      { name: "Red Chili Powder Pack" }, { name: "Turmeric Powder Pack" }, { name: "Coriander Powder Pack" },
      { name: "Cumin Seeds Pack" }, { name: "Cumin Powder Pack" }, { name: "Black Pepper Pack" },
      { name: "White Pepper Pack" }, { name: "Garam Masala Pack" }, { name: "Biryani Masala Pack" },
      { name: "Karahi Masala Pack" }, { name: "Tikka Masala Pack" }, { name: "Qorma Masala Pack" },
      { name: "Chaat Masala Pack" }, { name: "Cinnamon Sticks Pack" }, { name: "Cloves Pack" },
      { name: "Green Cardamom Pack" }, { name: "Black Cardamom Pack" }, { name: "Bay Leaves Pack" },
      { name: "Mustard Seeds Pack" }, { name: "Fenugreek Seeds Pack" }, { name: "Ajwain Pack" },
      { name: "Fennel Seeds Pack" }, { name: "Dried Mint Pack" }, { name: "Whole Dried Red Chilies Pack" },
    ],
  },
  {
    category: "Tea & Coffee", code: "TEA", unit: "piece", items: [
      { name: "Black Tea Leaves" }, { name: "Green Tea" }, { name: "Tea Bags" },
      { name: "Cardamom Tea" }, { name: "Instant Coffee" }, { name: "Ground Coffee" },
      { name: "Coffee Sachets" }, { name: "Cocoa Powder" }, { name: "Tea Whitener" },
      { name: "Hot Chocolate Mix" },
    ],
  },
  {
    category: "Dairy & Eggs", code: "DRY", unit: "piece", items: [
      { name: "Fresh Milk", unit: "liter" }, { name: "UHT Milk 1 Litre" }, { name: "Milk Powder" },
      { name: "Yogurt" }, { name: "Butter" }, { name: "Cheddar Cheese" },
      { name: "Processed Cheese Slices" }, { name: "Cream" }, { name: "Eggs" },
      { name: "Flavoured Milk" }, { name: "Lassi" }, { name: "Desi Yogurt" },
    ],
  },
  {
    category: "Bakery & Breakfast", code: "BAK", unit: "piece", items: [
      { name: "White Bread" }, { name: "Whole Wheat Bread" }, { name: "Buns" },
      { name: "Rusk" }, { name: "Toast Biscuits" }, { name: "Oats" },
      { name: "Cornflakes" }, { name: "Breakfast Cereal" }, { name: "Jam" },
      { name: "Honey" }, { name: "Peanut Butter" }, { name: "Pancake Mix" },
    ],
  },
  {
    category: "Biscuits & Snacks", code: "SNK", unit: "piece", items: [
      { name: "Plain Tea Biscuits" }, { name: "Chocolate Biscuits" }, { name: "Cream Biscuits" },
      { name: "Salted Crackers" }, { name: "Digestive Biscuits" }, { name: "Wafer Biscuits" },
      { name: "Potato Chips" }, { name: "Corn Snacks" }, { name: "Nimko Mix" },
      { name: "Roasted Peanuts" }, { name: "Salted Peanuts" }, { name: "Popcorn" },
      { name: "Instant Noodles" }, { name: "Vermicelli (Sheer Khurma)" }, { name: "Macaroni" },
      { name: "Pasta" }, { name: "Soup Sachet" }, { name: "Puffed Rice Snacks" },
    ],
  },
  {
    category: "Sweets & Confectionery", code: "SWT2", unit: "piece", items: [
      { name: "Milk Chocolate Bar" }, { name: "Chocolate Candy" }, { name: "Fruit Candy" },
      { name: "Lollipops" }, { name: "Chewing Gum" }, { name: "Mints" },
      { name: "Jelly Sweets" }, { name: "Toffees" }, { name: "Marshmallows" },
      { name: "Dates" }, { name: "Raisins" }, { name: "Mixed Nuts" },
    ],
  },
  {
    category: "Beverages", code: "BEV", unit: "piece", items: [
      { name: "Bottled Water" }, { name: "Sparkling Water" }, { name: "Cola Drink" },
      { name: "Lemon-Lime Drink" }, { name: "Orange Drink" }, { name: "Malt Drink" },
      { name: "Fruit Juice" }, { name: "Mango Drink" }, { name: "Energy Drink" },
      { name: "Syrup Concentrate" }, { name: "Instant Drink Powder" }, { name: "Coconut Water" },
    ],
  },
  {
    category: "Condiments & Sauces", code: "CND", unit: "piece", items: [
      { name: "Tomato Ketchup" }, { name: "Chili Garlic Sauce" }, { name: "Hot Sauce" },
      { name: "Soy Sauce" }, { name: "Vinegar" }, { name: "Mayonnaise" },
      { name: "Mustard Sauce" }, { name: "Mixed Pickle" }, { name: "Mango Pickle" },
      { name: "Tamarind Chutney" }, { name: "Tomato Paste" },
    ],
  },
  {
    category: "Fresh Fruits", code: "FRT", unit: "kg", items: [
      { name: "Apples" }, { name: "Bananas" }, { name: "Oranges" }, { name: "Mangoes" },
      { name: "Guavas" }, { name: "Grapes" }, { name: "Pomegranates" }, { name: "Dates - Fresh" },
      { name: "Lemons" }, { name: "Seasonal Melon" }, { name: "Seasonal Fruit" },
    ],
  },
  {
    category: "Fresh Vegetables", code: "VEG", unit: "kg", items: [
      { name: "Potatoes" }, { name: "Onions" }, { name: "Tomatoes" }, { name: "Garlic" },
      { name: "Ginger" }, { name: "Green Chilies" }, { name: "Cucumbers" }, { name: "Carrots" },
      { name: "Cabbage" }, { name: "Cauliflower" }, { name: "Spinach" }, { name: "Fresh Coriander" },
      { name: "Lemons - Produce" }, { name: "Seasonal Vegetables" },
    ],
  },
  {
    category: "Frozen Foods", code: "FRZ", unit: "piece", items: [
      { name: "Frozen Paratha" }, { name: "Frozen Samosa" }, { name: "Frozen Spring Rolls" },
      { name: "Frozen Peas" }, { name: "Frozen Mixed Vegetables" }, { name: "Frozen French Fries" },
      { name: "Frozen Chicken Nuggets" }, { name: "Ice Cream Tub" },
    ],
  },
  {
    category: "Cleaning & Household", code: "CLN", unit: "piece", items: [
      { name: "Laundry Detergent Powder" }, { name: "Laundry Detergent Liquid" },
      { name: "Dishwashing Liquid" }, { name: "Dishwashing Bar" }, { name: "Floor Cleaner" },
      { name: "Toilet Cleaner" }, { name: "Bleach" }, { name: "Surface Disinfectant" },
      { name: "Hand Wash" }, { name: "Laundry Soap" }, { name: "Scrub Sponge" },
      { name: "Garbage Bags" }, { name: "Tissue Box" }, { name: "Toilet Tissue Roll" },
      { name: "Aluminium Foil" }, { name: "Cling Film" }, { name: "Matchbox" },
      { name: "Candles" }, { name: "Mosquito Repellent" },
    ],
  },
  {
    category: "Personal Care", code: "PER", unit: "piece", items: [
      { name: "Bath Soap" }, { name: "Shampoo" }, { name: "Conditioner" },
      { name: "Toothpaste" }, { name: "Toothbrush" }, { name: "Hair Oil" },
      { name: "Body Lotion" }, { name: "Face Wash" }, { name: "Deodorant" },
      { name: "Sanitary Pads" }, { name: "Disposable Razor" }, { name: "Cotton Buds" },
      { name: "Petroleum Jelly" }, { name: "Talcum Powder" },
    ],
  },
  {
    category: "Baby & Family", code: "BAB", unit: "piece", items: [
      { name: "Baby Diapers" }, { name: "Baby Wipes" }, { name: "Baby Shampoo" },
      { name: "Baby Soap" }, { name: "Baby Powder" }, { name: "Infant Formula" },
      { name: "Feeding Bottle" }, { name: "Baby Lotion" },
    ],
  },
];

/** Add the common Pakistani karyana starter catalog without overwriting store data. */
export const seedKaryanaProducts = (): number => {
  const existing = productStorage.getAll();
  const existingNames = new Set(existing.map((product) => String(product.name ?? "").trim().toLowerCase()));
  const existingSkus = new Set(existing.map((product) => String(product.sku ?? "").trim().toLowerCase()));
  let added = 0;

  for (const group of karyanaGroups) {
    group.items.forEach((item, index) => {
      const sku = `KRY-${group.code}-${String(index + 1).padStart(3, "0")}`;
      if (existingNames.has(item.name.toLowerCase()) || existingSkus.has(sku.toLowerCase())) return;

      productStorage.add({
        name: item.name,
        description: "Starter catalog item. Enter your shop's price and opening quantity before enabling it for sale.",
        category: group.category,
        price: 0,
        cost: 0,
        sku,
        stock: 0,
        minStock: 0,
        unit: item.unit ?? group.unit,
        isActive: false,
        tags: ["karyana", group.code.toLowerCase()],
      });

      existingNames.add(item.name.toLowerCase());
      existingSkus.add(sku.toLowerCase());
      added++;
    });
  }

  return added;
};
/** Add the owner's Urdu item list with indicative market prices; packed items sell whole, loose items by weight. */
export const seedUrduCatalog = async (): Promise<number> => {
  const { urduCatalog } = await import("@/lib/urduCatalogData");
  const existing = productStorage.getAll();
  const known = new Set<string>();
  existing.forEach((p) => {
    known.add(String(p.name ?? "").trim().toLowerCase());
    if (p.translations?.ur) known.add(p.translations.ur.trim());
    known.add(String(p.sku ?? "").trim().toLowerCase());
  });
  let added = 0;
  for (const group of urduCatalog) {
    group.items.forEach(([ur, en, unit, pack, price], index) => {
      const sku = `UR-${group.code}-${String(index + 1).padStart(3, "0")}`;
      if (known.has(ur) || known.has(en.toLowerCase()) || known.has(sku.toLowerCase())) return;
      productStorage.add({
        name: ur,
        description: `${en}${pack ? ` — ${pack}` : " — loose, sold by weight"}. Indicative market price; check against your supplier rate.`,
        category: group.category,
        price,
        cost: 0,
        sku,
        stock: 0,
        minStock: 0,
        unit: unit as Product["unit"],
        isActive: true,
        translations: { ur },
        tags: ["karyana", group.code.toLowerCase(), en.toLowerCase(), pack ? "packed" : "loose"],
      });
      known.add(ur);
      added++;
    });
  }
  return added;
};
