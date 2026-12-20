/**
 * Common symptoms offered when logging one, grouped by body system. Each has an
 * English and a Russian name plus a few everyday words people type instead.
 * Logged entries store the name as text, so this list only helps pick a
 * consistent spelling; anything else can still be typed in.
 */
export type SymptomCategory =
  "general" | "head" | "respiratory" | "digestive" | "pain" | "skin" | "mind" | "heart" | "urinary";

export type CatalogSymptom = {
  category: SymptomCategory;
  en: string;
  ru: string;
  keywords?: string[];
};

export const SYMPTOM_CATEGORIES: SymptomCategory[] = [
  "general",
  "respiratory",
  "head",
  "digestive",
  "pain",
  "mind",
  "heart",
  "skin",
  "urinary",
];

const s = (
  category: SymptomCategory,
  en: string,
  ru: string,
  keywords?: string[],
): CatalogSymptom => ({ category, en, ru, keywords });

export const SYMPTOMS: CatalogSymptom[] = [
  s("general", "Fever", "Температура", ["жар", "лихорадка", "temperature"]),
  s("general", "Low-grade fever", "Субфебрилитет", ["37", "subfebrile"]),
  s("general", "Chills", "Озноб"),
  s("general", "Fatigue", "Усталость", ["утомляемость", "tired", "tiredness"]),
  s("general", "Weakness", "Слабость"),
  s("general", "Malaise", "Недомогание", ["разбитость"]),
  s("general", "Sweating", "Потливость", ["пот"]),
  s("general", "Night sweats", "Ночная потливость"),
  s("general", "Loss of appetite", "Потеря аппетита", ["нет аппетита"]),
  s("general", "Increased appetite", "Повышенный аппетит"),
  s("general", "Thirst", "Жажда"),
  s("general", "Swollen lymph nodes", "Увеличенные лимфоузлы", ["лимфоузлы"]),
  s("general", "Swelling", "Отёки", ["отек", "edema"]),
  s("general", "Body aches", "Ломота в теле", ["ломота"]),

  s("respiratory", "Runny nose", "Насморк", ["сопли", "rhinitis"]),
  s("respiratory", "Stuffy nose", "Заложенность носа", ["congestion"]),
  s("respiratory", "Sneezing", "Чихание"),
  s("respiratory", "Sore throat", "Боль в горле", ["горло", "першение"]),
  s("respiratory", "Hoarseness", "Осиплость голоса", ["хрипота"]),
  s("respiratory", "Dry cough", "Сухой кашель", ["кашель", "cough"]),
  s("respiratory", "Wet cough", "Влажный кашель", ["мокрота", "кашель", "cough"]),
  s("respiratory", "Shortness of breath", "Одышка", ["нехватка воздуха"]),
  s("respiratory", "Wheezing", "Хрипы"),
  s("respiratory", "Chest tightness", "Стеснение в груди"),
  s("respiratory", "Ear pain", "Боль в ухе", ["ухо"]),
  s("respiratory", "Blocked ears", "Заложенность ушей"),
  s("respiratory", "Loss of smell", "Потеря обоняния", ["запах", "anosmia"]),
  s("respiratory", "Loss of taste", "Потеря вкуса"),
  s("respiratory", "Nosebleed", "Носовое кровотечение"),

  s("head", "Headache", "Головная боль", ["голова"]),
  s("head", "Migraine", "Мигрень"),
  s("head", "Dizziness", "Головокружение"),
  s("head", "Lightheadedness", "Предобморочное состояние", ["темнеет в глазах"]),
  s("head", "Brain fog", "Туман в голове", ["рассеянность"]),
  s("head", "Poor concentration", "Плохая концентрация"),
  s("head", "Memory problems", "Проблемы с памятью"),
  s("head", "Tinnitus", "Шум в ушах", ["звон"]),
  s("head", "Blurred vision", "Нечёткое зрение", ["зрение"]),
  s("head", "Eye strain", "Усталость глаз", ["глаза"]),
  s("head", "Dry eyes", "Сухость глаз"),
  s("head", "Red eyes", "Покраснение глаз", ["конъюнктивит"]),
  s("head", "Numbness", "Онемение"),
  s("head", "Tingling", "Покалывание", ["мурашки"]),
  s("head", "Tremor", "Тремор", ["дрожь"]),

  s("digestive", "Nausea", "Тошнота", ["тошнит"]),
  s("digestive", "Vomiting", "Рвота"),
  s("digestive", "Diarrhea", "Диарея", ["понос"]),
  s("digestive", "Constipation", "Запор"),
  s("digestive", "Bloating", "Вздутие", ["газы"]),
  s("digestive", "Abdominal pain", "Боль в животе", ["живот"]),
  s("digestive", "Stomach cramps", "Спазмы в животе"),
  s("digestive", "Heartburn", "Изжога", ["reflux", "рефлюкс"]),
  s("digestive", "Belching", "Отрыжка"),
  s("digestive", "Indigestion", "Несварение"),
  s("digestive", "Dry mouth", "Сухость во рту"),
  s("digestive", "Mouth ulcers", "Язвочки во рту", ["стоматит", "афты"]),

  s("pain", "Back pain", "Боль в спине", ["спина"]),
  s("pain", "Lower back pain", "Боль в пояснице", ["поясница"]),
  s("pain", "Neck pain", "Боль в шее", ["шея"]),
  s("pain", "Joint pain", "Боль в суставах", ["суставы"]),
  s("pain", "Knee pain", "Боль в колене", ["колено"]),
  s("pain", "Shoulder pain", "Боль в плече", ["плечо"]),
  s("pain", "Muscle pain", "Боль в мышцах", ["мышцы", "myalgia"]),
  s("pain", "Muscle cramps", "Судороги в мышцах", ["судороги"]),
  s("pain", "Stiffness", "Скованность"),
  s("pain", "Tooth pain", "Зубная боль", ["зуб"]),
  s("pain", "Jaw pain", "Боль в челюсти"),

  s("mind", "Insomnia", "Бессонница", ["не могу уснуть", "sleep"]),
  s("mind", "Poor sleep", "Плохой сон", ["сон"]),
  s("mind", "Daytime sleepiness", "Дневная сонливость", ["сонливость"]),
  s("mind", "Anxiety", "Тревожность", ["тревога"]),
  s("mind", "Low mood", "Подавленное настроение", ["депрессия", "грусть"]),
  s("mind", "Irritability", "Раздражительность"),
  s("mind", "Stress", "Стресс"),
  s("mind", "Low motivation", "Апатия", ["нет мотивации"]),
  s("mind", "Low libido", "Снижение либидо", ["либидо"]),

  s("heart", "Palpitations", "Сердцебиение", ["тахикардия"]),
  s("heart", "Irregular heartbeat", "Перебои в сердце", ["аритмия"]),
  s("heart", "Chest pain", "Боль в груди", ["грудь"]),
  s("heart", "Cold hands and feet", "Холодные руки и ноги"),
  s("heart", "Fainting", "Обморок"),

  s("skin", "Rash", "Сыпь"),
  s("skin", "Itching", "Зуд", ["чешется"]),
  s("skin", "Hives", "Крапивница"),
  s("skin", "Acne", "Акне", ["прыщи"]),
  s("skin", "Dry skin", "Сухость кожи"),
  s("skin", "Hair loss", "Выпадение волос", ["волосы"]),
  s("skin", "Bruising easily", "Синяки", ["гематомы"]),
  s("skin", "Cold sore", "Герпес на губах", ["герпес", "простуда на губах"]),

  s("urinary", "Frequent urination", "Частое мочеиспускание"),
  s("urinary", "Painful urination", "Болезненное мочеиспускание", ["жжение", "цистит"]),
  s("urinary", "Menstrual cramps", "Менструальные боли", ["месячные", "period pain"]),
  s("urinary", "Irregular periods", "Нерегулярный цикл", ["цикл"]),
  s("urinary", "Hot flashes", "Приливы"),
];

/** A catalog entry whose name (in either language) is `name`, case-insensitively. */
export function findCatalogSymptom(name: string): CatalogSymptom | undefined {
  const n = name.trim().toLowerCase();
  return SYMPTOMS.find((x) => x.en.toLowerCase() === n || x.ru.toLowerCase() === n);
}

/** Offered as one-click chips before anything has been logged. */
export const POPULAR_SYMPTOMS = [
  "Headache",
  "Fatigue",
  "Runny nose",
  "Sore throat",
  "Dry cough",
  "Fever",
  "Nausea",
  "Poor sleep",
];
