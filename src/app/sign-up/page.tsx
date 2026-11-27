import { AuthScreen } from "@/features/auth/auth-screen";

export const metadata = { title: "Create an account | ArabTesters" };

export default function Page() {
  return <AuthScreen mode="sign-up" />;
}

