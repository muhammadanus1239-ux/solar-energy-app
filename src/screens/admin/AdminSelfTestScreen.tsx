import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Loader2,
  Play,
  ShieldAlert,
  Trash2,
  XCircle,
} from 'lucide-react';
import { UserProfile } from '../../types';
import { AdminHeader } from '../../components/admin/AdminHeader';
import { Button } from '../../components/ui/Button';
import {
  runFirebaseSelfTests,
  SELF_TEST_SECTIONS,
  SelfTestRunSummary,
  SelfTestStepResult,
} from '../../lib/selfTestRunner';
import { getReadableErrorMessage } from '../../lib/format';
import { evaluateAdminGuardAccess } from '../../lib/storeLogic';

interface AdminSelfTestScreenProps {
  profile: UserProfile | null;
  onBack: () => void;
  onRefreshCatalog: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const AdminSelfTestScreen: React.FC<AdminSelfTestScreenProps> = ({
  profile,
  onBack,
  onRefreshCatalog,
  onNotify,
}) => {
  const [running, setRunning] = useState(false);
  const [steps, setSteps] = useState<SelfTestStepResult[]>([]);
  const [cleanupLog, setCleanupLog] = useState<string[]>([]);
  const [summary, setSummary] = useState<SelfTestRunSummary | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  const groupedSteps = useMemo(() => {
    return SELF_TEST_SECTIONS.map((section) => ({
      section,
      items: steps.filter((s) => s.section === section),
    })).filter((g) => g.items.length > 0);
  }, [steps]);

  if (!evaluateAdminGuardAccess(profile).allowed) {
    return (
      <div className="flex-1 flex flex-col bg-[#F4F8F5]">
        <AdminHeader title="Self-Test" subtitle="Restricted" onBack={onBack} />
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-14 h-14 rounded-2xl bg-[#FEE2E2] text-[#DC2626] flex items-center justify-center mb-3">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h2 className="text-base font-bold text-[#12221B]">Admin Access Required</h2>
          <p className="text-xs text-[#6B7C74] mt-1">
            Authorized staff access only.
          </p>
        </div>
      </div>
    );
  }

  const handleRunAll = async () => {
    if (running || !profile) return;
    setRunning(true);
    setRunError(null);
    setSummary(null);
    setCleanupLog([]);
    try {
      const result = await runFirebaseSelfTests({
        adminUid: profile.uid,
        onProgress: (nextSteps, nextCleanup) => {
          setSteps(nextSteps);
          setCleanupLog(nextCleanup);
        },
      });
      setSummary(result);
      await onRefreshCatalog().catch(() => {});
      if (result.failed === 0) {
        onNotify('success', `${result.passed} of ${result.steps.length} passed!`);
      } else {
        onNotify(
          'error',
          `${result.passed} of ${result.steps.length} passed (${result.failed} failed). Review details below.`
        );
      }
    } catch (err: any) {
      const msg = getReadableErrorMessage(err, 'Self-test run failed.');
      setRunError(msg);
      onNotify('error', msg);
    } finally {
      setRunning(false);
    }
  };

  const passCount = steps.filter((s) => s.status === 'pass').length;
  const failCount = steps.filter((s) => s.status === 'fail').length;

  return (
    <div className="flex-1 flex flex-col bg-[#F4F8F5]">
      <AdminHeader
        title="Firebase Self-Test"
        subtitle={`Admin E2E & Security Suite (${steps.length} Tests)`}
        onBack={onBack}
      />

      <div className="p-4 md:p-0 max-w-4xl w-full space-y-4">
        {/* Mandatory Live DB Warning */}
        <div
          role="alert"
          className="bg-[#FEF3C7] border border-[#F59E0B] text-[#92400E] rounded-[16px] p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3 text-xs"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
            <div className="space-y-1">
              <p className="font-bold">Runs on the live database. Remove before public release</p>
              <p className="text-[11px] md:text-xs leading-relaxed">
                Uses an isolated secondary Firebase app instance for the throwaway customer (
                <code>selftest+...@askari.test</code>) and dedicated product{' '}
                <strong>ZZ SELFTEST PRODUCT</strong>, keeping your Admin session signed in.
              </p>
            </div>
          </div>

          <div className="md:w-auto shrink-0">
            <Button
              type="button"
              variant="accent"
              fullWidth
              loading={running}
              onClick={handleRunAll}
            >
              <Play className="w-4 h-4" />
              <span>{running ? `Running ${steps.length} Live E2E Tests...` : 'Run all tests'}</span>
            </Button>
          </div>
        </div>

        {runError && (
          <div className="bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C] rounded-xl p-3 text-xs font-medium">
            {runError}
          </div>
        )}

        {/* Final Summary Banner */}
        {(summary || steps.length > 0) && (
          <div
            className={`rounded-[16px] p-3.5 md:p-4 border flex items-center justify-between text-xs md:text-sm ${
              summary
                ? summary.failed === 0
                  ? 'bg-[#DCFCE7] border-[#BBF7D0] text-[#15803D]'
                  : 'bg-[#FEE2E2] border-[#FECACA] text-[#B91C1C]'
                : 'bg-white border-[#EAF2ED] text-[#12221B]'
            }`}
          >
            <div className="flex items-center gap-2 font-bold">
              <FlaskConical className="w-4 h-4 shrink-0" />
              <span>
                {summary
                  ? summary.failed === 0
                    ? `${summary.passed} of ${steps.length} passed`
                    : `${summary.passed} of ${steps.length} passed (${summary.failed} failed)`
                  : `Progress: ${passCount} of ${steps.length} passed · ${failCount} failed`}
              </span>
            </div>
            {summary && (
              <span className="text-[11px] md:text-xs font-semibold tabular-nums">
                {(summary.totalDurationMs / 1000).toFixed(1)}s
              </span>
            )}
          </div>
        )}

        {/* Section-Grouped Step Execution Log */}
        {groupedSteps.length > 0 && (
          <div className="space-y-4">
            <h2 className="font-display text-xs font-bold uppercase tracking-wider text-[#6B7C74]">
              Test Execution Log ({steps.length})
            </h2>

            {groupedSteps.map(({ section, items }) => {
              const sectionPassed = items.filter((s) => s.status === 'pass').length;
              const sectionFailed = items.filter((s) => s.status === 'fail').length;
              return (
                <section key={section} className="space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <h3 className="font-display text-xs md:text-sm font-bold text-[#0B3D2E]">
                      {section}
                    </h3>
                    <span
                      className={`text-[11px] font-bold tabular-nums ${
                        sectionFailed > 0
                          ? 'text-[#DC2626]'
                          : sectionPassed === items.length
                          ? 'text-[#15803D]'
                          : 'text-[#6B7C74]'
                      }`}
                    >
                      {sectionPassed} of {items.length} passed
                    </span>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                    {items.map((step) => (
                      <div
                        key={step.id}
                        className={`bg-white rounded-[14px] p-3.5 border space-y-1.5 ${
                          step.status === 'fail'
                            ? 'border-[#FECACA] bg-[#FFFDFD]'
                            : step.status === 'pass'
                            ? 'border-[#BBF7D0]'
                            : 'border-[#EAF2ED]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2 min-w-0">
                            {step.status === 'pass' ? (
                              <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                            ) : step.status === 'fail' ? (
                              <XCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                            ) : step.status === 'running' ? (
                              <Loader2 className="w-4 h-4 text-[#0B3D2E] animate-spin shrink-0 mt-0.5" />
                            ) : (
                              <div className="w-4 h-4 rounded-full border-2 border-[#DCE7E0] shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#12221B] leading-snug">
                                #{step.number}. {step.title}
                              </p>
                              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                <span
                                  className={`inline-block text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                                    step.group === 'security'
                                      ? 'bg-[#EEF2FF] text-[#3730A3]'
                                      : 'bg-[#EAF2ED] text-[#0B3D2E]'
                                  }`}
                                >
                                  {step.group === 'security' ? 'Security Rule' : 'Functional'}
                                </span>
                                <span className="inline-block text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded bg-[#F4F8F5] text-[#6B7C74]">
                                  {step.section}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-col items-end shrink-0">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                step.status === 'pass'
                                  ? 'bg-[#DCFCE7] text-[#15803D]'
                                  : step.status === 'fail'
                                  ? 'bg-[#FEE2E2] text-[#DC2626]'
                                  : step.status === 'running'
                                  ? 'bg-[#FEF3C7] text-[#B45309]'
                                  : 'bg-[#F3F4F6] text-[#6B7C74]'
                              }`}
                            >
                              {step.status.toUpperCase()}
                            </span>
                            {typeof step.durationMs === 'number' && (
                              <span className="text-[10px] text-[#6B7C74] tabular-nums mt-0.5">
                                {step.durationMs}ms
                              </span>
                            )}
                          </div>
                        </div>

                        <p
                          className={`text-[11px] leading-relaxed pl-6 break-words ${
                            step.status === 'fail'
                              ? 'text-[#B91C1C] font-medium'
                              : 'text-[#6B7C74]'
                          }`}
                        >
                          {step.message}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}

        {/* Cleanup Log */}
        {cleanupLog.length > 0 && (
          <div className="bg-white rounded-[16px] p-4 border border-[#EAF2ED] space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#0B3D2E]">
              <Trash2 className="w-4 h-4 text-[#10B981]" />
              <span>Cleanup Summary ({cleanupLog.length})</span>
            </div>
            <ul className="space-y-1 text-[11px] text-[#6B7C74] list-disc pl-4">
              {cleanupLog.map((line, i) => (
                <li key={i} className="break-words">
                  {line}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};
