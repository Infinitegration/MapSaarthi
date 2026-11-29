import { Clock, ExternalLink, HelpCircle, MapPin, MessageCircle, Quote, Sparkles } from 'lucide-react';
import { Language, WebsitePreviewData } from '../types/ratha';

interface WebsitePreviewViewProps {
  site: WebsitePreviewData;
  language: Language;
  standalone?: boolean;
  onBackToApp?: () => void;
}

function buildWhatsappHref(phone: string, message: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  const encoded = encodeURIComponent(message || 'Namaste, I found your page and would like to connect.');
  if (digits.length >= 8) {
    return `https://wa.me/${digits}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

export function WebsitePreviewView({
  site,
  language,
  standalone = false,
  onBackToApp,
}: WebsitePreviewViewProps) {
  const isHi = language === 'hi';
  const waHref = buildWhatsappHref(site.whatsappNumber || '', site.whatsappMessage || '');
  const mapsQuery = encodeURIComponent(
    site.mapQuery || `${site.businessName}, ${site.locality}, ${site.city}`
  );
  const mapsSearchUrl = `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`;
  const mapsEmbedUrl = `https://maps.google.com/maps?q=${mapsQuery}&t=&z=14&ie=UTF8&iwloc=&output=embed`;

  return (
    <div
      className={
        standalone
          ? 'min-h-screen bg-[#F6F1E7] text-[#1C2541]'
          : 'rounded-2xl border border-[#E4DAC9] bg-[#F6F1E7] text-[#1C2541] overflow-hidden'
      }
    >
      {/* Top Bar */}
      <header className="bg-[#FCF9F4] border-b border-[#E4DAC9] px-5 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#5E6882]">
            {site.category}
            {(site.locality || site.city) && (
              <>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span>
                  {[site.locality, site.city].filter(Boolean).join(', ')}
                </span>
              </>
            )}
          </p>
          <p className="font-display text-lg sm:text-xl font-bold text-[#1C2541] truncate">
            {site.businessName}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {standalone && onBackToApp && (
            <button
              type="button"
              onClick={onBackToApp}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#E4DAC9] bg-[#F6F1E7] text-xs font-semibold text-[#1C2541] hover:bg-[#EFE8DA] cursor-pointer"
            >
              {isHi ? 'MapSaarthi खोलें' : 'Open MapSaarthi'}
            </button>
          )}
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0F766E] text-white text-xs sm:text-sm font-semibold hover:bg-[#0B5D57] inline-flex items-center gap-2 whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>{site.ctaLabel || (isHi ? 'व्हाट्सएप करें' : 'WhatsApp')}</span>
          </a>
        </div>
      </header>

      <div className={standalone ? 'max-w-4xl mx-auto px-5 sm:px-8 py-8 space-y-8' : 'p-5 sm:p-7 space-y-7'}>
        {/* Hero Section */}
        <section className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-6 sm:p-8 space-y-4">
          <p className="text-xs font-semibold text-[#C2590A]">
            {isHi ? 'आपका विश्वसनीय लोकल बिज़नेस' : 'Your trusted neighbourhood choice'}
            {site.locality ? ` · ${site.locality}` : ''}
          </p>
          <h1 className="font-display text-2xl sm:text-4xl font-semibold text-[#1C2541] leading-tight">
            {site.heroHeadline}
          </h1>
          <p className="text-sm sm:text-base text-[#434E6B] leading-relaxed max-w-2xl">
            {site.heroSubheadline}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[48px] px-6 py-3 rounded-xl bg-[#C2590A] text-white text-sm font-semibold hover:bg-[#9A4407] inline-flex items-center gap-2"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>{site.ctaLabel || (isHi ? 'व्हाट्सएप पर संपर्क करें' : 'Message on WhatsApp')}</span>
            </a>
            <a
              href={mapsSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[48px] px-5 py-3 rounded-xl bg-[#F6F1E7] border border-[#1C2541]/25 text-sm font-semibold text-[#1C2541] hover:bg-[#EFE8DA] inline-flex items-center gap-2"
            >
              <MapPin className="w-4 h-4 text-[#C2590A] shrink-0" />
              <span>{isHi ? 'गूगल मैप्स दिशा देखें' : 'Get directions'}</span>
            </a>
          </div>
          {site.hoursNote && (
            <p className="text-xs text-[#5E6882] flex items-center gap-1.5 pt-1">
              <Clock className="w-3.5 h-3.5 shrink-0 text-[#0F766E]" />
              <span>{site.hoursNote}</span>
            </p>
          )}
        </section>

        {/* Services Section */}
        {site.services.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#C2590A] shrink-0" />
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#1C2541]">
                {isHi ? 'हमारी सेवाएँ' : 'Our services'}
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {site.services.map((srv, idx) => (
                <div
                  key={`${srv.name}_${idx}`}
                  className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-5 space-y-2"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="font-display text-base sm:text-lg font-semibold text-[#1C2541]">
                      {srv.name}
                    </h3>
                    {srv.priceNote && (
                      <span className="text-xs font-semibold text-[#0F766E] whitespace-nowrap shrink-0">
                        {srv.priceNote}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[#434E6B] leading-relaxed">{srv.description}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Reviews / Customer Highlights Section */}
        {site.reviewHighlights.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Quote className="w-4 h-4 text-[#B8432E] shrink-0" />
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#1C2541]">
                {isHi ? 'ग्राहकों का अनुभव' : 'What customers appreciate'}
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {site.reviewHighlights.map((rev, idx) => (
                <blockquote
                  key={`${rev.author}_${idx}`}
                  className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-5 space-y-2.5"
                >
                  <p className="text-sm text-[#1C2541] leading-relaxed">“{rev.quote}”</p>
                  <footer className="text-xs font-semibold text-[#5E6882]">— {rev.author}</footer>
                </blockquote>
              ))}
            </div>
          </section>
        )}

        {/* FAQs Section */}
        {site.faqs.length > 0 && (
          <section className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-[#3730A3] shrink-0" />
              <h2 className="font-display text-xl font-semibold text-[#1C2541]">
                {isHi ? 'आम सवाल-जवाब (FAQ)' : 'Common questions'}
              </h2>
            </div>
            <div className="divide-y divide-[#EFE8DA]">
              {site.faqs.map((faq, idx) => (
                <div key={`${faq.question}_${idx}`} className="py-3.5 first:pt-0 last:pb-0 space-y-1">
                  <h3 className="text-sm sm:text-base font-semibold text-[#1C2541]">
                    {faq.question}
                  </h3>
                  <p className="text-sm text-[#434E6B] leading-relaxed">{faq.answer}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Location Map & WhatsApp Footer */}
        <section className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="font-display text-xl font-semibold text-[#1C2541]">
                {isHi ? 'पता और लोकेशन मैप' : 'Visit or message us'}
              </h2>
              <p className="text-sm text-[#434E6B]">{site.addressNote}</p>
              {site.hoursNote && <p className="text-xs text-[#5E6882]">{site.hoursNote}</p>}
            </div>
            <a
              href={mapsSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-xs font-semibold text-[#1C2541] hover:bg-[#EFE8DA] inline-flex items-center gap-1.5"
            >
              <span>{isHi ? 'गूगल मैप्स में खोलें' : 'Open in Google Maps'}</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#C2590A]" />
            </a>
          </div>

          <div className="rounded-xl overflow-hidden border border-[#E4DAC9] bg-[#EFE8DA] h-56">
            <iframe
              title={`${site.businessName} map`}
              src={mapsEmbedUrl}
              className="w-full h-full border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>

          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#0B5D57] inline-flex items-center justify-center gap-2"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>{site.ctaLabel || (isHi ? 'व्हाट्सएप पर मैसेज भेजें' : 'Chat on WhatsApp')}</span>
          </a>
        </section>

        <footer className="text-center text-xs text-[#5E6882] pb-2">
          {isHi
            ? `${site.businessName} · MapSaarthi वन-पेज प्रीव्यू`
            : `${site.businessName} · One-page preview created with MapSaarthi`}
        </footer>
      </div>
    </div>
  );
}
