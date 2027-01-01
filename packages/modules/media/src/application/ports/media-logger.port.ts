export interface MediaLogger {
  warn(meta: Record<string, unknown>, message: string): void;
}
