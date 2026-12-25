# VISTA24 Master Data Reference (`6.0.0-rc.1`)

Single source of truth for VISTA24 domain catalogs, role hierarchies, templates, and regional readiness flags.

> **Baseline commit cited:** `1df9ea8908a0bb7b70d0447e92649c440a6ac79c`  
> **Release Candidate:** `6.0.0-rc.1` (not promoted to stable `6.0.0` until external owner gates pass)  
> **Honesty policy:** Zero fabricated news, prices, revenue, clicks, impressions, or live quotes. Unavailable metrics explicitly return `NOT AVAILABLE` or `null`.

---

## 1. Master Industries (16)

Defined in `server/vistaMasterData.ts` (`MASTER_INDUSTRIES`):

| # | ID | Vietnamese Label | English Label |
|---:|---|---|---|
| 1 | `fmcg` | Hàng tiêu dùng (FMCG) | FMCG |
| 2 | `retail` | Bán lẻ | Retail |
| 3 | `ecommerce` | Thương mại điện tử | E-commerce |
| 4 | `banking` | Ngân hàng | Banking |
| 5 | `finance` | Tài chính & Chứng khoán | Finance |
| 6 | `real_estate` | Bất động sản | Real Estate |
| 7 | `technology` | Công nghệ | Technology |
| 8 | `ai` | Trí tuệ nhân tạo (AI) | AI |
| 9 | `logistics` | Logistics & Vận tải | Logistics |
| 10 | `manufacturing` | Sản xuất & Công nghiệp | Manufacturing |
| 11 | `agriculture` | Nông nghiệp | Agriculture |
| 12 | `coffee` | Cà phê | Coffee |
| 13 | `education` | Giáo dục | Education |
| 14 | `healthcare` | Y tế & Sức khỏe | Healthcare |
| 15 | `tourism` | Du lịch & Hàng không | Tourism |
| 16 | `energy` | Năng lượng | Energy |

---

## 2. Master Regions (5)

Defined in `server/vistaMasterData.ts` (`MASTER_REGIONS`):

| # | ID | Vietnamese Label | English Label |
|---:|---|---|---|
| 1 | `vietnam_north` | Miền Bắc / Hà Nội | Northern Vietnam / Hanoi |
| 2 | `vietnam_central` | Miền Trung / Tây Nguyên | Central / Highlands |
| 3 | `vietnam_south` | Miền Nam / TP.HCM | Southern Vietnam / HCMC |
| 4 | `asia_pacific` | Châu Á - Thái Bình Dương | Asia-Pacific |
| 5 | `americas_eu` | Mỹ & Châu Âu | US & Europe |

---

## 3. ASEAN Expansion Catalog (6 Markets — Vietnam Active Only)

Defined in `server/vistaMasterData.ts` (`ASEAN_EXPANSION_CATALOG`):

| Code | Market | Default Locale | Status | Notes |
|---|---|---|---|---|
| `VN` | Vietnam | `vi` | `active_primary` | Primary active market (VI default, EN supported). |
| `SG` | Singapore | `en` | `planned_disabled` | Schema-ready only; not activated. |
| `TH` | Thailand | `th` | `planned_disabled` | Schema-ready only; not activated. |
| `ID` | Indonesia | `id` | `planned_disabled` | Schema-ready only; not activated. |
| `MY` | Malaysia | `ms` | `planned_disabled` | Schema-ready only; not activated. |
| `PH` | Philippines | `en` | `planned_disabled` | Schema-ready only; not activated. |

---

## 4. Membership Plans (4 Tiers — Billing Disabled)

Defined in `server/vistaMasterData.ts` (`MEMBERSHIP_PLANS`). Paid prices remain `null` (`priceApproved: false`) and `billingActive: false` across all tiers until formal owner approval and `VISTA_ENABLE_BILLING=true`.

| Plan ID | Name | Monthly VND | Price Approved | Billing Active | Daily AI | Watch Keywords | Research Projects | Data API/day | Alert Rules |
|---|---|---:|:---:|:---:|---:|---:|---:|---:|---:|
| `free` | VISTA Free | `0` | Yes | No | 10 | 5 | 2 | 0 | 3 |
| `plus` | VISTA Plus | `null` | No | No | 60 | 25 | 10 | 0 | 15 |
| `pro` | VISTA Pro | `null` | No | No | 250 | 100 | 50 | 500 | 50 |
| `business` | VISTA Business | `null` | No | No | 1000 | 500 | 200 | 5000 | 200 |

---

## 5. Market Intelligence Indicator Slots (6 Honest Slots)

Defined in `server/vistaMasterData.ts` (`MARKET_INTELLIGENCE_CATALOG`). All live numeric values are `null` (`currency: null`, `updatedAt: null`) until licensed market data feeds are connected.

| ID | Group | Label (VI / EN) | Status |
|---|---|---|---|
| `gold_vn_world` | `gold` | Giá vàng SJC & Thế giới (XAU/USD) / Vietnam Gold & Spot Gold | `NOT_CONNECTED` |
| `fx_usd_vnd` | `fx` | Tỷ giá USD/VND & Chỉ số DXY / USD/VND Exchange Rate & DXY | `NOT_CONNECTED` |
| `coffee_robusta_arabica` | `coffee` | Giá cà phê Robusta / Arabica & Tây Nguyên | `DELAYED_PUBLIC_NEWS_ONLY` |
| `energy_oil_power` | `energy` | Dầu Brent/WTI & Năng lượng Việt Nam | `NOT_CONNECTED` |
| `stocks_vnindex` | `stocks` | Chỉ số VN-Index / VN30 / HNX | `NOT_CONNECTED` |
| `macro_vietnam` | `macro` | Chỉ số vĩ mô Việt Nam (GDP, CPI, PMI, FDI) | `DELAYED_PUBLIC_NEWS_ONLY` |

---

## 6. Newsroom Content Templates (11 Bilingual Templates)

Defined in `server/vistaNewsroomTemplates.ts`. Every template enforces `requiresHumanApproval: true` and minimum verified citations.

| ID | Vietnamese Name | English Name | Default Category | Min Citations |
|---|---|---|---|---:|
| `breaking_news` | Tin nóng | Breaking News | `thoi-su` | 2 |
| `daily_brief` | Bản tin nhanh hàng ngày | Daily Brief | `kinh-doanh` | 3 |
| `business_news` | Tin doanh nghiệp | Business News | `kinh-doanh` | 1 |
| `industry_report` | Báo cáo ngành | Industry Report | `kinh-doanh` | 3 |
| `market_report` | Báo cáo thị trường | Market Report | `tai-chinh` | 2 |
| `explainer` | Giải thích chuyên sâu | Explainer | `cong-nghe` | 2 |
| `interview` | Phỏng vấn / Đối thoại | Interview | `kinh-doanh` | 1 |
| `editorial_analysis` | Phân tích & Góc nhìn | Editorial Analysis | `thoi-su` | 2 |
| `research_report` | Báo cáo nghiên cứu | Research Report | `khoa-hoc` | 4 |
| `weekly_review` | Tổng kết tuần | Weekly Review | `the-gioi` | 4 |
| `monthly_outlook` | Triển vọng tháng | Monthly Outlook | `kinh-doanh` | 4 |

---

## 7. Integration Providers (21) & AI Agents (9)

- **Integration Hub Providers (21):** Grouped as **7 P0** (Foundation), **5 P1** (Growth, Monetization & Reliability), and **9 P2** (Optional Expansion & Commercial). See `docs/VISTA24_INTEGRATION_MASTER.md` for full table.
- **Internal AI Agents (9):** `news_monitoring`, `research`, `editorial_assistant`, `fact_checking`, `business_intelligence`, `newsletter_assistant`, `social_content`, `commercial_reporting`, `system_monitoring`. Sensitive agents enforce `requiresApproval: true` and return honest `no_provider` when no server AI key is configured.

---

## 8. Unified RBAC Hierarchy (12 Roles)

Defined in `server/vistaAuth.ts` (`VistaRole` / `ROLE_RANK`):

| Rank | Role ID | Typical Scope |
|---:|---|---|
| 0 | `guest` | Public reader routes |
| 10 | `user` | Authenticated reader, saved library & preferences |
| 12 | `advertiser` | Self-service Advertiser Portal (tenant-isolated) |
| 15 | `workspace_member` | Team workspace member |
| 20 | `contributor` | Submit editorial drafts |
| 22 | `support` | Support & customer inquiry handling |
| 25 | `workspace_admin` | Team workspace administration |
| 30 | `analyst` | Read-only analytics & BI dashboards |
| 40 | `editor` | Editorial review, newsroom assignments & templates |
| 50 | `commercial_manager` | Commercial Hub, CRM, bookings & invoices |
| 70 | `administrator` | Operations Suite, Integration Hub & automation controls |
| 100 | `super_admin` | Full system governance & sensitive approvals |

---

## 9. V6.0 Release Flags (`GET /api/vista/master-data`)

| Flag | Current Default | Purpose |
|---|---|---|
| `v5IntelligenceEngine` | `true` | Core intelligence views enabled |
| `v5PulseAndRadar` | `true` | Pulse & 16-industry Business Radar enabled |
| `v5TrustAndCompare` | `true` | Multi-source Trust & Compare enabled |
| `v5GrowthFoundations` | `true` | Newsletter & SEO foundations enabled |
| `v5CommercialHub` | `true` | Commercial & Advertiser Portal workflows enabled |
| `v5MembershipCatalog` | `true` | Plan catalog visible without active billing |
| `v5DataApiScaffold` | `true` | Metadata-attribution-only B2B Data API v1 |
| `v6FoundationConsolidated` | `true` | Consolidated `6.0.0-rc.1` baseline |
| `v6OwnerSetupWizard` | `true` | P0 → P1 → P2 Owner Setup Wizard active |
| `v6AseanMarketsActive` | `["VN"]` | Only Vietnam active |
| `marketDataLiveFeedConnected` | `false` | No licensed market data API connected yet |
| `autoPublishEnabled` | `false` | Controlled by `VISTA_ENABLE_AUTO_PUBLISH` |
| `billingEnabled` | `false` | Controlled by `VISTA_ENABLE_BILLING` |
| `backgroundPushVerified` | `false` | Controlled by `VISTA_PUSH_BACKEND_VERIFIED` |
