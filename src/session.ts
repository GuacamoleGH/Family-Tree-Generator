import {
  ClientResponseError,
  isTokenExpired,
  type RecordModel,
} from "pocketbase";
import { pb } from "./api";

const endpoint = "/api/raices/session";

export function logout() {
  void pb.send(endpoint, { method: "DELETE", keepalive: true }).catch(() => {});
  pb.authStore.clear();
}

export function keepSession(ready: () => void) {
  const store = pb.authStore;
  async function pulse(event?: Event) {
    const token = store.token;
    if (!token) return;
    if (!store.isValid) return store.clear();
    try {
      if (
        (!event || isTokenExpired(token, 1800)) &&
        event?.type !== "pagehide"
      ) {
        // Una respuesta tardía nunca debe deshacer el cierre de otra pestaña.
        const next = await pb.send<{ token: string; record: RecordModel }>(
          "/api/collections/users/auth-refresh",
          { method: "POST" },
        );
        if (store.token === token) store.save(next.token, next.record);
      } else {
        await pb.send(endpoint, { method: "POST", keepalive: true });
      }
    } catch (error) {
      if (
        store.token === token &&
        error instanceof ClientResponseError &&
        [401, 403].includes(error.status)
      )
        store.clear();
    }
  }
  void pulse().finally(ready);
  const timer = window.setInterval(() => pulse(new Event("tick")), 60000);
  const events = ["pageshow", "online", "pagehide", "visibilitychange"];
  for (const name of events) window.addEventListener(name, pulse);
  return () => {
    window.clearInterval(timer);
    for (const name of events) window.removeEventListener(name, pulse);
  };
}
