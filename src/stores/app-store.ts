"use client";

import { create } from "zustand";
import { apiGet, apiPatch, apiPost } from "@/lib/api-client";
import { getDirection } from "@/lib/i18n";
import type { CalendarSystem, Locale, SessionUser } from "@/types/domain";

interface AppStore {
  user: SessionUser | null;
  authLoading: boolean;
  locale: Locale;
  calendar: CalendarSystem;
  unreadNotifications: number;
  sidebarCollapsed: boolean;
  mobileMenuOpen: boolean;

  hydrateSession: () => Promise<SessionUser | null>;
  setUser: (user: SessionUser | null) => void;
  setLocale: (locale: Locale) => Promise<void>;
  setCalendar: (calendar: CalendarSystem) => Promise<void>;
  refreshNotifications: () => Promise<void>;
  setUnreadNotifications: (count: number) => void;
  toggleSidebar: () => void;
  setMobileMenuOpen: (open: boolean) => void;
  switchDemoAccount: (email: string) => Promise<SessionUser | null>;
  logout: () => Promise<void>;
}

function applyDocumentDirection(locale: Locale) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = locale;
  document.documentElement.dir = getDirection(locale);
}

export const useAppStore = create<AppStore>((set, get) => ({
  user: null,
  authLoading: true,
  locale: "fa",
  calendar: "jalali",
  unreadNotifications: 0,
  sidebarCollapsed: false,
  mobileMenuOpen: false,

  hydrateSession: async () => {
    try {
      const savedLocale = typeof window !== "undefined" ? (localStorage.getItem("cf_locale") as Locale | null) : null;
      const savedCalendar = typeof window !== "undefined" ? (localStorage.getItem("cf_calendar") as CalendarSystem | null) : null;
      if (savedLocale === "fa" || savedLocale === "en") {
        set({ locale: savedLocale });
        applyDocumentDirection(savedLocale);
      }
      if (savedCalendar === "jalali" || savedCalendar === "gregorian") {
        set({ calendar: savedCalendar });
      }
      const res = await apiGet<{ user: SessionUser | null }>("/api/auth/me");
      const user = res.data.user;
      if (user) {
        const nextLocale = savedLocale ?? user.preferredLocale ?? "fa";
        const nextCal = savedCalendar ?? user.preferredCalendar ?? (nextLocale === "fa" ? "jalali" : "gregorian");
        set({ user, authLoading: false, locale: nextLocale, calendar: nextCal });
        applyDocumentDirection(nextLocale);
        void get().refreshNotifications();
      } else {
        set({ user: null, authLoading: false });
      }
      return user;
    } catch {
      set({ user: null, authLoading: false });
      return null;
    }
  },

  setUser: (user) => set({ user, authLoading: false }),

  setLocale: async (locale) => {
    const calendar: CalendarSystem = locale === "fa" ? "jalali" : "gregorian";
    set({ locale, calendar });
    if (typeof window !== "undefined") {
      localStorage.setItem("cf_locale", locale);
      localStorage.setItem("cf_calendar", calendar);
    }
    applyDocumentDirection(locale);
    if (get().user) {
      await apiPatch("/api/auth/me", { preferredLocale: locale, preferredCalendar: calendar }).catch(() => undefined);
    }
  },

  setCalendar: async (calendar) => {
    set({ calendar });
    if (typeof window !== "undefined") {
      localStorage.setItem("cf_calendar", calendar);
    }
    if (get().user) {
      await apiPatch("/api/auth/me", { preferredCalendar: calendar }).catch(() => undefined);
    }
  },

  refreshNotifications: async () => {
    try {
      const res = await apiGet<{ unreadCount: number }>("/api/notifications?filter=unread");
      set({ unreadNotifications: res.data.unreadCount });
    } catch {
      // Ignore unauthenticated errors
    }
  },

  setUnreadNotifications: (count) => set({ unreadNotifications: count }),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setMobileMenuOpen: (open) => set({ mobileMenuOpen: open }),

  switchDemoAccount: async (email) => {
    const res = await apiPost<{ user: SessionUser }>("/api/auth/demo-switch", { email });
    set({ user: res.data.user, authLoading: false });
    await get().refreshNotifications();
    return res.data.user;
  },

  logout: async () => {
    await apiPost("/api/auth/logout").catch(() => undefined);
    set({ user: null, unreadNotifications: 0 });
  },
}));
