import React from 'react'
import { Card } from '../ui'

const GRIEVANCE = import.meta.env.VITE_GRIEVANCE_CONTACT ||
  'the repository maintainer via https://github.com/VedantM96/hospital-platform/issues'

export default function Legal() {
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <h1 className="text-[30px] font-extrabold tracking-[-.04em] sm:text-[36px]">Privacy &amp; terms</h1>

      <Card className="p-6">
        <h2 className="text-lg font-extrabold tracking-tight">What we store</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-muted">
          <li>Your phone number (for login) and role.</li>
          <li>Reviews you submit and their moderation status.</li>
          <li>Billing follow-up cases: hospital name, finding categories, consent timestamp, outcome.</li>
          <li><strong className="text-ink">We never store your bill, documents, quotes, or any health details.</strong> Files are processed in memory and discarded.</li>
        </ul>
      </Card>

      <Card className="p-6">
        <h2 className="text-lg font-extrabold tracking-tight">Audit findings disclaimer</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Audit findings are automated checks and are labelled "Needs review".
          They are questions to raise with your hospital or insurer — not proof of
          fraud, overcharging, or any violation. Always verify with the billing desk
          and your policy documents. We do not guarantee refunds or outcomes.
        </p>
      </Card>

      <Card className="p-6">
        <h2 className="text-lg font-extrabold tracking-tight">Reviews &amp; ratings</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Reviews are moderated before publication. Hospitals may reply to verified
          billing cases. Facts shown on hospital profiles come from public sources
          with a "checked" date — they may be incomplete or outdated.
        </p>
      </Card>

      <Card className="p-6">
        <h2 className="text-lg font-extrabold tracking-tight">Your data &amp; deletion</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          You can delete individual reviews from "My cases", and delete your entire
          account (removing your reviews and cases) from the same page. For data
          export or questions, contact: {GRIEVANCE}.
        </p>
        <p className="mt-3 text-xs text-muted">
          This platform is an MVP. It has not had legal review for DPDP/GDPR
          compliance, defamation exposure, or medical disclaimer sufficiency.
        </p>
      </Card>
    </div>
  )
}
