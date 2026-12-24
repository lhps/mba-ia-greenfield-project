import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { CommentsSection, CommentsSkeleton } from "@/components/comments/comments-section"
import {
  SubscribeButton,
  SubscriberCount,
  SubscriptionProvider,
} from "@/components/social/subscribe-button"
import { VideoReactions } from "@/components/social/video-reactions"
import { DownloadButton } from "@/components/video/download-button"
import { SuggestedVideos } from "@/components/video/suggested-videos"
import { SuggestedVideosSkeleton } from "@/components/video/suggested-videos-skeleton"
import { VideoDescription } from "@/components/video/video-description"
import { VideoInfo } from "@/components/video/video-info"
import { VideoPlayer } from "@/components/video/video-player"
import { VideoStatusPlaceholder } from "@/components/video/video-status-placeholder"
import { loginHref } from "@/lib/auth/login-href"
import { getSession } from "@/lib/auth/session"
import { formatDuration, formatRelativeDate, formatViews } from "@/lib/format"

import { getStreamUrl, getSuggestions, getVideoDetail } from "./data"

type WatchPageProps = { params: Promise<{ publicId: string }> }

export async function generateMetadata({ params }: WatchPageProps): Promise<Metadata> {
  const { publicId } = await params
  const video = await getVideoDetail(publicId)
  return { title: video ? `${video.title} — StreamTube` : "Video not available — StreamTube" }
}

function metaLabel(viewCount: number, publishedAt: string | null) {
  const date = formatRelativeDate(publishedAt)
  return date ? `${formatViews(viewCount)} • ${date}` : formatViews(viewCount)
}

// Streamed separately so the player never waits on the suggestions query
// (per phase-05-video-watch-frontend/TD-02).
async function Suggestions({ publicId }: { publicId: string }) {
  const items = await getSuggestions(publicId)
  return (
    <SuggestedVideos
      items={items.map((item) => ({
        publicId: item.public_id,
        title: item.title,
        thumbnailUrl: item.thumbnail_url,
        durationLabel: formatDuration(item.duration_seconds),
        metaLabel: metaLabel(item.view_count, item.published_at),
      }))}
    />
  )
}

export default async function WatchPage({ params }: WatchPageProps) {
  const { publicId } = await params
  const video = await getVideoDetail(publicId)
  if (!video) notFound()

  const session = await getSession()
  // Owner-only Download (per phase-05-video-watch/TD-03 Note).
  const isOwner = Boolean(session.isLoggedIn && session.channelSlug === video.channel.nickname)
  const ready = video.processing_status === "ready"
  const stream = ready ? await getStreamUrl(publicId) : null
  // Anonymous social clicks go to login and come back here (per phase-06-social-interactions-frontend/TD-03).
  const anonymousHref = session.isLoggedIn ? null : loginHref(`/watch/${video.public_id}`)

  return (
    <main className="flex flex-1 flex-col gap-6 bg-background p-6 lg:flex-row">
      <div className="flex min-w-0 flex-1 flex-col gap-6">
        {ready ? (
          <VideoPlayer
            publicId={video.public_id}
            src={stream?.url ?? null}
            poster={video.thumbnail_url ?? undefined}
          />
        ) : (
          // Owner's draft not playable yet: no stream fetch, no view (per phase-05-video-watch-frontend/TD-03 revision).
          <VideoStatusPlaceholder status={video.processing_status === "failed" ? "failed" : "processing"} />
        )}
        <SubscriptionProvider
          nickname={video.channel.nickname}
          initial={{
            is_subscribed: video.channel.is_subscribed,
            subscriber_count: video.channel.subscriber_count,
          }}
          loginHref={anonymousHref}
        >
          <div className="flex flex-col gap-4">
          <VideoInfo
            title={video.title}
            channel={video.channel}
            channelMeta={<SubscriberCount />}
            // Owner never sees Subscribe (per phase-06-social-interactions-frontend/TD-03 revision).
            subscribe={isOwner ? undefined : <SubscribeButton />}
            actions={
              <>
                {ready ? (
                  // Hidden while not ready (per phase-06-social-interactions-frontend/TD-02 revision).
                  <VideoReactions
                    publicId={video.public_id}
                    initial={{ like_count: video.like_count, my_reaction: video.my_reaction }}
                    loginHref={anonymousHref}
                  />
                ) : null}
                {isOwner && ready ? <DownloadButton publicId={video.public_id} /> : null}
              </>
            }
          />
          <VideoDescription
            metaLabel={metaLabel(video.view_count, video.published_at)}
            description={video.description ?? ""}
          />
          </div>
        </SubscriptionProvider>
        {ready ? (
          // First page streamed behind its own boundary (per phase-06-social-interactions-frontend/TD-02).
          <Suspense fallback={<CommentsSkeleton />}>
            <CommentsSection
              publicId={video.public_id}
              commentCount={video.comment_count}
              viewerNickname={session.isLoggedIn ? (session.channelSlug ?? null) : null}
              loginHref={anonymousHref}
            />
          </Suspense>
        ) : null}
      </div>
      <aside className="flex w-full flex-col lg:w-103 lg:shrink-0">
        <Suspense fallback={<SuggestedVideosSkeleton />}>
          <Suggestions publicId={video.public_id} />
        </Suspense>
      </aside>
    </main>
  )
}
