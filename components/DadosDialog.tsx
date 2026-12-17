"use client";

import { type ChangeEvent, useRef, useState } from "react";
import {
  analisarBackup,
  aplicarBackup,
  type DadosBackup,
  exportarDados,
  formatarFavsParam,
  type ModoImportacao,
} from "@/lib/backup";
import { MODELO_PADRAO } from "@/lib/models";
import { SITE_URL } from "@/lib/site";
import {
  guardarFavoritas,
  guardarIngredientesMarcados,
  guardarModeloAtivoId,
  lerFavoritas,
  lerIngredientesMarcados,
  lerModeloAtivoId,
} from "@/lib/storage";

/**
 * M14 — diálogo "Os meus dados" (sem rota nova), acessível a partir do cabeçalho:
 * exportar/importar os dados locais como JSON versionado e partilhar favoritas por link.
 * A importação nunca acontece sem escolha explícita entre Juntar e Substituir.
 */
export default function DadosDialog() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [pendente, setPendente] = useState<{ criadoEm: string; dados: DadosBackup } | null>(null);
  const [erro, setErro] = useState(false);
  const [copiado, setCopiado] = useState(false);

  const abrir = () => {
    setPendente(null);
    setErro(false);
    setCopiado(false);
    dialogRef.current?.showModal();
  };

  const fechar = () => dialogRef.current?.close();

  const lerAtual = (): DadosBackup => ({
    favoritas: [...lerFavoritas()],
    ingredientes: lerIngredientesMarcados(),
    modeloAtivoId: lerModeloAtivoId(),
  });

  const exportar = () => {
    const blob = new Blob([exportarDados(lerAtual())], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "airfryer-cookbook-dados.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const aoEscolherFicheiro = async (e: ChangeEvent<HTMLInputElement>) => {
    const ficheiro = e.target.files?.[0];
    e.target.value = "";
    if (!ficheiro) return;
    const resultado = analisarBackup(await ficheiro.text());
    if (!resultado.ok) {
      setPendente(null);
      setErro(true);
      return;
    }
    setErro(false);
    setPendente({ criadoEm: resultado.criadoEm, dados: resultado.dados });
  };

  const importar = (modo: ModoImportacao) => {
    if (!pendente) return;
    const novo = aplicarBackup(pendente.dados, lerAtual(), modo);
    guardarFavoritas(new Set(novo.favoritas));
    guardarIngredientesMarcados(novo.ingredientes);
    guardarModeloAtivoId(novo.modeloAtivoId ?? MODELO_PADRAO.id);
    fechar();
    // O estado das páginas vive em localStorage: recarrega para o aplicar em todo o lado.
    window.location.reload();
  };

  const partilhar = async () => {
    const favs = formatarFavsParam(lerFavoritas());
    const url = favs === "" ? `${SITE_URL}/` : `${SITE_URL}/?favs=${favs}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={abrir}
        className="rounded-full bg-white/10 px-3 py-1.5 text-sm text-stone-100 transition-colors hover:bg-white/20"
      >
        💾 Os meus dados
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby="dados-titulo"
        className="w-[calc(100vw-2rem)] max-w-md rounded-2xl bg-stone-900 p-6 text-stone-100 shadow-xl backdrop:bg-black/60"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="dados-titulo" className="text-lg font-semibold">
            Os meus dados
          </h2>
          <button
            type="button"
            onClick={fechar}
            aria-label="Fechar"
            className="rounded-full px-2 py-1 text-stone-400 transition-colors hover:bg-white/10 hover:text-stone-100"
          >
            ✕
          </button>
        </div>
        <p className="mt-1 text-sm text-stone-400">
          Favoritas, lista de compras e modelo ativo ficam só neste navegador. Podes exportar um
          ficheiro de backup ou partilhar as favoritas por link.
        </p>
        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={exportar}
            className="min-h-11 rounded-full bg-amber-500 px-4 py-2 text-sm font-semibold text-stone-950 transition-colors hover:bg-amber-400"
          >
            Exportar dados
          </button>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="min-h-11 rounded-full bg-white/10 px-4 py-2 text-sm text-stone-100 transition-colors hover:bg-white/20"
          >
            Importar dados
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={aoEscolherFicheiro}
          />
          <button
            type="button"
            onClick={partilhar}
            className="min-h-11 rounded-full bg-white/10 px-4 py-2 text-sm text-stone-100 transition-colors hover:bg-white/20"
          >
            Partilhar favoritas{copiado ? " — link copiado" : ""}
          </button>
        </div>
        {erro && (
          <p role="alert" className="mt-3 text-sm font-medium text-red-400">
            Ficheiro inválido — nada foi alterado.
          </p>
        )}
        {pendente && (
          <div className="mt-4 rounded-xl bg-white/5 p-3">
            <p className="text-sm text-stone-300">
              Ficheiro válido (criado em {pendente.criadoEm}). Como importar?
            </p>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={() => importar("juntar")}
                className="min-h-11 flex-1 rounded-full bg-amber-500 px-3 py-2 text-sm font-semibold text-stone-950 transition-colors hover:bg-amber-400"
              >
                Juntar
              </button>
              <button
                type="button"
                onClick={() => importar("substituir")}
                className="min-h-11 flex-1 rounded-full bg-white/10 px-3 py-2 text-sm text-stone-100 transition-colors hover:bg-white/20"
              >
                Substituir
              </button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
