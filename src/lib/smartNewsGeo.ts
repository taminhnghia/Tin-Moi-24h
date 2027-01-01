import type { NewsArticle } from '../types';

export type GeoScope = 'vn' | 'world';

export type SmartMapFilterId =
  | 'latest'
  | 'breaking'
  | 'chinh-tri'
  | 'kinh-te'
  | 'xa-hoi'
  | 'giao-thong'
  | 'thoi-tiet'
  | 'du-lich'
  | 'the-thao'
  | 'cong-nghe'
  | 'dia-phuong'
  | 'quoc-te';

export type SmartMapTimeRange = 'all' | '6h' | '24h' | '72h' | '7d';

export type LocationConfidence = 'dateline' | 'headline' | 'summary_tag';

export interface GeoPlaceEntry {
  id: string;
  scope: GeoScope;
  nameVi: string;
  nameEn: string;
  regionLabelVi: string;
  regionLabelEn: string;
  /** Standard GeoJSON WGS84 order: [longitude, latitude] */
  coords: [number, number];
  /** Priority used when multiple places appear (cities/provinces outrank broad country aliases). */
  specificity: number;
  cityKey?: string;
  patterns: RegExp[];
  /** Optional negative patterns to prevent false-positive matches in Vietnamese text */
  negativePatterns?: RegExp[];
}

export interface GeoBounds {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface GeoFilterCriteria {
  filterId: SmartMapFilterId;
  timeRange: SmartMapTimeRange;
  searchInBounds: boolean;
  bounds: GeoBounds | null;
  radiusCenter: [number, number] | null; // [lng, lat]
  radiusKm: number; // 0 = disabled
  query: string;
  nowMs?: number;
}

export interface GeolocatedArticle {
  article: NewsArticle;
  place: GeoPlaceEntry;
  /** [lng, lat] — exact gazetteer coordinate of the detected event place (never newsroom HQ) */
  coords: [number, number];
  /** Always 'event' for placed items; unlocated items are excluded from coordinates */
  locationKind: 'event';
  confidence: LocationConfidence;
  matchedTerm: string;
  publishedTs: number | null;
}

export interface SmartNewsGeoResult {
  located: GeolocatedArticle[];
  unlocated: NewsArticle[];
  /** Counts strictly of real located articles matching current non-spatial filters */
  totalFilteredCount: number;
  locatedCount: number;
  unlocatedCount: number;
  featureCollection: GeoJSON.FeatureCollection<GeoJSON.Point, GeoArticleFeatureProps>;
}

export interface GeoArticleFeatureProps {
  articleId: string;
  titleVi: string;
  titleEn: string;
  sourceName: string;
  category: string;
  isBreaking: boolean;
  placeId: string;
  placeNameVi: string;
  placeNameEn: string;
  scope: GeoScope;
  confidence: LocationConfidence;
  publishedAt: string;
  publishedTs: number;
}

export const SMART_MAP_FILTER_META: {
  id: SmartMapFilterId;
  labelVi: string;
  labelEn: string;
}[] = [
  { id: 'latest', labelVi: 'Mới nhất', labelEn: 'Latest' },
  { id: 'breaking', labelVi: 'Tin nóng', labelEn: 'Breaking' },
  { id: 'chinh-tri', labelVi: 'Chính trị', labelEn: 'Politics' },
  { id: 'kinh-te', labelVi: 'Kinh tế', labelEn: 'Economy' },
  { id: 'xa-hoi', labelVi: 'Xã hội', labelEn: 'Society' },
  { id: 'giao-thong', labelVi: 'Giao thông', labelEn: 'Traffic' },
  { id: 'thoi-tiet', labelVi: 'Thời tiết', labelEn: 'Weather' },
  { id: 'du-lich', labelVi: 'Du lịch', labelEn: 'Travel' },
  { id: 'the-thao', labelVi: 'Thể thao', labelEn: 'Sports' },
  { id: 'cong-nghe', labelVi: 'Công nghệ', labelEn: 'Tech' },
  { id: 'dia-phuong', labelVi: 'Địa phương', labelEn: 'Vietnam' },
  { id: 'quoc-te', labelVi: 'Quốc tế', labelEn: 'World' },
];

export const VIETNAM_DEFAULT_CENTER: [number, number] = [107.8, 15.8];
export const VIETNAM_DEFAULT_ZOOM = 5.1;
export const WORLD_DEFAULT_CENTER: [number, number] = [22.0, 20.0];
export const WORLD_DEFAULT_ZOOM = 1.6;

/**
 * Curated WGS84 gazetteer of Vietnamese provinces/municipalities, archipelagos,
 * and major international destinations. Strictly used for EVENT-location matching,
 * never newsroom headquarters attribution.
 */
export const GEO_PLACE_GAZETTEER: GeoPlaceEntry[] = [
  // ---- Vietnam Municipalities & Major Cities (highest specificity) ----
  {
    id: 'vn-hoang-sa',
    scope: 'vn',
    nameVi: 'Quần đảo Hoàng Sa',
    nameEn: 'Hoang Sa Archipelago (Vietnam)',
    regionLabelVi: 'Đà Nẵng, Việt Nam',
    regionLabelEn: 'Da Nang, Vietnam',
    coords: [112.0, 16.5],
    specificity: 10,
    patterns: [/hoàng\s+sa|paracel/i],
  },
  {
    id: 'vn-truong-sa',
    scope: 'vn',
    nameVi: 'Quần đảo Trường Sa',
    nameEn: 'Truong Sa Archipelago (Vietnam)',
    regionLabelVi: 'Khánh Hòa, Việt Nam',
    regionLabelEn: 'Khanh Hoa, Vietnam',
    coords: [114.2, 10.0],
    specificity: 10,
    patterns: [/trường\s+sa|spratly/i],
  },
  {
    id: 'vn-hcm',
    scope: 'vn',
    nameVi: 'TP.HCM',
    nameEn: 'Ho Chi Minh City',
    regionLabelVi: 'Đông Nam Bộ',
    regionLabelEn: 'Southeast Vietnam',
    coords: [106.7009, 10.7769],
    specificity: 9,
    cityKey: 'hcm',
    patterns: [
      /tp\.?\s*hcm|tp\s+hồ\s+chí\s+minh|thành\s+phố\s+hồ\s+chí\s+minh|sài\s*gòn|tp\.?\s*thủ\s+đức|tân\s+sơn\s+nhất|metro\s+số\s+1|bến\s+thành|suối\s+tiên|bình\s+thạnh|gò\s+vấp|tân\s+bình|bình\s+chánh|củ\s+chi|cần\s+giờ/i,
    ],
  },
  {
    id: 'vn-hanoi',
    scope: 'vn',
    nameVi: 'Hà Nội',
    nameEn: 'Hanoi',
    regionLabelVi: 'Đồng bằng sông Hồng',
    regionLabelEn: 'Red River Delta',
    coords: [105.8342, 21.0278],
    specificity: 9,
    cityKey: 'hanoi',
    patterns: [
      /hà\s+nội|nội\s+bài|hồ\s+gươm|hoàn\s+kiếm|ba\s+đình|cầu\s+giấy|đống\s+đa|thanh\s+xuân|hà\s+đông|long\s+biên|gia\s+lâm|đông\s+anh|mỹ\s+đình|cát\s+linh|vành\s+đai\s+4/i,
    ],
  },
  {
    id: 'vn-danang',
    scope: 'vn',
    nameVi: 'Đà Nẵng',
    nameEn: 'Da Nang',
    regionLabelVi: 'Duyên hải Nam Trung Bộ',
    regionLabelEn: 'Central Coast',
    coords: [108.2022, 16.0544],
    specificity: 9,
    cityKey: 'danang',
    patterns: [/đà\s+nẵng|sông\s+hàn|bà\s+nà|sơn\s+trà|ngũ\s+hành\s+sơn|hải\s+châu|liên\s+chiểu/i],
  },
  {
    id: 'vn-haiphong',
    scope: 'vn',
    nameVi: 'Hải Phòng',
    nameEn: 'Hai Phong',
    regionLabelVi: 'Đồng bằng sông Hồng',
    regionLabelEn: 'Red River Delta',
    coords: [106.6881, 20.8449],
    specificity: 9,
    cityKey: 'haiphong',
    patterns: [/hải\s+phòng|cát\s+bi|cát\s+bà|đồ\s+sơn|lạch\s+huyện|thủy\s+nguyên/i],
  },
  {
    id: 'vn-cantho',
    scope: 'vn',
    nameVi: 'Cần Thơ',
    nameEn: 'Can Tho',
    regionLabelVi: 'Đồng bằng sông Cửu Long',
    regionLabelEn: 'Mekong Delta',
    coords: [105.7851, 10.0452],
    specificity: 9,
    cityKey: 'cantho',
    patterns: [/cần\s+thơ|ninh\s+kiều|cái\s+răng|bình\s+thủy/i],
  },
  {
    id: 'vn-hue',
    scope: 'vn',
    nameVi: 'Huế',
    nameEn: 'Hue',
    regionLabelVi: 'Bắc Trung Bộ',
    regionLabelEn: 'North Central',
    coords: [107.5909, 16.4637],
    specificity: 8,
    patterns: [/thừa\s+thiên[\s-]*huế|\btp\.?\s*huế\b|cố\s+đô\s+huế|\bhuế\b/i],
  },
  {
    id: 'vn-quangninh',
    scope: 'vn',
    nameVi: 'Quảng Ninh',
    nameEn: 'Quang Ninh',
    regionLabelVi: 'Đông Bắc Bộ',
    regionLabelEn: 'Northeast',
    coords: [107.0775, 20.9599],
    specificity: 8,
    patterns: [/quảng\s+ninh|hạ\s+long|vân\s+đồn|móng\s+cái|cẩm\s+phả|uông\s+bí/i],
  },
  {
    id: 'vn-khanhhoa',
    scope: 'vn',
    nameVi: 'Nha Trang / Khánh Hòa',
    nameEn: 'Nha Trang / Khanh Hoa',
    regionLabelVi: 'Duyên hải Nam Trung Bộ',
    regionLabelEn: 'South Central Coast',
    coords: [109.1967, 12.2388],
    specificity: 8,
    cityKey: 'nhatrang',
    patterns: [/nha\s+trang|khánh\s+hòa|cam\s+ranh|vân\s+phong/i],
  },
  {
    id: 'vn-lamdong',
    scope: 'vn',
    nameVi: 'Đà Lạt / Lâm Đồng',
    nameEn: 'Da Lat / Lam Dong',
    regionLabelVi: 'Tây Nguyên',
    regionLabelEn: 'Central Highlands',
    coords: [108.4583, 11.9404],
    specificity: 8,
    patterns: [/đà\s+lạt|lâm\s+đồng|bảo\s+lộc/i],
  },
  {
    id: 'vn-dongnai',
    scope: 'vn',
    nameVi: 'Đồng Nai',
    nameEn: 'Dong Nai',
    regionLabelVi: 'Đông Nam Bộ',
    regionLabelEn: 'Southeast Vietnam',
    coords: [106.8243, 10.9574],
    specificity: 8,
    patterns: [/đồng\s+nai|biên\s+hòa|long\s+thành|nhơn\s+trạch/i],
  },
  {
    id: 'vn-binhduong',
    scope: 'vn',
    nameVi: 'Bình Dương',
    nameEn: 'Binh Duong',
    regionLabelVi: 'Đông Nam Bộ',
    regionLabelEn: 'Southeast Vietnam',
    coords: [106.6519, 10.9805],
    specificity: 8,
    patterns: [/bình\s+dương|thủ\s+dầu\s+một|dĩ\s+an|thuận\s+an/i],
  },
  {
    id: 'vn-brvt',
    scope: 'vn',
    nameVi: 'Bà Rịa - Vũng Tàu',
    nameEn: 'Ba Ria - Vung Tau',
    regionLabelVi: 'Đông Nam Bộ',
    regionLabelEn: 'Southeast Vietnam',
    coords: [107.0843, 10.4114],
    specificity: 8,
    patterns: [/vũng\s+tàu|bà\s+rịa|côn\s+đảo|cái\s+mép/i],
  },
  {
    id: 'vn-quangnam',
    scope: 'vn',
    nameVi: 'Quảng Nam / Hội An',
    nameEn: 'Quang Nam / Hoi An',
    regionLabelVi: 'Duyên hải Nam Trung Bộ',
    regionLabelEn: 'Central Coast',
    coords: [108.338, 15.8801],
    specificity: 8,
    patterns: [/quảng\s+nam|hội\s+an|tam\s+kỳ|chu\s+lai/i],
  },
  {
    id: 'vn-nghean',
    scope: 'vn',
    nameVi: 'Nghệ An',
    nameEn: 'Nghe An',
    regionLabelVi: 'Bắc Trung Bộ',
    regionLabelEn: 'North Central',
    coords: [105.6813, 18.6796],
    specificity: 8,
    patterns: [/nghệ\s+an|tp\.?\s*vinh|cửa\s+lò/i],
  },
  {
    id: 'vn-thanhhoa',
    scope: 'vn',
    nameVi: 'Thanh Hóa',
    nameEn: 'Thanh Hoa',
    regionLabelVi: 'Bắc Trung Bộ',
    regionLabelEn: 'North Central',
    coords: [105.7852, 19.8067],
    specificity: 8,
    patterns: [/thanh\s+hóa|sầm\s+sơn|nghi\s+sơn/i],
  },
  {
    id: 'vn-hatinh',
    scope: 'vn',
    nameVi: 'Hà Tĩnh',
    nameEn: 'Ha Tinh',
    regionLabelVi: 'Bắc Trung Bộ',
    regionLabelEn: 'North Central',
    coords: [105.9057, 18.3428],
    specificity: 8,
    patterns: [/hà\s+tĩnh|vũng\s+áng|kỳ\s+anh/i],
  },
  {
    id: 'vn-quangbinh',
    scope: 'vn',
    nameVi: 'Quảng Bình',
    nameEn: 'Quang Binh',
    regionLabelVi: 'Bắc Trung Bộ',
    regionLabelEn: 'North Central',
    coords: [106.6223, 17.4689],
    specificity: 8,
    patterns: [/quảng\s+bình|đồng\s+hới|phong\s+nha/i],
  },
  {
    id: 'vn-quangngai',
    scope: 'vn',
    nameVi: 'Quảng Ngãi',
    nameEn: 'Quang Ngai',
    regionLabelVi: 'Duyên hải Nam Trung Bộ',
    regionLabelEn: 'Central Coast',
    coords: [108.8044, 15.1214],
    specificity: 8,
    patterns: [/quảng\s+ngãi|dung\s+quất|lý\s+sơn/i],
  },
  {
    id: 'vn-binhdinh',
    scope: 'vn',
    nameVi: 'Quy Nhơn / Bình Định',
    nameEn: 'Quy Nhon / Binh Dinh',
    regionLabelVi: 'Duyên hải Nam Trung Bộ',
    regionLabelEn: 'South Central Coast',
    coords: [109.2197, 13.783],
    specificity: 8,
    patterns: [/quy\s+nhơn|bình\s+định/i],
  },
  {
    id: 'vn-phuyen',
    scope: 'vn',
    nameVi: 'Phú Yên',
    nameEn: 'Phu Yen',
    regionLabelVi: 'Duyên hải Nam Trung Bộ',
    regionLabelEn: 'South Central Coast',
    coords: [109.3029, 13.0955],
    specificity: 8,
    patterns: [/phú\s+yên|tuy\s+hòa/i],
  },
  {
    id: 'vn-binhthuan',
    scope: 'vn',
    nameVi: 'Bình Thuận / Phan Thiết',
    nameEn: 'Binh Thuan / Phan Thiet',
    regionLabelVi: 'Nam Trung Bộ',
    regionLabelEn: 'South Central Coast',
    coords: [108.1021, 10.9289],
    specificity: 8,
    patterns: [/bình\s+thuận|phan\s+thiết|mũi\s+né/i],
  },
  {
    id: 'vn-daklak',
    scope: 'vn',
    nameVi: 'Đắk Lắk',
    nameEn: 'Dak Lak',
    regionLabelVi: 'Tây Nguyên',
    regionLabelEn: 'Central Highlands',
    coords: [108.0378, 12.6667],
    specificity: 8,
    patterns: [/đắk\s+lắk|buôn\s+ma\s+thuột/i],
  },
  {
    id: 'vn-gialai',
    scope: 'vn',
    nameVi: 'Gia Lai',
    nameEn: 'Gia Lai',
    regionLabelVi: 'Tây Nguyên',
    regionLabelEn: 'Central Highlands',
    coords: [108.0, 13.9833],
    specificity: 8,
    patterns: [/gia\s+lai|pleiku/i],
  },
  {
    id: 'vn-kontum',
    scope: 'vn',
    nameVi: 'Kon Tum',
    nameEn: 'Kon Tum',
    regionLabelVi: 'Tây Nguyên',
    regionLabelEn: 'Central Highlands',
    coords: [108.0076, 14.3497],
    specificity: 8,
    patterns: [/kon\s+tum|măng\s+đen/i],
  },
  {
    id: 'vn-laocai',
    scope: 'vn',
    nameVi: 'Lào Cai / Sa Pa',
    nameEn: 'Lao Cai / Sa Pa',
    regionLabelVi: 'Tây Bắc Bộ',
    regionLabelEn: 'Northwest',
    coords: [103.9707, 22.4856],
    specificity: 8,
    patterns: [/lào\s+cai|sa\s*pa|fansipan/i],
  },
  {
    id: 'vn-hagiang',
    scope: 'vn',
    nameVi: 'Hà Giang',
    nameEn: 'Ha Giang',
    regionLabelVi: 'Đông Bắc Bộ',
    regionLabelEn: 'Northeast',
    coords: [104.9784, 22.8233],
    specificity: 8,
    patterns: [/hà\s+giang|đồng\s+văn|mèo\s+vạc/i],
  },
  {
    id: 'vn-bacninh',
    scope: 'vn',
    nameVi: 'Bắc Ninh',
    nameEn: 'Bac Ninh',
    regionLabelVi: 'Đồng bằng sông Hồng',
    regionLabelEn: 'Red River Delta',
    coords: [106.0763, 21.1861],
    specificity: 8,
    patterns: [/bắc\s+ninh|từ\s+sơn|yên\s+phong/i],
  },
  {
    id: 'vn-bacgiang',
    scope: 'vn',
    nameVi: 'Bắc Giang',
    nameEn: 'Bac Giang',
    regionLabelVi: 'Đông Bắc Bộ',
    regionLabelEn: 'Northeast',
    coords: [106.1975, 21.2731],
    specificity: 8,
    patterns: [/bắc\s+giang/i],
  },
  {
    id: 'vn-haiduong',
    scope: 'vn',
    nameVi: 'Hải Dương',
    nameEn: 'Hai Duong',
    regionLabelVi: 'Đồng bằng sông Hồng',
    regionLabelEn: 'Red River Delta',
    coords: [106.3309, 20.9373],
    specificity: 8,
    patterns: [/hải\s+dương/i],
  },
  {
    id: 'vn-hungyen',
    scope: 'vn',
    nameVi: 'Hưng Yên',
    nameEn: 'Hung Yen',
    regionLabelVi: 'Đồng bằng sông Hồng',
    regionLabelEn: 'Red River Delta',
    coords: [106.0511, 20.6464],
    specificity: 8,
    patterns: [/hưng\s+yên/i],
  },
  {
    id: 'vn-ninhbinh',
    scope: 'vn',
    nameVi: 'Ninh Bình',
    nameEn: 'Ninh Binh',
    regionLabelVi: 'Đồng bằng sông Hồng',
    regionLabelEn: 'Red River Delta',
    coords: [105.9745, 20.2506],
    specificity: 8,
    patterns: [/ninh\s+bình|tràng\s+an|tam\s+cốc/i],
  },
  {
    id: 'vn-namdinh',
    scope: 'vn',
    nameVi: 'Nam Định',
    nameEn: 'Nam Dinh',
    regionLabelVi: 'Đồng bằng sông Hồng',
    regionLabelEn: 'Red River Delta',
    coords: [106.1621, 20.4388],
    specificity: 8,
    patterns: [/nam\s+định/i],
  },
  {
    id: 'vn-thainguyen',
    scope: 'vn',
    nameVi: 'Thái Nguyên',
    nameEn: 'Thai Nguyen',
    regionLabelVi: 'Đông Bắc Bộ',
    regionLabelEn: 'Northeast',
    coords: [105.8442, 21.5672],
    specificity: 8,
    patterns: [/thái\s+nguyên/i],
  },
  {
    id: 'vn-vinhphuc',
    scope: 'vn',
    nameVi: 'Vĩnh Phúc',
    nameEn: 'Vinh Phuc',
    regionLabelVi: 'Đồng bằng sông Hồng',
    regionLabelEn: 'Red River Delta',
    coords: [105.6049, 21.3089],
    specificity: 8,
    patterns: [/vĩnh\s+phúc|tam\s+đảo/i],
  },
  {
    id: 'vn-phutho',
    scope: 'vn',
    nameVi: 'Phú Thọ',
    nameEn: 'Phu Tho',
    regionLabelVi: 'Đông Bắc Bộ',
    regionLabelEn: 'Northeast',
    coords: [105.2046, 21.345],
    specificity: 8,
    patterns: [/phú\s+thọ|việt\s+trì|đền\s+hùng/i],
  },
  {
    id: 'vn-sonla',
    scope: 'vn',
    nameVi: 'Sơn La',
    nameEn: 'Son La',
    regionLabelVi: 'Tây Bắc Bộ',
    regionLabelEn: 'Northwest',
    coords: [103.9188, 21.3256],
    specificity: 8,
    patterns: [/sơn\s+la|mộc\s+châu/i],
  },
  {
    id: 'vn-dienbien',
    scope: 'vn',
    nameVi: 'Điện Biên',
    nameEn: 'Dien Bien',
    regionLabelVi: 'Tây Bắc Bộ',
    regionLabelEn: 'Northwest',
    coords: [103.0168, 21.386],
    specificity: 8,
    patterns: [/điện\s+biên/i],
  },
  {
    id: 'vn-tayninh',
    scope: 'vn',
    nameVi: 'Tây Ninh',
    nameEn: 'Tay Ninh',
    regionLabelVi: 'Đông Nam Bộ',
    regionLabelEn: 'Southeast Vietnam',
    coords: [106.0983, 11.31],
    specificity: 8,
    patterns: [/tây\s+ninh|bà\s+đen/i],
  },
  {
    id: 'vn-longan',
    scope: 'vn',
    nameVi: 'Long An',
    nameEn: 'Long An',
    regionLabelVi: 'Đồng bằng sông Cửu Long',
    regionLabelEn: 'Mekong Delta',
    coords: [106.405, 10.533],
    specificity: 8,
    patterns: [/long\s+an|tân\s+an/i],
  },
  {
    id: 'vn-tiengiang',
    scope: 'vn',
    nameVi: 'Tiền Giang',
    nameEn: 'Tien Giang',
    regionLabelVi: 'Đồng bằng sông Cửu Long',
    regionLabelEn: 'Mekong Delta',
    coords: [106.3621, 10.36],
    specificity: 8,
    patterns: [/tiền\s+giang|mỹ\s+tho/i],
  },
  {
    id: 'vn-bentre',
    scope: 'vn',
    nameVi: 'Bến Tre',
    nameEn: 'Ben Tre',
    regionLabelVi: 'Đồng bằng sông Cửu Long',
    regionLabelEn: 'Mekong Delta',
    coords: [106.3754, 10.2434],
    specificity: 8,
    patterns: [/bến\s+tre/i],
  },
  {
    id: 'vn-dongthap',
    scope: 'vn',
    nameVi: 'Đồng Tháp',
    nameEn: 'Dong Thap',
    regionLabelVi: 'Đồng bằng sông Cửu Long',
    regionLabelEn: 'Mekong Delta',
    coords: [105.6353, 10.4547],
    specificity: 8,
    patterns: [/đồng\s+tháp|cao\s+lãnh|sa\s+đéc/i],
  },
  {
    id: 'vn-angiang',
    scope: 'vn',
    nameVi: 'An Giang',
    nameEn: 'An Giang',
    regionLabelVi: 'Đồng bằng sông Cửu Long',
    regionLabelEn: 'Mekong Delta',
    coords: [105.4359, 10.3864],
    specificity: 8,
    patterns: [/an\s+giang|long\s+xuyên|châu\s+đốc/i],
  },
  {
    id: 'vn-kiengiang',
    scope: 'vn',
    nameVi: 'Phú Quốc / Kiên Giang',
    nameEn: 'Phu Quoc / Kien Giang',
    regionLabelVi: 'Đồng bằng sông Cửu Long',
    regionLabelEn: 'Mekong Delta',
    coords: [103.984, 10.2899],
    specificity: 8,
    patterns: [/phú\s+quốc|kiên\s+giang|rạch\s+giá|hà\s+tiên/i],
  },
  {
    id: 'vn-camau',
    scope: 'vn',
    nameVi: 'Cà Mau',
    nameEn: 'Ca Mau',
    regionLabelVi: 'Đồng bằng sông Cửu Long',
    regionLabelEn: 'Mekong Delta',
    coords: [105.1524, 9.1768],
    specificity: 8,
    patterns: [/cà\s+mau/i],
  },
  {
    id: 'vn-vinhlong',
    scope: 'vn',
    nameVi: 'Vĩnh Long',
    nameEn: 'Vinh Long',
    regionLabelVi: 'Đồng bằng sông Cửu Long',
    regionLabelEn: 'Mekong Delta',
    coords: [105.9722, 10.2537],
    specificity: 8,
    patterns: [/vĩnh\s+long/i],
  },
  {
    id: 'vn-soctrang',
    scope: 'vn',
    nameVi: 'Sóc Trăng',
    nameEn: 'Soc Trang',
    regionLabelVi: 'Đồng bằng sông Cửu Long',
    regionLabelEn: 'Mekong Delta',
    coords: [105.9739, 9.6037],
    specificity: 8,
    patterns: [/sóc\s+trăng/i],
  },

  // ---- Vietnam Broad Regions (lower specificity fallback only when explicitly stated) ----
  {
    id: 'vn-dbscl',
    scope: 'vn',
    nameVi: 'Miền Tây / ĐBSCL',
    nameEn: 'Mekong Delta',
    regionLabelVi: 'Đồng bằng sông Cửu Long',
    regionLabelEn: 'Mekong Delta',
    coords: [105.62, 9.95],
    specificity: 4,
    patterns: [/miền\s+tây|đồng\s+bằng\s+sông\s+cửu\s+long|đbscl/i],
  },
  {
    id: 'vn-taynguyen',
    scope: 'vn',
    nameVi: 'Tây Nguyên',
    nameEn: 'Central Highlands',
    regionLabelVi: 'Tây Nguyên',
    regionLabelEn: 'Central Highlands',
    coords: [108.1, 13.4],
    specificity: 4,
    patterns: [/tây\s+nguyên/i],
  },
  {
    id: 'vn-mientrung',
    scope: 'vn',
    nameVi: 'Miền Trung',
    nameEn: 'Central Vietnam',
    regionLabelVi: 'Miền Trung',
    regionLabelEn: 'Central Vietnam',
    coords: [107.9, 15.6],
    specificity: 3,
    patterns: [/miền\s+trung/i],
  },

  // ---- Global Destinations (strict boundaries to prevent Vietnamese word collisions) ----
  {
    id: 'gl-usa',
    scope: 'world',
    nameVi: 'Hoa Kỳ',
    nameEn: 'United States',
    regionLabelVi: 'Bắc Mỹ',
    regionLabelEn: 'North America',
    coords: [-98.5795, 39.8283],
    specificity: 6,
    patterns: [
      /hoa\s+kỳ|\busa\b|\bu\.s\.a\.?\b|\bnước\s+mỹ\b|\btại\s+mỹ\b|\bở\s+mỹ\b|\bchính\s+phủ\s+mỹ\b|\btổng\s+thống\s+mỹ\b|\bquân\s+đội\s+mỹ\b|\bkinh\s+tế\s+mỹ\b|\bthị\s+trường\s+mỹ\b|new\s+york|washington\s*d\.?c\.?|california|silicon\s+valley|san\s+francisco|los\s+angeles|texas|florida|white\s+house|nhà\s+trắng|pentagon|lầu\s+năm\s+góc/i,
    ],
    negativePatterns: [/mỹ\s+phẩm|mỹ\s+đình|mỹ\s+thuật|mỹ\s+tho|mỹ\s+nhân/i],
  },
  {
    id: 'gl-china',
    scope: 'world',
    nameVi: 'Trung Quốc',
    nameEn: 'China',
    regionLabelVi: 'Đông Á',
    regionLabelEn: 'East Asia',
    coords: [116.4074, 39.9042],
    specificity: 6,
    patterns: [/trung\s+quốc|bắc\s+kinh|thượng\s+hải|thâm\s+quyến|quảng\s+châu|beijing|shanghai|shenzhen/i],
  },
  {
    id: 'gl-japan',
    scope: 'world',
    nameVi: 'Nhật Bản',
    nameEn: 'Japan',
    regionLabelVi: 'Đông Á',
    regionLabelEn: 'East Asia',
    coords: [139.6917, 35.6895],
    specificity: 6,
    patterns: [/nhật\s+bản|tokyo|osaka|kyoto/i],
  },
  {
    id: 'gl-korea',
    scope: 'world',
    nameVi: 'Hàn Quốc',
    nameEn: 'South Korea',
    regionLabelVi: 'Đông Á',
    regionLabelEn: 'East Asia',
    coords: [126.978, 37.5665],
    specificity: 6,
    patterns: [/hàn\s+quốc|seoul|busan/i],
  },
  {
    id: 'gl-dprk',
    scope: 'world',
    nameVi: 'Triều Tiên',
    nameEn: 'North Korea',
    regionLabelVi: 'Đông Á',
    regionLabelEn: 'East Asia',
    coords: [125.7625, 39.0392],
    specificity: 6,
    patterns: [/triều\s+tiên|bình\s+nhưỡng|pyongyang/i],
  },
  {
    id: 'gl-taiwan',
    scope: 'world',
    nameVi: 'Đài Loan',
    nameEn: 'Taiwan',
    regionLabelVi: 'Đông Á',
    regionLabelEn: 'East Asia',
    coords: [121.5654, 25.033],
    specificity: 6,
    patterns: [/đài\s+loan|đài\s+bắc|taipei/i],
  },
  {
    id: 'gl-singapore',
    scope: 'world',
    nameVi: 'Singapore',
    nameEn: 'Singapore',
    regionLabelVi: 'Đông Nam Á',
    regionLabelEn: 'Southeast Asia',
    coords: [103.8198, 1.3521],
    specificity: 7,
    patterns: [/singapore/i],
  },
  {
    id: 'gl-thailand',
    scope: 'world',
    nameVi: 'Thái Lan',
    nameEn: 'Thailand',
    regionLabelVi: 'Đông Nam Á',
    regionLabelEn: 'Southeast Asia',
    coords: [100.5018, 13.7563],
    specificity: 6,
    patterns: [/thái\s+lan|bangkok|phuket/i],
  },
  {
    id: 'gl-indonesia',
    scope: 'world',
    nameVi: 'Indonesia',
    nameEn: 'Indonesia',
    regionLabelVi: 'Đông Nam Á',
    regionLabelEn: 'Southeast Asia',
    coords: [106.8456, -6.2088],
    specificity: 6,
    patterns: [/indonesia|jakarta|bali/i],
  },
  {
    id: 'gl-malaysia',
    scope: 'world',
    nameVi: 'Malaysia',
    nameEn: 'Malaysia',
    regionLabelVi: 'Đông Nam Á',
    regionLabelEn: 'Southeast Asia',
    coords: [101.6869, 3.139],
    specificity: 6,
    patterns: [/malaysia|kuala\s+lumpur/i],
  },
  {
    id: 'gl-philippines',
    scope: 'world',
    nameVi: 'Philippines',
    nameEn: 'Philippines',
    regionLabelVi: 'Đông Nam Á',
    regionLabelEn: 'Southeast Asia',
    coords: [120.9842, 14.5995],
    specificity: 6,
    patterns: [/philippines|manila/i],
  },
  {
    id: 'gl-cambodia',
    scope: 'world',
    nameVi: 'Campuchia',
    nameEn: 'Cambodia',
    regionLabelVi: 'Đông Nam Á',
    regionLabelEn: 'Southeast Asia',
    coords: [104.9282, 11.5564],
    specificity: 6,
    patterns: [/campuchia|phnom\s+penh|siem\s+reap/i],
  },
  {
    id: 'gl-laos',
    scope: 'world',
    nameVi: 'Lào',
    nameEn: 'Laos',
    regionLabelVi: 'Đông Nam Á',
    regionLabelEn: 'Southeast Asia',
    coords: [102.6331, 17.9757],
    specificity: 6,
    patterns: [/\bnước\s+lào\b|\btại\s+lào\b|\bở\s+lào\b|viêng\s+chăn|vientiane|luang\s+prabang/i],
  },
  {
    id: 'gl-myanmar',
    scope: 'world',
    nameVi: 'Myanmar',
    nameEn: 'Myanmar',
    regionLabelVi: 'Đông Nam Á',
    regionLabelEn: 'Southeast Asia',
    coords: [96.1951, 16.8661],
    specificity: 6,
    patterns: [/myanmar|yangon/i],
  },
  {
    id: 'gl-india',
    scope: 'world',
    nameVi: 'Ấn Độ',
    nameEn: 'India',
    regionLabelVi: 'Nam Á',
    regionLabelEn: 'South Asia',
    coords: [77.209, 28.6139],
    specificity: 6,
    patterns: [/ấn\s+độ|new\s+delhi|mumbai/i],
  },
  {
    id: 'gl-uk',
    scope: 'world',
    nameVi: 'Anh',
    nameEn: 'United Kingdom',
    regionLabelVi: 'Châu Âu',
    regionLabelEn: 'Europe',
    coords: [-0.1276, 51.5072],
    specificity: 6,
    patterns: [/nước\s+anh|vương\s+quốc\s+anh|thủ\s+tướng\s+anh|chính\s+phủ\s+anh|london|manchester|liverpool|premier\s+league|ngoại\s+hạng\s+anh/i],
  },
  {
    id: 'gl-france',
    scope: 'world',
    nameVi: 'Pháp',
    nameEn: 'France',
    regionLabelVi: 'Châu Âu',
    regionLabelEn: 'Europe',
    coords: [2.3522, 48.8566],
    specificity: 6,
    patterns: [/nước\s+pháp|tại\s+pháp|ở\s+pháp|tổng\s+thống\s+pháp|paris|lyon|marseille/i],
  },
  {
    id: 'gl-germany',
    scope: 'world',
    nameVi: 'Đức',
    nameEn: 'Germany',
    regionLabelVi: 'Châu Âu',
    regionLabelEn: 'Europe',
    coords: [13.405, 52.52],
    specificity: 6,
    patterns: [/nước\s+đức|tại\s+đức|ở\s+đức|chính\s+phủ\s+đức|berlin|munich|frankfurt/i],
  },
  {
    id: 'gl-russia',
    scope: 'world',
    nameVi: 'Nga',
    nameEn: 'Russia',
    regionLabelVi: 'Âu - Á',
    regionLabelEn: 'Eurasia',
    coords: [37.6173, 55.7558],
    specificity: 6,
    patterns: [/nước\s+nga|liên\s+bang\s+nga|moscow|matxcơva|kremlin|điện\s+kremlin|\bnga\b(?=\s+(?:và|tấn|cảnh|tuyên|đề|tổng|quân|phóng|ngừng|cấm|tăng|giảm|bán|mua|triển))/i],
  },
  {
    id: 'gl-ukraine',
    scope: 'world',
    nameVi: 'Ukraine',
    nameEn: 'Ukraine',
    regionLabelVi: 'Châu Âu',
    regionLabelEn: 'Europe',
    coords: [30.5234, 50.4501],
    specificity: 7,
    patterns: [/ukraine|kyiv|kiev/i],
  },
  {
    id: 'gl-eu',
    scope: 'world',
    nameVi: 'Liên minh châu Âu (EU)',
    nameEn: 'European Union',
    regionLabelVi: 'Châu Âu',
    regionLabelEn: 'Europe',
    coords: [4.3517, 50.8503],
    specificity: 5,
    patterns: [/liên\s+minh\s+châu\s+âu|brussels|\beu\b|châu\s+âu|nato/i],
  },
  {
    id: 'gl-israel',
    scope: 'world',
    nameVi: 'Israel / Gaza',
    nameEn: 'Israel / Gaza',
    regionLabelVi: 'Trung Đông',
    regionLabelEn: 'Middle East',
    coords: [35.2137, 31.7683],
    specificity: 7,
    patterns: [/israel|gaza|palestine|jerusalem|tel\s+aviv/i],
  },
  {
    id: 'gl-iran',
    scope: 'world',
    nameVi: 'Iran',
    nameEn: 'Iran',
    regionLabelVi: 'Trung Đông',
    regionLabelEn: 'Middle East',
    coords: [51.389, 35.6892],
    specificity: 7,
    patterns: [/\biran\b|tehran/i],
  },
  {
    id: 'gl-uae',
    scope: 'world',
    nameVi: 'UAE / Dubai',
    nameEn: 'UAE / Dubai',
    regionLabelVi: 'Trung Đông',
    regionLabelEn: 'Middle East',
    coords: [55.2708, 25.2048],
    specificity: 7,
    patterns: [/\buae\b|dubai|abu\s+dhabi/i],
  },
  {
    id: 'gl-saudi',
    scope: 'world',
    nameVi: 'Ả Rập Xê Út',
    nameEn: 'Saudi Arabia',
    regionLabelVi: 'Trung Đông',
    regionLabelEn: 'Middle East',
    coords: [46.6753, 24.7136],
    specificity: 7,
    patterns: [/ả\s+rập\s+xê\s+út|saudi\s+arabia|riyadh|opec/i],
  },
  {
    id: 'gl-australia',
    scope: 'world',
    nameVi: 'Úc',
    nameEn: 'Australia',
    regionLabelVi: 'Châu Đại Dương',
    regionLabelEn: 'Oceania',
    coords: [151.2093, -33.8688],
    specificity: 6,
    patterns: [/nước\s+úc|australia|sydney|melbourne|canberra/i],
  },
  {
    id: 'gl-canada',
    scope: 'world',
    nameVi: 'Canada',
    nameEn: 'Canada',
    regionLabelVi: 'Bắc Mỹ',
    regionLabelEn: 'North America',
    coords: [-75.6972, 45.4215],
    specificity: 6,
    patterns: [/canada|toronto|vancouver|ottawa/i],
  },
  {
    id: 'gl-brazil',
    scope: 'world',
    nameVi: 'Brazil',
    nameEn: 'Brazil',
    regionLabelVi: 'Nam Mỹ',
    regionLabelEn: 'South America',
    coords: [-46.6333, -23.5505],
    specificity: 6,
    patterns: [/brazil|sao\s+paulo|rio\s+de\s+janeiro/i],
  },
];

/**
 * Accurate Vietnam maritime archipelago sovereignty overlay for MapLibre / Leaflet.
 * Never draws stylized mainland polygons — strictly real coordinates over real tiles.
 */
export function getVietnamSovereigntyGeoJson(): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [112.0, 16.5] },
        properties: {
          id: 'hoang-sa',
          labelVi: 'QĐ. Hoàng Sa\n(Việt Nam)',
          labelEn: 'Hoang Sa Islands\n(Vietnam)',
          adminVi: 'TP. Đà Nẵng, Việt Nam',
        },
      },
      {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [114.2, 10.0] },
        properties: {
          id: 'truong-sa',
          labelVi: 'QĐ. Trường Sa\n(Việt Nam)',
          labelEn: 'Truong Sa Islands\n(Vietnam)',
          adminVi: 'Tỉnh Khánh Hòa, Việt Nam',
        },
      },
    ],
  };
}

function parseArticleTimestamp(iso: string): number | null {
  if (!iso) return null;
  const ts = Date.parse(iso);
  return Number.isFinite(ts) && ts > 0 ? ts : null;
}

/**
 * Extracts the EVENT location strictly from article text/dateline/tags.
 * NEVER uses sourceName / newsroom headquarters as fallback.
 */
export function resolveArticleEventLocation(article: NewsArticle): {
  place: GeoPlaceEntry;
  confidence: LocationConfidence;
  matchedTerm: string;
} | null {
  const title = (article.titleVi || '').trim();
  const titleEn = (article.titleEn || '').trim();
  const summary = (article.summaryVi || '').trim();
  const tags = (article.tags || []).join(' ');

  // Leading dateline pattern: "HÀ NỘI —", "TP.HCM -", "(Đà Nẵng)"
  const datelinePrefix = title.slice(0, 48);
  const summaryDateline = summary.slice(0, 56);

  const tiers: { text: string; confidence: LocationConfidence; weight: number }[] = [
    { text: `${datelinePrefix} ${summaryDateline}`, confidence: 'dateline', weight: 30 },
    { text: `${title} ${titleEn}`, confidence: 'headline', weight: 20 },
    { text: `${summary} ${tags}`, confidence: 'summary_tag', weight: 10 },
  ];

  type MatchCandidate = {
    place: GeoPlaceEntry;
    confidence: LocationConfidence;
    matchedTerm: string;
    score: number;
  };
  const bestHolder: { value: MatchCandidate | null } = { value: null };
  const recordMatch = (candidate: MatchCandidate) => {
    if (!bestHolder.value || candidate.score > bestHolder.value.score) {
      bestHolder.value = candidate;
    }
  };

  for (const tier of tiers) {
    if (!tier.text) continue;
    for (const place of GEO_PLACE_GAZETTEER) {
      if (place.negativePatterns?.some((neg) => neg.test(tier.text))) {
        if (
          place.id === 'gl-usa' &&
          !/hoa\s+kỳ|\busa\b|new\s+york|washington|california|silicon\s+valley|nhà\s+trắng/i.test(tier.text)
        ) {
          continue;
        }
      }
      for (const re of place.patterns) {
        const m = tier.text.match(re);
        if (!m) continue;
        // Require explicit dateline separator if promoted to dateline confidence
        if (tier.confidence === 'dateline') {
          const isRealDateline =
            /^[A-ZĐÀ-Ỹ.\s()]{2,28}(?:—|–|-|:|\))/.test(tier.text) ||
            new RegExp(`^\\s*(?:${m[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})\\s*(?:—|–|-|:)`, 'i').test(tier.text);
          if (!isRealDateline) continue;
        }
        recordMatch({
          place,
          confidence: tier.confidence,
          matchedTerm: m[0],
          score: tier.weight + place.specificity,
        });
      }
    }
    const found = bestHolder.value;
    // High-confidence dateline or headline match wins immediately before scanning noisy summary/tags
    if (found && tier.weight >= 20) {
      return { place: found.place, confidence: found.confidence, matchedTerm: found.matchedTerm };
    }
  }

  const finalMatch = bestHolder.value;
  return finalMatch ? { place: finalMatch.place, confidence: finalMatch.confidence, matchedTerm: finalMatch.matchedTerm } : null;
}

export function articleMatchesSmartFilter(
  article: NewsArticle,
  filterId: SmartMapFilterId,
  loc: { place: GeoPlaceEntry } | null,
): boolean {
  if (filterId === 'latest') return true;
  if (filterId === 'breaking') return Boolean(article.isBreaking);
  if (filterId === 'du-lich') return article.category === 'du-lich';
  if (filterId === 'the-thao') return article.category === 'the-thao';
  if (filterId === 'cong-nghe') return article.category === 'cong-nghe';
  if (filterId === 'dia-phuong') return loc?.place.scope === 'vn';
  if (filterId === 'quoc-te') return loc?.place.scope === 'world' || article.category === 'the-gioi';

  const hay = `${article.titleVi} ${article.summaryVi} ${article.tags.join(' ')}`;

  if (filterId === 'chinh-tri') {
    return (
      article.category === 'thoi-su' ||
      /chính\s+trị|quốc\s+hội|chính\s+phủ|bộ\s+trưởng|thủ\s+tướng|chủ\s+tịch|ngoại\s+giao|bầu\s+cử|nghị\s+quyết|đảng\s+ủy|phái\s+đoàn/i.test(hay)
    );
  }
  if (filterId === 'kinh-te') {
    return (
      article.category === 'kinh-doanh' ||
      article.category === 'bat-dong-san' ||
      /kinh\s+tế|chứng\s+khoán|ngân\s+hàng|lãi\s+suất|tín\s+dụng|giá\s+vàng|tỷ\s+giá|xuất\s+khẩu|thuế|gdp|đầu\s+tư|doanh\s+nghiệp/i.test(hay)
    );
  }
  if (filterId === 'xa-hoi') {
    return (
      article.category === 'giao-duc' ||
      article.category === 'suc-khoe' ||
      article.category === 'phap-luat' ||
      /xã\s+hội|y\s+tế|bệnh\s+viện|trường\s+học|học\s+sinh|dân\s+sinh|lao\s+động|công\s+an|xét\s+xử|phòng\s+chống/i.test(hay)
    );
  }
  if (filterId === 'giao-thong') {
    return (
      article.category === 'xe' ||
      /giao\s+thông|cao\s+tốc|sân\s+bay|metro|đường\s+sắt|ùn\s+tắc|tai\s+nạn|cầu\s+đường|bến\s+xe|hàng\s+không|tuyến\s+buýt|đăng\s+kiểm/i.test(hay)
    );
  }
  if (filterId === 'thoi-tiet') {
    return /thời\s+tiết|mưa\s+lớn|mưa\s+dông|bão|áp\s+thấp|nắng\s+nóng|lũ\s+lụt|ngập\s+lụt|triều\s+cường|không\s+khí\s+lạnh|rét\s+đậm|sạt\s+lở|hạn\s+hán/i.test(
      hay,
    );
  }
  return true;
}

export function articleMatchesTimeRange(
  publishedTs: number | null,
  range: SmartMapTimeRange,
  nowMs = Date.now(),
): boolean {
  if (range === 'all') return true;
  if (!publishedTs) return false;
  const maxAgeMs =
    range === '6h'
      ? 6 * 3600_000
      : range === '24h'
        ? 24 * 3600_000
        : range === '72h'
          ? 72 * 3600_000
          : 7 * 24 * 3600_000;
  return nowMs - publishedTs <= maxAgeMs;
}

export function haversineDistanceKm(a: [number, number], b: [number, number]): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLon = toRad(b[0] - a[0]);
  const lat1 = toRad(a[1]);
  const lat2 = toRad(b[1]);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function coordsInsideBounds(coords: [number, number], bounds: GeoBounds): boolean {
  const [lng, lat] = coords;
  if (lat < bounds.south || lat > bounds.north) return false;
  if (bounds.west <= bounds.east) {
    return lng >= bounds.west && lng <= bounds.east;
  }
  // Handle antimeridian wrap
  return lng >= bounds.west || lng <= bounds.east;
}

export function buildSmartNewsGeoData(
  articles: NewsArticle[],
  criteria: GeoFilterCriteria,
): SmartNewsGeoResult {
  const nowMs = criteria.nowMs ?? Date.now();
  const q = (criteria.query || '').trim().toLowerCase();

  const located: GeolocatedArticle[] = [];
  const unlocated: NewsArticle[] = [];

  for (const article of articles) {
    const publishedTs = parseArticleTimestamp(article.publishedAt);
    if (!articleMatchesTimeRange(publishedTs, criteria.timeRange, nowMs)) continue;

    if (q) {
      const hay = `${article.titleVi} ${article.titleEn} ${article.summaryVi} ${article.sourceName} ${article.tags.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) continue;
    }

    const loc = resolveArticleEventLocation(article);
    if (!articleMatchesSmartFilter(article, criteria.filterId, loc)) continue;

    if (!loc) {
      unlocated.push(article);
      continue;
    }

    // Apply viewport bounds filter strictly to located items
    if (criteria.searchInBounds && criteria.bounds && !coordsInsideBounds(loc.place.coords, criteria.bounds)) {
      continue;
    }

    // Apply Haversine radius filter when active
    if (criteria.radiusCenter && criteria.radiusKm > 0) {
      const dist = haversineDistanceKm(criteria.radiusCenter, loc.place.coords);
      if (dist > criteria.radiusKm) continue;
    }

    located.push({
      article,
      place: loc.place,
      coords: loc.place.coords,
      locationKind: 'event',
      confidence: loc.confidence,
      matchedTerm: loc.matchedTerm,
      publishedTs,
    });
  }

  // Sort deterministically by newest real timestamp first
  located.sort((a, b) => (b.publishedTs ?? 0) - (a.publishedTs ?? 0));
  unlocated.sort((a, b) => (parseArticleTimestamp(b.publishedAt) ?? 0) - (parseArticleTimestamp(a.publishedAt) ?? 0));

  const featureCollection: GeoJSON.FeatureCollection<GeoJSON.Point, GeoArticleFeatureProps> = {
    type: 'FeatureCollection',
    features: located.map((item) => ({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: item.coords,
      },
      properties: {
        articleId: item.article.id,
        titleVi: item.article.titleVi,
        titleEn: item.article.titleEn || item.article.titleVi,
        sourceName: item.article.sourceName,
        category: item.article.category,
        isBreaking: Boolean(item.article.isBreaking),
        placeId: item.place.id,
        placeNameVi: item.place.nameVi,
        placeNameEn: item.place.nameEn,
        scope: item.place.scope,
        confidence: item.confidence,
        publishedAt: item.article.publishedAt,
        publishedTs: item.publishedTs ?? 0,
      },
    })),
  };

  return {
    located,
    unlocated,
    totalFilteredCount: located.length + unlocated.length,
    locatedCount: located.length,
    unlocatedCount: unlocated.length,
    featureCollection,
  };
}

/**
 * Simple deterministic client-side zoom-grid clusterer used by Leaflet fallback
 * (MapLibre uses native GPU-backed GeoJSON supercluster).
 * Counts are ALWAYS exact sums of real geolocated articles.
 */
export interface SpatialClusterGroup {
  id: string;
  coords: [number, number]; // [lng, lat]
  items: GeolocatedArticle[];
  isCluster: boolean;
  placeLabelVi: string;
  placeLabelEn: string;
}

export function clusterGeolocatedArticles(
  items: GeolocatedArticle[],
  zoom: number,
): SpatialClusterGroup[] {
  if (items.length === 0) return [];
  // At high zoom, group only articles sharing the exact same place id
  if (zoom >= 9) {
    const byPlace = new Map<string, GeolocatedArticle[]>();
    for (const item of items) {
      const list = byPlace.get(item.place.id) || [];
      list.push(item);
      byPlace.set(item.place.id, list);
    }
    return Array.from(byPlace.entries()).map(([placeId, group]) => ({
      id: `place-${placeId}`,
      coords: group[0].coords,
      items: group,
      isCluster: group.length > 1,
      placeLabelVi: group[0].place.nameVi,
      placeLabelEn: group[0].place.nameEn,
    }));
  }

  // Degree grid size shrinks exponentially with zoom
  const cellDeg = Math.max(0.4, 360 / Math.pow(2, zoom + 2.2));
  const cells = new Map<string, GeolocatedArticle[]>();
  for (const item of items) {
    const gx = Math.floor((item.coords[0] + 180) / cellDeg);
    const gy = Math.floor((item.coords[1] + 90) / cellDeg);
    const key = `${gx}:${gy}`;
    const list = cells.get(key) || [];
    list.push(item);
    cells.set(key, list);
  }

  return Array.from(cells.entries()).map(([key, group]) => {
    const avgLng = group.reduce((s, x) => s + x.coords[0], 0) / group.length;
    const avgLat = group.reduce((s, x) => s + x.coords[1], 0) / group.length;
    const uniquePlaces = new Set(group.map((g) => g.place.id));
    return {
      id: `grid-${key}`,
      coords: [avgLng, avgLat],
      items: group,
      isCluster: group.length > 1,
      placeLabelVi: uniquePlaces.size === 1 ? group[0].place.nameVi : `${uniquePlaces.size} khu vực`,
      placeLabelEn: uniquePlaces.size === 1 ? group[0].place.nameEn : `${uniquePlaces.size} areas`,
    };
  });
}
