/**
 * Built-in dictionary of Saudi merchants. Keys are canonical; aliases are matched against the
 * normalized merchant string from the bank message (uppercase, no punctuation, Arabic letters unified).
 */
export interface MerchantEntry {
  key: string;
  ar: string;
  en: string;
  category: string;
  aliases: string[];
  /** Recurring subscription candidate. */
  subscription?: boolean;
}

export const MERCHANTS: MerchantEntry[] = [
  // Groceries
  { key: 'panda', ar: 'بنده', en: 'Panda', category: 'groceries', aliases: ['PANDA', 'بنده', 'بندة', 'PANDA RETAIL'] },
  { key: 'hyperpanda', ar: 'هايبر بنده', en: 'HyperPanda', category: 'groceries', aliases: ['HYPERPANDA', 'HYPER PANDA', 'هايبر بنده'] },
  { key: 'lulu', ar: 'لولو', en: 'LuLu', category: 'groceries', aliases: ['LULU', 'LULU HYPERMARKET', 'لولو'] },
  { key: 'danube', ar: 'الدانوب', en: 'Danube', category: 'groceries', aliases: ['DANUBE', 'الدانوب', 'BINDAWOOD', 'بن داود'] },
  { key: 'tamimi', ar: 'التميمي', en: 'Tamimi', category: 'groceries', aliases: ['TAMIMI', 'TAMIMI MARKETS', 'التميمي'] },
  { key: 'othaim', ar: 'العثيم', en: 'Othaim', category: 'groceries', aliases: ['OTHAIM', 'العثيم'] },
  { key: 'carrefour', ar: 'كارفور', en: 'Carrefour', category: 'groceries', aliases: ['CARREFOUR', 'كارفور'] },
  { key: 'nana', ar: 'نعناع', en: 'Nana', category: 'groceries', aliases: ['NANA', 'نعناع'] },
  // Dining & coffee
  { key: 'kudu', ar: 'كودو', en: 'Kudu', category: 'dining', aliases: ['KUDU', 'كودو'] },
  { key: 'albaik', ar: 'البيك', en: 'AlBaik', category: 'dining', aliases: ['ALBAIK', 'AL BAIK', 'البيك'] },
  { key: 'mcdonalds', ar: 'ماكدونالدز', en: "McDonald's", category: 'dining', aliases: ['MCDONALDS', 'MC DONALDS', 'ماكدونالدز'] },
  { key: 'starbucks', ar: 'ستاربكس', en: 'Starbucks', category: 'dining', aliases: ['STARBUCKS', 'ستاربكس'] },
  { key: 'dunkin', ar: 'دانكن', en: 'Dunkin', category: 'dining', aliases: ['DUNKIN', 'DUNKIN DONUTS', 'دانكن'] },
  { key: 'barns', ar: 'بارنز', en: "Barn's", category: 'dining', aliases: ['BARNS', 'بارنز'] },
  { key: 'halfmillion', ar: 'هاف مليون', en: 'Half Million', category: 'dining', aliases: ['HALF MILLION', 'HALFMILLION', 'هاف مليون'] },
  { key: 'herfy', ar: 'هرفي', en: 'Herfy', category: 'dining', aliases: ['HERFY', 'هرفي'] },
  { key: 'kfc', ar: 'كنتاكي', en: 'KFC', category: 'dining', aliases: ['KFC', 'كنتاكي'] },
  // Delivery
  { key: 'hungerstation', ar: 'هنقرستيشن', en: 'HungerStation', category: 'delivery', aliases: ['HUNGERSTATION', 'HUNGER STATION', 'هنقرستيشن', 'هنقر ستيشن'] },
  { key: 'jahez', ar: 'جاهز', en: 'Jahez', category: 'delivery', aliases: ['JAHEZ', 'جاهز'] },
  { key: 'toyou', ar: 'تويو', en: 'ToYou', category: 'delivery', aliases: ['TOYOU', 'تويو'] },
  { key: 'keeta', ar: 'كيتا', en: 'Keeta', category: 'delivery', aliases: ['KEETA', 'كيتا'] },
  { key: 'mrsool', ar: 'مرسول', en: 'Mrsool', category: 'delivery', aliases: ['MRSOOL', 'مرسول'] },
  // Transport
  { key: 'careem', ar: 'كريم', en: 'Careem', category: 'transport', aliases: ['CAREEM', 'كريم'] },
  { key: 'uber', ar: 'أوبر', en: 'Uber', category: 'transport', aliases: ['UBER', 'UBER TRIP', 'أوبر', 'اوبر'] },
  { key: 'bolt', ar: 'بولت', en: 'Bolt', category: 'transport', aliases: ['BOLT'] },
  { key: 'jeeny', ar: 'جيني', en: 'Jeeny', category: 'transport', aliases: ['JEENY', 'جيني'] },
  // Fuel
  { key: 'aldrees', ar: 'الدريس', en: 'Aldrees', category: 'fuel', aliases: ['ALDREES', 'الدريس'] },
  { key: 'sasco', ar: 'ساسكو', en: 'SASCO', category: 'fuel', aliases: ['SASCO', 'ساسكو'] },
  { key: 'petromin', ar: 'بترومين', en: 'Petromin', category: 'fuel', aliases: ['PETROMIN', 'بترومين'] },
  // Shopping / electronics
  { key: 'noon', ar: 'نون', en: 'noon', category: 'shopping', aliases: ['NOON', 'NOON.COM', 'نون'] },
  { key: 'amazon', ar: 'أمازون', en: 'Amazon', category: 'shopping', aliases: ['AMAZON', 'AMAZON.SA', 'AMZN', 'أمازون', 'امازون'] },
  { key: 'shein', ar: 'شي إن', en: 'SHEIN', category: 'shopping', aliases: ['SHEIN', 'شي ان', 'شي إن'] },
  { key: 'ikea', ar: 'إيكيا', en: 'IKEA', category: 'shopping', aliases: ['IKEA', 'ايكيا', 'إيكيا'] },
  { key: 'centrepoint', ar: 'سنتربوينت', en: 'Centrepoint', category: 'shopping', aliases: ['CENTREPOINT', 'CENTERPOINT'] },
  { key: 'extra', ar: 'إكسترا', en: 'eXtra', category: 'electronics', aliases: ['EXTRA', 'EXTRA STORES', 'اكسترا', 'إكسترا'] },
  { key: 'jarir', ar: 'جرير', en: 'Jarir', category: 'electronics', aliases: ['JARIR', 'JARIR BOOKSTORE', 'جرير'] },
  { key: 'saco', ar: 'ساكو', en: 'SACO', category: 'shopping', aliases: ['SACO', 'ساكو'] },
  // Health
  { key: 'nahdi', ar: 'صيدلية النهدي', en: 'Nahdi', category: 'health', aliases: ['NAHDI', 'AL NAHDI', 'النهدي', 'صيدلية النهدي'] },
  { key: 'aldawaa', ar: 'صيدلية الدواء', en: 'Al-Dawaa', category: 'health', aliases: ['ALDAWAA', 'AL DAWAA', 'الدواء', 'صيدلية الدواء'] },
  // Telecom & bills
  { key: 'stc', ar: 'stc', en: 'stc', category: 'bills', aliases: ['STC', 'اس تي سي', 'SAUDI TELECOM'] },
  { key: 'mobily', ar: 'موبايلي', en: 'Mobily', category: 'bills', aliases: ['MOBILY', 'موبايلي'] },
  { key: 'zain', ar: 'زين', en: 'Zain', category: 'bills', aliases: ['ZAIN', 'زين'] },
  { key: 'sec', ar: 'الكهرباء', en: 'Electricity (SEC)', category: 'bills', aliases: ['SEC', 'SAUDI ELECTRICITY', 'الكهرباء', 'الشركة السعودية للكهرباء'] },
  { key: 'nwc', ar: 'المياه', en: 'Water (NWC)', category: 'bills', aliases: ['NWC', 'المياه الوطنية', 'شركة المياه'] },
  // Subscriptions
  { key: 'netflix', ar: 'نتفليكس', en: 'Netflix', category: 'subscriptions', aliases: ['NETFLIX', 'NETFLIX.COM', 'نتفليكس'], subscription: true },
  { key: 'shahid', ar: 'شاهد', en: 'Shahid', category: 'subscriptions', aliases: ['SHAHID', 'SHAHID.NET', 'MBC SHAHID', 'شاهد'], subscription: true },
  { key: 'stctv', ar: 'stc tv', en: 'stc tv', category: 'subscriptions', aliases: ['STC TV', 'STCTV', 'JAWWY TV'], subscription: true },
  { key: 'spotify', ar: 'سبوتيفاي', en: 'Spotify', category: 'subscriptions', aliases: ['SPOTIFY'], subscription: true },
  { key: 'anghami', ar: 'أنغامي', en: 'Anghami', category: 'subscriptions', aliases: ['ANGHAMI', 'أنغامي'], subscription: true },
  { key: 'apple', ar: 'أبل', en: 'Apple', category: 'subscriptions', aliases: ['APPLE.COM/BILL', 'APPLE.COM', 'ITUNES'], subscription: true },
  { key: 'google', ar: 'جوجل', en: 'Google', category: 'subscriptions', aliases: ['GOOGLE', 'GOOGLE PLAY', 'GOOGLE *'], subscription: true },
  { key: 'osn', ar: 'OSN+', en: 'OSN+', category: 'subscriptions', aliases: ['OSN', 'OSNPLUS', 'OSN+'], subscription: true },
  // Residency / government
  { key: 'jawazat', ar: 'الجوازات', en: 'Jawazat', category: 'residency', aliases: ['الجوازات', 'JAWAZAT', 'تجديد إقامة', 'تجديد اقامة', 'اصدار تأشيرة', 'تأشيرة خروج وعودة', 'رسوم المرافقين'] },
  { key: 'absher', ar: 'أبشر', en: 'Absher', category: 'residency', aliases: ['ABSHER', 'أبشر', 'ابشر'] },
  { key: 'muqeem', ar: 'مقيم', en: 'Muqeem', category: 'residency', aliases: ['MUQEEM', 'مقيم'] },
  { key: 'vfs', ar: 'VFS', en: 'VFS Global', category: 'residency', aliases: ['VFS', 'VFS GLOBAL'] },
  // Travel
  { key: 'saudia', ar: 'السعودية', en: 'Saudia', category: 'travel', aliases: ['SAUDIA', 'SAUDI ARABIAN AIRLINES', 'الخطوط السعودية'] },
  { key: 'flynas', ar: 'طيران ناس', en: 'flynas', category: 'travel', aliases: ['FLYNAS', 'NAS AIR', 'ناس'] },
  { key: 'flyadeal', ar: 'طيران أديل', en: 'flyadeal', category: 'travel', aliases: ['FLYADEAL', 'أديل'] },
  { key: 'egyptair', ar: 'مصر للطيران', en: 'EgyptAir', category: 'travel', aliases: ['EGYPTAIR', 'مصر للطيران'] },
  { key: 'almosafer', ar: 'المسافر', en: 'Almosafer', category: 'travel', aliases: ['ALMOSAFER', 'المسافر'] },
  // Entertainment
  { key: 'muvi', ar: 'موڤي', en: 'Muvi', category: 'entertainment', aliases: ['MUVI', 'موفي'] },
  { key: 'vox', ar: 'ڤوكس', en: 'VOX Cinemas', category: 'entertainment', aliases: ['VOX', 'VOX CINEMAS'] },
  { key: 'playstation', ar: 'بلايستيشن', en: 'PlayStation', category: 'entertainment', aliases: ['PLAYSTATION', 'PSN', 'SONY PLAYSTATION'] },
];

/** Keyword fallbacks when the merchant isn't in the dictionary. */
export const KEYWORD_RULES: { re: RegExp; category: string }[] = [
  { re: /(صيدلي|pharma|pharmacy|مستشفى|hospital|clinic|عيادة|مستوصف|dental|اسنان)/i, category: 'health' },
  { re: /(مطعم|restaurant|cafe|café|coffee|قهوة|كافيه|burger|pizza|شاورما|shawarma|grill|bakery|مخبز|kitchen)/i, category: 'dining' },
  { re: /(سوبرماركت|supermarket|hypermarket|market|ماركت|تموينات|بقالة|grocery)/i, category: 'groceries' },
  { re: /(محطة|station|fuel|petrol|بنزين|وقود)/i, category: 'fuel' },
  { re: /(إقامة|اقامة|تأشيرة|visa fee|iqama|جوازات|مرافقين|exit re-?entry)/i, category: 'residency' },
  { re: /(airline|airways|طيران|hotel|فندق|booking|airbnb)/i, category: 'travel' },
  { re: /(school|مدرسة|جامعة|university|academy|أكاديمية|course|دورة)/i, category: 'education' },
  { re: /(ايجار|إيجار|rent|عقار|ejar)/i, category: 'housing' },
  { re: /(cinema|سينما|game|gaming|ألعاب|park|ملاهي)/i, category: 'entertainment' },
  { re: /(electronics|إلكترونيات|mobile shop|جوالات)/i, category: 'electronics' },
  { re: /(fashion|أزياء|clothing|ملابس|shoes|أحذية|mall|مول)/i, category: 'shopping' },
];
