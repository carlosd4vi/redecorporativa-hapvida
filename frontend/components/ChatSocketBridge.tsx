"use client";

import { useEffect } from "react";
import type { ChatWsEvent } from "@/lib/chat-types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export function sendChatWsPayload(payload: Record<string, unknown>): boolean {
  const ws = (window as unknown as { __hapvidaChatWs?: WebSocket }).__hapvidaChatWs;
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
    return true;
  }
  return false;
}

export default function ChatSocketBridge() {
  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let unmounted = false;

    const connect = () => {
      if (unmounted) return;
      const wsUrl = `${API_URL.replace(/^http/, "ws")}/chat/ws`;
      ws = new WebSocket(wsUrl);
      (window as unknown as { __hapvidaChatWs?: WebSocket }).__hapvidaChatWs = ws;

      ws.onmessage = (event) => {
        try {
          const data: ChatWsEvent = JSON.parse(event.data);
          window.dispatchEvent(new CustomEvent("hapvida:chat-event", { detail: data }));
        } catch {
          // ignora frames inválidos
        }
      };

      ws.onclose = () => {
        if (!unmounted) {
          reconnectTimer = setTimeout(connect, 3000);
        }
      };
    };

    connect();

    return () => {
      unmounted = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, []);

  return null;
}