import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import Parser from 'rss-parser';
import { isSafeExternalUrl } from '../src/lib/monetization.js';
import type { CategoryId } from '../src/types.js';
import { isRedisRestConfigured, loadDurableJson, persistDurableJson } from './vistaPersistence.js';
import type {
  EditorialCountryCode,
  EditorialLanguageCode,
  SourceRightsStatus,
} from './vistaContentStudio.js';

/* -------------------------------------------------------------------------- */
/* VISTA24 — Verified Multi-Country Regional RSS Ingestion & Event Clustering */
/* Strict country isolation (VN / TH / ID). Zero VN->TH/ID mixing.            */
/* Only verified public RSS feeds are fetched; short excerpts within rights;  */
/* real images are extracted strictly from RSS enclosure/media/HTML metadata  */
/* provided by the verified feed — zero random stock or fabricated images.    */
/* -------------------------------------------------------------------------- */

export const REGIONAL_SNAPSHOT_SCHEMA_VERSION = 2;

export type RegionalImageSource = 'enclosure' | 'media_content' | 'media_thumbnail' | 'html_img';

export interface VerifiedRegionalFeedSource {
  id: string;
  countryCode: EditorialCountryCode;
  language: EditorialLanguageCode;
  scope: 'national' | 'local';
  locality: string;
  outlet: string;
  domain: string;
  rssUrl: string;
  defaultCategory: CategoryId;
  rightsStatus: SourceRightsStatus;
  tier: 'official' | 'established' | 'specialist';
  feedEnabled: boolean;
}

export interface RegionalFeedArticle {
  id: string;
  countryCode: EditorialCountryCode;
  language: EditorialLanguageCode;
  scope: 'national' | 'local';
  locality: string;
  outlet: string;
  domain: string;
  rightsStatus: SourceRightsStatus;
  title: string;
  excerptWithinRights: string;
  url: string;
  imageUrl: string;
  imageSource?: RegionalImageSource;
  publishedAt: string;
  author: string;
  category: CategoryId;
  clusterId: string;
  duplicateCount: number;
}

export interface RegionalEventCluster {
  clusterId: string;
  countryCode: EditorialCountryCode;
  language: EditorialLanguageCode;
  scope: 'national' | 'local';
  locality: string;
  headline: string;
  latestPublishedAt: string;
  sourceCount: number;
  outlets: string[];
  articles: RegionalFeedArticle[];
}

export interface RegionalFeedResult {
  snapshotVersion?: number;
  countryCode: EditorialCountryCode;
  language: EditorialLanguageCode;
  fetchedAt: string | null;
  lastGoodSnapshotAt: string | null;
  cacheAgeSec: number | null;
  cached: boolean;
  stale: boolean;
  freshness: 'fresh' | 'stale' | 'empty';
  persistenceMode: 'redis_rest' | 'local_file_store' | 'memory_only';
  sourceHealth: {
    id: string;
    outlet: string;
    scope: 'national' | 'local';
    locality: string;
    ok: boolean;
    itemCount: number;
    error?: string;
  }[];
  articles: RegionalFeedArticle[];
  clusters: RegionalEventCluster[];
}

export const VERIFIED_REGIONAL_FEEDS: VerifiedRegionalFeedSource[] = [
  // ---- VIETNAM (VN · vi) ----
  {
    id: 'vn-vnexpress-thoisu',
    countryCode: 'VN',
    language: 'vi',
    scope: 'national',
    locality: 'Toàn quốc',
    outlet: 'VnExpress',
    domain: 'vnexpress.net',
    rssUrl: 'https://vnexpress.net/rss/thoi-su.rss',
    defaultCategory: 'thoi-su',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'vn-tuoitre-thoisu',
    countryCode: 'VN',
    language: 'vi',
    scope: 'national',
    locality: 'Toàn quốc',
    outlet: 'Tuổi Trẻ',
    domain: 'tuoitre.vn',
    rssUrl: 'https://tuoitre.vn/rss/thoi-su.rss',
    defaultCategory: 'thoi-su',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'vn-vietnamplus-home',
    countryCode: 'VN',
    language: 'vi',
    scope: 'national',
    locality: 'Toàn quốc',
    outlet: 'VietnamPlus',
    domain: 'vietnamplus.vn',
    rssUrl: 'https://www.vietnamplus.vn/rss/home.rss',
    defaultCategory: 'thoi-su',
    rightsStatus: 'verified_rss',
    tier: 'official',
    feedEnabled: true,
  },
  {
    id: 'vn-vnexpress-latest',
    countryCode: 'VN',
    language: 'vi',
    scope: 'local',
    locality: 'Địa phương',
    outlet: 'VnExpress',
    domain: 'vnexpress.net',
    rssUrl: 'https://vnexpress.net/rss/tin-moi-nhat.rss',
    defaultCategory: 'thoi-su',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'vn-tuoitre-kinhdoanh',
    countryCode: 'VN',
    language: 'vi',
    scope: 'national',
    locality: 'Toàn quốc',
    outlet: 'Tuổi Trẻ',
    domain: 'tuoitre.vn',
    rssUrl: 'https://tuoitre.vn/rss/kinh-doanh.rss',
    defaultCategory: 'kinh-doanh',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },

  // ---- THAILAND (TH · th) — 20 live-verified native Thai RSS feeds ----
  {
    id: 'th-matichon-home',
    countryCode: 'TH',
    language: 'th',
    scope: 'national',
    locality: 'ทั่วประเทศ',
    outlet: 'Matichon',
    domain: 'matichon.co.th',
    rssUrl: 'https://www.matichon.co.th/feed',
    defaultCategory: 'thoi-su',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'th-matichon-economy',
    countryCode: 'TH',
    language: 'th',
    scope: 'national',
    locality: 'ทั่วประเทศ',
    outlet: 'Matichon',
    domain: 'matichon.co.th',
    rssUrl: 'https://www.matichon.co.th/economy/feed',
    defaultCategory: 'kinh-doanh',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'th-matichon-sport',
    countryCode: 'TH',
    language: 'th',
    scope: 'national',
    locality: 'ทั่วประเทศ',
    outlet: 'Matichon',
    domain: 'matichon.co.th',
    rssUrl: 'https://www.matichon.co.th/sport/feed',
    defaultCategory: 'the-thao',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'th-matichon-entertainment',
    countryCode: 'TH',
    language: 'th',
    scope: 'national',
    locality: 'ทั่วประเทศ',
    outlet: 'Matichon',
    domain: 'matichon.co.th',
    rssUrl: 'https://www.matichon.co.th/entertainment/feed',
    defaultCategory: 'giai-tri',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'th-matichon-foreign',
    countryCode: 'TH',
    language: 'th',
    scope: 'national',
    locality: 'ทั่วประเทศ',
    outlet: 'Matichon',
    domain: 'matichon.co.th',
    rssUrl: 'https://www.matichon.co.th/foreign/feed',
    defaultCategory: 'the-gioi',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'th-matichon-politics',
    countryCode: 'TH',
    language: 'th',
    scope: 'national',
    locality: 'ทั่วประเทศ',
    outlet: 'Matichon',
    domain: 'matichon.co.th',
    rssUrl: 'https://www.matichon.co.th/politics/feed',
    defaultCategory: 'phap-luat',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'th-matichon-education',
    countryCode: 'TH',
    language: 'th',
    scope: 'national',
    locality: 'ทั่วประเทศ',
    outlet: 'Matichon',
    domain: 'matichon.co.th',
    rssUrl: 'https://www.matichon.co.th/education/feed',
    defaultCategory: 'giao-duc',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'th-matichon-publicize',
    countryCode: 'TH',
    language: 'th',
    scope: 'national',
    locality: 'ทั่วประเทศ',
    outlet: 'Matichon',
    domain: 'matichon.co.th',
    rssUrl: 'https://www.matichon.co.th/publicize/feed',
    defaultCategory: 'suc-khoe',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'th-matichon-lifestyle',
    countryCode: 'TH',
    language: 'th',
    scope: 'national',
    locality: 'ทั่วประเทศ',
    outlet: 'Matichon',
    domain: 'matichon.co.th',
    rssUrl: 'https://www.matichon.co.th/lifestyle/feed',
    defaultCategory: 'du-lich',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'th-matichon-region',
    countryCode: 'TH',
    language: 'th',
    scope: 'local',
    locality: 'ภูมิภาค',
    outlet: 'Matichon',
    domain: 'matichon.co.th',
    rssUrl: 'https://www.matichon.co.th/region/feed',
    defaultCategory: 'thoi-su',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'th-matichon-local',
    countryCode: 'TH',
    language: 'th',
    scope: 'local',
    locality: 'ท้องถิ่น',
    outlet: 'Matichon',
    domain: 'matichon.co.th',
    rssUrl: 'https://www.matichon.co.th/local/feed',
    defaultCategory: 'thoi-su',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'th-prachachat-home',
    countryCode: 'TH',
    language: 'th',
    scope: 'national',
    locality: 'ทั่วประเทศ',
    outlet: 'Prachachat',
    domain: 'prachachat.net',
    rssUrl: 'https://www.prachachat.net/feed',
    defaultCategory: 'kinh-doanh',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'th-prachachat-finance',
    countryCode: 'TH',
    language: 'th',
    scope: 'national',
    locality: 'ทั่วประเทศ',
    outlet: 'Prachachat',
    domain: 'prachachat.net',
    rssUrl: 'https://www.prachachat.net/finance/feed',
    defaultCategory: 'kinh-doanh',
    rightsStatus: 'verified_rss',
    tier: 'specialist',
    feedEnabled: true,
  },
  {
    id: 'th-prachachat-tech',
    countryCode: 'TH',
    language: 'th',
    scope: 'national',
    locality: 'ทั่วประเทศ',
    outlet: 'Prachachat',
    domain: 'prachachat.net',
    rssUrl: 'https://www.prachachat.net/tech/feed',
    defaultCategory: 'cong-nghe',
    rightsStatus: 'verified_rss',
    tier: 'specialist',
    feedEnabled: true,
  },
  {
    id: 'th-thestandard-home',
    countryCode: 'TH',
    language: 'th',
    scope: 'national',
    locality: 'ทั่วประเทศ',
    outlet: 'The Standard',
    domain: 'thestandard.co',
    rssUrl: 'https://thestandard.co/feed/',
    defaultCategory: 'thoi-su',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'th-brandinside-home',
    countryCode: 'TH',
    language: 'th',
    scope: 'national',
    locality: 'ทั่วประเทศ',
    outlet: 'Brand Inside',
    domain: 'brandinside.asia',
    rssUrl: 'https://brandinside.asia/feed/',
    defaultCategory: 'kinh-doanh',
    rightsStatus: 'verified_rss',
    tier: 'specialist',
    feedEnabled: true,
  },
  {
    id: 'th-beartai-tech',
    countryCode: 'TH',
    language: 'th',
    scope: 'national',
    locality: 'ทั่วประเทศ',
    outlet: 'BT beartai',
    domain: 'beartai.com',
    rssUrl: 'https://www.beartai.com/feed',
    defaultCategory: 'cong-nghe',
    rightsStatus: 'verified_rss',
    tier: 'specialist',
    feedEnabled: true,
  },
  {
    id: 'th-techsauce-tech',
    countryCode: 'TH',
    language: 'th',
    scope: 'national',
    locality: 'ทั่วประเทศ',
    outlet: 'Techsauce',
    domain: 'techsauce.co',
    rssUrl: 'https://techsauce.co/feed',
    defaultCategory: 'cong-nghe',
    rightsStatus: 'verified_rss',
    tier: 'specialist',
    feedEnabled: true,
  },
  {
    id: 'th-workpoint-home',
    countryCode: 'TH',
    language: 'th',
    scope: 'national',
    locality: 'ทั่วประเทศ',
    outlet: 'Workpoint TODAY',
    domain: 'workpointtoday.com',
    rssUrl: 'https://workpointtoday.com/feed/',
    defaultCategory: 'thoi-su',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'th-chiangmainews-local',
    countryCode: 'TH',
    language: 'th',
    scope: 'local',
    locality: 'เชียงใหม่',
    outlet: 'Chiang Mai News',
    domain: 'chiangmainews.co.th',
    rssUrl: 'https://www.chiangmainews.co.th/feed',
    defaultCategory: 'thoi-su',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },

  // ---- INDONESIA (ID · id) — 30 live-verified native Indonesian RSS feeds ----
  {
    id: 'id-antara-top',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'ANTARA News',
    domain: 'antaranews.com',
    rssUrl: 'https://www.antaranews.com/rss/top-news.xml',
    defaultCategory: 'thoi-su',
    rightsStatus: 'verified_rss',
    tier: 'official',
    feedEnabled: true,
  },
  {
    id: 'id-antara-dunia',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'ANTARA News',
    domain: 'antaranews.com',
    rssUrl: 'https://www.antaranews.com/rss/dunia.xml',
    defaultCategory: 'the-gioi',
    rightsStatus: 'verified_rss',
    tier: 'official',
    feedEnabled: true,
  },
  {
    id: 'id-antara-ekonomi',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'ANTARA News',
    domain: 'antaranews.com',
    rssUrl: 'https://www.antaranews.com/rss/ekonomi.xml',
    defaultCategory: 'kinh-doanh',
    rightsStatus: 'verified_rss',
    tier: 'official',
    feedEnabled: true,
  },
  {
    id: 'id-antara-tekno',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'ANTARA News',
    domain: 'antaranews.com',
    rssUrl: 'https://www.antaranews.com/rss/tekno.xml',
    defaultCategory: 'cong-nghe',
    rightsStatus: 'verified_rss',
    tier: 'official',
    feedEnabled: true,
  },
  {
    id: 'id-antara-otomotif',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'ANTARA News',
    domain: 'antaranews.com',
    rssUrl: 'https://www.antaranews.com/rss/otomotif.xml',
    defaultCategory: 'xe',
    rightsStatus: 'verified_rss',
    tier: 'official',
    feedEnabled: true,
  },
  {
    id: 'id-antara-olahraga',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'ANTARA News',
    domain: 'antaranews.com',
    rssUrl: 'https://www.antaranews.com/rss/olahraga.xml',
    defaultCategory: 'the-thao',
    rightsStatus: 'verified_rss',
    tier: 'official',
    feedEnabled: true,
  },
  {
    id: 'id-antara-hiburan',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'ANTARA News',
    domain: 'antaranews.com',
    rssUrl: 'https://www.antaranews.com/rss/hiburan.xml',
    defaultCategory: 'giai-tri',
    rightsStatus: 'verified_rss',
    tier: 'official',
    feedEnabled: true,
  },
  {
    id: 'id-antara-hukum',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'ANTARA News',
    domain: 'antaranews.com',
    rssUrl: 'https://www.antaranews.com/rss/hukum.xml',
    defaultCategory: 'phap-luat',
    rightsStatus: 'verified_rss',
    tier: 'official',
    feedEnabled: true,
  },
  {
    id: 'id-antara-lifestyle',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'ANTARA News',
    domain: 'antaranews.com',
    rssUrl: 'https://www.antaranews.com/rss/lifestyle.xml',
    defaultCategory: 'du-lich',
    rightsStatus: 'verified_rss',
    tier: 'official',
    feedEnabled: true,
  },
  {
    id: 'id-antara-jatim',
    countryCode: 'ID',
    language: 'id',
    scope: 'local',
    locality: 'Surabaya',
    outlet: 'ANTARA Jatim',
    domain: 'jatim.antaranews.com',
    rssUrl: 'https://jatim.antaranews.com/rss/terkini.xml',
    defaultCategory: 'thoi-su',
    rightsStatus: 'verified_rss',
    tier: 'official',
    feedEnabled: true,
  },
  {
    id: 'id-cnnid-nasional',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'CNN Indonesia',
    domain: 'cnnindonesia.com',
    rssUrl: 'https://www.cnnindonesia.com/nasional/rss',
    defaultCategory: 'thoi-su',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'id-cnnid-internasional',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'CNN Indonesia',
    domain: 'cnnindonesia.com',
    rssUrl: 'https://www.cnnindonesia.com/internasional/rss',
    defaultCategory: 'the-gioi',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'id-cnnid-ekonomi',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'CNN Indonesia',
    domain: 'cnnindonesia.com',
    rssUrl: 'https://www.cnnindonesia.com/ekonomi/rss',
    defaultCategory: 'kinh-doanh',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'id-cnnid-teknologi',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'CNN Indonesia',
    domain: 'cnnindonesia.com',
    rssUrl: 'https://www.cnnindonesia.com/teknologi/rss',
    defaultCategory: 'cong-nghe',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'id-cnnid-otomotif',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'CNN Indonesia',
    domain: 'cnnindonesia.com',
    rssUrl: 'https://www.cnnindonesia.com/otomotif/rss',
    defaultCategory: 'xe',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'id-cnnid-olahraga',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'CNN Indonesia',
    domain: 'cnnindonesia.com',
    rssUrl: 'https://www.cnnindonesia.com/olahraga/rss',
    defaultCategory: 'the-thao',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'id-cnnid-hiburan',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'CNN Indonesia',
    domain: 'cnnindonesia.com',
    rssUrl: 'https://www.cnnindonesia.com/hiburan/rss',
    defaultCategory: 'giai-tri',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'id-cnnid-gayahidup',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'CNN Indonesia',
    domain: 'cnnindonesia.com',
    rssUrl: 'https://www.cnnindonesia.com/gaya-hidup/rss',
    defaultCategory: 'du-lich',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'id-cnbcid-news',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'CNBC Indonesia',
    domain: 'cnbcindonesia.com',
    rssUrl: 'https://www.cnbcindonesia.com/news/rss',
    defaultCategory: 'thoi-su',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'id-cnbcid-market',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'CNBC Indonesia',
    domain: 'cnbcindonesia.com',
    rssUrl: 'https://www.cnbcindonesia.com/market/rss',
    defaultCategory: 'kinh-doanh',
    rightsStatus: 'verified_rss',
    tier: 'specialist',
    feedEnabled: true,
  },
  {
    id: 'id-cnbcid-tech',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'CNBC Indonesia',
    domain: 'cnbcindonesia.com',
    rssUrl: 'https://www.cnbcindonesia.com/tech/rss',
    defaultCategory: 'cong-nghe',
    rightsStatus: 'verified_rss',
    tier: 'specialist',
    feedEnabled: true,
  },
  {
    id: 'id-detik-finance',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'detikFinance',
    domain: 'finance.detik.com',
    rssUrl: 'https://finance.detik.com/rss',
    defaultCategory: 'kinh-doanh',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'id-detik-inet',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'detikInet',
    domain: 'inet.detik.com',
    rssUrl: 'https://inet.detik.com/rss',
    defaultCategory: 'cong-nghe',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'id-detik-health',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'detikHealth',
    domain: 'health.detik.com',
    rssUrl: 'https://health.detik.com/rss',
    defaultCategory: 'suc-khoe',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'id-detik-travel',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'detikTravel',
    domain: 'travel.detik.com',
    rssUrl: 'https://travel.detik.com/rss',
    defaultCategory: 'du-lich',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'id-detik-oto',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'detikOto',
    domain: 'oto.detik.com',
    rssUrl: 'https://oto.detik.com/rss',
    defaultCategory: 'xe',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'id-detik-sport',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'detikSport',
    domain: 'sport.detik.com',
    rssUrl: 'https://sport.detik.com/rss',
    defaultCategory: 'the-thao',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'id-detik-properti',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'detikProperti',
    domain: 'detik.com',
    rssUrl: 'https://www.detik.com/properti/rss',
    defaultCategory: 'bat-dong-san',
    rightsStatus: 'verified_rss',
    tier: 'specialist',
    feedEnabled: true,
  },
  {
    id: 'id-detik-edu',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'detikEdu',
    domain: 'detik.com',
    rssUrl: 'https://www.detik.com/edu/rss',
    defaultCategory: 'giao-duc',
    rightsStatus: 'verified_rss',
    tier: 'specialist',
    feedEnabled: true,
  },
  {
    id: 'id-republika-news',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'Republika',
    domain: 'republika.co.id',
    rssUrl: 'https://www.republika.co.id/rss',
    defaultCategory: 'thoi-su',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'id-liputan6-news',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'Liputan6',
    domain: 'liputan6.com',
    rssUrl: 'https://feed.liputan6.com/rss/news',
    defaultCategory: 'thoi-su',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
];

const LOCALITY_PATTERNS: Record<EditorialCountryCode, { label: string; re: RegExp }[]> = {
  VN: [
    { label: 'TP.HCM', re: /(tp\.?\s*hcm|tp hồ chí minh|sài gòn|tphcm)/i },
    { label: 'Hà Nội', re: /\bhà nội\b/i },
    { label: 'Đà Nẵng', re: /\bđà nẵng\b/i },
    { label: 'Hải Phòng', re: /\bhải phòng\b/i },
    { label: 'Cần Thơ', re: /\bcần thơ\b/i },
    { label: 'Bình Dương', re: /\bbình dương\b/i },
    { label: 'Đồng Nai', re: /\bđồng nai\b/i },
    { label: 'Khánh Hòa', re: /(khánh hòa|nha trang)/i },
    { label: 'Huế', re: /(thừa thiên huế|\bhuế\b)/i },
    { label: 'Nghệ An', re: /\bnghệ an\b/i },
  ],
  TH: [
    { label: 'กรุงเทพมหานคร', re: /(กรุงเทพ|กทม\.?)/i },
    { label: 'เชียงใหม่', re: /เชียงใหม่/i },
    { label: 'ภูเก็ต', re: /ภูเก็ต/i },
    { label: 'ชลบุรี', re: /(ชลบุรี|พัทยา)/i },
    { label: 'ขอนแก่น', re: /ขอนแก่น/i },
    { label: 'สงขลา', re: /(สงขลา|หาดใหญ่)/i },
    { label: 'นครราชสีมา', re: /(นครราชสีมา|โคราช)/i },
  ],
  ID: [
    { label: 'Jakarta', re: /\b(jakarta|dki)\b/i },
    { label: 'Surabaya', re: /\b(surabaya|jawa timur|jatim)\b/i },
    { label: 'Bandung', re: /\b(bandung|jawa barat|jabar)\b/i },
    { label: 'Medan', re: /\b(medan|sumatera utara|sumut)\b/i },
    { label: 'Bali', re: /\b(bali|denpasar)\b/i },
    { label: 'Yogyakarta', re: /\b(yogyakarta|jogja|diy)\b/i },
    { label: 'Makassar', re: /\b(makassar|sulsel)\b/i },
  ],
};

const COUNTRY_DEFAULT_LANG: Record<EditorialCountryCode, EditorialLanguageCode> = {
  VN: 'vi',
  TH: 'th',
  ID: 'id',
};

const THAI_CHAR_RE = /[\u0E00-\u0E7F]/;

const BLOCKED_IMAGE_PATTERN =
  /(\.svg(\?|$)|\.ico(\?|$)|1x1|spacer|pixel|blank|transparent|gravatar|favicon|emoji|badge-default|default[-_]logo|placeholder)/i;

function normalizeSafeImageCandidate(raw: unknown): string {
  let candidate = String(raw || '')
    .trim()
    .replace(/&amp;/gi, '&')
    .replace(/^['"]|['"]$/g, '');
  if (!candidate || candidate.length > 1000) return '';
  if (candidate.startsWith('//')) {
    candidate = `https:${candidate}`;
  }
  if (!/^https?:\/\//i.test(candidate)) return '';
  if (BLOCKED_IMAGE_PATTERN.test(candidate)) return '';
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    if (parsed.username || parsed.password) return '';
    if (parsed.port && parsed.port !== '80' && parsed.port !== '443') return '';
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^\d{1,3}(\.\d{1,3}){3}$/.test(host) ||
      host.includes(':')
    ) {
      return '';
    }
    if (!isSafeExternalUrl(parsed.toString())) return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function readMediaObjectUrl(node: unknown): string {
  if (!node) return '';
  if (Array.isArray(node)) {
    // Prefer largest valid image entry when media:content returns an array
    let best = '';
    let bestWidth = -1;
    for (const item of node) {
      const rec = item as { $?: Record<string, unknown>; url?: string; medium?: string; type?: string };
      const attrs = rec?.$ || {};
      const type = String(attrs.type || rec?.type || '').toLowerCase();
      const medium = String(attrs.medium || rec?.medium || '').toLowerCase();
      if (type && !type.startsWith('image/') && medium && medium !== 'image') continue;
      if (medium && medium !== 'image' && type && !type.startsWith('image/')) continue;
      if (medium === 'video' || type.startsWith('video/')) continue;
      const url = normalizeSafeImageCandidate(attrs.url || rec?.url);
      if (!url) continue;
      const w = Number(attrs.width || 0);
      if (w > bestWidth || !best) {
        best = url;
        bestWidth = Number.isFinite(w) ? w : 0;
      }
    }
    return best;
  }
  const rec = node as { $?: Record<string, unknown>; url?: string; medium?: string; type?: string };
  const attrs = rec?.$ || {};
  const type = String(attrs.type || rec?.type || '').toLowerCase();
  const medium = String(attrs.medium || rec?.medium || '').toLowerCase();
  if (medium === 'video' || type.startsWith('video/')) return '';
  return normalizeSafeImageCandidate(attrs.url || rec?.url);
}

export function extractSafeRssImage(rawItem: Record<string, unknown>): {
  imageUrl: string;
  imageSource?: RegionalImageSource;
} {
  // 1. RSS enclosure (image/* or common image extensions)
  const enc = rawItem.enclosure as { url?: string; type?: string } | undefined;
  if (enc?.url) {
    const encType = String(enc.type || '').toLowerCase();
    const isLikelyImage =
      !encType ||
      encType.startsWith('image/') ||
      /\.(jpe?g|png|webp|avif)(\?|$)/i.test(String(enc.url));
    if (isLikelyImage) {
      const normalized = normalizeSafeImageCandidate(enc.url);
      if (normalized) return { imageUrl: normalized, imageSource: 'enclosure' };
    }
  }

  // 2. media:content
  const mediaContentUrl = readMediaObjectUrl(rawItem.mediaContent ?? rawItem['media:content']);
  if (mediaContentUrl) {
    return { imageUrl: mediaContentUrl, imageSource: 'media_content' };
  }

  // 3. media:thumbnail
  const mediaThumbUrl = readMediaObjectUrl(rawItem.mediaThumbnail ?? rawItem['media:thumbnail']);
  if (mediaThumbUrl) {
    return { imageUrl: mediaThumbUrl, imageSource: 'media_thumbnail' };
  }

  // 4. First safe <img src/data-src/data-original> inside content:encoded / content / summary / description
  const htmlBlobs = [rawItem.contentEncoded, rawItem['content:encoded'], rawItem.content, rawItem.summary, rawItem.description];
  for (const blob of htmlBlobs) {
    const html = String(blob || '');
    if (!html || !/<img/i.test(html)) continue;
    const imgTagRe = /<img\b[^>]*>/gi;
    let tagMatch: RegExpExecArray | null;
    while ((tagMatch = imgTagRe.exec(html)) !== null) {
      const tag = tagMatch[0];
      const attrMatch = tag.match(/\b(?:data-original|data-lazy-src|data-src|src)\s*=\s*["']([^"']+)["']/i);
      if (!attrMatch?.[1]) continue;
      const normalized = normalizeSafeImageCandidate(attrMatch[1]);
      if (normalized) return { imageUrl: normalized, imageSource: 'html_img' };
    }
  }

  return { imageUrl: '' };
}

function stripHtmlAndDecode(raw: unknown, maxLen: number): string {
  const s = String(raw || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s*The post\s+[\s\S]*?\s+appeared first on\s+[^.]+\.?/gi, '')
    .replace(/\s*\[\s*(?:…|\.\.\.)\s*\]\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return s.slice(0, maxLen);
}

function detectLocality(
  countryCode: EditorialCountryCode,
  text: string,
  fallbackScope: 'national' | 'local',
  fallbackLocality: string,
): { scope: 'national' | 'local'; locality: string } {
  if (fallbackScope === 'local' && fallbackLocality && fallbackLocality !== 'Địa phương') {
    return { scope: 'local', locality: fallbackLocality };
  }
  const patterns = LOCALITY_PATTERNS[countryCode] || [];
  for (const p of patterns) {
    if (p.re.test(text)) {
      return { scope: 'local', locality: p.label };
    }
  }
  return {
    scope: 'national',
    locality:
      countryCode === 'TH' ? 'ทั่วประเทศ' : countryCode === 'ID' ? 'Nasional' : 'Toàn quốc',
  };
}

function inferRegionalCategory(
  countryCode: EditorialCountryCode,
  text: string,
  fallbackCategory: CategoryId = 'thoi-su',
): CategoryId {
  // If the feed itself is a dedicated vertical section, keep it unless text strongly overrides nothing.
  if (fallbackCategory !== 'thoi-su') {
    return fallbackCategory;
  }
  const lower = text.toLowerCase();
  if (countryCode === 'VN') {
    if (/(bất động sản|chung cư|nhà ở|dự án nhà|thị trường đất)/.test(lower)) return 'bat-dong-san';
    if (/(kinh tế|ngân hàng|lãi suất|giá vàng|chứng khoán|xuất khẩu|doanh nghiệp|tỷ giá)/.test(lower)) return 'kinh-doanh';
    if (/(công nghệ|ai\b|bán dẫn|viễn thông|mạng|phần mềm)/.test(lower)) return 'cong-nghe';
    if (/(ô tô|xe điện|xe máy|giao thông)/.test(lower)) return 'xe';
    if (/(bóng đá|thể thao|sea games|world cup|giải đấu)/.test(lower)) return 'the-thao';
    if (/(showbiz|ca sĩ|điện ảnh|phim|âm nhạc|giải trí)/.test(lower)) return 'giai-tri';
    if (/(giáo dục|học sinh|đại học|tuyển sinh)/.test(lower)) return 'giao-duc';
    if (/(y tế|bệnh viện|sức khỏe|dịch bệnh|vắc xin)/.test(lower)) return 'suc-khoe';
    if (/(du lịch|khách sạn|nghỉ dưỡng|điểm đến)/.test(lower)) return 'du-lich';
    if (/(tòa án|khởi tố|bắt giữ|công an|pháp luật)/.test(lower)) return 'phap-luat';
    if (/(mỹ|trung quốc|nga|ukraine|châu âu|quốc tế|liên hợp quốc)/.test(lower)) return 'the-gioi';
    return fallbackCategory;
  }
  if (countryCode === 'TH') {
    if (/(อสังหา|คอนโด|บ้านเดี่ยว|ที่ดิน|โครงการบ้าน)/.test(text)) return 'bat-dong-san';
    if (/(เศรษฐกิจ|ธนาคาร|หุ้น|ส่งออก|ทองคำ|ธุรกิจ|การเงิน|ลงทุน|ตลาดทุน|จีดีพี)/.test(text)) return 'kinh-doanh';
    if (/(เทคโนโลยี|เอไอ|ai\b|ดิจิทัล|สมาร์ทโฟน|ไซเบอร์|แอป)/.test(lower)) return 'cong-nghe';
    if (/(รถยนต์|รถอีวี|ev\b|มอเตอร์ไซค์|ยานยนต์)/.test(lower)) return 'xe';
    if (/(ฟุตบอล|กีฬา|ทีมชาติ|โอลิมปิก|แบดมินตัน|มวย)/.test(text)) return 'the-thao';
    if (/(บันเทิง|ดารา|นักร้อง|ละคร|ภาพยนตร์|คอนเสิร์ต)/.test(text)) return 'giai-tri';
    if (/(การศึกษา|โรงเรียน|มหาวิทยาลัย|นักเรียน|สอบ)/.test(text)) return 'giao-duc';
    if (/(สุขภาพ|โรงพยาบาล|สาธารณสุข|แพทย์|โรค|วัคซีน)/.test(text)) return 'suc-khoe';
    if (/(ท่องเที่ยว|โรงแรม|สายการบิน|ไลฟ์สไตล์|อาหาร|เที่ยว)/.test(text)) return 'du-lich';
    if (/(ตำรวจ|ศาล|คดี|กฎหมาย|จับกุม|อัยการ)/.test(text)) return 'phap-luat';
    if (/(สหรัฐ|จีน|รัสเซีย|ยูเครน|ญี่ปุ่น|ต่างประเทศ|โลก)/.test(text)) return 'the-gioi';
    return fallbackCategory;
  }
  if (/(properti|rumah|apartemen|kpr|lahan|real estat)/.test(lower)) return 'bat-dong-san';
  if (/(ekonomi|bank|saham|ekspor|bisnis|rupiah|inflasi|investasi|ojk|ihsg|emas)/.test(lower)) return 'kinh-doanh';
  if (/(teknologi|ai\b|digital|siber|aplikasi|startup|gadget|smartphone)/.test(lower)) return 'cong-nghe';
  if (/(otomotif|mobil|motor|kendaraan listrik|\bev\b|toyota|honda)/.test(lower)) return 'xe';
  if (/(sepak bola|timnas|olahraga|motogp|bulutangkis|liga|fifa)/.test(lower)) return 'the-thao';
  if (/(hiburan|seleb|artis|film|konser|musik|bioskop)/.test(lower)) return 'giai-tri';
  if (/(pendidikan|sekolah|universitas|mahasiswa|guru|kampus)/.test(lower)) return 'giao-duc';
  if (/(kesehatan|rumah sakit|dokter|penyakit|kemenkes|vaksin)/.test(lower)) return 'suc-khoe';
  if (/(wisata|liburan|hotel|penerbangan|kuliner|destinasi|pariwisata)/.test(lower)) return 'du-lich';
  if (/(polisi|pengadilan|hukum|kpk|korupsi|pidana|tersangka)/.test(lower)) return 'phap-luat';
  if (/(as\b|amerika|china|rusia|ukraina|gaza|israel|jepang|internasional)/.test(lower)) return 'the-gioi';
  return fallbackCategory;
}

function normalizeForCluster(text: string): string[] {
  return String(text || '')
    .replace(/[đĐ]/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s\u0E00-\u0E7F]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

function buildTokenSet(text: string): Set<string> {
  const tokens = normalizeForCluster(text);
  const set = new Set<string>();
  for (const t of tokens) set.add(t);
  for (let i = 0; i < tokens.length - 1; i += 1) {
    set.add(`${tokens[i]} ${tokens[i + 1]}`);
  }
  const thaiChunks = String(text || '').match(/[\u0E00-\u0E7F]{4,}/g) || [];
  for (const chunk of thaiChunks) {
    for (let i = 0; i <= chunk.length - 4; i += 1) {
      set.add(chunk.slice(i, i + 4));
    }
  }
  return set;
}

export function computeStorySimilarity(a: string, b: string): number {
  const sa = buildTokenSet(a);
  const sb = buildTokenSet(b);
  if (sa.size === 0 || sb.size === 0) return 0;
  let inter = 0;
  for (const tok of sa) {
    if (sb.has(tok)) inter += 1;
  }
  const union = sa.size + sb.size - inter;
  return union > 0 ? inter / union : 0;
}

export function clusterRegionalArticles(
  articles: Omit<RegionalFeedArticle, 'clusterId' | 'duplicateCount'>[],
): { articles: RegionalFeedArticle[]; clusters: RegionalEventCluster[] } {
  const sorted = [...articles].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const groups: {
    clusterId: string;
    anchor: Omit<RegionalFeedArticle, 'clusterId' | 'duplicateCount'>;
    members: Omit<RegionalFeedArticle, 'clusterId' | 'duplicateCount'>[];
  }[] = [];

  for (const art of sorted) {
    let matched = groups.find(
      (g) =>
        g.anchor.countryCode === art.countryCode &&
        (g.anchor.url.toLowerCase() === art.url.toLowerCase() ||
          computeStorySimilarity(g.anchor.title, art.title) >= 0.42),
    );
    if (!matched) {
      const hash = crypto
        .createHash('sha1')
        .update(`${art.countryCode}|${art.url}|${art.title}`)
        .digest('hex')
        .slice(0, 10);
      matched = {
        clusterId: `cl-${art.countryCode.toLowerCase()}-${hash}`,
        anchor: art,
        members: [],
      };
      groups.push(matched);
    }
    if (!matched.members.some((m) => m.url.toLowerCase() === art.url.toLowerCase())) {
      matched.members.push(art);
    }
  }

  const outArticles: RegionalFeedArticle[] = [];
  const clusters: RegionalEventCluster[] = [];

  for (const g of groups) {
    const membersWithCluster: RegionalFeedArticle[] = g.members.map((m) => ({
      ...m,
      clusterId: g.clusterId,
      duplicateCount: g.members.length,
    }));
    outArticles.push(...membersWithCluster);
    const outlets = Array.from(new Set(membersWithCluster.map((m) => m.outlet)));
    const localMember = membersWithCluster.find((m) => m.scope === 'local');
    clusters.push({
      clusterId: g.clusterId,
      countryCode: g.anchor.countryCode,
      language: g.anchor.language,
      scope: localMember ? 'local' : g.anchor.scope,
      locality: localMember ? localMember.locality : g.anchor.locality,
      headline: g.anchor.title,
      latestPublishedAt: membersWithCluster[0].publishedAt,
      sourceCount: outlets.length,
      outlets,
      articles: membersWithCluster,
    });
  }

  clusters.sort((a, b) => {
    if (b.sourceCount !== a.sourceCount) return b.sourceCount - a.sourceCount;
    return b.latestPublishedAt.localeCompare(a.latestPublishedAt);
  });

  return { articles: outArticles, clusters };
}

const FEED_CACHE_TTL_MS = 10 * 60 * 1000;
const feedCache = new Map<EditorialCountryCode, { expiresAt: number; data: RegionalFeedResult }>();
let regionalStoreDirOverride: string | undefined;
let regionalWriteQueue: Promise<void> = Promise.resolve();

function getRegionalSnapshotPath(countryCode: EditorialCountryCode): string {
  const baseDir = regionalStoreDirOverride || path.resolve(process.cwd(), '.vista-data');
  return path.join(baseDir, `regional-feeds-${countryCode.toLowerCase()}.json`);
}

function getRegionalRedisNamespace(countryCode: EditorialCountryCode): string {
  return `regional-feed:v${REGIONAL_SNAPSHOT_SCHEMA_VERSION}:${countryCode.toLowerCase()}`;
}

export function setRegionalFeedStoreDirForTests(dir: string | undefined): void {
  regionalStoreDirOverride = dir;
}

export function resetRegionalFeedCacheForTests(): void {
  feedCache.clear();
}

export function seedRegionalFeedSnapshotForTests(
  countryCode: EditorialCountryCode,
  snapshot: RegionalFeedResult,
  expiresAtMs: number,
): void {
  feedCache.set(countryCode, { expiresAt: expiresAtMs, data: snapshot });
}

function isUsableSnapshot(parsed: RegionalFeedResult | null | undefined, countryCode: EditorialCountryCode): boolean {
  if (!parsed || parsed.countryCode !== countryCode) return false;
  if (!Array.isArray(parsed.articles) || parsed.articles.length === 0) return false;
  if (!parsed.lastGoodSnapshotAt) return false;
  // Require v2 schema (or explicit imageUrl property on articles) so legacy image-less snapshots re-fetch cleanly
  if (parsed.snapshotVersion === REGIONAL_SNAPSHOT_SCHEMA_VERSION) return true;
  return parsed.articles.some((a) => typeof a.imageUrl === 'string' && a.imageUrl.length > 0);
}

async function loadRegionalSnapshotFromDurable(
  countryCode: EditorialCountryCode,
): Promise<RegionalFeedResult | null> {
  if (isRedisRestConfigured()) {
    try {
      const fromRedis = await loadDurableJson<RegionalFeedResult>(
        getRegionalRedisNamespace(countryCode),
      );
      if (isUsableSnapshot(fromRedis, countryCode) && fromRedis) {
        return { ...fromRedis, persistenceMode: 'redis_rest' };
      }
    } catch {
      // fall through to local store
    }
  }
  try {
    const filePath = getRegionalSnapshotPath(countryCode);
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as RegionalFeedResult;
    if (isUsableSnapshot(parsed, countryCode)) {
      return { ...parsed, persistenceMode: 'local_file_store' };
    }
  } catch {
    // ignore corrupt/missing local snapshot
  }
  return null;
}

export async function persistRegionalSnapshotDurable(
  snapshot: RegionalFeedResult,
): Promise<'redis_rest' | 'local_file_store' | 'memory_only'> {
  if (!snapshot.articles.length || !snapshot.lastGoodSnapshotAt) return 'memory_only';
  const versioned: RegionalFeedResult = {
    ...snapshot,
    snapshotVersion: REGIONAL_SNAPSHOT_SCHEMA_VERSION,
  };
  if (isRedisRestConfigured()) {
    const ok = await persistDurableJson(
      getRegionalRedisNamespace(versioned.countryCode),
      versioned,
      24 * 60 * 60,
    ).catch(() => false);
    if (ok) return 'redis_rest';
  }
  let mode: 'local_file_store' | 'memory_only' = 'memory_only';
  regionalWriteQueue = regionalWriteQueue.then(async () => {
    try {
      const filePath = getRegionalSnapshotPath(versioned.countryCode);
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify({ ...versioned, persistenceMode: 'local_file_store' }), 'utf8');
      fs.renameSync(tmpPath, filePath);
      mode = 'local_file_store';
    } catch {
      mode = 'memory_only';
    }
  });
  await regionalWriteQueue;
  return mode;
}

function withFreshnessMeta(data: RegionalFeedResult, nowMs: number, stale: boolean, cached: boolean): RegionalFeedResult {
  const refIso = data.lastGoodSnapshotAt || data.fetchedAt;
  const refMs = refIso ? Date.parse(refIso) : NaN;
  const cacheAgeSec = Number.isFinite(refMs) ? Math.max(0, Math.round((nowMs - refMs) / 1000)) : null;
  const hasReal = data.articles.length > 0 && Boolean(data.lastGoodSnapshotAt);
  const freshness: RegionalFeedResult['freshness'] = !hasReal ? 'empty' : stale ? 'stale' : 'fresh';
  return {
    ...data,
    cached,
    stale,
    freshness,
    cacheAgeSec,
  };
}

async function runWithConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  let nextIdx = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (nextIdx < items.length) {
      const idx = nextIdx;
      nextIdx += 1;
      await worker(items[idx]);
    }
  });
  await Promise.all(runners);
}

const parser = new Parser({
  timeout: 8000,
  customFields: {
    item: [
      ['media:content', 'mediaContent', { keepArray: true }],
      ['media:thumbnail', 'mediaThumbnail', { keepArray: true }],
      ['content:encoded', 'contentEncoded'],
    ],
  },
  headers: {
    'User-Agent': 'Mozilla/5.0 (compatible; VISTA24/6.0; +https://vista24.asia)',
    Accept: 'application/rss+xml, application/xml, text/xml, */*',
  },
});

export async function fetchVerifiedRegionalFeeds(
  countryCode: EditorialCountryCode,
  options?: { force?: boolean; limitPerSource?: number; scope?: 'all' | 'national' | 'local'; locality?: string },
): Promise<RegionalFeedResult> {
  const now = Date.now();
  let cachedEntry = feedCache.get(countryCode);
  if (!cachedEntry) {
    const hydrated = await loadRegionalSnapshotFromDurable(countryCode);
    if (hydrated) {
      const refMs = hydrated.lastGoodSnapshotAt ? Date.parse(hydrated.lastGoodSnapshotAt) : 0;
      cachedEntry = { expiresAt: refMs > 0 ? refMs + FEED_CACHE_TTL_MS : 0, data: hydrated };
      feedCache.set(countryCode, cachedEntry);
    }
  }
  let base: RegionalFeedResult;

  if (!options?.force && cachedEntry && cachedEntry.expiresAt > now) {
    base = withFreshnessMeta(cachedEntry.data, now, false, true);
  } else {
    const sources = VERIFIED_REGIONAL_FEEDS.filter(
      (s) =>
        s.countryCode === countryCode &&
        s.feedEnabled &&
        s.rightsStatus === 'verified_rss',
    );
    const limitPerSource = Math.min(25, Math.max(5, options?.limitPerSource ?? 10));
    const sourceHealth: RegionalFeedResult['sourceHealth'] = [];
    const collected: Omit<RegionalFeedArticle, 'clusterId' | 'duplicateCount'>[] = [];
    const seenUrls = new Set<string>();

    await runWithConcurrency(sources, 8, async (src) => {
      try {
        const resp = await fetch(src.rssUrl, {
          signal: AbortSignal.timeout(7500),
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; VISTA24/6.0; +https://vista24.asia)',
            Accept: 'application/rss+xml, application/xml, text/xml, */*',
          },
        });
        if (!resp.ok) {
          sourceHealth.push({
            id: src.id,
            outlet: src.outlet,
            scope: src.scope,
            locality: src.locality,
            ok: false,
            itemCount: 0,
            error: `HTTP ${resp.status}`,
          });
          return;
        }
        const xml = await resp.text();
        const parsed = await parser.parseString(xml);
        let count = 0;
        for (const rawItem of (parsed.items || []).slice(0, limitPerSource)) {
          const itemRec = rawItem as unknown as Record<string, unknown>;
          const url = String(rawItem.link || rawItem.guid || '').trim();
          if (!url || !isSafeExternalUrl(url)) continue;
          const urlKey = url.toLowerCase();
          if (seenUrls.has(urlKey)) continue;

          const title = stripHtmlAndDecode(rawItem.title, 220);
          if (title.length < 8) continue;

          // Enforce pure script integrity for Thai feeds (never pull unrelated non-Thai clutter)
          if (countryCode === 'TH' && !THAI_CHAR_RE.test(title)) continue;

          const excerpt = stripHtmlAndDecode(
            rawItem.contentSnippet || itemRec.contentEncoded || rawItem.content || rawItem.summary || '',
            450,
          );
          const rawDate = String(rawItem.isoDate || rawItem.pubDate || '').trim();
          const parsedMs = rawDate ? Date.parse(rawDate) : NaN;
          if (!Number.isFinite(parsedMs) || parsedMs > now + 24 * 60 * 60 * 1000) continue;
          const publishedAt = new Date(parsedMs).toISOString();

          const { imageUrl, imageSource } = extractSafeRssImage(itemRec);

          const author = stripHtmlAndDecode(
            (rawItem as { creator?: string; author?: string }).creator ||
              (rawItem as { author?: string }).author ||
              '',
            80,
          );
          const detected = detectLocality(
            countryCode,
            `${title} ${excerpt}`,
            src.scope,
            src.locality,
          );

          seenUrls.add(urlKey);
          collected.push({
            id: `rf-${countryCode.toLowerCase()}-${crypto.createHash('sha1').update(url).digest('hex').slice(0, 12)}`,
            countryCode,
            language: src.language,
            scope: detected.scope,
            locality: detected.locality,
            outlet: src.outlet,
            domain: src.domain,
            rightsStatus: src.rightsStatus,
            title,
            excerptWithinRights: excerpt,
            url: url.slice(0, 500),
            imageUrl,
            ...(imageSource ? { imageSource } : {}),
            publishedAt,
            author,
            category: inferRegionalCategory(countryCode, `${title} ${excerpt}`, src.defaultCategory),
          });
          count += 1;
        }
        sourceHealth.push({
          id: src.id,
          outlet: src.outlet,
          scope: src.scope,
          locality: src.locality,
          ok: count > 0,
          itemCount: count,
        });
      } catch (err) {
        sourceHealth.push({
          id: src.id,
          outlet: src.outlet,
          scope: src.scope,
          locality: src.locality,
          ok: false,
          itemCount: 0,
          error: err instanceof Error ? err.message.slice(0, 80) : 'fetch_error',
        });
      }
    });

    const { articles, clusters } = clusterRegionalArticles(collected);
    if (articles.length > 0) {
      const capturedIso = new Date().toISOString();
      const draft: RegionalFeedResult = {
        snapshotVersion: REGIONAL_SNAPSHOT_SCHEMA_VERSION,
        countryCode,
        language: COUNTRY_DEFAULT_LANG[countryCode],
        fetchedAt: capturedIso,
        lastGoodSnapshotAt: capturedIso,
        cacheAgeSec: 0,
        cached: false,
        stale: false,
        freshness: 'fresh',
        persistenceMode: 'memory_only',
        sourceHealth,
        articles,
        clusters,
      };
      const persistedMode = await persistRegionalSnapshotDurable(draft);
      base = { ...draft, persistenceMode: persistedMode };
      feedCache.set(countryCode, { expiresAt: now + FEED_CACHE_TTL_MS, data: base });
    } else if (cachedEntry && cachedEntry.data.articles.length > 0) {
      base = {
        ...withFreshnessMeta(cachedEntry.data, now, true, true),
        sourceHealth,
      };
    } else {
      base = {
        snapshotVersion: REGIONAL_SNAPSHOT_SCHEMA_VERSION,
        countryCode,
        language: COUNTRY_DEFAULT_LANG[countryCode],
        fetchedAt: null,
        lastGoodSnapshotAt: null,
        cacheAgeSec: null,
        cached: false,
        stale: false,
        freshness: 'empty',
        persistenceMode: 'memory_only',
        sourceHealth,
        articles: [],
        clusters: [],
      };
    }
  }

  let articles = base.articles;
  let clusters = base.clusters;

  if (options?.scope === 'national' || options?.scope === 'local') {
    articles = articles.filter((a) => a.scope === options.scope);
    clusters = clusters.filter((c) => c.scope === options.scope);
  }
  if (options?.locality && options.locality.trim() && options.locality !== 'all') {
    const needle = options.locality.trim().toLowerCase();
    articles = articles.filter((a) => a.locality.toLowerCase().includes(needle));
    clusters = clusters.filter((c) => c.locality.toLowerCase().includes(needle));
  }

  return {
    ...base,
    articles,
    clusters,
  };
}
