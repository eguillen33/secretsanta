// Standard RFC 4180 CSV: comma-separated, CRLF line endings, fields quoted
// only when needed. The BOM makes Excel read the file as UTF-8 (ñ, é, ...).
export const UTF8_BOM = '﻿';

export function escapeCSVField(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function toCSV(rows: string[][]): string {
  return UTF8_BOM + rows.map(row => row.map(escapeCSVField).join(',')).join('\r\n') + '\r\n';
}

export interface AssignmentRow {
  giver: string;
  receiver: string;
  link: string;
}

export function generateAssignmentsCSV(assignments: AssignmentRow[]): string {
  return toCSV([
    ['Giver', 'Receiver', 'Link'],
    ...assignments.map(({ giver, receiver, link }) => [giver, receiver, link]),
  ]);
}
