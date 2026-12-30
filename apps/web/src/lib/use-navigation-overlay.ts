import { useEffect, useState } from "react";

// A portal outlives its CSS-hidden trigger. Dismiss it on the same breakpoint
// that switches between the desktop navigation and the mobile drawer.
export function useNavigationOverlay() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(min-width: 64rem)");
    const close = () => setOpen(false);
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, [open]);

  return [open, setOpen] as const;
}
