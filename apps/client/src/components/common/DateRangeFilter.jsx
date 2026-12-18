import DateInput from './DateInput'

// Label di atas input pada mobile supaya dua tanggal muat bersebelahan.
const FIELD_CLASS = 'max-sm:flex-col max-sm:items-stretch max-sm:gap-1'

function DateRangeFilter({
  idPrefix,
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
}) {
  return (
    <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:flex sm:flex-wrap sm:items-center sm:justify-end">
      <DateInput
        id={`${idPrefix}-start-date`}
        label="Dari"
        value={startDate}
        onChange={onStartDateChange}
        className={FIELD_CLASS}
      />
      <DateInput
        id={`${idPrefix}-end-date`}
        label="Sampai"
        value={endDate}
        onChange={onEndDateChange}
        className={FIELD_CLASS}
      />
    </div>
  )
}

export default DateRangeFilter
