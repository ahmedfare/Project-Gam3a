"use client";

import { useEffect } from "react";

export function LegacyWorkspaceBookmark() {
  useEffect(() => {
    function redirectBookmark() {
      if (window.location.hash === "#portals") window.location.replace("/workspaces");
    }

    redirectBookmark();
    window.addEventListener("hashchange", redirectBookmark);
    return () => window.removeEventListener("hashchange", redirectBookmark);
  }, []);

  return null;
}
