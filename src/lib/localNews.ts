import { NewsArticle } from '../types';

export interface LocalRegionProfile {
  id: string;
  nameVi: string;
  nameEn: string;
  patterns: RegExp[];
}

export const VN_LOCAL_REGIONS: Record<string, LocalRegionProfile> = {
  hcm: {
    id: 'hcm',
    nameVi: 'TP.HCM',
    nameEn: 'Ho Chi Minh City',
    patterns: [
      /tp\.?\s*hcm|tp\s+hồ\s+chí\s+minh|sài\s*gòn|thủ\s+đức|tân\s+sơn\s+nhất|metro\s+số\s+1|bến\s+thành|suối\s+tiên|bình\s+thạnh|gò\s+vấp|tân\s+bình|bình\s+chánh|củ\s+chi|cần\s+giờ|quận\s+\d+|vành\s+đai\s+3|long\s+thành/i,
    ],
  },
  hanoi: {
    id: 'hanoi',
    nameVi: 'Hà Nội',
    nameEn: 'Hanoi',
    patterns: [
      /hà\s+nội|thủ\s+đô|nội\s+bài|hồ\s+gươm|hoàn\s+kiếm|ba\s+đình|cầu\s+giấy|đống\s+đa|thanh\s+xuân|hà\s+đông|long\s+biên|gia\s+lâm|đông\s+anh|mỹ\s+đình|nhổn|cát\s+linh|vành\s+đai\s+4|sông\s+hồng/i,
    ],
  },
  danang: {
    id: 'danang',
    nameVi: 'Đà Nẵng',
    nameEn: 'Da Nang',
    patterns: [
      /đà\s+nẵng|sông\s+hàn|bà\s+nà|sơn\s+trà|ngũ\s+hành\s+sơn|hải\s+châu|liên\s+chiểu|hội\s+an|quảng\s+nam|miền\s+trung/i,
    ],
  },
  haiphong: {
    id: 'haiphong',
    nameVi: 'Hải Phòng',
    nameEn: 'Hai Phong',
    patterns: [
      /hải\s+phòng|cát\s+bi|cát\s+bà|đồ\s+sơn|lạch\s+huyện|thủy\s+nguyên|quảng\s+ninh|hạ\s+long/i,
    ],
  },
  cantho: {
    id: 'cantho',
    nameVi: 'Cần Thơ',
    nameEn: 'Can Tho',
    patterns: [
      /cần\s+thơ|miền\s+tây|đồng\s+bằng\s+sông\s+cửu\s+long|đbscl|ninh\s+kiều|cái\s+răng|an\s+giang|kiên\s+giang|phú\s+quốc|cà\s+mau/i,
    ],
  },
  nhatrang: {
    id: 'nhatrang',
    nameVi: 'Nha Trang',
    nameEn: 'Nha Trang',
    patterns: [
      /nha\s+trang|khánh\s+hòa|cam\s+ranh|vân\s+phong|đà\s+lạt|lâm\s+đồng|phú\s+yên|bình\s+định|quy\s+nhơn/i,
    ],
  },
};

export function articleMatchesLocalCity(article: NewsArticle, cityId: string): boolean {
  const region = VN_LOCAL_REGIONS[cityId] || VN_LOCAL_REGIONS.hcm;
  const hay = `${article.titleVi} ${article.summaryVi} ${article.tags.join(' ')}`;
  return region.patterns.some((re) => re.test(hay));
}
