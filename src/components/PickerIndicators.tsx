export function PickerChevron({className}: {className: string}) {
  return (
    <span
      aria-hidden="true"
      className={`size-1.75 flex-none -translate-y-0.5 rotate-45 border-r-2 border-b-2 border-muted ${className}`}
    />
  );
}

export function PickerCheckmark() {
  return (
    <span
      aria-hidden="true"
      className="box-content h-2.75 w-1.5 flex-none -translate-y-0.5 rotate-45 border-r-2 border-b-2"
    />
  );
}
