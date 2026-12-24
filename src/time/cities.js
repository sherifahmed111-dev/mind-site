// zone|English|Arabic|country EN|country AR
const CITIES = `Africa/Cairo|Cairo|القاهرة|Egypt|مصر
Africa/Cairo|Alexandria|الإسكندرية|Egypt|مصر
Asia/Riyadh|Riyadh|الرياض|Saudi Arabia|السعودية
Asia/Riyadh|Jeddah|جدة|Saudi Arabia|السعودية
Asia/Riyadh|Dammam|الدمام|Saudi Arabia|السعودية
Asia/Dubai|Dubai|دبي|UAE|الإمارات
Asia/Dubai|Abu Dhabi|أبوظبي|UAE|الإمارات
Asia/Kuwait|Kuwait City|الكويت|Kuwait|الكويت
Asia/Qatar|Doha|الدوحة|Qatar|قطر
Asia/Bahrain|Manama|المنامة|Bahrain|البحرين
Asia/Muscat|Muscat|مسقط|Oman|عُمان
Asia/Aden|Sanaa|صنعاء|Yemen|اليمن
Asia/Baghdad|Baghdad|بغداد|Iraq|العراق
Asia/Amman|Amman|عمّان|Jordan|الأردن
Asia/Beirut|Beirut|بيروت|Lebanon|لبنان
Asia/Damascus|Damascus|دمشق|Syria|سوريا
Asia/Hebron|Ramallah|رام الله|Palestine|فلسطين
Asia/Gaza|Gaza|غزة|Palestine|فلسطين
Asia/Jerusalem|Jerusalem|القدس||
Africa/Khartoum|Khartoum|الخرطوم|Sudan|السودان
Africa/Tripoli|Tripoli|طرابلس|Libya|ليبيا
Africa/Tunis|Tunis|تونس|Tunisia|تونس
Africa/Algiers|Algiers|الجزائر|Algeria|الجزائر
Africa/Casablanca|Casablanca|الدار البيضاء|Morocco|المغرب
Africa/Casablanca|Rabat|الرباط|Morocco|المغرب
Africa/Nouakchott|Nouakchott|نواكشوط|Mauritania|موريتانيا
Africa/Mogadishu|Mogadishu|مقديشو|Somalia|الصومال
Europe/London|London|لندن|United Kingdom|بريطانيا
Europe/London|Manchester|مانشستر|United Kingdom|بريطانيا
Europe/Dublin|Dublin|دبلن|Ireland|أيرلندا
Europe/Paris|Paris|باريس|France|فرنسا
Europe/Berlin|Berlin|برلين|Germany|ألمانيا
Europe/Berlin|Munich|ميونخ|Germany|ألمانيا
Europe/Berlin|Frankfurt|فرانكفورت|Germany|ألمانيا
Europe/Amsterdam|Amsterdam|أمستردام|Netherlands|هولندا
Europe/Brussels|Brussels|بروكسل|Belgium|بلجيكا
Europe/Zurich|Zurich|زيورخ|Switzerland|سويسرا
Europe/Vienna|Vienna|فيينا|Austria|النمسا
Europe/Rome|Rome|روما|Italy|إيطاليا
Europe/Rome|Milan|ميلانو|Italy|إيطاليا
Europe/Madrid|Madrid|مدريد|Spain|إسبانيا
Europe/Madrid|Barcelona|برشلونة|Spain|إسبانيا
Europe/Lisbon|Lisbon|لشبونة|Portugal|البرتغال
Europe/Athens|Athens|أثينا|Greece|اليونان
Europe/Istanbul|Istanbul|إسطنبول|Turkey|تركيا
Europe/Stockholm|Stockholm|ستوكهولم|Sweden|السويد
Europe/Oslo|Oslo|أوسلو|Norway|النرويج
Europe/Copenhagen|Copenhagen|كوبنهاغن|Denmark|الدنمارك
Europe/Helsinki|Helsinki|هلسنكي|Finland|فنلندا
Europe/Warsaw|Warsaw|وارسو|Poland|بولندا
Europe/Prague|Prague|براغ|Czechia|التشيك
Europe/Budapest|Budapest|بودابست|Hungary|المجر
Europe/Bucharest|Bucharest|بوخارست|Romania|رومانيا
Europe/Kyiv|Kyiv|كييف|Ukraine|أوكرانيا
Europe/Moscow|Moscow|موسكو|Russia|روسيا
America/New_York|New York|نيويورك|United States|أمريكا
America/New_York|Washington DC|واشنطن|United States|أمريكا
America/New_York|Boston|بوسطن|United States|أمريكا
America/New_York|Miami|ميامي|United States|أمريكا
America/Detroit|Detroit|ديترويت|United States|أمريكا
America/Chicago|Chicago|شيكاغو|United States|أمريكا
America/Chicago|Houston|هيوستن|United States|أمريكا
America/Chicago|Dallas|دالاس|United States|أمريكا
America/Denver|Denver|دنفر|United States|أمريكا
America/Phoenix|Phoenix|فينيكس|United States|أمريكا
America/Los_Angeles|Los Angeles|لوس أنجلوس|United States|أمريكا
America/Los_Angeles|San Francisco|سان فرانسيسكو|United States|أمريكا
America/Los_Angeles|Seattle|سياتل|United States|أمريكا
America/Anchorage|Anchorage|أنكوراج|United States|أمريكا
Pacific/Honolulu|Honolulu|هونولولو|United States|أمريكا
America/Toronto|Toronto|تورونتو|Canada|كندا
America/Toronto|Ottawa|أوتاوا|Canada|كندا
America/Toronto|Montreal|مونتريال|Canada|كندا
America/Edmonton|Calgary|كالغاري|Canada|كندا
America/Vancouver|Vancouver|فانكوفر|Canada|كندا
America/Halifax|Halifax|هاليفاكس|Canada|كندا
America/St_Johns|St. John's|سانت جونز|Canada|كندا
America/Mexico_City|Mexico City|مكسيكو سيتي|Mexico|المكسيك
America/Bogota|Bogota|بوغوتا|Colombia|كولومبيا
America/Lima|Lima|ليما|Peru|بيرو
America/Santiago|Santiago|سانتياغو|Chile|تشيلي
America/Sao_Paulo|Sao Paulo|ساو باولو|Brazil|البرازيل
America/Argentina/Buenos_Aires|Buenos Aires|بوينس آيرس|Argentina|الأرجنتين
Africa/Lagos|Lagos|لاغوس|Nigeria|نيجيريا
Africa/Accra|Accra|أكرا|Ghana|غانا
Africa/Dakar|Dakar|داكار|Senegal|السنغال
Africa/Nairobi|Nairobi|نيروبي|Kenya|كينيا
Africa/Addis_Ababa|Addis Ababa|أديس أبابا|Ethiopia|إثيوبيا
Africa/Johannesburg|Johannesburg|جوهانسبرغ|South Africa|جنوب أفريقيا
Africa/Johannesburg|Cape Town|كيب تاون|South Africa|جنوب أفريقيا
Asia/Tehran|Tehran|طهران|Iran|إيران
Asia/Kabul|Kabul|كابول|Afghanistan|أفغانستان
Asia/Karachi|Karachi|كراتشي|Pakistan|باكستان
Asia/Karachi|Islamabad|إسلام آباد|Pakistan|باكستان
Asia/Kolkata|New Delhi|نيودلهي|India|الهند
Asia/Kolkata|Mumbai|مومباي|India|الهند
Asia/Kolkata|Bengaluru|بنغالور|India|الهند
Asia/Kathmandu|Kathmandu|كاتماندو|Nepal|نيبال
Asia/Colombo|Colombo|كولومبو|Sri Lanka|سريلانكا
Asia/Dhaka|Dhaka|دكا|Bangladesh|بنغلاديش
Asia/Tashkent|Tashkent|طشقند|Uzbekistan|أوزبكستان
Asia/Bangkok|Bangkok|بانكوك|Thailand|تايلاند
Asia/Ho_Chi_Minh|Ho Chi Minh City|هو تشي منه|Vietnam|فيتنام
Asia/Jakarta|Jakarta|جاكرتا|Indonesia|إندونيسيا
Asia/Kuala_Lumpur|Kuala Lumpur|كوالالمبور|Malaysia|ماليزيا
Asia/Singapore|Singapore|سنغافورة|Singapore|سنغافورة
Asia/Manila|Manila|مانيلا|Philippines|الفلبين
Asia/Hong_Kong|Hong Kong|هونغ كونغ||
Asia/Shanghai|Beijing|بكين|China|الصين
Asia/Shanghai|Shanghai|شنغهاي|China|الصين
Asia/Shanghai|Guangzhou|غوانزو|China|الصين
Asia/Taipei|Taipei|تايبيه||
Asia/Seoul|Seoul|سيول|South Korea|كوريا الجنوبية
Asia/Tokyo|Tokyo|طوكيو|Japan|اليابان
Australia/Perth|Perth|بيرث|Australia|أستراليا
Australia/Adelaide|Adelaide|أديلايد|Australia|أستراليا
Australia/Brisbane|Brisbane|بريسبان|Australia|أستراليا
Australia/Sydney|Sydney|سيدني|Australia|أستراليا
Australia/Melbourne|Melbourne|ملبورن|Australia|أستراليا
Pacific/Auckland|Auckland|أوكلاند|New Zealand|نيوزيلندا
Etc/UTC|UTC|التوقيت العالمي||`.split('\n').map(l => { const [z, en, ar, cen, car] = l.split('|'); return { z, en, ar, cen, car }; });
