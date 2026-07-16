import {
  facilityOptionLabel,
  resolveFacilityValue,
  type FacilityOption,
  withFacilityOption,
} from "../../constants/facilitiesOptions";
import { SearchableSelect } from "../ui/SearchableSelect";
 
interface FacilitiesSelectProps {
  options: FacilityOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}
 
export function FacilitiesSelect({
  options,
  value,
  onChange,
  placeholder = "Select option",
  disabled = false,
  className,
}: FacilitiesSelectProps) {
  const selectOptions = withFacilityOption(options, value);
  const resolved = resolveFacilityValue(selectOptions, value);
 
  return (
    <SearchableSelect
      value={resolved}
      onChange={(val) => onChange(val as string)}
      options={selectOptions.map((opt) => ({
        value: String(opt.value),
        label: String(opt.label),
      }))}
      placeholder={placeholder}
      disabled={disabled}
      searchable={false}
      className={className}
    />
  );
}
 
export function FacilitiesValue({
  options,
  value,
}: {
  options: FacilityOption[];
  value?: string | null;
}) {
  return (
    <p className="text-sm font-semibold text-foreground">
      {facilityOptionLabel(options, value)}
    </p>
  );
}
 