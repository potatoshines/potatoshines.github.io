import { isPlaceholder, type Text } from "@/lib/placeholder";

/** Renders content text; placeholders get a dashed underline and a tooltip. */
export function Copy({ text }: { text: Text }) {
  if (!isPlaceholder(text)) return <>{text}</>;
  return (
    <span className="placeholder" title="Placeholder: Shin will write this">
      {text.placeholder}
    </span>
  );
}
