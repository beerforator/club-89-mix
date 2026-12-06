import type { Place, Route, State } from "./domain";
export const cities = [
  {
    name: "Смоленск",
    region: "Смоленская область",
    year: 2026,
    image: "/images/city-0.webp",
    lat: 54.782,
    lon: 32.05,
    subtitle: "Истории за крепостной стеной",
  },
  {
    name: "Омск",
    region: "Омская область",
    year: 2025,
    image: "/images/city-1.webp",
    lat: 54.984,
    lon: 73.367,
    subtitle: "Сибирь, которая удивляет",
  },
  {
    name: "Пермь",
    region: "Пермский край",
    year: 2025,
    image: "/images/city-2.webp",
    lat: 58.01,
    lon: 56.24,
    subtitle: "Искусство на берегах Камы",
  },
  {
    name: "Владивосток",
    region: "Приморский край",
    year: 2024,
    image: "/images/city-3.webp",
    lat: 43.115,
    lon: 131.89,
    subtitle: "Навстречу Тихому океану",
  },
  {
    name: "Москва",
    region: "Москва",
    year: 2024,
    image: "/images/figma/moscow.webp",
    lat: 55.75,
    lon: 37.61,
    subtitle: "Новый взгляд на знакомый город",
  },
];
const titles = [
  ["Смоленская крепостная стена", "Сад Блонье"],
  ["Любинский проспект", "Набережная Иртыша"],
  ["Пермские ворота", "Набережная Камы"],
  ["Золотой мост", "Набережная Цесаревича"],
  ["Парк Горького", "ГЭС-2"],
];
export const places: Place[] = cities.flatMap((c, i) =>
  titles[i].map((name, j) => ({
    id: `p${i}-${j}`,
    name,
    city: c.name,
    region: c.region,
    category: j ? "Прогулка" : "Архитектура",
    description: `Исследуйте это место в своём темпе. Остановитесь, рассмотрите детали и добавьте эту точку в историю путешествия.`,
    image: c.image,
    lat: c.lat + j * 0.002,
    lon: c.lon + j * 0.002,
    published: true,
    source: "Молодёжные столицы",
  })),
);
export const routes: Route[] = cities.map((c, i) => ({
  id: `r${i}`,
  name: [
    "Легенды старого Смоленска",
    "Знакомься, Омск!",
    "Пермь: город искусства",
    "Владивосток у моря",
    "Москва: культурная прогулка",
  ][i],
  city: c.name,
  description: c.subtitle,
  places: [`p${i}-0`, `p${i}-1`],
  duration: "1 ч 20 мин",
}));
export const clubPlaces: Place[] = [
  {
    id: "club-arkhangelskoye",
    name: "Музей-усадьба «Архангельское»",
    city: "Красногорск",
    region: "Московская область",
    category: "Архитектура",
    description:
      "Дворцово-парковый ансамбль конца XVIII — начала XIX века на берегу Москвы-реки. Прогуляйтесь по парку и рассмотрите архитектуру усадьбы.",
    image: "/images/figma/arkhangelskoye.webp",
    lat: 55.787,
    lon: 37.282,
    published: true,
    source: "Клуб 89",
  },
];
export const clubRoutes: Route[] = [
  {
    id: "club-r0",
    name: "Один день в Архангельском",
    city: "Красногорск",
    description:
      "Знакомство с дворцово-парковым ансамблем. Демонстрационный маршрут с одной точкой посещения.",
    places: ["club-arkhangelskoye"],
    duration: "В своём темпе",
  },
];
export const initialState = (): State => ({
  version: 1,
  seedRevision: 2,
  onboarded: false,
  profile: null,
  favorites: [],
  steps: {},
  checkins: [],
  proposals: [],
  places: structuredClone([...places, ...clubPlaces]),
  routes: structuredClone([...routes, ...clubRoutes]),
  disabledFields: [],
});
