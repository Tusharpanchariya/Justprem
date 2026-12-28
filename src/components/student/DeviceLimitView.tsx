"use client";

import { TEAM_EMAIL } from "@/lib/teamEmail";
import { useState } from "react";
import { Laptop, Smartphone, Tablet, ShieldAlert, LogOut, CheckCircle2 } from "lucide-react";
import { studentApiFetch } from "@/lib/student/clientDataCache";

export type DeviceSessionItem = {
  id: string;
  deviceName: string;
  deviceType: "desktop" | "mobile" | "tablet" | "unknown";
  browser: string;
  operatingSystem: string;
  locationHint: string;
  lastActiveAt: string;
  createdAt: string;
  revokedAt: string | null;
  status: "active" | "revoked" | "expired";
  isCurrentDevice: boolean;
};

export function DeviceLimitView({
  initialDevices,
  maxDevices = null,
  loading = false,
  nextPath = "/student",
  onDevicesChange,
  onUnlocked,
}: {
  initialDevices: DeviceSessionItem[];
  maxDevices?: number | null;
  loading?: boolean;
  nextPath?: string;
  onDevicesChange?: (nextDevices: DeviceSessionItem[]) => void;
  onUnlocked?: () => void;
}) {
  const [localDevices, setLocalDevices] = useState<DeviceSessionItem[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  const devices = onDevicesChange ? initialDevices : (localDevices ?? initialDevices);
  const updateDevices = (next: DeviceSessionItem[]) => {
    if (onDevicesChange) onDevicesChange(next);
    else setLocalDevices(next);
  };

  const activeDevices = devices.filter((d) => d.status === "active");
  const overLimit = maxDevices !== null && activeDevices.length >= maxDevices;

  const revokeOne = async (deviceSessionId: string) => {
    setError("");
    setStatusMessage("");
    setBusyId(deviceSessionId);
    try {
      const res = await studentApiFetch("/api/student/devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "revoke_one", deviceSessionId }),
      });
      const data = (await res.json()) as { error?: string; devices?: DeviceSessionItem[] };
      if (!res.ok) {
        setError(data.error || "Could not sign out that device.");
        return;
      }
      if (data.devices) updateDevices(data.devices);
      setStatusMessage("Device signed out. Click Continue on This Device below.");
    } catch {
      setError("Network error while signing out device.");
    } finally {
      setBusyId(null);
    }
  };

  const revokeOthersAndActivate = async () => {
    setError("");
    setBusyId("others");
    try {
      const res = await studentApiFetch("/api/student/devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "revoke_others" }),
      });
      const data = (await res.json()) as { error?: string; currentDeviceAllowed?: boolean };
      if (!res.ok || !data.currentDeviceAllowed) {
        setError(data.error || "Unable to activate this device.");
        return;
      }
      if (onUnlocked) onUnlocked();
      else window.location.href = nextPath;
    } catch {
      setError("Unable to reach server.");
    } finally {
      setBusyId(null);
    }
  };

  const activateCurrent = async () => {
    setError("");
    setBusyId("activate");
    try {
      const res = await studentApiFetch("/api/student/devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "activate_current" }),
      });
      const data = (await res.json()) as {
        error?: string;
        currentDeviceAllowed?: boolean;
        devices?: DeviceSessionItem[];
      };
      if (data.devices) updateDevices(data.devices);
      if (!res.ok || !data.currentDeviceAllowed) {
        setError(data.error || "Sign out one active device first.");
        return;
      }
      if (onUnlocked) onUnlocked();
      else window.location.href = nextPath;
    } catch {
      setError("Unable to verify device slot.");
    } finally {
      setBusyId(null);
    }
  };

  const iconForType = (t: DeviceSessionItem["deviceType"]) => {
    if (t === "mobile") return Smartphone;
    if (t === "tablet") return Tablet;
    return Laptop;
  };

  return (
    <div className="jp-surface mx-auto max-w-2xl p-6 md:p-8">
      <div className="flex items-start gap-3.5 border-b border-[var(--jp-border)] pb-5">
        <div className="rounded-full bg-[var(--jp-copper)]/15 p-2.5 text-[var(--jp-copper-ink)]">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <div>
          <p className="jp-page-eyebrow">
            Your devices
          </p>
          <h2 className="mt-1 font-serif text-2xl text-[var(--jp-ink)]">Please choose a device to sign out</h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--jp-muted)]">
            This login is already in use on two devices. Sign out on one of them, or write to us at{" "}
            <a className="underline" href={`mailto:${TEAM_EMAIL}`}>{TEAM_EMAIL}</a> and we will help you.
          </p>
        </div>
      </div>

      {error && (
        <p role="alert" className="jp-banner jp-banner--danger mt-4 text-xs">{error}</p>
      )}
      {statusMessage && (
        <p role="status" className="jp-banner jp-banner--success mt-4 flex items-center gap-2 text-xs">
          <CheckCircle2 className="h-4 w-4 text-[var(--jp-accent-ink)]" />
          {statusMessage}
        </p>
      )}

      <div className="mt-6 divide-y divide-[var(--jp-border)] rounded-lg border border-[var(--jp-border)] bg-[var(--jp-surface-soft)]/45">
        {loading && activeDevices.length === 0 ? (
          <p className="p-4 text-xs text-[var(--jp-muted)]">Checking active device sessions…</p>
        ) : activeDevices.length === 0 ? (
          <p className="p-4 text-xs text-[var(--jp-muted)]">
            No conflicting active devices remain. Click Continue on This Device below.
          </p>
        ) : (
          activeDevices.map((device) => {
            const Icon = iconForType(device.deviceType);
            return (
              <div
                key={device.id}
                className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3">
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[var(--jp-accent-ink)]" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--jp-ink)]">{device.deviceName}</p>
                    <p className="text-xs text-[var(--jp-muted)]">
                      {device.browser} · {device.operatingSystem} · {device.locationHint}
                    </p>
                    <p className="mt-1 text-xs text-[var(--jp-muted)]">
                      Last active: {new Date(device.lastActiveAt).toLocaleString()}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() => void revokeOne(device.id)}
                  className="jp-button jp-button--copper jp-button--sm w-full shrink-0 sm:w-auto"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  {busyId === device.id ? "Signing out..." : "Sign Out Device"}
                </button>
              </div>
            );
          })
        )}
      </div>

      <div className="mt-6 flex flex-col gap-3 border-t border-[var(--jp-border)] pt-5 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          disabled={busyId !== null || loading}
          onClick={() => void revokeOthersAndActivate()}
          className="jp-button jp-button--secondary w-full sm:w-auto"
        >
          {busyId === "others" ? "Signing out others..." : "Sign Out All Other Devices"}
        </button>

        <button
          type="button"
          disabled={busyId !== null || loading || overLimit}
          onClick={() => void activateCurrent()}
          className="jp-button jp-button--primary w-full sm:w-auto"
        >
          {busyId === "activate" ? "Activating..." : "Continue on This Device"}
        </button>
      </div>
    </div>
  );
}
