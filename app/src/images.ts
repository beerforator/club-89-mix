// Only bundled assets. Never request an address from a profile or a camera upload here.
const common = [
  "figma/moscow.webp", "figma/arkhangelskoye.webp", "covers/river.webp",
  "city-1.webp", "city-2.webp", "blonye.webp", "city-3.webp",
  "demo-avatars/self.jpg", "demo-avatars/demo-5.jpg", "demo-visits/griboyedov.jpg",
  ...[1, 5, 10, 25, 50, 75, 89].map(n => `achievements/profile/shield-${n}.svg`),
  "figma/kamchatka.webp", "city-0.webp",
  ...["blossom", "hills", "sea", "mountains", "rocks", "volcano"].map(n => `covers/${n}.webp`),
  "figma/lake.webp", "figma/northern-lights.webp",
];
const demo = [
  ...[1, 2, 3, 4, 6, 7].map(n => `demo-avatars/demo-${n}.jpg`),
  "figma/camp.webp", "figma/autumn-house.webp",
  ...["island", "spring", "pond", "river-bend", "snow", "orchard", "forest-path",
    "winter-road", "sunset", "dusk", "garden"].map(n => `demo-visits/${n}.jpg`),
];
const intro = [1, 2, 3, 4].map(n => `onboarding/step-${n}.webp`);

// Keep the browser's image cache warm without blocking the initial render or forcing
// a full bitmap decode for the entire gallery. Visible requests take precedence.
const warmed = new Map<string, HTMLImageElement>();
export function warmImages(withDemo: boolean, onboarding: boolean) {
  const network = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (network?.saveData || /2g/.test(network?.effectiveType || "")) return;
  const queue = onboarding ? [...intro, ...common] : [...common, ...(withDemo ? [...demo, ...intro] : [])];
  let cancelled = false;
  function next() {
    while (!cancelled && queue.length) {
      const src = "/images/" + queue.shift();
      if (warmed.has(src)) continue;
      const image = new Image();
      image.fetchPriority = "low";
      image.decoding = "async";
      warmed.set(src, image);
      image.onload = image.onerror = () => {
        image.onload = image.onerror = null;
        if (!image.naturalWidth) warmed.delete(src);
        next();
      };
      image.src = src;
      return;
    }
  }
  const timer = setTimeout(() => { next(); next(); }, 100);
  return () => { cancelled = true; clearTimeout(timer); };
}

// Intercept the first failed local image before a component switches to its
// fallback. The retry URL can never re-enter this branch.
export function retryImage(event: Event) {
  const image = event.target;
  if (!(image instanceof HTMLImageElement)) return;
  const src = image.getAttribute("src") || "";
  if (!/^\/images\/[\w./-]+\.(webp|jpg|svg)$/.test(src)) return;
  event.stopImmediatePropagation();
  setTimeout(() => {
    if (image.isConnected && image.getAttribute("src") === src) image.src = src + "?retry=1";
  }, 250);
}
