import { QUESTION_TYPE_LABELS, type Question } from '@/lib/types'

const TFNG_OPTIONS = ['TRUE', 'FALSE', 'NOT GIVEN'] as const

export function QuestionCard({
  question,
  number,
  value,
  onChange,
}: {
  question: Question
  number: number
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="rounded-xl border border-line bg-panel p-4">
      <div className="flex items-baseline gap-2">
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ink text-[11px] tabular-nums text-white">
          {number}
        </span>
        <span className="text-[11px] text-muted">{QUESTION_TYPE_LABELS[question.type]}</span>
      </div>

      <p className="mt-2 text-sm leading-relaxed text-ink">{question.prompt}</p>

      <div className="mt-3">
        {question.type === 'tfng' ? (
          <div className="flex flex-wrap gap-2">
            {TFNG_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => onChange(value === option ? '' : option)}
                className={[
                  'rounded-lg border px-3 py-1.5 text-xs font-medium tracking-wide transition-colors',
                  value === option
                    ? 'border-accent bg-accent text-white'
                    : 'border-line bg-paper text-muted hover:border-accent/60 hover:text-ink',
                ].join(' ')}
              >
                {option}
              </button>
            ))}
          </div>
        ) : question.type === 'gapfill' ? (
          <input
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder="填写答案"
            autoComplete="off"
            spellCheck={false}
            className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink outline-none transition-colors placeholder:text-muted/60 focus:border-accent focus:bg-panel"
          />
        ) : (
          <div className="space-y-1.5">
            {(question.options ?? []).map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => onChange(value === option.key ? '' : option.key)}
                className={[
                  'flex w-full items-start gap-2.5 rounded-lg border px-3 py-2 text-left text-sm transition-colors',
                  value === option.key
                    ? 'border-accent bg-accent-soft text-ink'
                    : 'border-line bg-paper text-muted hover:border-accent/60 hover:text-ink',
                ].join(' ')}
              >
                <span
                  className={[
                    'mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border text-[10px]',
                    value === option.key
                      ? 'border-accent bg-accent text-white'
                      : 'border-line text-muted',
                  ].join(' ')}
                >
                  {option.key}
                </span>
                <span className="leading-relaxed">{option.text}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
