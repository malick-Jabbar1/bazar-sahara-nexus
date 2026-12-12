/** Urdu karyana list with indicative Pakistan retail prices (PKR), PBS SPI week ended 10 Dec 2026 where available. */
/** Row: [Urdu name, English name, unit, pack description ('' = loose, sold by weight), price per unit]. */
export type UrduCatalogRow = [string, string, string, string, number];
export const URDU_CATALOG_DATE = "10 Dec 2026";
export const urduCatalog: { category: string; code: string; items: UrduCatalogRow[] }[] = [
{
"category": "Ghee & Oil",
"code": "GHE",
"items": [
[
"سیلو گھی",
"Sufi Ghee",
"packet",
"1 kg pouch",
640
],
[
"خیبر گھی",
"Khyber Ghee",
"packet",
"1 kg pouch",
630
],
[
"ڈالڈا گھی",
"Dalda Ghee",
"packet",
"1 kg pouch",
660
],
[
"بناسپتی گھی",
"Banaspati Ghee",
"packet",
"1 kg pouch",
629
],
[
"دیسی گھی",
"Desi Ghee",
"kg",
"",
2400
],
[
"نعمت آئل",
"Naimat Oil",
"packet",
"1 litre pouch",
630
],
[
"کوکنگ آئل",
"Cooking Oil",
"packet",
"1 litre pouch",
630
],
[
"سرسوں کا تیل",
"Mustard Oil",
"piece",
"1 litre bottle",
700
],
[
"سویا بین آئل",
"Soybean Oil",
"piece",
"1 litre bottle",
650
],
[
"سورج مکھی کا تیل",
"Sunflower Oil",
"piece",
"1 litre bottle",
680
],
[
"کینولا آئل",
"Canola Oil",
"piece",
"1 litre bottle",
690
],
[
"مکئی کا تیل",
"Corn Oil",
"piece",
"1 litre bottle",
750
],
[
"زیتون کا تیل",
"Olive Oil",
"piece",
"500 ml bottle",
1800
],
[
"تل کا تیل",
"Sesame Oil",
"piece",
"250 ml bottle",
450
],
[
"ناریل کا تیل",
"Coconut Oil",
"piece",
"200 ml bottle",
350
],
[
"بادام کا تیل",
"Almond Oil",
"piece",
"100 ml bottle",
400
],
[
"ارنڈی کا تیل",
"Castor Oil",
"piece",
"100 ml bottle",
200
],
[
"مکھن",
"Butter",
"packet",
"200 g pack",
600
],
[
"مارجرین",
"Margarine",
"packet",
"250 g pack",
380
],
[
"کھانے کی چکنائی",
"Cooking Fat",
"packet",
"1 kg pack",
600
]
]
},
{
"category": "Sugar & Sweets",
"code": "SUG",
"items": [
[
"چینی",
"Sugar",
"kg",
"",
136
],
[
"باریک چینی",
"Fine Sugar",
"kg",
"",
145
],
[
"موٹی چینی",
"Coarse Sugar",
"kg",
"",
140
],
[
"شکر",
"Shakkar",
"kg",
"",
240
],
[
"گڑ",
"Gur (Jaggery)",
"kg",
"",
225
],
[
"دیسی گڑ",
"Desi Gur",
"kg",
"",
260
],
[
"گڑ کی ڈلی",
"Gur Pieces",
"kg",
"",
240
],
[
"گڑ کا سفوف",
"Gur Powder",
"kg",
"",
260
],
[
"کھانڈ",
"Khaand",
"kg",
"",
200
],
[
"مصری",
"Misri",
"kg",
"",
400
],
[
"براؤن شوگر",
"Brown Sugar",
"packet",
"500 g pack",
250
],
[
"آئسنگ شوگر",
"Icing Sugar",
"packet",
"500 g pack",
220
],
[
"شہد",
"Honey",
"piece",
"250 g jar",
650
],
[
"کھجور کا شیرہ",
"Date Syrup",
"piece",
"400 g bottle",
550
],
[
"گلوکوز",
"Glucose",
"packet",
"500 g pack",
300
],
[
"مربہ",
"Murabba",
"piece",
"500 g jar",
400
],
[
"اسٹرابیری جام",
"Strawberry Jam",
"piece",
"440 g jar",
480
],
[
"مکس فروٹ جام",
"Mixed Fruit Jam",
"piece",
"440 g jar",
460
],
[
"اورنج جام",
"Orange Marmalade",
"piece",
"440 g jar",
470
],
[
"چاکلیٹ اسپریڈ",
"Chocolate Spread",
"piece",
"350 g jar",
1100
]
]
},
{
"category": "Flour & Grains",
"code": "FLR",
"items": [
[
"گندم کا آٹا",
"Wheat Atta",
"kg",
"",
166
],
[
"چکی کا آٹا",
"Chakki Atta",
"kg",
"",
180
],
[
"فائن آٹا",
"Fine Atta",
"kg",
"",
175
],
[
"میدہ",
"Maida",
"kg",
"",
170
],
[
"سوجی",
"Sooji",
"kg",
"",
180
],
[
"بیسن",
"Besan",
"kg",
"",
320
],
[
"مکئی کا آٹا",
"Maize Flour",
"kg",
"",
160
],
[
"باجرے کا آٹا",
"Bajra Flour",
"kg",
"",
200
],
[
"جو کا آٹا",
"Barley Flour",
"kg",
"",
220
],
[
"چاول کا آٹا",
"Rice Flour",
"kg",
"",
200
],
[
"جوار کا آٹا",
"Jowar Flour",
"kg",
"",
220
],
[
"گندم کا دلیہ",
"Wheat Daliya",
"kg",
"",
200
],
[
"جو کا دلیہ",
"Barley Daliya",
"kg",
"",
240
],
[
"مکئی کا دلیہ",
"Maize Daliya",
"kg",
"",
180
],
[
"اوٹس",
"Oats",
"packet",
"500 g pack",
450
],
[
"جئی",
"Jai (Oats)",
"kg",
"",
500
],
[
"جو",
"Barley",
"kg",
"",
180
],
[
"باجرہ",
"Bajra",
"kg",
"",
160
],
[
"مکئی کے دانے",
"Maize Kernels",
"kg",
"",
140
],
[
"ملٹی گرین آٹا",
"Multigrain Atta",
"packet",
"1 kg pack",
350
]
]
},
{
"category": "Rice",
"code": "RIC",
"items": [
[
"باسمتی چاول",
"Basmati Rice",
"kg",
"",
350
],
[
"سپر کرنل چاول",
"Super Kernel Rice",
"kg",
"",
380
],
[
"سیلا چاول",
"Sella Rice",
"kg",
"",
340
],
[
"1121 چاول",
"1121 Rice",
"kg",
"",
400
],
[
"کائنات چاول",
"Kainat Rice",
"kg",
"",
360
],
[
"ایری چاول",
"IRRI Rice",
"kg",
"",
154
],
[
"ٹوٹا چاول",
"Broken Rice",
"kg",
"",
216
],
[
"موٹا چاول",
"Coarse Rice",
"kg",
"",
160
],
[
"براؤن چاول",
"Brown Rice",
"kg",
"",
400
],
[
"سفید چاول",
"White Rice",
"kg",
"",
250
],
[
"باسمتی ٹوٹا چاول",
"Basmati Broken Rice",
"kg",
"",
216
],
[
"پرانے چاول",
"Old Rice",
"kg",
"",
420
],
[
"نئے چاول",
"New Rice",
"kg",
"",
320
],
[
"چاول کا دلیہ",
"Rice Daliya",
"kg",
"",
220
],
[
"چاول کی سویاں",
"Rice Vermicelli",
"packet",
"200 g pack",
150
],
[
"چاول کے نوڈلز",
"Rice Noodles",
"packet",
"400 g pack",
450
],
[
"چاول کے فلیکس",
"Rice Flakes",
"packet",
"500 g pack",
250
],
[
"پھولے ہوئے چاول",
"Puffed Rice",
"packet",
"250 g pack",
120
],
[
"چاول کا نشاستہ",
"Rice Starch",
"packet",
"250 g pack",
150
]
]
},
{
"category": "Pulses",
"code": "PLS",
"items": [
[
"دال چنا",
"Dal Chana",
"kg",
"",
303
],
[
"دال مسور",
"Dal Masoor",
"kg",
"",
267
],
[
"دال ماش",
"Dal Mash",
"kg",
"",
476
],
[
"دال مونگ",
"Dal Moong",
"kg",
"",
349
],
[
"دال مونگ چھلکے والی",
"Dal Moong with Skin",
"kg",
"",
340
],
[
"دال ماش چھلکے والی",
"Dal Mash with Skin",
"kg",
"",
440
],
[
"ثابت مونگ",
"Whole Moong",
"kg",
"",
340
],
[
"ثابت مسور",
"Whole Masoor",
"kg",
"",
280
],
[
"ثابت ماش",
"Whole Mash",
"kg",
"",
450
],
[
"دال ارہر",
"Dal Arhar",
"kg",
"",
400
],
[
"دال تور",
"Dal Toor",
"kg",
"",
400
],
[
"دال موٹھ",
"Dal Moth",
"kg",
"",
320
],
[
"دال لوبیا",
"Dal Lobia",
"kg",
"",
380
],
[
"مکس دال",
"Mixed Dal",
"kg",
"",
320
],
[
"دال چنا باریک",
"Dal Chana Fine",
"kg",
"",
310
],
[
"دال چنا موٹی",
"Dal Chana Coarse",
"kg",
"",
300
],
[
"دال مسور ثابت",
"Dal Masoor Whole",
"kg",
"",
280
],
[
"دال مسور دھلی",
"Dal Masoor Washed",
"kg",
"",
275
],
[
"دال مونگ دھلی",
"Dal Moong Washed",
"kg",
"",
360
],
[
"دال ماش دھلی",
"Dal Mash Washed",
"kg",
"",
490
]
]
},
{
"category": "Chickpeas & Beans",
"code": "BNS",
"items": [
[
"سفید چنے",
"White Chana",
"kg",
"",
380
],
[
"کالے چنے",
"Black Chana",
"kg",
"",
280
],
[
"دیسی چنے",
"Desi Chana",
"kg",
"",
280
],
[
"کابلی چنے",
"Kabuli Chana",
"kg",
"",
420
],
[
"بھنے ہوئے چنے",
"Roasted Chana",
"kg",
"",
400
],
[
"نمکین چنے",
"Salted Chana",
"kg",
"",
420
],
[
"سفید لوبیا",
"White Lobia",
"kg",
"",
400
],
[
"لال لوبیا",
"Red Lobia",
"kg",
"",
420
],
[
"راجما",
"Rajma",
"kg",
"",
450
],
[
"سفید راجما",
"White Rajma",
"kg",
"",
460
],
[
"سرخ راجما",
"Red Rajma",
"kg",
"",
450
],
[
"خشک مٹر",
"Dry Peas",
"kg",
"",
250
],
[
"سبز خشک مٹر",
"Green Dry Peas",
"kg",
"",
260
],
[
"سفید خشک مٹر",
"White Dry Peas",
"kg",
"",
240
],
[
"سویا بین",
"Soybean",
"kg",
"",
300
],
[
"مونگ پھلی",
"Peanuts",
"kg",
"",
700
],
[
"مکس پھلیاں",
"Mixed Beans",
"kg",
"",
380
],
[
"چنے کی دال",
"Chane ki Dal",
"kg",
"",
303
],
[
"بھنی ہوئی دال",
"Roasted Dal",
"kg",
"",
400
],
[
"چنا چھلکا",
"Chana Chhilka",
"kg",
"",
200
]
]
},
{
"category": "Salt & Spices",
"code": "SPC",
"items": [
[
"آیوڈین والا نمک",
"Iodized Salt",
"packet",
"800 g pack",
60
],
[
"سادہ نمک",
"Plain Salt",
"packet",
"800 g pack",
45
],
[
"باریک نمک",
"Fine Salt",
"packet",
"800 g pack",
55
],
[
"موٹا نمک",
"Coarse Salt",
"kg",
"",
40
],
[
"کالا نمک",
"Black Salt",
"packet",
"100 g pack",
60
],
[
"گلابی نمک",
"Pink Salt",
"packet",
"800 g pack",
120
],
[
"لال مرچ پاؤڈر",
"Red Chilli Powder",
"kg",
"",
1000
],
[
"کشمیری مرچ",
"Kashmiri Chilli",
"kg",
"",
1400
],
[
"کالی مرچ",
"Black Pepper",
"kg",
"",
2600
],
[
"سفید مرچ",
"White Pepper",
"kg",
"",
3500
],
[
"ہلدی پاؤڈر",
"Turmeric Powder",
"kg",
"",
800
],
[
"دھنیا پاؤڈر",
"Coriander Powder",
"kg",
"",
700
],
[
"زیرہ سفید",
"White Cumin",
"kg",
"",
1800
],
[
"زیرہ کالا",
"Black Cumin",
"kg",
"",
3000
],
[
"گرم مصالحہ",
"Garam Masala",
"packet",
"100 g pack",
250
],
[
"چاٹ مصالحہ",
"Chaat Masala",
"packet",
"100 g pack",
180
],
[
"چائنیز نمک",
"Chinese Salt",
"packet",
"100 g pack",
80
],
[
"امچور پاؤڈر",
"Amchoor Powder",
"packet",
"100 g pack",
150
],
[
"اناردانہ پاؤڈر",
"Anardana Powder",
"packet",
"100 g pack",
200
],
[
"لہسن پاؤڈر",
"Garlic Powder",
"packet",
"100 g pack",
220
]
]
},
{
"category": "Whole Spices",
"code": "WSP",
"items": [
[
"ثابت لال مرچ",
"Whole Red Chilli",
"kg",
"",
900
],
[
"ثابت دھنیا",
"Whole Coriander",
"kg",
"",
550
],
[
"سفید زیرہ",
"Safed Zeera",
"kg",
"",
1800
],
[
"کالا زیرہ",
"Kala Zeera",
"kg",
"",
3000
],
[
"اجوائن",
"Ajwain",
"kg",
"",
1200
],
[
"سونف",
"Saunf",
"kg",
"",
900
],
[
"میتھی دانہ",
"Methi Seeds",
"kg",
"",
500
],
[
"رائی دانہ",
"Mustard Seeds",
"kg",
"",
500
],
[
"کلونجی",
"Kalonji",
"kg",
"",
1000
],
[
"تخم ملنگا",
"Tukh Malanga",
"kg",
"",
900
],
[
"دار چینی",
"Cinnamon",
"kg",
"",
1600
],
[
"لونگ",
"Cloves",
"kg",
"",
4500
],
[
"چھوٹی الائچی",
"Green Cardamom",
"kg",
"",
9000
],
[
"بڑی الائچی",
"Black Cardamom",
"kg",
"",
5500
],
[
"تیز پات",
"Bay Leaves",
"kg",
"",
900
],
[
"جائفل",
"Nutmeg",
"kg",
"",
4000
],
[
"جاوتری",
"Mace",
"kg",
"",
9000
],
[
"خشک ادرک",
"Dry Ginger",
"kg",
"",
1500
],
[
"خشک پودینہ",
"Dry Mint",
"kg",
"",
1200
],
[
"کباب چینی",
"Kabab Chini",
"kg",
"",
6000
]
]
},
{
"category": "Ready Masala",
"code": "MSL",
"items": [
[
"بریانی مصالحہ",
"Biryani Masala",
"packet",
"50 g pack",
150
],
[
"قورمہ مصالحہ",
"Korma Masala",
"packet",
"50 g pack",
140
],
[
"نہاری مصالحہ",
"Nihari Masala",
"packet",
"50 g pack",
150
],
[
"پائے مصالحہ",
"Paye Masala",
"packet",
"50 g pack",
140
],
[
"کڑاہی مصالحہ",
"Karahi Masala",
"packet",
"50 g pack",
140
],
[
"چکن مصالحہ",
"Chicken Masala",
"packet",
"50 g pack",
140
],
[
"چکن تکہ مصالحہ",
"Chicken Tikka Masala",
"packet",
"50 g pack",
150
],
[
"مچھلی مصالحہ",
"Fish Masala",
"packet",
"50 g pack",
140
],
[
"سبزی مصالحہ",
"Sabzi Masala",
"packet",
"50 g pack",
130
],
[
"دال مصالحہ",
"Dal Masala",
"packet",
"50 g pack",
130
],
[
"پلاؤ مصالحہ",
"Pulao Masala",
"packet",
"50 g pack",
140
],
[
"شامی کباب مصالحہ",
"Shami Kabab Masala",
"packet",
"50 g pack",
140
],
[
"چنا مصالحہ",
"Chana Masala",
"packet",
"50 g pack",
130
],
[
"آلو گوشت مصالحہ",
"Aloo Gosht Masala",
"packet",
"50 g pack",
140
],
[
"تندوری مصالحہ",
"Tandoori Masala",
"packet",
"50 g pack",
150
],
[
"باربی کیو مصالحہ",
"BBQ Masala",
"packet",
"50 g pack",
150
],
[
"تکہ بوٹی مصالحہ",
"Tikka Boti Masala",
"packet",
"50 g pack",
150
],
[
"سوپ مصالحہ",
"Soup Masala",
"packet",
"50 g pack",
130
],
[
"فرائیڈ رائس مصالحہ",
"Fried Rice Masala",
"packet",
"50 g pack",
140
],
[
"گول گپے کا مصالحہ",
"Gol Gappay Masala",
"packet",
"50 g pack",
120
]
]
},
{
"category": "Tea & Coffee",
"code": "TEA",
"items": [
[
"چائے کی پتی",
"Tea Leaves",
"packet",
"190 g pack",
465
],
[
"سبز چائے",
"Green Tea Leaves",
"packet",
"100 g pack",
300
],
[
"قہوہ پتی",
"Qehwa Leaves",
"packet",
"100 g pack",
280
],
[
"ٹی بیگ",
"Tea Bags",
"box",
"50 bags",
550
],
[
"الائچی چائے",
"Elaichi Tea",
"packet",
"190 g pack",
520
],
[
"کافی پاؤڈر",
"Coffee Powder",
"piece",
"100 g jar",
1200
],
[
"انسٹنٹ کافی",
"Instant Coffee",
"piece",
"50 g jar",
800
],
[
"کافی وائٹنر",
"Coffee Whitener",
"packet",
"450 g pack",
850
],
[
"کوکو پاؤڈر",
"Cocoa Powder",
"packet",
"100 g pack",
450
],
[
"چاکلیٹ پاؤڈر",
"Chocolate Powder",
"packet",
"200 g pack",
550
],
[
"دودھ والی چائے کا مکس",
"Milk Tea Mix",
"packet",
"10 sachets",
450
],
[
"کافی کریمر",
"Coffee Creamer",
"piece",
"400 g jar",
900
],
[
"گرین ٹی",
"Green Tea Bags",
"box",
"30 bags",
400
],
[
"لیموں والی چائے",
"Lemon Tea",
"box",
"30 bags",
420
],
[
"کشمیری چائے پتی",
"Kashmiri Tea Leaves",
"packet",
"100 g pack",
350
],
[
"قہوہ مکس",
"Qehwa Mix",
"packet",
"100 g pack",
300
],
[
"دار چینی چائے",
"Cinnamon Tea",
"box",
"30 bags",
420
],
[
"ادرک والی چائے",
"Ginger Tea",
"box",
"30 bags",
420
],
[
"ہربل چائے",
"Herbal Tea",
"box",
"30 bags",
450
],
[
"کافی مکس",
"Coffee Mix",
"packet",
"10 sachets",
500
]
]
},
{
"category": "Beverages",
"code": "BEV",
"items": [
[
"روح افزا",
"Rooh Afza",
"piece",
"800 ml bottle",
500
],
[
"جام شیریں",
"Jam-e-Shirin",
"piece",
"800 ml bottle",
480
],
[
"فالسہ شربت",
"Falsa Sharbat",
"piece",
"800 ml bottle",
420
],
[
"لیموں کا شربت",
"Lemon Sharbat",
"piece",
"800 ml bottle",
400
],
[
"بادام کا شربت",
"Badam Sharbat",
"piece",
"800 ml bottle",
500
],
[
"اسکواش",
"Squash",
"piece",
"800 ml bottle",
450
],
[
"آم کا جوس",
"Mango Juice",
"piece",
"1 litre pack",
380
],
[
"سیب کا جوس",
"Apple Juice",
"piece",
"1 litre pack",
380
],
[
"مالٹے کا جوس",
"Orange Juice",
"piece",
"1 litre pack",
380
],
[
"انناس کا جوس",
"Pineapple Juice",
"piece",
"1 litre pack",
400
],
[
"کینو کا جوس",
"Kinnow Juice",
"piece",
"1 litre pack",
380
],
[
"پیکٹ جوس",
"Juice Pack",
"piece",
"200 ml pack",
60
],
[
"کولڈ ڈرنک",
"Cold Drink",
"piece",
"1.5 litre bottle",
200
],
[
"سوڈا واٹر",
"Soda Water",
"piece",
"500 ml bottle",
80
],
[
"منرل واٹر",
"Mineral Water",
"piece",
"1.5 litre bottle",
100
],
[
"انرجی ڈرنک",
"Energy Drink",
"piece",
"250 ml can",
150
],
[
"لیموں سوڈا",
"Lemon Soda",
"piece",
"500 ml bottle",
100
],
[
"گلاب کا شربت",
"Rose Sharbat",
"piece",
"800 ml bottle",
420
],
[
"تخم بالنگا",
"Tukh Balanga",
"packet",
"100 g pack",
100
],
[
"ناریل کا پانی",
"Coconut Water",
"piece",
"330 ml pack",
250
]
]
},
{
"category": "Milk & Dairy",
"code": "DRY",
"items": [
[
"تازہ دودھ",
"Fresh Milk",
"liter",
"",
221
],
[
"پیکٹ دودھ",
"Packet Milk",
"packet",
"1 litre pack",
280
],
[
"ٹیٹرا پیک دودھ",
"Tetra Pack Milk",
"packet",
"1 litre pack",
290
],
[
"خشک دودھ",
"Dry Milk",
"packet",
"400 g pack",
1000
],
[
"دودھ پاؤڈر",
"Milk Powder",
"packet",
"900 g pack",
2200
],
[
"فل کریم دودھ",
"Full Cream Milk",
"packet",
"1 litre pack",
300
],
[
"خشک دودھ کریم",
"Dry Milk Cream",
"packet",
"400 g pack",
950
],
[
"دہی",
"Dahi",
"kg",
"",
260
],
[
"سادہ دہی",
"Plain Yogurt",
"packet",
"500 g cup",
200
],
[
"پنیر",
"Paneer",
"kg",
"",
1600
],
[
"چیڈر پنیر",
"Cheddar Cheese",
"packet",
"200 g pack",
750
],
[
"موزریلا پنیر",
"Mozzarella Cheese",
"packet",
"200 g pack",
700
],
[
"فریش کریم",
"Fresh Cream",
"packet",
"200 ml pack",
260
],
[
"کھویا",
"Khoya",
"kg",
"",
1600
],
[
"ربڑی",
"Rabri",
"kg",
"",
1200
],
[
"لسی",
"Lassi",
"piece",
"250 ml pack",
100
],
[
"میٹھی لسی",
"Sweet Lassi",
"piece",
"250 ml pack",
110
],
[
"کنڈینسڈ دودھ",
"Condensed Milk",
"piece",
"397 g tin",
650
],
[
"بچوں کا دودھ",
"Kids Milk",
"packet",
"400 g pack",
1500
]
]
},
{
"category": "Biscuits & Bakery",
"code": "BKR",
"items": [
[
"سوپر بسکٹ",
"Super Biscuit",
"packet",
"half roll",
50
],
[
"نمکین بسکٹ",
"Salted Biscuit",
"packet",
"half roll",
40
],
[
"میٹھے بسکٹ",
"Sweet Biscuit",
"packet",
"half roll",
40
],
[
"کریم بسکٹ",
"Cream Biscuit",
"packet",
"half roll",
50
],
[
"گلوکوز بسکٹ",
"Glucose Biscuit",
"packet",
"half roll",
30
],
[
"ڈائجسٹو بسکٹ",
"Digestive Biscuit",
"packet",
"half roll",
60
],
[
"نان خطائی",
"Nan Khatai",
"kg",
"",
900
],
[
"کیک رس",
"Cake Rusk",
"packet",
"300 g pack",
350
],
[
"بریڈ",
"Bread",
"packet",
"small loaf",
125
],
[
"ڈبل روٹی",
"Double Roti",
"packet",
"large loaf",
200
],
[
"بن",
"Bun",
"piece",
"1 bun",
40
],
[
"کیک",
"Cake",
"piece",
"small cake",
300
],
[
"رسک",
"Rusk",
"packet",
"300 g pack",
250
],
[
"ویفر",
"Wafer",
"packet",
"1 pack",
50
],
[
"چاکلیٹ ویفر",
"Chocolate Wafer",
"packet",
"1 pack",
60
],
[
"نمک پارے",
"Namak Paray",
"kg",
"",
700
],
[
"شکر پارے",
"Shakar Paray",
"kg",
"",
700
],
[
"کیک رول",
"Cake Roll",
"piece",
"1 roll",
80
],
[
"مکھن بسکٹ",
"Butter Biscuit",
"packet",
"half roll",
60
],
[
"ناریل بسکٹ",
"Coconut Biscuit",
"packet",
"half roll",
50
]
]
},
{
"category": "Sweets & Snacks",
"code": "SNK",
"items": [
[
"ٹافیاں",
"Toffees",
"packet",
"1 pack",
100
],
[
"چاکلیٹ",
"Chocolate",
"piece",
"1 bar",
150
],
[
"چیونگم",
"Chewing Gum",
"packet",
"1 pack",
20
],
[
"لالی پاپ",
"Lollipop",
"piece",
"1 piece",
10
],
[
"جیلی کینڈی",
"Jelly Candy",
"packet",
"1 pack",
50
],
[
"نمکو",
"Nimko",
"kg",
"",
900
],
[
"مکس نمکو",
"Mix Nimko",
"kg",
"",
950
],
[
"آلو چپس",
"Potato Chips",
"packet",
"1 pack",
70
],
[
"پاپڑ",
"Papad",
"packet",
"200 g pack",
150
],
[
"فرائی پاپڑ",
"Fried Papad",
"packet",
"1 pack",
50
],
[
"مونگ دال اسنیک",
"Moong Dal Snack",
"packet",
"1 pack",
50
],
[
"پاپ کارن",
"Popcorn",
"packet",
"1 pack",
50
],
[
"مکئی کے چپس",
"Corn Chips",
"packet",
"1 pack",
70
],
[
"نمکین مونگ پھلی",
"Salted Peanuts",
"packet",
"1 pack",
50
],
[
"چاکلیٹ کینڈی",
"Chocolate Candy",
"packet",
"1 pack",
80
],
[
"مٹھائی",
"Mithai",
"kg",
"",
1200
],
[
"مارش میلو",
"Marshmallow",
"packet",
"1 pack",
200
],
[
"نمکین اسنیکس",
"Salted Snacks",
"packet",
"1 pack",
50
]
]
},
{
"category": "Noodles & Instant Food",
"code": "NDL",
"items": [
[
"نوڈلز",
"Noodles",
"packet",
"1 pack",
80
],
[
"انسٹنٹ نوڈلز",
"Instant Noodles",
"packet",
"1 pack",
80
],
[
"میکرونی",
"Macaroni",
"packet",
"400 g pack",
250
],
[
"اسپاگیٹی",
"Spaghetti",
"packet",
"400 g pack",
300
],
[
"پاستا",
"Pasta",
"packet",
"400 g pack",
300
],
[
"سویاں",
"Seviyan",
"packet",
"200 g pack",
120
],
[
"بھنی ہوئی سویاں",
"Roasted Seviyan",
"packet",
"200 g pack",
130
],
[
"کچی سویاں",
"Plain Seviyan",
"packet",
"200 g pack",
110
],
[
"سوپ پیکٹ",
"Soup Packet",
"packet",
"1 pack",
150
],
[
"چکن سوپ",
"Chicken Soup",
"packet",
"1 pack",
160
],
[
"سبزیوں کا سوپ",
"Vegetable Soup",
"packet",
"1 pack",
150
],
[
"فروزن پراٹھا",
"Frozen Paratha",
"packet",
"5 pieces",
350
],
[
"فروزن سموسے",
"Frozen Samosa",
"packet",
"12 pieces",
500
],
[
"چکن نگٹس",
"Chicken Nuggets",
"packet",
"500 g pack",
950
],
[
"فرائیڈ پیاز",
"Fried Onion",
"packet",
"200 g pack",
300
],
[
"پکوڑا مکس",
"Pakora Mix",
"packet",
"200 g pack",
150
],
[
"گلاب جامن مکس",
"Gulab Jamun Mix",
"packet",
"200 g pack",
300
],
[
"کھیر مکس",
"Kheer Mix",
"packet",
"150 g pack",
200
],
[
"فرنی مکس",
"Firni Mix",
"packet",
"150 g pack",
200
],
[
"حلوہ مکس",
"Halwa Mix",
"packet",
"200 g pack",
250
]
]
},
{
"category": "Sauces & Pickles",
"code": "SAU",
"items": [
[
"ٹماٹو کیچپ",
"Tomato Ketchup",
"piece",
"800 g bottle",
450
],
[
"چلی ساس",
"Chilli Sauce",
"piece",
"300 g bottle",
250
],
[
"چلی گارلک ساس",
"Chilli Garlic Sauce",
"piece",
"300 g bottle",
280
],
[
"سویا ساس",
"Soy Sauce",
"piece",
"300 ml bottle",
220
],
[
"سفید سرکہ",
"White Vinegar",
"piece",
"800 ml bottle",
150
],
[
"سیب کا سرکہ",
"Apple Cider Vinegar",
"piece",
"500 ml bottle",
600
],
[
"مایونیز",
"Mayonnaise",
"piece",
"500 ml jar",
500
],
[
"مسٹرڈ ساس",
"Mustard Sauce",
"piece",
"250 g bottle",
350
],
[
"باربی کیو ساس",
"BBQ Sauce",
"piece",
"300 g bottle",
400
],
[
"پیزا ساس",
"Pizza Sauce",
"piece",
"300 g jar",
400
],
[
"پاستا ساس",
"Pasta Sauce",
"piece",
"400 g jar",
600
],
[
"آم کا اچار",
"Mango Pickle",
"piece",
"1 kg jar",
600
],
[
"مکس اچار",
"Mix Pickle",
"piece",
"1 kg jar",
600
],
[
"لیموں کا اچار",
"Lemon Pickle",
"piece",
"500 g jar",
350
],
[
"لہسن کا اچار",
"Garlic Pickle",
"piece",
"500 g jar",
400
],
[
"گاجر کا مربہ",
"Carrot Murabba",
"piece",
"500 g jar",
400
],
[
"آم کا مربہ",
"Mango Murabba",
"piece",
"500 g jar",
400
],
[
"املی کی چٹنی",
"Imli Chutney",
"piece",
"300 g bottle",
250
],
[
"پودینے کی چٹنی",
"Mint Chutney",
"piece",
"300 g bottle",
250
],
[
"ٹماٹر پیسٹ",
"Tomato Paste",
"piece",
"400 g jar",
350
]
]
},
{
"category": "Dry Fruits",
"code": "DFR",
"items": [
[
"بادام",
"Almonds",
"kg",
"",
3200
],
[
"اخروٹ",
"Walnuts",
"kg",
"",
2800
],
[
"کاجو",
"Cashews",
"kg",
"",
4500
],
[
"پستہ",
"Pistachios",
"kg",
"",
6000
],
[
"کشمش",
"Raisins",
"kg",
"",
1400
],
[
"منقہ",
"Munakka",
"kg",
"",
1600
],
[
"خشک خوبانی",
"Dried Apricot",
"kg",
"",
2000
],
[
"خشک آلو بخارا",
"Dried Plum",
"kg",
"",
1200
],
[
"خشک انجیر",
"Dried Fig",
"kg",
"",
4000
],
[
"کھجور",
"Dates",
"kg",
"",
800
],
[
"عجوہ کھجور",
"Ajwa Dates",
"kg",
"",
4000
],
[
"مضافتی کھجور",
"Mazafati Dates",
"kg",
"",
1400
],
[
"خشک ناریل",
"Dry Coconut",
"kg",
"",
1400
],
[
"ناریل پاؤڈر",
"Coconut Powder",
"packet",
"200 g pack",
350
],
[
"چلغوزہ",
"Chilgoza",
"kg",
"",
12000
],
[
"مکھانے",
"Makhana",
"packet",
"100 g pack",
450
],
[
"کدو کے بیج",
"Pumpkin Seeds",
"kg",
"",
3000
],
[
"سورج مکھی کے بیج",
"Sunflower Seeds",
"kg",
"",
1200
],
[
"خربوزے کے بیج",
"Melon Seeds",
"kg",
"",
2200
]
]
},
{
"category": "Baking",
"code": "BAK",
"items": [
[
"بیکنگ پاؤڈر",
"Baking Powder",
"packet",
"100 g pack",
120
],
[
"بیکنگ سوڈا",
"Baking Soda",
"packet",
"100 g pack",
80
],
[
"خشک خمیر",
"Dry Yeast",
"packet",
"50 g pack",
150
],
[
"کسٹرڈ پاؤڈر",
"Custard Powder",
"packet",
"300 g pack",
350
],
[
"جیلی پاؤڈر",
"Jelly Powder",
"packet",
"80 g pack",
120
],
[
"کیک مکس",
"Cake Mix",
"packet",
"500 g pack",
650
],
[
"پین کیک مکس",
"Pancake Mix",
"packet",
"500 g pack",
600
],
[
"ونیلا ایسنس",
"Vanilla Essence",
"piece",
"25 ml bottle",
80
],
[
"بادام ایسنس",
"Almond Essence",
"piece",
"25 ml bottle",
80
],
[
"فوڈ کلر",
"Food Colour",
"packet",
"25 g pack",
60
],
[
"چاکلیٹ چپس",
"Chocolate Chips",
"packet",
"100 g pack",
350
],
[
"جیلاٹن",
"Gelatin",
"packet",
"50 g pack",
300
],
[
"کارن فلور",
"Corn Flour",
"packet",
"300 g pack",
200
],
[
"کریم پاؤڈر",
"Cream Powder",
"packet",
"100 g pack",
350
],
[
"فالودہ سویاں",
"Falooda Seviyan",
"packet",
"200 g pack",
150
],
[
"گلاب جل",
"Rose Water",
"piece",
"300 ml bottle",
150
],
[
"کیوڑہ",
"Kewra Water",
"piece",
"300 ml bottle",
150
],
[
"فروٹ سالٹ",
"Fruit Salt",
"packet",
"100 g pack",
150
],
[
"گلاب ایسنس",
"Rose Essence",
"piece",
"25 ml bottle",
80
],
[
"پیسٹری کریم",
"Pastry Cream",
"packet",
"200 g pack",
400
]
]
},
{
"category": "Cleaning",
"code": "CLN",
"items": [
[
"نہانے کا صابن",
"Bath Soap",
"piece",
"1 bar",
150
],
[
"کپڑے دھونے کا صابن",
"Laundry Soap",
"piece",
"1 bar",
100
],
[
"برتن دھونے کا صابن",
"Dishwash Bar",
"piece",
"1 bar",
80
],
[
"واشنگ پاؤڈر",
"Washing Powder",
"packet",
"1 kg pack",
500
],
[
"سرف",
"Surf",
"packet",
"1 kg pack",
600
],
[
"لانڈری لیکوئڈ",
"Laundry Liquid",
"piece",
"1 litre bottle",
800
],
[
"فیبرک سافٹنر",
"Fabric Softener",
"piece",
"1 litre bottle",
700
],
[
"بلیچ",
"Bleach",
"piece",
"500 ml bottle",
250
],
[
"فینائل",
"Phenyl",
"piece",
"1 litre bottle",
200
],
[
"فرش صاف کرنے والا لیکوئڈ",
"Floor Cleaner",
"piece",
"1 litre bottle",
450
],
[
"ٹوائلٹ کلینر",
"Toilet Cleaner",
"piece",
"500 ml bottle",
350
],
[
"باتھ روم کلینر",
"Bathroom Cleaner",
"piece",
"500 ml bottle",
400
],
[
"شیشہ صاف کرنے والا لیکوئڈ",
"Glass Cleaner",
"piece",
"500 ml bottle",
350
],
[
"کچن کلینر",
"Kitchen Cleaner",
"piece",
"500 ml bottle",
400
],
[
"برتن دھونے والا لیکوئڈ",
"Dishwash Liquid",
"piece",
"500 ml bottle",
350
],
[
"اسکورنگ پاؤڈر",
"Scouring Powder",
"packet",
"500 g pack",
200
],
[
"اسٹیل وول",
"Steel Wool",
"piece",
"1 piece",
50
],
[
"صفائی والا اسفنج",
"Cleaning Sponge",
"piece",
"1 piece",
60
],
[
"جھاڑو",
"Broom",
"piece",
"1 piece",
300
],
[
"پوچا",
"Mop",
"piece",
"1 piece",
400
]
]
},
{
"category": "Personal Care",
"code": "PER",
"items": [
[
"شیمپو",
"Shampoo",
"piece",
"180 ml bottle",
450
],
[
"کنڈیشنر",
"Conditioner",
"piece",
"180 ml bottle",
450
],
[
"ہینڈ واش",
"Hand Wash",
"piece",
"250 ml bottle",
300
],
[
"سینیٹائزر",
"Sanitizer",
"piece",
"100 ml bottle",
200
],
[
"ٹوتھ پیسٹ",
"Toothpaste",
"piece",
"100 g tube",
300
],
[
"ٹوتھ برش",
"Toothbrush",
"piece",
"1 piece",
120
],
[
"مسواک",
"Miswak",
"piece",
"1 piece",
50
],
[
"ماؤتھ واش",
"Mouthwash",
"piece",
"250 ml bottle",
500
],
[
"شیونگ کریم",
"Shaving Cream",
"piece",
"1 tube",
300
],
[
"شیونگ بلیڈ",
"Shaving Blade",
"packet",
"5 blades",
150
],
[
"باڈی لوشن",
"Body Lotion",
"piece",
"200 ml bottle",
500
],
[
"کولڈ کریم",
"Cold Cream",
"piece",
"1 jar",
300
],
[
"پیٹرولیم جیلی",
"Petroleum Jelly",
"piece",
"100 ml jar",
250
],
[
"ٹیلکم پاؤڈر",
"Talcum Powder",
"piece",
"100 g bottle",
200
],
[
"ہیئر آئل",
"Hair Oil",
"piece",
"200 ml bottle",
350
],
[
"کنگھی",
"Comb",
"piece",
"1 piece",
60
],
[
"نیل کٹر",
"Nail Cutter",
"piece",
"1 piece",
100
],
[
"روئی",
"Cotton Wool",
"packet",
"1 pack",
100
],
[
"کاٹن بڈز",
"Cotton Buds",
"box",
"100 buds",
150
],
[
"سینیٹری پیڈز",
"Sanitary Pads",
"packet",
"1 pack",
350
]
]
},
{
"category": "Household",
"code": "HSE",
"items": [
[
"ماچس",
"Matchbox",
"piece",
"1 box",
7
],
[
"موم بتی",
"Candles",
"packet",
"1 pack",
100
],
[
"بیٹری سیل",
"Battery Cell",
"piece",
"1 cell",
60
],
[
"ایل ای ڈی بلب",
"LED Bulb",
"piece",
"12 W bulb",
400
],
[
"گیس لائٹر",
"Gas Lighter",
"piece",
"1 piece",
150
],
[
"کچن رول",
"Kitchen Roll",
"piece",
"1 roll",
250
],
[
"ٹشو باکس",
"Tissue Box",
"box",
"1 box",
180
],
[
"ٹشو رول",
"Tissue Roll",
"piece",
"1 roll",
100
],
[
"نیپکن",
"Napkins",
"packet",
"1 pack",
120
],
[
"ایلومینیم فوائل",
"Aluminium Foil",
"piece",
"1 roll",
450
],
[
"کلنگ فلم",
"Cling Film",
"piece",
"1 roll",
400
],
[
"کچرے کے تھیلے",
"Garbage Bags",
"packet",
"1 pack",
200
],
[
"پلاسٹک شاپر",
"Plastic Shopper",
"packet",
"1 pack",
150
],
[
"ربڑ بینڈ",
"Rubber Bands",
"packet",
"1 pack",
50
],
[
"سلائی کا دھاگا",
"Sewing Thread",
"piece",
"1 reel",
40
],
[
"سوئی",
"Needle",
"packet",
"1 pack",
30
],
[
"سیفٹی پن",
"Safety Pins",
"packet",
"1 pack",
30
],
[
"مچھر کوائل",
"Mosquito Coil",
"box",
"1 box",
150
],
[
"مچھر مار اسپرے",
"Mosquito Spray",
"piece",
"1 can",
600
],
[
"ایئر فریشنر",
"Air Freshener",
"piece",
"1 can",
550
]
]
},
{
"category": "Baby & Daily Use",
"code": "BAB",
"items": [
[
"بچوں کے ڈائپر",
"Baby Diapers",
"packet",
"1 pack",
1800
],
[
"بیبی وائپس",
"Baby Wipes",
"packet",
"1 pack",
300
],
[
"بچوں کا صابن",
"Baby Soap",
"piece",
"1 bar",
200
],
[
"بچوں کا شیمپو",
"Baby Shampoo",
"piece",
"200 ml bottle",
500
],
[
"بچوں کا دودھ فارمولا",
"Infant Formula",
"packet",
"400 g pack",
2500
],
[
"ڈسپوزیبل پلیٹیں",
"Disposable Plates",
"packet",
"1 pack",
200
],
[
"ڈسپوزیبل چمچ",
"Disposable Spoons",
"packet",
"1 pack",
100
],
[
"پیپر کپ",
"Paper Cups",
"packet",
"1 pack",
150
],
[
"پلاسٹک گلاس",
"Plastic Glasses",
"packet",
"1 pack",
150
],
[
"فوڈ کنٹینر",
"Food Container",
"piece",
"1 piece",
200
],
[
"پیکنگ ٹیپ",
"Packing Tape",
"piece",
"1 roll",
150
],
[
"ربڑ کے دستانے",
"Rubber Gloves",
"piece",
"1 pair",
200
],
[
"کپڑے دھونے کا برش",
"Laundry Brush",
"piece",
"1 piece",
150
],
[
"ٹوائلٹ برش",
"Toilet Brush",
"piece",
"1 piece",
250
],
[
"کچن تولیہ",
"Kitchen Towel",
"piece",
"1 piece",
200
],
[
"صفائی کے وائپس",
"Cleaning Wipes",
"packet",
"1 pack",
250
],
[
"جوتا پالش",
"Shoe Polish",
"piece",
"1 tin",
150
],
[
"مچھر بھگانے والی کریم",
"Mosquito Repellent Cream",
"piece",
"1 tube",
250
],
[
"مچھر بھگانے والا لیکوئڈ",
"Mosquito Repellent Liquid",
"piece",
"1 refill",
350
],
[
"پلاسٹک کی بالٹی",
"Plastic Bucket",
"piece",
"1 piece",
500
]
]
},
{
"category": "Fresh Vegetables & Fruit",
"code": "VEG",
"items": [
[
"آلو",
"Potato",
"kg",
"",
65
],
[
"پیاز",
"Onion",
"kg",
"",
111
],
[
"لہسن",
"Garlic",
"kg",
"",
437
],
[
"ادرک",
"Ginger",
"kg",
"",
500
],
[
"ٹماٹر",
"Tomato",
"kg",
"",
94
],
[
"ہری مرچ",
"Green Chilli",
"kg",
"",
200
],
[
"لیموں",
"Lemon",
"kg",
"",
300
],
[
"تازہ دھنیا",
"Fresh Coriander",
"piece",
"1 bunch",
30
],
[
"تازہ پودینہ",
"Fresh Mint",
"piece",
"1 bunch",
30
],
[
"کھیرا",
"Cucumber",
"kg",
"",
100
],
[
"گاجر",
"Carrot",
"kg",
"",
80
],
[
"مولی",
"Radish",
"kg",
"",
60
],
[
"بند گوبھی",
"Cabbage",
"kg",
"",
80
],
[
"پھول گوبھی",
"Cauliflower",
"kg",
"",
100
],
[
"تازہ مٹر",
"Fresh Peas",
"kg",
"",
200
],
[
"سیب",
"Apple",
"kg",
"",
300
],
[
"کیلا",
"Banana",
"dozen",
"1 dozen",
130
],
[
"مالٹا",
"Malta",
"dozen",
"1 dozen",
250
],
[
"موسمی",
"Mosambi",
"dozen",
"1 dozen",
250
],
[
"انار",
"Pomegranate",
"kg",
"",
400
]
]
},
{
"category": "Other Essentials",
"code": "OTH",
"items": [
[
"انڈے",
"Eggs",
"dozen",
"1 dozen",
345
],
[
"چکن اسٹاک کیوب",
"Chicken Stock Cube",
"packet",
"1 pack",
150
],
[
"بیف اسٹاک کیوب",
"Beef Stock Cube",
"packet",
"1 pack",
150
],
[
"املی",
"Imli",
"kg",
"",
500
],
[
"سویا چنکس",
"Soya Chunks",
"packet",
"200 g pack",
200
],
[
"ٹوفو",
"Tofu",
"packet",
"200 g pack",
400
],
[
"تل",
"Sesame Seeds",
"kg",
"",
800
],
[
"چیا سیڈز",
"Chia Seeds",
"packet",
"200 g pack",
400
],
[
"السی کے بیج",
"Flax Seeds",
"kg",
"",
600
],
[
"ناریل کا دودھ",
"Coconut Milk",
"piece",
"400 ml tin",
500
],
[
"سرسوں کا پیسٹ",
"Mustard Paste",
"piece",
"1 jar",
350
],
[
"بوتل والا لیموں کا رس",
"Bottled Lemon Juice",
"piece",
"300 ml bottle",
200
],
[
"پیاز پاؤڈر",
"Onion Powder",
"packet",
"100 g pack",
200
],
[
"ادرک لہسن پیسٹ",
"Ginger Garlic Paste",
"piece",
"300 g jar",
300
],
[
"ٹماٹر پیوری",
"Tomato Puree",
"piece",
"1 pack",
200
],
[
"فروٹ چاٹ مصالحہ",
"Fruit Chaat Masala",
"packet",
"100 g pack",
150
],
[
"چنے چاٹ مصالحہ",
"Chana Chaat Masala",
"packet",
"100 g pack",
150
],
[
"دہی بڑے کا مکس",
"Dahi Bara Mix",
"packet",
"200 g pack",
200
],
[
"فش فرائی مکس",
"Fish Fry Mix",
"packet",
"100 g pack",
150
],
[
"چکن کوٹنگ مکس",
"Chicken Coating Mix",
"packet",
"150 g pack",
200
],
[
"پانی پوری پاپڑ",
"Pani Puri Papri",
"packet",
"1 pack",
150
],
[
"ہری چٹنی پیکٹ",
"Green Chutney Pack",
"packet",
"1 pack",
100
],
[
"لال چٹنی پیکٹ",
"Red Chutney Pack",
"packet",
"1 pack",
100
],
[
"خشک میتھی",
"Dry Methi",
"packet",
"50 g pack",
100
],
[
"زعفران",
"Saffron",
"packet",
"1 g pack",
600
],
[
"پیاز فلیکس",
"Onion Flakes",
"packet",
"100 g pack",
200
],
[
"لہسن فلیکس",
"Garlic Flakes",
"packet",
"100 g pack",
250
]
]
}
];
