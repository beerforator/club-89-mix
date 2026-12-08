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
    id: "city-pdf-0",
    city: "Смоленск",
    title: "PDF-путеводитель",
    kind: "pdf",
    status: "pending",
    source: "Файл заказчика ожидается",
    sections: [],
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
    id: "city-pdf-2",
    city: "Пермь",
    title: "PDF-путеводитель",
    kind: "pdf",
    status: "pending",
    source: "Файл заказчика ожидается",
    sections: [],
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
    ...m.sections.flatMap((s) => [s.title, s.text]),
  ].join("\n\n");
}
