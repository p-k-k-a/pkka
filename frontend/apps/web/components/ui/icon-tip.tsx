import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/** Names what an icon-only button does, at once on hover or focus. */
export function IconTip({ label, children }: { label: string; children: React.ReactElement }) {
  return (
    <Tooltip disableHoverableContent>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
