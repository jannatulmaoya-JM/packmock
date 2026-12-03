import { redirect } from "next/navigation";

// The dashboard is now the Workspace
export default function DashboardPage() {
  redirect("/workspace");
}
