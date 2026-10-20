import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BookOpen,
  CheckCheck,
  ClipboardList,
  FileCheck2,
  FileText,
  GraduationCap,
  Plus,
  ScanText,
  Users,
} from 'lucide-react';
import { classesApi } from '../../api/classes.api';
import { assessmentsApi } from '../../api/assessments.api';
import ErrorAlert from '../../components/ui/ErrorAlert';
import LoadingState from '../../components/ui/LoadingState';
import StatusBadge from '../../components/ui/StatusBadge';
import { formatLocaleDate } from '../../i18n/translations';
import { useAuthStore } from '../../store/authStore';
import { useLocale } from '../../i18n/LocaleProvider';

const workflow = [
  {
    number: '01',
    title: 'Create an assessment',
    description: 'Start with the class, subject, and assessment details.',
    to: '/assessments',
    icon: ClipboardList,
  },
  {
    number: '02',
    title: 'Shape questions and outcomes',
    description: 'Write questions, configure marks, and map learning outcomes.',
    to: '/assessments',
    icon: FileCheck2,
  },
  {
    number: '03',
    title: 'Extract student answers',
    description: 'Bring in student papers and inspect OCR-extracted responses.',
    to: '/papers',
    icon: ScanText,
  },
  {
    number: '04',
    title: 'Review AI-assisted evaluations',
    description: 'Compare responses, answer keys, and suggested feedback.',
    to: '/papers',
    icon: CheckCheck,
  },
  {
    number: '05',
    title: 'Finalize teacher decisions',
    description: 'Review and approve or adjust grades with teacher oversight.',
    to: '/papers',
    icon: GraduationCap,
  },
];

function observeReveals(node) {
  if (!node) return undefined;
  const elements = node.querySelectorAll('.reveal-on-scroll');
  if (!('IntersectionObserver' in window)) {
    elements.forEach((element) => element.classList.add('is-visible'));
    return undefined;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.16 });

  elements.forEach((element) => observer.observe(element));
  return () => observer.disconnect();
}

function getDocuments(response) {
  return response?.data?.docs || (Array.isArray(response?.data) ? response.data : []);
}

function getTotal(response, documents) {
  return response?.data?.totalDocs ?? documents.length;
}

export default function DashboardPage() {
  const user = useAuthStore((state) => state.user);
  const { t, language } = useLocale();
  const dashboardRef = useRef(null);

  const classesQuery = useQuery({
    queryKey: ['classes', { page: 1, limit: 1, sortBy: 'createdAt:desc' }],
    queryFn: () => classesApi.getAll({ page: 1, limit: 1, sortBy: 'createdAt:desc' }),
    staleTime: 60_000,
  });
  const assessmentsQuery = useQuery({
    queryKey: ['assessments', { page: 1, limit: 5, sortBy: 'createdAt:desc' }],
    queryFn: () => assessmentsApi.getAll({ page: 1, limit: 5, sortBy: 'createdAt:desc' }),
    staleTime: 60_000,
  });
  const reviewQueueQuery = useQuery({
    queryKey: ['dashboard-assessment-review-queue'],
    queryFn: () => Promise.all([
      assessmentsApi.getAll({ page: 1, limit: 1, status: 'ReadyForCorrection' }),
      assessmentsApi.getAll({ page: 1, limit: 1, status: 'Correcting' }),
    ]),
    staleTime: 60_000,
  });

  const classDocs = getDocuments(classesQuery.data);
  const assessmentDocs = getDocuments(assessmentsQuery.data);
  const recentAssessments = [...assessmentDocs]
    .sort((a, b) => new Date(b.createdAt || b.date || 0) - new Date(a.createdAt || a.date || 0))
    .slice(0, 4);
  const reviewQueueCount = reviewQueueQuery.data?.reduce(
    (total, response) => total + getTotal(response, getDocuments(response)),
    0
  );

  useEffect(() => observeReveals(dashboardRef.current), []);

  useEffect(() => {
    const hero = dashboardRef.current?.querySelector('.dashboard-hero');
    const art = hero?.querySelector('.dashboard-art');
    const parallaxItems = art?.querySelectorAll('[data-depth]');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer = window.matchMedia('(pointer: fine)');
    if (!hero || !parallaxItems?.length || reducedMotion.matches || !finePointer.matches) {
      return undefined;
    }

    const handlePointerMove = (event) => {
      const bounds = hero.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width - 0.5;
      const y = (event.clientY - bounds.top) / bounds.height - 0.5;
      parallaxItems.forEach((item) => {
        const depth = Number(item.dataset.depth) || 0;
        item.style.translate = `${x * depth * 14}px ${y * depth * 14}px`;
      });
    };
    const resetParallax = () => {
      parallaxItems.forEach((item) => { item.style.translate = ''; });
    };

    hero.addEventListener('pointermove', handlePointerMove);
    hero.addEventListener('pointerleave', resetParallax);
    return () => {
      hero.removeEventListener('pointermove', handlePointerMove);
      hero.removeEventListener('pointerleave', resetParallax);
      resetParallax();
    };
  }, []);

  return (
    <div className="dashboard" ref={dashboardRef}>
      <section className="dashboard-hero">
        <div className="dashboard-hero__copy">
          <span className="dashboard-eyebrow">{t('The educator’s workbench')}</span>
          <h1>
            {t('Welcome back,')}{' '}
            <span className="dashboard-hero__name" data-user-content>{user?.firstName || t('Educator')}</span>
          </h1>
          <p>{t('A clear path from the first question to the final teacher review.')}</p>
          <div className="dashboard-hero__actions">
            <Link to="/assessments" className="button-primary">
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t('Create an assessment')}
            </Link>
            <Link to="/papers" className="button-quiet">
              {t('Review student papers')}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="dashboard-art" aria-hidden="true">
          <div className="dashboard-art__geometry" data-depth="0.35" />
          <div className="dashboard-art__paper-sheet" data-depth="0.75">
            <div className="dashboard-art__paper-heading">
              <span />
              <span />
            </div>
            <div className="dashboard-art__paper-question"><b>01</b><span /><span /></div>
            <div className="dashboard-art__paper-question"><b>02</b><span /><span /></div>
            <div className="dashboard-art__paper-mark"><span>✓</span><i /></div>
          </div>
          <div className="dashboard-art__book" data-depth="1">
            <BookOpen />
          </div>
          <div className="dashboard-art__pencil" data-depth="0.65" />
          <div className="dashboard-art__seal" data-depth="0.5">
            <GraduationCap />
          </div>
        </div>
      </section>

      <section className="dashboard-overview reveal-on-scroll" aria-label={t('Your work at a glance')}>
        <div className="dashboard-overview__heading">
          <div>
            <span className="editorial-eyebrow">{t('Your classroom desk')}</span>
            <h2>{t('Your work at a glance')}</h2>
          </div>
          <Link to="/assessments" className="text-sm font-semibold text-indigo-600 hover:text-academic-orange">
            {t('All assessments')} <ArrowRight className="ms-1 inline h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="dashboard-overview__grid">
          <div className="dashboard-counts">
            <Link to="/classes" className="dashboard-count">
              <span className="dashboard-count__icon"><Users className="h-4 w-4" aria-hidden="true" /></span>
              <span className="dashboard-count__value">
                {classesQuery.isLoading ? '—' : getTotal(classesQuery.data, classDocs)}
              </span>
              <span className="dashboard-count__label">{t('Classrooms')}</span>
            </Link>
            <Link to="/assessments" className="dashboard-count">
              <span className="dashboard-count__icon dashboard-count__icon--orange"><FileCheck2 className="h-4 w-4" aria-hidden="true" /></span>
              <span className="dashboard-count__value">
                {assessmentsQuery.isLoading ? '—' : getTotal(assessmentsQuery.data, assessmentDocs)}
              </span>
              <span className="dashboard-count__label">{t('Assessments')}</span>
            </Link>
            <Link to="/assessments" className="dashboard-count dashboard-count--priority">
              <span className="dashboard-count__icon dashboard-count__icon--gold"><CheckCheck className="h-4 w-4" aria-hidden="true" /></span>
              <span className="dashboard-count__value">
                {reviewQueueQuery.isLoading ? '—' : reviewQueueCount ?? '—'}
              </span>
              <span className="dashboard-count__label">{t('In correction')}</span>
            </Link>
          </div>

          <div className="dashboard-recent">
            <div className="dashboard-recent__heading">
              <h3>{t('Recent assessments')}</h3>
              <span>{t('Recently created')}</span>
            </div>
            {assessmentsQuery.isLoading ? (
              <LoadingState message="Loading assessments..." />
            ) : assessmentsQuery.isError ? (
              <ErrorAlert
                title="Could not load assessments"
                message={assessmentsQuery.error?.message || 'An error occurred communicating with the server.'}
                onRetry={assessmentsQuery.refetch}
              />
            ) : recentAssessments.length ? (
              <ul className="dashboard-recent__list">
                {recentAssessments.map((assessment) => (
                  <li key={assessment._id || assessment.id}>
                    <Link to={`/assessments/${assessment._id || assessment.id}`}>
                      <span className="dashboard-recent__title" data-user-content>{assessment.title || t('Untitled Assessment')}</span>
                      <span className="dashboard-recent__meta">
                        <span data-user-content>{assessment.class?.name || assessment.subject || t('Assessment')}</span>
                        {assessment.createdAt && <time dateTime={assessment.createdAt}>{formatLocaleDate(assessment.createdAt, language)}</time>}
                      </span>
                    </Link>
                    <StatusBadge status={assessment.status || 'Draft'} />
                  </li>
                ))}
              </ul>
            ) : (
              <div className="dashboard-recent__empty">
                <p>{t('No assessments created yet')}</p>
                <Link to="/assessments">{t('Create your first assessment')} <ArrowRight className="ms-1 inline h-4 w-4" /></Link>
              </div>
            )}
          </div>
        </div>
        {classesQuery.isError && (
          <ErrorAlert
            title="Could not load classrooms"
            message={classesQuery.error?.message || 'An error occurred communicating with the server.'}
            onRetry={classesQuery.refetch}
          />
        )}
        {reviewQueueQuery.isError && (
          <ErrorAlert
            title="Could not load assessments for correction"
            message={reviewQueueQuery.error?.message || 'An error occurred communicating with the server.'}
            onRetry={reviewQueueQuery.refetch}
          />
        )}
      </section>

      <section className="dashboard-story reveal-on-scroll">
        <div className="dashboard-story__intro">
          <span className="editorial-eyebrow">{t('Five steps, one workflow')}</span>
          <h2>{t('Thoughtful assessment, start to finish.')}</h2>
          <p>{t('Keep assessment design, student responses, and evaluation together while leaving the important decisions with the teacher.')}</p>
        </div>

        <ol className="workflow-list">
          {workflow.map(({ number, title, description, to, icon: Icon }) => (
            <li className="workflow-step" key={number}>
              <span className="workflow-step__number">{number}</span>
              <span className="workflow-step__icon"><Icon className="h-4 w-4" aria-hidden="true" /></span>
              <div>
                <h3>{t(title)}</h3>
                <p>{t(description)}</p>
              </div>
              <Link
                to={to}
                className="workflow-step__link"
                aria-label={t(title)}
              >
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <section className="dashboard-resources reveal-on-scroll">
        <div>
          <span className="editorial-eyebrow">{t('Your teaching workspace')}</span>
          <h2>{t('Everything has its place.')}</h2>
          <p className="dashboard-resources__intro">
            {t('Move directly to the work in front of you, from a class roster to a paper ready for review.')}
          </p>
        </div>
        <div className="workspace-links">
          <Link className="workspace-link" to="/classes"><span className="workspace-link__icon"><BookOpen className="h-4 w-4" /></span><span>{t('Classrooms')}</span><ArrowRight className="ms-auto h-4 w-4" /></Link>
          <Link className="workspace-link" to="/students"><span className="workspace-link__icon"><Users className="h-4 w-4" /></span><span>{t('Students')}</span><ArrowRight className="ms-auto h-4 w-4" /></Link>
          <Link className="workspace-link" to="/learning-outcomes"><span className="workspace-link__icon"><GraduationCap className="h-4 w-4" /></span><span>{t('Learning Outcomes')}</span><ArrowRight className="ms-auto h-4 w-4" /></Link>
          <Link className="workspace-link" to="/assessments"><span className="workspace-link__icon"><FileCheck2 className="h-4 w-4" /></span><span>{t('Assessment Studio')}</span><ArrowRight className="ms-auto h-4 w-4" /></Link>
          <Link className="workspace-link" to="/papers"><span className="workspace-link__icon"><ScanText className="h-4 w-4" /></span><span>{t('Student papers & OCR')}</span><FileText className="ms-auto h-4 w-4" /></Link>
        </div>
      </section>
    </div>
  );
}
