import { describe, expect, it } from "vitest";
import {
  applyGlossaryPlaceholders,
  exportGlossaryToCsv,
  parseGlossaryCsv,
  restoreGlossaryPlaceholders,
  type GlossaryEntry,
} from "@/lib/translation/glossaryEngine";

const SAMPLE_ENTRIES: GlossaryEntry[] = [
  {
    id: "1",
    sourceTerm: "zero-trust architecture",
    targetTerm: "sıfır güven mimarisi",
    sourceLang: "en",
    targetLang: "tr",
    category: "phrase",
    note: "Güvenlik",
    createdAt: 1,
    updatedAt: 1,
  },
];

describe("Glossary placeholder integrity & CSV round-trip", () => {
  it("substitutes and restores matching glossary terms cleanly", () => {
    const { maskedText, tokens } = applyGlossaryPlaceholders(
      "Built with zero-trust architecture for privacy.",
      SAMPLE_ENTRIES,
      "en",
      "tr"
    );
    expect(tokens.length).toBe(1);
    expect(maskedText).toContain("QXT0X");

    const restored = restoreGlossaryPlaceholders("Gizlilik için QXT0X ile kuruldu.", tokens);
    expect(restored.integrityOk).toBe(true);
    expect(restored.restoredText).toBe("Gizlilik için sıfır güven mimarisi ile kuruldu.");
  });

  it("flags integrity failure if the translation model alters or drops a placeholder", () => {
    const { tokens } = applyGlossaryPlaceholders(
      "Built with zero-trust architecture.",
      SAMPLE_ENTRIES,
      "en",
      "tr"
    );
    const corrupted = restoreGlossaryPlaceholders("Bozulmuş çıktı", tokens);
    expect(corrupted.integrityOk).toBe(false);
    expect(corrupted.missingTokens).toEqual(["zero-trust architecture"]);
  });

  it("exports and parses CSV cleanly", () => {
    const csv = exportGlossaryToCsv(SAMPLE_ENTRIES);
    const parsed = parseGlossaryCsv(csv);
    expect(parsed.length).toBe(1);
    expect(parsed[0]?.sourceTerm).toBe("zero-trust architecture");
    expect(parsed[0]?.targetTerm).toBe("sıfır güven mimarisi");
  });
});
