import api from './api';
import type { Student } from './students';

export type ImportedStudent = Pick<Student, 'id' | 'name'> & { group: string | null };

export interface TeamProjectImportRequest {
  username: string;
  password: string;
  year: number;
  term: number;
  university_id: number;
}

export interface TeamProjectImportResult {
  created: number;
  skipped: number;
  created_students: ImportedStudent[];
}

export async function importTeamProjectStudents(data: TeamProjectImportRequest, signal: AbortSignal) {
  const response = await api.post<TeamProjectImportResult>('/teamproject/import/students', data, { signal });
  return response.data;
}

export interface TeamProjectInfo {
  id: string;
  instanceNumber: number;
  project: { title: string; passportNumber: string };
}

export interface TeamProjectDetails {
  description: string;
  goal: string;
  result: string;
  criteria: string;
  period: { year: number; term: number };
  program: { code: string; title: string };
}

export interface TeamProjectTeam {
  customer: { fullname: string; organization: string };
  thematicGroups: {
    isMain: boolean;
    program: { code: string; title: string };
    curator: { fullname: string } | null;
    students: {
      id: number;
      fullname: string;
      groupName: string;
      role: string | null;
      contacts: { email: string | null; phone: string | null };
    }[];
  }[];
}

export async function getTeamProject(instanceId: string, token: string, signal: AbortSignal) {
  const path = `/teamproject/projects/${encodeURIComponent(instanceId)}`;
  const config = { headers: { 'X-TeamProject-Token': token }, signal };
  const [info, details, team] = await Promise.all([
    api.get<TeamProjectInfo>(path, config),
    api.get<TeamProjectDetails>(`${path}/details`, config),
    api.get<TeamProjectTeam>(`${path}/team`, config),
  ]);
  return { info: info.data, details: details.data, team: team.data };
}
