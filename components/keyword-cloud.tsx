type Props = {
  items: { keyword: string; count: number }[];
};

/**
 * 빈도 기반 배지 클라우드.
 * 빈도가 높을수록 글자가 굵고 진해진다.
 */
export function KeywordCloud({ items }: Props) {
  if (items.length === 0) {
    return (
      <p className="text-sm text-zinc-500 py-6 text-center">
        아직 분석된 키워드가 없어요.
      </p>
    );
  }

  const max = items[0].count;
  const min = items[items.length - 1].count;
  const range = Math.max(1, max - min);

  return (
    <div className="flex flex-wrap gap-1.5 items-baseline">
      {items.map(({ keyword, count }) => {
        const norm = (count - min) / range;
        // 0.85rem ~ 1.5rem
        const size = 0.85 + norm * 0.65;
        // 색상 강도
        const opacity = 0.55 + norm * 0.45;

        return (
          <span
            key={keyword}
            className="inline-flex items-baseline gap-0.5 leading-none"
            style={{
              fontSize: `${size}rem`,
              opacity,
              fontWeight: 400 + Math.round(norm * 300),
            }}
          >
            <span className="text-blue-700 dark:text-blue-400">#</span>
            <span>{keyword}</span>
            <span
              className="text-xs text-zinc-400 ml-0.5"
              style={{ fontSize: `${Math.max(0.65, size * 0.65)}rem` }}
            >
              {count}
            </span>
          </span>
        );
      })}
    </div>
  );
}
