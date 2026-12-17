import { describe, expect, it } from "vitest";
import {
  analisarBackup,
  aplicarBackup,
  type DadosBackup,
  exportarDados,
  formatarFavsParam,
  parseFavsParam,
  VERSAO_BACKUP,
} from "@/lib/backup";
import { RECEITAS } from "@/lib/data";
import { MODELO_PADRAO } from "@/lib/models";

const IDS = RECEITAS.slice(0, 3).map((r) => r.id);
if (IDS.length < 3) throw new Error("dataset com menos de 3 receitas");
const [ID1, ID2, ID3] = IDS as [number, number, number];

const VAZIO: DadosBackup = { favoritas: [], ingredientes: {}, modeloAtivoId: null };

describe("M14 backup — exportar/analisar (round-trip)", () => {
  it("exportar → analisar devolve os mesmos dados", () => {
    const dados: DadosBackup = {
      favoritas: [ID3, ID1],
      ingredientes: { [ID1]: [1, 0] },
      modeloAtivoId: MODELO_PADRAO.id,
    };
    const resultado = analisarBackup(exportarDados(dados, new Date("2026-12-15T12:00:00Z")));
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.criadoEm).toBe("2026-12-15T12:00:00.000Z");
    expect(resultado.dados).toEqual({
      favoritas: [ID1, ID3],
      ingredientes: { [ID1]: [0, 1] },
      modeloAtivoId: MODELO_PADRAO.id,
    });
  });

  it("o export usa a versão atual do formato", () => {
    const json = JSON.parse(exportarDados(VAZIO)) as { versao: number };
    expect(json.versao).toBe(VERSAO_BACKUP);
  });

  it("rejeita JSON inválido", () => {
    expect(analisarBackup("{não é json").ok).toBe(false);
  });

  it("rejeita formas erradas", () => {
    expect(analisarBackup(JSON.stringify({ versao: 1 })).ok).toBe(false);
    expect(analisarBackup(JSON.stringify([])).ok).toBe(false);
    expect(
      analisarBackup(
        JSON.stringify({
          versao: 1,
          criadoEm: "x",
          dados: { favoritas: "1,2", ingredientes: {}, modeloAtivoId: null },
        }),
      ).ok,
    ).toBe(false);
  });

  it("rejeita versões futuras", () => {
    const futuro = JSON.stringify({
      versao: VERSAO_BACKUP + 1,
      criadoEm: new Date().toISOString(),
      dados: { favoritas: [], ingredientes: {}, modeloAtivoId: null },
    });
    expect(analisarBackup(futuro).ok).toBe(false);
  });

  it("descarta favoritas com ids de receitas inexistentes", () => {
    const json = JSON.stringify({
      versao: 1,
      criadoEm: "2026-12-15T12:00:00Z",
      dados: { favoritas: [ID1, 99999, -3, 2.5], ingredientes: {}, modeloAtivoId: null },
    });
    const resultado = analisarBackup(json);
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.dados.favoritas).toEqual([ID1]);
  });

  it("descarta índices de ingredientes fora do dataset e ids de modelo desconhecidos", () => {
    const r = RECEITAS[0];
    if (!r) throw new Error("dataset vazio");
    const limite = r.ingredientes.length;
    const json = JSON.stringify({
      versao: 1,
      criadoEm: "2026-12-15T12:00:00Z",
      dados: {
        favoritas: [],
        ingredientes: { [r.id]: [0, limite, 9999], 99999: [0] },
        modeloAtivoId: "modelo-que-nao-existe",
      },
    });
    const resultado = analisarBackup(json);
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.dados.ingredientes).toEqual({ [r.id]: [0] });
    expect(resultado.dados.modeloAtivoId).toBeNull();
  });
});

describe("M14 backup — aplicar (juntar vs substituir)", () => {
  const backup: DadosBackup = {
    favoritas: [ID2, ID3],
    ingredientes: { [ID1]: [0, 2] },
    modeloAtivoId: MODELO_PADRAO.id,
  };
  const atual: DadosBackup = {
    favoritas: [ID1, ID2],
    ingredientes: { [ID1]: [1], [ID3]: [0] },
    modeloAtivoId: null,
  };

  it("juntar faz a união de favoritas e ingredientes e adota o modelo do backup", () => {
    const novo = aplicarBackup(backup, atual, "juntar");
    expect(novo.favoritas).toEqual([ID1, ID2, ID3]);
    expect(novo.ingredientes).toEqual({ [ID1]: [0, 1, 2], [ID3]: [0] });
    expect(novo.modeloAtivoId).toBe(MODELO_PADRAO.id);
  });

  it("juntar mantém o modelo atual quando o backup não traz modelo", () => {
    const novo = aplicarBackup({ ...backup, modeloAtivoId: null }, atual, "juntar");
    expect(novo.modeloAtivoId).toBeNull();
  });

  it("substituir troca tudo", () => {
    const novo = aplicarBackup(backup, atual, "substituir");
    expect(novo).toEqual(backup);
  });
});

describe("M14 — parâmetro ?favs= (link partilhado)", () => {
  it("analisa lista válida de ids", () => {
    expect(parseFavsParam(`${ID3},${ID1},${ID2}`)).toEqual([ID1, ID2, ID3]);
  });

  it("descarta ids inexistentes, não inteiros e duplicados", () => {
    expect(parseFavsParam(`${ID1},abc,-3,99999,3.5,${ID1}, `)).toEqual([ID1]);
  });

  it("vazio ou ausente devolve []", () => {
    expect(parseFavsParam(null)).toEqual([]);
    expect(parseFavsParam("")).toEqual([]);
  });

  it("formatarFavsParam ordena e só inclui ids existentes", () => {
    expect(formatarFavsParam(new Set([ID3, ID1, 99999]))).toBe(`${ID1},${ID3}`);
  });
});
