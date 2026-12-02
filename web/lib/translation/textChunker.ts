/**
 * Splits long text into M2M100-friendly chunks while preserving paragraph, line,
 * sentence, and Unicode/Turkish/CJK boundaries.
 * Default chunk size (900 chars) stays well within practical M2M100 sequence limits.
 */
export const DEFAULT_CHUNK_MAX_CHARS = 900;

export function splitPreservingParagraphs(
  text: string,
  maxChunkChars: number = DEFAULT_CHUNK_MAX_CHARS
): string[] {
  if (!text) return [];
  if (text.length <= maxChunkChars) return [text];

  const paragraphs = text.split("\n\n");
  const result: string[] = [];
  let current = "";

  for (const paragraph of paragraphs) {
    if (paragraph.length > maxChunkChars) {
      if (current.length > 0) {
        result.push(current);
        current = "";
      }
      result.push(...splitLongParagraph(paragraph, maxChunkChars));
    } else {
      const separator = current.length === 0 ? "" : "\n\n";
      if (current.length + separator.length + paragraph.length <= maxChunkChars) {
        current += separator + paragraph;
      } else {
        result.push(current);
        current = paragraph;
      }
    }
  }

  if (current.length > 0) {
    result.push(current);
  }

  return result.length > 0 ? result : [text];
}

function splitLongParagraph(paragraph: string, maxChunkChars: number): string[] {
  const lines = paragraph.split("\n");
  if (lines.length > 1) {
    const chunks: string[] = [];
    let buffer = "";
    for (const line of lines) {
      if (line.length > maxChunkChars) {
        if (buffer.length > 0) {
          chunks.push(buffer);
          buffer = "";
        }
        chunks.push(...splitBySentences(line, maxChunkChars));
      } else {
        const sep = buffer.length === 0 ? "" : "\n";
        if (buffer.length + sep.length + line.length <= maxChunkChars) {
          buffer += sep + line;
        } else {
          chunks.push(buffer);
          buffer = line;
        }
      }
    }
    if (buffer.length > 0) chunks.push(buffer);
    return chunks;
  }
  return splitBySentences(paragraph, maxChunkChars);
}

function splitBySentences(text: string, maxChunkChars: number): string[] {
  // Supports Latin (. ! ?), Devanagari (।), and CJK (。！？) sentence boundaries
  const sentences = text.split(/(?<=[.!?।。！？])(?:\s+|(?=[\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF]))/);
  const chunks: string[] = [];
  let buffer = "";

  for (const sentence of sentences) {
    if (!sentence) continue;
    if (sentence.length > maxChunkChars) {
      if (buffer.length > 0) {
        chunks.push(buffer);
        buffer = "";
      }
      // Split by code points (surrogate-safe) to avoid breaking emoji/Unicode chars
      const codePoints = Array.from(sentence);
      let start = 0;
      while (start < codePoints.length) {
        const slice = codePoints.slice(start, start + maxChunkChars).join("");
        chunks.push(slice);
        start += maxChunkChars;
      }
    } else {
      const sep = buffer.length === 0 ? "" : " ";
      if (buffer.length + sep.length + sentence.length <= maxChunkChars) {
        buffer += sep + sentence;
      } else {
        chunks.push(buffer);
        buffer = sentence;
      }
    }
  }

  if (buffer.length > 0) chunks.push(buffer);
  return chunks;
}
