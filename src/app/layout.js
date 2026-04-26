import "./globals.css";

export const metadata = {
  title: "Admin Panel | Tryoutin by Ioda Academy",
  description: "Internal portal for managing Tryoutin platform content, users, and transactions.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}
