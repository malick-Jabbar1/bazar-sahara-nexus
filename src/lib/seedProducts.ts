import { productStorage } from "@/lib/storage";
import { Product } from "@/types";

const babyItems = [
  "Baby Onesie - White", "Baby Onesie - Blue", "Baby Onesie - Pink", "Baby Onesie - Yellow", "Baby Onesie - Green",
  "Baby Romper - Striped", "Baby Romper - Floral", "Baby Romper - Polka Dot", "Baby Romper - Animal", "Baby Romper - Plain",
  "Baby Bodysuit - Cotton", "Baby Bodysuit - Organic", "Baby Bodysuit - Long Sleeve", "Baby Bodysuit - Printed", "Baby Sleepsuit - Stars",
  "Baby Dungarees - Denim", "Baby Dungarees - Corduroy", "Baby Cardigan - Knit", "Baby Cardigan - Cotton", "Baby Jacket - Fleece",
  "Baby Beanie - Wool", "Baby Beanie - Cotton", "Baby Mittens Set", "Baby Booties - Knit", "Baby Booties - Fleece",
  "Baby Socks 3-Pack", "Baby Socks 5-Pack", "Baby Bib Set - 5pcs", "Baby Bib Set - 3pcs", "Baby Dress - Floral",
  "Baby Dress - Tutu", "Baby Dress - Lace", "Baby Shorts - Cotton", "Baby Shorts - Denim", "Baby Leggings - Striped",
  "Baby Leggings - Plain", "Baby T-Shirt - Animal Print", "Baby T-Shirt - Graphic", "Baby T-Shirt - Plain", "Baby Hoodie - Bear Ears",
  "Baby Sweatshirt - Pastel", "Baby Sweatshirt - Graphic", "Baby Pajama Set - Stars", "Baby Pajama Set - Animals", "Baby Snowsuit - Winter",
  "Baby Swimsuit - UV Protection", "Baby Christening Gown", "Baby Formal Suit", "Baby Hat - Sun Protection", "Baby Headband Set",
  "Baby Gloves - Winter", "Baby Vest - Cotton 3pk", "Baby Vest - Wool", "Baby Joggers - Soft", "Baby Joggers - Fleece",
  "Baby Overalls - Corduroy", "Baby Overalls - Denim", "Baby Kimono Top", "Baby Kimono Bodysuit", "Baby Wrap Bodysuit",
  "Baby Tunic - Embroidered", "Baby Tunic - Cotton", "Baby Polo Shirt", "Baby Polo - Striped", "Baby Cargo Pants",
  "Baby Denim Jacket", "Baby Rain Jacket", "Baby Thermal Set", "Baby Thermal Top", "Baby Flannel Shirt",
  "Baby Knit Pants", "Baby Knit Sweater", "Baby Muslin Dress", "Baby Muslin Romper", "Baby Linen Romper",
  "Baby Linen Dress", "Baby Swaddle Blanket", "Baby Sleep Sack", "Baby Sleep Sack - Warm", "Baby Footed Pajamas",
  "Baby Overall Dress", "Baby Puffer Vest", "Baby Puffer Jacket", "Baby Tracksuit Set", "Baby Tracksuit Pants",
  "Baby Bandana Bib", "Baby Mittens - Fleece", "Baby Leg Warmers", "Baby Bloomers - Ruffle", "Baby Bloomers - Cotton",
  "Baby Jumpsuit - Fleece", "Baby Jumpsuit - Cotton", "Baby Cape - Hooded", "Baby Poncho - Knit", "Baby Waistcoat",
  "Baby Kurta Set", "Baby Ethnic Dress", "Baby Party Dress", "Baby Tuxedo Romper", "Baby Bow Tie Set",
];

const womenItems = [
  "Women's Blouse - Silk", "Women's T-Shirt - V-Neck", "Women's Crop Top - Ribbed", "Women's Tank Top - Cotton", "Women's Cardigan - Long",
  "Women's Sweater - Cashmere", "Women's Hoodie - Oversized", "Women's Jacket - Blazer", "Women's Coat - Trench", "Women's Denim Jacket",
  "Women's Jeans - Skinny", "Women's Jeans - Wide Leg", "Women's Trousers - Palazzo", "Women's Shorts - High Waist", "Women's Leggings - Active",
  "Women's Skirt - Midi", "Women's Skirt - Mini Pleated", "Women's Skirt - Maxi Floral", "Women's Dress - Wrap", "Women's Dress - Maxi",
  "Women's Dress - Shift", "Women's Dress - Bodycon", "Women's Dress - A-Line", "Women's Jumpsuit - Wide Leg", "Women's Romper - Summer",
  "Women's Pajama Set - Satin", "Women's Robe - Silk", "Women's Nightgown - Cotton", "Women's Lingerie Set - Lace", "Women's Sports Bra",
  "Women's Yoga Pants", "Women's Workout Top", "Women's Swimsuit - One Piece", "Women's Bikini Set", "Women's Sarong - Beach",
  "Women's Scarf - Pashmina", "Women's Belt - Leather", "Women's Gloves - Leather", "Women's Hat - Fedora", "Women's Socks - Ankle 5pk",
  "Women's Polo Shirt", "Women's Turtleneck", "Women's Puffer Jacket", "Women's Wool Coat", "Women's Rain Jacket",
  "Women's Linen Pants", "Women's Culottes", "Women's Formal Dress", "Women's Silk Camisole", "Women's Denim Skirt",
];

const menItems = [
  "Men's T-Shirt - Crew Neck", "Men's T-Shirt - Henley", "Men's Polo Shirt - Classic", "Men's Oxford Shirt - Blue", "Men's Dress Shirt - White",
  "Men's Flannel Shirt - Plaid", "Men's Denim Shirt", "Men's Linen Shirt - Summer", "Men's Sweater - V-Neck", "Men's Hoodie - Zip Up",
  "Men's Jacket - Bomber", "Men's Jacket - Leather", "Men's Blazer - Slim Fit", "Men's Coat - Pea Coat", "Men's Coat - Overcoat",
  "Men's Jeans - Slim Fit", "Men's Jeans - Straight", "Men's Chinos - Khaki", "Men's Trousers - Formal", "Men's Shorts - Cargo",
  "Men's Shorts - Chino", "Men's Joggers - Cotton", "Men's Sweatpants - Fleece", "Men's Suit - 2 Piece Navy", "Men's Suit - 3 Piece Grey",
  "Men's Vest - Formal", "Men's Tie - Silk", "Men's Bow Tie - Classic", "Men's Belt - Genuine Leather", "Men's Suspenders",
  "Men's Socks - Dress 5pk", "Men's Socks - Athletic 6pk", "Men's Boxers - Cotton 3pk", "Men's Briefs - 5pk", "Men's Undershirt - 3pk",
  "Men's Pajama Set - Cotton", "Men's Robe - Terry", "Men's Swim Trunks", "Men's Board Shorts", "Men's Rashguard",
  "Men's Puffer Jacket", "Men's Windbreaker", "Men's Denim Jacket", "Men's Track Jacket", "Men's Wool Scarf",
  "Men's Gloves - Leather", "Men's Beanie - Wool", "Men's Cap - Baseball", "Men's Kurta - Cotton", "Men's Thobe - Traditional",
];

export const seedGarmentProducts = () => {
  const existing = productStorage.getAll();
  const existingNames = new Set(existing.map(p => p.name));
  let added = 0;

  const createProducts = (items: string[], subcategory: string, priceRange: [number, number], costRatio: number) => {
    items.forEach((name, i) => {
      if (existingNames.has(name)) return;
      const price = +(priceRange[0] + Math.random() * (priceRange[1] - priceRange[0])).toFixed(2);
      const cost = +(price * costRatio).toFixed(2);
      const stock = Math.floor(10 + Math.random() * 90);
      const sku = `GAR-${subcategory.slice(0, 3).toUpperCase()}-${String(i + 1).padStart(3, "0")}`;

      productStorage.add({
        name,
        description: `${subcategory} garment - ${name}`,
        category: `Garments - ${subcategory}`,
        price,
        cost,
        sku,
        barcode: `${Date.now()}${Math.floor(Math.random() * 1000)}`,
        stock,
        minStock: 5,
        unit: "piece" as const,
        isActive: true,
        tags: ["garments", subcategory.toLowerCase()],
      });
      added++;
    });
  };

  createProducts(babyItems, "Baby", [5, 35], 0.45);
  createProducts(womenItems, "Women", [15, 120], 0.4);
  createProducts(menItems, "Men", [12, 150], 0.4);

  return added;
};
