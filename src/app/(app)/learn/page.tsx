'use client';
import { useState } from 'react';
import { ChevronDown, Pill, ShieldAlert, Info } from 'lucide-react';
import { useApi } from '@/lib/client';
import { Card, Notice, PageHeader, cx } from '@/components/ui';

const S = [
  {
    name: 'Protein powders', what: 'Concentrated protein from milk (whey, casein), eggs, soy, pea, rice or other plants.',
    does: 'Provides convenient protein to help meet daily needs — useful when whole-food protein is hard to fit in. It does not build muscle on its own; training and total diet do that.',
    sources: 'Chicken, fish, eggs, Greek yogurt, milk, tofu, tempeh, beans, lentils.',
    risks: 'Can displace whole foods; some products contain added sugar, caffeine or are contaminated with banned substances. Whey/casein contain dairy; check allergens.',
    who: 'People with kidney disease, and anyone under 18 (food-first is strongly preferred). Choose third-party-tested products (e.g. NSF Certified for Sport, Informed Sport).',
    interactions: 'Generally few, but high-protein intakes may matter with kidney conditions or certain medications — ask a pharmacist.',
  },
  {
    name: 'Creatine', what: 'A compound made in the body and found in meat and fish; usually taken as creatine monohydrate.',
    does: 'One of the most researched sport supplements. Can modestly improve high-intensity, repeated-effort performance and strength gains in adults.',
    sources: 'Red meat and fish provide small amounts (~1–2 g per pound).',
    risks: 'Water weight gain, stomach upset at large doses. Quality varies between brands.',
    who: 'Not recommended for people under 18. Anyone with kidney disease or taking medicines that affect the kidneys should consult a clinician first.',
    interactions: 'Use caution with nephrotoxic medications (e.g. some NSAIDs at high doses, certain antibiotics) and diuretics.',
  },
  {
    name: 'Vitamin D', what: 'A fat-soluble vitamin made in skin from sunlight and found in a few foods.',
    does: 'Supports bone health, calcium absorption, muscle function and immunity.',
    sources: 'Sunlight, oily fish (salmon, sardines), egg yolks, fortified milk, fortified plant milks and cereals.',
    risks: 'Too much (usually from high-dose supplements) can raise blood calcium and harm kidneys.',
    who: 'People with little sun exposure, darker skin, limited dairy intake, or older adults may need testing. A clinician can check levels with a blood test.',
    interactions: 'Some anticonvulsants, steroids, weight-loss drugs (orlistat) and thiazide diuretics.',
  },
  {
    name: 'Vitamin B12', what: 'A vitamin found naturally almost only in animal foods.',
    does: 'Needed for healthy red blood cells, nerve function and DNA production.',
    sources: 'Meat, fish, eggs, dairy, fortified plant milks, fortified nutritional yeast and cereals.',
    risks: 'Very low risk at normal doses. Deficiency develops slowly and can cause fatigue and nerve problems.',
    who: 'Vegans (supplement or fortified foods are essential), older adults, and people taking metformin or acid-reducing medicines long term.',
    interactions: 'Metformin, proton-pump inhibitors and H2 blockers reduce absorption.',
  },
  {
    name: 'Omega-3 (fish oil / algae oil)', what: 'EPA and DHA fats from fish or algae; ALA from plants.',
    does: 'Supports heart, brain and eye health; may help with recovery and inflammation.',
    sources: 'Salmon, sardines, mackerel, trout; plant ALA from chia, flax, walnuts (where safe).',
    risks: 'Fishy aftertaste, stomach upset; high doses can increase bleeding risk.',
    who: 'People who rarely eat oily fish may consider it; those on blood thinners or before surgery should ask a clinician.',
    interactions: 'Anticoagulants and antiplatelet drugs (e.g. warfarin), some blood-pressure medicines.',
  },
  {
    name: 'Iron', what: 'A mineral needed to make hemoglobin, which carries oxygen in the blood.',
    does: 'Prevents and treats iron deficiency, which can cause fatigue and reduced endurance.',
    sources: 'Red meat, poultry, fish, beans, lentils, tofu, spinach, fortified cereals — pair plant sources with vitamin C (citrus, peppers) to improve absorption.',
    risks: 'Too much iron is toxic and dangerous for children. Can cause constipation and stomach upset.',
    who: 'Only supplement after a blood test shows you need it. Menstruating athletes, vegetarians, and endurance athletes are at higher risk — talk to a clinician.',
    interactions: 'Reduces absorption of thyroid medicine and some antibiotics; calcium, tea and coffee reduce iron absorption.',
  },
  {
    name: 'Calcium', what: 'The main mineral in bones and teeth.',
    does: 'Supports bone strength, muscle contraction and nerve signalling — especially important during the teenage years when bone mass is built.',
    sources: 'Milk, yogurt, cheese, fortified plant milks, calcium-set tofu, sardines with bones, kale, almonds (where safe).',
    risks: 'Excess from supplements may cause constipation and kidney stones in some people.',
    who: 'People who avoid dairy should make sure they use fortified alternatives; supplements only if diet can’t meet needs.',
    interactions: 'Reduces absorption of iron, thyroid medicine and some antibiotics (take hours apart).',
  },
  {
    name: 'Electrolytes', what: 'Minerals like sodium, potassium and magnesium that help regulate fluid balance.',
    does: 'Help replace sweat losses during long, hot or very intense sessions (usually over 60–90 minutes).',
    sources: 'Regular meals usually provide enough: salted foods, bananas, potatoes, dairy, nuts, leafy greens.',
    risks: 'Many sports drinks are high in sugar; unnecessary for most short workouts. Excess sodium is a concern for high blood pressure.',
    who: 'People with heart, kidney or blood-pressure conditions should follow their clinician’s guidance.',
    interactions: 'Diuretics, some blood-pressure medicines (e.g. ACE inhibitors with potassium).',
  },
];

export default function LearnPage() {
  const me = useApi<{ isMinor: boolean }>('/api/me');
  const [open, setOpen] = useState<string | null>(S[0].name);
  return (
    <div>
      <PageHeader title="Supplement & Nutrition Guide" subtitle="Education, not prescriptions. Food first — supplements only fill gaps." />
      <Notice tone="info" icon={<Info className="h-4 w-4 text-water" />} className="mb-4">FuelWell never recommends supplements automatically. Before starting any supplement, talk with a doctor, pharmacist or registered dietitian — especially if you take medication or have a health condition.</Notice>
      {me.data?.isMinor && <Notice tone="warn" icon={<ShieldAlert className="h-4 w-4 text-warn" />} className="mb-4">If you’re under 18, please don’t start supplements without a parent or guardian <b>and</b> a healthcare professional involved. A well-planned diet covers nearly all young athletes’ needs.</Notice>}
      <div className="space-y-3">
        {S.map((s) => {
          const isOpen = open === s.name;
          return (
            <Card key={s.name} className="overflow-hidden">
              <button className="flex w-full items-center gap-3 p-4 text-left" onClick={() => setOpen(isOpen ? null : s.name)}>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-score-soft text-score"><Pill className="h-5 w-5" /></div>
                <div className="min-w-0 flex-1"><p className="font-medium">{s.name}</p><p className="truncate text-sm text-muted">{s.what}</p></div>
                <ChevronDown className={cx('h-4 w-4 text-muted transition', isOpen && 'rotate-180')} />
              </button>
              {isOpen && (
                <dl className="grid gap-4 border-t border-line p-4 text-sm sm:grid-cols-2">
                  {[['What it is', s.what], ['What it does', s.does], ['Common dietary sources', s.sources], ['Potential risks', s.risks], ['Who might need professional guidance', s.who], ['Possible medication interactions', s.interactions]].map(([t, d]) => (
                    <div key={t}><dt className="font-medium">{t}</dt><dd className="mt-0.5 text-muted">{d}</dd></div>
                  ))}
                </dl>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
