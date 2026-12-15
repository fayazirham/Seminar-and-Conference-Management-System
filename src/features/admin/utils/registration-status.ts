import { supabase } from '../../../lib/supabase/client'
import type {
  RegistrationDocumentRow,
  RegistrationRequirementRow,
  RegistrationRow,
} from '../../../shared/types/db'

export function getRegistrationStatusLabel(status: RegistrationRow['status']) {
  const labels: Record<RegistrationRow['status'], string> = {
    pending: 'Menunggu Verifikasi',
    accepted: 'Diterima (E-Ticket Aktif)',
    rejected: 'Ditolak',
    attended: 'Hadir (Sertifikat Siap Diproses)',
    cancelled: 'Dibatalkan',
  }
  return labels[status]
}

export function buildStatusUpdate(nextStatus: RegistrationRow['status']) {
  return {
    status: nextStatus,
    attended_at: nextStatus === 'attended' ? new Date().toISOString() : null,
  }
}

export function buildFreeAcceptUpdate() {
  return {
    status: 'accepted' as const,
    payment_status: 'verified' as const,
    payment_verified_at: new Date().toISOString(),
    attended_at: null,
  }
}

export function buildPaymentVerificationUpdate(
  decision: 'verified' | 'rejected',
  currentStatus: RegistrationRow['status']
) {
  return {
    payment_status: decision,
    payment_verified_at: decision === 'verified' ? new Date().toISOString() : null,
    status: decision === 'verified' && currentStatus === 'pending' ? ('accepted' as const) : currentStatus,
  }
}

export async function getMissingRequiredDocumentsMap(
  rows: Array<Pick<RegistrationRow, 'id' | 'registration_category_id'>>
): Promise<Map<string, string[]>> {
  const missing = new Map<string, string[]>()
  if (!supabase || rows.length === 0) return missing

  const categoryIds = [
    ...new Set(
      rows
        .map((row) => row.registration_category_id)
        .filter((id): id is string => Boolean(id))
    ),
  ]
  if (categoryIds.length === 0) return missing

  const registrationIds = rows.map((row) => row.id)
  const [requirementResult, documentResult] = await Promise.all([
    supabase
      .from('registration_requirements')
      .select('id, registration_category_id, label, is_required, is_active, requirement_type')
      .in('registration_category_id', categoryIds)
      .eq('is_required', true)
      .eq('is_active', true),
    supabase
      .from('registration_documents')
      .select('registration_id, requirement_id')
      .in('registration_id', registrationIds),
  ])

  const requirements = (requirementResult.data as RegistrationRequirementRow[]) || []
  const documents = (documentResult.data as Array<Pick<RegistrationDocumentRow, 'registration_id' | 'requirement_id'>>) || []

  const uploadedByRegistration = new Map<string, Set<string>>()
  for (const document of documents) {
    const set = uploadedByRegistration.get(document.registration_id) || new Set<string>()
    set.add(document.requirement_id)
    uploadedByRegistration.set(document.registration_id, set)
  }

  for (const row of rows) {
    if (!row.registration_category_id) continue
    const uploaded = uploadedByRegistration.get(row.id) || new Set<string>()
    const labels = requirements
      .filter(
        (requirement) =>
          requirement.registration_category_id === row.registration_category_id &&
          requirement.requirement_type !== 'paper' &&
          !uploaded.has(requirement.id)
      )
      .map((requirement) => requirement.label)
    if (labels.length > 0) missing.set(row.id, labels)
  }

  return missing
}

export async function getMissingRequiredDocuments(
  registration: Pick<RegistrationRow, 'id' | 'registration_category_id'>
) {
  const map = await getMissingRequiredDocumentsMap([registration])
  return map.get(registration.id) || []
}
