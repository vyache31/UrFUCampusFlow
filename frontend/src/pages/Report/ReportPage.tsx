import { useState, useEffect, useRef, useMemo } from 'react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import Header from '../../components/common/Header/Header';
import Breadcrumb from '../../components/common/Breadcrumb/Breadcrumb';
import { DownloadIcon, CalendarIcon } from '../../components/common/Icons/Icons';
import ReportFilterModal, {
  type ReportFilter,
  type SemesterOption,
  type ProjectOption,
  type CuratorOption,
  type FilterPreviewItem,
} from '../../components/Modals/ReportFilterModal';
import { getTeams } from '../../services/teams';
import { getCases } from '../../services/cases';
import { getTeamMembers, type TeamMember } from '../../services/teamMembers';
import { getTeamHistory, type TeamCaseHistory } from '../../services/teamCaseHistory';
import {
  getAllCurators,
  getTeamCurators,
  getAllMeetingAttendance,
  type Curator,
} from '../../services/curators';
import { useToast } from '../../context/ToastContext';
import './reportPage.css';

interface ReportTeam {
  key: string;
  id: string;
  name: string;
  project: string;
  caseId: string | null;
  isActive: boolean;
  isArchived: boolean;
  semesterKey: string | null;
  members: { name: string; role: string; group: string; shortId: string }[];
  curators: { userId: string; email: string; attendanceCount: number }[];
}

const DEFAULT_REPORT_FILTER: ReportFilter = {
  mode: 'active',
  semesterKey: '',
  projectIds: [],
  curatorIds: [],
};

const SEASON_LABELS: Record<string, string> = {
  fall: 'Осень',
  autumn: 'Осень',
  spring: 'Весна',
};

const formatSeason = (season: string): string => {
  const normalized = String(season ?? '').trim().toLowerCase();
  return SEASON_LABELS[normalized] ?? season;
};

const makeSemesterKey = (season: string, year: number): string =>
  `${String(season ?? '').trim().toLowerCase()}_${year}`;

const intervalsOverlap = (
  startA: Date,
  endA: Date,
  startB: Date,
  endB: Date,
): boolean => startA <= endB && endA >= startB;

const ReportPage = () => {
  const { showError, showSuccess } = useToast();
  const [allEntries, setAllEntries] = useState<ReportTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<ReportFilter>(DEFAULT_REPORT_FILTER);
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  const [semesters, setSemesters] = useState<SemesterOption[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [curatorsOptions, setCuratorsOptions] = useState<CuratorOption[]>([]);

  const reportContentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;

    const loadAllData = async () => {
      try {
        setLoading(true);
        setError('');

        const [teams, allCases, allCurators] = await Promise.all([
          getTeams(10000),
          getCases(100).catch(() => []),
          getAllCurators().catch(() => []),
        ]);

        const now = new Date();
        const semesterMap = new Map<string, SemesterOption>();
        const projectMap = new Map<string, ProjectOption>();

        allCases.forEach((c) => {
          projectMap.set(c.id, { id: c.id, title: c.short_title || c.title });
        });

        const teamEntriesNested = await Promise.all(
          teams.map(async (team) => {
            const [history, allMembers, teamCurators, allAttendance] = await Promise.all([
              getTeamHistory(team.id).catch(() => [] as TeamCaseHistory[]),
              getTeamMembers(team.id, false).catch(() => [] as TeamMember[]),
              getTeamCurators(team.id).catch(() => [] as Curator[]),
              getAllMeetingAttendance(team.id).catch(() => []),
            ]);

            history.forEach((item) => {
              if (item.semester_season && item.semester_year) {
                const key = makeSemesterKey(item.semester_season, item.semester_year);
                if (!semesterMap.has(key)) {
                  semesterMap.set(key, {
                    key,
                    season: item.semester_season,
                    year: item.semester_year,
                    label: `${formatSeason(item.semester_season)} ${item.semester_year}`,
                  });
                }
              }
              if (item.case_id && !projectMap.has(item.case_id)) {
                projectMap.set(item.case_id, { id: item.case_id, title: item.case_title });
              }
            });

            const buildCurators = (list: Curator[]) =>
              list.map((curator) => ({
                userId: curator.user_id,
                email: curator.email || `Куратор ${curator.user_id?.slice(-4)}`,
                attendanceCount: allAttendance.filter(
                  (a) => a.curator_assignment_id === curator.id && a.is_present === true,
                ).length,
              }));

            const buildMembers = (list: TeamMember[]) =>
              list.map((member) => ({
                name: member.student_name,
                role: member.position,
                group: member.group || '—',
                shortId: member.shortId || member.student_id?.slice(-4) || '—',
              }));

            const entries: ReportTeam[] = [];

            history.forEach((h) => {
              const isActiveEntry = team.status === 'Работает над кейсом' && h.is_current;
              const isArchivedEntry = !h.is_current || team.status === 'Архив';

              const periodStart = new Date(h.started_at);
              const periodEnd = h.ended_at ? new Date(h.ended_at) : now;

              const relevantMembers = isActiveEntry
                ? allMembers.filter((m) => m.is_current)
                : allMembers.filter((m) => {
                    const joined = new Date(m.joined_at);
                    const left = m.left_at ? new Date(m.left_at) : now;
                    return intervalsOverlap(joined, left, periodStart, periodEnd);
                  });

              const relevantCurators = isActiveEntry
                ? teamCurators.filter((c) => c.is_current)
                : teamCurators.filter((c) => {
                    const assigned = new Date(c.assigned_at);
                    const unassigned = c.unassigned_at ? new Date(c.unassigned_at) : now;
                    return intervalsOverlap(assigned, unassigned, periodStart, periodEnd);
                  });

              entries.push({
                key: `${team.id}_${h.id}`,
                id: team.id,
                name: team.name,
                project: h.case_title || 'Не указан',
                caseId: h.case_id,
                isActive: isActiveEntry,
                isArchived: isArchivedEntry,
                semesterKey:
                  h.semester_season && h.semester_year
                    ? makeSemesterKey(h.semester_season, h.semester_year)
                    : null,
                members: buildMembers(relevantMembers),
                curators: buildCurators(relevantCurators),
              });
            });

            // Если команда в статусе «Работает над кейсом», но активного кейса ещё нет
            const hasCurrentCase = history.some((h) => h.is_current);
            if (team.status === 'Работает над кейсом' && !hasCurrentCase) {
              entries.push({
                key: `${team.id}_no_case`,
                id: team.id,
                name: team.name,
                project: 'Не указан',
                caseId: null,
                isActive: true,
                isArchived: false,
                semesterKey: null,
                members: buildMembers(allMembers.filter((m) => m.is_current)),
                curators: buildCurators(teamCurators.filter((c) => c.is_current)),
              });
            }

            return entries;
          }),
        );

        if (cancelled) return;

        const flatEntries = teamEntriesNested.flat();
        const sortedSemesters = Array.from(semesterMap.values()).sort((a, b) => {
          if (b.year !== a.year) return b.year - a.year;
          return a.label.localeCompare(b.label, 'ru');
        });

        setAllEntries(flatEntries);
        setSemesters(sortedSemesters);
        setProjects(Array.from(projectMap.values()));
        setCuratorsOptions(allCurators);

        const activeCount = flatEntries.filter((e) => e.isActive).length;
        showSuccess(`Загружено ${activeCount} активных команд`);
      } catch (err) {
        console.error('Ошибка загрузки отчёта:', err);
        if (!cancelled) {
          setError('Не удалось загрузить данные для отчёта');
          showError('Не удалось загрузить данные для отчёта');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadAllData();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const previewItems: FilterPreviewItem[] = useMemo(
    () =>
      allEntries.map((entry) => ({
        key: entry.key,
        caseId: entry.caseId,
        curatorUserIds: entry.curators.map((c) => c.userId),
        isActive: entry.isActive,
        isArchived: entry.isArchived,
        semesterKey: entry.semesterKey,
      })),
    [allEntries],
  );

  const reportData = useMemo(() => {
    const byPeriod = allEntries.filter((entry) => {
      if (filter.mode === 'active') return entry.isActive;
      if (filter.mode === 'archived') return entry.isArchived;
      if (filter.mode === 'semester') return entry.semesterKey === filter.semesterKey;
      return true;
    });

    return byPeriod.filter((entry) => {
      const projectOk =
        filter.projectIds.length === 0 ||
        (entry.caseId !== null && filter.projectIds.includes(entry.caseId));
      const curatorOk =
        filter.curatorIds.length === 0 ||
        entry.curators.some((c) => filter.curatorIds.includes(c.userId));
      return projectOk && curatorOk;
    });
  }, [allEntries, filter]);

  const emptyReason = useMemo(() => {
    if (reportData.length > 0) return '';

    const byPeriod = allEntries.filter((entry) => {
      if (filter.mode === 'active') return entry.isActive;
      if (filter.mode === 'archived') return entry.isArchived;
      if (filter.mode === 'semester') return entry.semesterKey === filter.semesterKey;
      return true;
    });

    if (byPeriod.length === 0) {
      if (filter.mode === 'active') return 'Сейчас нет активных команд в работе.';
      if (filter.mode === 'archived') return 'В архиве пока нет завершённых работ команд.';
      if (filter.mode === 'semester') return 'В выбранном семестре нет записей о работе команд.';
      return 'В системе пока нет команд для формирования отчёта.';
    }

    if (filter.projectIds.length > 0) {
      const hasAnyProjectMatch = byPeriod.some(
        (e) => e.caseId !== null && filter.projectIds.includes(e.caseId),
      );
      if (!hasAnyProjectMatch) {
        return 'К выбранным проектам не привязано ни одной команды в этом периоде.';
      }
    }

    if (filter.curatorIds.length > 0) {
      const hasAnyCuratorMatch = byPeriod.some((e) =>
        e.curators.some((c) => filter.curatorIds.includes(c.userId)),
      );
      if (!hasAnyCuratorMatch) {
        return 'У выбранных кураторов нет закреплённых команд в этом периоде.';
      }
    }

    return 'Нет команд, одновременно соответствующих выбранным проектам и кураторам.';
  }, [allEntries, filter, reportData.length]);

  const handleApplyFilter = (nextFilter: ReportFilter) => {
    setFilter(nextFilter);

    const nextCount = allEntries.filter((entry) => {
      const periodOk =
        nextFilter.mode === 'active'
          ? entry.isActive
          : nextFilter.mode === 'archived'
            ? entry.isArchived
            : nextFilter.mode === 'semester'
              ? entry.semesterKey === nextFilter.semesterKey
              : true;
      if (!periodOk) return false;

      const projectOk =
        nextFilter.projectIds.length === 0 ||
        (entry.caseId !== null && nextFilter.projectIds.includes(entry.caseId));
      const curatorOk =
        nextFilter.curatorIds.length === 0 ||
        entry.curators.some((c) => nextFilter.curatorIds.includes(c.userId));
      return projectOk && curatorOk;
    }).length;

    if (nextCount > 0) {
      showSuccess(`Отчёт обновлён: найдено команд — ${nextCount}`);
    } else {
      showError('По выбранному фильтру команд не найдено');
    }
  };

  const periodLabel = useMemo(() => {
    if (filter.mode === 'archived') return 'Архивные команды';
    if (filter.mode === 'all') return 'Все команды (активные и архивные)';
    if (filter.mode === 'semester') {
      const found = semesters.find((s) => s.key === filter.semesterKey);
      return found ? `За семестр: ${found.label}` : 'За выбранный семестр';
    }
    return 'Активные команды (текущий период)';
  }, [filter, semesters]);

  const selectedProjectNames = useMemo(
    () =>
      projects
        .filter((p) => filter.projectIds.includes(p.id))
        .map((p) => p.title),
    [projects, filter.projectIds],
  );

  const selectedCuratorEmails = useMemo(
    () =>
      curatorsOptions
        .filter((c) => filter.curatorIds.includes(c.id))
        .map((c) => c.email),
    [curatorsOptions, filter.curatorIds],
  );

  const hasCustomFilter =
    filter.mode !== 'active' ||
    filter.projectIds.length > 0 ||
    filter.curatorIds.length > 0;

  const handleDownloadReport = async () => {
    if (!reportContentRef.current) return;

    try {
      const element = reportContentRef.current;

      const originalPadding = element.style.padding;
      element.style.padding = '40px';

      const canvas = await html2canvas(element, {
        scale: 2,
        backgroundColor: '#ffffff',
        logging: false,
        windowWidth: element.scrollWidth,
        windowHeight: element.scrollHeight,
      });

      element.style.padding = originalPadding;

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const imgWidth = 190;
      const pageHeight = 277;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      let position = 10;

      pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      while (heightLeft >= 0) {
        position = heightLeft - imgHeight - 10;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      pdf.save('report.pdf');
      showSuccess('Отчёт успешно сохранён');
    } catch (err) {
      console.error('Ошибка при создании PDF:', err);
      showError('Не удалось создать PDF');
    }
  };

  const breadcrumbItems = [
    { label: 'Главная', path: '/' },
    { label: 'Отчет' },
  ];

  if (loading) {
    return (
      <div className="page-wrapper report-page">
        <Header />
        <div className="loading-container">Загрузка данных для отчёта...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-wrapper report-page">
        <Header />
        <div className="error-container">{error}</div>
      </div>
    );
  }

  return (
    <div className="page-wrapper report-page">
      <Header />
      <Breadcrumb items={breadcrumbItems} />

      <div className="report-header">
        <h1 className="page-title">Отчет</h1>
        <div className="report-header-actions">
          <button
            type="button"
            className={`period-btn ${hasCustomFilter ? 'active' : ''}`}
            onClick={() => setIsFilterOpen(true)}
          >
            <CalendarIcon />
            <span>Выбрать период</span>
          </button>
          <button
            type="button"
            className="download-btn"
            onClick={handleDownloadReport}
          >
            <DownloadIcon />
            <span>Скачать отчёт</span>
          </button>
        </div>
      </div>

      <div className="report-content" ref={reportContentRef}>
        <div className="report-period-banner">
          <div className="report-period-main">{periodLabel}</div>
          {selectedProjectNames.length > 0 && (
            <div className="report-period-meta">
              Проекты: {selectedProjectNames.join(', ')}
            </div>
          )}
          {selectedCuratorEmails.length > 0 && (
            <div className="report-period-meta">
              Кураторы: {selectedCuratorEmails.join(', ')}
            </div>
          )}
        </div>

        {reportData.map((team) => (
          <div key={team.key} className="team-report-card">
            <div className="team-name">{team.name}</div>
            <div className="team-project">{team.project}</div>

            <div className="team-members">
              <div className="section-subtitle">Участники:</div>
              {team.members.length > 0 ? (
                team.members.map((member, index) => (
                  <div key={index} className="member-row">
                    <div className="member-info-wrapper">
                      <span className="member-name">{member.name}</span>
                      <span className="member-short-id">#{member.shortId}</span>
                    </div>
                    <span className="member-role">{member.role}</span>
                    <span className="member-group">{member.group || '—'}</span>
                  </div>
                ))
              ) : (
                <div className="member-row">
                  <span className="member-name">Нет участников</span>
                </div>
              )}
            </div>

            <div className="team-curators">
              <div className="section-subtitle">Кураторы и посещаемость:</div>
              {team.curators.length > 0 ? (
                team.curators.map((curator, index) => (
                  <div key={index} className="curator-row">
                    <span className="curator-name">{curator.email}</span>
                    <span className="curator-attendance">
                      Посетил встреч: {curator.attendanceCount}
                    </span>
                  </div>
                ))
              ) : (
                <div className="curator-row">
                  <span className="curator-name">Нет назначенных кураторов</span>
                </div>
              )}
            </div>
          </div>
        ))}

        {reportData.length === 0 && (
          <div className="empty-report">{emptyReason}</div>
        )}
      </div>

      <ReportFilterModal
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        currentFilter={filter}
        onApply={handleApplyFilter}
        semesters={semesters}
        projects={projects}
        curators={curatorsOptions}
        previewItems={previewItems}
        optionsLoading={loading}
      />
    </div>
  );
};

export default ReportPage;