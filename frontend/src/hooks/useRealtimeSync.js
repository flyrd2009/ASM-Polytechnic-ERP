import { useEffect, useRef } from "react";

const API_BASE = import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:5001/api`;
const CHANNEL_NAME = "asm_erp_realtime";
const DEBOUNCE_MS = 250;

const subscribers = new Set();
const eventSubscribers = new Set();
let sharedEventSource = null;
let sharedChannel = null;

function dispatchTopic(rawTopic, payload = null) {
  const incoming = String(rawTopic || "").toLowerCase();
  if (!incoming || incoming === "connected") return;

  for (const sub of subscribers) {
    if (sub.topics.size === 0 || sub.topics.has(incoming) || incoming === "*") {
      sub.schedule();
    }
  }

  for (const sub of eventSubscribers) {
    if (sub.topics.size === 0 || sub.topics.has(incoming) || incoming === "*") {
      try {
        sub.handler(incoming, payload);
      } catch {
        // isolate subscriber errors
      }
    }
  }
}

function ensureConnections() {
  if (!sharedChannel && typeof BroadcastChannel !== "undefined") {
    try {
      sharedChannel = new BroadcastChannel(CHANNEL_NAME);
      sharedChannel.onmessage = (event) => {
        dispatchTopic(event.data?.topic, event.data?.payload || null);
      };
    } catch {
      sharedChannel = null;
    }
  }

  if (!sharedEventSource && typeof EventSource !== "undefined") {
    const streamUrl = API_BASE.replace(/\/$/, "") + "/realtime/stream";
    sharedEventSource = new EventSource(streamUrl, { withCredentials: true });
    sharedEventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        dispatchTopic(data?.topic, data?.payload || null);
      } catch {
        // ignore malformed heartbeat/ping
      }
    };
  }
}

function teardownIfIdle() {
  if (subscribers.size > 0 || eventSubscribers.size > 0) return;
  if (sharedEventSource) {
    sharedEventSource.close();
    sharedEventSource = null;
  }
  if (sharedChannel) {
    sharedChannel.close();
    sharedChannel = null;
  }
}

export function reconnectRealtimeStream() {
  if (sharedEventSource) {
    sharedEventSource.close();
    sharedEventSource = null;
  }
  if (subscribers.size > 0 || eventSubscribers.size > 0) {
    ensureConnections();
  }
}

export function useRealtimeSync(topics = [], onSync) {
  const callbackRef = useRef(onSync);
  callbackRef.current = onSync;
  const topicKey = Array.isArray(topics) ? topics.map((t) => String(t).toLowerCase()).sort().join(",") : "";

  useEffect(() => {
    if (!callbackRef.current) return;
    const topicSet = new Set(topicKey ? topicKey.split(",").filter(Boolean) : []);
    let timer = null;

    const subscriber = {
      topics: topicSet,
      schedule() {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
          callbackRef.current?.();
        }, DEBOUNCE_MS);
      },
    };

    subscribers.add(subscriber);
    ensureConnections();

    return () => {
      if (timer) clearTimeout(timer);
      subscribers.delete(subscriber);
      teardownIfIdle();
    };
  }, [topicKey]);
}

export function useRealtimeEvent(topics = [], onEvent) {
  const handlerRef = useRef(onEvent);
  handlerRef.current = onEvent;
  const topicKey = Array.isArray(topics) ? topics.map((t) => String(t).toLowerCase()).sort().join(",") : "";

  useEffect(() => {
    if (!handlerRef.current) return;
    const topicSet = new Set(topicKey ? topicKey.split(",").filter(Boolean) : []);
    const subscriber = {
      topics: topicSet,
      handler(topic, payload) {
        handlerRef.current?.(topic, payload);
      },
    };

    eventSubscribers.add(subscriber);
    ensureConnections();

    return () => {
      eventSubscribers.delete(subscriber);
      teardownIfIdle();
    };
  }, [topicKey]);
}

export function notifyLocalTabs(topic = "*", payload = null) {
  dispatchTopic(topic, payload);
  if (typeof BroadcastChannel !== "undefined") {
    try {
      const channel = sharedChannel || new BroadcastChannel(CHANNEL_NAME);
      channel.postMessage({ topic, payload, ts: Date.now() });
      if (channel !== sharedChannel) channel.close();
    } catch {
      // ignore channel errors
    }
  }
}