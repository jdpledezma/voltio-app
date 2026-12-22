import { IconChevronLeft, IconChevronRight } from './Icons';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div class="segmented" role="tablist" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          class={`seg-btn ${value === option.value ? 'is-active' : ''}`}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function PeriodNav({
  label,
  onPrev,
  onNext,
  canNext = true,
}: {
  label: string;
  onPrev: () => void;
  onNext: () => void;
  canNext?: boolean;
}) {
  return (
    <div class="period-nav">
      <button type="button" class="period-arrow" aria-label="Período anterior" onClick={onPrev}>
        <IconChevronLeft size={20} />
      </button>
      <span class="period-label" aria-live="polite">
        {label}
      </span>
      <button
        type="button"
        class="period-arrow"
        aria-label="Período siguiente"
        onClick={onNext}
        disabled={!canNext}
      >
        <IconChevronRight size={20} />
      </button>
    </div>
  );
}
