"use client";

import React, { useEffect, useState } from "react";
import { API_URL } from "@/lib/api";
import { RenderLoadingScreen } from "@/components/RenderLoadingScreen";

export function RenderWakeupGate({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isBackendAwake, setIsBackendAwake] = useState(false);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;

    const checkServer = async () => {
      try {
        // Qualquer resposta HTTP indica que o Render saiu do sleep
        await fetch(`${API_URL}/auth/me`, {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        });

        if (active) setIsBackendAwake(true);
      } catch {
        // Servidor ainda acordando ou sem conexão: tenta novamente
        if (active) {
          timer = setTimeout(checkServer, 2500);
        }
      }
    };

    checkServer();

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);

  if (!isBackendAwake) {
    return <RenderLoadingScreen />;
  }

  return <>{children}</>;
}