import {listingReturnPath} from '@/lib/votes';
import AuthForm from "@/components/AuthForm";

interface LoginPageProps {
  searchParams: Promise<{ confirmation?: string; next?:string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { confirmation, next } = await searchParams;

  return (
    <AuthForm
      returnTo={listingReturnPath(next)}
      mode="login"
      confirmationFailed={confirmation === "failed"}
    />
  );
}
