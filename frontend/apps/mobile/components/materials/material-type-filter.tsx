import { SegmentedControl, type SegmentedOption } from "@/components/ui/segmented-control";
import type { MaterialType } from "@pkka/api";
import { MATERIAL_TYPE_OPTIONS } from "@pkka/domain";

const OPTIONS: SegmentedOption<MaterialType | null>[] = [
  { value: null, label: "Wszystkie" },
  ...MATERIAL_TYPE_OPTIONS,
];

type MaterialTypeFilterProps = {
  value: MaterialType | null;
  onChange: (value: MaterialType | null) => void;
};

export function MaterialTypeFilter({ value, onChange }: MaterialTypeFilterProps) {
  return <SegmentedControl options={OPTIONS} value={value} onChange={onChange} />;
}
