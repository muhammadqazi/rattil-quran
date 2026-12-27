import Link from '@/components/link';

export default function Forbidden() {
  return (
    <div className="mx-auto max-w-xl px-5 py-24 text-center">
      <h1 className="text-[36px] leading-tight text-ink font-semibold tracking-[-0.02em]">This page is for another role</h1>
      <p className="mt-4 text-[17px] leading-relaxed text-ink-2">
        Your account can’t open this page. If you write or review articles for Rattil Quran, ask an admin to give your account that role.
      </p>
      <Link href="/dashboard" className="mt-8 inline-block rounded-full bg-ink px-5 py-2.5 text-[15px] font-semibold text-page">
        Back to your dashboard
      </Link>
    </div>
  );
}
