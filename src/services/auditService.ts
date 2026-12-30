import type { AuditActionType, AuditLogEntry, UserRole } from '../types';

export interface CreateAuditInput {
  actorId: string;
  actorName: string;
  actorRole: UserRole | 'AI Agent' | 'System';
  action: AuditActionType;
  entityType: AuditLogEntry['entityType'];
  entityId: string;
  summary: string;
  details?: string;
}

export function createAuditEntry(input: CreateAuditInput): AuditLogEntry {
  const unique = Math.random().toString(36).slice(2, 7).toUpperCase();
  return {
    id: `AUD-${Date.now().toString(36).toUpperCase()}-${unique}`,
    timestamp: new Date().toISOString(),
    ...input,
  };
}

function escapeCsvCell(value: string): string {
  const normalized = value.replace(/\r?\n/g, ' ');
  if (/[",]/.test(normalized)) {
    return `"${normalized.replace(/"/g, '""')}"`;
  }
  return normalized;
}

export function exportAuditLogToCsv(entries: AuditLogEntry[]): string {
  const headers = [
    'ID',
    'Timestamp',
    'Actor',
    'Role',
    'Action',
    'Entity Type',
    'Entity ID',
    'Summary',
    'Details',
  ];
  const rows = entries.map((entry) => [
    entry.id,
    entry.timestamp,
    entry.actorName,
    entry.actorRole,
    entry.action,
    entry.entityType,
    entry.entityId,
    entry.summary,
    entry.details ?? '',
  ]);
  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
