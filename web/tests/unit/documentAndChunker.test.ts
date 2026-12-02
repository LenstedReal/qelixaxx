import { describe, expect, it } from "vitest";
import { buildExportContent, parseDocumentLines } from "@/lib/translation/documentParser";
import { splitPreservingParagraphs } from "@/lib/translation/textChunker";

describe("Document parser (SRT, VTT, Markdown, code blocks) & TextChunker", () => {
  it("preserves SRT cue numbers and timestamps while marking subtitle text translatable", () => {
    const srt = "\uFEFF1\n00:00:01,200 --> 00:00:04,800\nHello cosmos.\n\n2\n00:00:05,000 --> 00:00:08,000\nSecond line.";
    const lines = parseDocumentLines(srt);

    expect(lines[0]?.isTranslatable).toBe(false);
    expect(lines[1]?.isTranslatable).toBe(false);
    expect(lines[2]?.isTranslatable).toBe(true);
    expect(lines[2]?.sourceText).toBe("Hello cosmos.");

    const translated = lines.map((l) =>
      l.lineNumber === 3
        ? { ...l, translatedText: "Merhaba evren.", status: "completed" as const }
        : l.lineNumber === 7
          ? { ...l, translatedText: "İkinci satır.", status: "completed" as const }
          : l
    );

    const exported = buildExportContent(translated, false);
    expect(exported).toContain("00:00:01,200 --> 00:00:04,800");
    expect(exported).toContain("Merhaba evren.");
    expect(exported).toContain("İkinci satır.");
  });

  it("preserves Markdown prefixes and skips fenced code blocks", () => {
    const md = "# Title\n- Bullet item\n```ts\nconst x = 1;\n```\nNormal line";
    const lines = parseDocumentLines(md);

    expect(lines[0]?.prefix).toBe("# ");
    expect(lines[0]?.sourceText).toBe("Title");
    expect(lines[1]?.prefix).toBe("- ");
    expect(lines[2]?.isTranslatable).toBe(false);
    expect(lines[3]?.isTranslatable).toBe(false);
    expect(lines[4]?.isTranslatable).toBe(false);
    expect(lines[5]?.isTranslatable).toBe(true);
  });

  it("chunks long paragraphs with Turkish Unicode and CJK sentences without exceeding limit", () => {
    const turkish = "İstanbul'da yağmur yağıyor. ".repeat(30);
    const chunksTr = splitPreservingParagraphs(turkish, 120);
    expect(chunksTr.length).toBeGreaterThan(1);
    for (const c of chunksTr) {
      expect(c.length).toBeLessThanOrEqual(120);
    }

    const cjk = "今日は良い天気です。明日も晴れるでしょう。日本語の文章を分割します。".repeat(4);
    const chunksCjk = splitPreservingParagraphs(cjk, 40);
    expect(chunksCjk.length).toBeGreaterThan(1);
    for (const c of chunksCjk) {
      expect(Array.from(c).length).toBeLessThanOrEqual(40);
    }
  });
});
