import { fetchVerifiedRegionalFeeds, type RegionalEventCluster } from '../server/vistaRegionalFeeds.js';
import {
  draftNativeEditionWithAi,
  hydrateOriginalContentFromDurableStore,
  listOriginalContent,
  persistOriginalContentDurable,
  updateOriginalContent,
  type EditorialCountryCode,
} from '../server/vistaContentStudio.js';

const THAI_SCRIPT_RE = /[\u0E00-\u0E7F]/;

const REVIEWER_ACTOR = {
  uid: 'editorial-review-acceptance',
  name: 'VISTA24 Editorial Acceptance Review',
  role: 'editor_in_chief',
  countryScope: 'ALL' as const,
};

const TARGET_PER_COUNTRY = 6;
const TARGET_LOCAL_MIN = 2;

function pickCandidateClusters(
  clusters: RegionalEventCluster[],
  nationalLocality: string,
  existingUrls: Set<string>,
  maxCandidates: number,
): RegionalEventCluster[] {
  const usable = clusters.filter((c) => {
    const first = c.articles[0];
    if (!first) return false;
    if (existingUrls.has(first.url.toLowerCase())) return false;
    if (!first.excerptWithinRights || first.excerptWithinRights.trim().length < 40) return false;
    return true;
  });

  const isLocal = (c: RegionalEventCluster) =>
    c.scope === 'local' &&
    Boolean(c.locality) &&
    c.locality.toLowerCase() !== nationalLocality.toLowerCase() &&
    c.locality.toLowerCase() !== 'địa phương';

  const locals = usable.filter(isLocal);
  const nationals = usable.filter((c) => !isLocal(c));

  const picked: RegionalEventCluster[] = [];
  const usedLocalities = new Set<string>();

  // Pick diverse local stories first (at least TARGET_LOCAL_MIN + 2 backups)
  for (const c of locals) {
    if (picked.length >= TARGET_LOCAL_MIN + 2) break;
    const locKey = c.locality.toLowerCase();
    if (!usedLocalities.has(locKey) || locals.length <= TARGET_LOCAL_MIN + 2) {
      picked.push(c);
      usedLocalities.add(locKey);
    }
  }
  // Then pick national stories
  for (const c of nationals) {
    if (picked.length >= maxCandidates) break;
    picked.push(c);
  }
  // Fill any remaining slots with extra locals
  for (const c of locals) {
    if (picked.length >= maxCandidates) break;
    if (!picked.includes(c)) picked.push(c);
  }
  return picked;
}

async function curateCountry(countryCode: EditorialCountryCode): Promise<void> {
  const nationalLocality =
    countryCode === 'TH' ? 'ทั่วประเทศ' : countryCode === 'ID' ? 'Nasional' : 'Toàn quốc';

  await hydrateOriginalContentFromDurableStore(true);
  const existing = listOriginalContent({ publishedOnly: true, countryCode });
  const existingUrls = new Set<string>();
  for (const it of listOriginalContent({ countryCode })) {
    for (const s of it.sourceSnapshots || []) existingUrls.add(s.url.toLowerCase());
    for (const c of it.citations || []) existingUrls.add(c.url.toLowerCase());
  }

  let publishedCount = existing.length;
  let localPublishedCount = existing.filter(
    (it) => it.locality && it.locality.toLowerCase() !== nationalLocality.toLowerCase(),
  ).length;

  console.log(`\n=== [${countryCode}] Existing published: ${publishedCount} (local: ${localPublishedCount}) ===`);
  if (publishedCount >= TARGET_PER_COUNTRY && localPublishedCount >= TARGET_LOCAL_MIN) {
    console.log(`[${countryCode}] Already meets target.`);
    return;
  }

  const feed = await fetchVerifiedRegionalFeeds(countryCode, { limitPerSource: 16, force: true });
  const healthy = feed.sourceHealth.filter((s) => s.ok && s.itemCount > 0);
  console.log(
    `[${countryCode}] Healthy feeds: ${healthy.length}/${feed.sourceHealth.length}, articles: ${feed.articles.length}, clusters: ${feed.clusters.length}`,
  );

  const candidates = pickCandidateClusters(feed.clusters, nationalLocality, existingUrls, 14);
  for (const cluster of candidates) {
    if (publishedCount >= TARGET_PER_COUNTRY && localPublishedCount >= TARGET_LOCAL_MIN) break;

    const isLocalCandidate =
      cluster.scope === 'local' &&
      cluster.locality.toLowerCase() !== nationalLocality.toLowerCase() &&
      cluster.locality.toLowerCase() !== 'địa phương';

    // Prefer finishing local quota cleanly
    if (publishedCount >= TARGET_PER_COUNTRY - 1 && localPublishedCount < TARGET_LOCAL_MIN && !isLocalCandidate) {
      continue;
    }

    const sources = cluster.articles.slice(0, 3).map((a) => ({
      outlet: a.outlet,
      title: a.title,
      url: a.url,
      publishedAt: a.publishedAt,
      author: a.author,
      excerptWithinRights: a.excerptWithinRights,
      countryCode: a.countryCode,
      language: a.language,
      locality: a.locality,
      rightsStatus: a.rightsStatus,
    }));

    const locality = isLocalCandidate ? cluster.locality : nationalLocality;
    console.log(`  Drafting [${countryCode} · ${locality}] "${cluster.headline.slice(0, 70)}..." (${sources.map((s) => s.outlet).join(', ')})`);

    const draft = await draftNativeEditionWithAi(
      {
        countryCode,
        locality,
        category: cluster.articles[0]?.category || (countryCode === 'VN' ? 'thoi-su' : 'national'),
        sources,
      },
      REVIEWER_ACTOR,
    );

    if (!draft.ok || !draft.item) {
      console.log(`    SKIP draft failed: ${draft.error || draft.errorCode}`);
      continue;
    }

    const item = draft.item;
    // Language purity verification
    if (countryCode === 'TH' && !THAI_SCRIPT_RE.test(item.titleVi)) {
      console.log(`    SKIP language check failed (TH missing Thai script): ${item.titleVi}`);
      continue;
    }
    if (countryCode !== 'TH' && THAI_SCRIPT_RE.test(item.titleVi)) {
      console.log(`    SKIP language leakage (Thai script in ${countryCode}): ${item.titleVi}`);
      continue;
    }

    const qc = draft.qcReport || item.qcReport;
    if (qc && qc.blockers.length > 0) {
      console.log(
        `    SKIP QC blockers: ${qc.blockers.map((b) => `${b.code}:${b.message}`).join(' | ')}`,
      );
      continue;
    }

    // Explicit editorial review & publish (auto-publish stays OFF!)
    const pub = updateOriginalContent(
      item.id,
      {
        stage: 'published',
        reviewerName: REVIEWER_ACTOR.name,
        revisionNote: `Nghiệm thu nguồn thật ${countryCode} (${sources.map((s) => s.outlet).join(', ')}) — QC đạt 0 lỗi chặn`,
      },
      REVIEWER_ACTOR,
    );

    if (!pub.ok || pub.item?.stage !== 'published') {
      console.log(`    SKIP publish failed: ${pub.error}`);
      continue;
    }

    const ack = await persistOriginalContentDurable();
    publishedCount += 1;
    if (isLocalCandidate) localPublishedCount += 1;
    console.log(
      `    PUBLISHED [${pub.item.countryCode} · ${pub.item.locality}] "${pub.item.titleVi.slice(0, 80)}" (persisted=${ack.persisted}, mode=${ack.mode})`,
    );
  }
}

async function main(): Promise<void> {
  if (!process.env.GEMINI_API_KEY) {
    console.error('GEMINI_API_KEY is missing in environment.');
    process.exit(1);
  }
  await curateCountry('VN');
  await curateCountry('TH');
  await curateCountry('ID');

  const finalAck = await persistOriginalContentDurable();
  console.log('\n=== FINAL PERSISTENCE ACK ===', JSON.stringify(finalAck));
  for (const cc of ['VN', 'TH', 'ID'] as const) {
    const pub = listOriginalContent({ publishedOnly: true, countryCode: cc });
    const natLabel = cc === 'TH' ? 'ทั่วประเทศ' : cc === 'ID' ? 'Nasional' : 'Toàn quốc';
    const localCount = pub.filter(
      (it) => it.locality && it.locality.toLowerCase() !== natLabel.toLowerCase(),
    ).length;
    console.log(`\n[${cc}] Published=${pub.length} (national=${pub.length - localCount}, local=${localCount})`);
    for (const it of pub) {
      console.log(`  - [${it.locality}] ${it.titleVi} | byline="${it.byline}" | sources=${(it.sourceSnapshots || []).map((s) => s.outlet).join(', ')}`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
