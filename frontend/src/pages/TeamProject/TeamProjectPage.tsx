import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import Header from '../../components/common/Header/Header';
import Breadcrumb from '../../components/common/Breadcrumb/Breadcrumb';
import ImportedStudentsModal from '../../components/Modals/ImportedStudentsModal';
import { importTeamProjectStudents, type TeamProjectImportResult } from '../../services/teamproject';
import { getUniversities, type University } from '../../services/universities';
import './teamProjectPage.css';

const ERROR_MESSAGES: Record<number, string> = {
  401: 'Войдите в систему, чтобы импортировать студентов.',
  403: 'У этой учётной записи нет доступа к данным в TeamProject.',
  404: 'Университет или данные TeamProject не найдены. Проверьте выбор университета.',
  422: 'Проверьте логин, пароль, год, семестр и университет.',
  424: 'TeamProject отклонил вход. Проверьте логин и пароль; возможно, требуется дополнительное действие в SSO УрФУ.',
  502: 'Не удалось получить данные из TeamProject. Попробуйте позже.',
  504: 'TeamProject не ответил вовремя. Попробуйте ещё раз.',
};

export default function TeamProjectPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [term, setTerm] = useState('1');
  const [universityId, setUniversityId] = useState('');
  const [universities, setUniversities] = useState<University[]>([]);
  const [universitiesLoading, setUniversitiesLoading] = useState(true);
  const [universitiesError, setUniversitiesError] = useState('');
  const [retry, setRetry] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<TeamProjectImportResult | null>(null);
  const [studentsOpen, setStudentsOpen] = useState(false);
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  useEffect(() => {
    let active = true;
    getUniversities().then(items => {
      if (active) setUniversities(items);
    }).catch(() => {
      if (active) setUniversitiesError('Не удалось загрузить список университетов.');
    }).finally(() => {
      if (active) setUniversitiesLoading(false);
    });
    return () => { active = false; };
  }, [retry]);

  const clearResult = () => { setError(''); setResult(null); setStudentsOpen(false); };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (request.current) return;
    clearResult();
    if (!username.trim() || !password) {
      setError('Введите логин и пароль TeamProject.');
      return;
    }
    if (!Number.isInteger(Number(year)) || Number(year) < 1 || Number(year) > 9999
      || !universities.some(item => item.id === Number(universityId))) {
      setError('Укажите год и выберите университет из списка.');
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    try {
      const imported = await importTeamProjectStudents({
        username: username.trim(), password, year: Number(year), term: Number(term),
        university_id: Number(universityId),
      }, controller.signal);
      if (!controller.signal.aborted) setResult(imported);
    } catch (err: unknown) {
      if (controller.signal.aborted || axios.isCancel(err)) return;
      setError(axios.isAxiosError(err)
        ? ERROR_MESSAGES[err.response?.status ?? 0] ?? 'Не удалось подтвердить результат импорта. Повторный запуск пропустит уже сохранённых студентов.'
        : 'Не удалось обработать результат импорта. Попробуйте ещё раз.');
    } finally {
      request.current = null;
      if (!controller.signal.aborted) {
        setPassword('');
        setLoading(false);
      }
    }
  };

  return (
    <div className="page-wrapper teamproject-page">
      <Header />
      <Breadcrumb items={[{ label: 'Главная', path: '/' }, { label: 'Команды', path: '/teams' }, { label: 'Импорт из TeamProject' }]} />
      <main>
        <h1>Импорт студентов из TeamProject</h1>
        <p className="teamproject-description">Добавьте студентов из всех доступных активных проектов за выбранный период. Уже импортированные студенты будут пропущены.</p>
        <form className="teamproject-panel teamproject-form" onSubmit={handleSubmit} aria-busy={loading}>
          <label htmlFor="teamproject-username">Логин УрФУ</label>
          <input id="teamproject-username" value={username} required disabled={loading}
            autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="Логин для входа в TeamProject"
            onChange={event => { setUsername(event.target.value); clearResult(); }} />
          <label htmlFor="teamproject-password">Пароль УрФУ</label>
          <input id="teamproject-password" type="password" value={password} required disabled={loading}
            autoComplete="off" aria-describedby="teamproject-credentials-hint"
            onChange={event => { setPassword(event.target.value); clearResult(); }} />
          <p id="teamproject-credentials-hint" className="teamproject-hint">Учётные данные используются только для текущего импорта. Пароль и токен не сохраняются в системе.</p>
          <label htmlFor="teamproject-year">Год в TeamProject</label>
          <input id="teamproject-year" type="number" min="1" max="9999" step="1" value={year} required disabled={loading}
            onChange={event => { setYear(event.target.value); clearResult(); }} />
          <label htmlFor="teamproject-term">Семестр в TeamProject</label>
          <select id="teamproject-term" value={term} disabled={loading}
            onChange={event => { setTerm(event.target.value); clearResult(); }}>
            <option value="1">1</option><option value="2">2</option>
          </select>
          <label htmlFor="teamproject-university">Университет для импортируемых студентов</label>
          <select id="teamproject-university" value={universityId} required disabled={loading || universitiesLoading}
            onChange={event => { setUniversityId(event.target.value); clearResult(); }}>
            <option value="">{universitiesLoading ? 'Загрузка…' : 'Выберите университет'}</option>
            {universities.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          {universitiesError && <div role="alert" className="teamproject-error">
            <p>{universitiesError}</p>
            <button type="button" className="teamproject-button teamproject-secondary" disabled={universitiesLoading || loading}
              onClick={() => { setUniversitiesError(''); setUniversitiesLoading(true); setRetry(value => value + 1); }}>Повторить загрузку</button>
          </div>}
          {!universitiesLoading && !universitiesError && universities.length === 0 && <p role="status">Список университетов пуст. Добавьте университет перед импортом.</p>}
          <div className="teamproject-actions">
            <button className="teamproject-button" type="submit"
              disabled={loading || universitiesLoading || !!universitiesError || !universityId || !username.trim() || !password}>
              {loading ? 'Импортируем…' : 'Импортировать студентов'}
            </button>
            <button className="teamproject-button teamproject-secondary" type="button" disabled={loading}
              onClick={() => { setUsername(''); setPassword(''); clearResult(); }}>Очистить учётные данные</button>
          </div>
          <div role="status" className="teamproject-hint">{loading ? 'Получаем проекты и участников, затем сохраняем новых студентов…' : ''}</div>
          {error && <p className="teamproject-error" role="alert">{error}</p>}
        </form>
        {result && <section className="teamproject-panel teamproject-results" role="status">
          <h2>Импорт завершён</h2>
          <dl className="teamproject-summary">
            <div><dt>Добавлено студентов</dt><dd>{result.created}</dd></div>
            <div><dt>Уже существовали</dt><dd>{result.skipped}</dd></div>
          </dl>
          <div>
            <button type="button" className="teamproject-button teamproject-secondary"
              disabled={result.created_students.length === 0}
              onClick={() => setStudentsOpen(true)}>
              Посмотреть созданных студентов ({result.created})
            </button>
          </div>
          {result.created + result.skipped === 0 && <p>За выбранный период студенты не найдены.</p>}
          <Link to="/teams">К командам</Link>
        </section>}
        {studentsOpen && result && <ImportedStudentsModal
          students={result.created_students}
          onClose={() => setStudentsOpen(false)}
        />}
      </main>
    </div>
  );
}
