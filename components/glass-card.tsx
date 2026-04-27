import { cn } from "@/lib/utils";

type Tone = "default" | "quiet" | "amber" | "coral" | "emerald";

type Props = React.HTMLAttributes<HTMLDivElement> & {
  tone?: Tone;
  as?: "div" | "section" | "article";
};

const toneClass: Record<Tone, string> = {
  default: "glass",
  quiet: "glass-quiet",
  amber: "glass-amber",
  coral: "glass-coral",
  emerald: "glass-emerald",
};

export function GlassCard({
  className,
  tone = "default",
  as: As = "div",
  ...rest
}: Props) {
  return (
    <As
      className={cn(toneClass[tone], "rounded-2xl", className)}
      {...rest}
    />
  );
}
