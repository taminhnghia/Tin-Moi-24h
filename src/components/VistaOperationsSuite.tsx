import React, { useEffect, useState } from 'react';
import {
  Activity,
  Bot,
  Briefcase,
  CheckCircle2,
  Cpu,
  Download,
  DollarSign,
  Globe,
  Play,
  Plug,
  RefreshCw,
  Share2,
  Shield,
  Users,
  Workflow,
  ClipboardList,
} from 'lucide-react';
import type { Lang } from '../types';
import { auth } from '../lib/firebase';
import { OwnerSetupWizard } from './OwnerSetupWizard';

type OpsSection =
  | 'setup'
  | 'executive'
  | 'automation'
  | 'newsroom'
  | 'sources'
  | 'social'
  | 'audience'
  | 'crm'
  | 'agents'
  | 'finance'
  | 'integrations'
  | 'cost'
  | 'security';

interface VistaOperationsSuiteProps {
  lang: Lang;
}

export const VistaOperationsSuite: React.FC<VistaOperationsSuiteProps> = ({ lang }) => {
  const isVi = lang === 'vi';
  const [section, setSection] = useState<OpsSection>('executive');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<Record<string, any>>({});

  // Quick form states
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newSocialCaption, setNewSocialCaption] = useState('');
  const [newSocialChannel, setNewSocialChannel] = useState('facebook');
  const [newCrmCompany, setNewCrmCompany] = useState('');
  const [newCrmEmail, setNewCrmEmail] = useState('');
  const [newFinDesc, setNewFinDesc] = useState('');
  const [newFinAmount, setNewFinAmount] = useState('');
  const [newFinType, setNewFinType] = useState<'revenue' | 'expense'>('expense');
  const [newFinCertainty, setNewFinCertainty] = useState<'actual' | 'forecast' | 'estimated'>('forecast');

  const endpointMap: Record<OpsSection, string> = {
    setup: '/api/ops/go-live',
    executive: '/api/ops/executive',
    automation: '/api/ops/automation',
    newsroom: '/api/ops/newsroom',
    sources: '/api/ops/sources',
    social: '/api/ops/social',
    audience: '/api/ops/audience',
    crm: '/api/ops/crm',
    agents: '/api/ops/agents',
    finance: '/api/ops/finance',
    integrations: '/api/ops/integrations',
    cost: '/api/ops/cost-control',
    security: '/api/ops/security',
  };

  const authedFetch = async (url: string, init?: RequestInit) => {
    const token = await auth.currentUser?.getIdToken();
    return fetch(url, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init?.headers || {}),
      },
    });
  };

  const loadSection = async (sec: OpsSection) => {
    setLoading(true);
    setError(null);
    try {
      const res = await authedFetch(endpointMap[sec]);
      const json = await res.json();
      if (!res.ok) setError(json.error || `HTTP ${res.status}`);
      else setData((prev) => ({ ...prev, [sec]: json }));
    } catch {
      setError(isVi ? 'Không thể kết nối API vận hành.' : 'Unable to reach operations API.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSection(section);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section]);

  const flash = (msg: string) => {
    setMessage(msg);
    setTimeout(() => setMessage(null), 4000);
  };

  const runWorkflow = async (id: string, humanApproved = false) => {
    const res = await authedFetch(`/api/ops/automation/${encodeURIComponent(id)}/run`, {
      method: 'POST',
      body: JSON.stringify({ humanApproved }),
    });
    const json = await res.json();
    if (!res.ok) setError(json.log?.summary || json.error || 'Workflow stopped');
    else flash(json.log?.summary || 'Done');
    void loadSection('automation');
  };

  const toggleWorkflow = async (id: string, enabled: boolean) => {
    await authedFetch(`/api/ops/automation/${encodeURIComponent(id)}/toggle`, {
      method: 'PUT',
      body: JSON.stringify({ enabled }),
    });
    void loadSection('automation');
  };

  const pauseAll = async () => {
    const res = await authedFetch('/api/ops/automation/pause-all', { method: 'POST' });
    const json = await res.json();
    if (!res.ok) setError(json.error || 'Failed to pause workflows');
    else flash(isVi ? `Đã tạm dừng ${json.pausedCount} workflow.` : `Paused ${json.pausedCount} workflows.`);
    void loadSection('automation');
  };

  const retryDeadLetter = async (jobId: string) => {
    const res = await authedFetch(`/api/ops/automation/dead-letter/${encodeURIComponent(jobId)}/retry`, {
      method: 'POST',
      body: JSON.stringify({ humanApproved: false }),
    });
    const json = await res.json();
    if (!res.ok) setError(json.error || 'Retry failed');
    else flash(json.log?.summary || (isVi ? 'Đã thử lại job.' : 'Job retried.'));
    void loadSection('automation');
  };

  const approveSocial = async (postId: string) => {
    const res = await authedFetch(`/api/ops/social/${encodeURIComponent(postId)}/approve`, { method: 'POST' });
    const json = await res.json();
    if (!res.ok) setError(json.error || 'Approve failed');
    else flash(isVi ? 'Đã duyệt bài đăng MXH.' : 'Social post approved.');
    void loadSection('social');
  };

  const dispatchSocial = async (postId: string) => {
    const res = await authedFetch(`/api/ops/social/${encodeURIComponent(postId)}/dispatch`, { method: 'POST' });
    const json = await res.json();
    if (!res.ok) setError(json.error || 'Provider not configured');
    else flash(json.post?.providerNote || 'Dispatched.');
    void loadSection('social');
  };

  const testIntegration = async (id: string) => {
    const res = await authedFetch(`/api/ops/integrations/${encodeURIComponent(id)}/test`, { method: 'POST' });
    const json = await res.json();
    if (!res.ok) setError(json.result?.message || json.error || `HTTP ${res.status}`);
    else flash(json.result?.message || 'Integration test completed.');
    void loadSection(section === 'setup' ? 'setup' : 'integrations');
  };

  const approveAssignment = async (id: string) => {
    const res = await authedFetch(`/api/ops/newsroom/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify({ sourcesVerified: true, factChecked: true, humanApproved: true, stage: 'approved' }),
    });
    const json = await res.json();
    if (!res.ok) setError(json.error || 'Approval failed');
    else flash(isVi ? 'Đã xác minh & phê duyệt nhiệm vụ.' : 'Assignment verified & approved.');
    void loadSection('newsroom');
  };

  const addAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authedFetch('/api/ops/newsroom', {
      method: 'POST',
      body: JSON.stringify({ title: newTaskTitle }),
    });
    const json = await res.json();
    if (!res.ok) setError(json.error);
    else {
      setNewTaskTitle('');
      flash(isVi ? 'Đã tạo nhiệm vụ biên tập.' : 'Assignment created.');
      void loadSection('newsroom');
    }
  };

  const addSocialDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authedFetch('/api/ops/social', {
      method: 'POST',
      body: JSON.stringify({ channel: newSocialChannel, articleTitle: 'VISTA24 Update', caption: newSocialCaption }),
    });
    const json = await res.json();
    if (!res.ok) setError(json.error);
    else {
      setNewSocialCaption('');
      flash(isVi ? 'Đã lưu bản nháp MXH (chờ duyệt).' : 'Social draft saved (awaiting approval).');
      void loadSection('social');
    }
  };

  const addCrmLead = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authedFetch('/api/ops/crm', {
      method: 'POST',
      body: JSON.stringify({ companyName: newCrmCompany, email: newCrmEmail, kind: 'lead' }),
    });
    const json = await res.json();
    if (!res.ok) setError(json.error);
    else {
      setNewCrmCompany('');
      setNewCrmEmail('');
      flash(isVi ? 'Đã thêm lead CRM.' : 'CRM lead added.');
      void loadSection('crm');
    }
  };

  const addFinanceItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authedFetch('/api/ops/finance/entries', {
      method: 'POST',
      body: JSON.stringify({
        type: newFinType,
        category: newFinType === 'expense' ? 'operations' : 'direct_ads',
        certainty: newFinCertainty,
        amountVnd: Number(newFinAmount),
        description: newFinDesc,
        allowDegradedDraft: true,
      }),
    });
    const json = await res.json();
    if (!res.ok) setError(json.error);
    else {
      setNewFinDesc('');
      setNewFinAmount('');
      flash(isVi ? 'Đã ghi nhận mục tài chính.' : 'Ledger entry recorded.');
      void loadSection('finance');
    }
  };

  const runAgent = async (id: string, humanApproved = false) => {
    const res = await authedFetch(`/api/ops/agents/${encodeURIComponent(id)}/run`, {
      method: 'POST',
      body: JSON.stringify({ humanApproved }),
    });
    const json = await res.json();
    if (!res.ok) setError(json.error || 'Agent blocked');
    else flash(json.log?.detail || 'Completed');
    void loadSection('agents');
  };

  const downloadBackup = async () => {
    const res = await authedFetch('/api/ops/export');
    if (!res.ok) {
      setError(`Export failed (HTTP ${res.status})`);
      return;
    }
    const blob = new Blob([JSON.stringify(await res.json(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vista24-ops-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    flash(isVi ? 'Đã tải bản sao lưu cấu hình.' : 'Config backup downloaded.');
  };

  const providerCount =
    data.setup?.integrations?.length || data.integrations?.integrations?.length || 24;

  const navItems: { id: OpsSection; label: string; Icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'setup', label: isVi ? `Go-Live (${providerCount})` : `Go-Live (${providerCount})`, Icon: Plug },
    { id: 'executive', label: isVi ? 'Điều hành' : 'Executive', Icon: Activity },
    { id: 'automation', label: isVi ? 'Tự động hóa' : 'Automation', Icon: Workflow },
    { id: 'newsroom', label: isVi ? 'Tòa soạn 360' : 'Newsroom 360', Icon: ClipboardList },
    { id: 'sources', label: isVi ? 'Nguồn tin' : 'Sources', Icon: Globe },
    { id: 'social', label: 'Social / SOCIVI', Icon: Share2 },
    { id: 'audience', label: isVi ? 'Độc giả 360' : 'Audience 360', Icon: Users },
    { id: 'crm', label: 'CRM', Icon: Briefcase },
    { id: 'agents', label: 'AI Agents (9)', Icon: Bot },
    { id: 'finance', label: isVi ? 'Tài chính' : 'Finance', Icon: DollarSign },
    { id: 'integrations', label: isVi ? `Tích hợp (${providerCount})` : `Integrations (${providerCount})`, Icon: Plug },
    { id: 'cost', label: isVi ? 'Chi phí' : 'Cost Control', Icon: Cpu },
    { id: 'security', label: isVi ? 'Bảo mật & DR' : 'Security & DR', Icon: Shield },
  ];

  const cur = data[section];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#B91C1C]">
            VISTA24 V6.0.0-rc.5
          </p>
          <h2 className="font-serif text-xl font-bold">
            {isVi ? 'Trung tâm Tự động hóa & Vận hành Hợp nhất' : 'Unified Automation & Operations Suite'}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadSection(section)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-stone-300 dark:border-stone-700 rounded-lg"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {isVi ? 'Làm mới' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={() => void downloadBackup()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-stone-300 dark:border-stone-700 rounded-lg"
          >
            <Download className="w-3.5 h-3.5" />
            {isVi ? 'Sao lưu JSON' : 'Export Backup'}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {navItems.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setSection(id)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
              section === id
                ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 border-stone-900'
                : 'border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {message && (
        <div className="p-3 rounded-lg border border-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {message}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-lg border border-amber-400 bg-amber-50 dark:bg-amber-950/30 text-xs">
          {error}
        </div>
      )}

      {/* EXECUTIVE */}
      {section === 'executive' && cur?.metrics && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          {Object.entries(cur.metrics).map(([k, v]) => (
            <div key={k} className="p-3.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412]">
              <p className="text-[10px] font-mono uppercase text-stone-500">{k}</p>
              <p className="text-base font-bold mt-1">{String(v)}</p>
            </div>
          ))}
        </div>
      )}

      {/* AUTOMATION */}
      {section === 'automation' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void pauseAll()}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-amber-500 text-amber-700 dark:text-amber-300"
            >
              {isVi ? 'Tạm dừng tất cả' : 'Pause All Workflows'}
            </button>
          </div>
          {(cur?.workflows || []).map((wf: any) => (
            <div key={wf.id} className="p-3.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <p className="font-bold">
                  {isVi ? wf.nameVi : wf.nameEn}{' '}
                  <span className="font-mono font-normal text-stone-500">({wf.scheduleCron})</span>
                </p>
                <p className="text-stone-500">{wf.actionSummary}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void toggleWorkflow(wf.id, !wf.enabled)}
                  className="px-2.5 py-1 rounded border border-stone-300 dark:border-stone-700 font-semibold"
                >
                  {wf.enabled ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={() => void runWorkflow(wf.id, !wf.requiresHumanApproval)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#B91C1C] text-white font-semibold"
                >
                  <Play className="w-3 h-3" />
                  Run
                </button>
              </div>
            </div>
          ))}
          {(cur?.deadLetter || []).length > 0 && (
            <div className="space-y-2 pt-2">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                Dead-Letter Queue ({cur.deadLetter.length})
              </p>
              {cur.deadLetter.map((job: any) => (
                <div key={job.id} className="p-3 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/20 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-mono font-bold">{job.workflowId} · {job.id}</p>
                    <p className="text-stone-600 dark:text-stone-400">{job.error}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void retryDeadLetter(job.id)}
                    className="px-2.5 py-1 rounded bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 font-semibold"
                  >
                    {isVi ? 'Thử lại' : 'Retry'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* GO-LIVE CONTROL CENTER / OWNER SETUP WIZARD */}
      {section === 'setup' && (
        <OwnerSetupWizard
          lang={lang}
          providers={cur?.integrations || []}
          controlCenter={cur || null}
          onTest={testIntegration}
          onRefresh={() => loadSection('setup')}
          onDownloadBackup={downloadBackup}
        />
      )}

      {/* NEWSROOM */}
      {section === 'newsroom' && (
        <div className="space-y-4 text-xs">
          <form onSubmit={addAssignment} className="flex gap-2">
            <input
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder={isVi ? 'Giao bài mới (vd: Phân tích lãi suất quý tới)...' : 'New assignment title...'}
              className="flex-1 px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent"
            />
            <button type="submit" className="px-3 py-2 rounded-lg bg-[#B91C1C] text-white font-semibold">
              {isVi ? 'Thêm' : 'Add'}
            </button>
          </form>
          {(cur?.assignments || []).map((a: any) => (
            <div key={a.id} className="p-3 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">{a.title}</span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-stone-500">{a.stage}</span>
                {a.stage !== 'approved' && a.stage !== 'done' && (
                  <button
                    type="button"
                    onClick={() => void approveAssignment(a.id)}
                    className="px-2 py-1 rounded border border-stone-300 dark:border-stone-700 font-semibold"
                  >
                    {isVi ? 'Xác minh & Duyệt' : 'Verify & Approve'}
                  </button>
                )}
              </div>
            </div>
          ))}
          {(cur?.templates || []).length > 0 && (
            <div className="space-y-2 pt-2">
              <p className="font-bold uppercase tracking-wider text-stone-500">
                {isVi ? `Mẫu nội dung biên tập (${cur.templates.length})` : `Editorial Templates (${cur.templates.length})`}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                {cur.templates.map((tpl: any) => (
                  <div key={tpl.id} className="p-3 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] space-y-1">
                    <p className="font-bold">{isVi ? tpl.nameVi : tpl.nameEn}</p>
                    <p className="text-[10px] font-mono text-stone-500">min citations: {tpl.minVerifiedCitations} · {tpl.defaultCategory}</p>
                    <p className="text-[11px] text-stone-500">{(isVi ? tpl.sectionsVi : tpl.sectionsEn).join(' · ')}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SOURCES */}
      {section === 'sources' && cur && (
        <div className="space-y-3 text-xs">
          <p className="text-stone-500">
            Total: <strong>{cur.totalSources}</strong> · Healthy: <strong>{cur.healthy}</strong> · Degraded: <strong>{cur.degraded}</strong> · Suspended: <strong>{cur.suspended}</strong>
          </p>
          <div className="max-h-96 overflow-y-auto space-y-1.5">
            {(cur.sources || []).slice(0, 60).map((s: any) => (
              <div key={s.id} className="p-2.5 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] flex justify-between gap-2">
                <span><strong>{s.name}</strong> ({s.category})</span>
                <span className="font-mono">{s.ok ? `OK ${s.latencyMs}ms · R:${s.reliabilityScore}` : 'DEGRADED'}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SOCIAL */}
      {section === 'social' && (
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {(cur?.channels || []).map((c: any) => (
              <div key={c.channel} className="p-3 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] flex justify-between">
                <span className="font-semibold">{c.label}</span>
                <span className="font-mono text-[10px]">{c.status}</span>
              </div>
            ))}
          </div>
          <form onSubmit={addSocialDraft} className="flex flex-wrap gap-2">
            <select value={newSocialChannel} onChange={(e) => setNewSocialChannel(e.target.value)} className="px-2.5 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#161412]">
              <option value="facebook">Facebook</option>
              <option value="linkedin">LinkedIn</option>
              <option value="threads">Threads</option>
              <option value="telegram">Telegram</option>
              <option value="socivi_webhook">SOCIVI Webhook</option>
            </select>
            <input
              value={newSocialCaption}
              onChange={(e) => setNewSocialCaption(e.target.value)}
              placeholder={isVi ? 'Caption bài đăng chờ duyệt...' : 'Post caption draft...'}
              className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent"
            />
            <button type="submit" className="px-3 py-2 rounded-lg bg-[#B91C1C] text-white font-semibold">
              {isVi ? 'Lưu nháp' : 'Save Draft'}
            </button>
          </form>
          {(cur?.posts || []).map((post: any) => (
            <div key={post.id} className="p-3 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="font-semibold">[{post.channel}] {post.caption}</p>
                <p className="font-mono text-[10px] text-stone-500">{post.status} · {post.providerStatus}</p>
              </div>
              <div className="flex items-center gap-1.5">
                {!post.humanApproved && (
                  <button
                    type="button"
                    onClick={() => void approveSocial(post.id)}
                    className="px-2.5 py-1 rounded border border-stone-300 dark:border-stone-700 font-semibold"
                  >
                    {isVi ? 'Duyệt' : 'Approve'}
                  </button>
                )}
                {post.humanApproved && post.status !== 'published' && (
                  <button
                    type="button"
                    onClick={() => void dispatchSocial(post.id)}
                    className="px-2.5 py-1 rounded bg-[#B91C1C] text-white font-semibold"
                  >
                    {isVi ? 'Gửi kênh' : 'Dispatch'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* AUDIENCE */}
      {section === 'audience' && cur && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          <div className="p-3.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412]">
            <p className="text-stone-500">{isVi ? 'Người dùng đăng ký' : 'Registered Users'}</p>
            <p className="font-bold mt-1">{cur.registeredUsers}</p>
          </div>
          <div className="p-3.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412]">
            <p className="text-stone-500">{isVi ? 'Bản tin đã xác nhận' : 'Newsletter Confirmed'}</p>
            <p className="font-bold mt-1">{cur.newsletter?.confirmed ?? 0}</p>
          </div>
          <div className="p-3.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412]">
            <p className="text-stone-500">{isVi ? 'Đã đồng ý dữ liệu' : 'Consented'}</p>
            <p className="font-bold mt-1">{cur.consentedCount}</p>
          </div>
          <div className="p-3.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412]">
            <p className="text-stone-500">{isVi ? 'Lượt xem (30 ngày)' : 'Page Views (30d)'}</p>
            <p className="font-bold mt-1">{cur.measuredEngagement30d?.pageViews ?? 0}</p>
          </div>
        </div>
      )}

      {/* CRM */}
      {section === 'crm' && (
        <div className="space-y-3 text-xs">
          <form onSubmit={addCrmLead} className="flex flex-wrap gap-2">
            <input value={newCrmCompany} onChange={(e) => setNewCrmCompany(e.target.value)} placeholder={isVi ? 'Tên công ty...' : 'Company name...'} className="px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent" />
            <input value={newCrmEmail} onChange={(e) => setNewCrmEmail(e.target.value)} placeholder="contact@company.com" className="px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent" />
            <button type="submit" className="px-3 py-2 rounded-lg bg-[#B91C1C] text-white font-semibold">{isVi ? 'Thêm Lead' : 'Add Lead'}</button>
          </form>
          {(cur?.records || []).map((r: any) => (
            <div key={r.id} className="p-3 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] flex justify-between">
              <span><strong>{r.companyName}</strong> ({r.email || '—'})</span>
              <span className="font-mono uppercase">{r.stage}</span>
            </div>
          ))}
        </div>
      )}

      {/* AI AGENTS */}
      {section === 'agents' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          {(cur?.agents || []).map((ag: any) => (
            <div key={ag.id} className="p-3.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] space-y-2">
              <div className="flex justify-between gap-2">
                <strong>{isVi ? ag.nameVi : ag.nameEn}</strong>
                <span className="font-mono text-[10px]">{ag.lastStatus}</span>
              </div>
              <p className="text-stone-500 font-mono text-[10px]">
                {ag.runsToday}/{ag.dailyRunCap} · {ag.requiresApproval ? 'APPROVAL_REQ' : 'READ_ONLY'}
              </p>
              <button
                type="button"
                onClick={() => void runAgent(ag.id, false)}
                className="px-2.5 py-1 rounded bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 font-semibold"
              >
                {isVi ? 'Kiểm tra / Chạy' : 'Run / Check'}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* FINANCE */}
      {section === 'finance' && cur?.totals && (
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412]">
              <p className="text-stone-500">{isVi ? 'Doanh thu thực tế' : 'Actual Revenue'}</p>
              <p className="font-bold mt-1">{Number(cur.totals.actualRevenueVnd).toLocaleString()}₫</p>
            </div>
            <div className="p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412]">
              <p className="text-stone-500">{isVi ? 'Chi phí thực tế' : 'Actual Expense'}</p>
              <p className="font-bold mt-1">{Number(cur.totals.actualExpenseVnd).toLocaleString()}₫</p>
            </div>
            <div className="p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412]">
              <p className="text-stone-500">{isVi ? 'Doanh thu dự báo' : 'Forecast Revenue'}</p>
              <p className="font-bold mt-1">{Number(cur.totals.forecastRevenueVnd).toLocaleString()}₫</p>
            </div>
            <div className="p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412]">
              <p className="text-stone-500">{isVi ? 'Công nợ phải thu' : 'Receivables'}</p>
              <p className="font-bold mt-1">{Number(cur.commercialInvoices?.receivablesVnd || 0).toLocaleString()}₫</p>
            </div>
          </div>
          <form onSubmit={addFinanceItem} className="flex flex-wrap gap-2">
            <select value={newFinType} onChange={(e) => setNewFinType(e.target.value as any)} className="px-2.5 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#161412]">
              <option value="expense">{isVi ? 'Chi phí' : 'Expense'}</option>
              <option value="revenue">{isVi ? 'Doanh thu' : 'Revenue'}</option>
            </select>
            <select value={newFinCertainty} onChange={(e) => setNewFinCertainty(e.target.value as any)} className="px-2.5 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#161412]">
              <option value="forecast">{isVi ? 'Dự báo' : 'Forecast'}</option>
              <option value="estimated">{isVi ? 'Ước tính' : 'Estimated'}</option>
              <option value="actual">{isVi ? 'Thực tế' : 'Actual'}</option>
            </select>
            <input value={newFinAmount} onChange={(e) => setNewFinAmount(e.target.value)} type="number" placeholder="VND" className="w-32 px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent" />
            <input value={newFinDesc} onChange={(e) => setNewFinDesc(e.target.value)} placeholder={isVi ? 'Mô tả...' : 'Description...'} className="flex-1 min-w-[160px] px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent" />
            <button type="submit" className="px-3 py-2 rounded-lg bg-[#B91C1C] text-white font-semibold">{isVi ? 'Ghi nhận' : 'Record'}</button>
          </form>
        </div>
      )}

      {/* INTEGRATIONS */}
      {section === 'integrations' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
          {(cur?.integrations || []).map((item: any) => (
            <div key={item.id} className="p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] space-y-1.5">
              <div className="flex justify-between items-start gap-2">
                <div>
                  <strong>{item.name}</strong>
                  <p className="text-[10px] text-stone-500">{item.priority} · {item.category} · {item.requiredOrOptional}</p>
                </div>
                <span className="font-mono text-[10px] font-bold">{item.status}</span>
              </div>
              <p className="text-stone-600 dark:text-stone-300">{item.purpose}</p>
              <p className="text-stone-500">{item.detail}</p>
              <p className="text-[10px] font-mono text-stone-500">{isVi ? 'Biến môi trường:' : 'Env:'} {(item.requiredEnv || []).join(', ')}</p>
              <p className="text-[10px] text-stone-500">{item.estimatedCostNote}</p>
              {item.lastError && (
                <p className="text-[10px] text-amber-700 dark:text-amber-300">{isVi ? 'Lỗi gần nhất:' : 'Last error:'} {item.lastError}</p>
              )}
              <div className="flex items-center justify-between pt-1">
                <span className="text-[10px] text-stone-400">
                  {item.lastSuccessAt
                    ? `OK: ${new Date(item.lastSuccessAt).toLocaleTimeString()}`
                    : (isVi ? 'Chưa kiểm tra' : 'Not tested')}
                </span>
                <button
                  type="button"
                  onClick={() => void testIntegration(item.id)}
                  className="px-2 py-1 rounded border border-stone-300 dark:border-stone-700 font-semibold hover:bg-stone-100 dark:hover:bg-stone-800"
                >
                  {isVi ? 'Kiểm tra' : 'Test'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* COST CONTROL */}
      {section === 'cost' && cur?.aiBudget && (
        <div className="space-y-2 text-xs p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412]">
          <p><strong>{isVi ? 'Ngân sách tháng (USD):' : 'Monthly Budget Cap (USD):'}</strong> ${cur.monthlyBudgetUsd ?? 0} ({cur.freeTierOnlyEnforced ? (isVi ? 'Chỉ dùng miễn phí' : 'Free-tier only') : (isVi ? 'Có giới hạn' : 'Capped')})</p>
          <p><strong>{isVi ? 'Hạn mức AI hôm nay:' : 'AI Budget Today:'}</strong> {cur.aiBudget.requestsToday} / {cur.aiBudget.dailyRequestCap} ({cur.aiBudget.utilizationPct}%)</p>
          <p><strong>{isVi ? 'Hạn mức AI theo tháng:' : 'AI Monthly Cap:'}</strong> {cur.aiBudget.monthlyRequestCap ?? 0}</p>
          <p><strong>{isVi ? 'Tự động bật dịch vụ trả phí:' : 'Paid Services Auto-Enabled:'}</strong> {cur.paidServicesAutoEnabled ? (isVi ? 'Có' : 'Yes') : (isVi ? 'Không' : 'No')}</p>
          <p><strong>{isVi ? 'Chiến lược bộ đệm:' : 'Cache Strategy:'}</strong> {cur.caching?.strategy}</p>
        </div>
      )}

      {/* SECURITY */}
      {section === 'security' && cur?.safetyGates && (
        <div className="space-y-3 text-xs">
          <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] space-y-1">
            <p><strong>{isVi ? 'Xác thực nghiêm ngặt:' : 'Auth Strict Mode:'}</strong> {cur.authStrictMode ? (isVi ? 'Bật' : 'On') : (isVi ? 'Tắt' : 'Off')}</p>
            <p>
              <strong>{isVi ? 'Tự động xuất bản:' : 'Auto Publish:'}</strong> {cur.safetyGates.autoPublishEnabled ? (isVi ? 'Bật' : 'On') : (isVi ? 'Tắt' : 'Off')} ·{' '}
              <strong>{isVi ? 'Thanh toán:' : 'Billing:'}</strong> {cur.safetyGates.billingEnabled ? (isVi ? 'Bật' : 'On') : (isVi ? 'Tắt' : 'Off')}
            </p>
            <p>
              <strong>{isVi ? 'Sự kiện kiểm toán:' : 'Audit Events:'}</strong> {cur.recentSummary?.totalEvents ?? 0} ({isVi ? 'Từ chối:' : 'Denied:'} {cur.recentSummary?.deniedCount ?? 0})
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
