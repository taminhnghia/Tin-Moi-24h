import React, { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  Plus,
  Save,
  Settings,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  ContributorBankProfile,
  ContributorPayout,
  DEFAULT_ROYALTY_SETTINGS,
  Lang,
  NewsArticle,
  PayoutStatus,
  ROLE_META,
  ROYALTY_TIER_META,
  RoyaltySettings,
  RoyaltyTier,
  UserProfile,
} from '../types';

interface ContributorRoyaltyPanelProps {
  lang: Lang;
  user: UserProfile;
  cmsArticles: NewsArticle[];
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
}

function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')} ₫`;
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function makeSafePayoutId(articleId: string): string {
  const clean = articleId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 48);
  return `pay_${clean}_${Date.now().toString(36)}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export const ContributorRoyaltyPanel: React.FC<ContributorRoyaltyPanelProps> = ({
  lang,
  user,
  cmsArticles,
  onNotify,
  onError,
}) => {
  const roleMeta = ROLE_META[user.role];

  const [payouts, setPayouts] = useState<ContributorPayout[]>([]);
  const [loadingPayouts, setLoadingPayouts] = useState(true);
  const [statusFilter, setStatusFilter] = useState<PayoutStatus | 'all'>('all');

  // Royalty rates schedule
  const [royaltyConfig, setRoyaltyConfig] = useState<RoyaltySettings>(DEFAULT_ROYALTY_SETTINGS);
  const [savingRates, setSavingRates] = useState(false);

  // Contributor bank profile
  const [bankForm, setBankForm] = useState<ContributorBankProfile>({
    bankName: '',
    bankAccountNumber: '',
    bankAccountHolder: user.displayName.toUpperCase(),
    momoPhone: '',
    taxCode: '',
  });
  const [savingBank, setSavingBank] = useState(false);

  // New payout claim / voucher creation
  const [selectedArticleId, setSelectedArticleId] = useState('');
  const [selectedTier, setSelectedTier] = useState<RoyaltyTier>('feature_analysis');
  const [customBonusVnd, setCustomBonusVnd] = useState<number>(0);
  const [submittingVoucher, setSubmittingVoucher] = useState(false);

  // Settlement modal/inline note
  const [settlingPayoutId, setSettlingPayoutId] = useState<string | null>(null);
  const [transferNote, setTransferNote] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const eligibleArticles = useMemo(() => {
    const existingArticleIds = new Set(
      payouts.filter((p) => p.status !== 'rejected').map((p) => p.articleId)
    );
    return cmsArticles.filter((a) => {
      if (!roleMeta.canModerateAll && a.authorId !== user.uid) return false;
      if (a.status === 'archived') return false;
      return !existingArticleIds.has(a.id);
    });
  }, [cmsArticles, payouts, roleMeta.canModerateAll, user.uid]);

  useEffect(() => {
    if (!selectedArticleId && eligibleArticles.length > 0) {
      setSelectedArticleId(eligibleArticles[0].id);
    }
  }, [eligibleArticles, selectedArticleId]);

  // Load payouts, royalty schedule, and user bank profile
  useEffect(() => {
    let active = true;
    const loadAll = async () => {
      setLoadingPayouts(true);
      try {
        // 1. Royalty schedule
        try {
          const rateSnap = await getDoc(doc(db, 'settings', 'royalty'));
          if (active && rateSnap.exists()) {
            const d = rateSnap.data();
            setRoyaltyConfig({
              enabled: Boolean(d.enabled),
              quickNewsRateVnd: Number(d.quickNewsRateVnd) || DEFAULT_ROYALTY_SETTINGS.quickNewsRateVnd,
              featureAnalysisRateVnd:
                Number(d.featureAnalysisRateVnd) || DEFAULT_ROYALTY_SETTINGS.featureAnalysisRateVnd,
              bilingualBonusVnd: Number(d.bilingualBonusVnd) || DEFAULT_ROYALTY_SETTINGS.bilingualBonusVnd,
              exclusiveReportRateVnd:
                Number(d.exclusiveReportRateVnd) || DEFAULT_ROYALTY_SETTINGS.exclusiveReportRateVnd,
              minWordsForBonus: Number(d.minWordsForBonus) || DEFAULT_ROYALTY_SETTINGS.minWordsForBonus,
              updatedBy: String(d.updatedBy || ''),
            });
          }
        } catch {
          // Use defaults if not configured yet
        }

        // 2. Own banking profile
        try {
          const bankSnap = await getDoc(doc(db, 'users', user.uid, 'payoutProfile', 'default'));
          if (active && bankSnap.exists()) {
            const b = bankSnap.data();
            setBankForm({
              bankName: String(b.bankName || ''),
              bankAccountNumber: String(b.bankAccountNumber || ''),
              bankAccountHolder: String(b.bankAccountHolder || user.displayName.toUpperCase()),
              momoPhone: String(b.momoPhone || ''),
              taxCode: String(b.taxCode || ''),
            });
          }
        } catch {
          // Profile optional until saved
        }

        // 3. Payout vouchers
        const q = roleMeta.canModerateAll
          ? query(collection(db, 'payouts'), orderBy('createdAt', 'desc'), limit(60))
          : query(
              collection(db, 'payouts'),
              where('contributorId', '==', user.uid),
              limit(60)
            );
        const snap = await getDocs(q);
        if (!active) return;
        const list: ContributorPayout[] = snap.docs
          .map((d) => {
            const data = d.data();
            const createdIso =
              data.createdAt instanceof Timestamp ? data.createdAt.toDate().toISOString() : new Date().toISOString();
            const updatedIso =
              data.updatedAt instanceof Timestamp ? data.updatedAt.toDate().toISOString() : createdIso;
            return {
              id: d.id,
              articleId: String(data.articleId || ''),
              articleTitle: String(data.articleTitle || ''),
              contributorId: String(data.contributorId || ''),
              contributorName: String(data.contributorName || ''),
              contributorEmail: String(data.contributorEmail || ''),
              tier: (data.tier as RoyaltyTier) || 'quick_news',
              wordCount: Number(data.wordCount) || 0,
              baseAmountVnd: Number(data.baseAmountVnd) || 0,
              bonusAmountVnd: Number(data.bonusAmountVnd) || 0,
              totalAmountVnd: Number(data.totalAmountVnd) || 0,
              status: (data.status as PayoutStatus) || 'pending',
              bankName: String(data.bankName || ''),
              bankAccountNumber: String(data.bankAccountNumber || ''),
              bankAccountHolder: String(data.bankAccountHolder || ''),
              paymentNote: String(data.paymentNote || ''),
              approvedBy: String(data.approvedBy || ''),
              paidBy: String(data.paidBy || ''),
              createdAt: createdIso,
              updatedAt: updatedIso,
            };
          })
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

        setPayouts(list);
      } catch (err) {
        onError(err instanceof Error ? err.message : 'Không thể tải sổ nhuận bút.');
      } finally {
        if (active) setLoadingPayouts(false);
      }
    };
    void loadAll();
    return () => {
      active = false;
    };
  }, [user.uid, user.displayName, roleMeta.canModerateAll]);

  const selectedArticle = useMemo(
    () => eligibleArticles.find((a) => a.id === selectedArticleId) || null,
    [eligibleArticles, selectedArticleId]
  );

  const computedEstimate = useMemo(() => {
    const wc = selectedArticle ? countWords(selectedArticle.contentVi) : 0;
    const hasEn = Boolean(selectedArticle && selectedArticle.contentEn && selectedArticle.contentEn.length > 200);
    let base = royaltyConfig.quickNewsRateVnd;
    if (selectedTier === 'feature_analysis') base = royaltyConfig.featureAnalysisRateVnd;
    if (selectedTier === 'bilingual_translation') {
      base = royaltyConfig.featureAnalysisRateVnd + royaltyConfig.bilingualBonusVnd;
    }
    if (selectedTier === 'exclusive_report') base = royaltyConfig.exclusiveReportRateVnd;

    const autoBonus =
      selectedTier !== 'bilingual_translation' && hasEn
        ? royaltyConfig.bilingualBonusVnd
        : wc >= royaltyConfig.minWordsForBonus && selectedTier === 'quick_news'
          ? 50000
          : 0;

    const bonus = Math.max(0, roleMeta.canModerateAll ? customBonusVnd || autoBonus : autoBonus);
    return { wordCount: wc, baseAmountVnd: base, bonusAmountVnd: bonus, totalAmountVnd: base + bonus };
  }, [selectedArticle, selectedTier, royaltyConfig, customBonusVnd, roleMeta.canModerateAll]);

  const handleSaveBankProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBank(true);
    const path = `users/${user.uid}/payoutProfile/default`;
    try {
      await setDoc(doc(db, 'users', user.uid, 'payoutProfile', 'default'), {
        bankName: bankForm.bankName.trim().slice(0, 80),
        bankAccountNumber: bankForm.bankAccountNumber.trim().slice(0, 40),
        bankAccountHolder: bankForm.bankAccountHolder.trim().slice(0, 100),
        momoPhone: bankForm.momoPhone.trim().slice(0, 20),
        taxCode: bankForm.taxCode.trim().slice(0, 30),
        updatedAt: serverTimestamp(),
      });
      onNotify(
        lang === 'vi'
          ? 'Đã lưu thông tin tài khoản nhận nhuận bút an toàn.'
          : 'Contributor bank payout profile saved securely.'
      );
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped.message : 'Không thể lưu tài khoản ngân hàng.');
      }
    } finally {
      setSavingBank(false);
    }
  };

  const handleSaveRoyaltyRates = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleMeta.canManageUsersAndAds) return;
    setSavingRates(true);
    const path = 'settings/royalty';
    try {
      await setDoc(doc(db, 'settings', 'royalty'), {
        enabled: Boolean(royaltyConfig.enabled),
        quickNewsRateVnd: Math.max(0, Math.round(Number(royaltyConfig.quickNewsRateVnd) || 0)),
        featureAnalysisRateVnd: Math.max(0, Math.round(Number(royaltyConfig.featureAnalysisRateVnd) || 0)),
        bilingualBonusVnd: Math.max(0, Math.round(Number(royaltyConfig.bilingualBonusVnd) || 0)),
        exclusiveReportRateVnd: Math.max(0, Math.round(Number(royaltyConfig.exclusiveReportRateVnd) || 0)),
        minWordsForBonus: Math.min(10000, Math.max(100, Math.round(Number(royaltyConfig.minWordsForBonus) || 600))),
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
      onNotify(
        lang === 'vi'
          ? 'Đã cập nhật bảng giá nhuận bút tòa soạn.'
          : 'Newsroom royalty schedule saved.'
      );
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped.message : 'Không thể lưu bảng giá nhuận bút.');
      }
    } finally {
      setSavingRates(false);
    }
  };

  const handleCreateVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedArticle) {
      onError(lang === 'vi' ? 'Vui lòng chọn bài viết để lập phiếu nhuận bút.' : 'Please select an article.');
      return;
    }

    setSubmittingVoucher(true);
    const payoutId = makeSafePayoutId(selectedArticle.id);
    const path = `payouts/${payoutId}`;

    try {
      const targetContributorId = roleMeta.canModerateAll ? selectedArticle.authorId || user.uid : user.uid;
      let contributorEmail = user.email;
      let targetBankName = bankForm.bankName;
      let targetBankAcct = bankForm.bankAccountNumber;
      let targetBankHolder = bankForm.bankAccountHolder;

      // If admin/editor creates voucher for another contributor, try loading their bank profile (admins only)
      if (targetContributorId !== user.uid && roleMeta.canManageUsersAndAds) {
        try {
          const uSnap = await getDoc(doc(db, 'users', targetContributorId));
          if (uSnap.exists()) {
            contributorEmail = String(uSnap.data().email || contributorEmail);
          }
          const bSnap = await getDoc(doc(db, 'users', targetContributorId, 'payoutProfile', 'default'));
          if (bSnap.exists()) {
            const bd = bSnap.data();
            targetBankName = String(bd.bankName || '');
            targetBankAcct = String(bd.bankAccountNumber || '');
            targetBankHolder = String(bd.bankAccountHolder || selectedArticle.authorName);
          }
        } catch {
          // Keep fallback metadata
        }
      }

      const initialStatus: PayoutStatus = roleMeta.canModerateAll ? 'approved' : 'pending';
      const approvedBy = initialStatus === 'approved' ? user.uid : '';

      const docData = {
        articleId: selectedArticle.id,
        articleTitle: selectedArticle.titleVi.slice(0, 240),
        contributorId: targetContributorId,
        contributorName: (selectedArticle.authorName || user.displayName).slice(0, 100),
        contributorEmail: (contributorEmail || user.email).slice(0, 254),
        tier: selectedTier,
        wordCount: Math.min(50000, Math.max(0, Math.round(computedEstimate.wordCount))),
        baseAmountVnd: Math.round(computedEstimate.baseAmountVnd),
        bonusAmountVnd: Math.round(computedEstimate.bonusAmountVnd),
        totalAmountVnd: Math.round(computedEstimate.totalAmountVnd),
        status: initialStatus,
        bankName: targetBankName.trim().slice(0, 80),
        bankAccountNumber: targetBankAcct.trim().slice(0, 40),
        bankAccountHolder: targetBankHolder.trim().slice(0, 100),
        paymentNote: '',
        approvedBy,
        paidBy: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(doc(db, 'payouts', payoutId), docData);

      const nowIso = new Date().toISOString();
      setPayouts((prev) => [
        {
          id: payoutId,
          ...docData,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        ...prev,
      ]);
      setSelectedArticleId('');
      setCustomBonusVnd(0);
      onNotify(
        initialStatus === 'approved'
          ? `Đã lập & duyệt phiếu nhuận bút ${formatVnd(docData.totalAmountVnd)}.`
          : `Đã gửi yêu cầu nhuận bút ${formatVnd(docData.totalAmountVnd)} lên tòa soạn.`
      );
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped.message : 'Không thể tạo phiếu nhuận bút.');
      }
    } finally {
      setSubmittingVoucher(false);
    }
  };

  const handleUpdatePayoutStatus = async (
    payout: ContributorPayout,
    nextStatus: PayoutStatus,
    note?: string
  ) => {
    setUpdatingId(payout.id);
    const path = `payouts/${payout.id}`;
    try {
      const updates: Record<string, unknown> = {
        status: nextStatus,
        paymentNote: (note !== undefined ? note : payout.paymentNote).trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      };
      if (nextStatus === 'approved') {
        updates.approvedBy = user.uid;
      }
      if (nextStatus === 'paid') {
        updates.approvedBy = payout.approvedBy || user.uid;
        updates.paidBy = user.uid;
      }

      await updateDoc(doc(db, 'payouts', payout.id), updates);

      setPayouts((prev) =>
        prev.map((p) =>
          p.id === payout.id
            ? {
                ...p,
                status: nextStatus,
                paymentNote: String(updates.paymentNote),
                approvedBy: String(updates.approvedBy || p.approvedBy),
                paidBy: String(updates.paidBy || p.paidBy),
                updatedAt: new Date().toISOString(),
              }
            : p
        )
      );
      setSettlingPayoutId(null);
      setTransferNote('');
      onNotify(
        nextStatus === 'paid'
          ? `Đã xác nhận chuyển khoản ${formatVnd(payout.totalAmountVnd)} cho ${payout.contributorName}.`
          : nextStatus === 'approved'
            ? `Đã duyệt nhuận bút cho bài "${payout.articleTitle.slice(0, 40)}...".`
            : 'Đã cập nhật trạng thái phiếu nhuận bút.'
      );
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped.message : 'Không thể cập nhật phiếu nhuận bút.');
      }
    } finally {
      setUpdatingId(null);
    }
  };

  const totals = useMemo(() => {
    let pendingVnd = 0;
    let approvedVnd = 0;
    let paidVnd = 0;
    for (const p of payouts) {
      if (p.status === 'pending') pendingVnd += p.totalAmountVnd;
      if (p.status === 'approved') approvedVnd += p.totalAmountVnd;
      if (p.status === 'paid') paidVnd += p.totalAmountVnd;
    }
    return { pendingVnd, approvedVnd, paidVnd };
  }, [payouts]);

  const filteredPayouts = useMemo(
    () => (statusFilter === 'all' ? payouts : payouts.filter((p) => p.status === statusFilter)),
    [payouts, statusFilter]
  );

  return (
    <div className="space-y-6">
      {/* Royalty KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
            <span>{lang === 'vi' ? 'Nhuận bút chờ duyệt' : 'Pending Royalties'}</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="mt-1.5 font-mono text-xl font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
            {formatVnd(totals.pendingVnd)}
          </p>
        </div>

        <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
            <span>{lang === 'vi' ? 'Đã duyệt · Chờ chuyển khoản' : 'Approved · Ready to Pay'}</span>
            <Wallet className="w-4 h-4 text-blue-600" />
          </div>
          <p className="mt-1.5 font-mono text-xl font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
            {formatVnd(totals.approvedVnd)}
          </p>
        </div>

        <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
            <span>{lang === 'vi' ? 'Đã thanh toán thành công' : 'Total Paid Out'}</span>
            <Banknote className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="mt-1.5 font-mono text-xl font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
            {formatVnd(totals.paidVnd)}
          </p>
        </div>
      </div>

      {/* Create / Claim Royalty Voucher */}
      <form
        onSubmit={handleCreateVoucher}
        className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 rounded-2xl p-5 space-y-4"
      >
        <div>
          <h2 className="font-serif text-xl font-semibold text-stone-950 dark:text-stone-50">
            {roleMeta.canModerateAll
              ? lang === 'vi'
                ? 'Tính & duyệt nhuận bút cho Cộng tác viên biên tập'
                : 'Issue Contributor Royalty Voucher'
              : lang === 'vi'
                ? 'Gửi yêu cầu thanh toán nhuận bút bài viết'
                : 'Submit Article Royalty Claim'}
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
            {lang === 'vi'
              ? 'Hệ thống tự động đếm chữ, nhận diện bản dịch song ngữ EN và áp dụng khung nhuận bút của tòa soạn.'
              : 'Automatically counts words, detects bilingual EN editions, and computes VND payouts from the newsroom rate card.'}
          </p>
        </div>

        {eligibleArticles.length === 0 ? (
          <p className="text-xs text-stone-500 dark:text-stone-400 py-2">
            {lang === 'vi'
              ? 'Hiện chưa có bài viết mới chưa lập phiếu nhuận bút. Hãy viết hoặc gửi bài mới ở mục "Bài viết & Duyệt tin".'
              : 'No unbilled CMS articles available yet. Draft or submit an article in the Posts tab first.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-5">
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                {lang === 'vi' ? 'Chọn bài viết' : 'Select Article'}
              </label>
              <select
                value={selectedArticleId}
                onChange={(e) => setSelectedArticleId(e.target.value)}
                className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-sm"
              >
                {eligibleArticles.map((art) => (
                  <option key={art.id} value={art.id}>
                    [{art.status === 'published' ? 'Đã đăng' : art.status === 'pending' ? 'Chờ duyệt' : 'Nháp'}] {art.titleVi.slice(0, 68)} ({art.authorName})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                {lang === 'vi' ? 'Hạng mức nhuận bút' : 'Royalty Tier'}
              </label>
              <select
                value={selectedTier}
                onChange={(e) => setSelectedTier(e.target.value as RoyaltyTier)}
                className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-sm"
              >
                {(Object.keys(ROYALTY_TIER_META) as RoyaltyTier[]).map((tierKey) => (
                  <option key={tierKey} value={tierKey}>
                    {lang === 'vi' ? ROYALTY_TIER_META[tierKey].labelVi : ROYALTY_TIER_META[tierKey].labelEn}
                  </option>
                ))}
              </select>
            </div>

            {roleMeta.canModerateAll && (
              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                  {lang === 'vi' ? 'Thưởng thêm (VNĐ)' : 'Extra Bonus (VND)'}
                </label>
                <input
                  type="number"
                  min={0}
                  step={50000}
                  value={customBonusVnd}
                  onChange={(e) => setCustomBonusVnd(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent px-3 py-2 text-sm font-mono"
                />
              </div>
            )}

            <div className="md:col-span-12 flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-100 dark:border-stone-800">
              <div className="text-xs text-stone-600 dark:text-stone-300 flex flex-wrap items-center gap-3">
                <span>
                  {lang === 'vi' ? 'Độ dài:' : 'Words:'}{' '}
                  <strong className="font-mono">{computedEstimate.wordCount}</strong>
                </span>
                <span>·</span>
                <span>
                  {lang === 'vi' ? 'Cơ bản:' : 'Base:'}{' '}
                  <strong className="font-mono">{formatVnd(computedEstimate.baseAmountVnd)}</strong>
                </span>
                <span>·</span>
                <span>
                  {lang === 'vi' ? 'Thưởng chất lượng / EN:' : 'Bonus:'}{' '}
                  <strong className="font-mono">{formatVnd(computedEstimate.bonusAmountVnd)}</strong>
                </span>
                <span>·</span>
                <span className="text-red-700 dark:text-red-400 font-semibold">
                  {lang === 'vi' ? 'Tổng nhuận bút:' : 'Total:'}{' '}
                  <span className="font-mono text-sm">{formatVnd(computedEstimate.totalAmountVnd)}</span>
                </span>
              </div>

              <button
                type="submit"
                disabled={submittingVoucher || !selectedArticle}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 disabled:opacity-50"
              >
                {submittingVoucher ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                <span>
                  {roleMeta.canModerateAll
                    ? lang === 'vi'
                      ? 'Lập & Duyệt phiếu nhuận bút'
                      : 'Issue & Approve Voucher'
                    : lang === 'vi'
                      ? 'Gửi yêu cầu nhuận bút'
                      : 'Submit Claim'}
                </span>
              </button>
            </div>
          </div>
        )}
      </form>

      {/* Payout Ledger Table */}
      <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-serif text-lg font-semibold text-stone-950 dark:text-stone-50">
            {lang === 'vi' ? 'Sổ theo dõi & chi trả nhuận bút CTV' : 'Contributor Royalty Ledger'}
          </h3>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-stone-100 dark:bg-stone-800">
            {(['all', 'pending', 'approved', 'paid', 'rejected'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  statusFilter === st
                    ? 'bg-white dark:bg-stone-900 text-stone-950 dark:text-stone-50 shadow-sm'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                {st === 'all'
                  ? lang === 'vi'
                    ? 'Tất cả'
                    : 'All'
                  : st === 'pending'
                    ? lang === 'vi'
                      ? 'Chờ duyệt'
                      : 'Pending'
                    : st === 'approved'
                      ? lang === 'vi'
                        ? 'Đã duyệt'
                        : 'Approved'
                      : st === 'paid'
                        ? lang === 'vi'
                          ? 'Đã chi trả'
                          : 'Paid'
                        : lang === 'vi'
                          ? 'Từ chối'
                          : 'Rejected'}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-stone-200 dark:border-stone-800 text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                <th className="py-3 px-4">{lang === 'vi' ? 'Bài viết & Cộng tác viên' : 'Article & Contributor'}</th>
                <th className="py-3 px-4">{lang === 'vi' ? 'Hạng mức' : 'Tier'}</th>
                <th className="py-3 px-4 text-right">{lang === 'vi' ? 'Nhuận bút' : 'Amount'}</th>
                <th className="py-3 px-4">{lang === 'vi' ? 'Trạng thái' : 'Status'}</th>
                {roleMeta.canModerateAll && (
                  <th className="py-3 px-4 text-right">{lang === 'vi' ? 'Xử lý' : 'Actions'}</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-800 text-sm">
              {loadingPayouts ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-stone-500">
                    {lang === 'vi' ? 'Đang tải sổ nhuận bút...' : 'Loading royalty ledger...'}
                  </td>
                </tr>
              ) : filteredPayouts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs text-stone-500 dark:text-stone-400">
                    {lang === 'vi'
                      ? 'Chưa có phiếu nhuận bút nào trong mục này.'
                      : 'No royalty vouchers found for this filter.'}
                  </td>
                </tr>
              ) : (
                filteredPayouts.map((p) => (
                  <tr key={p.id} className="hover:bg-stone-50 dark:hover:bg-stone-800/40">
                    <td className="py-3 px-4 max-w-md">
                      <p className="font-medium text-stone-900 dark:text-stone-100 line-clamp-1">{p.articleTitle}</p>
                      <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                        {p.contributorName} · {p.wordCount} {lang === 'vi' ? 'chữ' : 'words'}
                        {p.bankName && p.bankAccountNumber ? ` · ${p.bankName} (${p.bankAccountNumber})` : ''}
                      </p>
                      {p.paymentNote && (
                        <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 mt-0.5">
                          {lang === 'vi' ? 'Ghi chú chi:' : 'Ref:'} {p.paymentNote}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-stone-600 dark:text-stone-300 whitespace-nowrap">
                      {lang === 'vi' ? ROYALTY_TIER_META[p.tier]?.labelVi : ROYALTY_TIER_META[p.tier]?.labelEn}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-stone-950 dark:text-stone-50 tabular-nums whitespace-nowrap">
                      {formatVnd(p.totalAmountVnd)}
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      <span
                        className={
                          p.status === 'paid'
                            ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                            : p.status === 'approved'
                              ? 'text-blue-700 dark:text-blue-400 font-semibold'
                              : p.status === 'pending'
                                ? 'text-amber-700 dark:text-amber-400 font-medium'
                                : 'text-red-700 dark:text-red-400'
                        }
                      >
                        {p.status === 'paid'
                          ? lang === 'vi'
                            ? 'Đã thanh toán'
                            : 'Paid'
                          : p.status === 'approved'
                            ? lang === 'vi'
                              ? 'Đã duyệt · Chờ chi'
                              : 'Approved'
                            : p.status === 'pending'
                              ? lang === 'vi'
                                ? 'Chờ duyệt'
                                : 'Pending'
                              : lang === 'vi'
                                ? 'Từ chối'
                                : 'Rejected'}
                      </span>
                    </td>
                    {roleMeta.canModerateAll && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {settlingPayoutId === p.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <input
                              type="text"
                              value={transferNote}
                              onChange={(e) => setTransferNote(e.target.value)}
                              placeholder="Mã GD VCB/MoMo..."
                              className="w-36 rounded border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-2 py-1 text-xs"
                            />
                            <button
                              type="button"
                              disabled={updatingId === p.id}
                              onClick={() =>
                                handleUpdatePayoutStatus(
                                  p,
                                  'paid',
                                  transferNote || `Đã chuyển khoản ${new Date().toLocaleDateString('vi-VN')}`
                                )
                              }
                              className="px-2.5 py-1 rounded bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                            >
                              {lang === 'vi' ? 'Xác nhận' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setSettlingPayoutId(null)}
                              className="p-1 text-stone-400 hover:text-stone-700"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            {p.status === 'pending' && (
                              <>
                                <button
                                  type="button"
                                  disabled={updatingId === p.id}
                                  onClick={() => handleUpdatePayoutStatus(p, 'approved')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-700 text-white text-xs font-medium hover:bg-blue-800 disabled:opacity-50"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>{lang === 'vi' ? 'Duyệt' : 'Approve'}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={updatingId === p.id}
                                  onClick={() => handleUpdatePayoutStatus(p, 'rejected', 'Chưa đạt yêu cầu biên tập')}
                                  className="px-2 py-1 rounded-lg border border-stone-300 dark:border-stone-700 text-xs text-stone-600 dark:text-stone-300 hover:text-red-700"
                                >
                                  {lang === 'vi' ? 'Từ chối' : 'Reject'}
                                </button>
                              </>
                            )}
                            {roleMeta.canManageUsersAndAds && p.status === 'approved' && (
                              <button
                                type="button"
                                disabled={updatingId === p.id}
                                onClick={() => {
                                  setSettlingPayoutId(p.id);
                                  setTransferNote('');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                              >
                                <Banknote className="w-3.5 h-3.5" />
                                <span>{lang === 'vi' ? 'Chi trả' : 'Mark Paid'}</span>
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom 2-column grid: Contributor Bank Profile + Admin Royalty Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleSaveBankProfile}
          className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-stone-200 dark:border-stone-800">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-red-700 dark:text-red-400" />
              <h3 className="font-serif text-lg font-semibold text-stone-950 dark:text-stone-50">
                {lang === 'vi' ? 'Tài khoản nhận nhuận bút của tôi' : 'My Payout Bank Details'}
              </h3>
            </div>
            <button
              type="submit"
              disabled={savingBank}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-semibold"
            >
              {savingBank ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>{lang === 'vi' ? 'Lưu' : 'Save'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <label className="block text-xs text-stone-500 mb-1">{lang === 'vi' ? 'Ngân hàng' : 'Bank Name'}</label>
              <input
                type="text"
                value={bankForm.bankName}
                onChange={(e) => setBankForm((f) => ({ ...f, bankName: e.target.value }))}
                placeholder="Vietcombank / Techcombank / MB..."
                className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-stone-500 mb-1">
                {lang === 'vi' ? 'Số tài khoản' : 'Account Number'}
              </label>
              <input
                type="text"
                value={bankForm.bankAccountNumber}
                onChange={(e) => setBankForm((f) => ({ ...f, bankAccountNumber: e.target.value }))}
                placeholder="0123456789"
                className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-stone-500 mb-1">
                {lang === 'vi' ? 'Tên chủ tài khoản' : 'Account Holder'}
              </label>
              <input
                type="text"
                value={bankForm.bankAccountHolder}
                onChange={(e) => setBankForm((f) => ({ ...f, bankAccountHolder: e.target.value }))}
                placeholder="NGUYEN VAN A"
                className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-stone-500 mb-1">
                {lang === 'vi' ? 'Ví MoMo / SĐT (tùy chọn)' : 'MoMo Phone (optional)'}
              </label>
              <input
                type="text"
                value={bankForm.momoPhone}
                onChange={(e) => setBankForm((f) => ({ ...f, momoPhone: e.target.value }))}
                placeholder="09xxxxxxxx"
                className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>
          <p className="text-[11px] text-stone-500 dark:text-stone-400">
            {lang === 'vi'
              ? 'Thông tin tài khoản được cách ly riêng tư trong hồ sơ cá nhân — chỉ bạn và Kế toán/Quản trị viên tòa soạn được xem để chuyển khoản nhuận bút.'
              : 'Bank details are isolated in your private profile and visible only to you and Newsroom Administrators.'}
          </p>
        </form>

        {roleMeta.canManageUsersAndAds && (
          <form
            onSubmit={handleSaveRoyaltyRates}
            className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-stone-200 dark:border-stone-800">
              <div className="flex items-center gap-2">
                <Settings className="w-4 h-4 text-red-700 dark:text-red-400" />
                <h3 className="font-serif text-lg font-semibold text-stone-950 dark:text-stone-50">
                  {lang === 'vi' ? 'Bảng giá nhuận bút (VNĐ)' : 'Royalty Fee Schedule (VND)'}
                </h3>
              </div>
              <button
                type="submit"
                disabled={savingRates}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800"
              >
                {savingRates ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>{lang === 'vi' ? 'Lưu bảng giá' : 'Save Rates'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <label className="block text-xs text-stone-500 mb-1">Tin nhanh thời sự (VNĐ)</label>
                <input
                  type="number"
                  min={0}
                  step={50000}
                  value={royaltyConfig.quickNewsRateVnd}
                  onChange={(e) =>
                    setRoyaltyConfig((c) => ({ ...c, quickNewsRateVnd: Number(e.target.value) || 0 }))
                  }
                  className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-stone-500 mb-1">Bài phân tích chuyên sâu (VNĐ)</label>
                <input
                  type="number"
                  min={0}
                  step={50000}
                  value={royaltyConfig.featureAnalysisRateVnd}
                  onChange={(e) =>
                    setRoyaltyConfig((c) => ({ ...c, featureAnalysisRateVnd: Number(e.target.value) || 0 }))
                  }
                  className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-stone-500 mb-1">Thưởng biên dịch song ngữ EN (VNĐ)</label>
                <input
                  type="number"
                  min={0}
                  step={50000}
                  value={royaltyConfig.bilingualBonusVnd}
                  onChange={(e) =>
                    setRoyaltyConfig((c) => ({ ...c, bilingualBonusVnd: Number(e.target.value) || 0 }))
                  }
                  className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-stone-500 mb-1">Phóng sự / Tin độc quyền (VNĐ)</label>
                <input
                  type="number"
                  min={0}
                  step={50000}
                  value={royaltyConfig.exclusiveReportRateVnd}
                  onChange={(e) =>
                    setRoyaltyConfig((c) => ({ ...c, exclusiveReportRateVnd: Number(e.target.value) || 0 }))
                  }
                  className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent px-3 py-2 text-sm font-mono"
                />
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
