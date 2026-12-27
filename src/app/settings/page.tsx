"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Sun,
  Moon,
  Laptop,
  Check,
  Shield,
  Palette,
  Sliders,
  Bell,
  Eye,
  Globe,
  Share2,
  Database,
  Trash2,
  Download,
  AlertTriangle,
  ExternalLink,
  CheckCircle2,
  X,
  HardDrive,
  CreditCard,
  Settings,
  Lock,
  KeyRound,
  RefreshCw,
  LogOut,
  FileKey2,
  Activity,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { useTheme, type Theme } from "@/lib/theme-context";
import { useUser } from "@/lib/user-context";
import { useLibrary } from "@/lib/library-store";
import { ACCENT_PALETTES, ACCENT_PALETTE_MAP } from "@/lib/constants/accents";
import {
  clearScopedLibraryStorage,
  getBillingMandateStorageKey,
} from "@/lib/library-storage";
import { encryptVaultBackup, decryptVaultBackup } from "@/lib/vault-crypto";
import { cn } from "@/lib/utils";
import { getBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  getAutoSaveSharedPreference,
  setAutoSaveSharedPreference,
} from "@/lib/share/preferences";
import type { UserSettings } from "@/types";

const REGIONS = [
  { code: "IN", name: "India (IN)" },
  { code: "US", name: "United States (US)" },
  { code: "GB", name: "United Kingdom (GB)" },
  { code: "CA", name: "Canada (CA)" },
  { code: "AU", name: "Australia (AU)" },
  { code: "DE", name: "Germany (DE)" },
  { code: "FR", name: "France (FR)" },
  { code: "JP", name: "Japan (JP)" },
  { code: "KR", name: "South Korea (KR)" },
  { code: "BR", name: "Brazil (BR)" },
];

const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिन्दी (Hindi)" },
  { code: "ta", label: "தமிழ் (Tamil)" },
  { code: "te", label: "తెలుగు (Telugu)" },
  { code: "es", label: "Español (Spanish)" },
  { code: "fr", label: "Français (French)" },
];

type SettingsTabId =
  | "appearance"
  | "preferences"
  | "notifications"
  | "privacy"
  | "security"
  | "language"
  | "accounts"
  | "data"
  | "danger";

interface SettingsTabConfig {
  id: SettingsTabId;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const SETTINGS_TABS: SettingsTabConfig[] = [
  { id: "appearance", label: "Appearance", description: "Surface mode & curated cinema accent colors", icon: Palette },
  { id: "preferences", label: "Preferences", description: "Streaming regions, rating format & autoplay", icon: Sliders },
  { id: "notifications", label: "Notifications", description: "Browser push permissions & digest alerts", icon: Bell },
  { id: "privacy", label: "Privacy", description: "Profile visibility & public activity", icon: Eye },
  { id: "security", label: "Security", description: "Password, active sessions & encryption", icon: Shield },
  { id: "language", label: "Language & A11y", description: "Localization, motion & high contrast", icon: Globe },
  { id: "accounts", label: "Connected", description: "Google OAuth, TMDB ping & imports", icon: Share2 },
  { id: "data", label: "Vault & Backup", description: "Plain & AES-256 encrypted backups, cloud sync", icon: Database },
  { id: "danger", label: "Danger Zone", description: "Server vault purge & account removal", icon: AlertTriangle },
];

function SwitchToggle({
  checked,
  label,
  onToggle,
}: {
  checked: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={cn(
        "min-w-[52px] min-h-[30px] p-1 rounded-full transition-colors relative cursor-pointer shrink-0 inline-flex items-center",
        checked ? "bg-primary" : "bg-secondary dark:bg-white/10"
      )}
    >
      <span
        className={cn(
          "block w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200",
          checked ? "translate-x-[22px]" : "translate-x-0"
        )}
      />
    </button>
  );
}

function SettingsContent() {
  const { theme, setTheme } = useTheme();
  const { user, updateSettings, resetUserData, retryProfileSetup, isAuthenticated, openAuthModal } = useUser();
  const library = useLibrary();
  const router = useRouter();
  const searchParams = useSearchParams();

  const tabParam = (searchParams.get("tab") || "appearance") as SettingsTabId;
  const [activeTab, setActiveTab] = React.useState<SettingsTabId>(
    SETTINGS_TABS.some((t) => t.id === tabParam) ? tabParam : "appearance"
  );

  React.useEffect(() => {
    const t = searchParams.get("tab") as SettingsTabId;
    if (t && SETTINGS_TABS.some((s) => s.id === t)) {
      setActiveTab(t);
    }
  }, [searchParams]);

  const handleTabSelect = (tabId: SettingsTabId) => {
    setActiveTab(tabId);
    router.replace(`/settings?tab=${tabId}`, { scroll: false });
  };

  const [toastMessage, setToastMessage] = React.useState<string | null>(null);
  const showToast = React.useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3400);
  }, []);

  const handleSettingChange = async <K extends keyof UserSettings>(
    key: K,
    value: UserSettings[K]
  ) => {
    const res = await updateSettings({ [key]: value });
    if (res && !res.ok) {
      showToast(res.error || "Failed to save preference");
      return;
    }
    showToast("Preferences saved to your vault");
  };

  const handleThemeChange = (newTheme: Theme) => {
    setTheme(newTheme);
    handleSettingChange("theme", newTheme);
  };

  // Share-to-Watchlist auto-save preference (scoped per user, synced across tabs)
  const sharePrefUid =
    isAuthenticated && user.id && !user.id.startsWith("guest-") ? user.id : null;
  const [autoSaveShared, setAutoSaveShared] = React.useState(true);
  const [isStandalonePwa, setIsStandalonePwa] = React.useState(false);

  React.useEffect(() => {
    setAutoSaveShared(getAutoSaveSharedPreference(sharePrefUid));
    if (typeof window !== "undefined") {
      setIsStandalonePwa(
        window.matchMedia?.("(display-mode: standalone)")?.matches ||
          Boolean((navigator as any).standalone)
      );
    }
    const onPrefEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ enabled?: boolean }>).detail;
      if (typeof detail?.enabled === "boolean") setAutoSaveShared(detail.enabled);
    };
    window.addEventListener("cima:auto-save-pref-change", onPrefEvent);
    return () => window.removeEventListener("cima:auto-save-pref-change", onPrefEvent);
  }, [sharePrefUid]);

  const handleToggleAutoSaveShared = () => {
    const next = !autoSaveShared;
    setAutoSaveShared(next);
    setAutoSaveSharedPreference(sharePrefUid, next);
    showToast(
      next
        ? "Auto-save enabled for high-confidence shares"
        : "Shares will now ask for confirmation before saving"
    );
  };

  // Notifications: real browser Notification API inspection
  const [notifPermission, setNotifPermission] = React.useState<string>("checking");
  React.useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setNotifPermission(Notification.permission);
    } else {
      setNotifPermission("unsupported");
    }
  }, []);

  const handleTestBrowserNotification = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      showToast("This browser does not support desktop push notifications.");
      return;
    }
    try {
      const perm =
        Notification.permission === "granted"
          ? "granted"
          : await Notification.requestPermission();
      setNotifPermission(perm);
      if (perm === "granted") {
        new Notification("CIMA Watchlist Alert", {
          body: "Browser notifications are active and ready for OTT premieres.",
        });
        showToast("Test browser notification sent!");
      } else {
        showToast(`Notification permission is currently "${perm}".`);
      }
    } catch {
      showToast("Unable to request notification permission.");
    }
  };

  // Security tab state: real Supabase Auth inspection, password update, session revocation & mandate badge
  const [authDetails, setAuthDetails] = React.useState<{
    providers: string[];
    lastSignIn?: string | null;
    emailConfirmed?: boolean;
  } | null>(null);
  const [mandateSummary, setMandateSummary] = React.useState<any>(null);
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showNewPassword, setShowNewPassword] = React.useState(false);
  const [passwordStatus, setPasswordStatus] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [isUpdatingPassword, setIsUpdatingPassword] = React.useState(false);
  const [activeSessionNotice, setActiveSessionNotice] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    const loadSecurityMeta = async () => {
      try {
        const uid = isAuthenticated && user.id && !user.id.startsWith("guest-") ? user.id : null;
        const localRaw = localStorage.getItem(getBillingMandateStorageKey(uid));
        if (localRaw && active) {
          setMandateSummary(JSON.parse(localRaw));
        }
      } catch {}

      const supabase = getBrowserClient();
      if (!supabase || !isSupabaseConfigured || !isAuthenticated) return;

      const [{ data: uData }, apiRes] = await Promise.all([
        supabase.auth.getUser().catch(() => ({ data: { user: null } })),
        fetch("/api/billing/authorize").then((r) => r.json()).catch(() => null),
      ]);

      if (!active) return;
      if (uData?.user) {
        const providers = Array.isArray(uData.user.app_metadata?.providers)
          ? uData.user.app_metadata.providers
          : [];
        setAuthDetails({
          providers,
          lastSignIn: uData.user.last_sign_in_at,
          emailConfirmed: Boolean(uData.user.email_confirmed_at),
        });
      }
      if (apiRes?.mandate) {
        setMandateSummary(apiRes.mandate);
      }
    };
    loadSecurityMeta();
    return () => {
      active = false;
    };
  }, [isAuthenticated, user.id]);

  const handlePasswordChangeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordStatus(null);
    if (!isAuthenticated) {
      setPasswordStatus({ ok: false, text: "Sign in first to update your password." });
      return;
    }
    if (newPassword.length < 8) {
      setPasswordStatus({ ok: false, text: "Password must be at least 8 characters." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordStatus({ ok: false, text: "Passwords do not match." });
      return;
    }
    const supabase = getBrowserClient();
    if (!supabase) return;
    setIsUpdatingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setPasswordStatus({ ok: false, text: error.message });
      } else {
        setNewPassword("");
        setConfirmPassword("");
        setPasswordStatus({ ok: true, text: "Password updated securely in Supabase Auth." });
        showToast("Password updated");
      }
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleSendPasswordReset = async () => {
    const supabase = getBrowserClient();
    if (!supabase || !user.email) {
      showToast("Sign in with an account email to receive a reset link.");
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(user.email, {
      redirectTo: `${window.location.origin}/auth/reset-password`,
    });
    if (error) {
      showToast(error.message);
    } else {
      showToast(`Password reset link sent to ${user.email}`);
    }
  };

  const handleSignOutOthers = async () => {
    const supabase = getBrowserClient();
    if (!supabase || !isAuthenticated) {
      showToast("No remote server session active in Guest Mode.");
      return;
    }
    const { error } = await supabase.auth.signOut({ scope: "others" });
    if (error) {
      setActiveSessionNotice(`Failed to revoke other sessions: ${error.message}`);
    } else {
      setActiveSessionNotice("All other logged-in devices & refresh tokens have been revoked.");
      showToast("Other sessions signed out");
    }
  };

  // Connected accounts: live TMDB health latency ping + Google OAuth linking
  const [tmdbPingResult, setTmdbPingResult] = React.useState<string | null>(null);
  const [isPingingTmdb, setIsPingingTmdb] = React.useState(false);

  const handlePingTmdb = async () => {
    setIsPingingTmdb(true);
    const t0 = performance.now();
    try {
      const res = await fetch("/api/tmdb?action=trending&page=1");
      const ms = Math.round(performance.now() - t0);
      if (res.ok) {
        const data = await res.json();
        setTmdbPingResult(`Connected (${res.status} OK • ${data.results?.length || 0} films • ${ms}ms)`);
      } else {
        setTmdbPingResult(`Gateway responded ${res.status} (${ms}ms)`);
      }
    } catch {
      setTmdbPingResult("Network error pinging /api/tmdb");
    } finally {
      setIsPingingTmdb(false);
    }
  };

  const handleLinkGoogle = async () => {
    const supabase = getBrowserClient();
    if (!supabase || !isAuthenticated) {
      showToast("Open account sign-in in the top right to connect Google.");
      return;
    }
    try {
      const { error } = await supabase.auth.linkIdentity({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      });
      if (error) showToast(error.message);
    } catch (err: any) {
      showToast(err?.message || "Google linking is already handled on login.");
    }
  };

  // Data Management: Plain export, AES-256-GCM Encrypted Export, Decrypt & Verify, Resync
  const [clearedSearches, setClearedSearches] = React.useState(false);
  const [vaultPassphrase, setVaultPassphrase] = React.useState("");
  const [decryptPassphrase, setDecryptPassphrase] = React.useState("");
  const [cryptoStatus, setCryptoStatus] = React.useState<string | null>(null);
  const [isSyncingCloud, setIsSyncingCloud] = React.useState(false);
  const encryptedFileInputRef = React.useRef<HTMLInputElement>(null);

  const buildArchivePayload = () => ({
    exportedAt: new Date().toISOString(),
    app: "CIMA Vault",
    user: {
      display_name: user.display_name,
      handle: user.handle,
      email: user.email,
      role: user.role,
      plan: user.subscription.plan,
    },
    settings: user.settings,
    watchlist: library.movies,
    collections: library.collections,
    activity: library.activities,
  });

  const handleExportData = () => {
    try {
      const blob = new Blob([JSON.stringify(buildArchivePayload(), null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "cineaste-vault-export.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast("Vault archive exported as cineaste-vault-export.json");
    } catch {
      showToast("Export failed");
    }
  };

  const handleExportEncryptedVault = async () => {
    setCryptoStatus(null);
    if (vaultPassphrase.length < 6) {
      setCryptoStatus("Enter an encryption passphrase of at least 6 characters.");
      return;
    }
    try {
      const envelope = await encryptVaultBackup(buildArchivePayload(), vaultPassphrase);
      const blob = new Blob([JSON.stringify(envelope, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `cineaste-encrypted-${new Date().toISOString().slice(0, 10)}.cinevault.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setCryptoStatus(
        `AES-256-GCM encrypted backup downloaded cleanly (SHA-256: ${envelope.sha256.slice(0, 14)}…).`
      );
      showToast("Encrypted vault archive exported");
    } catch (err: any) {
      setCryptoStatus(err?.message || "Encryption failed");
    }
  };

  const handleVerifyOrImportEncrypted = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCryptoStatus(null);
    if (decryptPassphrase.length < 6) {
      setCryptoStatus("Enter the passphrase above before selecting a .cinevault.json file.");
      e.target.value = "";
      return;
    }
    try {
      const text = await file.text();
      const result = await decryptVaultBackup(text, decryptPassphrase);
      if (!result.ok) {
        setCryptoStatus(result.error);
        return;
      }
      const importedMovies = Array.isArray(result.data?.watchlist) ? result.data.watchlist : [];
      const importedActs = Array.isArray(result.data?.activity) ? result.data.activity : [];
      if (importedMovies.length > 0) {
        library.batchImportMovies(importedMovies, importedActs);
      }
      setCryptoStatus(
        `Decrypted & SHA-256 ${result.verifiedChecksum ? "verified" : "checked"} cleanly: restored ${importedMovies.length} film(s) into your library.`
      );
      showToast("Encrypted vault restored cleanly");
    } catch {
      setCryptoStatus("Unable to read selected encrypted backup file.");
    } finally {
      e.target.value = "";
    }
  };

  const handleClearSearches = () => {
    try {
      localStorage.removeItem("cinebrain:recent-searches");
      localStorage.removeItem("cineaste_recent_searches");
      setClearedSearches(true);
      showToast("Recent searches cache purged");
      setTimeout(() => setClearedSearches(false), 3000);
    } catch {
      showToast("Unable to clear search cache");
    }
  };

  const handleForceCloudSync = async () => {
    setIsSyncingCloud(true);
    try {
      await retryProfileSetup();
      window.dispatchEvent(new Event("cineaste:library-refresh"));
      showToast("Cloud state & library refreshed cleanly");
    } finally {
      setIsSyncingCloud(false);
    }
  };

  // Danger Zone: Native <dialog> modals per MWG rules
  const resetDialogRef = React.useRef<HTMLDialogElement>(null);
  const deleteDialogRef = React.useRef<HTMLDialogElement>(null);
  const [confirmResetText, setConfirmResetText] = React.useState("");
  const [confirmDeleteText, setConfirmDeleteText] = React.useState("");
  const [dangerBusy, setDangerBusy] = React.useState(false);
  const [dangerError, setDangerError] = React.useState<string | null>(null);

  const openResetModal = () => {
    setDangerError(null);
    setConfirmResetText("");
    resetDialogRef.current?.showModal();
  };

  const openDeleteModal = () => {
    setDangerError(null);
    setConfirmDeleteText("");
    deleteDialogRef.current?.showModal();
  };

  const handleResetLibrary = async () => {
    setDangerError(null);
    if (confirmResetText.trim().toUpperCase() !== "RESET") {
      setDangerError('Type "RESET" to confirm purging your vault.');
      return;
    }
    setDangerBusy(true);
    try {
      const uid = isAuthenticated && user.id && !user.id.startsWith("guest-") ? user.id : null;
      if (isSupabaseConfigured) {
        const res = await fetch("/api/account/vault", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "reset_vault", confirmation: "RESET" }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok && (res.status !== 401 || isAuthenticated)) {
          setDangerError(data.error || "Unable to reset cloud vault.");
          setDangerBusy(false);
          return;
        }
      }
      clearScopedLibraryStorage(uid);
      resetDialogRef.current?.close();
      showToast("All vault movies, collections & logs purged cleanly.");
      setTimeout(() => window.location.reload(), 700);
    } catch {
      setDangerError("Failed to reset vault.");
    } finally {
      setDangerBusy(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDangerError(null);
    if (confirmDeleteText.trim().toUpperCase() !== "DELETE") {
      setDangerError('Type "DELETE" to confirm permanent removal.');
      return;
    }
    setDangerBusy(true);
    try {
      const uid = isAuthenticated && user.id && !user.id.startsWith("guest-") ? user.id : null;
      if (isSupabaseConfigured) {
        const res = await fetch("/api/account/vault", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "delete_account", confirmation: "DELETE" }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok && (res.status !== 401 || isAuthenticated)) {
          setDangerError(data.error || "Account cleanup failed.");
          setDangerBusy(false);
          return;
        }
      }
      clearScopedLibraryStorage(uid);
      resetUserData();
      localStorage.clear();
      deleteDialogRef.current?.close();
      showToast("Vault purged cleanly. Redirecting...");
      setTimeout(() => {
        window.location.href = "/dashboard";
      }, 900);
    } catch {
      setDangerError("Failed to remove account data.");
    } finally {
      setDangerBusy(false);
    }
  };

  const currentTabConfig = SETTINGS_TABS.find((t) => t.id === activeTab) || SETTINGS_TABS[0];
  const activeAccentDef = ACCENT_PALETTE_MAP[user.settings.accent] || ACCENT_PALETTES[0];

  const solidPaletteGroup = ACCENT_PALETTES.filter((p) => p.category === "solid");

  return (
    <AppShell>
      <div className="relative w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 pb-32">
        {/* Soft Ambient Backlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 left-1/3 w-[min(85vw,660px)] h-52 rounded-full bg-primary/[0.06] blur-[110px]"
        />

        {/* Floating Live Confirmation Toast */}
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed top-20 right-6 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-full bg-popover text-popover-foreground text-xs font-semibold shadow-2xl animate-in fade-in slide-in-from-top-2"
          >
            <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Floating Account Capsule Switcher */}
        <div className="relative z-10 flex justify-center pt-6 pb-4">
          <nav
            aria-label="Account Views"
            className="inline-flex items-center rounded-full bg-card/90 p-1 shadow-[0_12px_30px_-14px_rgba(0,0,0,0.85)]"
          >
            {[
              { href: "/profile", label: "My Profile", active: false },
              { href: "/settings", label: "Settings", active: true },
              { href: "/billing", label: "Plans & Billing", active: false },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-full px-4 sm:px-5 py-1.5 text-xs font-semibold transition-all",
                  item.active
                    ? "bg-foreground text-background shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        {/* Projection Booth Header */}
        <header className="relative z-10 pt-4 pb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-primary">
              <span
                className={cn(
                  "w-2 h-2 rounded-full",
                  isAuthenticated ? "bg-primary" : "bg-muted-foreground"
                )}
              />
              {isAuthenticated ? "Projection Booth · Cloud Sync Active" : "Projection Booth · Local Guest Vault"}
            </span>
            <h1 className="font-heading text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-[-0.03em] text-foreground leading-[1.08]">
              Settings Studio
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-xl">
              Calibrate appearance, playback preferences, privacy, security, and encrypted vault backups.
            </p>
          </div>
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-card/80 text-[11px] font-medium text-muted-foreground self-start sm:self-auto shadow-sm">
            <Settings className="w-3.5 h-3.5 text-primary" />
            <span>{activeAccentDef.name}</span>
          </span>
        </header>

        {/* Two-Column Projection Booth: Sticky Left Numbered Index + Open Right Stage */}
        <div className="relative z-10 flex flex-col lg:flex-row items-start gap-8 lg:gap-12">
          <aside className="w-full lg:w-60 shrink-0 lg:sticky lg:top-24">
            <nav
              aria-label="Settings Sections"
              className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible flex-nowrap no-scrollbar pb-2 lg:pb-0"
            >
              {SETTINGS_TABS.map((tab, idx) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                const indexNum = String(idx + 1).padStart(2, "0");
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => handleTabSelect(tab.id)}
                    className={cn(
                      "relative min-h-[44px] px-3.5 py-2.5 rounded-2xl text-xs font-medium whitespace-nowrap inline-flex items-center gap-2.5 border-0 transition-all cursor-pointer shrink-0 lg:w-full text-left overflow-hidden",
                      isActive
                        ? tab.id === "danger"
                          ? "bg-rose-500/15 text-rose-300 font-semibold shadow-[0_10px_28px_-16px_rgba(0,0,0,0.8)]"
                          : "bg-card text-foreground font-semibold shadow-[0_10px_28px_-16px_rgba(0,0,0,0.8)]"
                        : tab.id === "danger"
                          ? "bg-transparent hover:bg-rose-500/10 text-rose-400/85 hover:text-rose-300"
                          : "bg-transparent hover:bg-card/60 text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "hidden lg:block absolute left-0 top-2 bottom-2 w-[3px] rounded-full",
                          tab.id === "danger" ? "bg-rose-500" : "bg-primary"
                        )}
                      />
                    )}
                    <span
                      className={cn(
                        "text-[10px] font-mono tabular-nums shrink-0",
                        isActive
                          ? tab.id === "danger"
                            ? "text-rose-400"
                            : "text-primary"
                          : "text-muted-foreground/65"
                      )}
                    >
                      {indexNum}
                    </span>
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Right Open Stage */}
          <div className="flex-1 min-w-0 w-full space-y-6">
            {/* Active Workspace Section Header */}
            <div className="space-y-1 pb-1">
              <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-primary">
                {String(SETTINGS_TABS.findIndex((t) => t.id === activeTab) + 1).padStart(2, "0")} &middot;{" "}
                {currentTabConfig.label}
              </p>
              <h2 className="font-heading text-2xl sm:text-[26px] font-bold tracking-[-0.02em] text-foreground">
                {currentTabConfig.label}
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                {currentTabConfig.description}
              </p>
            </div>

        {/* ============================================================= */}
        {/* TAB 1: APPEARANCE (3 Themes + 17 Solids/Pink/Brown/Gradients) */}
        {/* ============================================================= */}
        {activeTab === "appearance" && (
          <section className="space-y-8 relative z-10">
            {/* Color Theme */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">
                Surface Mode
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  {
                    id: "dark" as Theme,
                    label: "Cinema Dark",
                    icon: Moon,
                    desc: "Deep gallery charcoal for cinema-first focus",
                    bgClass: "bg-[#0E1013] text-[#F2F4F7]",
                    dotClass: "bg-[#F2F4F7]",
                    previewBar: "bg-[#F2F4F7]/35",
                  },
                  {
                    id: "light" as Theme,
                    label: "Daylight Light",
                    icon: Sun,
                    desc: "Warm editorial paper surface for bright reading",
                    bgClass: "bg-[#F4F4F0] text-[#0E1013]",
                    dotClass: "bg-[#0E1013]/85",
                    previewBar: "bg-[#0E1013]/25",
                  },
                  {
                    id: "system" as Theme,
                    label: "System Auto",
                    icon: Laptop,
                    desc: "Matches your Windows / macOS appearance",
                    bgClass: "bg-gradient-to-r from-[#0E1013] via-[#1D2128] to-[#F4F4F0] text-white",
                    dotClass: "bg-[#0E1013]/80",
                    previewBar: "bg-white/35",
                  },
                ].map((t) => {
                  const Icon = t.icon;
                  const active = theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => handleThemeChange(t.id)}
                      className={cn(
                        "p-4 rounded-3xl text-left border-0 transition-all cursor-pointer flex flex-col gap-3.5",
                        active
                          ? "bg-elevated shadow-md"
                          : "bg-card/65 hover:bg-card"
                      )}
                    >
                      <div className={cn("w-full h-16 rounded-2xl p-3 flex flex-col justify-between", t.bgClass)}>
                        <div className="flex items-center justify-between">
                          <Icon className="w-4 h-4 shrink-0" />
                          <span className={cn("w-2.5 h-2.5 rounded-full", t.dotClass)} />
                        </div>
                        <div className={cn("h-1.5 w-2/3 rounded-full", t.previewBar)} />
                      </div>
                      <div className="space-y-0.5">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-foreground">{t.label}</span>
                          {active && <Check className="w-4 h-4 text-primary stroke-[2.75]" />}
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">{t.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Curated Real-Cinema Accent Palette */}
            <div className="p-5 sm:p-6 rounded-3xl bg-card/75 shadow-[0_14px_34px_-22px_rgba(0,0,0,0.85)] border-0 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-foreground">
                    Interface Accent
                  </h3>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    Monochrome Ivory lets posters lead; switch only if you want a subtle tint.
                  </p>
                </div>
                <span className="text-xs font-semibold px-3.5 py-1.5 rounded-full bg-primary text-primary-foreground self-start sm:self-auto shadow-sm">
                  {activeAccentDef.name}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {solidPaletteGroup.map((col) => {
                  const isSelected = user.settings.accent === col.id;
                  return (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => handleSettingChange("accent", col.id)}
                      className={cn(
                        "flex items-center gap-3 p-3 rounded-2xl text-left border-0 transition-all cursor-pointer group",
                        isSelected ? "bg-secondary" : "bg-secondary/45 hover:bg-secondary/85"
                      )}
                    >
                      <span
                        className="w-7 h-7 rounded-full shrink-0 grid place-items-center shadow"
                        style={{ backgroundColor: col.hex, color: col.fg }}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </span>
                      <div className="min-w-0">
                        <span className="text-xs sm:text-sm font-semibold text-foreground block truncate">
                          {col.name}
                        </span>
                        <span className="text-[11px] text-muted-foreground font-mono">{col.hex}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Layout Density */}
            <div className="p-5 sm:p-6 rounded-3xl bg-card/75 shadow-[0_14px_34px_-22px_rgba(0,0,0,0.85)] border-0 space-y-3.5">
              <div className="space-y-0.5">
                <h3 className="text-base font-bold text-foreground">Interface Layout Density</h3>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Applies comfortable or compact spacing across every view.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    id: "comfortable" as const,
                    label: "Comfortable",
                    desc: "Generous gallery padding & airy typography.",
                  },
                  {
                    id: "compact" as const,
                    label: "Compact Dense",
                    desc: "Tighter vertical gaps to show more films at once.",
                  },
                ].map((d) => {
                  const active = user.settings.density === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => handleSettingChange("density", d.id)}
                      className={cn(
                        "p-4 rounded-2xl text-left border-0 transition cursor-pointer flex items-center justify-between gap-3",
                        active ? "bg-secondary" : "bg-secondary/45 hover:bg-secondary"
                      )}
                    >
                      <div>
                        <p className="text-sm font-semibold text-foreground">{d.label}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{d.desc}</p>
                      </div>
                      {active && (
                        <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground grid place-items-center shrink-0">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* ============================================================= */}
        {/* TAB 2: PREFERENCES (All live-wired across Movie Detail)       */}
        {/* ============================================================= */}
        {activeTab === "preferences" && (
          <section className="space-y-5 relative z-10">
            <div className="p-5 sm:p-6 rounded-3xl bg-card/75 shadow-[0_14px_34px_-22px_rgba(0,0,0,0.85)] flex items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-base font-semibold text-foreground">Autoplay Movie Trailers</p>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Automatically play theatrical trailers when opening Movie Details trailers on desktop.
                </p>
              </div>
              <SwitchToggle
                checked={user.settings.autoplay_trailers}
                label="Toggle trailer autoplay"
                onToggle={() => handleSettingChange("autoplay_trailers", !user.settings.autoplay_trailers)}
              />
            </div>

            <div className="p-5 sm:p-6 rounded-3xl bg-card/75 shadow-[0_14px_34px_-22px_rgba(0,0,0,0.85)] space-y-4">
              <div>
                <p className="text-base font-semibold text-foreground">Preferred Rating Scale</p>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Preferred rating scale for your library ratings and personal notes.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { id: "stars5" as const, label: "5 Stars (★)", desc: "Classic 0.5-step 5-star cinema scale" },
                  { id: "ten" as const, label: "10 Points (8.5/10)", desc: "Decimal precision 0.0 – 10.0 score" },
                  { id: "thumbs" as const, label: "Recommend / Pass", desc: "Binary thumbs-up/down judgment" },
                ].map((r) => {
                  const active = user.settings.rating_system === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => handleSettingChange("rating_system", r.id)}
                      className={cn(
                        "p-4 rounded-2xl text-left border-0 transition cursor-pointer space-y-1",
                        active ? "bg-secondary" : "bg-secondary/45 hover:bg-secondary"
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-foreground">{r.label}</span>
                        {active && <Check className="w-4 h-4 text-primary stroke-[2.75]" />}
                      </div>
                      <p className="text-xs text-muted-foreground">{r.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-5 sm:p-6 rounded-3xl bg-card/75 shadow-[0_14px_34px_-22px_rgba(0,0,0,0.85)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <label htmlFor="pref-streaming-region" className="text-base font-semibold text-foreground block">
                  Primary Streaming Region
                </label>
                <p className="text-xs sm:text-sm text-muted-foreground max-w-xl">
                  Controls the live OTT catalog region shown inside Where to Watch on every film detail page.
                </p>
              </div>
              <select
                id="pref-streaming-region"
                value={user.settings.region}
                onChange={(e) => handleSettingChange("region", e.target.value)}
                className="cineaste-select min-w-[220px]"
              >
                {REGIONS.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="p-5 sm:p-6 rounded-3xl bg-card/75 shadow-[0_14px_34px_-22px_rgba(0,0,0,0.85)] space-y-3">
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-base font-semibold text-foreground">
                    Auto-save recognized movies
                  </p>
                  <p className="text-xs sm:text-sm text-muted-foreground max-w-xl">
                    When sharing links or posts to CIMA from other apps, automatically add high-confidence matches to your Watchlist. Uncertain or multi-title matches always ask for confirmation.
                  </p>
                </div>
                <SwitchToggle
                  checked={autoSaveShared}
                  label="Auto-save recognized movies"
                  onToggle={handleToggleAutoSaveShared}
                />
              </div>
              <p className="text-[11px] text-muted-foreground">
                {isStandalonePwa
                  ? "Running as installed app — share links or recommendations from supported apps directly to CIMA."
                  : "On Android Chrome, install CIMA from the browser menu to register it in your native Share sheet."}
              </p>
            </div>
          </section>
        )}

        {/* ============================================================= */}
        {/* TAB 3: NOTIFICATIONS (DB Prefs + Real Browser Alert API)      */}
        {/* ============================================================= */}
        {activeTab === "notifications" && (
          <section className="space-y-5 relative z-10">
            <div className="p-5 sm:p-6 rounded-3xl bg-card/75 shadow-[0_14px_34px_-22px_rgba(0,0,0,0.85)] flex items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-base font-semibold text-foreground">Email Cinema Digest</p>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Weekly theatrical openings and screening digest preferences synced to your profile.
                </p>
              </div>
              <SwitchToggle
                checked={user.settings.email_notifications}
                label="Toggle email notifications"
                onToggle={() => handleSettingChange("email_notifications", !user.settings.email_notifications)}
              />
            </div>

            <div className="p-5 sm:p-6 rounded-3xl bg-card/75 shadow-[0_14px_34px_-22px_rgba(0,0,0,0.85)] flex items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-base font-semibold text-foreground">Watchlist Screening Alerts</p>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Remind me about upcoming scheduled screenings &amp; streaming availability.
                </p>
              </div>
              <SwitchToggle
                checked={user.settings.push_notifications}
                label="Toggle push notifications"
                onToggle={() => handleSettingChange("push_notifications", !user.settings.push_notifications)}
              />
            </div>

            <div className="p-5 sm:p-6 rounded-3xl bg-card/75 shadow-[0_14px_34px_-22px_rgba(0,0,0,0.85)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-base font-semibold text-foreground">Browser Notification Permission</p>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Current browser status:{" "}
                  <span className="font-mono text-primary font-semibold">{notifPermission}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={handleTestBrowserNotification}
                className="h-10 px-5 rounded-full bg-primary text-primary-foreground text-xs sm:text-sm font-semibold hover:brightness-110 transition cursor-pointer shrink-0"
              >
                Request &amp; Test Desktop Alert
              </button>
            </div>
          </section>
        )}

        {/* ============================================================= */}
        {/* TAB 4: PRIVACY                                                */}
        {/* ============================================================= */}
        {activeTab === "privacy" && (
          <section className="space-y-5 relative z-10">
            <div className="p-5 sm:p-6 rounded-3xl bg-card/75 shadow-[0_14px_34px_-22px_rgba(0,0,0,0.85)] space-y-4">
              <div>
                <p className="text-base font-semibold text-foreground">Profile Visibility</p>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Choose who can view your profile and curated film activity.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { id: "public" as const, label: "Public", desc: "Visible across public CIMA collections" },
                  { id: "friends" as const, label: "Friends Only", desc: "Visible only to approved connections" },
                  { id: "private" as const, label: "Private Vault", desc: "Strictly private personal archive" },
                ].map((v) => {
                  const active = user.settings.profile_visibility === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => handleSettingChange("profile_visibility", v.id)}
                      className={cn(
                        "p-4 rounded-2xl text-left border-0 transition cursor-pointer space-y-1",
                        active ? "bg-secondary" : "bg-secondary/45 hover:bg-secondary"
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-foreground">{v.label}</span>
                        {active && <Check className="w-4 h-4 text-primary stroke-[2.75]" />}
                      </div>
                      <p className="text-xs text-muted-foreground">{v.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-5 sm:p-6 rounded-3xl bg-card/75 shadow-[0_14px_34px_-22px_rgba(0,0,0,0.85)] flex items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-base font-semibold text-foreground">Public Activity Feed</p>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Allow screening diary updates to appear in public activity streams.
                </p>
              </div>
              <SwitchToggle
                checked={user.settings.show_activity}
                label="Toggle activity visibility"
                onToggle={() => handleSettingChange("show_activity", !user.settings.show_activity)}
              />
            </div>

            <div className="p-5 sm:p-6 rounded-3xl bg-card/75 shadow-[0_14px_34px_-22px_rgba(0,0,0,0.85)] flex items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-base font-semibold text-foreground">Shareable Watchlist</p>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Allow visitors with access to inspect your queued Watchlist.
                </p>
              </div>
              <SwitchToggle
                checked={user.settings.show_watchlist}
                label="Toggle shareable watchlist"
                onToggle={() => handleSettingChange("show_watchlist", !user.settings.show_watchlist)}
              />
            </div>
          </section>
        )}

        {/* ============================================================= */}
        {/* TAB 5: SECURITY & ACCOUNT PROTECTION                          */}
        {/* ============================================================= */}
        {activeTab === "security" && (
          <section className="space-y-6 relative z-10">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Account Identity & Providers */}
              <div className="p-5 sm:p-6 rounded-3xl bg-card/75 shadow-[0_14px_34px_-22px_rgba(0,0,0,0.85)] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-primary" />
                    Auth Identity Status
                  </span>
                  <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-primary/15 text-primary font-semibold">
                    {isAuthenticated ? "Supabase Verified" : "Guest Local"}
                  </span>
                </div>
                <p className="text-xs font-mono text-foreground/90 break-all">
                  {user.email || "No account email signed in"}
                </p>
                {authDetails && (
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>Providers: {authDetails.providers.join(", ") || "email"}</p>
                    {authDetails.lastSignIn && (
                      <p>Last sign-in: {new Date(authDetails.lastSignIn).toLocaleString()}</p>
                    )}
                  </div>
                )}
              </div>

              {/* Membership & Billing Card */}
              <div className="p-5 sm:p-6 rounded-3xl bg-card/75 shadow-[0_14px_34px_-22px_rgba(0,0,0,0.85)] space-y-3 flex flex-col justify-between">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-primary" />
                      Membership &amp; Billing
                    </span>
                    <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-primary/15 text-primary font-semibold uppercase">
                      {user.subscription.plan}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    View plan tiers, compare features, and manage your payment method.
                  </p>
                </div>
                <Link
                  href="/billing"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                >
                  <span>Open Plans &amp; Billing</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Real Password Update + Reset Email (Authenticated accounts only) */}
            {!isAuthenticated ? (
              <div className="p-5 sm:p-6 rounded-3xl bg-card/75 shadow-[0_14px_34px_-22px_rgba(0,0,0,0.85)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 max-w-xl">
                  <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                    <Lock className="w-4 h-4 text-primary" />
                    <span>Account Security &amp; Sessions</span>
                  </h3>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    You&apos;re using Local Guest Mode. Sign in with Email or Google to manage your password, active sessions, and payment authorization.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openAuthModal("signin")}
                  className="h-10 px-5 rounded-full bg-primary text-primary-foreground text-xs sm:text-sm font-semibold hover:brightness-110 transition cursor-pointer shrink-0"
                >
                  Sign In
                </button>
              </div>
            ) : (
            <>
            <form
              onSubmit={handlePasswordChangeSubmit}
              className="p-5 sm:p-6 rounded-3xl bg-card/75 shadow-[0_14px_34px_-22px_rgba(0,0,0,0.85)] space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-primary" />
                    <span>Update Account Password</span>
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Updates credentials directly in Supabase Auth (minimum 8 characters).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSendPasswordReset}
                  className="text-xs font-semibold text-primary hover:underline cursor-pointer self-start sm:self-auto"
                >
                  Send Recovery Email Instead
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label htmlFor="sec-new-pw" className="text-xs font-medium text-muted-foreground block">
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      id="sec-new-pw"
                      name="new_password"
                      type={showNewPassword ? "text" : "password"}
                      autoComplete="new-password"
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="w-full h-11 rounded-2xl bg-elevated border-0 px-3.5 pr-16 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/40"
                    />
                    <button
                      type="button"
                      aria-pressed={showNewPassword}
                      onClick={() => setShowNewPassword((p) => !p)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-muted-foreground hover:text-foreground px-2 py-1 cursor-pointer"
                    >
                      {showNewPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="sec-confirm-pw" className="text-xs font-medium text-muted-foreground block">
                    Confirm New Password
                  </label>
                  <input
                    id="sec-confirm-pw"
                    name="confirm_password"
                    type={showNewPassword ? "text" : "password"}
                    autoComplete="new-password"
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat new password"
                    className="w-full h-11 rounded-2xl bg-elevated border-0 px-3.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>
              </div>

              {passwordStatus && (
                <p
                  role="status"
                  className={cn(
                    "text-xs font-medium",
                    passwordStatus.ok ? "text-primary" : "text-rose-400"
                  )}
                >
                  {passwordStatus.text}
                </p>
              )}

              <button
                type="submit"
                disabled={isUpdatingPassword}
                className="h-10 px-5 rounded-full bg-primary text-primary-foreground text-xs sm:text-sm font-semibold hover:brightness-110 transition cursor-pointer disabled:opacity-50"
              >
                {isUpdatingPassword ? "Updating..." : "Save New Password"}
              </button>
            </form>

            {/* Session Controls */}
            <div className="p-5 sm:p-6 rounded-3xl bg-card/75 shadow-[0_14px_34px_-22px_rgba(0,0,0,0.85)] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-base font-semibold text-foreground">Active Auth Session &amp; Devices</p>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    Verify live Supabase JWT expiry or sign out all other active devices.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const supabase = getBrowserClient();
                      if (!supabase || !isSupabaseConfigured || !isAuthenticated) {
                        setActiveSessionNotice("Local guest vault — no remote Supabase Auth session active.");
                        return;
                      }
                      const { data: { session }, error } = await supabase.auth.getSession();
                      if (error || !session) {
                        setActiveSessionNotice("Session missing or expired. Sign in again.");
                      } else {
                        const exp = session.expires_at
                          ? new Date(session.expires_at * 1000).toLocaleString()
                          : "Unknown";
                        setActiveSessionNotice(`Verified JWT session active (expires: ${exp}).`);
                      }
                    }}
                    className="h-10 px-4 rounded-full bg-secondary hover:bg-accent text-xs font-semibold text-foreground cursor-pointer transition"
                  >
                    Check Session
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOutOthers}
                    className="h-10 px-4 rounded-full bg-secondary hover:bg-rose-500/20 hover:text-rose-300 text-xs font-semibold text-foreground cursor-pointer transition inline-flex items-center gap-1.5"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out Other Devices</span>
                  </button>
                </div>
              </div>
              {activeSessionNotice && (
                <div className="p-3.5 rounded-2xl bg-elevated text-xs text-foreground flex items-center justify-between gap-3">
                  <span>{activeSessionNotice}</span>
                  <button
                    type="button"
                    aria-label="Close session notice"
                    onClick={() => setActiveSessionNotice(null)}
                    className="text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
            </>
            )}
          </section>
        )}

        {/* ============================================================= */}
        {/* TAB 6: LANGUAGE & ACCESSIBILITY                               */}
        {/* ============================================================= */}
        {activeTab === "language" && (
          <section className="space-y-5 relative z-10">
            <div className="p-5 sm:p-6 rounded-3xl bg-card/75 shadow-[0_14px_34px_-22px_rgba(0,0,0,0.85)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <label htmlFor="pref-interface-lang" className="text-base font-semibold text-foreground block">
                  Interface Language
                </label>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Choose the display language saved to your CIMA preferences.
                </p>
              </div>
              <select
                id="pref-interface-lang"
                value={user.settings.language}
                onChange={(e) => handleSettingChange("language", e.target.value)}
                className="cineaste-select min-w-[220px]"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="p-5 sm:p-6 rounded-3xl bg-card/75 shadow-[0_14px_34px_-22px_rgba(0,0,0,0.85)] flex items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-base font-semibold text-foreground">Reduce Motion</p>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Minimize animations and smooth scroll transitions across the app.
                </p>
              </div>
              <SwitchToggle
                checked={user.settings.reduce_motion}
                label="Toggle reduce motion"
                onToggle={() => handleSettingChange("reduce_motion", !user.settings.reduce_motion)}
              />
            </div>

            <div className="p-5 sm:p-6 rounded-3xl bg-card/75 shadow-[0_14px_34px_-22px_rgba(0,0,0,0.85)] flex items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-base font-semibold text-foreground">High Contrast Text</p>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Increase text legibility and separation between surfaces.
                </p>
              </div>
              <SwitchToggle
                checked={user.settings.high_contrast}
                label="Toggle high contrast"
                onToggle={() => handleSettingChange("high_contrast", !user.settings.high_contrast)}
              />
            </div>
          </section>
        )}

        {/* ============================================================= */}
        {/* TAB 7: CONNECTED ACCOUNTS & LIVE GATEWAY PING                 */}
        {/* ============================================================= */}
        {activeTab === "accounts" && (
          <section className="grid grid-cols-1 md:grid-cols-3 gap-5 relative z-10">
            <div className="p-5 sm:p-6 rounded-3xl bg-card/75 shadow-[0_14px_34px_-22px_rgba(0,0,0,0.85)] flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-base font-bold text-foreground">Google OAuth</p>
                  <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-primary/15 text-primary font-semibold">
                    {authDetails?.providers.includes("google") ? "Connected" : isAuthenticated ? "Linkable" : "Available"}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Single sign-on via Google identity provider with cross-device cloud sync.
                </p>
              </div>
              <button
                type="button"
                onClick={handleLinkGoogle}
                className="h-10 px-4 rounded-full bg-secondary hover:bg-accent text-xs font-semibold text-foreground self-start cursor-pointer transition"
              >
                {authDetails?.providers.includes("google") ? "Google Linked" : "Connect Google"}
              </button>
            </div>

            <div className="p-5 sm:p-6 rounded-3xl bg-card/75 shadow-[0_14px_34px_-22px_rgba(0,0,0,0.85)] flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-base font-bold text-foreground">TMDB API Gateway</p>
                  <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-primary/15 text-primary font-semibold">
                    Live Check
                  </span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {tmdbPingResult || "Verify live latency & catalog availability against /api/tmdb."}
                </p>
              </div>
              <button
                type="button"
                disabled={isPingingTmdb}
                onClick={handlePingTmdb}
                className="h-10 px-4 rounded-full bg-secondary hover:bg-accent text-xs font-semibold text-foreground self-start cursor-pointer transition inline-flex items-center gap-1.5"
              >
                <Activity className="w-3.5 h-3.5 text-primary" />
                <span>{isPingingTmdb ? "Pinging..." : "Ping TMDB Gateway"}</span>
              </button>
            </div>

            <div className="p-5 sm:p-6 rounded-3xl bg-card/75 shadow-[0_14px_34px_-22px_rgba(0,0,0,0.85)] flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-base font-bold text-foreground">Letterboxd &amp; IMDb</p>
                  <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-secondary text-muted-foreground font-semibold">
                    CSV Ready
                  </span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Import Letterboxd &amp; IMDb watchlists, ratings, and diary CSV archives seamlessly.
                </p>
              </div>
              <Link
                href="/import"
                className="h-10 px-4 rounded-full bg-secondary hover:bg-accent text-xs font-semibold text-foreground self-start inline-flex items-center gap-1.5 transition"
              >
                <span>Open CSV Importer</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          </section>
        )}

        {/* ============================================================= */}
        {/* TAB 8: DATA MANAGEMENT + AES-256-GCM VAULT ENCRYPTION         */}
        {/* ============================================================= */}
        {activeTab === "data" && (
          <section className="space-y-6 relative z-10">
            {/* Real WebCrypto AES-256-GCM Encrypted Backup Studio */}
            <div className="p-5 sm:p-6 rounded-3xl bg-card/75 shadow-[0_14px_34px_-22px_rgba(0,0,0,0.85)] space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-1">
                  <h3 className="text-base sm:text-lg font-bold text-foreground flex items-center gap-2">
                    <FileKey2 className="w-5 h-5 text-primary" />
                    <span>Zero-Knowledge AES-256-GCM Vault Encryption</span>
                  </h3>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    Encrypt your entire film archive locally with PBKDF2-SHA256 (120k rounds) + AES-256-GCM before downloading. Your passphrase never leaves your browser.
                  </p>
                </div>
                <span className="text-[11px] font-mono px-3 py-1 rounded-full bg-primary/15 text-primary font-semibold whitespace-nowrap shrink-0 self-start sm:self-auto">
                  WebCrypto AES-256-GCM
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-3 p-4 rounded-2xl bg-elevated/70">
                  <label htmlFor="enc-passphrase" className="text-xs font-semibold text-foreground block">
                    Export Encrypted .cinevault.json Backup
                  </label>
                  <input
                    id="enc-passphrase"
                    type="password"
                    value={vaultPassphrase}
                    onChange={(e) => setVaultPassphrase(e.target.value)}
                    placeholder="Passphrase (min 6 chars)"
                    className="w-full h-10 rounded-xl bg-card border-0 px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/40"
                  />
                  <button
                    type="button"
                    onClick={handleExportEncryptedVault}
                    className="h-10 px-4 rounded-full bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center gap-2 hover:brightness-110 cursor-pointer transition"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Encrypt &amp; Download Vault</span>
                  </button>
                </div>

                <div className="space-y-3 p-4 rounded-2xl bg-elevated/70">
                  <label htmlFor="dec-passphrase" className="text-xs font-semibold text-foreground block">
                    Decrypt &amp; Restore Encrypted Backup
                  </label>
                  <input
                    id="dec-passphrase"
                    type="password"
                    value={decryptPassphrase}
                    onChange={(e) => setDecryptPassphrase(e.target.value)}
                    placeholder="Enter backup passphrase"
                    className="w-full h-10 rounded-xl bg-card border-0 px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/40"
                  />
                  <input
                    ref={encryptedFileInputRef}
                    type="file"
                    accept=".json"
                    onChange={handleVerifyOrImportEncrypted}
                    className="sr-only"
                  />
                  <button
                    type="button"
                    onClick={() => encryptedFileInputRef.current?.click()}
                    className="h-10 px-4 rounded-full bg-secondary hover:bg-accent text-foreground text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition"
                  >
                    <Upload className="w-3.5 h-3.5 text-primary" />
                    <span>Choose &amp; Decrypt Backup</span>
                  </button>
                </div>
              </div>

              {cryptoStatus && (
                <p role="status" className="text-xs font-medium text-primary">
                  {cryptoStatus}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="p-5 sm:p-6 rounded-3xl bg-card/75 shadow-[0_14px_34px_-22px_rgba(0,0,0,0.85)] flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="text-base font-bold text-foreground flex items-center gap-2">
                    <Download className="w-4 h-4 text-primary" />
                    Plain JSON Export
                  </p>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    Standard unencrypted JSON copy of your watchlist, watched dates, ratings &amp; collections.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExportData}
                  className="h-10 px-5 rounded-full bg-secondary hover:bg-accent text-foreground text-xs font-semibold self-start cursor-pointer transition"
                >
                  Download cineaste-vault-export.json
                </button>
              </div>

              <div className="p-5 sm:p-6 rounded-3xl bg-card/75 shadow-[0_14px_34px_-22px_rgba(0,0,0,0.85)] flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="text-base font-bold text-foreground flex items-center gap-2">
                    <Trash2 className="w-4 h-4 text-foreground" />
                    Clear Search Cache &amp; Force Sync
                  </p>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    Purge local recent search chips or re-fetch cloud collections &amp; profile preferences.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleClearSearches}
                    className="h-10 px-4 rounded-full bg-secondary hover:bg-accent text-xs font-semibold text-foreground cursor-pointer transition"
                  >
                    {clearedSearches ? "Searches Purged" : "Purge Recent Searches"}
                  </button>
                  <button
                    type="button"
                    disabled={isSyncingCloud}
                    onClick={handleForceCloudSync}
                    className="h-10 px-4 rounded-full bg-primary/15 text-primary hover:bg-primary hover:text-primary-foreground text-xs font-semibold cursor-pointer transition inline-flex items-center gap-1.5"
                  >
                    <RefreshCw className={cn("w-3.5 h-3.5", isSyncingCloud && "animate-spin")} />
                    <span>Resync Cloud Now</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="p-5 rounded-3xl bg-card/65 shadow-[0_14px_34px_-22px_rgba(0,0,0,0.85)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm">
              <div className="flex items-center gap-2.5">
                <HardDrive className="w-4 h-4 text-primary" />
                <span className="font-medium text-foreground tabular-nums">
                  Archive Totals: {library.movies.length} Films &bull; {library.collections.length} Collections &bull; {library.activities.length} Events
                </span>
              </div>
              <span className="font-mono text-xs text-primary bg-primary/15 px-3 py-1 rounded-full self-start sm:self-auto">
                Engine: {isAuthenticated ? "Supabase + UID Cache" : "Guest Scoped Cache"}
              </span>
            </div>
          </section>
        )}

        {/* ============================================================= */}
        {/* TAB 9: DANGER ZONE                                            */}
        {/* ============================================================= */}
        {activeTab === "danger" && (
          <section className="space-y-5 relative z-10">
            <div className="p-5 sm:p-6 rounded-3xl bg-rose-500/[0.07] space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-base font-bold text-foreground">Reset Cinema Vault Data</p>
                  <p className="text-xs sm:text-sm text-muted-foreground max-w-xl">
                    {isAuthenticated
                      ? "Permanently deletes all movies, watched dates, ratings, collections & activity logs from your local cache and cloud account while keeping your login."
                      : "Clears your locally saved movies, ratings, collections, and activity history in this browser."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openResetModal}
                  className="h-10 px-5 rounded-full bg-rose-500/20 text-rose-400 hover:bg-rose-500 hover:text-white text-xs sm:text-sm font-semibold transition cursor-pointer shrink-0"
                >
                  Reset Vault
                </button>
              </div>

              {isAuthenticated ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-base font-bold text-foreground">Delete Account &amp; Profile</p>
                    <p className="text-xs sm:text-sm text-muted-foreground max-w-xl">
                      Permanently deletes your profile, preferences, and vault records, signs you out, and clears local caches.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openDeleteModal}
                    className="h-10 px-5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-semibold transition cursor-pointer shrink-0"
                  >
                    Delete Account
                  </button>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-foreground">Cloud Account Deletion</p>
                    <p className="text-xs sm:text-sm text-muted-foreground max-w-xl">
                      You&apos;re browsing in Local Guest Mode without a cloud account. Sign in if you need to delete an existing CIMA account.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openAuthModal("signin")}
                    className="h-9 px-4 rounded-full bg-secondary hover:bg-accent text-foreground text-xs font-semibold transition cursor-pointer shrink-0"
                  >
                    Sign In
                  </button>
                </div>
              )}
            </div>
          </section>
        )}
          </div>
        </div>

        {/* NATIVE <dialog>: Reset Vault Confirmation */}
        <dialog
          ref={resetDialogRef}
          aria-labelledby="reset-dialog-title"
          className="m-auto w-[min(92vw,440px)] rounded-3xl bg-popover text-popover-foreground p-6 sm:p-7 shadow-2xl border-0 backdrop:bg-black/75 backdrop:backdrop-blur-md"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 text-rose-400">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h2 id="reset-dialog-title" className="font-heading text-lg font-bold text-foreground">
                Reset Cinema Vault Data?
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              This clears every film, rating, collection, and timeline record in your browser AND Supabase database. Type <strong className="text-foreground">RESET</strong> below to confirm.
            </p>
            <input
              type="text"
              autoFocus
              value={confirmResetText}
              onChange={(e) => setConfirmResetText(e.target.value)}
              placeholder='Type "RESET"'
              className="w-full h-11 rounded-2xl bg-elevated border-0 px-3.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-rose-500/50"
            />
            {dangerError && <p className="text-xs text-rose-400">{dangerError}</p>}
            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => resetDialogRef.current?.close()}
                className="h-10 px-4 rounded-full bg-secondary text-foreground text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={dangerBusy}
                onClick={handleResetLibrary}
                className="h-10 px-5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {dangerBusy ? "Resetting..." : "Confirm Reset"}
              </button>
            </div>
          </div>
        </dialog>

        {/* NATIVE <dialog>: Delete Account Confirmation */}
        <dialog
          ref={deleteDialogRef}
          aria-labelledby="delete-dialog-title"
          className="m-auto w-[min(92vw,440px)] rounded-3xl bg-popover text-popover-foreground p-6 sm:p-7 shadow-2xl border-0 backdrop:bg-black/75 backdrop:backdrop-blur-md"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 text-rose-400">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h2 id="delete-dialog-title" className="font-heading text-lg font-bold text-foreground">
                Delete Account &amp; Vault?
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Permanently removes your vault tables, profile, preferences, and signs out your session. Type <strong className="text-foreground">DELETE</strong> below to proceed.
            </p>
            <input
              type="text"
              autoFocus
              value={confirmDeleteText}
              onChange={(e) => setConfirmDeleteText(e.target.value)}
              placeholder='Type "DELETE"'
              className="w-full h-11 rounded-2xl bg-elevated border-0 px-3.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-rose-500/50"
            />
            {dangerError && <p className="text-xs text-rose-400">{dangerError}</p>}
            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => deleteDialogRef.current?.close()}
                className="h-10 px-4 rounded-full bg-secondary text-foreground text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={dangerBusy}
                onClick={handleDeleteAccount}
                className="h-10 px-5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {dangerBusy ? "Removing..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </dialog>
      </div>
    </AppShell>
  );
}

export default function SettingsPage() {
  return (
    <React.Suspense
      fallback={
        <AppShell>
          <div className="w-full max-w-6xl mx-auto py-16 text-center text-xs text-muted-foreground">
            Loading CIMA settings studio...
          </div>
        </AppShell>
      }
    >
      <SettingsContent />
    </React.Suspense>
  );
}
