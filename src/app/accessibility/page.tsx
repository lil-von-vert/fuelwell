import { ContactLine, LegalShell, S } from '@/components/legal';

export const metadata = { title: 'Accessibility' };

export default function Accessibility() {
  return (
    <LegalShell title="Accessibility" intro={<p>We want FuelWell to be usable by everyone. We aim to meet the <b className="text-ink">Web Content Accessibility Guidelines (WCAG) 2.1, level AA</b>.</p>}>
      <S title="What we do">
        <ul>
          <li>Text and controls meet AA colour-contrast levels, and colour is never the only way information is shown.</li>
          <li>Every form field has a label, and forms can be completed with a keyboard alone, with a visible focus outline.</li>
          <li>Icon-only buttons have clear names for screen readers, and images have text alternatives.</li>
          <li>Pages work when zoomed to 200% and on small phone screens.</li>
          <li>Animations are reduced if your device is set to “reduce motion”.</li>
        </ul>
      </S>
      <S title="Known limitations">
        <p>Some charts are visual summaries; the same numbers are also shown as text on the same page. AI-generated text is reviewed for clarity but may occasionally be harder to read.</p>
      </S>
      <S title="Tell us about a problem">
        <p>If something is hard to use with your device or assistive technology, please let us know and we’ll work to fix it. <ContactLine /></p>
      </S>
    </LegalShell>
  );
}
