export const metadata = {
  title: "Portal TKJ MAN 8 Jombang",
  description: "Portal akademik & administrasi kelas TKJ MAN 8 Jombang",
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#0b1120", color: "#e2e8f0" }}>
        {children}
      </body>
    </html>
  );
}
