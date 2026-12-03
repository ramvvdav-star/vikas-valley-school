import { Download, FileCheck2, Printer } from 'lucide-react';
import { PageHero } from '../components/PageHero';
import { ACADEMIC_WINGS, DISCLOSURE_PLACEHOLDER_DOCS, FACILITIES } from '../data/schoolData';
import { DownloadItem, useSiteData } from '../context/SiteDataContext';
import { usePageMeta } from '../hooks/usePageMeta';

export default function DownloadsPage() {
  const { downloads, schoolProfile, admissionsConfig, events } = useSiteData();

  usePageMeta({
    title: `Downloads & Forms | ${schoolProfile.name}`,
    description: `Download prospectus summaries, admission checklists, academic calendar highlights, and disclosure templates from ${schoolProfile.name}.`,
  });

  const handleDownloadPrintable = (item: DownloadItem) => {
    const win = window.open('', '_blank', 'noopener,noreferrer,width=900,height=720');
    if (!win) return;

    let bodyHtml = '';
    if (item.id === 'dl-prospectus') {
      bodyHtml = `
        <h2>School Information Prospectus</h2>
        <p><strong>Institution:</strong> ${schoolProfile.name}</p>
        <p><strong>Motto:</strong> ${schoolProfile.motto}</p>
        <p><strong>Campus Address:</strong> ${schoolProfile.campusAddress}</p>
        <p><strong>Board Affiliation:</strong> ${schoolProfile.affiliationBoard} (${schoolProfile.affiliationNumber})</p>
        <h3>Academic Wings</h3>
        <ul>${ACADEMIC_WINGS.map((w) => `<li><strong>${w.title} (${w.grades}):</strong> ${w.summary}</li>`).join('')}</ul>
        <h3>Core Campus Facilities</h3>
        <ul>${FACILITIES.map((f) => `<li><strong>${f.shortTitle}:</strong> ${f.summary}</li>`).join('')}</ul>
      `;
    } else if (item.id === 'dl-calendar') {
      bodyHtml = `
        <h2>Annual Academic & Event Calendar</h2>
        <p><strong>Session:</strong> ${admissionsConfig.sessionLabel}</p>
        <table>
          <thead><tr><th>Event</th><th>Date</th><th>Time</th><th>Venue</th><th>Category</th></tr></thead>
          <tbody>
            ${events.map((ev) => `<tr><td>${ev.title}</td><td>${ev.date}</td><td>${ev.time}</td><td>${ev.venue}</td><td>${ev.category}</td></tr>`).join('')}
          </tbody>
        </table>
      `;
    } else if (item.id === 'dl-disclosure') {
      bodyHtml = `
        <h2>Mandatory Public Disclosure Dossier (Template)</h2>
        <p><strong>School Name:</strong> ${schoolProfile.name}</p>
        <p><strong>Affiliation No.:</strong> ${schoolProfile.affiliationNumber} | <strong>School Code:</strong> ${schoolProfile.schoolCode}</p>
        <p><strong>Managing Trust:</strong> ${schoolProfile.managingTrust}</p>
        <p><strong>Principal:</strong> ${schoolProfile.principalName}</p>
        <table>
          <thead><tr><th>Category</th><th>Document Title</th><th>Status</th></tr></thead>
          <tbody>
            ${DISCLOSURE_PLACEHOLDER_DOCS.map((d) => `<tr><td>${d.category}</td><td>${d.title}</td><td>${d.status}</td></tr>`).join('')}
          </tbody>
        </table>
      `;
    } else {
      bodyHtml = `
        <h2>${item.title}</h2>
        <p>${item.summary}</p>
        <h3>Required Admission Documents</h3>
        <ul>${admissionsConfig.requiredDocuments.map((d) => `<li>${d}</li>`).join('')}</ul>
        <h3>Admission Guidelines</h3>
        <ol>${admissionsConfig.guidelines.map((g) => `<li>${g}</li>`).join('')}</ol>
      `;
    }

    win.document.write(`<!doctype html>
      <html>
        <head>
          <title>${item.title} - ${schoolProfile.name}</title>
          <style>
            body { font-family: Arial, sans-serif; color: #14221E; padding: 36px; line-height: 1.55; }
            .hdr { border-bottom: 2px solid #14332B; padding-bottom: 12px; margin-bottom: 20px; }
            .hdr h1 { margin: 0; color: #14332B; font-size: 22px; }
            .hdr p { margin: 4px 0 0; color: #4A5A54; font-size: 12px; }
            table { width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 13px; }
            th, td { border: 1px solid #D7D1C5; padding: 8px 10px; text-align: left; }
            th { background: #F7F5F0; color: #14332B; }
            h2 { color: #14332B; font-size: 18px; }
            h3 { color: #1D5C48; font-size: 14px; margin-top: 18px; }
            .btn { margin-top: 24px; padding: 8px 16px; background: #14332B; color: #fff; border: 0; border-radius: 4px; cursor: pointer; }
            @media print { .btn { display: none; } }
          </style>
        </head>
        <body>
          <div class="hdr">
            <h1>${schoolProfile.name}</h1>
            <p>${schoolProfile.campusAddress} · ${schoolProfile.primaryEmail}</p>
          </div>
          ${bodyHtml}
          <button class="btn" onclick="window.print()">Print / Save as PDF</button>
        </body>
      </html>`);
    win.document.close();
  };

  return (
    <div>
      <PageHero
        kicker="Resource Desk"
        title="Downloads & Printable Forms"
        description={`Official school information summaries, admission document checklists, academic schedules, and disclosure templates from ${schoolProfile.name}.`}
        breadcrumbs={[{ label: 'Downloads' }]}
      />

      <section className="py-14 lg:py-20 bg-[#F7F5F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {downloads.map((dl) => (
              <article key={dl.id} className="bg-white border border-[#E4DFD4] rounded-md p-6 sm:p-7 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs mb-3">
                    <span className="font-semibold text-[#B8862D] uppercase tracking-wider">{dl.category}</span>
                    <span className="text-[#4A5A54]">{dl.updatedLabel}</span>
                  </div>
                  <div className="flex items-start gap-3">
                    <FileCheck2 className="w-5 h-5 text-[#1D5C48] shrink-0 mt-1" />
                    <div>
                      <h2 className="font-serif text-xl font-semibold text-[#14332B]">{dl.title}</h2>
                      <p className="mt-2 text-sm text-[#4A5A54] leading-relaxed">{dl.summary}</p>
                    </div>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-[#E4DFD4] flex items-center justify-between gap-3">
                  <span className="text-xs font-mono text-[#4A5A54]">{dl.format}</span>
                  <button
                    type="button"
                    onClick={() => handleDownloadPrintable(dl)}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[#14332B] hover:bg-[#0C211C] text-white text-xs font-semibold rounded-md transition-colors whitespace-nowrap"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Open &amp; Print / Save PDF
                  </button>
                </div>
              </article>
            ))}
          </div>

          <div className="mt-10 bg-white border border-[#E4DFD4] rounded-md p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Download className="w-5 h-5 text-[#B8862D] shrink-0 mt-0.5" />
              <p className="text-sm text-[#4A5A54]">
                Official stamped PDF certificates uploaded by School Administration can also be linked directly to Circulars and the Mandatory Disclosure Portal.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
