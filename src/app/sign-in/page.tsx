import { AuthScreen } from "@/features/auth/auth-screen";

export const metadata = { title: "Sign in | ArabTesters" };

export default function Page() {
  return <AuthScreen mode="sign-in" />;
}

