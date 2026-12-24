import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export interface Passage {
  source: string;
  text: string;
}

const K1 = 1.2;
const B = 0.75;

const tokenize = (text: string): string[] => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** BM25 keyword search over short passages. No embeddings or external database needed. */
export class KnowledgeBase {
  private readonly documents: { passage: Passage; terms: Map<string, number>; length: number }[];
  private readonly documentFrequency = new Map<string, number>();
  private readonly averageLength: number;

  constructor(passages: Passage[]) {
    this.documents = passages.map((passage) => {
      const tokens = tokenize(passage.text);
      const terms = new Map<string, number>();
      for (const token of tokens) terms.set(token, (terms.get(token) ?? 0) + 1);
      for (const term of terms.keys()) {
        this.documentFrequency.set(term, (this.documentFrequency.get(term) ?? 0) + 1);
      }
      return { passage, terms, length: tokens.length };
    });
    const total = this.documents.reduce((sum, document) => sum + document.length, 0);
    this.averageLength = total / (this.documents.length || 1);
  }

  /** Loads every Markdown file and splits it at second-level headings. */
  static fromDirectory(directory: string): KnowledgeBase {
    const passages = readdirSync(directory)
      .filter((file) => file.endsWith('.md'))
      .sort()
      .flatMap((file) =>
        readFileSync(join(directory, file), 'utf8')
          .split(/^(?=## )/m)
          .map((text) => ({ source: file, text: text.trim() }))
          .filter(({ text }) => text.startsWith('## ')),
      );
    return new KnowledgeBase(passages);
  }

  search(query: string, limit = 3): Passage[] {
    const queryTerms = [...new Set(tokenize(query))];
    return this.documents
      .map((document) => ({
        passage: document.passage,
        score: queryTerms.reduce((sum, term) => sum + this.score(term, document), 0),
      }))
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(({ passage }) => passage);
  }

  private score(term: string, document: { terms: Map<string, number>; length: number }): number {
    const frequency = document.terms.get(term);
    if (!frequency) return 0;
    const containing = this.documentFrequency.get(term) ?? 0;
    const idf = Math.log(1 + (this.documents.length - containing + 0.5) / (containing + 0.5));
    const lengthFactor = 1 - B + (B * document.length) / this.averageLength;
    return (idf * frequency * (K1 + 1)) / (frequency + K1 * lengthFactor);
  }
}
