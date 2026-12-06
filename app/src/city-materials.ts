export type CityMaterial = {
  id: string;
  city: string;
  title: string;
  kind: "article" | "pdf";
  status: "available" | "pending";
  source: string;
  sections: { title: string; text: string }[];
};
export const cityMaterials: CityMaterial[] = [
  {
    id: "city-reading-0",
    city: "Смоленск",
    title: "Идеи для прогулки: Смоленск",
    kind: "article",
    status: "available",
    source: "HTML-прототип заказчика",
    sections: [
      {
        title: "Смоленская крепостная стена",
        text: "Один из главных символов города. Здесь удобно начать самостоятельную прогулку и услышать историю Смоленска.",
      },
      {
        title: "Сад Блонье",
        text: "Зелёный уголок в историческом центре, который легко включить в городскую прогулку.",
      },
    ],
  },
  {
    id: "city-pdf-0",
    city: "Смоленск",
    title: "PDF-путеводитель",
    kind: "pdf",
    status: "pending",
    source: "Файл заказчика ожидается",
    sections: [],
  },
  {
    id: "city-reading-1",
    city: "Омск",
    title: "Идеи для прогулки: Омск",
    kind: "article",
    status: "available",
    source: "HTML-прототип заказчика",
    sections: [
      {
        title: "Любинский проспект",
        text: "Пешеходная городская улица, подходящая для знакомства с историческим центром.",
      },
    ],
  },
  {
    id: "city-pdf-1",
    city: "Омск",
    title: "PDF-путеводитель",
    kind: "pdf",
    status: "pending",
    source: "Файл заказчика ожидается",
    sections: [],
  },
  {
    id: "city-reading-2",
    city: "Пермь",
    title: "Идеи для прогулки: Пермь",
    kind: "article",
    status: "available",
    source: "HTML-прототип заказчика",
    sections: [
      {
        title: "Пермские ворота",
        text: "Городской арт-объект, через который удобно говорить о современном облике Перми.",
      },
      {
        title: "Набережная Камы",
        text: "Место для прогулки вдоль реки и знакомства с городом.",
      },
    ],
  },
  {
    id: "city-pdf-2",
    city: "Пермь",
    title: "PDF-путеводитель",
    kind: "pdf",
    status: "pending",
    source: "Файл заказчика ожидается",
    sections: [],
  },
  {
    id: "city-reading-3",
    city: "Владивосток",
    title: "Идеи для прогулки: Владивосток",
    kind: "article",
    status: "available",
    source: "HTML-прототип заказчика",
    sections: [
      {
        title: "Золотой мост",
        text: "Одна из самых узнаваемых городских достопримечательностей.",
      },
      {
        title: "Набережная Цесаревича",
        text: "Место для прогулки с видами на город и бухту.",
      },
    ],
  },
  {
    id: "city-pdf-3",
    city: "Владивосток",
    title: "PDF-путеводитель",
    kind: "pdf",
    status: "pending",
    source: "Файл заказчика ожидается",
    sections: [],
  },
  {
    id: "city-reading-4",
    city: "Москва",
    title: "Идеи для прогулки: Москва",
    kind: "article",
    status: "available",
    source: "HTML-прототип заказчика",
    sections: [
      {
        title: "Парк Горького",
        text: "Популярное городское пространство для самостоятельной прогулки.",
      },
      {
        title: "ГЭС-2",
        text: "Культурное пространство, которое может стать точкой городского маршрута.",
      },
    ],
  },
  {
    id: "city-pdf-4",
    city: "Москва",
    title: "PDF-путеводитель",
    kind: "pdf",
    status: "pending",
    source: "Файл заказчика ожидается",
    sections: [],
  },
];
export function materialsForCity(city: string) {
  return cityMaterials.filter((m) => m.city === city);
}
export function materialText(m: CityMaterial) {
  return [
    m.title,
    "Демонстрационный материал из HTML-прототипа. Не полный путеводитель.",
    ...m.sections.flatMap((s) => [s.title, s.text]),
    "Источник: " + m.source,
  ].join("\n\n");
}
