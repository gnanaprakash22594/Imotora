"use client"

import React, { useMemo, useState } from "react"
import { CommunityStats } from "@lib/data/community"
import CommunityProfileForm, {
  INTEREST_OPTIONS,
  MEMBER_CATEGORIES,
} from "./community-profile-form"

export default function ForumClient({
  initialStats,
  defaultAuthor,
  defaultEmail,
  defaultPhone,
}: {
  initialStats: CommunityStats | null
  defaultAuthor?: string
  defaultEmail?: string
  defaultPhone?: string
}) {
  const [stats, setStats] = useState<CommunityStats | null>(initialStats)
  const [showProfileForm, setShowProfileForm] = useState(true)

  const liveActivity = useMemo(() => {
    const totalInterestSelections = (stats?.byInterest || []).reduce(
      (sum, item) => sum + item.count,
      0
    )
    return {
      totalMembers: stats?.activity.totalMembers ?? 0,
      statesCount: stats?.activity.statesCount ?? 0,
      citiesCount: stats?.activity.citiesCount ?? 0,
      activeCategories: (stats?.byCategory || []).filter((c) => c.count > 0).length,
      totalInterestSelections,
    }
  }, [stats])

  const maxCategoryCount = Math.max(
    ...(stats?.byCategory.map((c) => c.count) || [1]),
    1
  )
  const maxInterestCount = Math.max(
    ...(stats?.byInterest.map((i) => i.count) || [1]),
    1
  )

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* 1. TOP OF PAGE: Community Member Profile Registration Card */}
      <section
        id="join-community"
        className="bg-white text-zinc-900 rounded-2xl border-2 border-zinc-200 shadow-md overflow-hidden"
      >
        <div className="px-5 py-4 sm:px-6 bg-[#0D0D10] text-white border-b-4 border-[var(--imotora-red)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span
              className="inline-block px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-[0.2em] text-white mb-1.5"
              style={{ backgroundColor: "var(--imotora-red)" }}
            >
              iMotora Paddock Community
            </span>
            <h1 className="font-racing text-2xl sm:text-3xl font-black leading-tight">
              Register Your{" "}
              <span style={{ color: "var(--imotora-red)" }}>Community Profile</span>
            </h1>
            <p className="text-xs sm:text-sm text-zinc-300 mt-1">
              Tell us whether you&apos;re a Hobbyist, Collector, Wholesaler, or Retailer —
              share your phone, email, city, state &amp; interests to join the iMotora network.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-center">
            <button
              type="button"
              onClick={() => setShowProfileForm((v) => !v)}
              className="imotora-btn-primary px-4 py-2 text-xs"
            >
              {showProfileForm ? "Hide Form" : "Fill Community Form →"}
            </button>
          </div>
        </div>

        {showProfileForm && (
          <div className="p-5 sm:p-6">
            <CommunityProfileForm
              defaultName={defaultAuthor}
              defaultEmail={defaultEmail}
              defaultPhone={defaultPhone}
              onRegistered={(nextStats) => {
                if (nextStats) setStats(nextStats)
              }}
            />
          </div>
        )}
      </section>

      {/* 2. Live Community Activity & Member Stats Dashboard */}
      <section className="space-y-4">
        {/* 4 Community Activity KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white text-zinc-900 rounded-xl border border-zinc-200 p-4 sm:p-5 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              Community Members
            </p>
            <p className="font-racing text-3xl sm:text-4xl font-black text-[#0D0D10] mt-1">
              {liveActivity.totalMembers}
            </p>
            <p className="text-[11px] text-zinc-500 mt-1">
              Registered hobbyists &amp; trade
            </p>
          </div>

          <div className="bg-white text-zinc-900 rounded-xl border border-zinc-200 p-4 sm:p-5 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              Cities Reached
            </p>
            <p className="font-racing text-3xl sm:text-4xl font-black text-[#0D0D10] mt-1">
              {liveActivity.citiesCount}
            </p>
            <p className="text-[11px] text-zinc-500 mt-1">
              Across {liveActivity.statesCount} states
            </p>
          </div>

          <div className="bg-white text-zinc-900 rounded-xl border border-zinc-200 p-4 sm:p-5 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              Member Categories
            </p>
            <p className="font-racing text-3xl sm:text-4xl font-black text-[#0D0D10] mt-1">
              {liveActivity.activeCategories}
            </p>
            <p className="text-[11px] text-zinc-500 mt-1">
              Collector &amp; business groups
            </p>
          </div>

          <div className="bg-white text-zinc-900 rounded-xl border border-zinc-200 p-4 sm:p-5 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              Active Interests
            </p>
            <p
              className="font-racing text-3xl sm:text-4xl font-black mt-1"
              style={{ color: "var(--imotora-red)" }}
            >
              {liveActivity.totalInterestSelections}
            </p>
            <p className="text-[11px] text-zinc-500 mt-1">
              Total scale &amp; racing tags
            </p>
          </div>
        </div>

        {/* Category & Interest Breakdown Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Members by Category */}
          <div className="bg-white text-zinc-900 rounded-2xl border border-zinc-200 p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-zinc-100 pb-3">
              <div>
                <h2 className="font-racing text-lg sm:text-xl font-black text-[#0D0D10]">
                  Members by{" "}
                  <span style={{ color: "var(--imotora-red)" }}>Category</span>
                </h2>
                <p className="text-xs text-zinc-500">
                  Hobbyists, collectors, wholesalers, retailers &amp; builders
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-zinc-100 text-[11px] font-bold text-zinc-700 shrink-0">
                {liveActivity.totalMembers} Total
              </span>
            </div>

            <div className="space-y-3">
              {(stats?.byCategory?.length
                ? stats.byCategory
                : MEMBER_CATEGORIES.map((label) => ({ label, count: 0 }))
              ).map((item) => {
                const pct =
                  liveActivity.totalMembers > 0
                    ? Math.round((item.count / liveActivity.totalMembers) * 100)
                    : 0
                const barWidth = Math.max(
                  Math.round((item.count / maxCategoryCount) * 100),
                  item.count > 0 ? 12 : 0
                )
                return (
                  <div key={item.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-zinc-800">{item.label}</span>
                      <span className="font-extrabold text-[#0D0D10]">
                        {item.count}{" "}
                        <span className="text-zinc-400 font-semibold">({pct}%)</span>
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-zinc-100 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${barWidth}%`,
                          backgroundColor: "var(--imotora-red)",
                        }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>

            {stats?.byState && stats.byState.length > 0 && (
              <div className="pt-3 border-t border-zinc-100">
                <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-2">
                  Top States Represented
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {stats.byState.map((s) => (
                    <span
                      key={s.label}
                      className="px-2.5 py-1 rounded-full bg-zinc-100 text-zinc-800 text-[11px] font-semibold"
                    >
                      {s.label} <strong className="text-[#0D0D10]">({s.count})</strong>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Members by Interests */}
          <div className="bg-white text-zinc-900 rounded-2xl border border-zinc-200 p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-zinc-100 pb-3">
              <div>
                <h2 className="font-racing text-lg sm:text-xl font-black text-[#0D0D10]">
                  Members by{" "}
                  <span style={{ color: "var(--imotora-red)" }}>Interests</span>
                </h2>
                <p className="text-xs text-zinc-500">
                  Popular scales, motorsport &amp; trade interests across members
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[#0D0D10] text-white text-[11px] font-bold shrink-0">
                Live Stats
              </span>
            </div>

            <div className="space-y-3">
              {(stats?.byInterest?.length
                ? stats.byInterest
                : INTEREST_OPTIONS.map((label) => ({ label, count: 0 }))
              ).map((item) => {
                const barWidth = Math.max(
                  Math.round((item.count / maxInterestCount) * 100),
                  item.count > 0 ? 12 : 0
                )
                return (
                  <div key={item.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-zinc-800">{item.label}</span>
                      <span className="font-extrabold text-[#0D0D10]">
                        {item.count}{" "}
                        <span className="text-zinc-400 font-semibold">
                          {item.count === 1 ? "member" : "members"}
                        </span>
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-zinc-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#0D0D10] transition-all duration-500"
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
