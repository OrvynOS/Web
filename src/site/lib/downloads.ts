import "server-only";
import type { Os } from "@/site/components/OsIcon";

/**
 * Download links for the apps, from the latest GitHub releases of OrvynOS/Desktop (Vyn for
 * Windows, macOS and Linux) and OrvynOS/Mobile (Android APK). Checked once an hour. If a release
 * or one of its files isn't there yet, the link falls back to that repository's releases page.
 */
const GITHUB = "https://github.com/OrvynOS";
const DESKTOP = "Desktop";
const MOBILE = "Mobile";

export interface Download {
  os: Os | "iphone";
  name: string;
  /** What you get, e.g. "Installer (.exe)". */
  detail: string;
  /** Direct file link, the releases page, or null while it isn't available. */
  href: string | null;
  size: string | null;
  version: string | null;
}

interface Asset {
  name: string;
  size: number;
  browser_download_url: string;
}
interface Release {
  tag_name: string;
  assets: Asset[];
}

async function latest(repo: string): Promise<Release | null> {
  try {
    const res = await fetch(`https://api.github.com/repos/OrvynOS/${repo}/releases/latest`, {
      headers: { accept: "application/vnd.github+json" },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(5_000),
    });
    return res.ok ? ((await res.json()) as Release) : null;
  } catch {
    return null;
  }
}

const mb = (bytes: number) => `${Math.round(bytes / 1e6)} MB`;

function pick(release: Release | null, repo: string, test: RegExp): Pick<Download, "href" | "size" | "version"> {
  const asset = release?.assets.find((a) => test.test(a.name));
  if (asset) return { href: asset.browser_download_url, size: mb(asset.size), version: release!.tag_name };
  return { href: `${GITHUB}/${repo}/releases/latest`, size: null, version: release?.tag_name ?? null };
}

export async function downloads(): Promise<Download[]> {
  const [desktop, mobile] = await Promise.all([latest(DESKTOP), latest(MOBILE)]);
  return [
    { os: "windows", name: "Windows", detail: "Installer (.exe)", ...pick(desktop, DESKTOP, /\.exe$/i) },
    { os: "apple", name: "macOS", detail: "Apple silicon (.dmg)", ...pick(desktop, DESKTOP, /\.dmg$/i) },
    { os: "linux", name: "Linux", detail: "AppImage", ...pick(desktop, DESKTOP, /\.AppImage$/i) },
    // most phones (arm64) get the smaller APK; the full one (every phone type) if it isn't there
    { os: "android", name: "Android", detail: "APK", ...(mobile?.assets.some((a) => /-arm64\.apk$/i.test(a.name)) ? pick(mobile, MOBILE, /-arm64\.apk$/i) : pick(mobile, MOBILE, /\.apk$/i)) },
    { os: "iphone", name: "iPhone", detail: "Coming to the App Store", href: null, size: null, version: null },
  ];
}

/** Linux's .deb, shown as a second link under the AppImage. */
export async function linuxDeb(): Promise<string | null> {
  const desktop = await latest(DESKTOP);
  return desktop?.assets.find((a) => /\.deb$/i.test(a.name))?.browser_download_url ?? null;
}
