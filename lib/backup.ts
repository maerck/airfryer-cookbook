import { z } from "zod";
import { RECEITAS } from "./data";
import { MODELOS } from "./models";
import { normalizarIngredientesMarcados } from "./storage";

/**
 * M14 — exportar/importar os dados do utilizador (favoritas, ingredientes marcados e
 * modelo ativo) como JSON versionado. Tudo local: sem backend, o ficheiro só sai do
 * dispositivo se o utilizador o partilhar.
 */

export const VERSAO_BACKUP = 1;

export interface DadosBackup {
  favoritas: number[];
  ingredientes: Record<number, number[]>;
  modeloAtivoId: string | null;
}

const backupSchema = z.object({
  versao: z.number().int().positive(),
  criadoEm: z.string().min(1),
  dados: z.object({
    favoritas: z.array(z.number()),
    ingredientes: z.record(z.string(), z.array(z.number())),
    modeloAtivoId: z.string().nullable(),
  }),
});

export type BackupAnalisado = { ok: true; criadoEm: string; dados: DadosBackup } | { ok: false };

const IDS_RECEITAS = new Set(RECEITAS.map((r) => r.id));
const IDS_MODELOS = new Set(MODELOS.map((m) => m.id));

function limparDados(dados: {
  favoritas: number[];
  ingredientes: unknown;
  modeloAtivoId: string | null;
}): DadosBackup {
  return {
    favoritas: [
      ...new Set(dados.favoritas.filter((id) => Number.isInteger(id) && IDS_RECEITAS.has(id))),
    ].sort((a, b) => a - b),
    ingredientes: normalizarIngredientesMarcados(dados.ingredientes),
    modeloAtivoId:
      dados.modeloAtivoId !== null && IDS_MODELOS.has(dados.modeloAtivoId)
        ? dados.modeloAtivoId
        : null,
  };
}

/** Serializa os dados atuais para JSON versionado (export). */
export function exportarDados(dados: DadosBackup, agora: Date = new Date()): string {
  return JSON.stringify(
    {
      versao: VERSAO_BACKUP,
      criadoEm: agora.toISOString(),
      dados: limparDados(dados),
    },
    null,
    2,
  );
}

/**
 * Analisa um ficheiro de backup (fronteira de confiança: zod + validação contra o dataset).
 * Ficheiros inválidos e versões futuras são rejeitados sem alterar nada.
 */
export function analisarBackup(texto: string): BackupAnalisado {
  let json: unknown;
  try {
    json = JSON.parse(texto);
  } catch {
    return { ok: false };
  }
  const parsed = backupSchema.safeParse(json);
  if (!parsed.success) return { ok: false };
  if (parsed.data.versao > VERSAO_BACKUP) return { ok: false };
  return { ok: true, criadoEm: parsed.data.criadoEm, dados: limparDados(parsed.data.dados) };
}

export type ModoImportacao = "juntar" | "substituir";

/**
 * Aplica um backup ao estado atual (função pura): "juntar" faz a união de favoritas e de
 * ingredientes marcados e adota o modelo do backup quando existe; "substituir" troca tudo.
 */
export function aplicarBackup(
  backup: DadosBackup,
  atual: DadosBackup,
  modo: ModoImportacao,
): DadosBackup {
  if (modo === "substituir") {
    return {
      favoritas: [...backup.favoritas],
      ingredientes: { ...backup.ingredientes },
      modeloAtivoId: backup.modeloAtivoId,
    };
  }
  const favoritas = [...new Set([...atual.favoritas, ...backup.favoritas])].sort((a, b) => a - b);
  const ingredientes: Record<number, number[]> = { ...atual.ingredientes };
  for (const [chave, valor] of Object.entries(backup.ingredientes)) {
    const id = Number(chave);
    if (!Number.isInteger(id)) continue;
    const unidos = [...new Set([...(ingredientes[id] ?? []), ...valor])].sort((a, b) => a - b);
    if (unidos.length > 0) ingredientes[id] = unidos;
    else delete ingredientes[id];
  }
  return {
    favoritas,
    ingredientes,
    modeloAtivoId: backup.modeloAtivoId ?? atual.modeloAtivoId,
  };
}

/** Analisa o parâmetro de URL ?favs=1,5,9 (link partilhado): só ids de receitas existentes. */
export function parseFavsParam(valor: string | null): number[] {
  if (!valor) return [];
  const ids = valor.split(",").map((p) => Number(p.trim()));
  return [...new Set(ids.filter((n) => Number.isInteger(n) && n > 0 && IDS_RECEITAS.has(n)))].sort(
    (a, b) => a - b,
  );
}

/** Serializa as favoritas para o parâmetro ?favs=… */
export function formatarFavsParam(favoritas: ReadonlySet<number>): string {
  return [...favoritas]
    .filter((id) => IDS_RECEITAS.has(id))
    .sort((a, b) => a - b)
    .join(",");
}
