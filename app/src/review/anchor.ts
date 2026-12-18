const names: Record<string,string> = {
  "": "Главная", regions: "Регионы", region: "Регион", place: "Место", route: "Маршрут",
  city: "Город", feed: "Лента", tasks: "Задания", profile: "Профиль", register: "Анкета",
  photos: "Мои фото", rating: "Рейтинг", points: "История баллов", achievements: "Достижения",
  propose: "Предложить место", checkin: "Посещение", info: "Частые вопросы", onboarding: "Знакомство",
};
const kinds: Record<string, string> = {
  guest:"Гость", participant:"Участник", filled:"С прогрессом", blank:"Без прогресса", foreign:"Иностранец",
};
export type Anchor = {
  page: string; title: string; label: string; key: string; context: string;
  x: number; y: number; width: number;
};
export const sheet = () => document.querySelector<HTMLDialogElement>("dialog.sheet[open]");
const clipped = (s: string, n=90) => s.trim().replace(/\s+/g," ").slice(0,n);
const privateArea = ".profile-person,.proposal-status,.rating-row,.photo-grid,form,.photo-viewer-image,.feed-caption";
const tags: Record<string,string> = {
  BUTTON:"Кнопка", A:"Ссылка", IMG:"Фото", H1:"Заголовок", H2:"Заголовок", P:"Текст",
  INPUT:"Поле", SELECT:"Список", TEXTAREA:"Поле", ARTICLE:"Карточка",
};
function describe(el: Element) {
  // Never copy input values, user-generated text, images or full page contents.
  if (el.matches("input,select,textarea,label")) {
    const label = el.closest("label")?.firstChild;
    return label?.nodeType === Node.TEXT_NODE ? clipped(label.textContent || "") || "Поле" : "Поле";
  }
  if (el.closest(privateArea)) return tags[el.tagName] || "Блок";
  const text = el.getAttribute("aria-label") || el.getAttribute("alt") ||
    (el.matches("a,button,h1,h2,h3,p,summary") ? el.textContent : "");
  return clipped(text || "") || tags[el.tagName] || "Блок";
}
function elementKey(el: Element) {
  // Compare generated keys locally. Never interpret a remote string as a selector.
  const steps: string[] = [];
  let node: Element | null = el;
  while (node && !node.matches(".app-frame")) {
    const href = node.getAttribute("href");
    if (href && /^#\/(region|city|place|route)\//.test(href)) {
      steps.unshift(href.split("?")[0]); break;
    }
    if (node.matches("dialog.sheet,header.app-header,main,nav.bottom-nav")) {
      steps.unshift(node.tagName); break;
    }
    const siblings = Array.from(node.parentElement?.children || []).filter(s => s.tagName===node!.tagName);
    steps.unshift(node.tagName + ":" + siblings.indexOf(node));
    node = node.parentElement;
  }
  return steps.join("/").slice(0,300);
}
export function pinpoint(el: Element, page: string, role: string, clientX: number, clientY: number): Anchor {
  const target = el.closest("a,button,label,summary,h1,h2,h3,p,article,select,input,textarea") || el;
  const rect = target.getBoundingClientRect();
  const relative = (v: number) => Math.min(1,Math.max(0,Math.round(v*1000)/1000));
  const modal = sheet()?.getAttribute("aria-label");
  const active = document.querySelector(".photo-tabs [aria-pressed=true], .intro-dots [aria-current=step]");
  const state = history.state?.k89Catalog;
  const bucket = page.split("/")[1];
  const title = names[bucket] || "Экран";
  const detail = ["place","city","region","route"].includes(bucket) ? document.querySelector("main h1")?.textContent : "";
  return {
    page, title: clipped(detail ? title+" · "+detail : title),
    label: describe(target), key: elementKey(target),
    context: clipped([modal && "Окно «"+modal+"»", active && describe(active),
      bucket === "regions" && ({routes:"Маршруты",places:"Места"} as Record<string,string>)[state?.kind],
      kinds[role], document.documentElement.dataset.theme === "light" ? "Светлая" : "Тёмная"
    ].filter(Boolean).join(" · "),220),
    x:relative((clientX-rect.left)/(rect.width||1)), y:relative((clientY-rect.top)/(rect.height||1)),
    width:document.querySelector(".app-frame")?.clientWidth || innerWidth,
  };
}
export function locate(anchor: Anchor) {
  const root = sheet() ?? document.querySelector(".app-frame");
  if (!root) return;
  const modal = sheet()?.getAttribute("aria-label");
  if (modal && !anchor.context.startsWith("Окно «"+modal+"»")) return;
  const type = anchor.key.split("/").pop()?.split(":")[0];
  return Array.from(root.querySelectorAll("*")).find(el => (el.tagName===type || el.tagName==="A")
    && elementKey(el) === anchor.key && describe(el) === anchor.label && el.getClientRects().length);
}
