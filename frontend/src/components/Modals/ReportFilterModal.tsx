import { useState, useEffect, useMemo } from 'react';
import { CloseIcon, CheckIcon } from '../common/Icons/Icons';
import './Modal.css';

export type ReportPeriodMode = 'active' | 'archived' | 'all' | 'semester';

export interface SemesterOption {
  key: string;
  season: string;
  year: number;
  label: string;
}

export interface ProjectOption {
  id: string;
  title: string;
}

export interface CuratorOption {
  id: string;
  email: string;
}

export interface ReportFilter {
  mode: ReportPeriodMode;
  semesterKey: string;
  projectIds: string[];
  curatorIds: string[];
}

export interface FilterPreviewItem {
  key: string;
  caseId: string | null;
  curatorUserIds: string[];
  isActive: boolean;
  isArchived: boolean;
  semesterKey: string | null;
}

const DEFAULT_REPORT_FILTER: ReportFilter = {
  mode: 'active',
  semesterKey: '',
  projectIds: [],
  curatorIds: [],
};

interface ReportFilterModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentFilter: ReportFilter;
  onApply: (filter: ReportFilter) => void;
  semesters: SemesterOption[];
  projects: ProjectOption[];
  curators: CuratorOption[];
  previewItems: FilterPreviewItem[];
  optionsLoading: boolean;
}

const ReportFilterModal = ({
  isOpen,
  onClose,
  currentFilter,
  onApply,
  semesters,
  projects,
  curators,
  previewItems,
  optionsLoading,
}: ReportFilterModalProps) => {
  const [mode, setMode] = useState<ReportPeriodMode>(currentFilter.mode);
  const [semesterKey, setSemesterKey] = useState(currentFilter.semesterKey);
  const [manualProjectIds, setManualProjectIds] = useState<string[]>(currentFilter.projectIds);
  const [manualCuratorIds, setManualCuratorIds] = useState<string[]>(currentFilter.curatorIds);
  const [projectScope, setProjectScope] = useState<'with_teams' | 'all'>('with_teams');
  const [curatorScope, setCuratorScope] = useState<'assigned' | 'all'>('assigned');
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    if (isOpen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMode(currentFilter.mode);
      setSemesterKey(currentFilter.semesterKey);
      setManualProjectIds(currentFilter.projectIds);
      setManualCuratorIds(currentFilter.curatorIds);
      setValidationError('');
    }
  }, [isOpen, currentFilter]);

  const periodItems = useMemo(() => {
    if (mode === 'active') return previewItems.filter((item) => item.isActive);
    if (mode === 'archived') return previewItems.filter((item) => item.isArchived);
    if (mode === 'semester') {
      return semesterKey
        ? previewItems.filter((item) => item.semesterKey === semesterKey)
        : [];
    }
    return previewItems;
  }, [previewItems, mode, semesterKey]);

  const { projectTeamCount, curatorTeamCount, projectToCurators, curatorToProjects } = useMemo(() => {
    const pCount = new Map<string, number>();
    const cCount = new Map<string, number>();
    const pToC = new Map<string, Set<string>>();
    const cToP = new Map<string, Set<string>>();

    periodItems.forEach((item) => {
      if (item.caseId) {
        pCount.set(item.caseId, (pCount.get(item.caseId) || 0) + 1);
        if (!pToC.has(item.caseId)) pToC.set(item.caseId, new Set());
      }

      item.curatorUserIds.forEach((curatorId) => {
        cCount.set(curatorId, (cCount.get(curatorId) || 0) + 1);
        if (!cToP.has(curatorId)) cToP.set(curatorId, new Set());

        if (item.caseId) {
          pToC.get(item.caseId)?.add(curatorId);
          cToP.get(curatorId)?.add(item.caseId);
        }
      });
    });

    return {
      projectTeamCount: pCount,
      curatorTeamCount: cCount,
      projectToCurators: pToC,
      curatorToProjects: cToP,
    };
  }, [periodItems]);

  const lockedCuratorIds = useMemo(() => {
    const set = new Set<string>();
    manualProjectIds.forEach((pId) => {
      projectToCurators.get(pId)?.forEach((cId) => set.add(cId));
    });
    return set;
  }, [manualProjectIds, projectToCurators]);

  const lockedProjectIds = useMemo(() => {
    const set = new Set<string>();
    manualCuratorIds.forEach((cId) => {
      curatorToProjects.get(cId)?.forEach((pId) => set.add(pId));
    });
    return set;
  }, [manualCuratorIds, curatorToProjects]);

  const effectiveProjectIds = useMemo(
    () => Array.from(new Set([...manualProjectIds, ...lockedProjectIds])),
    [manualProjectIds, lockedProjectIds],
  );

  const effectiveCuratorIds = useMemo(
    () => Array.from(new Set([...manualCuratorIds, ...lockedCuratorIds])),
    [manualCuratorIds, lockedCuratorIds],
  );

  const visibleProjects = useMemo(() => {
    if (projectScope === 'all') return projects;
    return projects.filter(
      (p) => (projectTeamCount.get(p.id) || 0) > 0 || effectiveProjectIds.includes(p.id),
    );
  }, [projects, projectScope, projectTeamCount, effectiveProjectIds]);

  const visibleCurators = useMemo(() => {
    if (curatorScope === 'all') return curators;
    return curators.filter(
      (c) => (curatorTeamCount.get(c.id) || 0) > 0 || effectiveCuratorIds.includes(c.id),
    );
  }, [curators, curatorScope, curatorTeamCount, effectiveCuratorIds]);

  const matchingCount = useMemo(() => {
    return periodItems.filter((item) => {
      const projectOk =
        effectiveProjectIds.length === 0 ||
        (item.caseId !== null && effectiveProjectIds.includes(item.caseId));
      const curatorOk =
        effectiveCuratorIds.length === 0 ||
        item.curatorUserIds.some((cId) => effectiveCuratorIds.includes(cId));
      return projectOk && curatorOk;
    }).length;
  }, [periodItems, effectiveProjectIds, effectiveCuratorIds]);

  if (!isOpen) return null;

  const handleModeChange = (nextMode: ReportPeriodMode) => {
    setValidationError('');
    setMode(nextMode);
    if (nextMode === 'semester' && !semesterKey && semesters.length > 0) {
      setSemesterKey(semesters[0].key);
    }
  };

  const toggleProject = (projectId: string) => {
    if (lockedProjectIds.has(projectId)) return;
    setManualProjectIds((prev) =>
      prev.includes(projectId) ? prev.filter((id) => id !== projectId) : [...prev, projectId],
    );
  };

  const toggleCurator = (curatorId: string) => {
    if (lockedCuratorIds.has(curatorId)) return;
    setManualCuratorIds((prev) =>
      prev.includes(curatorId) ? prev.filter((id) => id !== curatorId) : [...prev, curatorId],
    );
  };

  const handleSelectAllProjects = () => {
    const selectableIds = visibleProjects
      .map((p) => p.id)
      .filter((id) => !lockedProjectIds.has(id));
    const allSelected =
      selectableIds.length > 0 && selectableIds.every((id) => manualProjectIds.includes(id));

    setManualProjectIds(
      allSelected
        ? manualProjectIds.filter((id) => !selectableIds.includes(id))
        : Array.from(new Set([...manualProjectIds, ...selectableIds])),
    );
  };

  const handleSelectAllCurators = () => {
    const selectableIds = visibleCurators
      .map((c) => c.id)
      .filter((id) => !lockedCuratorIds.has(id));
    const allSelected =
      selectableIds.length > 0 && selectableIds.every((id) => manualCuratorIds.includes(id));

    setManualCuratorIds(
      allSelected
        ? manualCuratorIds.filter((id) => !selectableIds.includes(id))
        : Array.from(new Set([...manualCuratorIds, ...selectableIds])),
    );
  };

  const handleReset = () => {
    setValidationError('');
    setMode(DEFAULT_REPORT_FILTER.mode);
    setSemesterKey(DEFAULT_REPORT_FILTER.semesterKey);
    setManualProjectIds([]);
    setManualCuratorIds([]);
    onApply(DEFAULT_REPORT_FILTER);
    onClose();
  };

  const handleApply = () => {
    if (mode === 'semester' && !semesterKey) {
      setValidationError('Выберите семестр');
      return;
    }

    onApply({
      mode,
      semesterKey,
      projectIds: effectiveProjectIds,
      curatorIds: effectiveCuratorIds,
    });
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-container modal-large report-filter-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header-bar">
          <button type="button" className="modal-close-circle" onClick={onClose}>
            <CloseIcon />
          </button>
        </div>

        <div className="modal-body report-filter-body">
          <div className="report-filter-title">Фильтр отчёта</div>

          <div className="report-filter-section">
            <div className="report-filter-section-label">Период</div>
            <div className="report-period-tabs">
              <button
                type="button"
                className={`report-period-tab ${mode === 'active' ? 'active' : ''}`}
                onClick={() => handleModeChange('active')}
              >
                Активные сейчас
              </button>
              <button
                type="button"
                className={`report-period-tab ${mode === 'archived' ? 'active' : ''}`}
                onClick={() => handleModeChange('archived')}
              >
                Архивные
              </button>
              <button
                type="button"
                className={`report-period-tab ${mode === 'all' ? 'active' : ''}`}
                onClick={() => handleModeChange('all')}
              >
                Все
              </button>
              <button
                type="button"
                className={`report-period-tab ${mode === 'semester' ? 'active' : ''}`}
                onClick={() => handleModeChange('semester')}
              >
                За семестр
              </button>
            </div>

            {mode === 'semester' && (
              <div className="report-period-control">
                {optionsLoading ? (
                  <div className="loading-cases">Загрузка семестров...</div>
                ) : semesters.length === 0 ? (
                  <div className="report-filter-empty">Нет доступных семестров в истории</div>
                ) : (
                  <div className="report-semester-chips">
                    {semesters.map((sem) => (
                      <button
                        key={sem.key}
                        type="button"
                        className={`report-semester-chip ${
                          semesterKey === sem.key ? 'active' : ''
                        }`}
                        onClick={() => {
                          setValidationError('');
                          setSemesterKey(sem.key);
                        }}
                      >
                        {sem.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="report-filter-section">
            <div className="report-filter-section-header">
              <div className="report-filter-title-with-toggle">
                <span className="report-filter-section-label">Проекты</span>
                <div className="report-subfilter-toggle">
                  <button
                    type="button"
                    className={`report-subfilter-btn ${projectScope === 'with_teams' ? 'active' : ''}`}
                    onClick={() => setProjectScope('with_teams')}
                  >
                    С командами
                  </button>
                  <button
                    type="button"
                    className={`report-subfilter-btn ${projectScope === 'all' ? 'active' : ''}`}
                    onClick={() => setProjectScope('all')}
                  >
                    Все
                  </button>
                </div>
              </div>

              <div className="report-filter-header-actions">
                {visibleProjects.length > 0 && (
                  <button
                    type="button"
                    className="report-select-all-btn"
                    onClick={handleSelectAllProjects}
                  >
                    Выбрать все
                  </button>
                )}
                {effectiveProjectIds.length > 0 && (
                  <span className="report-filter-hint">
                    Выбрано: {effectiveProjectIds.length}
                  </span>
                )}
              </div>
            </div>

            <div className="cases-scroll-list report-filter-list">
              {optionsLoading ? (
                <div className="loading-cases">Загрузка проектов...</div>
              ) : visibleProjects.length === 0 ? (
                <div className="report-filter-empty">
                  В выбранном периоде нет проектов с командами
                </div>
              ) : (
                visibleProjects.map((project) => {
                  const isLocked = lockedProjectIds.has(project.id);
                  const isSelected = effectiveProjectIds.includes(project.id);
                  const count = projectTeamCount.get(project.id) || 0;

                  return (
                    <div
                      key={project.id}
                      className={`case-item-modal ${isSelected ? 'selected' : ''} ${
                        isLocked ? 'locked' : ''
                      }`}
                      onClick={() => toggleProject(project.id)}
                      title={
                        isLocked
                          ? 'Автоматически выбран, так как связан с выбранным куратором'
                          : undefined
                      }
                    >
                      <div className="case-checkbox-modal">
                        {isSelected && <CheckIcon />}
                      </div>
                      <span className="case-title-modal">{project.title}</span>
                      {isLocked ? (
                        <span className="report-item-badge locked">Связан с куратором</span>
                      ) : (
                        <span className={`report-item-badge ${count === 0 ? 'empty' : ''}`}>
                          {count === 0 ? 'Нет команд' : `Команд: ${count}`}
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="report-filter-section">
            <div className="report-filter-section-header">
              <div className="report-filter-title-with-toggle">
                <span className="report-filter-section-label">Кураторы</span>
                <div className="report-subfilter-toggle">
                  <button
                    type="button"
                    className={`report-subfilter-btn ${curatorScope === 'assigned' ? 'active' : ''}`}
                    onClick={() => setCuratorScope('assigned')}
                  >
                    Закреплённые
                  </button>
                  <button
                    type="button"
                    className={`report-subfilter-btn ${curatorScope === 'all' ? 'active' : ''}`}
                    onClick={() => setCuratorScope('all')}
                  >
                    Все
                  </button>
                </div>
              </div>

              <div className="report-filter-header-actions">
                {visibleCurators.length > 0 && (
                  <button
                    type="button"
                    className="report-select-all-btn"
                    onClick={handleSelectAllCurators}
                  >
                    Выбрать все
                  </button>
                )}
                {effectiveCuratorIds.length > 0 && (
                  <span className="report-filter-hint">
                    Выбрано: {effectiveCuratorIds.length}
                  </span>
                )}
              </div>
            </div>

            <div className="cases-scroll-list report-filter-list">
              {optionsLoading ? (
                <div className="loading-cases">Загрузка кураторов...</div>
              ) : visibleCurators.length === 0 ? (
                <div className="report-filter-empty">
                  В выбранном периоде нет закреплённых кураторов
                </div>
              ) : (
                visibleCurators.map((curator) => {
                  const isLocked = lockedCuratorIds.has(curator.id);
                  const isSelected = effectiveCuratorIds.includes(curator.id);
                  const count = curatorTeamCount.get(curator.id) || 0;

                  return (
                    <div
                      key={curator.id}
                      className={`case-item-modal ${isSelected ? 'selected' : ''} ${
                        isLocked ? 'locked' : ''
                      }`}
                      onClick={() => toggleCurator(curator.id)}
                      title={
                        isLocked
                          ? 'Автоматически выбран, так как связан с выбранным проектом'
                          : undefined
                      }
                    >
                      <div className="case-checkbox-modal">
                        {isSelected && <CheckIcon />}
                      </div>
                      <span className="case-title-modal">{curator.email}</span>
                      {isLocked ? (
                        <span className="report-item-badge locked">Связан с проектом</span>
                      ) : (
                        <span className={`report-item-badge ${count === 0 ? 'empty' : ''}`}>
                          {count === 0 ? 'Не закреплён' : `Команд: ${count}`}
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {validationError && (
            <div className="report-filter-error">{validationError}</div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="modal-reset-btn" onClick={handleReset}>
            Сбросить
          </button>
          <button type="button" className="modal-apply-btn" onClick={handleApply}>
            Применить ({matchingCount})
          </button>
        </div>
      </div>
    </div>
  );
};

export default ReportFilterModal;