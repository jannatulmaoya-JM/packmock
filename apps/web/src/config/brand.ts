// ============================================================
//  BRAND — naam, lekha ar color shudhu ei file-e bodlan.
//  (Name, tagline, links and colours live only in this file.)
// ============================================================

export const brand = {
  name: "PackMock",
  tagline: "Design packaging in 3D, right in your browser",
  description:
    "Free, open-source packaging mockups and dielines. Size your box, add your artwork, see it in 3D and download print-ready dielines, images and video.",
  // Main accent colour (buttons, active states)
  primary: "#ff5a1f",
  // Darker shade of the accent for hover
  primaryDark: "#e0440d",
  // Workspace background behind the 3D view
  workspace: "#eceef2",
  // Links — fill these in when ready ("" hides them)
  github: "",
  email: "",
  // Logo file in /public (e.g. "/logo.svg"). Empty = letter mark.
  logo: "",
} as const;
