import { useEffect, useMemo, useState } from 'react'
import styles from './RbacPage.module.css'
import { PageHeader } from '../../components/layout/PageHeader'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { Input } from '../../components/ui/Input'
import { Checkbox } from '../../components/ui/Checkbox'
import { Badge } from '../../components/ui/Badge'
import {
  createRole,
  createUser,
  fetchPermissionCatalog,
  fetchRoles,
  fetchUsers,
  updateRole,
  updateUser,
  type AdminUserDto,
  type PermissionCatalogModule,
  type RoleDto,
} from '../../services/rbac.service'

type TabKey = 'users' | 'roles'

function normalizeRoleName(name: string) {
  return name.trim().toLowerCase()
}

function uniqSorted(list: string[]) {
  return Array.from(new Set(list.map((x) => x.trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b))
}

function labelForPermission(catalog: PermissionCatalogModule[], key: string): { module: string; label: string } {
  for (const mod of catalog) {
    for (const p of mod.permissions) {
      if (p.key === key) return { module: mod.module, label: p.label }
    }
  }
  return { module: 'Other', label: key }
}

function allCatalogPermissionKeys(catalog: PermissionCatalogModule[]): string[] {
  const keys: string[] = []
  for (const mod of catalog) {
    for (const p of mod.permissions ?? []) {
      keys.push(p.key)
    }
  }
  return uniqSorted(keys)
}

export default function RbacPage() {
  const [tab, setTab] = useState<TabKey>('users')
  const [loading, setLoading] = useState(true)
  const [catalog, setCatalog] = useState<PermissionCatalogModule[]>([])
  const [roles, setRoles] = useState<RoleDto[]>([])
  const [users, setUsers] = useState<AdminUserDto[]>([])
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')

  const [createUserOpen, setCreateUserOpen] = useState(false)
  const [createRoleOpen, setCreateRoleOpen] = useState(false)
  const [editRole, setEditRole] = useState<RoleDto | null>(null)
  const [editUser, setEditUser] = useState<AdminUserDto | null>(null)
  const [selectedRoleName, setSelectedRoleName] = useState<string | null>(null)
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null)

  const [userForm, setUserForm] = useState<{ email: string; password: string; roles: string[] }>({
    email: '',
    password: '',
    roles: [],
  })
  const [roleForm, setRoleForm] = useState<{ name: string; permissions: string[] }>({
    name: '',
    permissions: [],
  })
  const [saving, setSaving] = useState(false)

  const allRoleNames = useMemo(
    () => roles.map((r) => r.name).sort((a, b) => a.localeCompare(b)),
    [roles]
  )

  const selectedRole = useMemo(() => {
    if (!selectedRoleName) return null
    return roles.find((r) => r.name === selectedRoleName) ?? null
  }, [roles, selectedRoleName])

  const selectedUser = useMemo(() => {
    if (!selectedUserId) return null
    return users.find((u) => u.id === selectedUserId) ?? null
  }, [users, selectedUserId])

  const filteredRoles = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (!s) return roles
    return roles.filter((r) => {
      if (r.name.toLowerCase().includes(s)) return true
      return (r.permissions ?? []).some((p) => p.toLowerCase().includes(s))
    })
  }, [q, roles])

  const filteredUsers = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (!s) return users
    return users.filter((u) => {
      if (u.email.toLowerCase().includes(s)) return true
      if ((u.roles ?? []).some((r) => r.toLowerCase().includes(s))) return true
      return (u.permissions ?? []).some((p) => p.toLowerCase().includes(s))
    })
  }, [q, users])

  const catalogKeys = useMemo(() => allCatalogPermissionKeys(catalog), [catalog])

  const effectiveUserPermissionKeys = (u: AdminUserDto | null): string[] => {
    if (!u) return []
    const isAdmin = (u.roles ?? []).some((r) => normalizeRoleName(r) === 'admin')
    if (isAdmin) return catalogKeys
    return uniqSorted(u.permissions ?? [])
  }

  const refresh = async () => {
    setLoading(true)
    setError(null)
    try {
      const [c, r, u] = await Promise.all([fetchPermissionCatalog(), fetchRoles(), fetchUsers()])
      setCatalog(c)
      setRoles(r)
      setUsers(u)

      // Keep selection stable if possible, otherwise pick the first item for nicer UX.
      if (selectedRoleName && !r.some((x) => x.name === selectedRoleName)) {
        setSelectedRoleName(r[0]?.name ?? null)
      } else if (!selectedRoleName) {
        setSelectedRoleName(r[0]?.name ?? null)
      }
      if (selectedUserId && !u.some((x) => x.id === selectedUserId)) {
        setSelectedUserId(u[0]?.id ?? null)
      } else if (!selectedUserId) {
        setSelectedUserId(u[0]?.id ?? null)
      }
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load RBAC data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const openCreateUser = () => {
    setUserForm({ email: '', password: '', roles: [] })
    setEditUser(null)
    setCreateUserOpen(true)
  }

  const openEditUser = (u: AdminUserDto) => {
    setUserForm({ email: u.email, password: '', roles: (u.roles ?? []).map(normalizeRoleName) })
    setEditUser(u)
    setCreateUserOpen(true)
  }

  const submitUser = async () => {
    setSaving(true)
    setError(null)
    try {
      const payload = {
        email: userForm.email.trim(),
        password: userForm.password,
        roles: userForm.roles.map(normalizeRoleName),
      }
      if (editUser) {
        await updateUser(editUser.id, {
          roles: payload.roles,
          ...(payload.password.trim() ? { password: payload.password } : {}),
        })
      } else {
        await createUser(payload)
      }
      setCreateUserOpen(false)
      await refresh()
    } catch (e: any) {
      setError(e?.message ?? 'Failed to save user')
    } finally {
      setSaving(false)
    }
  }

  const openCreateRole = () => {
    setRoleForm({ name: '', permissions: [] })
    setEditRole(null)
    setCreateRoleOpen(true)
  }

  const openEditRole = (r: RoleDto) => {
    setRoleForm({ name: r.name, permissions: [...(r.permissions ?? [])] })
    setEditRole(r)
    setCreateRoleOpen(true)
  }

  const submitRole = async () => {
    setSaving(true)
    setError(null)
    try {
      const name = normalizeRoleName(roleForm.name)
      const permissions = uniqSorted(roleForm.permissions)
      if (!name) throw new Error('Role name is required')
      if (editRole) {
        await updateRole(editRole.name, { name, permissions })
      } else {
        await createRole({ name, permissions })
      }
      setCreateRoleOpen(false)
      await refresh()
    } catch (e: any) {
      setError(e?.message ?? 'Failed to save role')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Role-based Access"
        subtitle="Create roles, assign permissions, and manage users."
        actions={
          <div className={styles.actions}>
            <Button variant="ghost" onClick={() => refresh()} disabled={loading}>
              Refresh
            </Button>
            {tab === 'users' ? (
              <Button variant="primary" onClick={openCreateUser}>
                + Create user
              </Button>
            ) : (
              <Button variant="primary" onClick={openCreateRole}>
                + Create role
              </Button>
            )}
          </div>
        }
      />

      <div className={styles.tabs}>
        <button
          className={tab === 'users' ? styles.tabActive : styles.tab}
          onClick={() => {
            setTab('users')
            setQ('')
          }}
          type="button"
        >
          Users
        </button>
        <button
          className={tab === 'roles' ? styles.tabActive : styles.tab}
          onClick={() => {
            setTab('roles')
            setQ('')
          }}
          type="button"
        >
          Roles
        </button>
        <div className={styles.tabSpacer} />
        <div className={styles.searchWrap}>
          <Input
            label={tab === 'users' ? 'Search users' : 'Search roles'}
            placeholder={tab === 'users' ? 'Email, role, permission…' : 'Role, permission…'}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>

      {error && (
        <Card className={styles.errorCard}>
          <div className={styles.errorTitle}>Something went wrong</div>
          <div className={styles.errorText}>{error}</div>
        </Card>
      )}

      {tab === 'users' ? (
        <div className={styles.split}>
          <Card className={styles.listCard}>
            <div className={styles.listHeader}>
              <div className={styles.listTitle}>Users</div>
              <Badge variant="neutral" label={`${filteredUsers.length}`} />
            </div>
            <div className={styles.listBody}>
              {loading ? (
                <div className={styles.helperText}>Loading…</div>
              ) : filteredUsers.length === 0 ? (
                <div className={styles.helperText}>No users found.</div>
              ) : (
                filteredUsers.map((u) => {
                  const active = u.id === selectedUserId
                  const effPerms = effectiveUserPermissionKeys(u)
                  return (
                    <button
                      key={u.id}
                      type="button"
                      className={active ? styles.listRowActive : styles.listRow}
                      onClick={() => setSelectedUserId(u.id)}
                    >
                      <div className={styles.rowTop}>
                        <div className={styles.rowTitle}>{u.email}</div>
                        <Badge
                          variant={active ? 'accent' : 'neutral'}
                          label={
                            (u.roles ?? []).some((r) => normalizeRoleName(r) === 'admin')
                              ? 'all perms'
                              : `${effPerms.length} perms`
                          }
                        />
                      </div>
                      <div className={styles.rowSub}>
                        {(u.roles ?? []).length === 0 ? 'no roles' : (u.roles ?? []).join(', ')}
                      </div>
                    </button>
                  )
                })
              )}
            </div>
            <div className={styles.listFooter}>
              <div className={styles.helperText}>Select a user to view all roles + permissions.</div>
            </div>
          </Card>

          <Card className={styles.detailCard}>
            {!selectedUser ? (
              <div className={styles.emptyDetail}>
                <div className={styles.emptyTitle}>No user selected</div>
                <div className={styles.helperText}>Pick a user from the list to see details.</div>
              </div>
            ) : (
              <>
                <div className={styles.detailHeader}>
                  <div>
                    <div className={styles.detailTitle}>{selectedUser.email}</div>
                    <div className={styles.detailSub}>
                      Roles: {(selectedUser.roles ?? []).length === 0 ? 'none' : (selectedUser.roles ?? []).join(', ')}
                    </div>
                  </div>
                  <Button variant="primary" onClick={() => openEditUser(selectedUser)}>
                    Edit user
                  </Button>
                </div>

                <div className={styles.sectionTitle}>All permissions</div>
                <div className={styles.pillGrid}>
                  {effectiveUserPermissionKeys(selectedUser).length === 0 ? (
                    (selectedUser.roles ?? []).some((r) => normalizeRoleName(r) === 'admin') ? (
                      <Badge variant="neutral" label="All permissions granted (catalog not loaded yet)" />
                    ) : (
                      <Badge variant="neutral" label="No permissions" />
                    )
                  ) : (
                    effectiveUserPermissionKeys(selectedUser).map((key) => {
                      const info = labelForPermission(catalog, key)
                      return <Badge key={key} variant="accent" label={`${info.module}: ${info.label}`} />
                    })
                  )}
                </div>
              </>
            )}
          </Card>
        </div>
      ) : (
        <div className={styles.split}>
          <Card className={styles.listCard}>
            <div className={styles.listHeader}>
              <div className={styles.listTitle}>Roles</div>
              <Badge variant="neutral" label={`${filteredRoles.length}`} />
            </div>
            <div className={styles.listBody}>
              {loading ? (
                <div className={styles.helperText}>Loading…</div>
              ) : filteredRoles.length === 0 ? (
                <div className={styles.helperText}>No roles found.</div>
              ) : (
                filteredRoles.map((r) => {
                  const active = r.name === selectedRoleName
                  return (
                    <button
                      key={r.name}
                      type="button"
                      className={active ? styles.listRowActive : styles.listRow}
                      onClick={() => setSelectedRoleName(r.name)}
                    >
                      <div className={styles.rowTop}>
                        <div className={styles.rowTitle}>{r.name}</div>
                        <Badge variant={active ? 'accent' : 'neutral'} label={`${(r.permissions ?? []).length} perms`} />
                      </div>
                      <div className={styles.rowSub}>
                        {(r.permissions ?? []).slice(0, 3).join(' · ')}
                        {(r.permissions ?? []).length > 3 ? ` · +${(r.permissions ?? []).length - 3}` : ''}
                      </div>
                    </button>
                  )
                })
              )}
            </div>
            <div className={styles.listFooter}>
              <div className={styles.helperText}>Select a role to view all permissions.</div>
            </div>
          </Card>

          <Card className={styles.detailCard}>
            {!selectedRole ? (
              <div className={styles.emptyDetail}>
                <div className={styles.emptyTitle}>No role selected</div>
                <div className={styles.helperText}>Pick a role from the list to see details.</div>
              </div>
            ) : (
              <>
                <div className={styles.detailHeader}>
                  <div>
                    <div className={styles.detailTitle}>{selectedRole.name}</div>
                    <div className={styles.detailSub}>
                      {(selectedRole.permissions ?? []).length} permission{(selectedRole.permissions ?? []).length === 1 ? '' : 's'}
                    </div>
                  </div>
                  <Button variant="primary" onClick={() => openEditRole(selectedRole)}>
                    Edit permissions
                  </Button>
                </div>

                <div className={styles.sectionTitle}>All permissions</div>
                <div className={styles.permissionGroups}>
                  {catalog.map((mod) => {
                    const picked = (mod.permissions ?? []).filter((p) =>
                      (selectedRole.permissions ?? []).includes(p.key)
                    )
                    if (picked.length === 0) return null
                    return (
                      <div key={mod.module} className={styles.group}>
                        <div className={styles.groupTitle}>{mod.module}</div>
                        <div className={styles.pillGrid}>
                          {picked.map((p) => (
                            <Badge key={p.key} variant="accent" label={p.label} />
                          ))}
                        </div>
                      </div>
                    )
                  })}
                  {uniqSorted(selectedRole.permissions ?? []).filter((key) => labelForPermission(catalog, key).module === 'Other')
                    .length > 0 && (
                    <div className={styles.group}>
                      <div className={styles.groupTitle}>Other</div>
                      <div className={styles.pillGrid}>
                        {uniqSorted(selectedRole.permissions ?? [])
                          .filter((key) => labelForPermission(catalog, key).module === 'Other')
                          .map((key) => (
                            <Badge key={key} variant="accent" label={key} />
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </Card>
        </div>
      )}

      <Modal
        open={createUserOpen}
        onClose={() => setCreateUserOpen(false)}
        title={editUser ? 'Edit user' : 'Create user'}
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreateUserOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={submitUser} loading={saving}>
              Save
            </Button>
          </>
        }
      >
        <div className={styles.formGrid}>
          <Input
            label="Email"
            type="email"
            value={userForm.email}
            onChange={(e) => setUserForm((p) => ({ ...p, email: e.target.value }))}
            disabled={!!editUser}
          />
          <Input
            label={editUser ? 'New password (optional)' : 'Password'}
            type="password"
            value={userForm.password}
            onChange={(e) => setUserForm((p) => ({ ...p, password: e.target.value }))}
            placeholder={editUser ? 'Leave blank to keep existing password' : undefined}
          />
        </div>

        <div className={styles.sectionTitle}>Assign roles</div>
        <div className={styles.checkboxGrid}>
          {allRoleNames.length === 0 ? (
            <div className={styles.helperText}>No roles yet. Create a role first.</div>
          ) : (
            allRoleNames.map((r) => {
              const checked = userForm.roles.includes(r)
              return (
                <Checkbox
                  key={r}
                  label={r}
                  checked={checked}
                  onChange={(e) => {
                    const next = e.target.checked
                      ? Array.from(new Set([...userForm.roles, r]))
                      : userForm.roles.filter((x) => x !== r)
                    setUserForm((p) => ({ ...p, roles: next }))
                  }}
                />
              )
            })
          )}
        </div>
      </Modal>

      <Modal
        open={createRoleOpen}
        onClose={() => setCreateRoleOpen(false)}
        title={editRole ? 'Edit role permissions' : 'Create role'}
        size="xl"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreateRoleOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={submitRole} loading={saving}>
              Save
            </Button>
          </>
        }
      >
        <div className={styles.formGrid}>
          <Input
            label="Role name"
            value={roleForm.name}
            onChange={(e) => setRoleForm((p) => ({ ...p, name: e.target.value }))}
            disabled={!!editRole}
            placeholder="e.g. analyst"
          />
          <div />
        </div>

        <div className={styles.sectionTitle}>Select permissions</div>
        {catalog.length === 0 && !loading ? (
          <div className={styles.helperText}>No permission catalog found.</div>
        ) : (
          <div className={styles.catalog}>
            {catalog.map((mod) => (
              <div key={mod.module} className={styles.catalogModule}>
                <div className={styles.catalogTitle}>{mod.module}</div>
                <div className={styles.checkboxGrid}>
                  {mod.permissions.map((p) => {
                    const checked = roleForm.permissions.includes(p.key)
                    return (
                      <Checkbox
                        key={p.key}
                        label={p.label}
                        description={p.key}
                        checked={checked}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? Array.from(new Set([...roleForm.permissions, p.key]))
                            : roleForm.permissions.filter((x) => x !== p.key)
                          setRoleForm((prev) => ({ ...prev, permissions: next }))
                        }}
                      />
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </>
  )
}

