"use client";

import { usePathname } from "next/navigation";

export function SkipLink() {
  const [, segment] = usePathname().split("/");
  const targetId = segment ? segment + "-main-content" : "main-content";

  return (
    <a
      href={"#" + targetId}
      onClick={(event) => {
        const main = Array.from(document.querySelectorAll<HTMLElement>("main[tabindex='-1']"))
          .find((element) => element.getClientRects().length > 0);
        if (main) {
          event.preventDefault();
          main.focus();
        }
      }}
      className="sr-only z-50 rounded-controls bg-primary px-4 py-3 font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
    >
      Skip to content
    </a>
  );
}

