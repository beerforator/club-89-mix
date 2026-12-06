import bridge from "@vkontakte/vk-bridge";
export interface PlatformAdapter {
  kind: "local" | "vk";
  init(): Promise<void>;
  user(): Promise<{ firstName: string; lastName: string }>;
  location(): Promise<{ lat: number; lon: number }>;
}
const local: PlatformAdapter = {
  kind: "local",
  async init() {},
  async user() {
    return { firstName: "Алексей", lastName: "Путешественник" };
  },
  location() {
    return new Promise((resolve, reject) =>
      navigator.geolocation
        ? navigator.geolocation.getCurrentPosition(
            (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
            () =>
              reject(
                Error(
                  "Геолокация недоступна. Разрешите доступ или используйте тестовую точку.",
                ),
              ),
            { timeout: 10000, enableHighAccuracy: true },
          )
        : reject(Error("Геолокация не поддерживается")),
    );
  },
};
const vk: PlatformAdapter = {
  kind: "vk",
  async init() {
    await bridge.send("VKWebAppInit");
  },
  async user() {
    const u = await bridge.send("VKWebAppGetUserInfo");
    return { firstName: u.first_name, lastName: u.last_name };
  },
  async location() {
    const p = await bridge.send("VKWebAppGetGeodata");
    if (!p.available) throw Error("VK не предоставил геолокацию");
    return { lat: p.lat, lon: p.long };
  },
};
export const platform = bridge.isWebView() || bridge.isIframe() ? vk : local;
