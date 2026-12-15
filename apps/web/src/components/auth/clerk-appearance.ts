import type { SignIn } from "@clerk/nextjs";
import type { ComponentProps } from "react";

export const spenzaAuthAppearance = {
  variables: {
    colorPrimary: "var(--primary)",
    colorPrimaryForeground: "var(--primary-foreground)",
    colorBackground: "var(--card)",
    colorForeground: "var(--foreground)",
    colorMutedForeground: "var(--muted-foreground)",
    colorInput: "var(--card)",
    colorInputForeground: "var(--foreground)",
    colorNeutral: "var(--foreground)",
    colorDanger: "var(--destructive)",
    borderRadius: "0.65rem",
    fontFamily: "var(--font-sans)",
  },
  options: {
    socialButtonsPlacement: "top",
    socialButtonsVariant: "blockButton",
    privacyPageUrl: "/privacy",
    termsPageUrl: "/terms",
  },
  elements: {
    rootBox: "spenza-clerk-root",
    cardBox: "spenza-clerk-card-box",
    card: "spenza-clerk-card",
    header: "spenza-clerk-header",
    headerTitle: "spenza-clerk-title",
    headerSubtitle: "spenza-clerk-subtitle",
    socialButtonsBlockButton: "spenza-clerk-social",
    formFieldInput: "spenza-clerk-input",
    formFieldInputShowPasswordButton: "spenza-clerk-password",
    formButtonPrimary: "spenza-clerk-submit",
    footer: "spenza-clerk-footer",
  },
} satisfies NonNullable<ComponentProps<typeof SignIn>["appearance"]>;
