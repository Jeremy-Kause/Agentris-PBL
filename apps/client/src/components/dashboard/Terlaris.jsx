import Panel from '@/components/common/Panel'
import TerlarisList from './TerlarisList'

function Terlaris({ items = [], limit = 5, loading = false }) {
  return (
    <Panel as="aside" title={`Top ${limit} Terlaris`}>
      <TerlarisList items={items} limit={limit} loading={loading} />
    </Panel>
  )
}

export default Terlaris
