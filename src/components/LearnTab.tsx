import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  GraduationCap,
  HelpCircle,
  Lightbulb,
  XCircle,
} from 'lucide-react';
import { AcademyActionTarget, Language, WHEEL_COLORS } from '../types/ratha';
import { ACADEMY_LESSONS } from '../data/academyData';
import { tCopy } from '../data/i18n';

interface LearnTabProps {
  language: Language;
  onDoItNow: (action: AcademyActionTarget) => void;
}

export function LearnTab({ language, onDoItNow }: LearnTabProps) {
  const isHi = language === 'hi';
  const copy = tCopy(language);

  const [openLessonId, setOpenLessonId] = useState<string>(ACADEMY_LESSONS[0].id);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});

  const completedCount = ACADEMY_LESSONS.filter(
    (lesson) => selectedAnswers[lesson.id] === lesson.quiz.correctIndex
  ).length;

  return (
    <div className="space-y-6">
      {/* MapSaarthi Academy Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#A84906] inline-flex items-center gap-1.5">
            <GraduationCap className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {isHi
                ? 'MapSaarthi अकादमी · हर पाठ केवल 2 मिनट'
                : 'MapSaarthi Academy · 5 short lessons (2 min each)'}
            </span>
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C2541]">
            {isHi ? 'MapSaarthi अकादमी' : 'MapSaarthi Academy'}
          </h1>
          <p className="text-sm text-[#46506B]">
            {isHi
              ? 'सरल भाषा में 5 व्यावहारिक पाठ। हर पाठ के अंत में 1 छोटा सवाल और सीधे काम करने का बटन है।'
              : 'Five plain-language 2-minute lessons. Each ends with one quick quiz question and a Do it now button.'}
          </p>
        </div>

        <div
          aria-label={
            isHi
              ? `पूर्ण किए गए पाठ: ${completedCount} में से ${ACADEMY_LESSONS.length}`
              : `Lessons completed: ${completedCount} of ${ACADEMY_LESSONS.length}`
          }
          className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-xl px-4 py-2.5 flex items-center gap-3 self-start sm:self-auto shrink-0"
        >
          <CheckCircle2 className="w-5 h-5 text-[#0D665F] shrink-0" aria-hidden="true" />
          <div className="text-xs sm:text-sm">
            <span className="font-bold text-[#1C2541] tabular-nums">
              {completedCount}/{ACADEMY_LESSONS.length}
            </span>{' '}
            <span className="text-[#46506B]">
              {isHi ? 'क्विज़ पूरे' : 'quizzes passed'}
            </span>
          </div>
        </div>
      </div>

      {/* 5 Interactive Lessons */}
      <div className="space-y-4">
        {ACADEMY_LESSONS.map((lesson) => {
          const isOpen = openLessonId === lesson.id;
          const palette = WHEEL_COLORS[lesson.wheelKey];
          const chosenIdx = selectedAnswers[lesson.id];
          const hasAnswered = typeof chosenIdx === 'number';
          const isCorrect = hasAnswered && chosenIdx === lesson.quiz.correctIndex;
          const title = lesson.title[language];

          return (
            <article
              key={lesson.id}
              className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl overflow-hidden"
            >
              {/* Lesson Header / Accordion Toggle */}
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={`${lesson.id}_body`}
                aria-label={
                  isOpen
                    ? `${isHi ? 'पाठ बंद करें' : 'Collapse lesson'}: ${title}`
                    : `${isHi ? 'पाठ खोलें' : 'Open lesson'}: ${title}`
                }
                onClick={() => setOpenLessonId(isOpen ? '' : lesson.id)}
                className="w-full text-left p-5 sm:p-6 flex items-start justify-between gap-4 hover:bg-[#F6F1E7]/70 transition-colors cursor-pointer"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <span
                    className="w-10 h-10 rounded-xl font-display text-base font-bold tabular-nums flex items-center justify-center shrink-0"
                    style={{ backgroundColor: palette.softHex, color: palette.hex }}
                    aria-hidden="true"
                  >
                    {lesson.number}
                  </span>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold">
                      <span style={{ color: palette.hex }}>
                        {copy.wheels[lesson.wheelKey].name}
                      </span>
                      <span aria-hidden="true" className="text-[#CFC1AA]">·</span>
                      <span className="text-[#46506B] inline-flex items-center gap-1 tabular-nums">
                        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        {isHi ? `${lesson.durationMin} मिनट` : `${lesson.durationMin} min read`}
                      </span>
                      {isCorrect && (
                        <>
                          <span aria-hidden="true" className="text-[#CFC1AA]">·</span>
                          <span className="text-[#0D665F] inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            {isHi ? 'पूरा हुआ' : 'Completed'}
                          </span>
                        </>
                      )}
                    </div>
                    <h2 className="font-display text-lg sm:text-xl font-semibold text-[#1C2541]">
                      {title}
                    </h2>
                    <p className="text-sm text-[#46506B] leading-relaxed">
                      {lesson.summary[language]}
                    </p>
                  </div>
                </div>

                <span className="mt-1 text-[#46506B] shrink-0" aria-hidden="true">
                  {isOpen ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                </span>
              </button>

              {/* Expanded Lesson Body + Quiz + Do It Now */}
              {isOpen && (
                <div
                  id={`${lesson.id}_body`}
                  className="px-5 pb-6 sm:px-6 sm:pb-7 pt-2 border-t border-[#EFE8DA] space-y-5"
                >
                  {/* Key Takeaways */}
                  <div className="space-y-2.5 pt-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-[#46506B] inline-flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-[#A84906]" aria-hidden="true" />
                      <span>{isHi ? '3 ज़रूरी बातें' : '3 things to know'}</span>
                    </h3>
                    <ul className="space-y-2.5">
                      {lesson.keyPoints[language].map((pt, idx) => (
                        <li
                          key={`${lesson.id}_pt_${idx}`}
                          className="flex items-start gap-2.5 text-sm text-[#1C2541] leading-relaxed"
                        >
                          <span
                            className="w-5 h-5 rounded-full text-xs font-bold tabular-nums flex items-center justify-center shrink-0 mt-0.5"
                            style={{ backgroundColor: palette.softHex, color: palette.hex }}
                            aria-hidden="true"
                          >
                            {idx + 1}
                          </span>
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Bharat Local Example */}
                  <div className="rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] p-4 flex items-start gap-2.5">
                    <Lightbulb
                      className="w-4 h-4 text-[#A84906] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <p className="text-xs sm:text-sm text-[#1C2541] leading-relaxed">
                      <strong className="font-semibold">
                        {isHi ? 'असल उदाहरण: ' : 'Real-world example: '}
                      </strong>
                      {lesson.realExample[language]}
                    </p>
                  </div>

                  {/* Quick 1-Question Quiz */}
                  <div className="rounded-2xl bg-[#F6F1E7] border border-[#E4DAC9] p-4 sm:p-5 space-y-3.5">
                    <div className="space-y-1">
                      <p className="text-xs font-semibold uppercase tracking-wide text-[#A84906] inline-flex items-center gap-1.5">
                        <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{isHi ? '1-सवाल जाँच (Quick Quiz)' : 'Quick check (1 question)'}</span>
                      </p>
                      <p className="text-sm sm:text-base font-semibold text-[#1C2541]">
                        {lesson.quiz.question[language]}
                      </p>
                    </div>

                    <div
                      role="radiogroup"
                      aria-label={lesson.quiz.question[language]}
                      className="space-y-2"
                    >
                      {lesson.quiz.options[language].map((opt, optIdx) => {
                        const isSelected = chosenIdx === optIdx;
                        const showCorrect = hasAnswered && optIdx === lesson.quiz.correctIndex;
                        const showWrong = isSelected && optIdx !== lesson.quiz.correctIndex;

                        let btnClasses =
                          'bg-[#FCF9F4] border-[#E4DAC9] text-[#1C2541] hover:bg-[#EFE8DA]';
                        if (showCorrect) {
                          btnClasses = 'bg-[#E6F4F1] border-[#0D665F] text-[#0D665F]';
                        } else if (showWrong) {
                          btnClasses = 'bg-[#FBECE8] border-[#A63824] text-[#7F2315]';
                        }

                        return (
                          <button
                            key={`${lesson.id}_opt_${optIdx}`}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            aria-label={opt}
                            onClick={() =>
                              setSelectedAnswers((prev) => ({
                                ...prev,
                                [lesson.id]: optIdx,
                              }))
                            }
                            className={`w-full min-h-[46px] px-4 py-3 rounded-xl border text-left text-xs sm:text-sm font-medium flex items-center justify-between gap-3 transition-colors cursor-pointer ${btnClasses}`}
                          >
                            <span className="leading-snug">{opt}</span>
                            {showCorrect && (
                              <CheckCircle2
                                className="w-4 h-4 text-[#0D665F] shrink-0"
                                aria-hidden="true"
                              />
                            )}
                            {showWrong && (
                              <XCircle
                                className="w-4 h-4 text-[#A63824] shrink-0"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {hasAnswered && (
                      <div
                        role="status"
                        aria-live="polite"
                        className={`rounded-xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed ${
                          isCorrect
                            ? 'bg-[#E6F4F1] border border-[#0D665F]/30 text-[#0D665F]'
                            : 'bg-[#FFF7ED] border border-[#A84906]/30 text-[#7C2D12]'
                        }`}
                      >
                        {isCorrect
                          ? lesson.quiz.explanation[language]
                          : isHi
                          ? `यह सही विकल्प नहीं है — सही उत्तर ऊपर हरे रंग में दिखाया गया है। ${lesson.quiz.explanation.hi}`
                          : `Not quite — see the highlighted answer above. ${lesson.quiz.explanation.en}`}
                      </div>
                    )}
                  </div>

                  {/* "Do it now" Button -> Opens Matching Task / Agent */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <p className="text-xs text-[#46506B]">
                      {isHi
                        ? 'सीखा हुआ अभी लागू करें — एजेंट आपके लिए ड्राफ़्ट बनाएगा, मंज़ूरी आप देंगे।'
                        : 'Put this lesson into practice — your AI agent drafts it, and you approve.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => onDoItNow(lesson.action)}
                      aria-label={lesson.doItNowLabel[language]}
                      className="min-h-[48px] px-5 py-3 rounded-xl bg-[#A84906] text-white text-sm font-semibold hover:bg-[#873A04] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>{lesson.doItNowLabel[language]}</span>
                      <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
