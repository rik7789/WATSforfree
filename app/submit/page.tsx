import Link from 'next/link';
import FoodSubmissionForm from '@/components/FoodSubmissionForm';
export const dynamic='force-dynamic';
export default function SubmitPage(){
  return <main className="mx-auto max-w-3xl px-6 py-12"><Link href="/" className="text-amber-300">WATsForFree</Link><h1 className="mt-8 text-3xl font-semibold">Post free food</h1><p className="my-5 text-slate-300">Share free food with your community. No account is needed to submit. An admin reviews every listing before it appears on the site.</p><FoodSubmissionForm/><nav className="mt-6 flex gap-6 text-amber-200 underline"><Link href="/listings">Back to listings</Link><Link href="/admin">Admin review</Link></nav></main>;
}
