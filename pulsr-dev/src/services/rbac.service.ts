import { api } from './api.service'

export interface PermissionCatalogModule {
  module: string
  permissions: Array<{ key: string; label: string }>
}

export interface RoleDto {
  name: string
  permissions: string[]
}

export interface AdminUserDto {
  id: string
  email: string
  roles: string[]
  permissions: string[]
}

export async function fetchPermissionCatalog(): Promise<PermissionCatalogModule[]> {
  const { data } = await api.get('/rbac/permissions')
  return (data?.data ?? []) as PermissionCatalogModule[]
}

export async function fetchRoles(): Promise<RoleDto[]> {
  const { data } = await api.get('/rbac/roles')
  return (data?.data ?? []) as RoleDto[]
}

export async function createRole(input: { name: string; permissions: string[] }): Promise<RoleDto> {
  const { data } = await api.post('/rbac/roles', input)
  return (data?.data ?? data) as RoleDto
}

export async function updateRole(name: string, input: { name: string; permissions: string[] }): Promise<RoleDto> {
  const { data } = await api.put(`/rbac/roles/${encodeURIComponent(name)}`, input)
  return (data?.data ?? data) as RoleDto
}

export async function fetchUsers(): Promise<AdminUserDto[]> {
  const { data } = await api.get('/rbac/users')
  return (data?.data ?? []) as AdminUserDto[]
}

export async function createUser(input: { email: string; password: string; roles: string[] }): Promise<AdminUserDto> {
  const { data } = await api.post('/rbac/users', input)
  return (data?.data ?? data) as AdminUserDto
}

export async function updateUser(userId: string, input: { roles?: string[]; password?: string }): Promise<AdminUserDto> {
  const { data } = await api.put(`/rbac/users/${encodeURIComponent(userId)}`, input)
  return (data?.data ?? data) as AdminUserDto
}

