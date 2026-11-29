import { useState } from 'react';
import { ArrowRight, Box, Building2, CheckCircle2, Coffee, Moon, ShieldCheck, Sun } from 'lucide-react';
import { Language, StorefrontLighting, WHEEL_COLORS, WHEEL_SPOKES, WheelKey } from '../types/ratha';
import { tCopy } from '../data/i18n';
import {
  DEMO_BUSINESS_EN,
  DEMO_BUSINESS_HI,
  DemoStorefrontPresetId,
  getDemoScores,
  getDemoStorefrontPresets,
} from '../data/demoData';
import { LanguageToggle } from './LanguageToggle';
import { Storefront3DTile } from './Storefront3DTile';

interface LandingScreenProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onStartRathaCheck: () => void;
  onTryDemo: (open3D?: boolean) => void;
  onOpenAbout: () => void;
  onOpenGovernance: () => void;
  authLoading: boolean;
  authError: string | null;
}

export function LandingScreen({
  language,
  onLanguageChange,
  onStartRathaCheck,
  onTryDemo,
  onOpenAbout,
  onOpenGovernance,
  authLoading,
  authError,
}: LandingScreenProps) {
  const copy = tCopy(language);
  const isHi = language === 'hi';
  const [heroPreset, setHeroPreset] = useState<DemoStorefrontPresetId>('dental');
  const [heroLighting, setHeroLighting] = useState<StorefrontLighting>('daylight');
  const [heroTilt, setHeroTilt] = useState({ rotateX: 4, rotateY: -6 });

  const demoPresets = getDemoStorefrontPresets(language);
  const activeHeroPreset = demoPresets[heroPreset];
  const activeHeroTile = activeHeroPreset.tiles[heroLighting];
  const demoBusiness = isHi ? DEMO_BUSINESS_HI : DEMO_BUSINESS_EN;
  const demoLatest = getDemoScores(language)[0];

  const wheelKeys: WheelKey[] = ['found', 'chosen', 'contacted'];

  return (
    <div className="min-h-screen bg-[#F6F1E7] text-[#1C2541]">
      {/* Strict 3-zone Top Bar Contract (flexible height for large font accessibility) */}
      <header className="sticky top-0 z-30 bg-[#F6F1E7]/95 backdrop-blur-md border-b border-[#E4DAC9]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 min-h-[4rem] py-2 flex flex-wrap items-center justify-between gap-4">
          <a
            href="#top"
            className="font-display text-xl font-bold tracking-tight text-[#1C2541] whitespace-nowrap shrink-0"
          >
            {copy.brand}
          </a>

          <nav
            aria-label={language === 'hi' ? 'मुख्य नेविगेशन' : 'Landing navigation'}
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#384466]"
          >
            <a
              href="#storefront-3d"
              className="hover:text-[#1C2541] transition-colors whitespace-nowrap shrink-0"
            >
              {isHi ? '3D दुकान दृश्य' : '3D Storefront'}
            </a>
            <a
              href="#ratha"
              className="hover:text-[#1C2541] transition-colors whitespace-nowrap shrink-0"
            >
              {copy.navRatha}
            </a>
            <a
              href="#golden-rule"
              className="hover:text-[#1C2541] transition-colors whitespace-nowrap shrink-0"
            >
              {copy.navRule}
            </a>
            <button
              type="button"
              onClick={onOpenGovernance}
              aria-label={
                language === 'hi'
                  ? 'यूनिवर्सल गवर्नेंस कोर इंजन खोलें'
                  : 'Open Universal Governance Core Engine'
              }
              className="hover:text-[#1C2541] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {language === 'hi' ? 'गवर्नेंस' : 'Governance'}
            </button>
            <button
              type="button"
              onClick={onOpenAbout}
              aria-label={language === 'hi' ? 'MapSaarthi के बारे में पढ़ें' : 'Read about MapSaarthi'}
              className="hover:text-[#1C2541] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {language === 'hi' ? 'हमारे बारे में' : 'About'}
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <LanguageToggle language={language} onChange={onLanguageChange} />
            <button
              type="button"
              onClick={onStartRathaCheck}
              disabled={authLoading}
              aria-label={copy.signIn}
              className="hidden sm:inline-flex items-center justify-center min-h-[42px] px-4 py-2 rounded-xl bg-[#1C2541] text-[#FCF9F4] text-sm font-semibold hover:bg-[#151C33] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {authLoading ? copy.signingIn : copy.signIn}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Hero Split */}
        <section className="py-10 sm:py-16 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <p className="text-sm font-semibold text-[#A84906]">
              {copy.tagline} <span aria-hidden="true" className="mx-1.5 text-[#CFC1AA]">·</span>{' '}
              <span className="text-[#46506B] font-medium">{copy.subBrand}</span>
            </p>

            <h1 className="font-display text-[clamp(2.15rem,4.5vw,3.45rem)] leading-[1.12] font-semibold text-[#1C2541] text-balance max-w-2xl">
              {copy.heroHeadline}
            </h1>

            <p className="text-base sm:text-lg text-[#384466] leading-relaxed max-w-xl">
              {copy.heroBody}
            </p>

            {authError && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-[#FBECE8] border border-[#A63824]/30 text-sm text-[#7F2315]"
              >
                {authError}
              </div>
            )}

            <div className="flex flex-wrap items-stretch sm:items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onTryDemo(true)}
                aria-label={isHi ? 'इंटरैक्टिव 3D दुकान दृश्य खोलें' : 'Open interactive 3D Storefront View demo'}
                className="min-h-[52px] px-6 py-3.5 rounded-xl bg-[#A84906] text-white font-semibold text-base hover:bg-[#873A04] active:scale-[0.99] transition-all inline-flex items-center justify-center gap-2.5 cursor-pointer"
              >
                <Box className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{isHi ? '3D दुकान दृश्य आज़माएँ' : 'Try 3D Storefront View'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onStartRathaCheck}
                disabled={authLoading}
                aria-label={copy.ctaStart}
                className="min-h-[52px] px-5 py-3.5 rounded-xl bg-[#1C2541] text-[#FCF9F4] font-semibold text-base hover:bg-[#151C33] active:scale-[0.99] transition-all inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <span>{authLoading ? copy.signingIn : copy.ctaStart}</span>
              </button>

              <button
                type="button"
                onClick={() => onTryDemo(false)}
                aria-label={copy.ctaDemo}
                className="min-h-[52px] px-5 py-3.5 rounded-xl bg-[#FCF9F4] text-[#1C2541] border border-[#1C2541]/25 font-semibold text-sm hover:bg-[#EFE8DA] active:scale-[0.99] transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{copy.ctaDemo}</span>
              </button>
            </div>

            <p className="text-xs sm:text-sm text-[#46506B] pt-1">{copy.heroCaption}</p>
          </div>

          {/* Interactive Photorealistic 3D Storefront Diorama Preview Right Column */}
          <div className="lg:col-span-5 flex flex-col space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-xl bg-[#FCF9F4] border border-[#E4DAC9] p-1">
                <button
                  type="button"
                  aria-pressed={heroPreset === 'dental'}
                  onClick={() => setHeroPreset('dental')}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    heroPreset === 'dental'
                      ? 'bg-[#1C2541] text-[#FCF9F4]'
                      : 'text-[#384466] hover:text-[#1C2541]'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{isHi ? 'क्लिनिक' : 'Clinic'}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={heroPreset === 'cafe'}
                  onClick={() => setHeroPreset('cafe')}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    heroPreset === 'cafe'
                      ? 'bg-[#1C2541] text-[#FCF9F4]'
                      : 'text-[#384466] hover:text-[#1C2541]'
                  }`}
                >
                  <Coffee className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{isHi ? 'कैफ़े' : 'Café'}</span>
                </button>
              </div>

              <div className="inline-flex rounded-xl bg-[#FCF9F4] border border-[#E4DAC9] p-1">
                <button
                  type="button"
                  aria-pressed={heroLighting === 'daylight'}
                  onClick={() => setHeroLighting('daylight')}
                  aria-label={isHi ? 'दिन की रौनक' : 'Daylight Bustle'}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                    heroLighting === 'daylight'
                      ? 'bg-[#A84906] text-white'
                      : 'text-[#384466] hover:text-[#1C2541]'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{isHi ? 'दिन' : 'Day'}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={heroLighting === 'evening'}
                  onClick={() => setHeroLighting('evening')}
                  aria-label={isHi ? 'शाम की रोशनी' : 'Evening Glamour'}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                    heroLighting === 'evening'
                      ? 'bg-[#1C2541] text-[#FCF9F4]'
                      : 'text-[#384466] hover:text-[#1C2541]'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{isHi ? 'शाम' : 'Evening'}</span>
                </button>
              </div>
            </div>

            <div
              onPointerMove={(e) => {
                if (e.pointerType !== 'mouse') return;
                const rect = e.currentTarget.getBoundingClientRect();
                const relX = (e.clientX - rect.left) / rect.width - 0.5;
                const relY = (e.clientY - rect.top) / rect.height - 0.5;
                setHeroTilt({
                  rotateX: Number((-relY * 12).toFixed(2)),
                  rotateY: Number((relX * 14).toFixed(2)),
                });
              }}
              onPointerLeave={() => setHeroTilt({ rotateX: 4, rotateY: -6 })}
              className={`relative aspect-square w-full rounded-2xl overflow-hidden border border-[#E4DAC9] ${
                heroLighting === 'evening' ? 'bg-[#E9E1D3]' : 'bg-[#F6F1E7]'
              }`}
            >
              <div
                className="w-full h-full will-change-transform transition-transform duration-200 ease-out"
                style={{
                  transform: `perspective(1000px) rotateX(${heroTilt.rotateX}deg) rotateY(${heroTilt.rotateY}deg) scale(1.03)`,
                }}
              >
                <img
                  src={activeHeroTile.imageUrl}
                  alt={
                    isHi
                      ? `${activeHeroPreset.name} का इंटरैक्टिव 3D स्टोरफ्रंट मैप टाइल`
                      : `Interactive photorealistic 3D storefront map tile for ${activeHeroPreset.name}`
                  }
                  className="w-full h-full object-cover block"
                />
              </div>

              <div className="absolute top-3 left-3 bg-[#1C2541]/92 text-[#FCF9F4] text-[11px] font-semibold px-2.5 py-1 rounded-md">
                {isHi ? 'AI-निर्मित 3D प्रीव्यू' : 'AI-generated 3D preview'}
              </div>

              <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-[#151C33]/88 via-[#151C33]/45 to-transparent text-[#FCF9F4] flex items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#F5AD3B]">
                    {isHi ? '3D रथ दृश्य · गोमती नगर, लखनऊ' : '3D Chariot View · Gomti Nagar, Lucknow'}
                  </p>
                  <p className="text-sm font-semibold mt-0.5">{activeHeroPreset.name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onTryDemo(true)}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#FCF9F4] text-[#1C2541] text-xs font-semibold hover:bg-[#EFE8DA] whitespace-nowrap cursor-pointer shrink-0"
                >
                  {isHi ? 'पूरा 3D खोलें' : 'Open full 3D'}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Live Interactive 3D Storefront & Map Tile Playground right on Landing */}
        <section id="storefront-3d" className="py-10 sm:py-14 border-t border-[#E4DAC9] space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1.5 max-w-2xl">
              <p className="text-xs font-semibold text-[#A84906]">
                {isHi
                  ? '3D रथ दृश्य · इंटरैक्टिव लाइव प्रीव्यू (साइन-इन के बिना आज़माएँ)'
                  : '3D Chariot View · Interactive live preview (no sign-in needed)'}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C2541] text-balance">
                {isHi
                  ? 'अपनी दुकान को इंटरैक्टिव 3D मैप टाइल में देखें'
                  : 'Explore your storefront as an interactive 3D map tile'}
              </h2>
              <p className="text-sm sm:text-base text-[#384466] leading-relaxed">
                {isHi
                  ? 'माउस या उंगली से घुमाएँ, दिन/शाम की रोशनी बदलें, क्लिनिक या कैफ़े सैंपल चुनें और किसी भी रथ तीली पिन पर टैप करें।'
                  : 'Drag to orbit & zoom, toggle Daylight Bustle vs. Evening Glamour, switch between Clinic & Café samples, and tap any Ratha spoke pin.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onTryDemo(true)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1C2541] text-[#FCF9F4] text-xs sm:text-sm font-semibold hover:bg-[#151C33] inline-flex items-center gap-2 self-start sm:self-auto whitespace-nowrap cursor-pointer"
            >
              <span>{isHi ? 'पूरे डैशबोर्ड में खोलें' : 'Open in full dashboard'}</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          </div>

          <div className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-5 sm:p-8">
            <Storefront3DTile
              language={language}
              business={demoBusiness}
              spokes={demoLatest.spokes}
              rathaScore={demoLatest.rathaScore}
              isDemo={true}
              onDraftForSpoke={() => onTryDemo(false)}
            />
          </div>
        </section>

        {/* Section 2: The 3 Wheels of the Digital Ratha */}
        <section id="ratha" className="py-12 sm:py-16 border-t border-[#E4DAC9]">
          <div className="max-w-2xl space-y-3 mb-8">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C2541] text-balance">
              {copy.rathaSectionTitle}
            </h2>
            <p className="text-sm sm:text-base text-[#384466] leading-relaxed">
              {copy.rathaSectionSub}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {wheelKeys.map((wheel) => {
              const palette = WHEEL_COLORS[wheel];
              const wheelCopy = copy.wheels[wheel];
              const spokesList = WHEEL_SPOKES[wheel];

              return (
                <div
                  key={wheel}
                  className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-6 flex flex-col justify-between space-y-5"
                >
                  <div className="space-y-2">
                    <p
                      className="text-xs font-semibold tracking-wide"
                      style={{ color: palette.hex }}
                    >
                      {spokesList.length} {copy.spokesLabel}
                    </p>
                    <h3 className="font-display text-xl font-semibold text-[#1C2541]">
                      {wheelCopy.name}
                    </h3>
                    <p className="text-sm text-[#434E6B] leading-relaxed">
                      {wheelCopy.plainDesc}
                    </p>
                  </div>

                  <ul className="space-y-2 pt-3 border-t border-[#EFE8DA]">
                    {spokesList.map((spokeKey) => (
                      <li
                        key={spokeKey}
                        className="flex items-center gap-2.5 text-sm font-medium text-[#1C2541]"
                      >
                        <CheckCircle2
                          className="w-4 h-4 shrink-0"
                          style={{ color: palette.hex }}
                        />
                        <span>{copy.spokes[spokeKey].full}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>

        {/* Section 3: The Golden Rule */}
        <section id="golden-rule" className="py-12 sm:py-16 border-t border-[#E4DAC9]">
          <div className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-6 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#C2590A]">
                <ShieldCheck className="w-5 h-5 shrink-0" />
                <span>{copy.navRule}</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C2541] text-balance">
                {copy.goldenRuleTitle}
              </h2>
              <p className="text-sm sm:text-base text-[#384466] leading-relaxed">
                {copy.goldenRuleBody}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onOpenGovernance}
                aria-label={
                  isHi
                    ? 'यूनिवर्सल गवर्नेंस कोर इंजन खोलें'
                    : 'Open Universal Governance Core Engine'
                }
                className="min-h-[48px] px-5 py-3 rounded-xl bg-[#1C2541] text-[#FCF9F4] font-semibold text-sm hover:bg-[#151C33] transition-colors whitespace-nowrap cursor-pointer"
              >
                {isHi ? 'गवर्नेंस कोर इंजन देखें' : 'Open Governance Engine'}
              </button>
              <button
                type="button"
                onClick={() => onTryDemo(false)}
                aria-label={copy.ctaDemo}
                className="min-h-[48px] px-6 py-3 rounded-xl bg-[#A84906] text-white font-semibold text-sm hover:bg-[#873A04] transition-colors whitespace-nowrap cursor-pointer"
              >
                {copy.ctaDemo}
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E4DAC9] mt-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#46506B]">
          <span>
            {copy.brand} · {copy.tagline}
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onOpenGovernance}
              className="font-semibold text-[#1C2541] hover:underline cursor-pointer"
            >
              {language === 'hi' ? 'गवर्नेंस कोर इंजन' : 'Governance Core Engine'}
            </button>
            <button
              type="button"
              onClick={onOpenAbout}
              aria-label={language === 'hi' ? 'MapSaarthi के बारे में पेज खोलें' : 'Open About MapSaarthi page'}
              className="font-semibold text-[#A84906] hover:underline cursor-pointer"
            >
              {language === 'hi' ? 'MapSaarthi के बारे में' : 'About MapSaarthi'}
            </button>
            <span>
              {language === 'hi'
                ? 'गूगल साइन-इन और फ़ायरस्टोर द्वारा सुरक्षित'
                : 'Private by design · Every public action awaits your approval'}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
