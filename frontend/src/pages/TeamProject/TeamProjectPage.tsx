import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import axios from 'axios';
import Header from '../../components/common/Header/Header';
import Breadcrumb from '../../components/common/Breadcrumb/Breadcrumb';
import { getTeamProject } from '../../services/teamproject';
import './teamProjectPage.css';

const ERROR_MESSAGES: Record<number, string> = {
  403: 'У этой учётной записи нет доступа к проекту в TeamProject.',
  404: 'Проект не найден. Проверьте ID проекта.',
  422: 'Проверьте ID проекта и токен TeamProject.',
  424: 'Токен TeamProject истёк или недействителен. Вставьте свежий токен.',
  502: 'Не удалось получить данные из TeamProject. Попробуйте позже.',
  504: 'TeamProject не ответил вовремя. Попробуйте ещё раз.',
};
const UUID_PATTERN = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

export default function TeamProjectPage() {
  const [token, setToken] = useState('');
  const [instanceId, setInstanceId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<Awaited<ReturnType<typeof getTeamProject>> | null>(null);
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  const clearResult = () => { setError(''); setData(null); };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (request.current) return;
    clearResult();
    const accessToken = token.trim().replace(/^Bearer\s+/i, '');
    if (!UUID_PATTERN.test(instanceId.trim())) {
      setError('Введите полный ID проекта в формате UUID.');
      return;
    }
    if (!/^[A-Za-z0-9._~+/-]+=*$/.test(accessToken)) {
      setError('Вставьте токен TeamProject без кавычек и переносов строк.');
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    try {
      const result = await getTeamProject(instanceId.trim(), accessToken, controller.signal);
      if (!controller.signal.aborted) setData(result);
    } catch (err: unknown) {
      if (controller.signal.aborted || axios.isCancel(err)) return;
      controller.abort();
      setError(axios.isAxiosError(err)
        ? ERROR_MESSAGES[err.response?.status ?? 0] ?? 'Не удалось загрузить проект. Проверьте соединение и повторите попытку.'
        : 'Не удалось обработать данные проекта. Попробуйте ещё раз.');
    } finally {
      if (request.current === controller) request.current = null;
      setLoading(false);
    }
  };

  return (
    <div className="page-wrapper teamproject-page">
      <Header />
      <Breadcrumb items={[{ label: 'Главная', path: '/' }, { label: 'Команды', path: '/teams' }, { label: 'Импорт из TeamProject' }]} />
      <main>
        <h1>Данные из TeamProject</h1>
        <p className="teamproject-description">Загрузите проект и его участников для просмотра. Данные пока не сохраняются в систему.</p>
        <form className="teamproject-panel teamproject-form" onSubmit={handleSubmit} aria-busy={loading}>
          <label htmlFor="teamproject-id">ID проекта</label>
          <input id="teamproject-id" value={instanceId} required disabled={loading}
            placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" autoCapitalize="none" spellCheck={false}
            aria-describedby="teamproject-id-hint"
            onChange={event => { setInstanceId(event.target.value); clearResult(); }} />
          <p id="teamproject-id-hint" className="teamproject-hint">UUID проекта (instance_id), используемый в запросах TeamProject.</p>
          <label htmlFor="teamproject-token">Токен TeamProject</label>
          <input id="teamproject-token" type="password" value={token} required disabled={loading}
            autoComplete="off" spellCheck={false} autoCapitalize="none" placeholder="Вставьте токен"
            aria-describedby="teamproject-token-hint"
            onChange={event => { setToken(event.target.value); clearResult(); }} />
          <p id="teamproject-token-hint" className="teamproject-hint">Токен используется для загрузки и не сохраняется. При уходе со страницы его потребуется вставить заново.</p>
          <div className="teamproject-actions">
            <button className="teamproject-button" type="submit" disabled={loading || !token.trim() || !instanceId.trim()}>
              {loading ? 'Загрузка…' : 'Загрузить из TeamProject'}
            </button>
            <button className="teamproject-button teamproject-secondary" type="button" disabled={loading}
              onClick={() => { setToken(''); setInstanceId(''); clearResult(); }}>Очистить</button>
          </div>
          <div role="status" className="teamproject-hint">{loading ? 'Загружаем проект, паспорт и участников…' : ''}</div>
          {error && <p className="teamproject-error" role="alert">{error}</p>}
        </form>
        {data && (
          <div className="teamproject-results" aria-live="polite">
            <section className="teamproject-panel">
              <h2>{data.info.project.title}</h2>
              <dl className="teamproject-details">
                <dt>Номер проекта</dt><dd>{data.info.instanceNumber}</dd>
                <dt>Паспорт</dt><dd>{data.info.project.passportNumber}</dd>
                <dt>Период</dt><dd>{data.details.period.year}, семестр {data.details.period.term}</dd>
                <dt>Программа</dt><dd>{data.details.program.title}</dd>
                <dt>Заказчик</dt><dd>{data.team.customer.fullname}, {data.team.customer.organization}</dd>
              </dl>
              {([
                ['Описание', data.details.description], ['Цель', data.details.goal],
                ['Результат', data.details.result], ['Критерии', data.details.criteria],
              ]).map(([label, value]) => value && (
                <div className="teamproject-text" key={label}><h3>{label}</h3><p>{value}</p></div>
              ))}
            </section>
            {data.team.thematicGroups.length === 0 && <p>В проекте пока нет команд.</p>}
            {data.team.thematicGroups.map((group, index) => (
              <section className="teamproject-panel" key={`${group.program.code}-${index}`}>
                <h2>{group.program.title}{group.isMain ? ' · Основная команда' : ''}</h2>
                <p className="teamproject-description">Куратор: {group.curator?.fullname ?? 'Не назначен'} · Участников: {group.students.length}</p>
                {group.students.length === 0 ? <p>В команде пока нет участников.</p> : (
                  <div className="teamproject-table-wrapper">
                    <table>
                      <caption className="teamproject-hint">Участники команды</caption>
                      <thead><tr><th scope="col">ФИО</th><th scope="col">Группа</th><th scope="col">Роль</th><th scope="col">Email</th></tr></thead>
                      <tbody>{group.students.map(student => (
                        <tr key={student.id}><td>{student.fullname}</td><td>{student.groupName}</td><td>{student.role || '—'}</td><td>{student.contacts.email || '—'}</td></tr>
                      ))}</tbody>
                    </table>
                  </div>
                )}
              </section>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
