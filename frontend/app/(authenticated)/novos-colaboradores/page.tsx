"use client";

import React, { useEffect, useState } from "react";
import { API_URL } from "@/lib/api";
import {
  NewCollaborator,
  NewCollaboratorCard,
} from "@/components/NewCollaboratorCard";

export default function NovosColaboradoresPage() {
  const [collaborators, setCollaborators] = useState<NewCollaborator[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const fetchCollaborators = async () => {
      try {
        setLoading(true);
        setError(null);

        const res = await fetch(`${API_URL}/users/new-collaborators`, {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        });

        if (!res.ok) {
          throw new Error("Não foi possível carregar os novos colaboradores.");
        }

        const data: NewCollaborator[] = await res.json();
        if (active) setCollaborators(data);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Erro ao carregar os novos colaboradores."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchCollaborators();

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="max-w-4xl mx-auto px-4 py-6">
      <header className="mb-6 flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-[#0A36A8]/10 dark:bg-[#B6C4FF]/15 text-[#0A36A8] dark:text-[#B6C4FF] flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined text-[22px]">
            group_add
          </span>
        </div>
        <div>
          <h1 className="text-xl font-semibold text-gray-900 dark:text-[#E0E2EB]">
            Novos Colaboradores
          </h1>
          <p className="text-sm text-gray-600 dark:text-[#9CA3AF]">
            Dê as boas-vindas a quem acabou de chegar à equipe Hapvida.
          </p>
        </div>
      </header>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-44 rounded-xl bg-gray-100 dark:bg-[#1C2026] border border-gray-200 dark:border-[#444653] animate-pulse"
            />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-xl bg-white dark:bg-[#1C2026] border border-red-200 dark:border-red-900/50 p-6 text-center">
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        </div>
      ) : collaborators.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-[#1C2026] border border-gray-200 dark:border-[#444653] p-8 text-center">
          <p className="text-sm text-gray-600 dark:text-[#9CA3AF]">
            Nenhum novo colaborador cadastrado no momento.
          </p>
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {collaborators.map((collaborator) => (
            <NewCollaboratorCard
              key={collaborator.id}
              collaborator={collaborator}
            />
          ))}
        </section>
      )}
    </main>
  );
}