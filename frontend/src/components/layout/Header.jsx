import React from "react";
import { Link, NavLink } from "react-router-dom";

export default function Header() {
  return (
    <header className="fixed left-0 right-0 top-0 z-50 h-[60px] border-b border-white/10 bg-black/95 backdrop-blur-xl">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between px-4 md:px-8">
        <Link to="/" className="flex items-center gap-3">
          <div className="grid h-9 w-9 place-content-center rounded-lg bg-gradient-to-br from-slate-100 to-slate-300 text-black shadow-sm">
            <span className="inline-flex items-center justify-center gap-0.5">
              <span className="h-2 w-2 rounded-sm bg-black/90" />
              <span className="h-2 w-2 rounded-sm bg-black/60" />
            </span>
          </div>
          <p className="text-sm font-extrabold tracking-tight text-white">AI Memory Engine</p>
        </Link>

        <div className="flex items-center gap-2">
          <nav className="flex items-center gap-1 rounded-lg bg-black/40 p-1">
            <NavLink
              to="/"
              className={({ isActive }) =>
                `rounded-md px-3 py-1.5 text-sm font-medium transition-colors duration-200 ${
                  isActive ? "bg-white text-black" : "text-slate-200 hover:bg-white/10 hover:text-white"
                }`
              }
            >
              Home
            </NavLink>
            <NavLink
              to="/documents"
              className={({ isActive }) =>
                `rounded-md px-3 py-1.5 text-sm font-medium transition-colors duration-200 ${
                  isActive ? "bg-white text-black" : "text-slate-200 hover:bg-white/10 hover:text-white"
                }`
              }
            >
              Documents
            </NavLink>
          </nav>

        </div>
      </div>
    </header>
  );
}
