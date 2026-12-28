"use client";

import React from "react";

interface RenderLoadingScreenProps {
  message?: string;
}

export function RenderLoadingScreen({
  message = "Render Ligado... Por favor, Tenha Paciência!",
}: RenderLoadingScreenProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[9999] bg-white flex flex-col items-center justify-center gap-4 px-6 text-center"
    >
      <img
        src="/loading.gif"
        alt="Carregando servidor"
        className="w-28 h-28 object-contain"
      />
      <p className="text-sm font-medium text-neutral-700">{message}</p>
    </div>
  );
}