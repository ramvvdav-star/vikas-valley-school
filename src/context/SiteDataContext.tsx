import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  DEFAULT_CMS,
  type AchievementItem,
  type AdmissionsCms,
  type AnnouncementConfig,
  type CareerOpening,
  type CmsData,
  type DownloadItem,
  type EventItem,
  type FaqItem,
  type GalleryItem,
  type HomepageCms,
  type NewsItem,
  type NoticeItem,
  type SchoolProfileCms,
  type TestimonialItem,
} from '../data/defaultCms';

export type {
  AnnouncementConfig,
  NoticeItem,
  EventItem,
  NewsItem,
  AchievementItem,
  GalleryItem,
  TestimonialItem,
  DownloadItem,
  CareerOpening,
  FaqItem,
  SchoolProfileCms,
  HomepageCms,
  AdmissionsCms,
};

export interface SiteDataState extends CmsData {
  loading: boolean;
  refresh: () => Promise<void>;
}

const SiteDataContext = createContext<SiteDataState>({
  ...DEFAULT_CMS,
  loading: true,
  refresh: async () => {},
});

export function SiteDataProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<CmsData>(DEFAULT_CMS);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/site-config');
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const json = (await res.json()) as Partial<CmsData>;
        const homepageIn = (json.homepage || {}) as Partial<HomepageCms>;
        const admissionsIn = (json.admissionsConfig || {}) as Partial<AdmissionsCms>;

        setData({
          schoolProfile: { ...DEFAULT_CMS.schoolProfile, ...(json.schoolProfile || {}) },
          homepage: {
            ...DEFAULT_CMS.homepage,
            ...homepageIn,
            whyChoose: Array.isArray(homepageIn.whyChoose) ? homepageIn.whyChoose : DEFAULT_CMS.homepage.whyChoose,
            excellenceHighlights: Array.isArray(homepageIn.excellenceHighlights)
              ? homepageIn.excellenceHighlights
              : DEFAULT_CMS.homepage.excellenceHighlights,
          },
          announcement: { ...DEFAULT_CMS.announcement, ...(json.announcement || {}) },
          notices: Array.isArray(json.notices) ? json.notices : DEFAULT_CMS.notices,
          events: Array.isArray(json.events) ? json.events : DEFAULT_CMS.events,
          news: Array.isArray(json.news) ? json.news : DEFAULT_CMS.news,
          achievements: Array.isArray(json.achievements) ? json.achievements : DEFAULT_CMS.achievements,
          gallery: Array.isArray(json.gallery) && json.gallery.length > 0 ? json.gallery : DEFAULT_CMS.gallery,
          testimonials: Array.isArray(json.testimonials) ? json.testimonials : DEFAULT_CMS.testimonials,
          downloads: Array.isArray(json.downloads) ? json.downloads : DEFAULT_CMS.downloads,
          careers: Array.isArray(json.careers) ? json.careers : DEFAULT_CMS.careers,
          faqs: Array.isArray(json.faqs) ? json.faqs : DEFAULT_CMS.faqs,
          admissionsConfig: {
            ...DEFAULT_CMS.admissionsConfig,
            ...admissionsIn,
            guidelines: Array.isArray(admissionsIn.guidelines)
              ? admissionsIn.guidelines
              : DEFAULT_CMS.admissionsConfig.guidelines,
            requiredDocuments: Array.isArray(admissionsIn.requiredDocuments)
              ? admissionsIn.requiredDocuments
              : DEFAULT_CMS.admissionsConfig.requiredDocuments,
            eligibilityRows: Array.isArray(admissionsIn.eligibilityRows)
              ? admissionsIn.eligibilityRows
              : DEFAULT_CMS.admissionsConfig.eligibilityRows,
            feeOverviewRows: Array.isArray(admissionsIn.feeOverviewRows)
              ? admissionsIn.feeOverviewRows
              : DEFAULT_CMS.admissionsConfig.feeOverviewRows,
          },
        });
      }
    } catch {
      // Keep full DEFAULT_CMS fallback gracefully on static deployments
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return <SiteDataContext.Provider value={{ ...data, loading, refresh }}>{children}</SiteDataContext.Provider>;
}

export function useSiteData() {
  return useContext(SiteDataContext);
}
