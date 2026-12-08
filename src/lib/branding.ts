export interface BrandingConfig {
  logoUrl: string | null;
  sidebarColor: string;
  backgroundColor: string;
  accentColor: string;
}

export function readBranding(formData: FormData): BrandingConfig | null {
  const logoRaw = String(formData.get("logoUrl") || "").trim();
  const sidebarColor = String(formData.get("sidebarColor") || "");
  const backgroundColor = String(formData.get("backgroundColor") || "");
  const accentColor = String(formData.get("accentColor") || "");

  if (
    (logoRaw &&
      (logoRaw.length > 500 ||
        (!logoRaw.startsWith("/") && !logoRaw.startsWith("https://")) ||
        logoRaw.startsWith("//"))) ||
    !/^#[0-9a-fA-F]{6}$/.test(sidebarColor) ||
    !/^#[0-9a-fA-F]{6}$/.test(backgroundColor) ||
    !/^#[0-9a-fA-F]{6}$/.test(accentColor)
  ) {
    return null;
  }

  return {
    logoUrl: logoRaw || null,
    sidebarColor,
    backgroundColor,
    accentColor,
  };
}
