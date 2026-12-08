import { Reveal } from '@/components/ui/reveal'
import { cn } from '@/lib/utils'

interface SectionHeadingProps {
  eyebrow: string
  title: React.ReactNode
  description?: string
  id?: string
  className?: string
}

export function SectionHeading({ eyebrow, title, description, id, className }: SectionHeadingProps) {
  return (
    <Reveal className={cn('mx-auto max-w-3xl text-center', className)}>
      <p className="text-xs font-medium uppercase tracking-[0.24em] text-brand-ink">{eyebrow}</p>
      <h2
        id={id}
        className="mt-4 text-balance text-3xl font-medium leading-[1.08] tracking-[-0.03em] text-foreground sm:text-5xl md:text-[3.5rem]"
      >
        {title}
      </h2>
      {description && (
        <p className="mx-auto mt-5 max-w-xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
          {description}
        </p>
      )}
    </Reveal>
  )
}
