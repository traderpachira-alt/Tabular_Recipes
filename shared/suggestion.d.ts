import type { Ingredient, Recipe, Technique } from '../src/lib/types'
export type SuggestionPayload =
  | { type: 'ingredient'; item: Ingredient }
  | { type: 'ingredient-edit'; item: Ingredient }
  | { type: 'technique'; item: Technique }
  | { type: 'recipe'; gistId: string; recipeId: string; updatedAt: string; title: string }
  | { type: 'recipe-inline'; recipe: Recipe; /** Galerideki bu id'li tarifin yerine geçer (yönetici güncellemesi) */ replaces?: string }
  | { type: 'recipe-delete'; recipeId: string; title: string; reason?: string }
export declare const SUGGESTION_MARKER: string
export declare const APPROVE_LABEL: string
export declare const TITLE_PREFIX: string
export declare function buildIssue(payload: SuggestionPayload): { title: string; body: string }
export declare function parseIssueBody(body: string | null | undefined): SuggestionPayload | null
