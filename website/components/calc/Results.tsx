'use client';

import { KundliChart } from './KundliChart';

// Result views for each calculator. Inputs are the JSON returned by
// server/src/calculators; field names mirror that file.

const fmtDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';
const fmtTime = (iso: string | null | undefined, tz: string) =>
  iso ? new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: tz }) : '-';

function Tiles({ items, stacked }: { items: { label: string; value: React.ReactNode; sub?: React.ReactNode }[]; stacked?: boolean }) {
  return (
    <dl className={`grid gap-3 ${stacked ? 'sm:grid-cols-3 lg:grid-cols-1' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>
      {items.map((t) => (
        <div key={t.label} className="rounded-lg border border-border bg-surface/70 p-4">
          <dt className="text-caption uppercase tracking-[0.14em] text-text-muted">{t.label}</dt>
          <dd className="mt-1.5 font-display text-[20px] leading-[26px] text-text-primary">{t.value}</dd>
          {t.sub ? <dd className="mt-1 text-caption text-text-secondary">{t.sub}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

function Verdict({ yes, title, body }: { yes: boolean | 'partial'; title: string; body: React.ReactNode }) {
  const tone =
    yes === true ? 'border-status-warning/50 bg-status-warning/10 text-status-warning' : yes === 'partial' ? 'border-brand-goldBorder bg-brand-goldMuted text-brand-gold' : 'border-status-success/40 bg-status-success/10 text-status-success';
  return (
    <div className={`rounded-xl border p-5 ${tone}`}>
      <p className="font-display text-[22px] leading-[28px]">{title}</p>
      <div className="mt-2 text-small text-text-secondary">{body}</div>
    </div>
  );
}

function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full min-w-[480px] text-small">
        <thead>
          <tr className="bg-surface-elevated text-left">
            {head.map((h) => (
              <th key={h} scope="col" className="px-4 py-3 font-medium text-text-secondary">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border-subtle bg-surface/70">
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className={`px-4 py-2.5 ${j === 0 ? 'font-medium text-text-primary' : 'text-text-secondary'}`}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const H = ({ children }: { children: React.ReactNode }) => <h3 className="mt-8 mb-3 font-display text-title text-text-primary">{children}</h3>;
const Note = ({ text }: { text?: string | null }) =>
  text ? <p className="mt-6 rounded-md border border-border-subtle bg-bg/40 px-4 py-3 text-caption text-text-muted">{text}</p> : null;

export function Result({ id, data, tz }: { id: string; data: any; tz: string }) {
  switch (id) {
    case 'kundli':
      return (
        <>
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,420px)_1fr]">
            <KundliChart ascendant={data.ascendant} placements={data.placements} title={`North Indian birth chart, ${data.ascendant} ascendant`} />
            <Tiles
              stacked
              items={[
                { label: 'Ascendant', value: data.ascendant, sub: `Lagna lord ${data.houses[0].lord}` },
                { label: 'Moon sign', value: data.placements.find((p: any) => p.planet === 'Moon').sign, sub: `${data.placements.find((p: any) => p.planet === 'Moon').nakshatra} nakshatra` },
                { label: 'Current Mahadasha', value: data.currentMahadasha.lord, sub: `until ${fmtDate(data.currentMahadasha.endDate)}` },
              ]}
            />
          </div>
          <H>Planetary positions</H>
          <Table
            head={['Graha', 'Sign', 'Degree', 'House', 'Nakshatra', 'Dignity', 'Navamsa']}
            rows={data.placements.map((p: any) => [p.planet === 'Lagna' ? 'Ascendant' : p.planet, `${p.sign} (${p.signHindi})`, p.degree, p.house, `${p.nakshatra} ${p.pada}`, p.dignity ?? '-', p.navamsaSign])}
          />
          <H>Yogas in this chart</H>
          {data.yogas?.length ? (
            <ul className="grid gap-3 sm:grid-cols-2">
              {data.yogas.map((y: any) => (
                <li key={y.name + y.formedBy} className="rounded-lg border border-border bg-surface/70 p-4">
                  <p className="flex items-center gap-2 font-medium text-text-primary">
                    <span className={`h-2 w-2 rounded-full ${y.kind === 'auspicious' ? 'bg-status-success' : y.kind === 'mixed' ? 'bg-status-warning' : 'bg-status-danger'}`} aria-hidden="true" />
                    {y.name}
                  </p>
                  <p className="mt-1 text-caption text-text-muted">{y.formedBy}</p>
                  <p className="mt-2 text-small text-text-secondary">{y.meaning}</p>
                </li>
              ))}
            </ul>
          ) : <p className="text-body text-text-secondary">None of the classical yogas checked here is formed.</p>}
          <H>Houses</H>
          <Table head={['House', 'Sign', 'Lord', 'Planets', 'Signifies']} rows={data.houses.map((h: any) => [h.house, h.sign, h.lord, h.planets.join(', ') || '-', h.theme])} />
          <Note text={data.note} />
        </>
      );
    case 'moon-sign':
      return (
        <>
          <Tiles
            items={[
              { label: 'Moon sign (Rashi)', value: `${data.moonSign} · ${data.moonSignHindi}`, sub: `${data.moonDegree}, ruled by ${data.signLord}, ${data.element} sign` },
              { label: 'Birth nakshatra', value: `${data.nakshatra}, pada ${data.pada}`, sub: `Lord ${data.nakshatraLord} · deity ${data.nakshatraDeity}` },
              { label: 'Sun sign', value: data.sunSignVedic, sub: `Vedic (sidereal). Western (tropical): ${data.sunSignWestern}` },
            ]}
          />
          <H>What tradition associates with it</H>
          <p className="text-body text-text-secondary">
            A {data.moonSign} Moon is linked with {data.theme.trait}. In love it favours {data.theme.loveFocus}; the classic caution is {data.theme.caution}.
            {data.nakshatraTrait ? ` ${data.nakshatra} nakshatra carries ${data.nakshatraTrait}.` : ''}
          </p>
          <Note text={data.note} />
        </>
      );
    case 'lagna':
      return (
        <>
          <Tiles
            items={[
              { label: 'Ascendant', value: `${data.ascendant} · ${data.ascendantHindi}`, sub: `${data.degree}, ${data.nakshatra} pada ${data.pada}` },
              { label: 'Lagna lord', value: data.lord, sub: `placed in ${data.lordSign}, house ${data.lordHouse}` },
              { label: 'Planets in the 1st', value: data.planetsInFirst.join(', ') || 'None', sub: `${data.element} ascendant` },
            ]}
          />
          <H>What tradition associates with it</H>
          <p className="text-body text-text-secondary">
            A {data.ascendant} ascendant is read as {data.theme.trait}, with a working style suited to {data.theme.careerFocus}. Watch for {data.theme.caution}.
          </p>
          <Note text={data.note} />
        </>
      );
    case 'navamsa':
      return (
        <>
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,420px)_1fr]">
            <KundliChart
              ascendant={data.navamsaLagna}
              placements={data.placements.filter((p: any) => p.planet !== 'Lagna').map((p: any) => ({ planet: p.planet, house: p.navamsaHouse }))}
              title={`Navamsa chart, ${data.navamsaLagna} ascendant`}
            />
            <Tiles
              stacked
              items={[
                { label: 'Navamsa Lagna', value: data.navamsaLagna },
                { label: 'Vargottama planets', value: data.vargottama.join(', ') || 'None', sub: 'Same sign in D1 and D9, traditionally a sign of strength' },
              ]}
            />
          </div>
          <H>D1 and D9 side by side</H>
          <Table head={['Graha', 'Rashi (D1)', 'Navamsa (D9)', 'D9 house']} rows={data.placements.map((p: any) => [p.planet === 'Lagna' ? 'Ascendant' : p.planet, p.rashiSign, `${p.navamsaSign}${p.vargottama ? ' ★' : ''}`, p.navamsaHouse])} />
          <Note text={data.note} />
        </>
      );
    case 'dasha': {
      const now = Date.now();
      return (
        <>
          <Tiles
            items={[
              { label: 'Current Mahadasha', value: data.current?.lord ?? '-', sub: data.current ? `${fmtDate(data.current.startDate)} to ${fmtDate(data.current.endDate)}` : null },
              { label: 'Current Antardasha', value: data.currentAntardasha ? `${data.current?.lord} / ${data.currentAntardasha.lord}` : '-', sub: data.currentAntardasha ? `until ${fmtDate(data.currentAntardasha.endDate)}` : null },
              { label: 'Birth nakshatra', value: data.birthNakshatra, sub: `Cycle starts with ${data.startingLord}` },
            ]}
          />
          <H>Mahadashas and Antardashas (120-year Vimshottari cycle)</H>
          <ol className="space-y-2">
            {data.mahadashas.map((m: any) => {
              const active = new Date(m.startDate).getTime() <= now && now <= new Date(m.endDate).getTime();
              return (
                <li key={m.startDate}>
                  <details open={active || undefined} className={`group rounded-lg border ${active ? 'border-brand-accentBorder bg-brand-accentMuted' : 'border-border bg-surface/70'}`}>
                    <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-small [&::-webkit-details-marker]:hidden">
                      <span className="font-medium text-text-primary">{m.lord} Mahadasha{active ? ' · now' : ''}</span>
                      <span className="flex items-center gap-3 text-text-secondary">{fmtDate(m.startDate)} to {fmtDate(m.endDate)}<span className="text-text-muted transition-transform group-open:rotate-180" aria-hidden="true">▾</span></span>
                    </summary>
                    <ul className="grid gap-1 border-t border-border-subtle px-4 py-3 sm:grid-cols-2">
                      {m.antardashas.map((a: any) => {
                        const on = new Date(a.startDate).getTime() <= now && now <= new Date(a.endDate).getTime();
                        return (
                          <li key={a.startDate} className={`flex justify-between rounded px-2 py-1 text-caption ${on ? 'bg-surface-hover text-text-primary' : 'text-text-secondary'}`}>
                            <span>{m.lord} / {a.lord}</span>
                            <span>{fmtDate(a.startDate)} to {fmtDate(a.endDate)}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </details>
                </li>
              );
            })}
          </ol>
          {data.pratyantardashas?.length ? (
            <>
              <H>Pratyantardashas in {data.current?.lord} / {data.currentAntardasha?.lord}</H>
              <Table head={['Pratyantardasha', 'From', 'To']} rows={data.pratyantardashas.map((a: any) => [a.lord, fmtDate(a.startDate), fmtDate(a.endDate)])} />
            </>
          ) : null}
          <Note text={data.note} />
        </>
      );
    }
    case 'sade-sati': {
      const cycle = data.active ?? data.next;
      return (
        <>
          <Verdict
            yes={data.inSadeSati}
            title={data.inSadeSati ? 'Sade Sati is active now' : 'You are not in Sade Sati now'}
            body={
              <>
                Your Moon sign is {data.moonSign}; Saturn is transiting {data.saturnNowIn}.
                {data.inSadeSati ? ` Current phase: ${data.currentPhase}.` : data.next ? ` Your next Sade Sati begins around ${fmtDate(data.next.start)}.` : ''}
                {data.activeDhaiya ? ` ${data.activeDhaiya.kind} (Dhaiya) is running until ${fmtDate(data.activeDhaiya.end)}.` : ''}
              </>
            }
          />
          {cycle ? (
            <>
              <H>{data.active ? 'Current' : 'Next'} Sade Sati: {fmtDate(cycle.start)} to {fmtDate(cycle.end)}</H>
              <Table head={['Phase', 'From', 'To']} rows={cycle.phases.map((p: any) => [p.label, fmtDate(p.start), fmtDate(p.end)])} />
            </>
          ) : null}
          {data.previous ? <p className="mt-4 text-small text-text-secondary">Previous Sade Sati: {fmtDate(data.previous.start)} to {fmtDate(data.previous.end)}.</p> : null}
          {data.nextDhaiya && !data.activeDhaiya ? <p className="mt-2 text-small text-text-secondary">Next Dhaiya: {data.nextDhaiya.kind}, {fmtDate(data.nextDhaiya.start)} to {fmtDate(data.nextDhaiya.end)}.</p> : null}
          <Note text={`${data.note} A phase can appear more than once when Saturn turns retrograde across a sign boundary.`} />
        </>
      );
    }
    case 'panchang':
      return (
        <>
          <Tiles
            items={[
              { label: 'Tithi', value: data.tithi, sub: data.paksha },
              { label: 'Vara', value: data.vara },
              { label: 'Nakshatra', value: data.nakshatra, sub: `Moon in ${data.moonSign}` },
              { label: 'Yoga', value: data.yoga },
              { label: 'Karana', value: data.karana },
              { label: 'Sunrise · Sunset', value: `${fmtTime(data.sunrise, tz)} · ${fmtTime(data.sunset, tz)}`, sub: `Sun in ${data.sunSign}` },
            ]}
          />
          <H>Timings</H>
          <Table
            head={['Period', 'From', 'To', 'Tradition']}
            rows={[
              ['Abhijit Muhurat', fmtTime(data.abhijit?.start, tz), fmtTime(data.abhijit?.end, tz), 'Auspicious'],
              ['Rahu Kaal', fmtTime(data.rahuKaal?.start, tz), fmtTime(data.rahuKaal?.end, tz), 'Avoid new starts'],
              ['Yamaganda', fmtTime(data.yamaganda?.start, tz), fmtTime(data.yamaganda?.end, tz), 'Inauspicious'],
              ['Gulika Kaal', fmtTime(data.gulika?.start, tz), fmtTime(data.gulika?.end, tz), 'Inauspicious'],
            ]}
          />
          {data.choghadiya?.length ? (
            <>
              <H>Choghadiya</H>
              <ul className="grid gap-2 sm:grid-cols-2">
                {data.choghadiya.map((c: any) => (
                  <li key={c.start} className="flex items-center justify-between rounded-md border border-border bg-surface/70 px-3 py-2 text-small">
                    <span className="flex items-center gap-2 text-text-primary">
                      <span className={`h-2 w-2 rounded-full ${c.quality === 'good' ? 'bg-status-success' : c.quality === 'bad' ? 'bg-status-danger' : 'bg-status-warning'}`} aria-hidden="true" />
                      {c.name} <span className="text-caption text-text-muted">({c.quality})</span>
                    </span>
                    <span className="text-text-secondary">{fmtTime(c.start, tz)} to {fmtTime(c.end, tz)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          <Note text={data.note} />
        </>
      );
    case 'kundli-milan': {
      const g = data.gunaMilan;
      const score = g.totalObtained;
      const band = score >= 28 ? 'Excellent match by tradition' : score >= 18 ? 'Acceptable match by tradition (18 or more)' : 'Below the traditional 18-point threshold';
      return (
        <>
          <div className="flex flex-col items-center gap-6 rounded-xl border border-border bg-surface/70 p-6 sm:flex-row">
            <div className="relative grid h-32 w-32 shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(#F08DB5 ${(score / 36) * 100}%, rgba(160,178,230,0.12) 0)` }} role="img" aria-label={`${score} of 36 gunas`}>
              <div className="grid h-[108px] w-[108px] place-items-center rounded-full bg-surface">
                <span className="font-display text-[32px] text-text-primary">{score}<span className="text-small text-text-muted"> / 36</span></span>
              </div>
            </div>
            <div>
              <p className="font-display text-[22px] text-text-primary">{data.names.a} and {data.names.b}</p>
              <p className="mt-1 text-small text-text-secondary">{band}. Guna Milan is one part of matching; tradition also weighs the doshas and the full charts.</p>
            </div>
          </div>
          <H>Ashtakoota: koota by koota</H>
          <Table head={['Koota', 'Points', 'Max', 'Basis']} rows={g.kootas.map((k: any) => [k.name, k.obtainedPoints ?? k.obtained ?? '-', k.maxPoints, k.basis ?? k.explanation ?? ''])} />
          {data.doshas?.length ? (
            <>
              <H>Doshas checked</H>
              <ul className="space-y-2">
                {data.doshas.map((d: any) => (
                  <li key={d.name} className="rounded-lg border border-border bg-surface/70 px-4 py-3 text-small">
                    <span className="font-medium text-text-primary">{d.name}: </span>
                    <span className={d.presence ? 'text-status-warning' : 'text-status-success'}>{d.presence ? 'present' : 'not present'}</span>
                    <span className="text-text-secondary">. {d.basis}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </>
      );
    }
    case 'mangal-dosha':
      return (
        <>
          <Verdict
            yes={data.present}
            title={data.present ? 'Mangal Dosha is present' : 'No Mangal Dosha'}
            body={<>{data.basis}. Mars is in {data.marsSign}{data.marsHouse ? `, house ${data.marsHouse}` : ''}.</>}
          />
          <Table
            head={['Counted from', 'Result', 'Basis']}
            rows={[
              ['Ascendant (Lagna)', data.present ? 'Present' : 'Not present', data.basis],
              ...(data.fromMoon ? [['Moon', data.fromMoon.present ? 'Present' : 'Not present', data.fromMoon.basis]] : []),
              ...(data.fromVenus ? [['Venus', data.fromVenus.present ? 'Present' : 'Not present', data.fromVenus.basis]] : []),
            ]}
          />
          <H>How it is checked</H>
          <p className="text-body text-text-secondary">
            Tradition looks for Mars in the {data.houses.join(', ')}th houses counted from the Ascendant (and often from the Moon and Venus). A Mars in its own sign
            (Aries, Scorpio) or exalted (Capricorn) is commonly treated as cancelling it, and two partners who both have it are traditionally considered matched.
            Astrologers apply further exceptions, so treat this as a first check, not a verdict.
          </p>
          <Note text={data.note} />
        </>
      );
    case 'kaal-sarp':
      return (
        <>
          <Verdict
            yes={data.present ? true : data.partial ? 'partial' : false}
            title={data.present ? `${data.type} Dosha is present` : data.partial ? `Partial ${data.type} (Anshik)` : 'No Kaal Sarp Dosha'}
            body={
              <>
                Rahu is in {data.rahuSign} (house {data.rahuHouse}) and Ketu in {data.ketuSign}.{' '}
                {data.present ? `${data.direction}.` : data.partial ? `${data.outsidePlanets.join(', ')} sits outside the Rahu-Ketu axis.` : 'The seven planets are spread on both sides of the Rahu-Ketu axis.'}
              </>
            }
          />
          <H>How it is checked</H>
          <p className="text-body text-text-secondary">
            Kaal Sarp Dosha is described when the Sun, Moon, Mars, Mercury, Jupiter, Venus and Saturn all fall on one side of the Rahu-Ketu axis. Its 12 named
            types (Anant to Sheshnag) follow the house Rahu occupies. It is not mentioned in the oldest classical texts and astrologers disagree on its weight.
          </p>
          <Note text={data.note} />
        </>
      );
    case 'gemstone': {
      const g = data.primary?.gemstone;
      return (
        <>
          {g ? (
            <Tiles
              items={[
                { label: 'Gemstone', value: `${g.nameEnglish} · ${g.nameHindi}`, sub: `For ${data.rulingPlanet}, lord of your ${data.moonSign} Moon` },
                { label: 'Traditionally worn', value: `${g.traditionalDay}`, sub: `${g.traditionalFinger}, in ${g.traditionalMetal}` },
                { label: 'Substitute', value: data.alternative?.gemstone?.alternativeName ?? g.alternativeName, sub: 'Not considered identical in tradition' },
              ]}
            />
          ) : (
            <p className="text-body text-text-secondary">{data.primary?.reasonUnavailable ?? 'No recommendation available.'}</p>
          )}
          {data.primary?.ruleExplanation ? <><H>Why this stone</H><p className="text-body text-text-secondary">{data.primary.ruleExplanation}</p></> : null}
          {g?.customaryPractice ? <p className="mt-3 text-small text-text-secondary">{g.customaryPractice}</p> : null}
          <H>Stones by life goal</H>
          {data.byGoal ? (
            <ul className="grid gap-3 sm:grid-cols-2">
              {data.byGoal.map((x: any) => (
                <li key={x.goal} className={`rounded-lg border p-4 ${x.caution ? 'border-status-warning/40 bg-status-warning/5' : 'border-border bg-surface/70'}`}>
                  <p className="text-caption uppercase tracking-[0.14em] text-text-muted">{x.goal}</p>
                  <p className="mt-1 font-display text-[19px] text-text-primary">{x.gemstone}</p>
                  <p className="mt-1 text-caption text-text-secondary">{x.why} {x.lord} is in {x.lordPlacement}.</p>
                  <p className="mt-1 text-caption text-text-muted">Worn: {x.wear}. Substitute: {x.substitute}.</p>
                  {x.caution ? <p className="mt-2 text-caption text-status-warning">{x.caution}</p> : null}
                </li>
              ))}
            </ul>
          ) : null}
          <p className="mt-3 text-caption text-text-muted">{data.byGoalNote}</p>
          <Note text={data.caution} />
        </>
      );
    }
    case 'numerology':
      return (
        <>
          {data.name ? (
            <div className="mb-4 rounded-xl border border-brand-accentBorder bg-brand-accentMuted p-5">
              <p className="text-caption uppercase tracking-[0.14em] text-text-muted">Name number (Chaldean)</p>
              <p className="mt-1 font-display text-[28px] text-text-primary">{data.name.number} <span className="text-small text-text-secondary">from compound {data.name.compound}</span></p>
              <p className="text-small text-text-secondary">{data.name.planet}: {data.name.trait}. Harmony with your Moolaank: {data.name.harmonyWithMoolaank}; with your Bhagyank: {data.name.harmonyWithBhagyank}.</p>
            </div>
          ) : null}
          <Tiles
            items={[
              { label: 'Moolaank (birth number)', value: data.moolaank.number, sub: `${data.moolaank.planet}: ${data.moolaank.trait}` },
              { label: 'Bhagyank (destiny number)', value: data.bhagyank.number, sub: `${data.bhagyank.planet}: ${data.bhagyank.trait}` },
              { label: `Personal year ${data.personalYear.year}`, value: data.personalYear.number, sub: `${data.personalYear.planet}: ${data.personalYear.trait}` },
            ]}
          />
          <Note text={data.method} />
        </>
      );
    case 'nakshatra':
      return (
        <>
          <Tiles
            items={[
              { label: 'Birth nakshatra', value: `${data.nakshatra} (${data.number} of 27)`, sub: `Pada ${data.pada} · Moon in ${data.moonSign} · ${data.progress}% through` },
              { label: 'Ruling planet', value: data.lord, sub: `Deity ${data.deity}` },
              { label: 'Symbol', value: data.symbol },
              { label: 'Gana · Nadi', value: `${data.gana} · ${data.nadi}`, sub: 'Used in Guna Milan (6 and 8 points)' },
              { label: 'Yoni · Varna', value: `${data.yoni} · ${data.varna}`, sub: 'Used in Guna Milan (4 and 1 points)' },
              { label: 'Name syllable', value: data.nameSyllable, sub: `Pada syllables: ${data.allSyllables.join(', ')}` },
            ]}
          />
          {data.detailed ? <><H>About {data.nakshatra}</H><p className="text-body text-text-secondary">{data.detailed}</p></> : null}
          {data.traits?.length ? <ul className="mt-4 flex flex-wrap gap-2">{data.traits.map((t: string) => <li key={t} className="rounded-pill border border-border px-3 py-1 text-caption text-text-secondary">{t}</li>)}</ul> : null}
          <Note text={data.note} />
        </>
      );
    case 'ashtakavarga': {
      const planets = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
      return (
        <>
          <Tiles
            items={[
              { label: 'Total bindus', value: data.total, sub: 'Always 337 across the twelve houses' },
              { label: 'Strongest houses', value: data.strongest.join(', '), sub: '28 or more is traditionally strong' },
              { label: 'Weakest houses', value: data.weakest.join(', '), sub: 'Below 25 is traditionally weak' },
            ]}
          />
          <H>Sarvashtakavarga by house</H>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {data.houses.map((h: any) => (
              <div key={h.house} className={`rounded-lg border p-3 text-center ${h.total >= 28 ? 'border-status-success/40 bg-status-success/10' : h.total < 25 ? 'border-status-warning/40 bg-status-warning/10' : 'border-border bg-surface/70'}`}>
                <p className="text-caption text-text-muted">House {h.house}</p>
                <p className="font-display text-[24px] text-text-primary">{h.total}</p>
                <p className="text-caption text-text-muted">{h.sign}</p>
              </div>
            ))}
          </div>
          <H>Bhinnashtakavarga (each planet’s bindus by house)</H>
          <Table
            head={['House', ...planets.map((p) => p.slice(0, 3)), 'Total']}
            rows={data.houses.map((h: any) => [h.house, ...planets.map((p) => h.planets[p]), h.total])}
          />
          <Note text={data.note} />
        </>
      );
    }
    default:
      return null;
  }
}
