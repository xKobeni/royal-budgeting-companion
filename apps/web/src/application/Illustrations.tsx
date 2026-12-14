import { PiggyBank, Target } from "lucide-react-native";

/** Browser rendering of the exact geometry in native OnboardingIllustrations.tsx.
 * CSS replaces Reanimated; the artwork coordinates and layer order are preserved. */
export function OnboardingIllustration({ page }: { page: number }) {
  return (
    <div
      className={`rbc-illustration rbc-illustration-${page}`}
      role="img"
      aria-label={
        [
          "Know your money wallet illustration",
          "Spend smarter budgeting illustration",
          "Reach your goals savings illustration",
        ][page]
      }
    >
      <svg width="100%" height="100%" viewBox="0 0 280 240" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="onboard-gradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--orchid)" />
            <stop offset="1" stopColor="var(--purple)" />
          </linearGradient>
        </defs>
        <circle cx="140" cy="120" r="99" fill="var(--line)" opacity=".45" />
        <circle cx="140" cy="120" r="79" fill="var(--lavender)" />
        <path d="M224 57l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" fill="var(--orchid)" />
        <path d="M52 155l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="var(--orchid)" />
        {page === 0 && (
          <>
            <path
              d="M74 88l13-23 96-12 14 35"
              fill="var(--paper)"
              stroke="var(--plum)"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <rect x="63" y="88" width="154" height="99" rx="22" fill="url(#onboard-gradient)" />
            <rect x="161" y="113" width="62" height="36" rx="12" fill="var(--plum)" />
            <circle cx="173" cy="131" r="4" fill="white" />
            <path
              d="M81 165h32"
              stroke="white"
              strokeWidth="3"
              strokeLinecap="round"
              opacity=".75"
            />
            <circle
              cx="140"
              cy="53"
              r="27"
              fill="var(--paper)"
              stroke="var(--purple)"
              strokeWidth="3"
            />
            <circle cx="140" cy="53" r="21" fill="var(--lavender)" />
            <text
              x="140"
              y="63"
              fontSize="28"
              fontWeight="700"
              fill="var(--purple)"
              textAnchor="middle"
            >
              ₱
            </text>
          </>
        )}
        {page === 1 && (
          <>
            <rect
              x="54"
              y="54"
              width="172"
              height="139"
              rx="22"
              fill="var(--paper)"
              stroke="var(--line)"
              strokeWidth="2"
            />
            <text x="72" y="79" fontSize="12" fill="var(--subtle)">
              This month
            </text>
            <text x="72" y="103" fontSize="22" fontWeight="700" fill="var(--ink)">
              ₱3,500
            </text>
            <rect x="72" y="116" width="136" height="11" rx="5.5" fill="var(--lavender)" />
            <rect x="72" y="116" width="104" height="11" rx="5.5" fill="var(--purple)" />
            <rect x="76" y="153" width="20" height="23" rx="6" fill="var(--lavender)" />
            <rect
              x="110"
              y="143"
              width="20"
              height="33"
              rx="6"
              fill="var(--orchid)"
              opacity=".65"
            />
            <rect x="144" y="133" width="20" height="43" rx="6" fill="var(--orchid)" />
            <rect x="178" y="139" width="20" height="37" rx="6" fill="var(--purple)" />
            <circle cx="208" cy="56" r="22" fill="var(--plum)" />
            <path
              d="M199 56l7 7 12-14"
              stroke="white"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}
        {page === 2 && (
          <>
            <rect x="188" y="126" width="38" height="33" rx="11" fill="var(--plum)" />
            <circle cx="183" cy="121" r="4.5" fill="white" />
          </>
        )}
      </svg>
      {page === 2 && (
        <>
          <div className="rbc-goal-pig">
            <PiggyBank size="100%" color="var(--purple)" strokeWidth={1.8} />
          </div>
          <div className="rbc-goal-coin">₱</div>
          <div className="rbc-goal-target">
            <Target size="55%" color="var(--purple)" strokeWidth={2.2} />
          </div>
        </>
      )}
    </div>
  );
}
