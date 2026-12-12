import "./globals.css";

export const metadata = {
  icons: {
    icon: "/icon.jpeg",
    apple: "/icon.jpeg",
  },
  title: "PirantiReka — Portal TKJ MAN 8 Jombang",
  description: "Portal praktikum, tugas, presensi, dan berita Teknik Komputer dan Jaringan MAN 8 Jombang",
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" className="dark scroll-smooth">
      <body className="antialiased selection:bg-rose-600 selection:text-white">
        {children}
      </body>
    </html>
  );
}
