"use server";

import {listingReturnPath} from "@/lib/votes";
import { redirect } from "next/navigation";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {adminCredentials} from '@/lib/admin-login';

interface AuthFormState {
  error: string | null;
  message: string | null;
}

const emptyState: AuthFormState = { error: null, message: null };

function getCredentials(formData: FormData) {
  const email = formData.get("email");
  const password = formData.get("password");

  if (
    typeof email !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    typeof password !== "string" ||
    password.length === 0
  ) {
    return null;
  }

  return { email: email.trim(), password };
}

function getLoginCredentials(formData: FormData) {
  const identifier = formData.get("identifier");
  const password = formData.get("password");

  if (
    typeof identifier !== "string" ||
    typeof password !== "string" ||
    password.length === 0
  ) {
    return null;
  }

  const username=process.env.ADMIN_USERNAME;
  if(username && identifier.trim()===username){
    const admin=adminCredentials(identifier,password,
      process.env.ADMIN_PASSWORD && process.env.SUPABASE_ADMIN_EMAIL && process.env.SUPABASE_ADMIN_PASSWORD
        ? {username,password:process.env.ADMIN_PASSWORD,email:process.env.SUPABASE_ADMIN_EMAIL,providerPassword:process.env.SUPABASE_ADMIN_PASSWORD}
        : null);
    return admin ? {...admin,admin:true} : null;
  }
  const email =
    identifier.trim().toLowerCase() === "admin"
      ? process.env.SUPABASE_ADMIN_EMAIL
      : identifier.trim();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return null;
  }

  return { email, password, admin:false };
}

export async function signIn(
  _previousState: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  if (!getSupabasePublicConfig()) {
    return {
      ...emptyState,
      error:
        "Authentication is not configured yet. Add your Supabase URL and publishable key to .env.local.",
    };
  }

  const credentials = getLoginCredentials(formData);

  if (!credentials) {
    return {
      ...emptyState,
      error:
        "Email or password is incorrect.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({email:credentials.email,password:credentials.password});

  if (error) {
    if(error.name==='AuthRetryableFetchError' || error.status===0){
      return {...emptyState,error:'Unable to connect to sign-in. Please try again shortly.'};
    }
    return { ...emptyState, error: "Email or password is incorrect." };
  }

  if(credentials.admin){
    const {data:isAdmin,error:roleError}=await supabase.rpc('is_listing_admin');
    if(roleError || isAdmin!==true){
      await supabase.auth.signOut();
      return {...emptyState,error:'Admin access has not been configured for this account.'};
    }
    redirect('/admin');
  }
  redirect(listingReturnPath(formData.get("next")));
}

export async function signUp(
  _previousState: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  if (!getSupabasePublicConfig()) {
    return {
      ...emptyState,
      error:
        "Authentication is not configured yet. Add your Supabase URL and publishable key to .env.local.",
    };
  }

  const credentials = getCredentials(formData);

  if (!credentials) {
    return { ...emptyState, error: "Enter a valid email and password." };
  }

  if (credentials.password.length < 8) {
    return {
      ...emptyState,
      error: "Your password must be at least 8 characters long.",
    };
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;

  if (!siteUrl) {
    return {
      ...emptyState,
      error: "Set NEXT_PUBLIC_SITE_URL in .env.local before creating accounts.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    ...credentials,
    options: {
      emailRedirectTo: new URL(
        `/auth/callback?next=${encodeURIComponent(listingReturnPath(formData.get("next")))}`,
        siteUrl
      ).toString(),
    },
  });

  if (error) {
    return {
      ...emptyState,
      error: "Unable to create your account. Check your details and try again.",
    };
  }

  if (data.session) {
    redirect(listingReturnPath(formData.get("next")));
  }

  return {
    ...emptyState,
    message: "Check your inbox for a confirmation email, then log in.",
  };
}

export async function signOut() {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signOut();

  if (error) {
    throw new Error(`Unable to sign out: ${error.message}`);
  }

  redirect("/login");
}
