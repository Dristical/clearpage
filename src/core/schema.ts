import { z } from 'zod';

// Zod speeds itself up with generated code. The content security policy forbids that, so it should not try.
z.config({ jitless: true });

const time = z.number().int().nonnegative();
const text = (max: number) => z.string().max(max);
const webUrl = text(8000).regex(/^https?:\/\//i);

export const articleSchema = z.object({
  id: z.string().min(1).max(64),
  url: webUrl,
  title: text(1000),
  byline: text(500),
  site: text(300),
  lang: text(35),
  dir: z.enum(['', 'ltr', 'rtl', 'auto']),
  /** Cleaned by Readability but still untrusted. It is only ever shown through `safeHtml`. */
  html: text(8_000_000),
  excerpt: text(1000),
  words: z.number().int().nonnegative(),
  /** Only the selected part of a page. */
  partial: z.boolean(),
  /** Null means it was only opened, not saved. */
  savedAt: time.nullable(),
  openedAt: time,
  /** How much has been read, 0 to 1. */
  progress: z.number().min(0).max(1),
  /** Which paragraph was at the top, so the place survives a change of text size. */
  block: z.number().int().nonnegative(),
});
export type Article = z.infer<typeof articleSchema>;

export const wordSchema = z.object({
  /** The word itself in lower case, so it can only be saved once. */
  id: z.string().min(1).max(100),
  word: z.string().min(1).max(100),
  definition: text(2000),
  sentence: text(1000),
  articleTitle: text(1000),
  articleUrl: z.union([webUrl, z.literal('')]),
  learned: z.boolean(),
  addedAt: time,
});
export type Word = z.infer<typeof wordSchema>;

export const FONTS = {
  literata: 'Literata',
  grotesk: 'Schibsted Grotesk',
  atkinson: 'Atkinson Hyperlegible',
  dyslexic: 'OpenDyslexic',
} as const;
export const THEMES = ['system', 'light', 'sepia', 'dark'] as const;
export const LIMITS = {
  size: { min: 14, max: 34, step: 1 },
  spacing: { min: 1.3, max: 2.4, step: 0.1 },
  width: { min: 40, max: 100, step: 5 },
  rate: { min: 0.6, max: 2, step: 0.1 },
} as const;
const within = (k: keyof typeof LIMITS, fallback: number) => z.number().min(LIMITS[k].min).max(LIMITS[k].max).catch(fallback);

/** Each setting falls back on its own, so one damaged value cannot reset the rest. */
export const settingsSchema = z.object({
  theme: z.enum(THEMES).catch('system'),
  font: z.enum(Object.keys(FONTS) as [keyof typeof FONTS]).catch('literata'),
  size: within('size', 20),
  spacing: within('spacing', 1.7),
  width: within('width', 65),
  images: z.boolean().catch(true),
  shortcuts: z.boolean().catch(true),
  rate: within('rate', 1),
  voice: text(300).catch(''),
});
export type Settings = z.infer<typeof settingsSchema>;
export const DEFAULTS: Settings = settingsSchema.parse({});

/** An error whose message is written for the person using the extension. */
export class UserError extends Error {}
