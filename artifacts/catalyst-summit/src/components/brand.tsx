export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="relative h-8 w-8 rounded-[10px] bg-primary grid place-items-center shadow-sm">
        <div className="h-3 w-3 rotate-45 rounded-[3px] border-2 border-white/90" />
      </div>
      <div className="leading-tight">
        <div className="text-[15px] font-bold tracking-tight">Catalyst</div>
        {!compact && <div className="text-[11px] font-medium text-muted-foreground">Summit 2027</div>}
      </div>
    </div>
  );
}
