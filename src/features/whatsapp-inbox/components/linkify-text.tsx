// Copied from wacrm src/lib/inbox/linkify-text.tsx (MIT, © 2026 Arnas Donauskas). See THIRD_PARTY_NOTICES.md.
// Changed: link colours use our tokens (theme-map.md).

import Linkify from "linkify-react";

interface LinkifyTextProps {
  text: string;
  isAgent: boolean;
  className?: string;
}

/** Render message text with safe, clickable HTTP(S) and www links. */
export function LinkifyText({ text, isAgent, className }: LinkifyTextProps) {
  return (
    <Linkify
      as="span"
      className={className}
      options={{
        defaultProtocol: "https",
        target: "_blank",
        rel: "noopener noreferrer nofollow",
        className: isAgent
          ? "text-primary-foreground underline underline-offset-2 hover:opacity-80"
          : "text-[#1565D8] underline underline-offset-2 hover:text-[#1D5BBF]",
        validate: {
          url: (url) => /^https?:\/\//i.test(url) || /^www\./i.test(url),
        },
      }}
    >
      {text}
    </Linkify>
  );
}
