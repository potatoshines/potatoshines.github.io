/**
 * Marks copy that Shin still needs to write. `<Copy>` renders these with a
 * dashed underline so they are obvious on the page; grep for `placeholder(`
 * to find every one.
 */
export type Text = string | { placeholder: string };

export const placeholder = (text: string): Text => ({ placeholder: text });

export const isPlaceholder = (t: Text): t is { placeholder: string } =>
  typeof t === "object";

export const plain = (t: Text) => (isPlaceholder(t) ? t.placeholder : t);
