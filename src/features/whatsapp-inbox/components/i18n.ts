/**
 * Stand-in for next-intl's `useTranslations`, so the copied wacrm components keep their `t("key")` calls.
 * The wording is wacrm's own English (strings.json, copied from its messages/en.json). Only `{name}`
 * placeholders are used by these screens.
 */

import strings from "./strings.json";

type Namespace = keyof typeof strings;

export type Translator = (key: string, values?: Record<string, string | number>) => string;

export function useTranslations(namespace: Namespace): Translator {
  const table = strings[namespace] as Record<string, string>;
  return (key, values) =>
    (table[key] ?? key).replace(/\{(\w+)\}/g, (match, name: string) => String(values?.[name] ?? match));
}
