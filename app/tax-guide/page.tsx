import TaxAdvisorGuide from "@/components/TaxAdvisorGuide";

export const metadata = { title: "Tax Advisor Guide — Agent Hub" };

export default function TaxGuidePage() {
  return (
    <div className="min-h-screen bg-gray-950 overflow-y-auto">
      {/* Minimal header */}
      <header className="sticky top-0 z-10 flex items-center gap-3 px-6 py-3 bg-gray-950/90 backdrop-blur border-b border-gray-800">
        <a href="/" className="text-gray-400 hover:text-white text-sm transition-colors">← Agent Hub</a>
        <span className="text-gray-700">/</span>
        <span className="text-gray-300 text-sm font-medium">Tax Advisor Guide</span>
      </header>

      <main className="px-6 pb-16">
        <TaxAdvisorGuide />
      </main>
    </div>
  );
}
