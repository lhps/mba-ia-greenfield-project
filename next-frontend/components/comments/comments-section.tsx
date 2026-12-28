import { getFirstCommentsPage } from "@/app/watch/[publicId]/data"
import { CommentList } from "@/components/comments/comment-list"
import { formatCommentCount } from "@/lib/format"

type CommentsSectionProps = {
  publicId: string
  commentCount: number
  viewerNickname: string | null
  loginHref: string | null
}

// Server-side first page of roots, streamed inside the page's Suspense boundary
// (per phase-06-social-interactions-frontend/TD-02).
async function CommentsSection({ publicId, ...props }: CommentsSectionProps) {
  const initialPage = await getFirstCommentsPage(publicId)
  if (!initialPage) {
    return (
      <section data-slot="comment-list" aria-label="Comments" className="flex flex-col gap-6">
        <h2 className="text-h2 text-foreground">{formatCommentCount(props.commentCount)}</h2>
        <p role="alert" className="text-body-md text-muted-foreground">
          Couldn&apos;t load comments — refresh the page to try again.
        </p>
      </section>
    )
  }
  return <CommentList publicId={publicId} initialPage={initialPage} {...props} />
}

// Fallback while the first page loads.
function CommentsSkeleton() {
  return (
    <div data-slot="comments-skeleton" aria-busy="true" aria-label="Loading comments" className="flex flex-col gap-6">
      <div className="h-7 w-40 animate-pulse rounded-[var(--radius-1)] bg-muted" />
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="flex gap-4">
          <div className="size-10 shrink-0 animate-pulse rounded-[var(--radius-full)] bg-muted" />
          <div className="flex flex-1 flex-col gap-2">
            <div className="h-4 w-32 animate-pulse rounded-[var(--radius-1)] bg-muted" />
            <div className="h-4 w-full animate-pulse rounded-[var(--radius-1)] bg-muted" />
          </div>
        </div>
      ))}
    </div>
  )
}

export { CommentsSection, CommentsSkeleton }
