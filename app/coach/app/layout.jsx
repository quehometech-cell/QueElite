export const metadata = {
  title: "Coach App",
  robots: { index: false, follow: false },
  manifest: "/coach-manifest.webmanifest",
  appleWebApp: { capable: true, title: "GCR Coach", statusBarStyle: "default" },
};

export const viewport = { themeColor: "#172b4d" };

export default function CoachAppLayout({ children }) {
  return children;
}
