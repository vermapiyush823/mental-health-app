import { redirect } from "next/navigation";
import { DatabaseUnavailable } from "~/lib/mongoose";
import DatabaseStatus from "@/components/shared/DatabaseStatus";
import { account } from "~/lib/auth";
import Header from "@/components/shared/Header";
import Footer from "@/components/shared/Footer";
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  try {
    if (!(await account())) redirect("/sign-in");
  } catch (error) {
    if (!(error instanceof DatabaseUnavailable)) throw error;
    return <DatabaseStatus message={error.publicMessage} />;
  }
  return (
    <div className="shell">
      <Header />
      <main>{children}</main>
      <Footer />
    </div>
  );
}
