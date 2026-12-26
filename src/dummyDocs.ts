// Dummy document content for the preview. Documents are generated from the case data so that
// every preview opens something that reads like the real file, and can be downloaded as a PDF.
import { FMCSA_RESULT, LOSS_TERMS, LOSS_TERMS_FROM_BROKER, MVR_RESULTS } from './workspaceData';

export type DocSection = { heading?: string; rows?: [string, string][]; table?: { head: string[]; rows: string[][] }; text?: string[] };
export type DummyDoc = { title: string; subtitle: string; ref: string; sections: DocSection[] };

const usd = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;
const fmtDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

export function buildDummyDoc(doc: { label?: string; file: string }, c: any): DummyDoc {
  const f = doc.file || '';
  const insured = c?.insured || {};
  const broker = c?.broker || {};
  const vehicles: any[] = c?.acordDetails?.vehicles || [];
  const drivers: any[] = c?.acordDetails?.drivers || [];
  const ref = `${c?.id || 'UW'} · ${f}`;
  const applicant: [string, string][] = [
    ['Named insured', insured.name || c?.insuredName || '—'],
    ['Mailing address', insured.address || '—'],
    ['FEIN', insured.fein || '—'],
    ['USDOT / MC', [insured.usDOTNumber, insured.mcNumber].filter(Boolean).join(' · ') || '—'],
    ['Business', insured.naics || '—'],
    ['Years in business', String(insured.yearsInBusiness ?? '—')],
    ['Proposed effective date', insured.effectiveDate ? fmtDate(insured.effectiveDate) : '—']
  ];
  const producer: [string, string][] = [
    ['Agency', broker.agency || '—'],
    ['Producer', broker.producerName || '—'],
    ['Licence', broker.licenseNo || '—'],
    ['Phone', broker.phone || '—'],
    ['Email', broker.email || '—']
  ];
  const vehicleTable = {
    head: ['#', 'Year', 'Make and model', 'Type', 'VIN', 'Stated value'],
    rows: vehicles.map((v) => [String(v.vehicleNumber), String(v.year), `${v.make} ${v.model}`, v.vehicleType, v.vin, usd(v.statedAmount)])
  };
  const driverTable = {
    head: ['#', 'Driver', 'Licence', 'Class', 'Experience', 'Hired'],
    rows: drivers.map((d) => [String(d.driverNumber), `${d.firstName} ${d.lastName}`, `${d.licenseNumber || 'not provided'}`, d.licenseClass, `${d.yearsOfExperience} yrs`, d.hireDate])
  };

  if (/acord ?125|acord_?125/i.test(f)) {
    return {
      title: 'ACORD 125 · Commercial Insurance Application', subtitle: 'Applicant information section', ref,
      sections: [
        { heading: 'Applicant', rows: applicant },
        { heading: 'Producer', rows: producer },
        { heading: 'Policy information', rows: [['Line of business', 'Commercial auto (trucking)'], ['Transaction', 'New business'], ['Prior carrier', c?.priorCarrier || '—'], ['Billing', 'Agency bill']] },
        { heading: 'General information', rows: [['Any accidents in the last 3 years', 'No'], ['Cancelled or non-renewed in the last 3 years', 'No'], ['Bankruptcy in the last 5 years', 'No']] },
        { heading: 'Signature', text: [`Signed ${insured.primaryContact || 'owner'}, applicant`, 'Date signed: Dec 4, 2026'] }
      ]
    };
  }
  if (/acord ?127|acord_?127/i.test(f)) {
    const form = c?.acordDetails?.form127 || {};
    return {
      title: 'ACORD 127 · Business Auto Section', subtitle: 'Operations, vehicles and drivers', ref,
      sections: [
        { heading: 'Operations', rows: [['Description', form.operationsDescription || '—'], ['States of operation', (form.statesOfOperation || []).join(', ') || '—'], ['Annual mileage', form.annualMileage ? form.annualMileage.toLocaleString('en-US') : '—'], ['Commodities', (form.commoditiesTransported || []).join(', ') || '—']] },
        { heading: 'Vehicles', table: vehicleTable },
        { heading: 'Drivers', table: driverTable }
      ]
    };
  }
  if (/equipment|vehicle|schedule.*vehicle|units/i.test(f)) {
    return { title: 'Vehicle schedule', subtitle: `${vehicles.length} units · ${usd(vehicles.reduce((n, v) => n + v.statedAmount, 0))} stated value`, ref, sections: [{ heading: 'Units', table: vehicleTable }, { heading: 'Garaging', text: (c?.acordDetails?.garagingLocations || []).map((g: any) => `${g.address} · ${g.locationType} · ${g.garagedUnits} units · ${g.parking}`) }] };
  }
  if (/(^|[_s-])drivers?([_s.-]|$)/i.test(f) && !/licen[cs]e|cdl/i.test(f)) {
    return { title: 'Driver schedule', subtitle: `${drivers.length} drivers`, ref, sections: [{ table: driverTable }, { text: ['Scanned from the broker\'s signed driver list. Licence numbers are as written by the insured.'] }] };
  }
  if (/loss ?runs?|lossruns/i.test(f)) {
    const terms = /brazos/i.test(f) ? LOSS_TERMS_FROM_BROKER : LOSS_TERMS;
    return {
      title: 'Loss runs · commercial auto', subtitle: `${insured.name || ''} · ${terms[0]?.carrier || ''}`, ref,
      sections: [
        { heading: 'Policy terms', table: { head: ['Carrier', 'Term', 'Premium', 'Paid', 'Reserve', 'Open', 'Closed'], rows: terms.map((t: any) => [t.carrier, t.term, usd(t.premium), usd(t.paidOpen + t.paidClosed), usd(t.reserve), String(t.openClaims), String(t.closedClaims)]) } },
        { heading: 'Claims', table: { head: ['Claim', 'Date', 'Type', 'Status', 'Paid'], rows: (c?.riskProfile?.claims || []).map((cl: any) => [cl.id, cl.date, cl.type, cl.status, usd(cl.paid)]) } },
        { text: ['Valued Dec 1, 2026. Prepared by the carrier\'s claims department at the insured\'s request.'] }
      ]
    };
  }
  if (/ifta/i.test(f)) {
    return {
      title: 'IFTA quarterly summary · 2025', subtitle: 'Miles and fuel by jurisdiction', ref,
      sections: [{ table: { head: ['State', 'Miles', 'Gallons', 'Taxable gallons'], rows: [['TX', '402,118', '66,903', '66,903'], ['OK', '91,240', '15,206', '15,206'], ['LA', '68,455', '11,409', '11,409'], ['AR', '38,187', '6,364', '6,364']] } }, { text: ['Total 600,000 miles. Matches the annual mileage on the ACORD 127.'] }]
    };
  }
  if (/mvr|lexis/i.test(f)) {
    return {
      title: 'LexisNexis motor vehicle records', subtitle: `${MVR_RESULTS.length} drivers · returned Dec 9, 2026`, ref,
      sections: [{ table: { head: ['Driver', 'Licence', 'Status', 'Points', 'Violations'], rows: MVR_RESULTS.map((m) => [m.driver, m.licence, m.status, String(m.points), m.violations]) } }]
    };
  }
  if (/fmcsa/i.test(f)) {
    return {
      title: 'FMCSA safety and crash record', subtitle: insured.usDOTNumber || 'USDOT 3184527', ref,
      sections: [
        { rows: [['Operating authority', FMCSA_RESULT.authority], ['Safety rating', FMCSA_RESULT.safetyRating], ['Out-of-service rates', FMCSA_RESULT.oos]] },
        { heading: 'Safety categories', table: { head: ['Category', 'Percentile', 'Intervention threshold'], rows: FMCSA_RESULT.basicsData.map((b: any) => [b.name, `${b.pct}%`, `${b.threshold}%`]) } },
        { heading: 'Crashes, 24 months', table: { head: ['Date', 'Location', 'Type', 'Injuries', 'Fatalities'], rows: FMCSA_RESULT.crashes.map((x) => [x.date, x.place, x.type, String(x.injuries), String(x.fatalities)]) } }
      ]
    };
  }
  if (/police|pd_report/i.test(f)) {
    return {
      title: 'Texas peace officer\'s crash report', subtitle: 'Shreveport Police Department', ref,
      sections: [
        { rows: [['Date and time', 'Aug 14, 2025 · 2:42 PM'], ['Location', 'I-20 westbound, Shreveport, LA'], ['Units involved', '2'], ['Injuries', 'None'], ['Contributing factor', 'Following too closely (other driver)']] },
        { heading: 'Narrative', text: ['Unit 1 (Red River Freight Lines tractor) was stopped in a work-zone slowdown when Unit 2 struck its rear. Unit 1 sustained rear bumper and light damage and was towed. No citations were issued to the driver of Unit 1.'] }
      ]
    };
  }
  if (/quote|^q-/i.test(f) || /quote proposal/i.test(doc.label || '')) {
    return {
      title: 'Quote proposal', subtitle: f.replace(/\.pdf$/i, ''), ref,
      sections: [
        { heading: 'Insured', rows: applicant.slice(0, 3) },
        { heading: 'Policy period', rows: [['Effective', insured.effectiveDate ? fmtDate(insured.effectiveDate) : '—'], ['Expiring', 'Jan 15, 2028'], ['Valid for', '30 days from issue']] },
        { heading: 'Coverage', text: ['Terms, limits, deductibles and premium are shown on the Quotes page and match this proposal.'] },
        { heading: 'Subject to', text: ['Signed application', 'Satisfaction of the pre-bind conditions listed in the quote email'] }
      ]
    };
  }
  if (/binder|invoice|policy/i.test(f) || /binder|invoice|policy/i.test(doc.label || '')) {
    return { title: doc.label || 'Policy document', subtitle: f, ref, sections: [{ heading: 'Insured', rows: applicant.slice(0, 3) }, { heading: 'Coverage', text: ['Commercial auto liability, physical damage and motor truck cargo as quoted. Premium, fees and taxes as shown on the invoice. Policy number issued by the policy administration system.'] }] };
  }
  if (/signed_?app|application/i.test(f)) {
    return { title: 'Signed commercial application', subtitle: 'ACORD 125 and 127 with applicant signature', ref, sections: [{ heading: 'Applicant', rows: applicant.slice(0, 4) }, { heading: 'Declaration', text: ['The undersigned represents that the information in this application is true and complete.', `Signed ${insured.primaryContact || 'owner'}, Dec 12, 2026`] }] };
  }
  if (/acknowledg|exclusion|restrict/i.test(f)) {
    return { title: 'Signed acknowledgement', subtitle: 'Driver restriction or exclusion', ref, sections: [{ heading: 'Insured', rows: applicant.slice(0, 2) }, { heading: 'Statement', text: ['The insured acknowledges the driver restriction or exclusion described by the underwriter, and that claims arising while the excluded driver operates a covered auto are not covered.', `Signed ${insured.primaryContact || 'owner'}`] }] };
  }
  if (/licen[cs]e|cdl/i.test(f)) {
    return { title: 'Commercial driver licence', subtitle: 'Front of card, scanned', ref, sections: [{ rows: [['State', 'TX'], ['Class', 'CDL-A'], ['Endorsements', 'T (double and triple trailers)'], ['Restrictions', 'None'], ['Expires', 'Aug 30, 2029']] }] };
  }
  return {
    title: doc.label || f.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' '), subtitle: `Attached to ${c?.id || 'the case'}`, ref,
    sections: [{ heading: 'Insured', rows: applicant.slice(0, 3) }, { heading: 'Summary', text: ['This document was received with the submission and is held on the case file.'] }]
  };
}

// ---------------------------------------------------------------------------
// A small PDF writer so the download is a real file
// ---------------------------------------------------------------------------
const ascii = (s: string) => s.replace(/[–—]/g, '-').replace(/[·•]/g, '|').replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[^\x20-\x7E]/g, '?');
const esc = (s: string) => ascii(s).replace(/[\\()]/g, '\\$&');
const wrap = (s: string, n: number) => {
  const out: string[] = [];
  let line = '';
  s.split(' ').forEach((w) => { if ((line + ' ' + w).trim().length > n) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); });
  if (line) out.push(line);
  return out;
};

export function dummyPdf(d: DummyDoc): Blob {
  type L = { t: string; size: number; font: 'F1' | 'F2' | 'F3' };
  const lines: L[] = [{ t: d.title, size: 16, font: 'F2' }, { t: d.subtitle, size: 10, font: 'F1' }, { t: d.ref, size: 8, font: 'F1' }, { t: '', size: 10, font: 'F1' }];
  d.sections.forEach((s) => {
    if (s.heading) lines.push({ t: s.heading.toUpperCase(), size: 9, font: 'F2' });
    (s.rows || []).forEach(([k, v]) => wrap(`${k}: ${v}`, 95).forEach((t) => lines.push({ t, size: 10, font: 'F1' })));
    if (s.table) {
      const widths = s.table.head.map((h, i) => Math.min(30, Math.max(h.length, ...s.table!.rows.map((r) => (r[i] || '').length))));
      const row = (r: string[]) => r.map((c, i) => (c || '').slice(0, widths[i]).padEnd(widths[i])).join('  ');
      lines.push({ t: row(s.table.head), size: 7.5, font: 'F3' });
      s.table.rows.forEach((r) => lines.push({ t: row(r), size: 7.5, font: 'F3' }));
    }
    (s.text || []).forEach((p) => wrap(p, 95).forEach((t) => lines.push({ t, size: 10, font: 'F1' })));
    lines.push({ t: '', size: 8, font: 'F1' });
  });
  const pages: L[][] = [];
  let cur: L[] = [];
  let y = 738;
  lines.forEach((l) => {
    const h = l.size * 1.4;
    if (y - h < 54) { pages.push(cur); cur = []; y = 738; }
    cur.push(l);
    y -= h;
  });
  pages.push(cur);

  const objs: string[] = [];
  const add = (body: string) => { objs.push(body); return objs.length; };
  add('<< /Type /Catalog /Pages 2 0 R >>');
  add('PAGES');
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>');
  const kids: number[] = [];
  pages.forEach((pg) => {
    let yy = 738;
    const stream = pg.map((l) => { const s = `BT /${l.font} ${l.size} Tf 54 ${yy.toFixed(1)} Td (${esc(l.t)}) Tj ET`; yy -= l.size * 1.4; return s; }).join('\n');
    const content = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    const page = add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${content} 0 R >>`);
    kids.push(page);
  });
  objs[1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;
  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  objs.forEach((b, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${b}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([out], { type: 'application/pdf' });
}
