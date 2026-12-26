const GRIEVANCE = import.meta.env.VITE_GRIEVANCE_CONTACT ||
  'the repository maintainer via https://github.com/VedantM96/hospital-platform/issues'

export default function Legal() {
  return (
    <div className="flex flex-col gap-5 max-w-3xl">
      <h1 className="font-headline text-2xl">Privacy &amp; terms</h1>

      <section className="bg-surface border border-outline-variant rounded-lg p-6">
        <h2 className="font-title text-lg mb-2">What we store</h2>
        <ul className="text-sm text-on-surface-variant space-y-1 list-disc pl-5">
          <li>Your phone number (for login) and role.</li>
          <li>Reviews you submit and their moderation status.</li>
          <li>Billing follow-up cases: hospital name, finding categories, consent timestamp, outcome.</li>
          <li><strong>We never store your bill, documents, quotes, or any health details.</strong> Files are processed in memory and discarded.</li>
        </ul>
      </section>

      <section className="bg-surface border border-outline-variant rounded-lg p-6">
        <h2 className="font-title text-lg mb-2">Audit findings disclaimer</h2>
        <p className="text-sm text-on-surface-variant">
          Audit findings are automated checks and are labelled "Needs review".
          They are questions to raise with your hospital or insurer — not proof of
          fraud, overcharging, or any violation. Always verify with the billing desk
          and your policy documents. We do not guarantee refunds or outcomes.
        </p>
      </section>

      <section className="bg-surface border border-outline-variant rounded-lg p-6">
        <h2 className="font-title text-lg mb-2">Reviews &amp; ratings</h2>
        <p className="text-sm text-on-surface-variant">
          Reviews are moderated before publication. Hospitals may reply to verified
          billing cases. Facts shown on hospital profiles come from public sources
          with a "checked" date — they may be incomplete or outdated.
        </p>
      </section>

      <section className="bg-surface border border-outline-variant rounded-lg p-6">
        <h2 className="font-title text-lg mb-2">Your data &amp; deletion</h2>
        <p className="text-sm text-on-surface-variant">
          You can delete individual reviews from "My cases", and delete your entire
          account (removing your reviews and cases) from the same page. For data
          export or questions, contact: {GRIEVANCE}.
        </p>
        <p className="text-xs text-on-surface-variant mt-3">
          This platform is an MVP. It has not had legal review for DPDP/GDPR
          compliance, defamation exposure, or medical disclaimer sufficiency.
        </p>
      </section>
    </div>
  )
}
