import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import styles from './ClientsPage.module.css'
import { PageHeader } from '../../components/layout/PageHeader'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { DataTable } from '../../components/ui/DataTable'
import { CreateClientModal } from '../../components/features/clients/CreateClientModal'
import { useClients } from '../../hooks/useClients'
import { usePermissions } from '../../hooks/usePermissions'
import { formatNumber, formatPercent } from '../../utils/format'
import { clientDetailPath } from '../../router/routes'

export default function ClientsPage() {
  const [modalOpen, setModalOpen] = useState(false)
  const [search, setSearch] = useState('')
  const navigate = useNavigate()
  const { clients, isLoading, createClient } = useClients()
  const { has } = usePermissions()
  const canManage = has('clients:manage')

  const filtered = clients.filter((c) => {
    if (!search) return true
    const q = search.toLowerCase()
    return c.name.toLowerCase().includes(q) || c.websiteUrl.toLowerCase().includes(q)
  })

  const columns = [
    { key: 'name', header: 'Name', sortable: true },
    { key: 'websiteUrl', header: 'Website', sortable: true },
    {
      key: 'pixelCount',
      header: 'Pixels',
      sortable: true,
      render: (row: (typeof clients)[0]) => formatNumber(row.pixelCount),
    },
    {
      key: 'totalVisitors',
      header: 'Visitors',
      sortable: true,
      render: (row: (typeof clients)[0]) => formatNumber(row.totalVisitors),
    },
    {
      key: 'identifiedVisitors',
      header: 'Identified',
      sortable: true,
      render: (row: (typeof clients)[0]) => formatNumber(row.identifiedVisitors),
    },
    {
      key: 'matchRate',
      header: 'Match rate',
      sortable: true,
      render: (row: (typeof clients)[0]) =>
        formatPercent(
          row.totalVisitors > 0
            ? (row.identifiedVisitors / row.totalVisitors) * 100
            : 0
        ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Clients"
        actions={
          canManage ? (
            <Button variant="primary" onClick={() => setModalOpen(true)}>
              + Create client
            </Button>
          ) : null
        }
      />

      <div className={styles.filters}>
        <div className={styles.search}>
          <Input
            placeholder="Search clients…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <DataTable
        columns={columns as Parameters<typeof DataTable>[0]['columns']}
        data={filtered as unknown as Record<string, unknown>[]}
        loading={isLoading}
        keyExtractor={(row) => String(row['id'])}
        onRowClick={(row) => navigate(clientDetailPath(String(row['id'])))}
        emptyMessage="No clients yet"
      />

      {canManage && (
        <CreateClientModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          onSubmit={async (d) => {
            await createClient(d)
          }}
        />
      )}
    </>
  )
}
