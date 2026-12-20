import { EventEmitter } from "node:events";
import { getPublisher, getSubscriber, isRedisConfigured } from "./redis";
const bus = new EventEmitter();
bus.setMaxListeners(0);
const channel = "community:refresh";
let subscribed = false;
export function broadcast() {
  bus.emit(channel);
  if (isRedisConfigured())
    void getPublisher()
      .publish(channel, "1")
      .catch(() => undefined);
}
export function stream(request: Request) {
  if (isRedisConfigured() && !subscribed) {
    const client = getSubscriber();
    client.on("message", (name) => {
      if (name === channel) bus.emit(channel);
    });
    void client.subscribe(channel).catch(() => {
      subscribed = false;
    });
    subscribed = true;
  }
  let cleanup = () => {};
  const body = new ReadableStream({
    start(controller) {
      const send = () =>
        controller.enqueue(new TextEncoder().encode("data: refresh\n\n"));
      bus.on(channel, send);
      const heartbeat = setInterval(send, 45000);
      const timer = setTimeout(() => {
        cleanup();
        controller.close();
      }, 240000);
      cleanup = () => {
        clearTimeout(timer);
        clearInterval(heartbeat);
        bus.off(channel, send);
        request.signal.removeEventListener("abort", cleanup);
      };
      request.signal.addEventListener("abort", cleanup);
      controller.enqueue(new TextEncoder().encode(": ready\n\n"));
    },
    cancel() {
      cleanup();
    },
  });
  return new Response(body, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "private, no-store",
      "X-Accel-Buffering": "no",
    },
  });
}
