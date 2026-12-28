"use client";

import { useParams } from "next/navigation";
import { useEffect } from "react";
import { routes } from "@/lib/routes";

/**
 * Tells the phone where this household's install file is. It is added to the
 * head from here because the address is only known once a page is asked for,
 * and by then Next can only place it in the body, where phones ignore it.
 */
export function InstallLink() {
  const { spaceKey } = useParams<{ spaceKey: string }>();
  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "manifest";
    link.href = routes.manifest(spaceKey);
    document.head.append(link);
    return () => link.remove();
  }, [spaceKey]);
  return null;
}
