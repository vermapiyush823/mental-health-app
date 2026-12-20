"use client";
import {
  MoonIcon,
  SunIcon,
  ComputerDesktopIcon,
} from "@heroicons/react/24/outline";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
export default function Appearance({ compact = false }: { compact?: boolean }) {
  const { theme, setTheme } = useTheme();
  const [ready, set] = useState(false);
  useEffect(() => set(true), []);
  const Icon =
    !ready || theme === "system"
      ? ComputerDesktopIcon
      : theme === "dark"
        ? MoonIcon
        : SunIcon;
  return (
    <>
      {" "}
      {compact && (
        <span className="round" aria-hidden="true">
          <Icon />
        </span>
      )}
      <select
        className={compact ? "theme-select" : undefined}
        aria-label="Appearance"
        value={ready ? theme : "system"}
        onChange={(e) => setTheme(e.target.value)}
      >
        <option value="system">Follow device</option>
        <option value="light">Day</option>
        <option value="dark">Dusk</option>
      </select>
    </>
  );
}
