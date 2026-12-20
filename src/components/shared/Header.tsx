"use client";
import {
  HomeIcon,
  ChartBarIcon,
  CheckCircleIcon,
  SparklesIcon,
  HeartIcon,
  BookOpenIcon,
  UserGroupIcon,
  UserCircleIcon,
  ArrowLeftStartOnRectangleIcon,
  EllipsisHorizontalIcon,
  AdjustmentsHorizontalIcon,
} from "@heroicons/react/24/outline";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./Iris";

import Appearance from "./ThemeSwitcher";
import { Modal, api, useAction } from "./UI";
export default function Header({ auth = false }: { auth?: boolean }) {
  const [menu, toggle] = useState(false);
  useEffect(() => {
    const changed = (e: StorageEvent) => {
      if (e.key === "revibe-session") location.reload();
    };
    const restored = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    window.addEventListener("storage", changed);
    window.addEventListener("pageshow", restored);
    return () => {
      window.removeEventListener("storage", changed);
      window.removeEventListener("pageshow", restored);
    };
  }, []);
  const path = usePathname(),
    action = useAction();

  const links = [
    ["/", "Today", HomeIcon],
    ["/mood-track", "Trends", ChartBarIcon],
    ["/#goals", "Goals", CheckCircleIcon],
    ["/#pause", "Pause", SparklesIcon],
    ["/support", "Support", HeartIcon],
    ["/community", "Community", UserGroupIcon],
    ["/resources", "Resources", BookOpenIcon],
    ["/profile", "Profile", UserCircleIcon],
  ] as const;
  const items = links.map(([href, name, Icon]) => (
    <Link
      key={href}
      href={href}
      aria-label={href === "/" ? "Today · Home" : undefined}
      aria-current={
        path === href || path.startsWith(href + "/") ? "page" : undefined
      }
      onClick={() => toggle(false)}
    >
      <Icon aria-hidden="true" />
      {name}
    </Link>
  ));
  const signout = (
    <button
      className="quiet"
      disabled={action.busy}
      onClick={() =>
        action.run(async () => {
          await api("auth/logout", {});
          try {
            localStorage.setItem("revibe-session", String(Date.now()));
          } catch {}
          location.replace("/sign-in");
        })
      }
    >
      <ArrowLeftStartOnRectangleIcon />
      Sign out
    </button>
  );
  return (
    <header className={auth ? "authbar" : "rail"}>
      <div className="rail-inner">
        <Link className="brand" href="/">
          <Logo />
          Revibe
        </Link>
        {!auth && (
          <nav className="navigation" aria-label="Main">
            {items}
            <button className="more" onClick={() => toggle(true)}>
              <EllipsisHorizontalIcon />
              More
            </button>
            {signout}
          </nav>
        )}
      </div>
      <div className="tools">
        <Appearance compact />
        {!auth && (
          <Link className="round" href="/profile" aria-label="Settings">
            <AdjustmentsHorizontalIcon />
          </Link>
        )}
      </div>
      {menu && (
        <Modal title="More" close={() => toggle(false)}>
          <nav className="extras">
            {items.slice(3).filter((_, i) => i !== 1)}
            {signout}
          </nav>
          {action.warning}
        </Modal>
      )}
      {!menu && action.warning}
    </header>
  );
}
